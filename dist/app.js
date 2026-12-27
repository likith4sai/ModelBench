'use strict';
const samples = [
  ['churn', 'Customer churn'],
  ['housing', 'House prices'],
  ['wine', 'Wine cultivars'],
];
const sections = [
  ['board', 'Leaderboard', 'list'],
  ['test', 'Test results', 'target'],
  ['importance', 'Feature importance', 'bars'],
  ['profile', 'Dataset', 'table'],
];
const state = { page: 'overview', history: [], dark: false },
  modal = $('#modal');
const HISTORY_LIMIT = 10;
let fileToken = 0;
let draft,
  worker,
  runTimer,
  alertTimer,
  seq = 0,
  loadingToken = 0;
const names = (cls) => [
  ['linear', cls ? 'Logistic Regression' : 'Ridge Regression'],
  ['forest', 'Random Forest'],
  ['boost', 'Gradient Boosting'],
  ['tree', 'Decision Tree'],
  ['knn', 'K-Nearest Neighbors'],
  ['other', cls ? 'Naive Bayes' : 'Support Vector Regression'],
];
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const getJSON = async (f) => {
  const r = await fetch('data/' + f + '.json');
  if (!r.ok) throw Error('Sample unavailable');
  return r.json();
};
function toast(t) {
  $('#toast').textContent = t;
  clearTimeout(alertTimer);
  alertTimer = setTimeout(() => ($('#toast').textContent = ''), 3400);
}
function popup(title, content, wide = false) {
  modal.className = wide ? 'wide' : '';
  modal.innerHTML = `<div class="dhead split"><h2 id="dialogHead">${e(title)}</h2><button class="square" data-action="close" aria-label="Close">${icon('close')}</button></div>${content}`;
  if (!modal.open) modal.showModal();
  modal.scrollTop = 0;
}
function header() {
  $('#top').innerHTML = `<div class="bound">
 <button class="brand" data-page="overview"><img src="assets/logo.svg" alt="">ModelBench</button>
 <nav class="nav" aria-label="Main">${[
   ['overview', 'Overview', 'overview'],
   ['history', 'Run history', 'clock'],
   ['method', 'Methodology', 'book'],
 ]
   .map(
     ([k, t, i]) =>
       `<button data-page="${k}" ${state.page === k ? 'class="active" aria-current="page"' : ''}>${icon(i)}${t}</button>`,
   )
   .join('')}</nav>
 <div class="row"><button class="local" data-help="local" aria-label="Runs locally. Learn more"><i class="dot"></i>Runs locally</button><i class="divider"></i><button class="square" data-action="theme" aria-label="Switch to ${state.dark ? 'light' : 'dark'} mode">${icon(state.dark ? 'sun' : 'moon')}</button></div></div>`;
}
async function loadSample(key) {
  const token = ++loadingToken;
  try {
    const [data, r] = await Promise.all([getJSON(key), getJSON(key + '.results')]);
    if (token === loadingToken) openRun({ data, r, sample: true });
  } catch (err) {
    if (state.r) toast('Could not load the sample. Check your connection.');
    else
      $('#main').innerHTML =
        '<h2>Could not open the sample run</h2><p>Check your connection and refresh the page.</p>';
    console.error(err);
  }
}
function openRun(run) {
  ++loadingToken;
  Object.assign(state, {
    current: run,
    data: run.data,
    r: run.r,
    tab: 'board',
    metric: run.r.primary,
    sort: run.r.primary,
    dir: lower(run.r.primary) ? 1 : -1,
    plot: 0,
  });
  navigate('overview');
}
function navigate(page) {
  observer?.disconnect();
  state.page = page;
  header();
  window.scrollTo(0, 0);
  if (page !== 'overview') ++loadingToken;
  if (page === 'method') return methodology();
  if (page === 'history') return historyPage();
  if (!state.r) return loadSample('churn');
  const { r, data, current } = state,
    cfg = r.manifest.config;
  $('#main').innerHTML = `
 <div class="headline split"><div style="min-width:0">
 <div class="row title"><div class="menu" style="max-width:100%">
 <h1><button class="switch" aria-expanded="false" data-menu="runs" title="Switch benchmark">${e(r.name)}${icon('down')}</button></h1>
 <div class="pop left" id="runs" hidden>${samples.map(([k, n]) => `<button class="option ${current.sample && data.key === k ? 'chosen' : ''}" data-sample="${k}">${icon('data')}${n}<small>Sample</small></button>`).join('')}
 ${state.history.length ? '<button class="option" data-page="history">' + icon('clock') + 'View run history</button>' : ''}
 <button class="option" data-action="new">${icon('plus')}New benchmark</button></div></div>
 <span class="pill">${cap(cfg.task)}</span>${current.sample ? '<span class="small">Sample run</span>' : ''}</div>
 <div class="meta">${[
   ['data', fmt(r.n, 0) + ' rows'],
   ['features', cfg.features.length + ' feature' + (cfg.features.length === 1 ? '' : 's')],
   ['folds', '5-fold CV'],
   ['seed', 'Seed ' + cfg.seed],
 ]
   .map(([i, t]) => `<span>${icon(i)}${t}</span>`)
   .join('')}</div></div>
 <div class="tools"><div class="menu"><button class="btn" data-menu="exports" aria-expanded="false">${icon('download')}Export${icon('down')}</button>
 <div class="pop" id="exports" hidden>${[
   ['csv', 'table', 'Leaderboard CSV'],
   ['json', 'code', 'Results & settings JSON'],
   ['report', 'print', 'Print report / PDF'],
 ]
   .map(([k, i, t]) => `<button class="option" data-action="${k}">${icon(i)}${t}</button>`)
   .join('')}</div></div>
 <button class="btn primary" data-action="new">${icon('plus')}New benchmark</button></div></div>
 ${r.issues.map((t) => '<p class="alert">' + e(t) + '</p>').join('')}
 ${benchmarkSummary()}
 ${chartFrame()}<div class="card"><div class="tabs" role="group" aria-label="Results views">
 ${sections.map(([id, t, i]) => `<button data-tab="${id}">${icon(i)}${t}</button>`).join('')}</div><section id="panel"></section></div>
 <footer><span>${current.sample ? 'Saved sample · ' + (data.key === 'wine' ? 'UCI Wine' : 'Synthetic data') : 'Run ' + current.id + ' · ' + e(current.time)} · scikit-learn ${e(r.manifest.sklearn)}</span>
 <button data-action="settings">${icon('code')}Run configuration</button></footer>`;
  drawPlot();
  panel(state.tab);
}
function panel(tab) {
  state.tab = tab;
  $$('.tabs [data-tab]').forEach((b) => {
    b.classList.toggle('active', b.dataset.tab === tab);
    b.setAttribute('aria-pressed', String(b.dataset.tab === tab));
  });
  $('#panel').innerHTML = { board: leaderboard, test: heldout, importance, profile }[tab]();
}
function historyPage() {
  $('#main').innerHTML =
    `<div class="split headline"><div><h1>Run history</h1><p class="sub">The last 10 completed runs stay in this tab until it closes or reloads. Export results you want to keep.</p></div><button class="btn primary" data-action="new">${icon('plus')}New benchmark</button></div>
 <div class="card block"><div class="cardhead content" style="margin:0"><h2>This session</h2>${state.history.length ? '<button data-action="clear">' + icon('clear') + 'Clear history</button>' : ''}</div>
 ${
   state.history.length
     ? `<div class="tablewrap"><table><thead><tr><th>Dataset</th><th>Run</th><th>Target</th><th>Winner</th><th>CV score</th><th>Test score</th><th>Seed</th></tr></thead><tbody>
 ${state.history.map(({ id, time, r }) => `<tr><td><button class="textbtn" data-run="${id}">${e(r.name)}</button></td><td>#${id} · ${e(time)}</td><td>${e(r.manifest.config.target)}</td><td>${r.results[0].name}</td><td>${metricNames[r.primary]} ${nice(r.results[0].mean[r.primary])}</td><td>${nice(r.hold.scores[r.primary])}</td><td>${r.manifest.config.seed}</td></tr>`).join('')}
 </tbody></table></div>`
     : '<div class="note">Start a benchmark to keep its results here. The three built-in samples are always available below.</div>'
 }</div>
 <div class="card block content"><h2>Saved sample runs</h2><div class="block">${samples.map(([k, t]) => `<button class="rowbtn" data-sample="${k}">${icon('data')}${t}<span class="small">${k === 'housing' ? 'Regression' : k === 'churn' ? 'Binary classification' : 'Multiclass classification'}</span>${icon('right')}</button>`).join('')}</div></div>`;
}
function methodology() {
  $('#main').innerHTML =
    `<h1>Methodology</h1><article class="card block content prose"><h2>What the score means</h2>
 <p>Each run compares fixed scikit-learn estimators on one tabular dataset. Use independent observations. Grouped records, repeated customers and time series need a different split strategy.</p>
 <h3>Selection and testing</h3>
 <p>ModelBench reserves 20% of rows for testing, rounding up. It divides the other rows into five shuffled folds. Classification splits preserve class proportions. Every model uses the same rows in every fold. The seed controls splits and stochastic estimators.</p>
 <p>Classification ranks by mean macro F1. Each class has equal weight. Precision and recall are also macro averages, with zero for undefined values. ROC AUC uses the second sorted label for binary targets or macro one-vs-rest for multiclass targets. Curves pool out-of-fold probabilities, so their areas can differ from the table’s average fold AUC.</p>
 <p>Regression ranks by mean root mean squared error (RMSE). MAE reports average absolute error in target units. R² can be negative. The reference model predicts the training majority class or training mean.</p>
 <p>The winner is refitted using all training rows, then evaluated on the held-out rows. Exact ties use the estimator ID in alphabetical order. Sorting columns and changing charts never change the winner. Fold variation is descriptive, not a confidence interval. Reusing the test score for tuning invalidates it as an independent estimate.</p>
 <h3>Preparing features</h3>
 <p>Within each training fold the pipeline identifies numeric fields, imputes medians and standardizes them. Categorical fields use a missing category and one-hot encoding. Missing values have their own reserved category. New categories at evaluation time produce zeros. Support Vector Regression standardizes the target within each fit and converts predictions back to the original units. Exclude identifiers, target proxies and fields that only become available after the outcome.</p>
 <h3>Importance and timing</h3>
 <p>Permutation importance shuffles one test feature at a time, three times, after selection. Correlated features can mask each other. Importance does not establish causation. Fit time includes preprocessing. Inference is batch prediction time divided by row count, excluding probability calculation. Hardware and warm-up affect both.</p>
 <h3>Data and reproducibility</h3>
 <p>Training runs in a Web Worker with Pyodide 0.28.3 and scikit-learn 1.7.0. CSV content is processed in this tab. Export JSON to retain metrics, settings, row indices and a SHA-256 digest of the normalized table. Reuse the original input and row order to repeat a run. The JSON includes class labels and, for regression, target values and predictions. Treat exports as private.</p>
 <p>Sample scores come from saved runs of the same Python engine under Node.js with Pyodide. Timings reflect that environment. Customer churn and House prices are simulated. Wine is the S. Aeberhard, D. Coomans and O. Vel <a href="https://doi.org/10.24432/C5PC7J" target="_blank" rel="noopener">UCI Wine dataset</a> under <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener">CC BY 4.0</a> with class names adapted for display.</p>
 <p><a href="https://github.com/likith4sai/ModelBench" target="_blank" rel="noopener">Source on GitHub</a> · <a href="https://scikit-learn.org/stable/modules/cross_validation.html" target="_blank" rel="noopener">Cross-validation guide</a> · <a href="notices/index.html" target="_blank" rel="noopener">Software notices</a></p></article>`;
}
function showHelp(k) {
  const r = state.r;
  const help = {
    local: [
      'In-browser processing',
      'Uploaded tables stay in this tab. Starting a new run loads about 36 MB of Python and machine learning packages on first use. The samples are saved results. New runs use your device’s CPU and memory. The last 10 completed runs are kept in memory. Refreshing clears them.',
    ],
    bars: [
      'Model comparison',
      'Bars show the mean across five validation folds. Select a model to inspect the fold scores and standard deviation. The metric selector changes only this chart. Fit time is milliseconds per fold. Inference is microseconds per row in a batch.',
    ],
    plot:
      r?.labels.length === 2
        ? [
            'ROC curves',
            'Each curve uses pooled out-of-fold probabilities for the positive class “' +
              r.labels[1] +
              '”. The dashed diagonal represents chance. Select a model in the legend for its pooled AUC. The leaderboard averages AUC across folds.',
          ]
        : r?.labels.length
          ? [
              'Confusion matrix',
              'Each row is an observed class and each column a predicted class. Counts use validation predictions from all five folds.',
            ]
          : [
              'Predicted vs. actual',
              'Each dot is a validation row. The dashed line marks a perfect prediction. Choose a model to inspect its errors.',
            ],
  };
  const [title, t] = help[k];
  popup(title, '<div class="content prose"><p>' + e(t) + '</p></div>');
}
function settings() {
  const { r } = state,
    c = r.manifest.config;
  popup(
    'Run configuration',
    `<div class="content prose"><h3 class="wrap">${e(r.name)} · ${e(c.task)}</h3><p class="wrap">${e(r.manifest.source)}</p>
 <p class="wrap">Target · ${e(c.target)}<br>Seed · ${c.seed}<br>Training rows · ${r.manifest.trainRows.length}<br>Test rows · ${r.manifest.testRows.length}</p><p class="wrap">Features · ${e(c.features.join(', '))}</p><p>${e(r.runtime)}<br>Engine ${e(r.manifest.engine)} · Python ${r.manifest.python} · scikit-learn ${r.manifest.sklearn} · NumPy ${r.manifest.numpy}</p>
 <p>Normalized dataset SHA-256</p><code>${r.manifest.datasetSha256}</code><details><summary>Estimator settings</summary><pre>${e(JSON.stringify(r.manifest.params, null, 2))}</pre></details></div><div class="dfoot"><button class="btn" data-action="json">Export JSON</button><button class="btn primary" data-action="new">Repeat or edit</button></div>`,
  );
}
function download(kind) {
  const { r, data } = state;
  let filename = 'modelbench-' + (data.key || 'custom') + '-' + r.manifest.config.seed;
  let text, type;
  if (kind === 'json') {
    text = JSON.stringify(r, null, 2);
    filename += '.json';
    type = 'application/json';
  } else {
    const dataOnly = kind === 'dataCSV';
    const keys = Object.keys(r.results[0].mean);
    let rows = dataOnly
      ? [data.columns, ...data.rows]
      : [
          [
            'Rank',
            'Model',
            ...keys.flatMap((k) => [
              (k === 'fit' ? 'fit_ms' : k === 'latency' ? 'inference_us_per_row' : k) + '_mean',
              (k === 'fit' ? 'fit_ms' : k === 'latency' ? 'inference_us_per_row' : k) + '_sd',
            ]),
          ],
          ...r.results.map((m, i) => [i + 1, m.name, ...keys.flatMap((k) => [m.mean[k], m.sd[k]])]),
        ];
    text = Papa.unparse(rows, { escapeFormulae: !dataOnly });
    filename = dataOnly ? data.key + '.csv' : filename + '.csv';
    type = 'text/csv';
  }
  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob([text], { type }));
  link.download = filename;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(link.href), 5000);
}
function printReport() {
  const prev = state.tab;
  panel('board');
  $('#panel').insertAdjacentHTML(
    'beforeend',
    '<h2 class="content">Held-out evaluation</h2>' + heldout() + importance(),
  );
  window.addEventListener('afterprint', () => panel(prev), { once: true });
  window.print();
}
function setup(data = state.data, initial = true) {
  const cfg = initial && data === state.data ? state.r.manifest.config : null;
  const target = cfg?.target || data.columns.at(-1),
    task = cfg?.task || data.task;
  draft = { data, target, task };
  const sets = [...samples];
  if (!data.key) sets.push(['csv', data.name]);
  popup(
    'New benchmark',
    `<form id="form">
 <div class="content form"><label class="label" for="source">Dataset</label>
 ${select('source', sets, data.key || 'csv', 'Dataset')}
 <input type="file" id="upload" hidden accept=".csv,text/csv">
 <button class="drop" type="button" data-action="upload">${icon('upload')}Choose a CSV or drop it here</button>
 <div class="hint">UTF-8 · 2 MB max · 50–3,000 rows · 2–40 columns. Blanks, NaN, null, N/A and ? count as missing. Data stays in this tab.</div>
 <div class="cols"><div><label class="label" for="target">Target column</label>${select(
   'target',
   data.columns.map((c) => [c, c]),
   target,
   'Target column',
 )}</div>
 <div><label class="label" for="task">Prediction task</label>${select(
   'task',
   [
     ['classification', 'Classification'],
     ['regression', 'Regression'],
   ],
   task,
   'Prediction task',
 )}</div></div>
 <div class="hint" id="targetInfo"></div>
 <details id="featureDetails"><summary id="featureTitle"></summary><div class="hint">Exclude IDs, future data and columns that reveal the target.</div><div id="features" class="checks"></div></details>
 <div class="block"><div class="split"><h3>Models</h3><button type="button" class="textbtn" data-action="all">Select all</button></div>
 <div id="models" class="checks"></div></div>
 <div class="cols"><div><label class="label" for="seed">Random seed</label><input id="seed" class="field" type="number" min="0" max="4294967295" step="1" required value="${cfg?.seed ?? 42}"></div>
 <div><div class="label">Evaluation</div><span class="small">5-fold cross-validation<br>20% held-out test set</span></div></div>
 <div class="hint">Independent rows only. First run loads about 36 MB of local training tools.</div></div>
 <div class="dfoot"><div role="alert" id="error"></div><button class="btn" type="button" data-action="close">Cancel</button><button class="btn primary" type="submit">${icon('play')}Run benchmark</button></div></form>`,
  );
  features(cfg?.features);
  models(cfg?.models);
  const drop = $('.drop');
  drop.ondragover = (ev) => {
    ev.preventDefault();
    drop.classList.add('over');
  };
  drop.ondragleave = () => drop.classList.remove('over');
  drop.ondrop = (ev) => {
    ev.preventDefault();
    drop.classList.remove('over');
    readFile(ev.dataTransfer.files[0]);
  };
  $('#form').onsubmit = (ev) => {
    ev.preventDefault();
    launch();
  };
}
function checked(id) {
  return $$('#' + id + ' input:checked').map((c) => c.value);
}
function updateCounts() {
  const count = checked('features').length;
  $('#featureTitle').textContent = count + ' input feature' + (count === 1 ? '' : 's') + ' selected';
  const j = draft.data.columns.indexOf(draft.target),
    y = draft.data.rows.map((r) => r[j]);
  $('#targetInfo').textContent =
    fmt(y.length, 0) +
    ' rows · ' +
    new Set(y.filter((v) => v !== null)).size +
    ' distinct target values · ' +
    y.filter((v) => v === null).length +
    ' missing targets';
}
function checkInputs(arr, selected) {
  return arr
    .map(
      ([value, text]) =>
        `<label><input type="checkbox" value="${e(value)}" ${!selected || selected.includes(value) ? 'checked' : ''}>${e(text)}</label>`,
    )
    .join('');
}
function features(saved) {
  $('#features').innerHTML = checkInputs(
    draft.data.columns.filter((c) => c !== draft.target).map((c) => [c, c]),
    saved,
  );
  updateCounts();
}
function models(saved) {
  $('#models').innerHTML = checkInputs(names(draft.task === 'classification'), saved);
}
function parseCSV(text, name) {
  const parsed = Papa.parse(text, { delimiter: ',', skipEmptyLines: 'greedy', preview: 3002 });
  if (parsed.errors.length) throw Error('Malformed CSV. Check the quotation marks and commas.');
  const rows = parsed.data,
    columns = rows.shift()?.map((c) => c.trim()) || [];
  if (
    columns.length < 2 ||
    columns.length > 40 ||
    columns.some((c) => !c || c.length > 80 || /[\r\n\0]/.test(c)) ||
    new Set(columns).size !== columns.length
  )
    throw Error('Use 2–40 unique headers of 1–80 characters, separated by commas.');
  if (rows.length < 50 || rows.length > 3000 || rows.some((r) => r.length !== columns.length))
    throw Error('Use 50–3,000 data rows with the same number of fields as the header.');
  for (const row of rows) {
    for (let i = 0; i < row.length; i++) {
      const v = row[i].trim();
      if (v.length > 256 || v.includes('\0'))
        throw Error('Use text fields up to 256 characters without null bytes.');
      row[i] = /^(?:nan|null|n\/a|\?)?$/i.test(v) ? null : v;
    }
  }
  const last = rows.map((r) => r.at(-1)).filter((v) => v !== null);
  const task =
    last.every((v) => Number.isFinite(Number(v))) && new Set(last).size > 8
      ? 'regression'
      : 'classification';
  return {
    name: name.replace(/\.csv$/i, '').slice(0, 80) || 'Uploaded dataset',
    source: 'Local CSV · blank cells, NaN, null, N/A and ? are treated as missing.',
    columns,
    rows,
    task,
  };
}
async function readFile(f) {
  if (!f) return;
  const active = draft,
    token = ++fileToken;
  try {
    $('#form [type=submit]').disabled = true;
    if (f.size > 2000000) throw Error('Choose a CSV file smaller than 2 MB.');
    const raw = new TextDecoder('utf-8', { fatal: true }).decode(await f.arrayBuffer());
    if (active !== draft || token !== fileToken || !modal.open || !$('#form')) return;
    setup(parseCSV(raw, f.name), false);
  } catch (err) {
    if (active === draft && token === fileToken && $('#error')) {
      $('#error').textContent = err instanceof TypeError ? 'Use a UTF-8 CSV file.' : err.message;
      $('#form [type=submit]').disabled = false;
    }
  }
}
function stopWorker() {
  worker?.terminate();
  worker = null;
  clearTimeout(runTimer);
}
function abort() {
  if ($('#progress')) stopWorker();
  draft = null;
  modal.close();
  modal.innerHTML = '';
}
function launch() {
  const req = {
    data: draft.data,
    task: draft.task,
    target: draft.target,
    features: checked('features'),
    models: checked('models'),
    seed: Number($('#seed').value),
  };
  if ($('#form [type=submit]').disabled) return;
  if (req.models.length < 2 || !req.features.length) {
    $('#error').textContent = 'Select at least two models and one input feature.';
    return;
  }
  const fail = (message, fatal = true) => {
    if (fatal) stopWorker();
    else clearTimeout(runTimer);
    setup(req.data, false);
    $('#target').value = draft.target = req.target;
    $('#task').value = draft.task = req.task;
    $('#seed').value = req.seed;
    features(req.features);
    models(req.models);
    $('#error').textContent = message;
  };
  popup(
    'Running benchmark',
    `<div class="content prose"><h3 class="wrap">${e(req.data.name)}</h3>
 <p id="stage" role="status">${worker ? 'Preparing folds…' : 'Starting Python in your browser…'}</p><progress id="progress" aria-label="Benchmark progress"></progress>
 <p id="progressText">${req.models.length} models · 5 folds each. The first run loads the local runtime.</p>
 </div><div class="dfoot"><button class="btn" data-action="close">Cancel run</button></div>`,
  );
  try {
    worker ??= new Worker('worker.js');
    runTimer = setTimeout(
      () => fail('This run exceeded five minutes. Use fewer features, rows or models.'),
      300000,
    );
    worker.onerror = () => fail('The local worker failed to start. Reload the app and try again.');
    worker.onmessage = ({ data }) => {
      if (data.error) return fail(data.error, !!data.fatal);
      if (data.stage) {
        $('#stage').textContent = data.stage;
        if (data.total > 1) {
          $('#progress').value = data.done / data.total;
          $('#progressText').textContent =
            Math.min(req.models.length * 5, data.done) +
            ' of ' +
            req.models.length * 5 +
            ' validation folds complete';
        }
        return;
      }
      clearTimeout(runTimer);
      const r = data.result;
      const run = {
        r,
        data: req.data,
        sample: false,
        id: ++seq,
        time: new Date().toLocaleTimeString([], {
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
        }),
      };
      state.history.unshift(run);
      if (state.history.length > HISTORY_LIMIT) state.history.length = HISTORY_LIMIT;
      modal.close();
      modal.innerHTML = '';
      draft = null;
      openRun(run);
      toast('Run ' + run.id + ' complete');
    };
    worker.postMessage(req);
  } catch {
    fail('This browser could not start a Web Worker. Try a current desktop browser.');
  }
}
function closeMenus() {
  $$('.pop').forEach((el) => (el.hidden = true));
  $$('[data-menu]').forEach((el) => el.setAttribute('aria-expanded', 'false'));
}
const actions = {
  new: async () => {
    try {
      setup(state.data || (await getJSON('churn')), Boolean(state.data));
    } catch {
      toast('Could not open the dataset. Reload and try again.');
    }
  },
  close: abort,
  upload: () => $('#upload').click(),
  theme: () => {
    state.dark = !state.dark;
    document.documentElement.dataset.theme = state.dark ? 'dark' : 'light';
    header();
  },
  settings,
  report: printReport,
  json: () => download('json'),
  csv: () => download('csv'),
  dataCSV: () => download('dataCSV'),
  all: () => $$('#models input').forEach((i) => (i.checked = true)),
  clear: () =>
    popup(
      'Clear session history?',
      '<div class="content">This removes your runs and uploaded tables from this tab. The built-in samples stay available.</div><div class="dfoot"><button class="btn" data-action="close">Cancel</button><button class="btn primary" data-action="confirmClear">Clear history</button></div>',
    ),
  confirmClear: () => {
    abort();
    stopWorker();
    state.history = [];
    state.r = state.current = state.data = null;
    historyPage();
  },
};
document.addEventListener('click', (ev) => {
  const elem = ev.target.closest('button,[data-model]');
  if (elem?.dataset.menu) {
    const pop = $('#' + elem.dataset.menu),
      hidden = pop.hidden;
    closeMenus();
    pop.hidden = !hidden;
    elem.setAttribute('aria-expanded', String(hidden));
    return;
  }
  closeMenus();
  if (!elem) return;
  const d = elem.dataset;
  if (d.action) return actions[d.action]();
  if (d.help) return showHelp(d.help);
  if (d.page) return navigate(d.page);
  if (d.sample) return loadSample(d.sample);
  if (d.run) return openRun(state.history.find((r) => r.id === Number(d.run)));
  if (d.tab) {
    panel(d.tab);
    if (elem.closest('.summary-grid'))
      $('#panel').scrollIntoView({ block: 'start', behavior: 'smooth' });
    return;
  }
  if (d.sort) {
    state.dir = d.sort === state.sort ? -state.dir : lower(d.sort) ? 1 : -1;
    state.sort = d.sort;
    panel('board');
    $('#board [data-sort="' + state.sort + '"]').focus({ preventScroll: true });
    return;
  }
  const node = elem.closest('[data-model]');
  if (node) {
    const idx = Number(node.dataset.model);
    popup(state.r.results[idx].name, detailsHTML(idx), true);
  }
});
document.addEventListener('change', async (ev) => {
  const v = ev.target.value;
  switch (ev.target.id) {
    case 'metric':
      state.metric = v;
      $('#barArea').innerHTML = bars();
      break;
    case 'plotModel':
      state.plot = Number(v);
      drawPlot();
      break;
    case 'task':
      draft.task = v;
      models(checked('models'));
      break;
    case 'target': {
      const selected = checked('features');
      draft.target = v;
      features(selected.filter((f) => f !== v));
      break;
    }
    case 'source': {
      const old = draft,
        token = ++fileToken;
      $('#form [type=submit]').disabled = true;
      try {
        if (v === (old.data.key || 'csv')) {
          $('#form [type=submit]').disabled = false;
          return;
        }
        const d = await getJSON(v);
        if (old === draft && token === fileToken && modal.open && $('#source')?.value === v)
          setup(d, false);
      } catch {
        if ($('#error') && old === draft && token === fileToken) {
          $('#source').value = draft.data.key || 'csv';
          $('#form [type=submit]').disabled = false;
          $('#error').textContent = 'Could not load the dataset.';
        }
      }
      break;
    }
    case 'upload':
      readFile(ev.target.files[0]);
      ev.target.value = '';
      break;
    default:
      if (ev.target.closest('#features')) updateCounts();
  }
});
function highlight(i) {
  $$('.curve').forEach((p) => p.classList.toggle('mutedModel', i != null && p.dataset.series !== i));
}
document.addEventListener('pointerover', (ev) => {
  const item = ev.target.closest('[data-model]');
  if (item) highlight(item.dataset.model);
});
document.addEventListener('pointerout', (ev) => {
  if (ev.target.closest('[data-model]')) highlight(null);
});
document.addEventListener('keydown', (ev) => {
  if (ev.key === 'Escape') closeMenus();
});
modal.addEventListener('cancel', (ev) => {
  ev.preventDefault();
  abort();
});
document.addEventListener('submit', (ev) => ev.preventDefault());
header();
loadSample('churn');
