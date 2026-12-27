const fs = require('node:fs'),
  path = require('node:path');
const web = path.resolve(__dirname, '../dist'),
  rt = web + '/runtime/';
const { loadPyodide } = require(rt + 'pyodide.js');
(async () => {
  const py = await loadPyodide({ indexURL: rt });
  await py.loadPackage('scikit-learn');
  py.runPython(fs.readFileSync(web + '/engine.py', 'utf8'));
  for (const name of process.argv.length > 2 ? process.argv.slice(2) : ['churn', 'housing', 'wine']) {
    const data = JSON.parse(fs.readFileSync(web + '/data/' + name + '.json', 'utf8'));
    py.globals.set(
      'payload',
      JSON.stringify({
        data,
        task: data.task,
        target: data.columns.at(-1),
        features: data.columns.slice(0, -1),
        models: ['linear', 'forest', 'boost', 'tree', 'knn', 'other'],
        seed: 42,
      }),
    );
    const result = JSON.parse(py.runPython('execute(payload)'));
    if (result.error) throw Error(result.error);
    result.runtime = 'Pyodide ' + py.version + ' · Node ' + process.version;
    console.log(
      name,
      result.results.map((r) => [r.name, r.mean[result.primary].toFixed(4)]),
      result.hold.scores,
    );
    fs.writeFileSync(web + '/data/' + name + '.results.json', JSON.stringify(result));
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
