// Frost City Story Quests, Lofi's Safehouse & World Pickups
// Drives the 5-chapter Frost City campaign, additive objective beacons,
// Lofi's Alpine Village safehouse anchor, and respawning supply pickups.

function _planarDist(ptA, ptB) {
  return Math.hypot(ptA.x - ptB.x, ptA.z - ptB.z);
}

const PICKUP_PALETTE = {
  health: 0x4ade80,
  armor: 0x60a5fa,
  ammo: 0xfbbf24,
  cash: 0x22c55e,
  package: 0xf472b6
};

const DROP_CAP = 20;
const DROP_TTL = 45;

const Safehouse = {
  pos() {
    // Lofi's residential home on the SE corner of Alpine Village (gx=4, gz=2)
    const homeBlock = World.blocks.find((blk) => blk.gx === 4 && blk.gz === 2) || World.blocks[0];
    return new THREE.Vector3(
      homeBlock ? homeBlock.cx + 13.5 : 51.5,
      0,
      homeBlock ? homeBlock.cz + 13.5 : -100.5
    );
  }
};

const Pickups = {
  items: [],
  drops: [],

  init(game) {
    this.game = game;
    this.items = [];
    this.drops = [];

    const parks = World.blocks.filter((blk) => blk.type === 'park');
    const layout = [
      ['health', parks[0] ? parks[0].cx + 6 : 0, parks[0] ? parks[0].cz + 6 : 0],
      ['armor', parks[1] ? parks[1].cx - 6 : 50, parks[1] ? parks[1].cz - 6 : 50],
      ['ammo', -World.half - 20, 0],
      ['health', -World.half - 20, 140],
      ['armor', World.half - 20, -World.half + 15],
      ['ammo', 10, World.half - 20]
    ];

    for (const [kind, px, pz] of layout) {
      this.spawn(kind, px, pz, true);
    }
  },

  icon(kind) {
    const holder = new THREE.Group();
    const tintHex = PICKUP_PALETTE[kind];
    const glowMat = new THREE.MeshStandardMaterial({
      color: tintHex,
      emissive: tintHex,
      emissiveIntensity: 1.6,
      roughness: 0.3
    });

    if (kind === 'health') {
      holder.add(new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.22, 0.22), glowMat));
      holder.add(new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.7, 0.22), glowMat));
    } else if (kind === 'armor') {
      holder.add(new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.28, 0.55, 6), glowMat));
    } else if (kind === 'ammo') {
      for (const offsetX of [-0.15, 0, 0.15]) {
        const shell = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.45, 8), glowMat);
        shell.position.x = offsetX;
        holder.add(shell);
      }
    } else if (kind === 'cash') {
      const bills = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.18, 0.32), glowMat);
      const bandMat = new THREE.MeshStandardMaterial({
        color: 0xfde047,
        emissive: 0xfacc15,
        emissiveIntensity: 1.2,
        roughness: 0.35
      });
      const band = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.20, 0.34), bandMat);
      holder.add(bills, band);
    } else {
      holder.add(new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.45, 0.45), glowMat));
    }

    const auraSphere = new THREE.Mesh(
      new THREE.SphereGeometry(0.68, 12, 10),
      new THREE.MeshBasicMaterial({
        color: new THREE.Color(tintHex),
        transparent: true,
        opacity: 0.24,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      })
    );
    holder.add(auraSphere);

    const baseRing = new THREE.Mesh(
      new THREE.RingGeometry(0.55, 0.75, 24),
      new THREE.MeshBasicMaterial({
        color: new THREE.Color(tintHex).multiplyScalar(1.8),
        transparent: true,
        opacity: 0.6,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      })
    );
    baseRing.rotation.x = -Math.PI * 0.5;
    baseRing.position.y = -0.7;
    holder.add(baseRing);

    return holder;
  },

  spawn(kind, px, pz, canRespawn) {
    const iconGroup = this.icon(kind);
    iconGroup.position.set(px, World.groundAt(px, pz) + 1, pz);
    this.game.scene.add(iconGroup);

    const record = { kind, x: px, z: pz, mesh: iconGroup, active: true, respawn: canRespawn, timer: 0 };
    this.items.push(record);
    return record;
  },

  drop(kind, x, z, value) {
    if (!this.game || !this.game.scene) return null;
    if (!this.drops) this.drops = [];

    while (this.drops.length >= DROP_CAP) {
      const oldest = this.drops.shift();
      if (oldest && oldest.mesh) this.game.scene.remove(oldest.mesh);
    }

    const iconGroup = this.icon(kind);
    iconGroup.scale.setScalar(0.82);
    const groundY = typeof World !== 'undefined' && World.groundAt ? World.groundAt(x, z) : 0;
    iconGroup.position.set(x, groundY + 0.75, z);
    this.game.scene.add(iconGroup);

    const dropRecord = {
      kind,
      x,
      z,
      value: value != null ? value : (kind === 'cash' ? 20 : 18),
      mesh: iconGroup,
      ttl: DROP_TTL,
      phase: Math.random() * Math.PI * 2
    };
    this.drops.push(dropRecord);
    return dropRecord;
  },

  take(record) {
    const game = this.game;
    const avatar = game.player;

    if (record.kind === 'health') {
      if (game.hp >= 100) return;
      game.hp = 100;
      if (game.hud) game.hud.notify('+ Health');
    } else if (record.kind === 'armor') {
      if (avatar.armor >= 100) return;
      avatar.armor = 100;
      if (game.hud) game.hud.notify('+ Armor');
    } else if (record.kind === 'ammo') {
      avatar.ammo.pistol += 24;
      if (avatar.owned.smg) avatar.ammo.smg += 60;
      if (avatar.owned.shotgun) avatar.ammo.shotgun += 12;
      if (avatar.owned.rifle) avatar.ammo.rifle += 36;
      if (game.hud) game.hud.notify('+ Ammo');
    } else if (record.kind === 'package') {
      if (game.hud) game.hud.notify('Picked up cargo');
    }

    record.active = false;
    record.timer = 60;
    Sound.sting && Sound.sting('pickup');
  },

  _collectDrop(dropRecord) {
    const game = this.game;
    const avatar = game.player;
    if (dropRecord.kind === 'cash') {
      const amt = Math.max(1, Math.round(dropRecord.value || 20));
      game.cash += amt;
      if (game.hud) game.hud.notify(`+$${amt}`);
      Sound.sting && Sound.sting('cash');
    } else if (dropRecord.kind === 'ammo') {
      const base = Math.max(1, Math.round(dropRecord.value || 18));
      avatar.ammo.pistol = (avatar.ammo.pistol || 0) + base;
      if (avatar.owned.smg) avatar.ammo.smg = (avatar.ammo.smg || 0) + Math.round(base * 1.5);
      if (avatar.owned.shotgun) avatar.ammo.shotgun = (avatar.ammo.shotgun || 0) + Math.max(4, Math.round(base * 0.35));
      if (avatar.owned.rifle) avatar.ammo.rifle = (avatar.ammo.rifle || 0) + base;
      if (game.hud) game.hud.notify('+ Ammo');
      Sound.sting && Sound.sting('pickup');
    }
  },

  update(dt) {
    const game = this.game;
    const heroPos = game.player.pos;

    for (const record of this.items) {
      record.mesh.rotation.y += dt * 2;
      record.mesh.position.y =
        World.groundAt(record.x, record.z) + 1 + Math.sin(game.elapsed * 2 + record.x) * 0.12;

      if (!record.active) {
        record.mesh.visible = false;
        if (record.respawn) {
          record.timer -= dt;
          if (record.timer <= 0) record.active = true;
        }
        continue;
      }

      record.mesh.visible = true;
      if (game.driving && record.kind === 'package') continue;

      const closeXZ = Math.hypot(heroPos.x - record.x, heroPos.z - record.z) < 1.6;
      const closeY = Math.abs(heroPos.y + 1 - record.mesh.position.y) < 2.5;
      if (closeXZ && closeY) this.take(record);
    }

    if (this.drops && this.drops.length) {
      for (let i = this.drops.length - 1; i >= 0; i--) {
        const dropRecord = this.drops[i];
        dropRecord.ttl -= dt;
        if (dropRecord.ttl <= 0) {
          if (dropRecord.mesh) game.scene.remove(dropRecord.mesh);
          this.drops.splice(i, 1);
          continue;
        }

        const groundY = typeof World !== 'undefined' && World.groundAt
          ? World.groundAt(dropRecord.x, dropRecord.z)
          : 0;
        dropRecord.mesh.rotation.y += dt * 2.6;
        dropRecord.mesh.position.y =
          groundY + 0.75 + Math.sin(game.elapsed * 3.2 + dropRecord.phase) * 0.12;
        dropRecord.mesh.visible = dropRecord.ttl > 5 || Math.floor(dropRecord.ttl * 8) % 2 === 0;

        const closeXZ = Math.hypot(heroPos.x - dropRecord.x, heroPos.z - dropRecord.z) < 1.8;
        const closeY = Math.abs(heroPos.y + 0.8 - dropRecord.mesh.position.y) < 2.5;
        if (closeXZ && closeY && !game.player.dead) {
          this._collectDrop(dropRecord);
          if (dropRecord.mesh) game.scene.remove(dropRecord.mesh);
          this.drops.splice(i, 1);
        }
      }
    }
  }
};

