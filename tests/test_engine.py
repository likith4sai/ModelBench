import json
import sys
from pathlib import Path
import unittest

WEB = Path(__file__).resolve().parents[1] / "dist"
sys.path.insert(0, str(WEB))
import engine as e
import numpy as np
from sklearn.metrics import f1_score


def sample(key="wine", **options):
    d = json.loads((WEB / "data" / f"{key}.json").read_text())
    return dict(
        dict(
            data=d,
            features=d["columns"][:-1],
            target=d["columns"][-1],
            task=d["task"],
            models=["linear", "tree"],
            seed=42,
        ),
        **options,
    )


class BenchmarkTests(unittest.TestCase):
    def test_no_overlap(self):
        for key in ["wine", "housing", "churn"]:
            req = sample(key)
            _, y = e.prepare(req)
            t, h, f = e.partition(y, req["task"] == "classification", req["seed"])
            self.assertFalse(set(t) & set(h))
            self.assertCountEqual(np.concatenate([b for _, b in f]), t)
            for a, b in f:
                self.assertEqual(set(a) | set(b), set(t))
                self.assertFalse(set(a) & set(b))

    def test_training_only(self):
        x = np.array([["1", "a"], ["3", "a"], [np.nan, "b"]], dtype=object)
        pre = e.pipeline(x, e.DummyClassifier())[0]
        pre.fit(x)
        np.testing.assert_allclose(pre.named_transformers_["num"][0].statistics_, [2])
        out = pre.transform(np.array([["400", "unknown"]], dtype=object))
        self.assertGreater(out[0, 0], 100)
        self.assertEqual(out[0, 1:].sum(), 0)

    def test_fixed_seed_and_order(self):
        a = e.run(sample())
        b = e.run(sample(models=["tree", "linear"]))
        self.assertEqual(a["manifest"]["testRows"], b["manifest"]["testRows"])
        self.assertEqual(a["hold"], b["hold"])
        self.assertEqual(a["results"][0]["name"], b["results"][0]["name"])
        self.assertEqual(a["results"][0]["mean"]["f1"], b["results"][0]["mean"]["f1"])
        self.assertEqual(sum(map(sum, a["hold"]["matrix"])), 36)

    def test_metrics(self):
        p = np.array([[0.85, 0.15], [0.3, 0.7], [0.1, 0.9], [0.4, 0.6]])
        y = np.array([0, 0, 1, 1])
        m = e.evaluate(y, p.argmax(1), p)
        self.assertAlmostEqual(m["f1"], (2 / 3 + 4 / 5) / 2)
        self.assertAlmostEqual(m["auc"], 0.75)
        self.assertEqual(m["accuracy"], 0.75)
        m = e.evaluate(np.array([2, 4]), np.array([2, 6]))
        self.assertAlmostEqual(m["rmse"], 2**0.5)
        self.assertEqual(m["mae"], 1.0)

    def test_regression(self):
        out = e.run(sample("housing"))
        self.assertEqual(out["primary"], "rmse")
        self.assertEqual(len(out["hold"]["predictions"]), 160)
        self.assertEqual(len(out["hold"]["importance"]), 6)
        self.assertLessEqual(
            out["results"][0]["mean"]["rmse"], out["results"][1]["mean"]["rmse"]
        )

    def test_invalid(self):
        for opt in [
            dict(features=["cultivar"]),
            dict(features=[]),
            dict(models=["tree"]),
            dict(seed=-1),
        ]:
            self.assertIn("error", json.loads(e.execute(json.dumps(sample(**opt)))))
        for bad in [None, "rare"]:
            req = sample()
            req["data"]["rows"][0][-1] = bad
            with self.assertRaises(ValueError):
                e.run(req)

    def test_missing_categories(self):
        req = sample("churn")
        for r in req["data"]["rows"][::6]:
            r[0] = r[1] = None
        a = e.run(req)
        self.assertEqual(a["labels"], ["No", "Yes"])
        self.assertEqual(a["results"][0]["roc"][-1], [1.0, 1.0])
        self.assertEqual(len(a["results"][0]["folds"]), 5)

    def test_test_labels_do_not_affect_ranking(self):
        req = sample("housing")
        a = e.run(req)
        for idx in a["manifest"]["testRows"]:
            req["data"]["rows"][idx][-1] = "9000000"
        req["data"]["rows"][a["manifest"]["testRows"][0]][-1] = "1000000"
        b = e.run(req)
        self.assertEqual(
            [m["mean"]["rmse"] for m in a["results"]],
            [m["mean"]["rmse"] for m in b["results"]],
        )
        self.assertNotEqual(a["hold"]["scores"]["rmse"], b["hold"]["scores"]["rmse"])


if __name__ == "__main__":
    unittest.main()
