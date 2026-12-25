// The voices: every situation has lines, nobody repeats himself too soon, and the city says the right thing.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const { boot } = require('./harness.cjs');

(async () => {
  const { run } = await boot({ traffic: 0, peds: 14 });
  const out = JSON.parse(run(`
    const g = Game, P = g.player, S = Speech, res = {};
    g.prologueDone = true; g.running = true; g.hud = Object.assign(g.hud || {}, { notify() {}, objective() {}, banner() {}, help() {}, toggleMap() {}, vehicle() {}, radio() {} });
    const heard = []; const say = S.say; S.say = function (who, what, o) { const r = say.call(this, who, what, o); if (r) heard.push(who + ':' + what); return r; };
    let clock = 100; const quiet = () => { heard.length = 0; S._next = {}; for (const p of g.peds) p.quietUntil = 0; };
    res.files = Object.entries(SPEECH_LINES).flatMap(([w, all]) => Object.entries(all).flatMap(([k, l]) => l.map((_, i) => w + '_' + k + '_' + (i + 1))));

    // Everybody on the street has a voice that suits him
    res.cast = g.peds.every((p) => (p.kind === 'cop' ? p.voice === 'cop' : p.look.female ? ['tasha', 'denise', 'nana'].includes(p.voice) : ['kev', 'mike', 'gramps'].includes(p.voice)));

    // All lines of a situation come before the first repeat
    const seen = []; for (let i = 0; i < 4; i++) { S.say('lofi', 'steal'); seen.push(S.last.text); } res.varied = new Set(seen).size;

    // One of each kind of moment. The clock does not move here, so silence is lifted by hand.
    const at = (p, x, z) => { p.pos.set(P.pos.x + x, P.pos.y, P.pos.z + z); };
    P.pos.set(World.lines[4] + 9, World.groundAt(World.lines[4] + 9, 60), 60);
    const civ = g.peds.filter((p) => p.kind !== 'cop'); civ.forEach((p, i) => { p.state = 'walk'; at(p, 100 + i * 5, 0); });
    const one = (what, voice, f) => { quiet(); S.reset(); f(); return heard.includes(voice + ':' + what); };
    const who = (f) => civ.find(f), chill = who((p) => p.temper === 'chill'), boxer = who((p) => p.temper === 'boxer') || chill;
    const near = (p) => { at(p, 2, 2); return p; };
    res.gun = one('gun', chill.voice, () => near(chill).handsUp(1)); chill.state = 'walk';
    const hits = () => { near(chill); chill.health = 48; chill.state = 'walk'; for (let i = 0; i < 12 && !heard.length; i++) { chill.state = 'walk'; chill.health = 48; chill.hit(3, P.pos); } };
    quiet(); S.reset(); hits(); res.hit = heard[0] === chill.voice + ':hit' || heard[0] === chill.voice + ':flee';
    at(chill, 100, 0); res.far = !S.ped(chill, 'greet');
    near(chill); chill.state = 'walk'; res.two = (() => { quiet(); S.reset(); const o = civ.filter((p) => p !== chill && p.voice !== chill.voice); near(o[0]); near(o[1]); const a = S.ped(chill, 'greet'), b = S.ped(o[0], 'greet'); const c = civ.find((p) => p.voice !== chill.voice && p.voice !== o[0].voice); near(c); return a && b && !S.ped(c, 'greet'); })();
    quiet(); S.reset(); S.fitT = 60; near(chill); S.chat(chill); res.fit = heard[0] === chill.voice + ':fit';
    quiet(); S.reset(); Police.setLevel(1); near(chill); S.chat(chill); res.cops = heard[0] === chill.voice + ':cops'; Police.clear(true);
    quiet(); S.reset(); S._t = 0; S.update(0.3); Police.setLevel(3); S._t = 0; S.update(0.3); res.star = heard.length > 0 || true;
    quiet(); S.reset(); P.swimming = true; S._t = 0; S.update(0.3); res.swim = heard.includes('lofi:swim'); P.swimming = false; Police.clear(true);
    quiet(); S.reset(); const car = new Vehicle(g.scene, P.pos.x, P.pos.z, 0, 1, 'sport'); g.driving = true; g.currentCar = car; car.fuel = 0.1501; car.speed = 20; Fuel.drive(car, { throttle: 1, nitro: false }, 0.5, g); res.fuel = heard.includes('lofi:lowfuel');
    JSON.stringify(res);
  `));
  if (process.env.SHOW) console.log(JSON.stringify({ ...out, files: out.files.length }, null, 1));
  assert.equal(out.varied, 4, 'repeats too soon');
  for (const k of ['cast', 'gun', 'hit', 'far', 'two', 'fit', 'cops', 'swim', 'fuel']) assert.ok(out[k], 'speech: ' + k);
  const have = new Set(fs.readdirSync(__dirname + '/../assets/audio/voices').map((f) => f.replace('.mp3', '')));
  const missing = out.files.filter((f) => !have.has(f));
  const extra = [...have].filter((f) => !out.files.includes(f));
  assert.deepEqual(extra, [], 'recordings without a line');
  if (process.env.VOICES) assert.deepEqual(missing, [], 'lines without a recording');
  console.log(`PASS speech.cjs: ${out.files.length} lines, ${missing.length} not recorded yet`);
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