function _shopFrontPos(kind, fallbackX, fallbackZ) {
  if (typeof Shops !== 'undefined' && Shops.list) {
    const s = Shops.list.find((it) => it.kind === kind);
    if (s) return new THREE.Vector3(s.x, 0, s.z);
  }
  return new THREE.Vector3(fallbackX, 0, fallbackZ);
}

function _spawnSyndicatePed(game, x, z, opts = {}) {
  const ped = new Ped(game.scene, 'civ');
  const look = Object.assign({}, Humanoid.randomLook(Math.random, 'player'), {
    fur: opts.boss ? 0x223047 : 0x2a3545,
    skin: opts.boss ? 0x8da4be : 0x6c88a8,
    shirt: 0x0d121a,
    shorts: 0x0a0e14,
    outfit: opts.boss ? 'polo' : 'hoodie',
    boss: !!opts.boss,
    shades: !!opts.boss || Math.random() < 0.5,
    scar: !!opts.boss,
    chain: !!opts.boss,
    headband: false
  });
  if (ped.rig && ped.rig.mesh) game.scene.remove(ped.rig.mesh);
  ped.look = look;
  ped.rig = new Rig(look);
  ped.mesh = ped.rig.mesh;
  game.scene.add(ped.mesh);
  if (opts.armed) {
    ped.weaponKind = opts.weapon || 'pistol';
    ped.gun = makeGunMesh(ped.weaponKind);
    ped.rig.b.wristR.add(ped.gun);
    ped.gun.visible = true;
    ped.temper = 'shooter';
    ped.state = 'shoot';
  } else {
    ped.temper = 'boxer';
    ped.state = 'box';
  }
  const blk = (typeof World !== 'undefined' && World.blocks && World.blocks[0]) || null;
  ped.place({ x, z, block: blk, side: 0 });
  // place() turns everyone into a stroller, and may seat them on a bench: put the thug back on his spot, ready to fight.
  ped.standAt(x, z);
  ped.state = opts.armed ? 'shoot' : 'box';
  if (opts.armed && ped.gun) ped.gun.visible = true;
  ped.health = opts.health || 55;
  ped.timer = 120;
  ped.missionEnemy = true;
  game.peds.push(ped);
  return ped;
}

