// Frost City headless Node test harness: evaluates all game scripts inside a
// shared VM sandbox with minimal browser shims and builds the city without WebGL.
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const THREE = require(path.join(__dirname, '..', 'vendor', 'three.min.js'));

const SCRIPT_MANIFEST = [
  'engine/math',
  'interface/controls',
  'engine/mesh-batch',
  'graphics/composer',
  'graphics/snowfall',
  'graphics/atmosphere',
  'graphics/sunlight',
  'graphics/materials',
  'graphics/ocean',
  'graphics/view-budget',
  'city/harbor',
  'city/dressing',
  'city/buildings',
  'city/houses',
  'city/city-gen',
  'city/city-physics',
  'gameplay/story',
  'city/lofi-water',
  'city/shops',
  'city/props',
  'characters/retarget',
  'characters/hands',
  'characters/yeti',
  'characters/lofi',
  'characters/car-mesh',
  'characters/car-sim',
  'characters/citizens',
  'gameplay/fx',
  'gameplay/sound',
  'gameplay/drivers',
  'gameplay/road-rage',
  'gameplay/patrol',
  'gameplay/side-gigs',
  'gameplay/quests',
  'gameplay/shop-scenes',
  'gameplay/garage',
  'gameplay/lesson',
  'gameplay/cabride',
  'gameplay/drift',
  'gameplay/penalty',
  'gameplay/speech-lines',
  'gameplay/speech',
  'gameplay/street-life',
  'interface/overlay',
  'interface/phone-wallet',
  'interface/phone-apps',
  'interface/phone',
  'main',
  'game-combat'
];

function createNodeSandbox() {
  const eventMap = new Map();
  const storageBacking = Object.create(null);

  const sandbox = {
    THREE,
    console,
    Math,
    setTimeout,
    clearTimeout,
    setInterval,
    clearInterval,
    performance: { now: () => Date.now() },
    navigator: { userAgent: 'frost-city-node' },
    window: {
      innerWidth: 1280,
      innerHeight: 720,
      addEventListener(eventName, listener) {
        eventMap.set(eventName, listener);
      }
    },
    document: {
      addEventListener(eventName, listener) {
        eventMap.set(`doc:${eventName}`, listener);
      },
      getElementById() {
        return null;
      },
      querySelectorAll() {
        return [];
      }
    },
    localStorage: {
      _d: storageBacking,
      getItem(key) {
        return storageBacking[key] || null;
      },
      setItem(key, val) {
        storageBacking[key] = String(val);
      }
    }
  };

  vm.createContext(sandbox);
  return { context: sandbox, handlers: eventMap };
}

function loadScripts(context, manifest = SCRIPT_MANIFEST) {
  const jsRoot = path.join(__dirname, '..', 'js');
  for (const relPath of manifest) {
    const filePath = path.join(jsRoot, `${relPath}.js`);
    const source = fs.readFileSync(filePath, 'utf8');
    vm.runInContext(source, context, { filename: `${relPath}.js` });
  }
}

async function boot(options = {}) {
  const { quality = 'low', traffic = 6, peds = 6 } = options;
  const { context, handlers } = createNodeSandbox();
  loadScripts(context, SCRIPT_MANIFEST);

  const run = (snippet) => vm.runInContext(`{${snippet}\n}`, context);

  context.__Q = { pr: 1, shadow: false, traffic, peds };
  await run(`Game.quality = ${JSON.stringify(quality)}; Game.buildWorld(__Q, null);`);
  run(`
    Game.running = true;
    Game.clock = new THREE.Clock();
    Game.renderer = {
      domElement: {
        addEventListener() {},
        requestPointerLock() {}
      }
    };
  `);

  return { context, handlers, run };
}

exports.boot = boot;
