"""ModelBench's shared CPython and Pyodide benchmark implementation."""

import hashlib
import json
import math
import platform
import time
import warnings
from collections import Counter

import numpy as np
import scipy
import sklearn
from sklearn.compose import ColumnTransformer, TransformedTargetRegressor
from sklearn.dummy import DummyClassifier, DummyRegressor
from sklearn.ensemble import (
    GradientBoostingClassifier,
    GradientBoostingRegressor,
    RandomForestClassifier,
    RandomForestRegressor,
)
from sklearn.exceptions import ConvergenceWarning
from sklearn.impute import SimpleImputer
from sklearn.inspection import permutation_importance
from sklearn.linear_model import LogisticRegression, Ridge
from sklearn.metrics import (
    accuracy_score,
    confusion_matrix,
    f1_score,
    mean_absolute_error,
    precision_score,
    r2_score,
    recall_score,
    roc_auc_score,
    roc_curve,
    root_mean_squared_error,
)
from sklearn.model_selection import KFold, StratifiedKFold, train_test_split
from sklearn.naive_bayes import GaussianNB
from sklearn.neighbors import KNeighborsClassifier, KNeighborsRegressor
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import OneHotEncoder, StandardScaler
from sklearn.svm import SVR
from sklearn.tree import DecisionTreeClassifier, DecisionTreeRegressor

VERSION = "1.1.0"
FOLDS = 5
CLOCK = time.perf_counter


def digest(obj):
    value = json.dumps(obj, ensure_ascii=False, separators=(",", ":"), allow_nan=False)
    return hashlib.sha256(value.encode("utf8")).hexdigest()


def candidates(cls, seed):
    if cls:
        return {
            "linear": (
                "Logistic Regression",
                LogisticRegression(max_iter=1000, random_state=seed),
            ),
            "forest": (
                "Random Forest",
                RandomForestClassifier(
                    n_estimators=60, min_samples_leaf=2, random_state=seed, n_jobs=1
                ),
            ),
            "boost": (
                "Gradient Boosting",
                GradientBoostingClassifier(n_estimators=48, random_state=seed),
            ),
            "tree": (
                "Decision Tree",
                DecisionTreeClassifier(
                    max_depth=6, min_samples_leaf=3, random_state=seed
                ),
            ),
            "knn": (
                "K-Nearest Neighbors",
                KNeighborsClassifier(n_neighbors=9, n_jobs=1),
            ),
            "other": ("Naive Bayes", GaussianNB()),
        }
    return {
        "linear": ("Ridge Regression", Ridge(alpha=1.0)),
        "forest": (
            "Random Forest",
            RandomForestRegressor(
                n_estimators=60, min_samples_leaf=2, random_state=seed, n_jobs=1
            ),
        ),
        "boost": (
            "Gradient Boosting",
            GradientBoostingRegressor(n_estimators=48, random_state=seed),
        ),
        "tree": (
            "Decision Tree",
            DecisionTreeRegressor(max_depth=6, min_samples_leaf=3, random_state=seed),
        ),
        "knn": ("K-Nearest Neighbors", KNeighborsRegressor(n_neighbors=9, n_jobs=1)),
        "other": (
            "Support Vector Regression",
            TransformedTargetRegressor(
                regressor=SVR(C=10.0), transformer=StandardScaler()
            ),
        ),
    }


def params_for(estimator):
    return {
        key: repr(value) if isinstance(value, sklearn.base.BaseEstimator) else value
        for key, value in estimator.get_params().items()
    }


def number(value):
    try:
        f = float(value)
    except (TypeError, ValueError):
        return False
    return math.isfinite(f) and abs(f) <= 1e12


