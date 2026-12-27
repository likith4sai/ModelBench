// The only program loaded into Python is the bundled engine. CSV values travel as JSON data.
let runtime;
async function init() {
  const root = new URL('runtime/', self.location.href).href;
  const source = fetch('engine.py').then((r) => {
    if (!r.ok) throw Error('Engine unavailable');
    return r.text();
  });
  importScripts(root + 'pyodide.js');
  const py = await loadPyodide({ indexURL: root });
  self.postMessage({ stage: 'Loading scikit-learn', done: 0, total: 1 });
  await py.loadPackage('scikit-learn');
  py.runPython(await source);
  py.globals.set('report_progress', (stage, done, total) => self.postMessage({ stage, done, total }));
  return py;
}
self.onmessage = async ({ data }) => {
  try {
    const py = await (runtime ??= init());
    py.globals.set('payload', JSON.stringify(data));
    let result;
    try {
      result = JSON.parse(py.runPython('execute(payload, report_progress)'));
    } finally {
      py.globals.delete('payload');
      py.runPython('import gc; gc.collect()');
    }
    if (result.error) self.postMessage({ error: result.error });
    else self.postMessage({ result: { ...result, runtime: 'Pyodide ' + py.version + ' · Web Worker' } });
  } catch (e) {
    console.error(e.name);
    self.postMessage({
      fatal: true,
      error:
        'The local engine could not finish. Check the runtime download, then try a smaller table or fewer features in a current desktop browser.',
    });
  }
};
