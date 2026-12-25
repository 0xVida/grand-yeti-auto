// Story scenes: every line has a recording, every mission scene exists, and hands reach the guns.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { boot } = require('./harness.cjs');

(async () => {
  const { run } = await boot({ traffic: 2, peds: 2 });
  const { lines, scenes, quests } = JSON.parse(run(`JSON.stringify({ lines: Object.keys(Story.LINES), scenes: Object.keys(Story.SCENES), quests: Missions.list.filter((m) => m.scene).map((m) => m.id) })`));
  for (const key of lines) {
    assert.ok(fs.existsSync(path.join(__dirname, '../assets/cutscenes/story', key + '.mp3')), `${key} has no recording`);
  }
  for (const id of [...quests, 'brawl', 'ending']) assert.ok(scenes.includes(id), `${id} has no scene`);

  // Aiming any gun: both arms must be able to reach it without stretching.
  const gaps = JSON.parse(run(`JSON.stringify(['pistol', 'smg', 'shotgun', 'rifle'].map((key) => {
    const rig = new Rig(Humanoid.randomLook(Math.random, 'player'));
    const gun = new THREE.Group();
    Hands.seat(gun, key);
    rig.b.wristR.add(gun);
    rig.gunKey = key;
    for (let i = 0; i < 60; i++) rig.animate(0.05, { isPlayer: true, speed: 0, t: 1, weapon: key, aim: true, aimPitch: 0.2 });
    rig.mesh.updateMatrixWorld(true);
    const g = Hands.GUNS[key];
    const fore = gun.localToWorld(new THREE.Vector3(0, g.fore[1], g.fore[0]));
    const palm = rig.b.wristL.localToWorld(new THREE.Vector3(-0.034, -0.06, 0));
    return +fore.distanceTo(palm).toFixed(3);
  }))`));
  for (const gap of gaps) assert.ok(gap < 0.09, `left hand misses the gun by ${gap} m`);
  console.log(`PASS story.cjs: ${lines.length} lines, ${scenes.length} scenes, left hand gaps ${gaps.join(' ')}`);
})().catch((err) => { console.error(err); process.exit(1); });
