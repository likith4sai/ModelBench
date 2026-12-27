'use strict';
const $ = (s) => document.querySelector(s),
  $$ = (s) => [...document.querySelectorAll(s)];
const e = (v) =>
  String(v).replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
  );
const paths = {
  overview: 'M3 3h7v8H3z M14 3h7v5h-7z M3 15h7v6H3z M14 12h7v9h-7z',
  clock: 'M3 11a9 9 0 1 1 2.3 7M3 5v6h6M12 7v5l3.4 2',
  book: 'M12 6q-5-3-10-1v15q5-2 10 1 5-3 10-1V5q-5-2-10 1v15',
  moon: 'M21 13a9 9 0 1 1-10-10 8 8 0 0 0 10 10Z',
  sun: 'M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.4 1.4M18 18l1 1M5 19l1.4-1.4M18 6l1.4-1.4',
  plus: 'M12 4v16M4 12h16',
  down: 'm6 9 6 6 6-6',
  right: 'm9 5 7 7-7 7',
  download: 'M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5',
  upload: 'M12 16V3M7 8l5-5 5 5M4 15v5h16v-5',
  data: 'M4 6a8 3 0 1 0 16 0 8 3 0 1 0-16 0v12a8 3 0 1 0 16 0V6M4 12a8 3 0 1 0 16 0',
  features: 'm12 3 10 5-10 5L2 8zM2 12l10 5 10-5M2 16l10 5 10-5',
  folds: 'M3 7h2q3 0 6 5t6 5h4m-3-3 3 3-3 3M3 17h2q2 0 4-3m5-5q2-2 4-2h3m-3-3 3 3-3 3',
  seed: 'M9 3 5 21m14-18-4 18M3 9h18M2 15h18',
  info: 'M22 12a10 10 0 1 0-20 0 10 10 0 1 0 20 0M12 11v5M12 7.7v.2',
  list: 'M4 19v-8h5v8M9 19V5h6v14m0-10h5v10M2 19h20',
  target: 'M22 12a10 10 0 1 0-20 0 10 10 0 1 0 20 0M18 12a6 6 0 1 0-12 0 6 6 0 1 0 12 0M12 12h.01',
  bars: 'M4 4v16h17M8 6h11M8 11h7M8 16h4',
  table: 'M3 4h18v16H3ZM3 9h18M3 14h18M10 9v11',
  cup: 'M7 3h10v6a5 5 0 1 1-10 0ZM7 5H3q0 8 6 8m8-8h4q0 8-6 8M12 14v4m-4 3h8M9 21l1-3h4l1 3',
  sort: 'M8 20V4M4 8l4-4 4 4m4-4v16m-4-4 4 4 4-4',
  asc: 'M12 20V4M6 10l6-6 6 6',
  desc: 'M12 4v16m-6-6 6 6 6-6',
  close: 'M5 5l14 14M19 5 5 19',
  play: 'm6 4 14 8-14 8Z',
  code: 'M8 7 3 12l5 5M16 7l5 5-5 5M14 3l-4 18',
  print: 'M6 8V3h12v5M6 17H3V9h18v8h-3M6 14h12v7H6z',
  file: 'M5 2h10l4 4v16H5zM14 2v5h5M9 12h6m-6 5h4',
  flask: 'M9 3h6M10 3v6L4 19q-1 2 2 2h12q3 0 2-2L14 9V3M8 13h8',
  clear: 'M4 6h16M6 6l1 15h10l1-15M9 6V3h6v3M10 10v7m4-7v7',
  reset: 'M4 10a8 8 0 1 1 1 7M4 4v6h6',
};
function icon(id, css = '') {
  return (
    '<svg class="icon ' +
    css +
    '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="' +
    paths[id] +
    '"/></svg>'
  );
}
function select(id, options, value, label, compact = false) {
  return `<span class="select ${compact ? 'compact' : ''}"><select id="${id}" aria-label="${label}">${options.map(([k, name]) => `<option value="${e(k)}" ${k === value ? 'selected' : ''}>${e(name)}</option>`).join('')}</select>${icon('down')}</span>`;
}
const metricNames = {
  f1: 'F1 score',
  accuracy: 'Accuracy',
  precision: 'Precision',
  recall: 'Recall',
  auc: 'ROC AUC',
  fit: 'Fit time',
  latency: 'Inference',
  mae: 'MAE',
  rmse: 'RMSE',
  r2: 'R²',
};
const lower = (k) => ['fit', 'latency', 'rmse', 'mae'].includes(k);
const fmt = (n, d = 3) =>
  n.toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d });