// Mission cars turn back into ordinary traffic. After a failed attempt the car goes away, unless Lofi is sitting in it.
function _releaseMissionCar(game, veh, failed) {
  if (!veh) return;
  veh.mission = false;
  if (!failed || veh === game.currentCar) return;
  const slot = game.cars.indexOf(veh);
  if (slot === -1) return;
  game.cars.splice(slot, 1);
  veh.dispose();
}

function _clearMissionPackages(game) {
  for (let i = Pickups.items.length - 1; i >= 0; i--) {
    if (Pickups.items[i].kind !== 'package') continue;
    game.scene.remove(Pickups.items[i].mesh);
    Pickups.items.splice(i, 1);
  }
}

function _cleanupMissionPeds(game, list) {
  if (!list || !list.length) return;
  for (const ped of list) {
    if (!ped) continue;
    if (ped.mesh && ped.mesh.parent) ped.mesh.parent.remove(ped.mesh);
    const idx = game.peds.indexOf(ped);
    if (idx !== -1) game.peds.splice(idx, 1);
  }
}

// Six-chapter Frost City storyline campaign (Lofi vs. Viktor "Black Ice" Kaine)
const MISSION_LIST = [{
    id: 'brawl',
    title: '01 · COLD OPEN',
    subtitle: "MARCO'S SLICE & STEAM",
    reward: 1000,
    hint: "Walk into the pink marker inside Lofi's House to start Mission 01.",
    onFootOnly: true,
    giverPos() {
      if (typeof Shops !== 'undefined' && Shops.prologuePos) {
        return new THREE.Vector3(Shops.prologuePos.x, Shops.prologuePos.y || 0, Shops.prologuePos.z);
      }
      const plaza = World.blocks.find((blk) => blk.gx === 3 && blk.gz === 3) || World.blocks[0];
      return new THREE.Vector3(plaza.cx, 0, plaza.cz - 14);
    },
    start(game, ctrl) {
      ctrl.stage = 0;
      ctrl.data.marco = _shopFrontPos('food', World.lines[3], World.lines[4]);
      ctrl.data.rivals = [];
      if (game.hud) {
        game.hud.help("Drive or run to Marco's Slice & Steam (blue beacon) — Black Ice's thugs are shaking him down!", 8);
      }
    },
    update(game, ctrl) {
      const marco = ctrl.data.marco;
      if (ctrl.stage === 0) {
        const d = Math.round(_planarDist(game.focusPos(), marco));
        // His car first, unless he prefers to walk
        const home = Safehouse.pos(), car = game.heroCar;
        if (game.driving || _planarDist(game.player.pos, home) > 48) ctrl.data.off = true;
        if (!ctrl.data.off && car && !car.destroyed && _planarDist(car.pos, home) < 40) {
          ctrl.objective('Take your car from the garage next to the house', { x: car.pos.x, z: car.pos.z }, 'mission');
          return null;
        }
        ctrl.objective(d < 22 ? 'Walk into Slice & Steam and talk to Marco' : `Head to Marco's Slice & Steam (${d}m)`, marco, 'mission');
        if (d < 5 && !game.driving) {
          ctrl.stage = 1;
          // The thugs wait in the street outside his door.
          for (let k = 0; k < 3; k++) {
            const thug = _spawnSyndicatePed(game, marco.x + (k - 1) * 2.1, marco.z + 10.4 + (k % 2) * 1.2, { health: 45 });
            thug.mesh.position.copy(thug.pos);
            thug.mesh.rotation.y = Math.PI;
            ctrl.data.rivals.push(thug);
          }
          const fight = () => {
            Police.clear(true); // whatever happened on the way here, this fight is Lofi's alone
            const first = ctrl.data.rivals[0];
            if (first && first.say) first.say('fight');
            if (!game.hud) return;
            game.hud.help(U.tip(
              `${Controls.hint('aim')}: hold to Guard. ${Controls.hint('fire')}: 3-hit combo! Knock out all 3 Black Ice enforcers.`,
              'Hold the shield button to Guard, tap the big button for a 3-hit combo! Knock out all 3 Black Ice enforcers.'
            ), 8);
          };
          Story.play(game, 'brawl', fight);
        }
        return null;
      }

      const standing = ctrl.data.rivals.filter((r) => !r.dead);
      if (!standing.length) return 'pass';
      const closest = standing.reduce((best, cur) =>
        _planarDist(cur.pos, game.player.pos) < _planarDist(best.pos, game.player.pos) ? cur : best
      );
      ctrl.objective(
        `Clear Black Ice's thugs outside Marco's (${3 - standing.length}/3)`,
        closest.pos,
        'enemy'
      );
      return null;
    },
    cleanup(game, ctrl) {
      _cleanupMissionPeds(game, ctrl.data.rivals);
    },
    after(game) {
      if (game.hud) {
        game.hud.help("Marco is safe! Head to the Glacier Plaza Water Tower (pink marker) to check on Lofi's Clean Water Drive.", 8);
      }
    }
  },
  {
    id: 'water',
    title: '02 · CLEAN WATER',
    subtitle: 'GLACIER PLAZA WATER DRIVE',
    reward: 500,
    onFootOnly: true,
    hint: 'Head to the Glacier Plaza Water Tower (pink marker) to learn how the Lofi Clean Water Drive works.',
    giverPos() {
      if (typeof LofiWater !== 'undefined' && LofiWater.at) {
        return new THREE.Vector3(LofiWater.at.x, 0, LofiWater.at.z);
      }
      const plaza = World.blocks.find((blk) => blk.gx === 3 && blk.gz === 3) || World.blocks[0];
      return new THREE.Vector3(plaza.cx + 11, 0, plaza.cz - 0.6);
    },
    start(game, ctrl) {
      ctrl.stage = 0;
      ctrl.data.seenModal = false;
      ctrl.data.hadFlow = typeof LofiWater !== 'undefined' && !!LofiWater.flows;
      if (game.hud) {
        game.hud.help("Lofi's Water Tower funds real clean water on Sui Mainnet. Read the 2-step guide — no donation needed to continue!", 9);
      }
      if (typeof LofiWater !== 'undefined' && LofiWater.open) {
        LofiWater.open(game);
        ctrl.data.seenModal = true;
        ctrl.stage = 1;
      }
    },
    update(game, ctrl) {
      const tower = this.giverPos();
      if (ctrl.stage === 0) {
        ctrl.objective('Open the Water Drive panel' + U.tip(` (press ${Controls.hint('shop')})`, ' (tap interact)'), tower, 'mission');
        if (typeof LofiWater !== 'undefined' && LofiWater.isOpen) {
          ctrl.data.seenModal = true;
          ctrl.stage = 1;
        }
        return null;
      }
      ctrl.objective('Read how the Water Drive works, then click Got it to continue', tower, 'mission');
      if (typeof LofiWater === 'undefined' || !LofiWater.isOpen || (!ctrl.data.hadFlow && LofiWater.flows)) {
        return 'pass';
      }
      return null;
    },
    cleanup() {},
    after(game) {
      if (game.hud) {
        game.hud.help('Water Drive checked! Head to the pink marker downtown to meet Les-Yeti for Mission 03.', 8);
      }
    }
  },
  {
    id: 'slalom',
    title: '03 · HOT PLATES',
    subtitle: 'BOOST & RESPRAY',
    scene: true,
    onFootOnly: true,
    reward: 1500,
    hint: 'Head to the pink marker in Frost Downtown to meet Les-Yeti for Mission 03.',
    giverPos() {
      return new THREE.Vector3(World.lines[2] - 8, 0, World.lines[4] + 8);
    },
    start(game, ctrl) {
      ctrl.stage = 0;
      const gPos = this.giverPos();
      const carX = World.lines[2];
      const carZ = World.lines[4] - 10;
      const courier = new Vehicle(game.scene, carX, carZ, 0, 0x11161f, 'sport');
      courier.ai = null;
      courier.parked = true;
      courier.mission = true;
      courier.name = 'Black Ice Courier';
      game.cars.push(courier);
      ctrl.data.car = courier;
      ctrl.data.spray = _shopFrontPos('spray', World.lines[4], World.lines[3]);
      if (game.hud) {
        game.hud.help("Les-Yeti: Boost Kaine's black courier car right ahead" + U.tip(` (press ${Controls.hint('enter')})`, '') + ", then hit Spray n Drive!", 8);
      }
    },
    update(game, ctrl) {
      const courier = ctrl.data.car;
      if (!courier || courier.destroyed) return { fail: 'The courier car was wrecked' };
      if (courier.sunk || !game.cars.includes(courier)) return { fail: 'The courier car was lost' };

      if (ctrl.stage === 0) {
        ctrl.objective("Steal Black Ice's black courier coupe" + U.tip(` (press ${Controls.hint('enter')})`, ''), courier.pos, 'mission');
        if (game.driving && game.currentCar === courier) {
          ctrl.stage = 1;
          Police.setLevel(2);
          if (game.hud) game.hud.notify('FROST PATROL SPOTTED THE PLATES! Get to Spray n Drive!');
        }
        return null;
      }

      const spray = ctrl.data.spray;
      const d = Math.round(_planarDist(courier.pos, spray));
      if (!game.driving || game.currentCar !== courier) {
        ctrl.objective('Get back into the Black Ice courier car!', courier.pos, 'mission');
        return null;
      }
      ctrl.objective(`Shake Frost Patrol & drive into Spray n Drive (${d}m)`, spray, 'mission');
      if (d < 11) {
        if (courier.paint) courier.paint.color.copy(U.C(0x0ea5e9));
        courier.health = 100;
        Police.clear(false);
        Sound.sting && Sound.sting('pickup');
        return 'pass';
      }
      return null;
    },
    cleanup(game, ctrl, failed) {
      _releaseMissionCar(game, ctrl.data.car, failed);
    },
    after(game) {
      if (game.hud) {
        game.hud.help('Clean plates! Head to Cold Steel Armory (pink marker) for Mission 04.', 8);
      }
    }
  },
  {
    id: 'lighthouse',
    title: '04 · STEEL & SNOW',
    subtitle: 'HARBOR PIER RAID',
    scene: true,
    reward: 2200,
    hint: 'Head to Cold Steel Armory (pink marker) to gear up for Mission 04.',
    onFootOnly: true,
    giverPos() {
      return _shopFrontPos('guns', World.lines[1] + 10, World.lines[3]);
    },
    start(game, ctrl) {
      ctrl.stage = 0;
      ctrl.data.pier = new THREE.Vector3(World.shoreX - 88, 0, 40);
      ctrl.data.drop = new THREE.Vector3(World.shoreX - 96, 0, 40);
      ctrl.data.guards = [];
      // Unlock Frost SMG permanently for the dock raid
      game.player.owned.smg = true;
      game.player.ammo.smg = Math.max(game.player.ammo.smg || 0, 150);
      game.player.clip.smg = 30;
      game.player.selectWeapon('smg');
      Pickups.spawn('package', ctrl.data.drop.x, ctrl.data.drop.z, false);
      if (game.hud) {
        game.hud.help('Frost SMG unlocked' + U.tip(` (${Controls.hint('smg')})`, '') + '! Head west to the Harbor Pier and raid Black Ice’s shipment.', 8);
      }
    },
    update(game, ctrl) {
      if (ctrl.stage === 0) {
        const d = Math.round(_planarDist(game.focusPos(), ctrl.data.pier));
        ctrl.objective(`Head to Harbor Pier to ambush Kaine's dock shipment (${d}m)`, ctrl.data.pier, 'mission');
        if (d < 34) {
          ctrl.stage = 1;
          for (let k = 0; k < 3; k++) {
            const g = _spawnSyndicatePed(game, ctrl.data.drop.x + 6 + k * 3.2, ctrl.data.drop.z + (k - 1) * 2.4, {
              armed: true,
              weapon: 'pistol',
              health: 55
            });
            ctrl.data.guards.push(g);
          }
          if (game.hud) game.hud.notify("Black Ice's dock guards spotted you!");
        }
        return null;
      }

      if (ctrl.stage === 1) {
        const alive = ctrl.data.guards.filter((g) => !g.dead);
        const crateActive = Pickups.items.some((it) => it.kind === 'package' && it.active);
        if (alive.length > 0) {
          const closest = alive.reduce((best, cur) =>
            _planarDist(cur.pos, game.player.pos) < _planarDist(best.pos, game.player.pos) ? cur : best
          );
          ctrl.objective(`Eliminate Black Ice dock guards (${3 - alive.length}/3)`, closest.pos, 'enemy');
        } else if (crateActive) {
          ctrl.objective('Grab the glowing contraband crate on the pier', ctrl.data.drop, 'mission');
        } else {
          ctrl.stage = 2;
          Police.setLevel(2);
          if (game.hud) game.hud.notify('Contraband secured! Lose Frost Patrol and return home!');
        }
        return null;
      }

      if (ctrl.stage === 2) {
        if (Police.wanted > 0) {
          ctrl.objective(`Lose Frost Patrol (${Police.wanted}★) before heading home`, null);
        } else {
          ctrl.stage = 3;
        }
        return null;
      }

      const home = Safehouse.pos();
      ctrl.objective("Return to Lofi's House to stash the contraband", home, 'mission');
      if (Police.wanted > 0) ctrl.stage = 2;
      if (_planarDist(game.focusPos(), home) < 7) return 'pass';
      return null;
    },
    cleanup(game, ctrl) {
      _cleanupMissionPeds(game, ctrl.data.guards);
      _clearMissionPackages(game);
    },
    after(game) {
      if (game.hud) {
        game.hud.help('Dock raid done! Head to Glacier Plaza (pink marker) for Mission 05.', 8);
      }
    }
  },
  {
    id: 'convoy',
    title: '05 · HIGH HEAT',
    subtitle: 'BLACK ICE LEDGER INTERCEPT',
    scene: true,
    reward: 3200,
    hint: 'Head to Glacier Plaza (pink marker) to intercept Kaine’s armored Ledger SUV.',
    giverPos() {
      const plaza = World.blocks.find((blk) => blk.gx === 3 && blk.gz === 3) || World.blocks[0];
      return new THREE.Vector3(plaza.cx, 0, plaza.cz - 14);
    },
    start(game, ctrl) {
      const startX = World.lines[5];
      const startZ = World.lines[5] - 28;
      const rogue = new Vehicle(game.scene, startX, startZ, Math.PI, 0x11161f, 'suv');
      Traffic.assign(rogue, {
        x: startX,
        z: startZ,
        dir: Math.PI,
        axis: 'z',
        line: 5,
        sgn: -1,
        lane: 2.1
      });
      rogue.cruise = 21;
      rogue.reckless = true;
      rogue.health = 105;
      rogue.mission = true;
      Traffic.cars.push(rogue);

      ctrl.data.car = rogue;
      ctrl.stage = 0;
      if (game.hud) {
        game.hud.help("Ram or shoot Black Ice's armored Ledger SUV to force it to drop the ledger!", 8);
      }
    },
    update(game, ctrl) {
      const rogue = ctrl.data.car;
      if (ctrl.stage === 0) {
        ctrl.objective("Intercept & wreck Black Ice's armored Ledger SUV", rogue.pos, 'enemy');
        if (rogue.sunk) return { fail: 'The Ledger went down with the SUV' };
        if (rogue.destroyed) {
          ctrl.stage = 1;
          ctrl.data.core = new THREE.Vector3(rogue.pos.x + 3, 0, rogue.pos.z + 2);
          Pickups.spawn('package', ctrl.data.core.x, ctrl.data.core.z, false);
        }
        if (_planarDist(rogue.pos, game.focusPos()) > 380) {
          return { fail: 'The armored Ledger SUV escaped' };
        }
      } else if (ctrl.stage === 1) {
        ctrl.objective('Glacier Ledger dropped! Step out and grab it', ctrl.data.core, 'mission');
        const coreAvailable = Pickups.items.some((it) => it.kind === 'package' && it.active);
        if (!coreAvailable) {
          ctrl.stage = 2;
          Police.setLevel(3);
          if (game.hud) game.hud.notify('3★ HIGH HEAT! Frost Patrol tactical SUVs inbound!');
        }
      } else {
        const home = Safehouse.pos();
        if (Police.wanted > 0) {
          ctrl.objective(`Lose Frost Patrol (${Police.wanted}★) and return to Lofi's House`, null);
        } else {
          ctrl.objective("Deliver the Glacier Ledger to Lofi's House", home, 'mission');
          if (_planarDist(game.focusPos(), home) < 7) return 'pass';
        }
      }
      return null;
    },
    cleanup(game, ctrl, failed) {
      _releaseMissionCar(game, ctrl.data.car, failed);
      _clearMissionPackages(game);
    },
    after(game) {
      if (game.hud) {
        game.hud.help('Final Chapter unlocked in North-West Frost Downtown: Take down Viktor Kaine (Black Ice)!', 9);
      }
    }
  },
  {
    id: 'king',
    title: '06 · MELTDOWN',
    subtitle: 'VIKTOR KAINE SHOWDOWN',
    scene: true,
    onFootOnly: true,
    reward: 6000,
    hint: 'Head to Frost Downtown (pink marker) for the final showdown with Viktor Kaine (Black Ice).',
    giverPos() {
      const dtBlock = World.blocks.find((blk) => blk.type === 'downtown') || World.blocks[0];
      return new THREE.Vector3(dtBlock.cx - World.BLOCK * 0.5 + 2, 0, dtBlock.cz);
    },
    start(game, ctrl) {
      ctrl.stage = 0;
      const origin = this.giverPos();
      const suv = new Vehicle(game.scene, origin.x + 12, origin.z + 18, -Math.PI * 0.65, 0x11161f, 'suv');
      suv.ai = null;
      suv.parked = true;
      suv.mission = true;
      suv.name = "Black Ice's Armored SUV";
      game.cars.push(suv);
      ctrl.data.suv = suv;

      // Spawn Viktor "Black Ice" Kaine himself in his real 3D boss outfit + 2 SMG bodyguards!
      const viktor = _spawnSyndicatePed(game, origin.x + 8, origin.z + 17, {
        boss: true,
        armed: true,
        weapon: 'smg',
        health: 160
      });
      Speech.caption('viktor', 'Put him on ice!', 3);
      const guardA = _spawnSyndicatePed(game, origin.x + 14, origin.z + 13, { armed: true, weapon: 'smg', health: 75 });
      const guardB = _spawnSyndicatePed(game, origin.x + 14, origin.z + 23, { armed: true, weapon: 'pistol', health: 75 });
      ctrl.data.viktor = viktor;
      ctrl.data.crew = [viktor, guardA, guardB];

      Police.setLevel(3);
      if (game.hud) {
        game.hud.help('Beat Viktor Kaine (Black Ice) and his bodyguards to take back Frost City!', 9);
      }
    },
    update(game, ctrl, dt = 0) {
      if (ctrl.stage === 0) {
        const alive = ctrl.data.crew.filter((p) => !p.dead);
        if (!alive.length) {
          ctrl.stage = 1;
          ctrl.data.wait = 1.4;
          // The ledger from mission 4 names every officer on his payroll, so the patrol stands down.
          Police.clear(true);
          return null;
        }
        const priority = !ctrl.data.viktor.dead ? ctrl.data.viktor : alive[0];
        const tag = !ctrl.data.viktor.dead
          ? `Take down Viktor Kaine (Black Ice) & crew (${3 - alive.length}/3)`
          : `Finish remaining Black Ice guards (${3 - alive.length}/3)`;
        ctrl.objective(tag, priority.pos, 'enemy');
        return null;
      }

      if (ctrl.stage === 1) {
        ctrl.objective('', null);
        ctrl.data.wait -= dt;
        if (ctrl.data.wait > 0) return null;
        ctrl.stage = 2;
        for (const p of ctrl.data.crew) if (p.mesh) p.mesh.visible = false;
        Story.play(game, 'ending', () => {
          game.goHome();
          ctrl.stage = 3;
        });
        return null;
      }
      return ctrl.stage === 3 ? 'pass' : null;
    },
    cleanup(game, ctrl, failed) {
      _cleanupMissionPeds(game, ctrl.data.crew);
      _releaseMissionCar(game, ctrl.data.suv, failed);
    },
    after(game) {
      if (game.hud) {
        game.hud.help("Frost City is yours. Viktor's black SUV is parked outside, and it's yours too.", 10);
      }
      game.placeTrophyCar();
    }
  }
];

