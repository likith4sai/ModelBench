# ModelBench

[![Verify and publish](https://github.com/likith4sai/ModelBench/actions/workflows/pages.yml/badge.svg)](https://github.com/likith4sai/ModelBench/actions/workflows/pages.yml)

**[Live application](https://likith4sai.github.io/ModelBench/)** · [Methodology & architecture decisions](docs/phase-0.md) · [Technical audit](docs/release-audit.md)

Run small, reproducible classification and regression benchmarks in your browser. Compare six estimators on identical validation folds, inspect their errors and see how the winner performs on unseen data.

## Architecture

```mermaid
flowchart TD
    A["CSV or built-in dataset"] --> B["Browser parser and validation"]
    B --> C["Web Worker · Python / scikit-learn"]
    C --> D["Development set: 5 shared folds"]
    C --> H["Held-out 20% test set"]
    D --> E["Fold-local preprocessing and model comparison"]
    E --> F["Select winner and refit"]
    F --> G["Test metrics and permutation importance"]
    H --> G
    G --> I["Dashboard and reproducibility export"]
```

No backend or inference API is required. The static host delivers code and versioned dependencies. All user dataset processing and training happen on the visitor's device.

## Reproduced examples

| Dataset | Rows | Selected estimator | Mean validation score | Held-out score |
|---|---:|---|---:|---:|
| Customer churn (synthetic) | 1,200 | Gradient Boosting | Macro F1 0.7747 | Macro F1 0.7586 |
| House prices (synthetic) | 800 | Ridge Regression | RMSE 41,111.07 | RMSE 38,408.79 |
| Wine (UCI, CC BY 4.0) | 178 | Logistic Regression | Macro F1 0.9796 | Macro F1 0.9710 |

Seed 42, actual outputs from the bundled scikit-learn 1.7.0 WebAssembly runtime. The values describe these examples only and imply no performance guarantee on other datasets.

## Run locally

The ready-to-serve directory includes its own Python runtime and all dependencies. With Python 3 installed, run the following from the extracted project folder.

```sh
python -m http.server 8080 --bind 127.0.0.1 --directory dist
```

Open [localhost](http://127.0.0.1:8080/). Use HTTP because module fetching and Web Workers need an origin. No installation step is needed for the web app. The first training action loads about 36 MiB of runtime files. A current desktop browser is recommended.

## A one-minute demo

1. Inspect **Customer churn**. The stored results come from a real Pyodide run on 1,200 synthetic rows. Six models share five validation folds.
2. Select the top model to see fold metrics and its out-of-fold confusion matrix. Compare the model's mean validation F1 with **Test results**.
3. In **Dataset**, download the example CSV. Under **New benchmark**, reimport it, choose the target and review input features. Keep seed 42 to reproduce the split. Remove IDs, target proxies and unavailable future information.
4. Try **House prices** for regression or **Wine cultivars** for multiclass classification. The title dropdown switches samples.
5. Export the leaderboard, the full run JSON or a printable report. The ten most recent runs stay in memory for this tab. JSON includes labels, row indices, diagnostics and regression outcomes. Handle it like your data.

## How it works

- The browser parses comma-delimited UTF-8 files with Papa Parse and sends structured values to a Web Worker. Files stay on the device. No Python code is assembled from uploaded values.
- A random split sets aside 20% of the table. Only the rest enters cross-validation. Training folds fit median imputation, scaling and missing-category handling with one-hot encoding. Class splits are stratified. The SVR candidate also standardizes target values within each fit.
- Mean macro F1 selects a classifier, or mean RMSE selects a regressor. The best model is refitted before test scoring. Permutation importance is descriptive and uses three shuffles per test feature.
- The JSON manifest records library versions, ordered row assignments, seed, features, ground-truth column, configurations and a normalized data hash. The exact browser dependencies are bundled. Timing values are intentionally measured anew.
- Limits are 2 MB, 50–3,000 rows, 2–40 columns, 32 levels per categorical input and 180 encoded features per training partition. Classification requires 2–8 classes and at least ten examples each. Empty cells, null, NaN, N/A and ? denote missing values. Invalid targets and entirely constant training inputs are rejected. Duplicate modelling records crossing validation/test boundaries are flagged. Cancel stops the worker. A five-minute timeout limits slow jobs.

Read the [research and deployment decisions](docs/phase-0.md) and [third-party notices](dist/notices/index.html). The bundled Wine data comes from [UCI](https://doi.org/10.24432/C5PC7J), CC BY 4.0. The two other datasets are simulated. This benchmark assumes independent rows. Avoid grouped and time-series problems, and use fresh data after tuning against test results.

## Verify or extend

The entry points are `dist/engine.py` for modelling, `dist/worker.js` for worker isolation, `dist/ui.js` for plots and tables, and `dist/app.js` for the session, files and exports. Run the native tests in an isolated Python environment. Use Node 24 for the exact bundled WebAssembly runtime.

```sh
python -m pip install -r requirements-dev.txt
python -m unittest discover -s tests -v
node tests/verify.cjs
```

To regenerate examples, run `python scripts/data.py` then `node scripts/samples.cjs`. For one dataset pass its key, such as `node scripts/samples.cjs churn`. Existing timing measurements will change. The browser loads the same engine source used by that script.

## Static deployment

Serve the contents of `dist/` unchanged, preserving case and relative paths. Serve .wasm as application/wasm. For an optional GitHub Pages deployment, upload this folder as a repository including the hidden .github directory. Set Pages to GitHub Actions. The workflow can be run manually and also runs on pushes to main. It verifies the application and publishes only the web directory. No API keys are required.
