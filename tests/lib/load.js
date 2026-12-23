// Load the simulator's non-DOM scripts into Node, in the same order as
// index.html, so the model and solver can be tested without a browser.
// Everything ends up on global.RT, exactly as in the page.
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.resolve(__dirname, '..', '..');
const FILES = [
  'js/core/constants.js', 'js/core/math.js', 'js/core/simulation.js', 'js/core/farfield.js',
  'js/ui/themes.js', 'js/model/objects.js', 'js/model/paths.js', 'js/ui/presets.js',
];

if (!global.RT) {
  global.window = global;
  for (const f of FILES) vm.runInThisContext(fs.readFileSync(path.join(ROOT, f), 'utf8'), { filename: path.join(ROOT, f) });
}

/** A fresh simulation with the given objects rasterised and their emitters built. */
function scene(W, H, objects, edges = 'absorb') {
  const sim = new RT.Simulation(W, H);
  sim.edges = edges;
  RT.objects.setTank(W, H);
  RT.objects.rasterize(sim, objects);
  RT.objects.buildElements(sim, objects);
  return sim;
}

module.exports = { RT: global.RT, ROOT, scene };
