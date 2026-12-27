# Phase 0 decision record

## Product scope

Run a fair, inspectable comparison on one small, independent tabular dataset. No account, hosted database, background service or paid model API is needed for the application. Each browser owns its computations. This also lets interviewers try the actual trained models and see the limits of the approach.

## Projects reviewed

| Project | Design lesson | License decision |
|---|---|---|
| [OpenML AutoML Benchmark](https://github.com/openml/automlbenchmark) | Standardize the task, fold assignments and evaluation across estimators. | MIT. A reference only. We use a five-fold protocol on a separate development partition. |
| [PyCaret](https://github.com/pycaret/pycaret) and its [comparison workflow](https://github.com/pycaret/pycaret-docs/blob/main/get-started/functions/README.md) | Make a scoring grid the starting point, with drill-down into folds. | The repository describes separate engine and control-plane terms. Indexed revisions differ on the latter. No PyCaret application or engine code is bundled. |
| [MLflow Tracking](https://mlflow.org/docs/latest/ml/tracking/) | Capture parameters and metrics together. A run should have a portable record. | [Apache 2.0](https://github.com/mlflow/mlflow/blob/master/LICENSE.txt). Design reference. A tracking server would add credentials and data hosting. |
| [scikit-learn](https://github.com/scikit-learn/scikit-learn/tree/1.7.0) | Use actual estimators, Pipeline, ColumnTransformer, splitters, scoring and permutation importance. | BSD-3-Clause. Used directly in Python. |
| [Pyodide](https://github.com/pyodide/pyodide/tree/0.28.3) | Execute the same Python in browser workers and in Node for the examples. | MPL-2.0. Unmodified distribution with upstream source links and notices. |

Browser dependencies, runtime notices and dataset credits are in [the software notices](../dist/notices/index.html). No third-party UI template or hosted project code was copied. The engine uses established [leakage precautions](https://scikit-learn.org/stable/common_pitfalls.html) and [cross-validation methodology](https://scikit-learn.org/stable/modules/cross_validation.html).

## Hosting feasibility

- **Selected** — deploy the static directory on the available Sites host. The application has no recurring compute backend, key or paid API. This does not guarantee a particular hosting plan or unlimited bandwidth. The 36 MiB runtime is loaded on the first training action. The largest individual asset is the roughly 13 MB SciPy wheel.
- **Free portfolio alternative** — [GitHub Pages](https://docs.github.com/en/pages/getting-started-with-github-pages/what-is-github-pages) from a public repository on GitHub Free. A manual Actions workflow accompanies the distribution. Observe [usage and bandwidth limits](https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits), especially for first-time visitors. This is designed as an educational, non-commercial portfolio demo.
- **Python server alternative** — [Streamlit Community Cloud](https://docs.streamlit.io/deploy/streamlit-community-cloud/manage-your-app) requires a GitHub-connected app and imposes server resources and sleep behavior. Shared CPU, file processing on a remote server and an additional deployment login provide little benefit for these small workloads.

## Validity boundaries

Splitting assumes independent rows. Use group-aware or time-ordered evaluation elsewhere for repeated entities, series or chronological interventions. Metrics are comparisons of the listed configurations, with defaults recorded, and provide no guarantee of future performance. The fold spread is the population standard deviation across five observed scores. Sampling noise can dominate small differences. The outer test scores, their diagnostics and the shuffled-feature analysis all use the same test partition. Manual tuning after inspecting it requires fresh test data. No significance ranking is claimed.

For binary tasks the pooled out-of-fold ROC chart can have a different area from mean fold AUC. For multiclass tasks the score is macro one-vs-rest AUC. All row indices in the JSON manifest are zero-based after parsing. The normalized input hash covers the ordered header and rows. Device timing includes preprocessing and uses batch prediction. It varies across CPU, browser and warm-up state. The very first Python load is excluded.