def prepare(request):
    data = request["data"]
    cols, rows = data["columns"], data["rows"]
    task = request["task"]
    cls = task == "classification"
    selected = request["features"]
    target = request["target"]
    seed = request["seed"]
    if (
        task not in ("classification", "regression")
        or not isinstance(seed, int)
        or not 0 <= seed <= 4294967295
    ):
        raise ValueError("Choose a task and an integer seed from 0 to 4294967295.")
    if (
        not 50 <= len(rows) <= 3000
        or not 2 <= len(cols) <= 40
        or any(len(row) != len(cols) for row in rows)
    ):
        raise ValueError("Use a rectangular table of 50–3,000 rows and 2–40 columns.")
    if any(not c or len(c) > 80 for c in cols) or len(set(cols)) != len(cols):
        raise ValueError("Provide unique, non-empty headers of up to 80 characters.")
    if (
        not selected
        or not set(selected) <= set(cols)
        or len(selected) != len(set(selected))
        or target not in cols
        or target in selected
    ):
        raise ValueError("Select at least one input feature and a separate target.")
    yi = cols.index(target)
    y = [row[yi] for row in rows]
    if any(t is None for t in y):
        raise ValueError(
            "The target contains missing values. Choose another target or remove those rows."
        )
    if cls:
        counts = Counter(y)
        if not 2 <= len(counts) <= 8 or min(counts.values()) < 10:
            raise ValueError(
                "Classification needs 2–8 classes with at least 10 rows each. For a continuous target, use regression."
            )
        y = np.array(y, dtype=str)
    else:
        if not all(map(number, y)) or len(set(map(float, y))) < 2:
            raise ValueError(
                "Regression needs a varying numeric target with finite values up to 1 trillion in magnitude."
            )
        y = np.asarray(y, dtype=float)
    if any(
        not isinstance(v, str) or "\0" in v
        for row in rows
        for v in row
        if v is not None
    ):
        raise ValueError(
            "Cells must contain text or missing values without null bytes."
        )
    indices = [cols.index(c) for c in selected]
    X = np.asarray(
        [[np.nan if row[k] is None else row[k] for k in indices] for row in rows],
        dtype=object,
    )
    # Schema checks reject unusable columns; no data-dependent values are fitted here.
    for j, col in enumerate(selected):
        nonempty = [v for v in X[:, j] if isinstance(v, str)]
        distinct = set(nonempty)
        if not distinct:
            raise ValueError(f"Exclude the empty feature “{col}”.")

        def float_text(v):
            try:
                float(v)
                return True
            except ValueError:
                return False

        if all(map(float_text, distinct)) and not all(map(number, distinct)):
            raise ValueError(
                f"“{col}” contains non-finite numbers or numbers outside ±1 trillion."
            )
        if len(distinct) > 32 and not all(map(number, distinct)):
            raise ValueError(
                f"Exclude “{col}” or reduce it to 32 categories. Check for IDs and invalid numeric values."
            )
        if all(row[indices[j]] == row[yi] for row in rows):
            raise ValueError(f"Exclude “{col}”. It exactly duplicates the target.")
    return X, y


def partition(y, cls, seed):
    ids = np.arange(len(y))
    training, test = train_test_split(
        ids, test_size=0.2, random_state=seed, stratify=y if cls else None
    )
    split = (StratifiedKFold if cls else KFold)(
        n_splits=FOLDS, shuffle=True, random_state=seed
    )
    folds = [(training[a], training[b]) for a, b in split.split(training, y[training])]
    if not cls and any(np.ptp(y[ii]) == 0 for ii in [test] + [b for _, b in folds]):
        raise ValueError(
            "A validation or test split has a constant target. R² would be undefined. Use a more varied dataset."
        )
    return training, test, folds


def pipeline(X_train, estimator):
    # Infer the feature schema on each training partition. Numeric conversion is
    # checked on transform by SimpleImputer, including for unexpected strings.
    numeric = [
        j
        for j, col in enumerate(X_train.T)
        if all(number(v) for v in col if isinstance(v, str))
        and any(isinstance(v, str) for v in col)
    ]
    categorical = [j for j in range(X_train.shape[1]) if j not in numeric]
    # Remove no columns automatically. Reject a training partition with no usable
    # variation (median imputation cannot make a constant numeric field informative).
    varying = any(
        len({float(v) for v in X_train[:, j] if isinstance(v, str)}) > 1
        for j in numeric
    ) or any(
        len({v if isinstance(v, str) else None for v in X_train[:, j]}) > 1
        for j in categorical
    )
    if not varying:
        raise ValueError(
            "At least one input feature must vary within each training partition."
        )
    if len(numeric) + sum(len(set(X_train[:, j])) for j in categorical) > 180:
        raise ValueError(
            "Too many encoded features. Exclude high-cardinality columns or reduce categories."
        )
    prep = ColumnTransformer(
        [
            (
                "num",
                make_pipeline(
                    SimpleImputer(strategy="median", keep_empty_features=True),
                    StandardScaler(),
                ),
                numeric,
            ),
            (
                "cat",
                make_pipeline(
                    SimpleImputer(
                        strategy="constant",
                        fill_value="\0",
                        keep_empty_features=True,
                    ),
                    OneHotEncoder(handle_unknown="ignore", sparse_output=False),
                ),
                categorical,
            ),
        ]
    )
    return make_pipeline(prep, estimator)


