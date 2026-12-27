const fs = require('node:fs'),
  assert = require('node:assert/strict'),
  crypto = require('node:crypto');
const path = require('node:path'),
  vm = require('node:vm');
const dist = path.resolve(__dirname, '../dist');
const read = (file) => fs.readFileSync(path.join(dist, file), 'utf8');
const json = (file) => JSON.parse(read(file));
const hash = (buf) => crypto.createHash('sha256').update(buf).digest('hex');
const app = read('app.js');
for (const key of ['app.js', 'ui.js', 'worker.js']) new vm.Script(read(key));
const { packages } = json('runtime/pyodide-lock.json');
for (const key of ['scikit-learn', 'scipy', 'numpy', 'joblib', 'threadpoolctl', 'libopenblas']) {
  const spec = packages[key];
  assert.equal(hash(fs.readFileSync(path.join(dist, 'runtime', spec.file_name))), spec.sha256);
}
for (const key of ['churn', 'wine', 'housing']) {
  const d = json('data/' + key + '.json'),
    r = json('data/' + key + '.results.json'),
    m = r.manifest;
  assert.equal(hash(JSON.stringify([d.columns, d.rows])), m.datasetSha256);
  assert.equal(r.results.length, 6);
  const ids = m.validationRows.flat();
  assert.equal(ids.length, m.trainRows.length);
  assert.deepEqual(new Set(ids), new Set(m.trainRows));
  assert.equal(ids.length + m.testRows.length, d.rows.length);
  assert.equal(new Set([...ids, ...m.testRows]).size, d.rows.length);
  for (const model of r.results) {
    assert.equal(model.folds.length, 5);
    for (const metric in model.mean) {
      const avg = model.folds.reduce((a, x) => a + x[metric], 0) / 5;
      assert.ok(Math.abs(avg - model.mean[metric]) < 1e-8);
    }
  }
  assert.ok(
    r.results.every((model) =>
      r.primary === 'f1'
        ? model.mean.f1 <= r.results[0].mean.f1
        : model.mean.rmse >= r.results[0].mean.rmse,
    ),
  );
}
const Papa = require(path.join(dist, 'assets/papaparse.min.js'));
const parseCSV = vm.runInNewContext(
  '(' +
    app.slice(app.indexOf('function parseCSV('), app.indexOf('async function readFile(')).trim() +
    ')',
  { Papa },
);
const d = json('data/churn.json'),
  data = parseCSV(Papa.unparse([d.columns, ...d.rows]), 'import.csv');
assert.equal(JSON.stringify(data.rows), JSON.stringify(d.rows));
assert.equal(data.task, 'classification');
assert.throws(() => parseCSV('x,x\n1,2', 'bad.csv'), /unique/);
assert.throws(() => parseCSV('x,y\n1,2', 'small.csv'), /50/);
const csv = 'a,b,c\n' + '"A,B",?,9\n'.repeat(50);
assert.equal(parseCSV(csv, 'test.csv').rows[0][0], 'A,B');
assert.equal(parseCSV(csv, 'test.csv').rows[0][1], null);
console.log(
  'Verified six runtime package digests, all three result files, JS syntax and CSV edge cases.',
);
// Validate numeric widths and ordering against all saved metrics, including negative R².
for (const key of ['churn', 'wine', 'housing']) {
  const r = json('data/' + key + '.results.json');
  for (const metric of Object.keys(r.results[0].mean)) {
    const html = vm.runInNewContext(read('ui.js') + '\nbars()', { state: { r, metric } });
    const widths = [...html.matchAll(/<i style="width:([0-9.e+-]+)%;/g)].map((m) => Number(m[1]));
    assert.equal(widths.length, r.results.length);
    assert.ok(widths.every((w) => w >= 0 && w <= 100.00001));
    const values = r.results
      .map((m) => m.mean[metric])
      .sort((a, b) => (['mae', 'rmse', 'fit', 'latency'].includes(metric) ? a - b : b - a));
    const scale = Math.max(...widths) / Math.max(...values.map(Math.abs));
    assert.ok(widths.every((w, i) => Math.abs(w - Math.abs(values[i]) * scale) < 1e-8));
    if (metric === 'f1') assert.ok(Math.abs(widths[0] - values[0] * 100) < 1e-8);
  }
}
console.log('Verified comparison bar widths for every sample metric.');
const ui = read('ui.js');
const result = json('data/churn.results.json');
const render = (expression, vars) => vm.runInNewContext(ui + '\n' + expression, vars);
assert.ok(render('benchmarkSummary()', { state: { r: result } }).includes('Gradient Boosting'));
assert.equal(result.manifest.engine, '1.1.0');
for (const key of ['wine', 'housing', 'churn']) {
  const r = json('data/' + key + '.results.json');
  assert.equal(r.manifest.engine, '1.1.0');
  assert.equal(r.manifest.protocol.folds, 5);
}
const hostile = '<img src=x onerror=alert(1)>';
const matrixHtml = render('matrix([[1,2],[3,4]],labels)', { labels: [hostile, '&'] });
assert.ok(!matrixHtml.includes(hostile) && matrixHtml.includes('&lt;img'));
const imported = parseCSV(
  Papa.unparse([[hostile, 'target'], ...Array.from({ length: 50 }, (_, i) => [String(i), 'class'])]),
  'test.csv',
);
assert.equal(imported.columns[0], hostile);
assert.throws(
  () => parseCSV('a,b\n' + Array.from({ length: 3001 }, (_, i) => i + ',x').join('\n'), 'too-large.csv'),
  /3,000/,
);
console.log('Audit checks passed: summary, versioned protocol, escaping and dataset row limits.');