function _buildBeaconGeometry() {
  const cyl = new THREE.CylinderGeometry(1, 1, 1, 40, 1, true);
  cyl.translate(0, 0.5, 0);
  const posAttr = cyl.attributes.position;
  const vertColors = [];
  for (let i = 0; i < posAttr.count; i++) {
    const fade = 1 - posAttr.getY(i);
    vertColors.push(fade, fade, fade);
  }
  cyl.setAttribute('color', new THREE.Float32BufferAttribute(vertColors, 3));
  return cyl;
}

// 1 from a distance, 0 when the camera is inside a glowing marker of this radius.
function _glowFade(camera, x, z, radius) {
  if (!camera) return 1;
  return U.smooth(radius + 0.4, radius + 5.5, Math.hypot(camera.position.x - x, camera.position.z - z));
}

function _createViceBeacon(colorHex, radius, height = 5.5) {
  const grp = new THREE.Group();
  const baseColor = new THREE.Color(colorHex);

  const outerMat = new THREE.MeshBasicMaterial({
    color: baseColor.clone().multiplyScalar(1.35),
    transparent: true,
    opacity: 0.42,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
    vertexColors: true
  });
  const outerCyl = new THREE.Mesh(_buildBeaconGeometry(), outerMat);
  outerCyl.scale.set(radius, height, radius);
  outerCyl.renderOrder = 4;
  grp.add(outerCyl);

  const groundRing = new THREE.Mesh(
    new THREE.RingGeometry(radius * 0.84, radius * 1.12, 36),
    new THREE.MeshBasicMaterial({
      color: baseColor.clone().multiplyScalar(1.45),
      transparent: true,
      opacity: 0.68,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide
    })
  );
  groundRing.rotation.x = -Math.PI * 0.5;
  groundRing.position.y = 0.06;
  groundRing.renderOrder = 4;
  grp.add(groundRing);

  const innerRing = new THREE.Mesh(
    new THREE.TorusGeometry(radius * 0.84, 0.045, 8, 36),
    new THREE.MeshBasicMaterial({
      color: baseColor.clone().multiplyScalar(1.6),
      transparent: true,
      opacity: 0.55,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    })
  );
  innerRing.rotation.x = Math.PI * 0.5;
  innerRing.position.y = 0.2;
  innerRing.renderOrder = 4;
  grp.add(innerRing);

  grp.userData = { outerCyl, outerMat, groundRing, innerRing, height };
  return grp;
}

