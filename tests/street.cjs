// Greetings, couples, gossips, benches and fight talk.
const assert = require('node:assert/strict');
const { boot } = require('./harness.cjs');

(async () => {
  const { run } = await boot({ traffic: 0, peds: 24 });
  const out = JSON.parse(run(`
    const g = Game, P = g.player, S = StreetLife, res = {}, said = [];
    g.prologueDone = true; g.running = true; g.autosave = () => {};
    g.hud = Object.assign(g.hud || {}, { notify() {}, objective() {}, banner() {}, help() {}, toggleMap() {}, vehicle() {}, radio() {} });
    Police.clear(true); Missions.active = null;
    // The game's clock drives the voices too
    let clock = 100; Speech.time = () => clock; Speech.mouth = () => 0;
    Speech.say = (who, what, o = {}) => { said.push([who, what, o.line, o.name || '']); return !!(SPEECH_LINES[who] && SPEECH_LINES[who][what]); };
    Speech.ped = (p, what, chance = 1) => { if (Math.random() > chance) return false; return Speech.say(p.voice, what); };
    const step = (sec, until) => { for (let i = 0; i < sec * 20; i++) { clock += 0.05; g.elapsed += 0.05; const x = g.pedCtx(); for (const q of g.peds) q.update(0.05, x); S.update(0.05); if (until && until()) return i / 20; } return -1; };
    const far = () => g.peds.forEach((p, i) => { if (p.kind !== 'civ') p.pos.set(-250, 0, 250); });
    far();
    const at = World.randomSidewalkPoint(Math.random, new THREE.Vector3()); P.pos.set(at.x, World.groundAt(at.x, at.z), at.z);
    const bring = (p, d) => { p.place(at); p.standAt(P.pos.x, P.pos.z + d); p.state = 'walk'; return p; };
    const civ = g.peds.filter((p) => p.kind === 'civ');
    const clear = () => { S.talk = null; said.length = 0; for (const p of civ) { if (p.pair) S.split(p.pair); p.releaseBench(); p.dead = false; p.rig.dead = 0; p.health = 48; p.state = 'walk'; p.pos.set(P.pos.x + 60, 0, P.pos.z + 60); } };
    S.cast = () => {};
    const [one, two] = civ;

    // Hello: polite people answer politely, rude ones do not, and the third time a boxer has had enough
    clear(); one.manner = 'polite'; one.greeted = 0; bring(one, 2); S.use(); step(5); res.polite = said.map((s) => s[1]);
    clear(); one.manner = 'rude'; one.greeted = 0; one.temper = 'boxer'; bring(one, 2); one.greeted = 0; S.use(); step(5); res.rude = said.map((s) => s[1]); res.named = said.every((s) => s[3] || s[0] === 'lofi');
    said.length = 0; one.state = 'walk'; one.pos.set(P.pos.x, 0, P.pos.z + 2); S.use(); step(4); one.pos.set(P.pos.x, 0, P.pos.z + 2); one.state = 'walk'; S.use(); res.third = [said.map((s) => s[1]).includes('again'), step(6, () => one.state === 'box') >= 0];

    // A couple: side by side, hand in hand, talking to each other, and one stands up for the other
    clear(); bring(one, 6); bring(two, 7); one.voice = 'tasha'; two.voice = 'kev'; S.join('love', one, two); one.pair.next = 0.5; let worst = 9, best = 9; const v = new THREE.Vector3(), w = new THREE.Vector3();
    step(12, () => { if (one.state === 'walk' && one.pair) { const side = one.pair.side > 0 ? ['wristL', 'wristR'] : ['wristR', 'wristL']; one.mesh.updateMatrixWorld(true); two.mesh.updateMatrixWorld(true); best = Math.min(best, one.rig.b[side[0]].getWorldPosition(v).distanceTo(two.rig.b[side[1]].getWorldPosition(w))); worst = Math.min(worst, Math.abs(Math.hypot(one.pos.x - two.pos.x, one.pos.z - two.pos.z) - 0.74)); } P.pos.set(one.pos.x, one.pos.y, one.pos.z - 6); });
    res.hands = best; res.worst = worst; res.state = one.state;
    res.love = said.filter((s) => s[1] === 'love').slice(0, 2); two.temper = 'chill'; two.gun = null; P.pos.set(one.pos.x, one.pos.y, one.pos.z + 1.5); one.hit(8, P.pos.clone()); step(0.3); res.partner = [said.some((s) => s[1] === 'partner'), two.state, one.pair, two.pair];

    // Gossips hush when he comes close
    clear(); bring(one, 6); bring(two, 7); one.voice = 'kev'; two.voice = 'mike'; S.join('gossip', one, two); one.pair.next = 0.2; step(3); res.gossip = said.filter((s) => s[1] === 'gossip').length; P.pos.set(one.pos.x + 2, one.pos.y, one.pos.z); one.pair.next = 0.1; said.length = 0; S.talk = null; step(1); res.hush = said.some((s) => s[1] === 'hush');

    // Sitting: a free bench, somebody joins him, talks, and he gets up when he moves
    clear(); const b = World.benches.find((s) => s.mate); res.seats = World.benches.length; P.pos.set(b.x + Math.sin(b.yaw), World.groundAt(b.x, b.z), b.z + Math.cos(b.yaw)); g.hp = 50;
    S.use(); res.sat = S.sitting; const spot = { x: b.x + Math.sin(b.yaw) * 12, z: b.z + Math.cos(b.yaw) * 12 }; two.standAt(spot.x, spot.z); two.state = 'walk'; two.walkSpeed = 1.3; two.block = two.nearestBlock(); two.target = computeCornerPoint(two.block, 0);
    res.joined = step(30, () => two.state === 'sit'); step(12); res.bench = said.filter((s) => s[1] === 'bench').length; res.rest = g.hp > 60; g.keys = { w: true }; step(0.1); g.keys = {}; res.up = !S.sitting && !b.occupied;
    // Chairs outside the pizza shop
    const diner = Shops.list.find((s) => s.kind === 'food'); res.cafe = World.benches.filter((s) => s.single && Math.hypot(s.x - diner.x, s.z - diner.z) < 14).length;

    // Fight talk
    const fight = (his, mine, proud) => { clear(); bring(one, 1.5); one.voice = 'mike'; one.temper = 'boxer'; one.state = 'box'; one.timer = 30; one.health = his; one.proud = proud; one.trashT = 0; g.hp = mine; one.update(0.05, g.pedCtx()); return [said.map((s) => s[1])[0], one.state]; };
    res.beg = fight(12, 100, false); res.defiant = fight(12, 100, true); res.winning = fight(48, 40, false);
    JSON.stringify(res);
  `));
  if (process.env.SHOW) console.log(JSON.stringify(out, null, 1));
  assert.ok(['morning', 'day', 'evening'].includes(out.polite[0]) && out.polite[1] === 'polite', 'polite answer');
  assert.ok(/^rude/.test(out.rude[1]) && out.named, 'rude answer with captions');
  assert.deepEqual(out.third, [true, true], 'third greeting');
  assert.ok(out.hands < 0.25 && out.worst < 0.1, 'hand in hand ' + out.hands + ' ' + out.worst);
  assert.ok(out.love.length === 2 && out.love[0][2] === out.love[1][2] && out.love[0][0] !== out.love[1][0], 'love talk goes in pairs');
  assert.ok(out.partner[0] && out.partner[1] === 'box' && !out.partner[2], 'the partner steps in');
  assert.ok(out.gossip === 2 && out.hush, 'gossip and hush');
  assert.ok(out.sat && out.joined >= 0 && out.bench >= 1 && out.rest && out.up, 'bench');
  assert.equal(out.cafe, 4, 'cafe chairs');
  assert.deepEqual([out.beg, out.defiant, out.winning], [['beg', 'cower'], ['defiant', 'box'], ['winning', 'box']], 'fight talk');
  console.log('PASS street.cjs: greetings, couples, gossip, benches and fight talk');
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