def evaluate(y, pred, prob=None):
    if not np.isfinite(pred if prob is None else prob).all():
        raise ValueError(
            "A model produced non-finite predictions. Check feature variation or exclude that model."
        )
    if prob is None:
        return dict(
            rmse=root_mean_squared_error(y, pred),
            mae=mean_absolute_error(y, pred),
            r2=r2_score(y, pred),
        )
    kwargs = dict(average="macro", zero_division=0)
    auc = (
        roc_auc_score(y, prob[:, 1])
        if prob.shape[1] == 2
        else roc_auc_score(y, prob, average="macro", multi_class="ovr")
    )
    return dict(
        f1=f1_score(y, pred, **kwargs),
        accuracy=accuracy_score(y, pred),
        precision=precision_score(y, pred, **kwargs),
        recall=recall_score(y, pred, **kwargs),
        auc=auc,
    )


def run(req, report=lambda *args: None):
    X, y = prepare(req)
    cls, seed = req["task"] == "classification", req["seed"]
    labels = np.unique(y).tolist() if cls else []
    training, test, folds = partition(y, cls, seed)
    available = candidates(cls, seed)
    chosen = req["models"]
    if (
        len(set(chosen)) < 2
        or not set(chosen) <= set(available)
        or len(set(chosen)) != len(chosen)
    ):
        raise ValueError("Select at least two different estimators.")
    params = {k: params_for(available[k][1]) for k in chosen}
    primary = "f1" if cls else "rmse"
    baseline = (
        DummyClassifier(strategy="prior") if cls else DummyRegressor(strategy="mean")
    )
    base_scores = []
    for tr, va in folds:
        base = baseline.fit(X[tr], y[tr])
        base_scores.append(
            evaluate(
                y[va], base.predict(X[va]), base.predict_proba(X[va]) if cls else None
            )
        )
    results = []
    issues = []

    # Check normalized selected inputs and labels on the actual splits. This catches
    # repeated modelling records masked by excluded columns (for example unique IDs).
    # Preserve CSV text when checking repeated rows. No assumptions about IDs.
    def record(i):
        return (*[v if isinstance(v, str) else None for v in X[i]], y[i])

    records = [record(i) for i in range(len(y))]

    def overlap(tr, va):
        seen = {records[j] for j in tr}
        return sum(records[i] in seen for i in va)

    repeated_test = overlap(training, test)
    repeated_cv = sum(overlap(tr, va) for tr, va in folds)
    if repeated_test or repeated_cv:
        issues.append(
            f"Identical selected inputs and targets cross splits ({repeated_cv} validation rows, "
            f"{repeated_test} test rows). If these are repeated observations, remove duplicates or use a group-aware split before trusting scores."
        )
    for num, key in enumerate(chosen):
        name, est = available[key]
        scores = []
        oof = np.empty_like(y)
        p = np.zeros((len(y), len(labels))) if cls else None
        with warnings.catch_warnings(record=True) as caught:
            warnings.simplefilter("always", ConvergenceWarning)
            for i, (tr, va) in enumerate(folds):
                report(name, num * FOLDS + i, len(chosen) * FOLDS + 2)
                model = pipeline(X[tr], sklearn.base.clone(est))
                t = CLOCK()
                model.fit(X[tr], y[tr])
                fit = (CLOCK() - t) * 1000
                t = CLOCK()
                oof[va] = model.predict(X[va])
                latency = (CLOCK() - t) * 1e6 / len(va)
                if cls:
                    p[va] = model.predict_proba(X[va])
                scores.append(
                    dict(
                        **evaluate(y[va], oof[va], p[va] if cls else None),
                        fit=fit,
                        latency=latency,
                    )
                )
            if any(issubclass(w.category, ConvergenceWarning) for w in caught):
                issues.append(f"{name} did not converge in at least one fold.")
        details = dict(
            id=key,
            name=name,
            folds=scores,
            mean={k: np.mean([s[k] for s in scores]) for k in scores[0]},
            sd={k: np.std([s[k] for s in scores]) for k in scores[0]},
        )
        if cls:
            details["matrix"] = confusion_matrix(
                y[training], oof[training], labels=labels
            ).tolist()
            if len(labels) == 2:
                fpr, tpr, _ = roc_curve(
                    y[training], p[training, 1], pos_label=labels[1]
                )
                details["roc"] = np.column_stack((fpr, tpr)).round(6).tolist()
                details["pooledAuc"] = roc_auc_score(y[training], p[training, 1])
        else:
            details["predictions"] = np.column_stack(
                (y[training], oof[training])
            ).tolist()
        results.append(details)
    results.sort(key=lambda m: ((-1 if cls else 1) * m["mean"][primary], m["id"]))
    best = results[0]
    report("Evaluating the winner", len(chosen) * FOLDS, len(chosen) * FOLDS + 2)
    with warnings.catch_warnings(record=True) as caught:
        warnings.simplefilter("always", ConvergenceWarning)
        final = pipeline(X[training], available[best["id"]][1]).fit(
            X[training], y[training]
        )
        if any(issubclass(w.category, ConvergenceWarning) for w in caught):
            issues.append(f"{best['name']} did not converge during the final refit.")
    pred = final.predict(X[test])
    hold = dict(
        scores=evaluate(y[test], pred, final.predict_proba(X[test]) if cls else None)
    )
    if cls:
        hold["matrix"] = confusion_matrix(y[test], pred, labels=labels).tolist()
    else:
        hold["predictions"] = np.column_stack((y[test], pred)).tolist()
    report(
        "Measuring feature importance", len(chosen) * FOLDS + 1, len(chosen) * FOLDS + 2
    )
    imp = permutation_importance(
        final,
        X[test],
        y[test],
        scoring="f1_macro" if cls else "neg_root_mean_squared_error",
        n_repeats=3,
        random_state=seed,
        n_jobs=1,
    )
    hold["importance"] = sorted(
        [
            dict(name=col, mean=mean, sd=sd)
            for col, mean, sd in zip(
                req["features"], imp.importances_mean, imp.importances_std
            )
        ],
        key=lambda a: -a["mean"],
    )
    data = req["data"]
    ndup = len(y) - len(set(map(tuple, data["rows"])))
    if ndup:
        issues.append(
            f"{ndup} duplicate rows detected. Repeated records can inflate validation scores."
        )
    manifest = dict(
        engine=VERSION,
        python=platform.python_version(),
        numpy=np.__version__,
        scipy=scipy.__version__,
        sklearn=sklearn.__version__,
        params=params,
        source=data.get("source", "CSV"),
        datasetSha256=digest([data["columns"], data["rows"]]),
        validationRows=[b.tolist() for _, b in folds],
        testRows=test.tolist(),
        trainRows=training.tolist(),
        config={k: v for k, v in req.items() if k != "data"},
        protocol={
            "folds": FOLDS,
            "testFraction": 0.2,
            "selectionMetric": primary,
            "permutationRepeats": 3,
            "duplicateValidationRows": int(repeated_cv),
            "duplicateTestRows": int(repeated_test),
        },
    )
    return dict(
        name=data["name"],
        n=len(y),
        labels=labels,
        results=results,
        hold=hold,
        issues=issues,
        primary=primary,
        baseline={k: np.mean([s[k] for s in base_scores]) for k in base_scores[0]},
        manifest=manifest,
    )


def execute(raw, report=lambda *args: None):
    try:
        return json.dumps(
            run(json.loads(raw), report), allow_nan=False, separators=(",", ":")
        )
    except ValueError as exc:
        err = str(exc)
        if "could not convert" in err or "Cannot use median" in err:
            err = "A numeric column has an unexpected text value. Clean mixed data types or exclude that column."
        elif "Out of range float" in err:
            err = "A model produced a non-finite result. Check for constant or extreme features."
        return json.dumps({"error": err})
