// Frost City driving & input regression suite: verifies boarding, IME-safe key
// handling, braking/reversing, steering polarity, handbrake drift, straight-line
// stability, Glacier Plaza ramp airtime, pause repeat guard, and blur cleanup.
const strictAssert = require('node:assert/strict');
const harness = require('./harness.cjs');

function assertTrue(condition, label) {
  strictAssert.ok(condition, label);
}

function fireKey(handlers, eventType, code, keyValue, repeat = false) {
  const listener = handlers.get(eventType);
  assertTrue(typeof listener === 'function', `missing ${eventType} handler`);
  listener({
    code,
    key: keyValue,
    repeat,
    preventDefault() {}
  });
}

function stepFrames(run, frameCount, expr = 'Game.updateDriving(1 / 60)') {
  run(`for (let f = 0; f < ${frameCount}; f++) { ${expr}; }`);
}

async function runDrivingSuite() {
  const { handlers, run } = await harness.boot({ peds: 0, traffic: 0 });
  run('Game.bindInput();');

  // 1. Boarding the nearest vehicle with F
  run('Game.player.pos.set(Game.heroCar.pos.x + 1.5, 0.2, Game.heroCar.pos.z);');
  fireKey(handlers, 'keydown', 'KeyF', 'f');
  fireKey(handlers, 'keyup', 'KeyF', 'f');
  strictAssert.equal(run('Game.driving'), true, 'pressing F enters the nearby car');

  // 2. IME-safe physical throttle & language-switched release
  run('Game.currentCar.yaw = 0; Game.currentCar.pos.set(World.lines[4], 0, World.lines[3] + 10);');
  const startZ = run('Game.currentCar.pos.z');
  fireKey(handlers, 'keydown', 'KeyW', 'Process');
  stepFrames(run, 120);
  assertTrue(run('Game.currentCar.pos.z') - startZ > 15, 'physical KeyW accelerates even when IME reports Process');
  assertTrue(run('Game.currentCar.speedKmh') > 50, 'vehicle exceeds 50 km/h within 2 seconds');
  fireKey(handlers, 'keyup', 'KeyW', 'w');
  strictAssert.equal(run('Game.keys.w'), false, 'releasing physical KeyW clears throttle state');

  // 3. Braking to a stop and reversing with ArrowDown
  fireKey(handlers, 'keydown', 'ArrowDown', 'ArrowDown');
  stepFrames(run, 240);
  assertTrue(run('Game.currentCar.speed') < 0, 'holding ArrowDown brakes and enters reverse');
  fireKey(handlers, 'keyup', 'ArrowDown', 'ArrowDown');

  // 4. Steering direction polarity (D turns right -> negative yaw change)
  run(`
    const car = Game.currentCar;
    car.speed = 20;
    car.vlat = 0;
    car.yawRate = 0;
    car.yaw = 0;
    car.pos.set(World.lines[4], 0, World.lines[3] + 20);
  `);
  fireKey(handlers, 'keydown', 'KeyD', 'd');
  stepFrames(run, 30);
  assertTrue(run('Game.currentCar.yaw') < -0.1, 'holding D turns the car clockwise (right)');
  fireKey(handlers, 'keyup', 'KeyD', 'd');

  // 5. Handbrake drift slip at speed
  run(`
    const car = Game.currentCar;
    car.speed = 28;
    car.vlat = 0;
    car.yawRate = 0;
    car.yaw = 0;
    car.pos.set(World.lines[4], 0, World.lines[1] + 10);
  `);
  fireKey(handlers, 'keydown', 'Space', ' ');
  fireKey(handlers, 'keydown', 'KeyA', 'a');
  let peakSlip = 0;
  for (let tick = 0; tick < 40; tick++) {
    run('Game.updateDriving(1 / 60)');
    peakSlip = Math.max(peakSlip, run('Game.currentCar.slip'));
  }
  assertTrue(peakSlip > 0.16, `handbrake cornering induces rear slip (${peakSlip.toFixed(2)})`);
  fireKey(handlers, 'keyup', 'Space', ' ');
  fireKey(handlers, 'keyup', 'KeyA', 'a');

  // 6. Extended straight-line stability
  run(`
    const car = Game.currentCar;
    car.yaw = 0;
    car.vlat = 0;
    car.yawRate = 0;
    car.speed = 0;
    car.pos.set(World.lines[2] - 2, 0, -World.half + 10);
  `);
  fireKey(handlers, 'keydown', 'KeyW', 'w');
  stepFrames(run, 600);
  const stableX = Number.isFinite(run('Game.currentCar.pos.x'));
  const stableYaw = Math.abs(run('Game.currentCar.yawRate')) < 0.2;
  assertTrue(stableX && stableYaw, 'long straight-line acceleration remains stable and finite');
  fireKey(handlers, 'keyup', 'KeyW', 'w');

  // 7. Glacier Plaza stunt ramp launch & airtime
  run(`
    const ramp = World.ramps.find((x) => x.wid >= 4.5);
    const car = Game.currentCar;
    const approachDist = ramp.len / 2 + 6;
    const startX = ramp.x - Math.sin(ramp.yaw) * approachDist;
    const startZ = ramp.z - Math.cos(ramp.yaw) * approachDist;
    car.yaw = ramp.yaw;
    car.vlat = 0;
    car.yawRate = 0;
    car.speed = 30;
    car.airborne = false;
    car.pos.set(startX, World.groundAt(startX, startZ), startZ);
  `);
  let gotAirborne = false;
  for (let tick = 0; tick < 90; tick++) {
    run('Game.currentCar.drive(1 / 60, { throttle: 1, steer: 0, handbrake: false })');
    if (run('Game.currentCar.airborne')) gotAirborne = true;
  }
  assertTrue(gotAirborne, 'Glacier Plaza ramp launches fast vehicles airborne');

  // 8. Pause repeat guard & paused key suppression
  fireKey(handlers, 'keydown', 'Escape', 'Escape');
  fireKey(handlers, 'keydown', 'Escape', 'Escape', true);
  strictAssert.equal(run('Game.paused'), true, 'key repeat on Escape does not untoggle pause');
  fireKey(handlers, 'keydown', 'KeyW', 'Process');
  strictAssert.equal(run('Boolean(Game.keys.w)'), false, 'inputs pressed while paused do not latch');
  fireKey(handlers, 'keydown', 'Escape', 'Escape');

  // 9. Window blur key-clearing and pointer-lock pause behavior
  fireKey(handlers, 'keydown', 'KeyW', 'w');
  handlers.get('blur')();
  strictAssert.equal(run('Game.paused'), false, 'window blur without pointer lock leaves game running');
  strictAssert.equal(run('Boolean(Game.keys.w)'), false, 'window blur clears all active movement keys');

  run('Game.locked = true;');
  handlers.get('blur')();
  strictAssert.equal(run('Game.paused'), true, 'window blur while pointer-locked pauses the game');

  console.log(
    'PASS: boarding, IME throttle and release, brake/reverse, steering direction, handbrake drift, stability, ramp airtime, pause repeat, blur clearing'
  );
}

runDrivingSuite().catch((err) => {
  console.error(err);
  process.exit(1);
});