const nice = (n) =>
  Math.abs(n) >= 1e7 || (n !== 0 && Math.abs(n) < 0.0005)
    ? n.toExponential(2)
    : Math.abs(n) > 999
      ? fmt(n, 0)
      : Math.abs(n) >= 10
        ? fmt(n, 2)
        : fmt(n);
const show = (n, k) => (k === 'fit' ? fmt(n, 1) + ' ms' : k === 'latency' ? fmt(n, 2) + ' µs' : nice(n));
const color = (i) => 'var(--c' + i + ')';
const marker = (i) => `<i class="marker" style="--color:${color(i)}"></i>`;
const info = (id, title) =>
  `<button class="info" data-help="${id}" aria-label="About ${title}" title="About ${title}">${icon('info')}</button>`;
function stepsize(v) {
  const b = 10 ** Math.floor(Math.log10(v || 1));
  return b * ([1, 1.25, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10].find((x) => b * x >= v) || 10);
}
function bars() {
  const key = state.metric,
    models = state.r.results;
  const order = models
    .map((_, i) => i)
    .sort((a, b) => (lower(key) ? 1 : -1) * (models[a].mean[key] - models[b].mean[key]));
  const values = models.map((m) => m.mean[key]),
    top = Math.max(...values),
    bottom = Math.min(...values);
  const bounded = !lower(key) && bottom >= 0;
  const step = bounded ? 0.2 : stepsize((Math.max(0, top) - Math.min(0, bottom)) / 4);
  const lo = bounded ? 0 : Math.floor(Math.min(0, bottom) / step) * step;
  const count = bounded ? 5 : Math.max(1, Math.ceil((Math.max(0, top) - lo) / step));
  const span = step * count;
  const tick = (n) =>
    bounded
      ? n.toFixed(1)
      : Number(n.toPrecision(4)).toLocaleString('en-US', {
          notation: 'compact',
          maximumSignificantDigits: 3,
        });
  const html = order
    .map((i, row) => {
      let m = models[i],
        v = m.mean[key],
        w = (Math.abs(v) / span) * 100;
      const attrs = `data-model="${i}" title="${e(m.name)} · ${show(v, key)} ± ${show(m.sd[key], key)}"`;
      return `<button class="barlabel" ${attrs} style="grid-column:1;grid-row:${row + 1}">${m.name}</button>
    <button class="bar" aria-label="${m.name} details" ${attrs} style="grid-column:2;grid-row:${row + 1};--color:${color(i)};"><i style="width:${w}%;margin-left:${((Math.min(0, v) - lo) / span) * 100}%"></i><span>${show(v, key)}</span></button>`;
    })
    .join('');
  return `<div class="bars" style="--count:${models.length};--label:${bounded ? '3.4rem' : '5.4rem'}">
 <div class="axis">${Array.from({ length: count + 1 }, (_, i) => `<div style="left:${(100 * i) / count}%"><label>${tick(i * step + lo)}</label></div>`).join('')}</div>${html}</div>`;
}
function benchmarkSummary() {
  const r = state.r,
    m = r.results[0],
    k = r.primary;
  const gain = lower(k) ? r.baseline[k] - m.mean[k] : m.mean[k] - r.baseline[k];
  const gainStr = (gain > 0 ? '+' : gain < 0 ? '−' : '') + nice(Math.abs(gain));
  return `<section class="summary-grid" aria-label="Validation summary">
    <div class="card summary-cell"><span class="small">Selected model</span><strong class="summary-name">${e(m.name)}</strong><span class="small">Best mean ${k === 'f1' ? 'macro F1' : 'RMSE'}</span></div>
    <div class="card summary-cell"><span class="small">Validation ${metricNames[k]}</span><strong>${nice(m.mean[k])}</strong><span class="small">± ${nice(m.sd[k])} across 5 folds</span></div>
    <div class="card summary-cell"><span class="small">Improvement over baseline</span><strong class="${gain > 0 ? 'positive' : ''}">${gainStr}</strong><span class="small">Baseline ${nice(r.baseline[k])} · ${lower(k) ? 'RMSE reduction' : 'macro F1 difference'}</span></div>
    <div class="card summary-cell"><span class="small">Held-out evaluation</span><strong>${fmt(r.manifest.testRows.length, 0)} rows</strong><button data-tab="test" class="textbtn">Inspect test results</button></div>
  </section>`;
}
function chartFrame() {
  const r = state.r,
    cls = r.labels.length > 0,
    binary = r.labels.length === 2;
  const title = binary ? 'ROC curves' : cls ? 'Confusion matrix' : 'Predicted vs. actual';
  return `<div class="charts"><section class="card chart">
 <div class="cardhead"><div class="line"><h2>Model comparison</h2>${info('bars', 'model comparison')}</div>
 ${select(
   'metric',
   Object.keys(r.results[0].mean).map((k) => [k, metricNames[k]]),
   state.metric,
   'Comparison metric',
   true,
 )}</div>
 <div id="barArea" style="display:contents">${bars()}</div></section>
 <section class="card chart"><div class="cardhead"><div class="line"><h2>${title}</h2>${info('plot', title)}</div>
 ${
   binary
     ? '<span class="small">Out-of-fold</span>'
     : select(
         'plotModel',
         r.results.map((m, i) => [String(i), m.name]),
         String(state.plot),
         'Chart model',
         true,
       )
 }</div>
 <div class="chartbody" id="chartbody"></div></section></div>`;
}
let observer;
function drawPlot() {
  const box = $('#chartbody'),
    r = state.r,
    bin = r.labels.length === 2,
    model = r.results[state.plot];
  observer?.disconnect();
  if (r.labels.length > 2) {
    box.innerHTML = '<div style="width:100%">' + matrix(model.matrix, r.labels) + '</div>';
    return;
  }
  box.innerHTML =
    '<div class="plot"></div>' +
    (bin
      ? `<div class="legend">${r.results.map((m, i) => `<button data-model="${i}" style="--color:${color(i)}" title="Pooled AUC ${fmt(m.pooledAuc)}"><i></i>${m.name}</button>`).join('')}<span class="chance"><i></i>Chance</span></div>`
      : '');
  const el = $('.plot');
  observer = new ResizeObserver(() => {
    const w = el.clientWidth,
      h = el.clientHeight;
    if (w < 95 || h < 70) return;
    const points = bin ? null : model.predictions,
      all = points?.flat();
    const min = bin ? 0 : Math.min(...all),
      max = bin ? 1 : Math.max(...all);
    const left = bin ? 46 : 65,
      top = 10,
      ph = h - 55,
      pw = w - left - 13;
    const x = (n) => left + ((n - min) / (max - min)) * pw,
      y = (n) => top + ph - ((n - min) / (max - min)) * ph;
    const line = (a, b, c, d, style = '') =>
      `<path d="M${a} ${b}L${c} ${d}" stroke="var(--grid)" ${style}/>`;
    const label = (a, b, t, anchor = 'middle', attrs = '') =>
      `<text x="${a}" y="${b}" fill="var(--muted)" font-size="12" text-anchor="${anchor}" ${attrs}>${t}</text>`;
    let svg = '';
    for (let j = 0; j <= 5; j++) {
      let n = min + ((max - min) * j) / 5,
        t = bin
          ? n.toFixed(1)
          : n.toLocaleString('en', { notation: 'compact', maximumSignificantDigits: 2 });
      svg +=
        line(left, y(n), left + pw, y(n), j ? 'stroke-dasharray="3 3"' : '') +
        line(x(n), top, x(n), top + ph, j ? 'stroke-dasharray="3 3"' : '');
      svg += label(left - 8, y(n) + 4, t, 'end') + label(x(n), top + ph + 18, t);
    }
    svg +=
      label(left + pw / 2, h - 2, bin ? 'False positive rate' : 'Actual') +
      label(
        11,
        top + ph / 2,
        bin ? 'True positive rate' : 'Predicted',
        'middle',
        `transform="rotate(-90 11 ${top + ph / 2})"`,
      );
    svg += `<path d="M${x(min)} ${y(min)}L${x(max)} ${y(max)}" stroke="var(--muted)" stroke-dasharray="5 5" stroke-width="1.4" opacity=".65"/>`;
    if (bin) {
      svg += r.results
        .map(
          (m, i) =>
            `<path class="curve" data-series="${i}" fill="none" stroke="${color(i)}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round" d="M${m.roc.map(([a, b]) => x(a).toFixed(2) + ' ' + y(b).toFixed(2)).join('L')}"><title>${m.name} · AUC ${fmt(m.pooledAuc)}</title></path>`,
        )
        .reverse()
        .join('');
    } else
      svg += points
        .map(
          ([a, b]) =>
            `<circle cx="${x(a)}" cy="${y(b)}" r="2.4" fill="${color(state.plot)}" opacity=".52"><title>Actual ${nice(a)} · predicted ${nice(b)}</title></circle>`,
        )
        .join('');
    el.innerHTML = `<svg role="img" aria-label="${bin ? 'Out-of-fold receiver operating characteristic curves' : 'Out-of-fold predicted and actual values'}" viewBox="0 0 ${w} ${h}">${svg}</svg>`;
  });
  observer.observe(el);
}
function matrix(values, labels) {
  const max = Math.max(1, ...values.flat());
  return `<p class="small">Rows are actual classes. Columns are predictions.</p><div class="tablewrap"><table class="matrix"><thead><tr><th></th>${labels.map((v) => '<th>' + e(v) + '</th>').join('')}</tr></thead><tbody>
 ${values.map((row, i) => `<tr><th>${e(labels[i])}</th>${row.map((n) => `<td style="background:color-mix(in srgb,var(--c0) ${7 + (85 * n) / max}%,var(--card));${n / max > 0.62 ? 'color:white' : ''}">${n}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
}
function leaderboard() {
  const { r, sort, dir } = state,
    keys = Object.keys(r.results[0].mean);
  const order = r.results
    .map((_, i) => i)
    .sort((a, b) => dir * (r.results[a].mean[sort] - r.results[b].mean[sort]));
  return `<div class="tablewrap"><table id="board"><thead><tr><th>Rank</th><th>Model</th>
 ${keys.map((k) => `<th ${k === sort ? 'aria-sort="' + (dir > 0 ? 'ascending' : 'descending') + '"' : ''}><button class="${k === sort ? 'sorted' : ''}" data-sort="${k}">${metricNames[k]}${icon(k === sort ? (dir > 0 ? 'asc' : 'desc') : 'sort')}</button></th>`).join('')}<th></th></tr></thead>
 <tbody>${order
   .map((i) => {
     let m = r.results[i];
     return `<tr data-model="${i}" class="${i === 0 ? 'winner' : ''}"><td class="rank">${i + 1}</td><td><button class="mname">${marker(i)}${m.name}${!i ? '<span class="tag">' + icon('cup') + 'Best</span>' : ''}</button></td>${keys.map((k) => `<td title="Fold SD ${show(m.sd[k], k)}" class="${k === r.primary ? 'strong' : ''}">${show(m.mean[k], k)}</td>`).join('')}<td>${icon('right', 'chev')}</td></tr>`;
   })
   .join('')}</tbody></table></div>
 <div class="note">Rank reflects ${r.labels.length ? 'mean macro F1 (higher is better)' : 'mean RMSE (lower is better)'}. ${r.labels.length ? 'Majority-class' : 'Mean-prediction'} baseline · ${nice(r.baseline[r.primary])}. Select a model for fold scores.</div>`;
}
function stats(obj) {
  return (
    '<div class="metrics">' +
    Object.entries(obj)
      .map(
        ([k, v]) =>
          `<div class="stat"><span class="small">${e(metricNames[k] || k)}</span><b>${typeof v === 'number' ? nice(v) : e(v)}</b></div>`,
      )
      .join('') +
    '</div>'
  );
}
function heldout() {
  const r = state.r,
    m = r.results[0],
    h = r.hold;
  return `<div class="content"><h2>${m.name} · held-out test</h2>
 <p>Selected on ${fmt(r.manifest.trainRows.length, 0)} training rows. The refitted model was tested on ${r.manifest.testRows.length} separate rows.</p>
 ${stats(h.scores)}${r.labels.length ? matrix(h.matrix, r.labels) : residuals(h.predictions)}
 <p>Repeated model changes based on this test set compromise its independence.</p></div>`;
}
function residuals(p) {
  const a = p.map(([y, v]) => v - y);
  return (
    '<h3>Residuals · predicted minus actual</h3>' +
    stats({
      Minimum: Math.min(...a),
      Mean: a.reduce((x, y) => x + y, 0) / a.length,
      Maximum: Math.max(...a),
    })
  );
}
function importance() {
  const r = state.r,
    imp = r.hold.importance,
    max = Math.max(...imp.map((a) => Math.abs(a.mean)), 1e-12);
  return `<div class="content"><h2>${r.results[0].name} · permutation importance</h2><p>Mean ${r.labels.length ? 'decrease in macro F1' : 'increase in RMSE'} ± standard deviation after three shuffles of each test feature. Negative values indicate that shuffling improved the score. Bar length shows magnitude.</p>
 ${imp.map((a) => `<div class="imp"><span>${e(a.name)}</span><div><i style="width:${(100 * Math.abs(a.mean)) / max}%;${a.mean < 0 ? 'background:var(--c4)' : ''}"></i></div><span>${nice(a.mean)} ± ${nice(a.sd)}</span></div>`).join('')}</div>`;
}
function profile() {
  const { data: d, r } = state,
    cfg = r.manifest.config;
  let missing = 0,
    numeric = [];
  const fields = d.columns.map((col, j) => {
    const vals = d.rows.map((row) => row[j]),
      clean = vals.filter((x) => x !== null),
      unique = new Set(clean).size;
    missing += vals.length - clean.length;
    const num =
      clean.length > 0 &&
      clean.every(
        (x) =>
          /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?$/.test(x) &&
          Number.isFinite(+x) &&
          Math.abs(+x) <= 1e12,
      ) &&
      !(col === cfg.target && r.labels.length);
    let bins, detail;
    if (num) {
      const v = clean.map(Number),
        lo = Math.min(...v),
        hi = Math.max(...v);
      bins = Array(10).fill(0);
      v.forEach((x) => bins[Math.min(9, Math.floor((10 * (x - lo)) / (hi - lo || 1)))]++);
      detail = nice(lo) + ' to ' + nice(hi);
      numeric.push([col, vals.map((x) => (x === null ? null : +x))]);
    } else {
      const c = new Map();
      clean.forEach((x) => c.set(x, (c.get(x) || 0) + 1));
      const list = [...c].sort((a, b) => b[1] - a[1]).slice(0, 10);
      bins = list.map((a) => a[1]);
      detail = list.length
        ? e(list[0][0].slice(0, 50)) + ' (' + fmt((list[0][1] * 100) / clean.length, 1) + '%)'
        : '—';
    }
    const role = col === cfg.target ? 'Target' : cfg.features.includes(col) ? 'Feature' : 'Excluded';
    return `<tr><td>${e(col)}</td><td>${role}</td><td>${num ? 'Numeric' : 'Categorical'}</td><td>${unique}</td><td>${vals.length - clean.length}</td>
   <td><span class="hist" title="Counts: ${bins.join(', ')}">${bins.map((b) => `<i style="height:${(100 * b) / Math.max(...bins)}%"></i>`).join('')}</span></td><td>${detail}</td></tr>`;
  });
  const corr = [];
  for (const [i, [name, x]] of numeric.entries())
    for (const [col, y] of numeric.slice(0, i)) {
      let n = 0,
        sx = 0,
        sy = 0,
        xx = 0,
        yy = 0,
        xy = 0;
      x.forEach((a, k) => {
        let b = y[k];
        if (a !== null && b !== null) {
          n++;
          const da = a - sx,
            db = b - sy;
          sx += da / n;
          sy += db / n;
          xx += da * (a - sx);
          yy += db * (b - sy);
          xy += da * (b - sy);
        }
      });
      if (n >= 3 && xx > 0 && yy > 0) corr.push([name, col, xy / Math.sqrt(xx * yy), n]);
    }
  corr.sort((a, b) => Math.abs(b[2]) - Math.abs(a[2]));
  return `<div class="content"><div class="split"><h2 class="wrap">${e(d.name)}</h2>${d.key ? '<button class="btn" data-action="dataCSV">' + icon('download') + 'CSV</button>' : ''}</div><p>${e(d.source)}</p>
 ${stats({ Rows: String(d.rows.length), Columns: String(d.columns.length), 'Missing cells': String(missing), Target: cfg.target })}
 ${r.labels.length ? '<h3>Class distribution</h3><p>' + r.labels.map((t) => e(t) + ' · ' + fmt((100 * d.rows.filter((row) => row[d.columns.indexOf(cfg.target)] === t).length) / d.rows.length, 1) + '%').join(' &nbsp; / &nbsp; ') + '</p>' : ''}
 ${
   corr.length
     ? `<details><summary>Strongest numeric correlations</summary>${corr
         .slice(0, 8)
         .map(([a, b, v, n]) => `<p class="wrap">${e(a)} × ${e(b)} · r = ${fmt(v)} (n = ${n})</p>`)
         .join(
           '',
         )}<p>Pearson correlation on complete pairs, including excluded columns. This describes the full input.</p></details>`
     : ''
 }</div>
 <div class="tablewrap"><table><thead><tr>${['Column', 'Role', 'Type', 'Unique', 'Missing', 'Distribution', 'Range or most common'].map((x) => '<th>' + x + '</th>').join('')}</tr></thead><tbody>${fields.join('')}</tbody></table></div><div class="note">Numeric values use ten equal-width bins. Categories show the ten largest counts. Full-data summaries are descriptive only.</div>`;
}
function detailsHTML(i) {
  const r = state.r,
    m = r.results[i],
    keys = Object.keys(m.mean);
  const cells = (o) => keys.map((k) => '<td>' + show(o[k], k) + '</td>').join('');
  return `<div class="content"><h3>Validation scores</h3>
 <p>All five folds use the same split assignments as the other models.</p></div>
 <div class="tablewrap"><table><thead><tr><th>Fold</th>${keys.map((k) => '<th>' + metricNames[k] + '</th>').join('')}</tr></thead><tbody>
 ${m.folds.map((o, j) => '<tr><td>' + (j + 1) + '</td>' + cells(o) + '</tr>').join('')}<tr><td>Mean</td>${cells(m.mean)}</tr><tr><td>SD</td>${cells(m.sd)}</tr></tbody></table></div>
 <div class="content">${r.labels.length ? '<h3>Out-of-fold predictions</h3>' + matrix(m.matrix, r.labels) : residuals(m.predictions)}
 ${m.roc ? '<p>Pooled ROC AUC ' + fmt(m.pooledAuc) + ' · positive class “' + e(r.labels[1]) + '”</p>' : ''}
 <details><summary>Estimator parameters</summary><pre>${e(JSON.stringify(r.manifest.params[m.id], null, 2))}</pre></details></div>`;
}
