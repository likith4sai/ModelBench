# ModelBench v1.1 technical audit

Audited against the original v1.0 release on 27 December 2026. This is an implementation audit, not a third-party security certification or general-purpose ML benchmark.

| Finding | Resolution |
|---|---|
| SVR regularization depended on target units. On synthetic housing the original configuration returned RMSE 160,772.58. | Use scikit-learn's TransformedTargetRegressor with fold-local StandardScaler. Recomputed example RMSE 48,911.92 for SVR. Ridge remains the winner (41,111.07). |
| Naive Bayes probabilities become non-finite if all input values are constant. | Reject partitions without usable variation, and surface a specific non-finite-prediction error. |
| The literal category "(missing)" merged with imputed missing values. | Reserve a null-byte marker that is prohibited in input strings. Test unknown categories and distinct missing/text values. |
| Unique IDs in excluded columns can hide repeated records in a full-row comparison. | Count repeated selected inputs plus target across actual validation and test partitions. Display warnings and record counts in the manifest. This is a diagnostic, not entity resolution. |
| Oversized numeric strings could silently be treated as categorical values. | Reject entirely numeric columns with non-finite or out-of-range values. Keep a bounded numeric profile. |
| Slow reads could race when swapping dataset sources; history was unbounded. | Ignore stale reads, prevent launch during load, and keep ten completed runs in memory. |
| Important run-level context was hard to discover. | Show selected estimator, cross-validation spread, baseline improvement and test-set size up front. |

## Verification protocol

- Native Python suite covers split isolation, training-only preprocessing, repeatability, metrics, malformed input, missing inputs, duplicate detection and SVR target scaling (floating-point solver tolerance).
- Node checks verify runtime package SHA-256 digests, sample manifests, mean scores, fold separation, CSV boundaries, HTML escaping and chart scaling.
- The three sample experiments were regenerated using the shipped WebAssembly runtime.
- CI verifies both suites before publishing static files.

## Explicit limits

Comparisons use fixed hyperparameters, not optimized model families. Fold standard deviation does not measure statistical significance. Duplicate warnings cannot infer entities, chronology, near-duplicates, leakage through proxy features or future data. Use group-aware/chronological splits in a different workflow for dependent observations. A reused test set is no longer independent. Numerical results can differ slightly across platforms; timing is machine-dependent. Running a benchmark on large or sensitive data requires consideration of the computational limits and the exports.

The software has no identity system or server-side training. Local processing reduces upload exposure but does not protect against an untrusted browser or host. Session history is intentionally ephemeral. The included runtime and library notices remain under their respective upstream terms.