const Missions = {
  index: 0,
  active: null,
  stage: 0,
  time: 0,
  data: {},
  markers: [],
  completed: 0,

  get list() {
    return MISSION_LIST;
  },

  get next() {
    return this.list[this.index] || null;
  },

  init(game) {
    this.game = game;
    this.markers = [];
    this.target = null;

    this.startMarker = _createViceBeacon(0xff3d9a, 1.65, 5.5);
    this.targetMarker = _createViceBeacon(0x38bdf8, 2.6, 5.5);
    this.markerMat = this.startMarker.userData.outerMat;
    this.targetMat = this.targetMarker.userData.outerMat;

    game.scene.add(this.startMarker);
    game.scene.add(this.targetMarker);
    Pickups.init(game);
  },

  serialize() {
    return { index: this.index, completed: this.completed, seen: Story.seen };
  },

  restore(snapshot) {
    if (!snapshot) return;
    this.index = snapshot.index || 0;
    this.completed = snapshot.completed || 0;
    Story.seen = Object.assign({}, snapshot.seen);
  },

  objective(label, loc, tone) {
    this.text = label;
    this.target = loc ? { x: loc.x, z: loc.z, color: tone || 'mission' } : null;
    if (this.game.hud) this.game.hud.objective(label);
  },

  start(quest) {
    // The mission's scene plays first; the job itself starts when it ends.
    if (quest.scene && Story.has(quest.id) && Story.play(this.game, quest.id, () => this.start(quest))) return;
    this.active = quest;
    this.stage = 0;
    this.time = 0;
    this.data = {};
    if (this.game.hud) this.game.hud.banner(quest.title, quest.subtitle, 'mission', 3.2);
    Sound.sting && Sound.sting('start');
    quest.start(this.game, this);
  },

  fail(cause) {
    const quest = this.active;
    const game = this.game;
    if (!quest) return;

    this.active = null;
    this.target = null;
    if (game.hud) {
      game.hud.banner('MISSION FAILED', cause, 'fail', 4);
      game.hud.objective('');
      game.hud.help(`Mission failed. Return to the glowing marker to retry ${quest.title}.`, 7);
    }
    Sound.sting && Sound.sting('fail');
    if (quest.cleanup) quest.cleanup(game, this, true);
  },

  // Drops the running mission without the failure banner, for a new game.
  abandon() {
    const quest = this.active;
    this.active = null;
    this.target = null;
    if (this.game.hud) this.game.hud.objective('');
    if (quest && quest.cleanup) quest.cleanup(this.game, this, true);
  },

  // Cars the running mission still needs: traffic streaming must leave them alone.
  owns(veh) {
    return !!this.active && (veh === this.data.car || veh === this.data.suv);
  },

  pass() {
    const quest = this.active;
    const game = this.game;
    game.cash += quest.reward;
    this.completed++;
    const peak = Math.max(this._wantedPeak || 0, typeof Police !== 'undefined' ? Police.wanted || 0 : 0);
    if (game && Array.isArray(game.completedMissionLog)) {
      const mId = this.completed;
      if (!game.completedMissionLog.some((m) => m.missionId === mId)) {
        game.completedMissionLog.push({
          missionId: mId,
          title: quest.title || quest.name || quest.id || `Mission ${mId}`,
          wantedPeak: peak
        });
      }
    }
    this._wantedPeak = 0;
    this.active = null;
    this.index++;
    this.target = null;

    if (game.hud) {
      game.hud.banner('MISSION PASSED', `+$${quest.reward.toLocaleString()}`, 'pass', 4.5);
      game.hud.objective('');
    }
    Sound.sting && Sound.sting('pass');
    if (quest.cleanup) quest.cleanup(game, this);
    if (quest.after) quest.after(game, this);
    game.save();
  },

  update(dt) {
    const game = this.game;
    const focus = game.focusPos();
    const clock = game.elapsed;
    const current = this.active;

    if (Lesson.active && !current) {
      // the lesson shows its own way
    } else if (current) {
      this.time += dt;
      if (typeof Police !== 'undefined') {
        this._wantedPeak = Math.max(this._wantedPeak || 0, Police.wanted || 0);
      }
      const outcome = current.update(game, this, dt);
      if (outcome === 'pass') {
        this.pass();
      } else if (outcome && outcome.fail) {
        this.fail(outcome.fail);
      }
    } else if (game.prologueDone !== false) {
      const upcoming = this.next;
      if (upcoming) {
        const startPos = upcoming.giverPos(game);
        this.target = { x: startPos.x, z: startPos.z, color: 'giver' };
        this.text = upcoming.hint;

        const trigDist = upcoming.id === 'brawl' ? 1.55 : 3.2;
        const triggered = upcoming.trigger
          ? upcoming.trigger(game)
          : Math.hypot(focus.x - startPos.x, focus.z - startPos.z) < trigDist &&
            (!upcoming.onFootOnly || !game.driving);
        if (triggered) this.start(upcoming);
      } else {
        this.target = null;
      }
    } else {
      this.target = null;
    }

    const upcoming = this.next;
    this.startMarker.visible = game.prologueDone !== false && !this.active && !Lesson.active && !!upcoming && !upcoming.trigger;
    if (this.startMarker.visible) {
      const startPos = upcoming.giverPos(game);
      this.startMarker.position.set(startPos.x, World.groundAt(startPos.x, startPos.z), startPos.z);
    }

    const showTargetBeacon = Boolean((this.active || Lesson.active) && this.target && this.target.color !== 'none');
    this.targetMarker.visible = showTargetBeacon;
    if (this.targetMarker.visible) {
      const hoverY = World.groundAt(this.target.x, this.target.z) + Math.sin(clock * 3) * 0.08;
      this.targetMarker.position.set(this.target.x, hoverY, this.target.z);
    }

    const pulse = 0.82 + Math.sin(clock * 3.6) * 0.18;
    const riseFrac = (clock * 0.45) % 1;
    for (const marker of [this.startMarker, this.targetMarker]) {
      if (marker.visible) {
        // Indoors the glow stays at knee height instead of filling the room.
        const indoors = World.surfaceAt(marker.position.x, marker.position.z) === 'indoor';
        marker.userData.height = indoors ? 1.1 : 5.5;
        marker.userData.outerCyl.scale.y = marker.userData.height;
      }
      marker.rotation.y = clock * 0.9;
      if (marker.visible && marker.userData && marker.userData.outerMat) {
        // Fades out as the camera walks into it, or its glow washes the whole picture white.
        const near = _glowFade(game.camera, marker.position.x, marker.position.z, marker.userData.outerCyl.scale.x);
        marker.userData.outerMat.opacity = 0.32 * pulse * near;
        marker.userData.groundRing.material.opacity = 0.65 * pulse * (0.35 + 0.65 * near);
        const ring = marker.userData.innerRing;
        if (ring) {
          ring.position.y = 0.15 + riseFrac * (marker.userData.height - 0.55);
          ring.material.opacity = Math.sin(riseFrac * Math.PI) * 0.68 * near;
        }
      }
    }
    Pickups.update(dt);
    Story.updateWaiting(game);
  }
};
