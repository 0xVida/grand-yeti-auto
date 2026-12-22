// Frost City HUD & Tactical Radar Overlay
// Manages the rotating minimap, full-city atlas, GPS grid routing, vitals,
// snowflake wanted indicator, weapon readout, vehicle cluster, and notifications.

const HUD = (() => {
  const RADAR_PADDING = 260;
  const GRID_KEY_STRIDE = 100;
  const ROUTE_REFRESH_SEC = 0.8;
  const OBJECTIVE_KEYWORDS = /(FROST CLUB|Glacier GT|Avalanche|Glacier Plaza|Glacier Lighthouse|Frost Patrol|vault|garage|cops)/gi;

  const SHOP_SHAPE_BY_KIND = {
    spray: 'spray',
    food: 'pizza',
    guns: 'gun',
    clothes: 'clothes',
    fuel: 'fuel',
    spa: 'sparkle'
  };

  function drawBlipShape(ctx, shape, rad, invScale) {
    if (shape === 'square') {
      ctx.rect(-rad, -rad, rad * 2, rad * 2);
      return true;
    }
    if (shape === 'house') {
      ctx.moveTo(0, -rad * 1.3);
      ctx.lineTo(rad * 1.2, 0);
      ctx.lineTo(rad * 0.8, 0);
      ctx.lineTo(rad * 0.8, rad);
      ctx.lineTo(-rad * 0.8, rad);
      ctx.lineTo(-rad * 0.8, 0);
      ctx.lineTo(-rad * 1.2, 0);
      ctx.closePath();
      return true;
    }
    if (shape === 'spray') {
      ctx.rect(-rad * 0.65, -rad * 0.45, rad * 1.3, rad * 1.55);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#f8fafc';
      ctx.beginPath();
      ctx.rect(-rad * 0.32, -rad * 0.95, rad * 0.64, rad * 0.5);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = '#7dd3fc';
      ctx.lineWidth = 1.6 * invScale;
      ctx.beginPath();
      ctx.moveTo(rad * 0.45, -rad * 0.78);
      ctx.lineTo(rad * 1.25, -rad * 1.15);
      ctx.moveTo(rad * 0.48, -rad * 0.68);
      ctx.lineTo(rad * 1.35, -rad * 0.68);
      ctx.moveTo(rad * 0.45, -rad * 0.58);
      ctx.lineTo(rad * 1.2, -rad * 0.25);
      ctx.stroke();
      return false;
    }
    if (shape === 'gun') {
      ctx.arc(0, 0, rad * 1.05, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.6 * invScale;
      ctx.beginPath();
      ctx.moveTo(-rad * 0.7, 0);
      ctx.lineTo(rad * 0.7, 0);
      ctx.moveTo(0, -rad * 0.7);
      ctx.lineTo(0, rad * 0.7);
      ctx.stroke();
      return false;
    }
    if (shape === 'clothes') {
      ctx.moveTo(-rad * 1.1, -rad * 0.5);
      ctx.lineTo(-rad * 0.5, -rad * 1.0);
      ctx.lineTo(rad * 0.5, -rad * 1.0);
      ctx.lineTo(rad * 1.1, -rad * 0.5);
      ctx.lineTo(rad * 0.7, 0);
      ctx.lineTo(rad * 0.6, rad * 1.0);
      ctx.lineTo(-rad * 0.6, rad * 1.0);
      ctx.lineTo(-rad * 0.7, 0);
      ctx.closePath();
      return true;
    }
    if (shape === 'fuel') {
      ctx.rect(-rad * 0.75, -rad * 0.95, rad * 1.3, rad * 1.9);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = '#fde68a';
      ctx.lineWidth = 1.8 * invScale;
      ctx.beginPath();
      ctx.moveTo(rad * 0.55, -rad * 0.5);
      ctx.lineTo(rad * 1.15, -rad * 0.1);
      ctx.lineTo(rad * 1.15, rad * 0.75);
      ctx.stroke();
      return false;
    }
    if (shape === 'pizza') {
      ctx.moveTo(0, rad * 1.3);
      ctx.lineTo(-rad * 1.1, -rad * 0.9);
      ctx.lineTo(rad * 1.1, -rad * 0.9);
      ctx.closePath();
      return true;
    }
    if (shape === 'diamond') {
      ctx.moveTo(0, -rad * 1.2);
      ctx.lineTo(rad * 1.0, 0);
      ctx.lineTo(0, rad * 1.2);
      ctx.lineTo(-rad * 1.0, 0);
      ctx.closePath();
      return true;
    }
    if (shape === 'sparkle') {
      const inner = rad * 0.36;
      const outer = rad * 1.28;
      ctx.moveTo(0, -outer);
      ctx.lineTo(inner, -inner);
      ctx.lineTo(outer, 0);
      ctx.lineTo(inner, inner);
      ctx.lineTo(0, outer);
      ctx.lineTo(-inner, inner);
      ctx.lineTo(-outer, 0);
      ctx.lineTo(-inner, -inner);
      ctx.closePath();
      return true;
    }
    if (shape === 'unwanted') {
      ctx.arc(0, 0, rad * 1.05, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = '#ef4444';
      ctx.lineWidth = 2.2 * invScale;
      ctx.beginPath();
      ctx.moveTo(-rad * 0.72, -rad * 0.72);
      ctx.lineTo(rad * 0.72, rad * 0.72);
      ctx.stroke();
      return false;
    }
    ctx.arc(0, 0, rad, 0, Math.PI * 2);
    return true;
  }

  function paintHeadingArrow(ctx, w, h, scale, rot, opts, pos, yaw, project) {
    let sx = w * 0.5;
    let sy = h * 0.5 + (opts.offsetY || 0);
    if (opts.big) {
      const [px, py] = project(pos.x, pos.z);
      sx = w * 0.5 + px * scale;
      sy = h * 0.5 + py * scale;
    }

    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(rot - yaw);
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#000000';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(0, -9);
    ctx.lineTo(6.5, 7);
    ctx.lineTo(0, 3.5);
    ctx.lineTo(-6.5, 7);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    if (opts.big) {
      ctx.save();
      const label = 'YOU ARE HERE';
      ctx.font = '800 12px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
      const padX = 8;
      const boxH = 22;
      const boxW = ctx.measureText(label).width + padX * 2;
      const flipLeft = sx + 16 + boxW > w - 12;
      const bx = flipLeft ? sx - 14 - boxW : sx + 14;
      const by = sy - boxH * 0.5;

      ctx.strokeStyle = '#7dd3fc';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(sx + (flipLeft ? -8 : 8), sy);
      ctx.lineTo(flipLeft ? bx + boxW : bx, sy);
      ctx.stroke();

      ctx.fillStyle = 'rgba(6, 18, 31, 0.92)';
      ctx.fillRect(bx, by, boxW, boxH);
      ctx.strokeRect(bx, by, boxW, boxH);

      ctx.fillStyle = '#f0f9ff';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, bx + padX, sy + 0.5);
      ctx.restore();
    }
  }

  function paintWantedZone(ctx, center, wantedLevel, pulsePhase, invScale) {
    const searchRadius = 65 + wantedLevel * 22;
    ctx.save();
    ctx.strokeStyle = pulsePhase ? 'rgba(56,189,248,0.85)' : 'rgba(248,113,113,0.85)';
    ctx.fillStyle = pulsePhase ? 'rgba(56,189,248,0.10)' : 'rgba(248,113,113,0.10)';
    ctx.lineWidth = 2.5 * invScale;
    ctx.beginPath();
    ctx.arc(center[0], center[1], searchRadius, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  const overlay = {
    text(id, value) {
      const node = this.$(id);
      if (node && node._v !== value) {
        node.textContent = value;
        node._v = value;
      }
    },

    show(id, duration) {
      const node = this.$(id);
      if (!node) return;
      node.classList.add('is-visible');
      if (duration) this.timers[id] = duration;
    },

    hide(id) {
      const node = this.$(id);
      if (node) node.classList.remove('is-visible');
      delete this.timers[id];
    },

    toggleMap(isOpen) {
      const next = isOpen !== undefined ? !!isOpen : !this.bigOpen;
      this.bigOpen = next;
      if (next) {
        this.mapPanX = 0;
        this.mapPanZ = 0;
      }
      const wrap = this.$('fc-mapwrap');
      if (wrap) wrap.classList.toggle('is-visible', next);
      const isTouch = typeof TouchControls !== 'undefined' && !!TouchControls.enabled;
      if (next && !isTouch && typeof document !== 'undefined' && document.pointerLockElement && document.exitPointerLock) {
        try { document.exitPointerLock(); } catch (_) {}
      }
    },

    notify(message) {
      const tray = this.$('fc-toasts');
      if (!tray) return;
      const toast = document.createElement('div');
      toast.className = 'fc-toast';
      toast.textContent = message;
      tray.appendChild(toast);
      setTimeout(() => toast.classList.add('is-exiting'), 2200);
      setTimeout(() => toast.remove(), 2800);
    },

    help(markup, duration = 6) {
      const box = this.$('fc-help');
      if (!box) return;
      box.innerHTML = markup;
      this.show('fc-help', duration);
    },

    banner(headline, subtitle, styleKind = 'mission', duration = 4) {
      const node = this.$('fc-banner');
      if (!node) return;
      node.className = 'fc-banner';
      node.dataset.tone = styleKind;
      node.innerHTML = `<div class="fc-banner-head">${headline}</div><div class="fc-banner-sub">${subtitle || ''}</div>`;
      void node.offsetWidth;
      this.show('fc-banner', duration);
    },

    objective(prompt) {
      const node = this.$('fc-objective');
      if (!node) return;
      if (node._t !== prompt) {
        node._t = prompt;
        node.innerHTML = prompt ? prompt.replace(OBJECTIVE_KEYWORDS, '<b>$1</b>') : '';
      }
      node.classList.toggle('is-visible', !!prompt);
    },

    zone(districtName) {
      const node = this.$('fc-zone');
      if (!node || node._z === districtName) return;
      node._z = districtName;
      // Brush lettering in capitals is hard to read on a small screen
      const small = typeof TouchControls !== 'undefined' && TouchControls.enabled;
      node.textContent = small ? districtName.toLowerCase().replace(/(^|[\s-])\S/g, (c) => c.toUpperCase()) : districtName;
      this.show('fc-zone', 4);
    },

    vehicle(modelName) {
      const node = this.$('fc-vehname');
      if (!node) return;
      node.textContent = modelName;
      this.show('fc-vehname', 3);
    },

    radio(station) {
      const node = this.$('fc-radio');
      if (!node) return;
      const genreMarkup = station.genre ? `<div class="fc-radio-tag">${station.genre}</div>` : '';
      node.innerHTML = `<div class="fc-radio-title">${station.name}</div>${genreMarkup}`;
      this.show('fc-radio', 3);
    },

    flashHit(headshot = false) {
      const reticle = this.$('fc-reticle');
      if (!reticle) return;
      reticle.classList.remove('is-hit', 'is-headshot');
      void reticle.offsetWidth;
      reticle.classList.add('is-hit');
      if (headshot) reticle.classList.add('is-headshot');
      if (this._hitTimer) clearTimeout(this._hitTimer);
      this._hitTimer = setTimeout(() => {
        reticle.classList.remove('is-hit', 'is-headshot');
        this._hitTimer = null;
      }, 150);
    },

    init(gameInstance) {
      this.game = gameInstance;
      this.$ = (elId) => U.el(elId);
      this.mini = this.$('fc-minimap');
      this.big = this.$('fc-fullmap') || this.$('fc-bigmap');
      this.northEl = U.hasDOM() ? document.querySelector('.fc-radar-north') : null;
      this.mapZoom = 1;
      this.mapPanX = 0;
      this.mapPanZ = 0;
      this.timers = {};
      this.route = [];
      this.routeT = 0;
      if (U.hasDOM()) {
        this.buildStaticMap();
        this._bindTouchHUD();
        if (this.big) {
          this.big.addEventListener('wheel', (e) => {
            if (!this.bigOpen) return;
            e.preventDefault();
            const step = e.deltaY < 0 ? 1.12 : 1 / 1.12;
            this.mapZoom = U.clamp((this.mapZoom || 1) * step, 0.85, 2.4);
          }, { passive: false });
          this._bindMapTouchGestures(this.big);
        }
      }
    },

    _bindTouchHUD() {
      const stop = (e) => {
        if (e && e.stopPropagation) e.stopPropagation();
      };

      // Top-left circular radar toggles full city map
      const radarEl = this.$('fc-radar') || this.mini || (typeof document !== 'undefined' ? document.querySelector('.fc-radar-shell') : null);
      if (radarEl && !radarEl._fcTouchBound) {
        radarEl._fcTouchBound = true;
        radarEl.style.pointerEvents = 'auto';
        radarEl.style.cursor = 'pointer';
        radarEl.style.touchAction = 'manipulation';
        radarEl.addEventListener('pointerdown', stop);
        radarEl.addEventListener('touchstart', stop, { passive: true });
        radarEl.addEventListener('click', (e) => {
          e.preventDefault();
          e.stopPropagation();
          this.toggleMap(!this.bigOpen);
        });
      }

      // Top-right weapon box cycles weapons
      const weaponEl = this.$('fc-weapon') || (typeof document !== 'undefined' ? document.querySelector('.fc-weapon-box') : null) || this.$('fc-weapon-glyph');
      if (weaponEl && !weaponEl._fcTouchBound) {
        weaponEl._fcTouchBound = true;
        weaponEl.style.pointerEvents = 'auto';
        weaponEl.style.cursor = 'pointer';
        weaponEl.style.touchAction = 'manipulation';
        weaponEl.addEventListener('pointerdown', stop);
        weaponEl.addEventListener('touchstart', stop, { passive: true });
        weaponEl.addEventListener('click', (e) => {
          e.preventDefault();
          e.stopPropagation();
          if (this.game && this.game.player && this.game.player.cycleWeapon) {
            this.game.player.cycleWeapon(1);
            if (typeof Sound !== 'undefined' && Sound.ui) Sound.ui();
          }
        });
      }

      // Radio banner cycles FM stations when driving
      const radioEl = this.$('fc-radio');
      if (radioEl && !radioEl._fcTouchBound) {
        radioEl._fcTouchBound = true;
        radioEl.style.pointerEvents = 'auto';
        radioEl.style.cursor = 'pointer';
        radioEl.style.touchAction = 'manipulation';
        radioEl.addEventListener('pointerdown', stop);
        radioEl.addEventListener('touchstart', stop, { passive: true });
        radioEl.addEventListener('click', (e) => {
          e.preventDefault();
          e.stopPropagation();
          if (this.game && this.game.driving && typeof Radio !== 'undefined' && Radio.next) {
            Radio.next(1);
          }
        });
      }

      // Inject crisp × CLOSE button into Full City Map header if missing
      const mapWrap = this.$('fc-mapwrap');
      if (mapWrap && !mapWrap.querySelector('.fc-map-close')) {
        const header = mapWrap.querySelector('.fc-map-header') || mapWrap;
        const closeBtn = document.createElement('button');
        closeBtn.type = 'button';
        closeBtn.className = 'fc-map-close';
        closeBtn.setAttribute('aria-label', 'Close Map');
        closeBtn.textContent = '× CLOSE';
        closeBtn.style.cssText =
          'margin-left:auto;padding:8px 14px;border:1px solid rgba(125,211,252,0.55);' +
          'border-radius:8px;background:rgba(6,18,31,0.9);color:#f0f9ff;' +
          'font:700 13px/1 "Chakra Petch",sans-serif;letter-spacing:0.08em;' +
          'cursor:pointer;touch-action:manipulation;pointer-events:auto;z-index:20;';
        closeBtn.addEventListener('pointerdown', stop);
        closeBtn.addEventListener('touchstart', stop, { passive: true });
        closeBtn.addEventListener('click', (e) => {
          e.preventDefault();
          e.stopPropagation();
          if (typeof Sound !== 'undefined' && Sound.ui) Sound.ui();
          this.toggleMap(false);
        });
        if (header !== mapWrap) {
          header.style.display = 'flex';
          header.style.alignItems = 'center';
          header.appendChild(closeBtn);
        } else {
          closeBtn.style.position = 'absolute';
          closeBtn.style.top = '14px';
          closeBtn.style.right = '14px';
          mapWrap.appendChild(closeBtn);
        }
      }
    },

    _bindMapTouchGestures(canvas) {
      if (!canvas || canvas._fcGesturesBound) return;
      canvas._fcGesturesBound = true;
      canvas.style.touchAction = 'none';

      let lastX = 0;
      let lastY = 0;
      let dragging = false;
      let lastPinchDist = 0;

      const touchDist = (t0, t1) => Math.hypot(t1.clientX - t0.clientX, t1.clientY - t0.clientY);

      const getScale = () => {
        if (!this.bounds) return 1;
        const ext = this.bounds;
        const bw = canvas.width || 640;
        const bh = canvas.height || 480;
        const zoomMul = U.clamp(this.mapZoom || 1, 0.85, 2.4);
        return Math.min(bw / (ext.x1 - ext.x0), bh / (ext.z1 - ext.z0)) * 0.97 * zoomMul;
      };

      canvas.addEventListener('touchstart', (e) => {
        if (!this.bigOpen) return;
        e.stopPropagation();
        if (e.touches.length === 1) {
          dragging = true;
          lastPinchDist = 0;
          lastX = e.touches[0].clientX;
          lastY = e.touches[0].clientY;
        } else if (e.touches.length >= 2) {
          dragging = false;
          lastPinchDist = touchDist(e.touches[0], e.touches[1]);
        }
      }, { passive: true });

      canvas.addEventListener('touchmove', (e) => {
        if (!this.bigOpen) return;
        e.preventDefault();
        e.stopPropagation();
        if (e.touches.length === 1 && dragging) {
          const tx = e.touches[0].clientX;
          const ty = e.touches[0].clientY;
          const dx = tx - lastX;
          const dy = ty - lastY;
          lastX = tx;
          lastY = ty;
          const scale = Math.max(0.1, getScale());
          const rect = canvas.getBoundingClientRect ? canvas.getBoundingClientRect() : null;
          const pxRatioX = rect && rect.width > 0 ? canvas.width / rect.width : 1;
          const pxRatioY = rect && rect.height > 0 ? canvas.height / rect.height : 1;
          this.mapPanX = (this.mapPanX || 0) + (dx * pxRatioX) / scale;
          this.mapPanZ = (this.mapPanZ || 0) + (dy * pxRatioY) / scale;
        } else if (e.touches.length >= 2) {
          const dist = touchDist(e.touches[0], e.touches[1]);
          if (lastPinchDist > 4) {
            const factor = dist / lastPinchDist;
            this.mapZoom = U.clamp((this.mapZoom || 1) * factor, 0.85, 2.4);
          }
          lastPinchDist = dist;
        }
      }, { passive: false });

      const endGesture = (e) => {
        if (e.touches.length === 0) {
          dragging = false;
          lastPinchDist = 0;
        } else if (e.touches.length === 1) {
          dragging = true;
          lastPinchDist = 0;
          lastX = e.touches[0].clientX;
          lastY = e.touches[0].clientY;
        }
      };
      canvas.addEventListener('touchend', endGesture, { passive: true });
      canvas.addEventListener('touchcancel', endGesture, { passive: true });
    },

    buildStaticMap() {
      const x0 = World.shoreX - RADAR_PADDING;
      const x1 = World.half + RADAR_PADDING;
      const z0 = -World.half - RADAR_PADDING;
      const z1 = World.half + RADAR_PADDING;
      this.bounds = { x0: x0, x1: x1, z0: z0, z1: z1 };

      const surface = Tex.canvas(Math.ceil(x1 - x0), Math.ceil(z1 - z0));
      if (!surface) return;
      const ctx = surface.getContext('2d');
      const mapX = (wx) => x1 - wx;
      const mapZ = (wz) => z1 - wz;

      // Base arctic landmass, harbor water, and snow-covered shoreline
      ctx.fillStyle = '#1b3144';
      ctx.fillRect(0, 0, surface.width, surface.height);
      ctx.fillStyle = '#0d2c44';
      ctx.fillRect(mapX(World.shoreX), 0, surface.width - mapX(World.shoreX), surface.height);
      ctx.fillStyle = '#b9d4e6';
      ctx.fillRect(mapX(-World.half - 8), 0, mapX(World.shoreX) - mapX(-World.half - 8), surface.height);

      // City blocks by district type
      for (const blk of World.blocks) {
        if (blk.type === 'iceplaza') ctx.fillStyle = '#7dd3fc';
        else if (blk.type === 'park') ctx.fillStyle = '#4f8699';
        else ctx.fillStyle = '#2c4254';
        ctx.fillRect(mapX(blk.cx + 30), mapZ(blk.cz + 30), 60, 60);
      }

      // Arterial road grid
      ctx.fillStyle = '#8aa5b8';
      const eastEdge = mapX(-World.half - 8) + 16;
      for (const roadCoord of World.lines) {
        ctx.fillRect(mapX(roadCoord + 8), 0, 16, surface.height);
        ctx.fillRect(0, mapZ(roadCoord + 8), eastEdge, 16);
      }

      // Re-mask coast and shoreline boulevard cleanly over road overhangs
      ctx.fillStyle = '#0d2c44';
      ctx.fillRect(mapX(World.shoreX), 0, surface.width - mapX(World.shoreX), surface.height);
      ctx.fillStyle = '#b9d4e6';
      ctx.fillRect(mapX(-World.half - 8), 0, mapX(World.shoreX) - mapX(-World.half - 8), surface.height);
      ctx.fillStyle = '#8aa5b8';
      ctx.fillRect(mapX(-World.half - 8) - 16, 0, 16, surface.height);

      // Building footprints
      for (const lot of World.lots) {
        if (lot.style === 'glass') ctx.fillStyle = '#1c354c';
        else if (lot.style === 'deco') ctx.fillStyle = '#243c54';
        else ctx.fillStyle = '#1e3042';
        ctx.fillRect(mapX(lot.cx + lot.w * 0.5), mapZ(lot.cz + lot.d * 0.5), lot.w, lot.d);
      }

      // Harbor pier deck
      if (World.pier) {
        ctx.fillStyle = '#7c9eb2';
        for (const deck of World.pier.decks) {
          ctx.fillRect(mapX(deck.maxX), mapZ(deck.maxZ), deck.maxX - deck.minX, deck.maxZ - deck.minZ);
        }
      }
      this.mapImg = surface;
    },

    computeRoute(origin, dest) {
      const grid = World.lines;
      const count = grid.length;
      const clampIdx = (coord) => U.clamp(World.lineIndex(coord), 0, count - 1);
      const startNode = [clampIdx(origin.x), clampIdx(origin.z)];
      const goalNode = [clampIdx(dest.x), clampIdx(dest.z)];
      const hashNode = (node) => node[0] * GRID_KEY_STRIDE + node[1];

      const parentMap = new Map([[hashNode(startNode), null]]);
      const frontier = [startNode];
      const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];

      while (frontier.length > 0) {
        const current = frontier.shift();
        if (current[0] === goalNode[0] && current[1] === goalNode[1]) break;
        for (const [stepX, stepZ] of dirs) {
          const nextX = current[0] + stepX;
          const nextZ = current[1] + stepZ;
          if (nextX < 0 || nextZ < 0 || nextX >= count || nextZ >= count) continue;
          const nextKey = nextX * GRID_KEY_STRIDE + nextZ;
          if (parentMap.has(nextKey)) continue;
          parentMap.set(nextKey, current);
          frontier.push([nextX, nextZ]);
        }
      }

      const waypoints = [];
      let cursor = goalNode;
      while (cursor && parentMap.has(hashNode(cursor))) {
        waypoints.unshift({ x: grid[cursor[0]], z: grid[cursor[1]] });
        cursor = parentMap.get(hashNode(cursor));
      }
      return [{ x: origin.x, z: origin.z }, ...waypoints, { x: dest.x, z: dest.z }];
    },

    drawMap(ctx, width, height, centerX, centerZ, zoom, heading, opts = {}) {
      const invZoom = 1 / zoom;
      const yShift = opts.offsetY || 0;
      const project = (wx, wz) => [centerX - wx, centerZ - wz];

      ctx.save();
      ctx.clearRect(0, 0, width, height);
      ctx.translate(width * 0.5, height * 0.5 + yShift);
      ctx.rotate(heading);
      ctx.scale(zoom, zoom);

      if (this.mapImg) {
        const ext = this.bounds;
        ctx.drawImage(this.mapImg, -(ext.x1 - centerX), -(ext.z1 - centerZ));
      }

      // Active GPS route ribbon
      if (this.route.length >= 2) {
        const isTaxiRoute = typeof YetiPhone !== 'undefined' && !!YetiPhone.fare;
        ctx.strokeStyle = opts.routeColor || (isTaxiRoute ? '#facc15' : '#38bdf8');
        ctx.lineWidth = 7 * invZoom * (opts.big ? 0.6 : 1);
        ctx.lineJoin = 'round';
        ctx.globalAlpha = 0.92;
        ctx.beginPath();
        for (let idx = 0; idx < this.route.length; idx++) {
          const [rx, ry] = project(this.route[idx].x, this.route[idx].z);
          if (idx === 0) ctx.moveTo(rx, ry);
          else ctx.lineTo(rx, ry);
        }
        ctx.stroke();
        ctx.globalAlpha = 1;
      }

      const stampBlip = (wx, wz, fillHex, radiusPx, shape = 'dot') => {
        const [bx, by] = project(wx, wz);
        ctx.save();
        ctx.translate(bx, by);
        ctx.rotate(-heading);
        const scaledR = radiusPx * invZoom;
        ctx.fillStyle = fillHex;
        ctx.strokeStyle = 'rgba(0,0,0,.75)';
        ctx.lineWidth = 2 * invZoom;
        ctx.beginPath();
        const needsFinish = drawBlipShape(ctx, shape, scaledR, invZoom);
        if (needsFinish) {
          ctx.fill();
          ctx.stroke();
        }
        ctx.restore();
      };

      const { game: g } = this;

      // Lofi's Safehouse icon
      const home = Safehouse.pos();
      stampBlip(home.x, home.z, '#4ade80', opts.big ? 9.5 : 7.5, 'house');

      // Subtle district watermarks placed cleanly on the full-city atlas (no overlapping shop labels)
      if (opts.big) {
        const districts = [
          [0, 0, 'GLACIER PLAZA'],
          [165, -165, 'ALPINE VILLAGE'],
          [-135, -165, 'FROST DOWNTOWN'],
          [-235, 75, 'AURORA LODGES'],
          [175, 175, 'SNOWPINE HEIGHTS'],
          [World.shoreX - 38, 0, 'HARBOR']
        ];
        ctx.save();
        for (const [dx, dz, title] of districts) {
          const [px, py] = project(dx, dz);
          ctx.font = `700 ${13 * invZoom}px "Helvetica Neue", Arial, sans-serif`;
          ctx.textAlign = 'center';
          ctx.fillStyle = 'rgba(186, 230, 253, 0.24)';
          ctx.fillText(title, px, py);
        }
        ctx.restore();
      }

      // Enterable Frost City shops & service markers (clean icons only - no text collisions; legend sits cleanly below)
      if (typeof Shops !== 'undefined') {
        for (const shop of Shops.list) {
          if (shop.kind === 'home' || shop.quiet) continue;
          const shape = SHOP_SHAPE_BY_KIND[shop.kind] || 'diamond';
          const iconSize = shop.kind === 'atm' ? (opts.big ? 5 : 4.5) : (opts.big ? 9 : 7);
          stampBlip(shop.x, shop.z, shop.blipColor, iconSize, shape);
        }
      }

      // Pickups on full-city atlas
      if (opts.big) {
        for (const item of Pickups.items) {
          if (!item.active) continue;
          const tint = item.kind === 'health' ? '#4ade80' : item.kind === 'armor' ? '#60a5fa' : '#fbbf24';
          stampBlip(item.x, item.z, tint, 3.5, 'square');
        }
      }

      // Wanted-clearing bribe pickups
      if (typeof FrostProps !== 'undefined' && FrostProps.bribes) {
        for (const bribe of FrostProps.bribes) {
          if (bribe.active && (opts.big || Police.wanted > 0)) {
            stampBlip(bribe.x, bribe.z, '#38bdf8', 5, 'unwanted');
          }
        }
      }

      // Frost Patrol units & flashing siren blips
      const sirenPhase = Math.floor(g.elapsed * 4) % 2;
      const patrolColor = sirenPhase ? '#ff3355' : '#3d7bff';
      for (const cruiser of Police.cars) {
        if (!cruiser.destroyed) stampBlip(cruiser.pos.x, cruiser.pos.z, patrolColor, 4.5);
      }
      for (const officer of Police.cops) {
        if (!officer.dead) stampBlip(officer.pos.x, officer.pos.z, '#ff3355', 3);
      }
      if (Police.heli) {
        const hp = Police.heli.group.position;
        stampBlip(hp.x, hp.z, patrolColor, 5, 'square');
      }

      // Pulsing patrol search radius around last known coordinates
      if (Police.wanted > 0 && Police.lastKnown) {
        paintWantedZone(ctx, project(Police.lastKnown.x, Police.lastKnown.z), Police.wanted, sirenPhase, invZoom);
      }

      // Active Ice Cab yellow Taxi waypoint (pulsing '#facc15', dark outline, 'T' label, edge arrow on radar)
      const activeFare = (typeof YetiPhone !== 'undefined' && YetiPhone.fare) ? YetiPhone.fare : null;
      const fareTarget = activeFare
        ? (activeFare.stage === 'pickup' ? activeFare.pickup : (activeFare.dropoff || activeFare.dest))
        : null;
      if (fareTarget) {
        const pulse = 0.5 + 0.5 * Math.sin((g.elapsed || 0) * 6.5);
        if (opts.big) {
          const [tx, ty] = project(fareTarget.x, fareTarget.z);
          const haloR = (14 + pulse * 7) * invZoom;
          const badgeR = 11 * invZoom;
          ctx.save();
          ctx.translate(tx, ty);
          ctx.rotate(-heading);
          ctx.strokeStyle = `rgba(250, 204, 21, ${(0.45 + pulse * 0.45).toFixed(2)})`;
          ctx.lineWidth = 3 * invZoom;
          ctx.beginPath();
          ctx.arc(0, 0, haloR, 0, Math.PI * 2);
          ctx.stroke();

          ctx.fillStyle = '#facc15';
          ctx.strokeStyle = '#040d17';
          ctx.lineWidth = 2.6 * invZoom;
          ctx.beginPath();
          ctx.arc(0, 0, badgeR, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();

          ctx.fillStyle = '#040d17';
          ctx.font = `900 ${13 * invZoom}px "Helvetica Neue", Arial, sans-serif`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('T', 0, 0.5 * invZoom);
          ctx.restore();
        } else {
          const [tx, ty] = project(fareTarget.x, fareTarget.z);
          const cosR = Math.cos(heading);
          const sinR = Math.sin(heading);
          let screenX = (tx * cosR - ty * sinR) * zoom;
          let screenY = (tx * sinR + ty * cosR) * zoom + yShift;
          const d = Math.hypot(screenX, screenY);
          const r = width * 0.5 - 16;
          const offRadar = d > r;
          const ang = Math.atan2(screenY, screenX);
          if (offRadar) {
            screenX = Math.cos(ang) * r;
            screenY = Math.sin(ang) * r;
          }

          ctx.restore();
          ctx.save();
          ctx.translate(width * 0.5 + screenX, height * 0.5 + screenY);

          // Pulsing yellow halo
          ctx.strokeStyle = `rgba(250, 204, 21, ${(0.4 + pulse * 0.55).toFixed(2)})`;
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.arc(0, 0, 10 + pulse * 4, 0, Math.PI * 2);
          ctx.stroke();

          // Edge directional arrow when off-radar
          if (offRadar) {
            ctx.save();
            ctx.rotate(ang);
            ctx.fillStyle = '#facc15';
            ctx.strokeStyle = '#040d17';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.moveTo(15, 0);
            ctx.lineTo(6, -6);
            ctx.lineTo(6, 6);
            ctx.closePath();
            ctx.fill();
            ctx.stroke();
            ctx.restore();
          }

          ctx.fillStyle = '#facc15';
          ctx.strokeStyle = '#040d17';
          ctx.lineWidth = 2.4;
          ctx.beginPath();
          ctx.arc(0, 0, 9.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();

          ctx.fillStyle = '#040d17';
          ctx.font = '900 12px "Helvetica Neue", Arial, sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('T', 0, 0.5);
          ctx.restore();

          ctx.save();
          ctx.translate(width * 0.5, height * 0.5 + yShift);
          ctx.rotate(heading);
          ctx.scale(zoom, zoom);
        }
      }

      // Active mission objective marker (edge-clamped on minimap; skipped while Ice Cab marker is drawn)
      const objective = fareTarget ? null : PhoneApps.target();
      if (objective) {
        const markerTint = objective.color === 'enemy' ? '#ff4d6d' : objective.color === 'pin' ? '#38bdf8' : '#ffd23f';
        if (opts.big) {
          stampBlip(objective.x, objective.z, markerTint, 7);
        } else {
          const [tx, ty] = project(objective.x, objective.z);
          const cosR = Math.cos(heading);
          const sinR = Math.sin(heading);
          let screenX = (tx * cosR - ty * sinR) * zoom;
          let screenY = (tx * sinR + ty * cosR) * zoom + yShift;
          const d = Math.hypot(screenX, screenY);
          const r = width * 0.5 - 12;
          if (d > r) {
            screenX = (screenX / d) * r;
            screenY = (screenY / d) * r;
          }

          ctx.restore();
          ctx.save();
          ctx.translate(width * 0.5 + screenX, height * 0.5 + screenY);
          ctx.fillStyle = markerTint;
          ctx.strokeStyle = '#000000';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(0, 0, 6, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.restore();

          ctx.save();
          ctx.translate(width * 0.5, height * 0.5 + yShift);
          ctx.rotate(heading);
          ctx.scale(zoom, zoom);
        }
      }

      ctx.restore();

      // Player heading arrow
      const actorPos = g.focusPos();
      const actorYaw = g.driving ? g.currentCar.yaw : g.player.yaw;
      paintHeadingArrow(ctx, width, height, zoom, heading, opts, actorPos, actorYaw, project);
    },

    drawBigMap() {
      if (!this.big || !this.mapImg) return;
      const { game: g } = this;
      const bCtx = this.big.getContext('2d');
      const bw = (this.big.width = Math.max(640, Math.round(window.innerWidth * 0.94)));
      const bh = (this.big.height = Math.max(480, Math.round(window.innerHeight * 0.84)));
      const ext = this.bounds;
      const zoomMul = U.clamp(this.mapZoom || 1, 0.85, 2.4);
      const atlasScale = Math.min(bw / (ext.x1 - ext.x0), bh / (ext.z1 - ext.z0)) * 0.97 * zoomMul;
      const focus = g.focusPos();
      const zoomBlend = U.clamp((zoomMul - 1) / 1.4, 0, 0.85);
      const rawCx = U.lerp((ext.x0 + ext.x1) * 0.5, focus.x, zoomBlend);
      const rawCz = U.lerp((ext.z0 + ext.z1) * 0.5, focus.z, zoomBlend);
      const panLimitX = (ext.x1 - ext.x0) * 0.45;
      const panLimitZ = (ext.z1 - ext.z0) * 0.45;
      this.mapPanX = U.clamp(this.mapPanX || 0, -panLimitX, panLimitX);
      this.mapPanZ = U.clamp(this.mapPanZ || 0, -panLimitZ, panLimitZ);
      const cx = U.clamp(rawCx + this.mapPanX, ext.x0, ext.x1);
      const cz = U.clamp(rawCz + this.mapPanZ, ext.z0, ext.z1);
      this.drawMap(bCtx, bw, bh, cx, cz, atlasScale, 0, { big: true });
    },

    update(dt) {
      if (!U.hasDOM()) return;
      const { game: g } = this;

      // Expire timed HUD overlays
      for (const elementId in this.timers) {
        this.timers[elementId] -= dt;
        if (this.timers[elementId] <= 0) {
          const node = this.$(elementId);
          if (node) node.classList.remove('is-visible');
          delete this.timers[elementId];
        }
      }

      // Periodically recompute GPS route to current mission target
      this.routeT -= dt;
      if (this.routeT <= 0) {
        this.routeT = ROUTE_REFRESH_SEC;
        const target = PhoneApps.target();
        this.route = target ? this.computeRoute(g.focusPos(), target) : [];
      }

      // Rotating minimap canvas & orbiting North rim badge
      if (this.mapImg && this.mini) {
        const mCtx = this.mini.getContext('2d');
        const mw = this.mini.width;
        const mh = this.mini.height;
        const vehSpeed = g.driving ? Math.abs(g.currentCar.speed) : 0;
        const radarScale = U.lerp(1.15, 0.62, U.clamp(vehSpeed / 40, 0, 1));
        const focus = g.focusPos();
        this.drawMap(mCtx, mw, mh, focus.x, focus.z, radarScale, g.camYaw, { offsetY: mh * 0.12 });
      }
      const northEl = this.northEl || (this.northEl = document.querySelector('.fc-radar-north'));
      if (northEl) {
        // The radar is smaller on phones, so the N rides whatever rim is really there
        const rimR = (this.mini ? this.mini.offsetWidth : 164) / 2;
        northEl.style.left = (rimR + Math.sin(g.camYaw) * rimR).toFixed(1) + 'px';
        northEl.style.top = (rimR - Math.cos(g.camYaw) * rimR).toFixed(1) + 'px';
      }

      // Full-screen city atlas when toggled open (high-res 1:1 with display size + smooth wheel zoom)
      if (this.bigOpen && this.big && this.mapImg) {
        this.drawBigMap();
      }

      // Top-right vitals (3-digit tabular HP & Armor) + stamina bar
      const hpNum = Math.max(0, Math.min(999, Math.round(g.hp || 0)));
      const armNum = Math.max(0, Math.min(999, Math.round(g.player.armor || 0)));
      this.text('fc-hp-num', String(hpNum).padStart(3, '0'));
      this.text('fc-armor-num', String(armNum).padStart(3, '0'));
      const armBox = this.$('fc-armor-readout');
      if (armBox) armBox.hidden = armNum <= 0;
      const stamBar = this.$('fc-stamina-fill');
      if (stamBar) stamBar.style.width = (g.player.stamina * 100) + '%';

      // Rolling 8-digit zero-padded cash counter & clean clock
      if (this.shownCash === undefined) {
        this.shownCash = g.cash;
      } else {
        this.shownCash += (g.cash - this.shownCash) * U.damp(6, dt);
        if (Math.abs(g.cash - this.shownCash) < 1) { this.shownCash = g.cash; }
      }
      this.text('fc-cash', '$' + Math.max(0, Math.round(this.shownCash)).toLocaleString('en-US'));
      this.text('fc-clock', U.fmtTime(Env.hours));

      // Sculpted 6-point sheriff/frost SVG wanted stars (5 slots)
      const starsEl = this.$('fc-wanted');
      if (starsEl) {
        const evading = Police.wanted > 0 && !Police.seen;
        const dimmed = evading && (Math.floor(g.elapsed * 3) % 2 === 1);
        const starPath = 'M12 1.5 L14.8 7.2 L21 7.6 L16.6 12 L21 16.4 L14.8 16.8 L12 22.5 L9.2 16.8 L3 16.4 L7.4 12 L3 7.6 L9.2 7.2 Z';
        let markup = '';
        for (let slot = 0; slot < 5; slot++) {
          // Wanted stars fill right-to-left (anchored toward the weapon box)
          const isLit = slot >= (5 - Police.wanted);
          const cls = isLit ? (dimmed ? 'fc-star-svg is-lit is-dim' : 'fc-star-svg is-lit') : 'fc-star-svg';
          markup += `<svg class="${cls}" viewBox="0 0 24 24"><path d="${starPath}"/></svg>`;
        }
        if (starsEl._h !== markup) {
          starsEl.innerHTML = markup;
          starsEl._h = markup;
        }
        starsEl.classList.toggle('is-active', Police.wanted > 0);
      }

      // Rounded-square weapon slot with angled overflowing cel-shaded SVG silhouettes
      const hero = g.player;
      const armedSpec = WEAPONS[hero.weapon] || WEAPONS.fist;
      const weaponGlyphEl = this.$('fc-weapon-glyph');
      const weaponBoxEl = weaponGlyphEl && weaponGlyphEl.parentElement;
      if (weaponBoxEl && weaponBoxEl.dataset.weapon !== hero.weapon) {
        weaponBoxEl.dataset.weapon = hero.weapon;
      }
      if (weaponGlyphEl && weaponGlyphEl._w !== hero.weapon) {
        const G = '<defs><linearGradient id="vcw" x1="1" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#e0f7ff"/><stop offset="48%" stop-color="#67e8f9"/><stop offset="100%" stop-color="#6366f1"/></linearGradient><linearGradient id="vcf" x1="0.8" y1="0.05" x2="0.25" y2="0.98"><stop offset="0%" stop-color="#a5f3fc"/><stop offset="38%" stop-color="#38bdf8"/><stop offset="72%" stop-color="#6366f1"/><stop offset="100%" stop-color="#4338ca"/></linearGradient></defs>';
        const WEAPON_SVGS = {
          // Sleek raised clenched fist + forearm silhouette with soft cel-shaded knuckle & thumb facets
          fist: `<svg viewBox="0 0 80 80">${G}` +
            `<path d="M27 78 L37 56 C33 52 30 46 31 40 L27 33 C25 28 29 24 34 25 L35 21 C36 16 42 15 46 18 C49 14 56 15 58 20 C62 19 67 23 66 29 L64 41 C63 48 59 53 56 58 L51 78 Z" fill="url(#vcf)" stroke="#040d17" stroke-width="2.4" stroke-linejoin="round"/>` +
            `<path d="M34 26 C37 28 43 32 48 31 C53 30 57 26 60 22" fill="none" stroke="rgba(4,13,23,0.45)" stroke-width="2" stroke-linecap="round"/>` +
            `<path d="M35 37 C41 34 50 35 55 39 C51 42 43 43 36 42 Z" fill="rgba(15,23,42,0.34)"/>` +
            `<path d="M38 19 L41 29 M48 17 L50 28 M58 20 L57 30" fill="none" stroke="rgba(4,13,23,0.42)" stroke-width="1.8" stroke-linecap="round"/>` +
            `<path d="M30 33 C33 31 38 32 41 35 C43 38 41 43 36 44 C32 44 29 39 30 33 Z" fill="rgba(224,247,255,0.38)" stroke="rgba(4,13,23,0.38)" stroke-width="1.5"/>` +
            `<path d="M40 54 C46 53 52 51 56 46 L52 60 C46 61 42 59 40 54 Z" fill="rgba(15,23,42,0.28)"/>` +
            `</svg>`,
          // Angled semi-auto pistol breaking past top-right & bottom-left borders
          pistol: `<svg viewBox="0 0 84 84">${G}<g transform="rotate(-30 42 42)" stroke="#040d17" stroke-width="3" stroke-linejoin="round" stroke-linecap="round">` +
            `<path d="M8 28 H68 L72 32 V39 H54 L51 44 H35 L29 66 H14 L21 41 H10 L8 37 Z" fill="url(#vcw)"/>` +
            `<path d="M12 33 H68 M59 25 L65 25 L66 28 M17 28 V33 M22 28 V33" fill="none" stroke-width="2.2"/>` +
            `<path d="M36 40 H48 L45 48 H35 Z" fill="none" stroke-width="2.4"/>` +
            `<path d="M41 40 L39 45" fill="none" stroke-width="2.2"/>` +
            `<path d="M18 44 L25 44 L21 62 L16 62 Z" fill="#1e3a5f" stroke-width="2"/></g></svg>`,
          // Angled compact SMG with extended stick mag & foregrip
          smg: `<svg viewBox="0 0 84 84">${G}<g transform="rotate(-30 42 42)" stroke="#040d17" stroke-width="2.8" stroke-linejoin="round" stroke-linecap="round">` +
            `<path d="M4 30 H62 V35 H77 V40 H62 V43 H51 L54 66 H44 L41 43 H28 L22 62 H11 L17 43 H6 L4 38 Z" fill="url(#vcw)"/>` +
            `<path d="M10 35 H58 M47 46 L49 63" fill="none" stroke-width="2"/>` +
            `<path d="M27 43 H39 L37 50 H27 Z" fill="none" stroke-width="2.2"/>` +
            `<rect x="18" y="25" width="16" height="5" rx="1.5" fill="#bae6fd" stroke-width="2.2"/></g></svg>`,
          // Angled pump-action shotgun with long barrel, underbarrel tube & ribbed pump forend
          shotgun: `<svg viewBox="0 0 84 84">${G}<g transform="rotate(-32 42 42)" stroke="#040d17" stroke-width="2.7" stroke-linejoin="round" stroke-linecap="round">` +
            `<path d="M-2 45 L16 35 H40 L44 33 H82 V38 H44 L40 42 H29 L24 46 L4 56 Z" fill="url(#vcw)"/>` +
            `<rect x="46" y="38" width="24" height="6" rx="2" fill="#e7c27d" stroke-width="2.4"/>` +
            `<path d="M51 38 V44 M56 38 V44 M61 38 V44 M66 38 V44" fill="none" stroke-width="1.8"/>` +
            `<path d="M29 42 H37 L35 47 H28 Z" fill="none" stroke-width="2"/></g></svg>`,
          // Angled assault rifle with carry handle, curved banana mag & full stock
          rifle: `<svg viewBox="0 0 84 84">${G}<g transform="rotate(-32 42 42)" stroke="#040d17" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round">` +
            `<path d="M-2 36 L18 33 H64 V36 H82 V40 H64 V42 H52 L56 62 H47 L42 43 H31 L27 57 H19 L22 43 H14 L-2 48 Z" fill="url(#vcw)"/>` +
            `<path d="M22 33 L25 27 H44 L47 33 Z" fill="#bae6fd" stroke-width="2.2"/>` +
            `<path d="M68 30 L72 30 L73 36" fill="none" stroke-width="2.2"/>` +
            `<path d="M30 43 H39 L37 49 H30 Z" fill="none" stroke-width="2"/></g></svg>`,
          sniper: `<svg viewBox="0 0 84 84">${G}<g transform="rotate(-32 42 42)" stroke="#040d17" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round">` +
            `<path d="M-2 40 L18 35 H84 V39 H46 L43 44 H28 L24 52 H16 L19 43 L-2 49 Z" fill="url(#vcw)"/>` +
            `<rect x="24" y="25" width="26" height="6" rx="2" fill="#e7c27d" stroke-width="2.2"/>` +
            `<path d="M31 31 V35 M43 31 V35" fill="none" stroke-width="2.2"/></g></svg>`
        };
        weaponGlyphEl.innerHTML = WEAPON_SVGS[hero.weapon] || WEAPON_SVGS.pistol;
        weaponGlyphEl._w = hero.weapon;
      }
      this.text('fc-weapon-label', armedSpec.name);
      this.text('fc-ammo', hero.weapon === 'fist' ? '' : `${hero.ammo[hero.weapon]}-${hero.clip[hero.weapon]}`);

      // Vehicle speedometer cluster
      const speedo = this.$('fc-speedo');
      if (speedo) {
        speedo.classList.toggle('is-visible', !!g.driving);
        if (g.driving) {
          const veh = g.currentCar;
          this.text('fc-speed', Math.round(veh.speedKmh));
          this.text('fc-gear', veh.gear < 0 ? 'R' : veh.speedKmh < 1 ? 'N' : veh.gear);
          const rpmBar = this.$('fc-rpm-fill');
          if (rpmBar) rpmBar.style.width = (veh.rpm * 100) + '%';
          const hullBar = this.$('fc-hull-fill');
          if (hullBar) hullBar.style.width = veh.health + '%';
          const fuelBar = this.$('fc-fuel-fill'), tank = Fuel.of(veh);
          if (fuelBar) {
            fuelBar.style.width = (tank * 100) + '%';
            fuelBar.parentNode.parentNode.classList.toggle('is-low', tank < Fuel.LOW);
          }
        }
      }

      // Aim reticle (projected target lock-on with health-ratio tint) & arrest progress bar
      const reticle = this.$('fc-reticle');
      if (reticle) {
        const target = g.aimTarget;
        reticle.classList.toggle('is-visible', !!g.aiming);
        reticle.classList.toggle('is-locked', !!target);
        if (target && target.pos && g.camera && typeof THREE !== 'undefined') {
          if (!this._aimVec) this._aimVec = new THREE.Vector3();
          this._aimVec.set(target.pos.x, target.pos.y + 1.15, target.pos.z).project(g.camera);
          if (this._aimVec.z >= -1 && this._aimVec.z <= 1 && typeof window !== 'undefined') {
            reticle.style.left = ((this._aimVec.x * 0.5 + 0.5) * window.innerWidth).toFixed(1) + 'px';
            reticle.style.top = ((-this._aimVec.y * 0.5 + 0.5) * window.innerHeight).toFixed(1) + 'px';
          } else {
            reticle.style.left = '50%';
            reticle.style.top = '50%';
          }
          const maxHp = target.maxHp || 100;
          const curHp = typeof target.hp === 'number' ? target.hp : maxHp;
          const hpRatio = U.clamp(curHp / Math.max(1, maxHp), 0, 1);
          let lockTint = '#ef4444';
          let lockTier = 'low';
          if (hpRatio > 0.6) {
            lockTint = '#4ade80';
            lockTier = 'high';
          } else if (hpRatio >= 0.3) {
            lockTint = '#fbbf24';
            lockTier = 'mid';
          }
          reticle.style.setProperty('--fc-lock-color', lockTint);
          reticle.dataset.lockTier = lockTier;
        } else {
          if (reticle.style.left !== '50%') reticle.style.left = '50%';
          if (reticle.style.top !== '50%') reticle.style.top = '50%';
          if (reticle.dataset.lockTier) {
            reticle.style.removeProperty('--fc-lock-color');
            delete reticle.dataset.lockTier;
          }
        }
      }
      const arrestBar = this.$('fc-arrest-bar');
      if (arrestBar) {
        arrestBar.classList.toggle('is-visible', Police.busting > 0.05);
        const arrestFill = this.$('fc-arrest-fill');
        if (arrestFill) {
          arrestFill.style.width = (U.clamp(Police.busting / 1.6, 0, 1) * 100) + '%';
        }
      }
    }
  };

  return overlay;
})();
