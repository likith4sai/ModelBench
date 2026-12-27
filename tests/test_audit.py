"""Regression coverage for audit findings, including the actual failure modes."""

import copy
import json
import unittest
import numpy as np
from test_engine import sample, e


class AuditTests(unittest.TestCase):
    def test_constant_inputs_report_actionable_error(self):
        req = sample()
        for row in req["data"]["rows"]:
            for j in range(len(row) - 1):
                row[j] = "1"
        msg = json.loads(e.execute(json.dumps(req)))["error"]
        self.assertIn("vary within each training partition", msg)

    def test_missing_category_is_distinct_from_literal_text(self):
        x = np.array([["(missing)"], ["present"], [np.nan]], dtype=object)
        pre = e.pipeline(x, e.DummyClassifier())[0]
        z = pre.fit_transform(x)
        self.assertEqual(z.shape, (3, 3))
        self.assertEqual(len(set(map(tuple, z))), 3)
        self.assertEqual(pre.transform([["unknown"]]).sum(), 0)

    def test_out_of_range_numeric_column_is_rejected(self):
        req = sample()
        req["data"]["rows"][0][0] = "1e100"
        msg = json.loads(e.execute(json.dumps(req)))["error"]
        self.assertIn("outside ±1 trillion", msg)

    def test_svr_invariant_to_target_units(self):
        req = sample("housing", models=["linear", "other"])
        a = e.run(req)
        copy_req = copy.deepcopy(req)
        for row in copy_req["data"]["rows"]:
            row[-1] = str(float(row[-1]) / 100)
        b = e.run(copy_req)
        svr = lambda out: next(m for m in out["results"] if m["id"] == "other")
        # Iterative SVR optimization uses a tolerance; changes in floating point
        # arithmetic can slightly shift its solution after a unit conversion.
        np.testing.assert_allclose(
            svr(a)["mean"]["rmse"] / 100, svr(b)["mean"]["rmse"], rtol=1e-4
        )
        np.testing.assert_allclose(
            svr(a)["mean"]["r2"], svr(b)["mean"]["r2"], atol=1e-4, rtol=0
        )
        self.assertEqual(a["manifest"]["testRows"], b["manifest"]["testRows"])

    def test_repeat_records_masked_by_unselected_ids(self):
        req = sample()
        d = req["data"]
        d["columns"].append("id")
        # Repeating records remain identical for the model despite the extra ID.
        d["rows"] = [row + [str(i)] for i, row in enumerate(d["rows"] * 2)]
        out = e.run(req)
        p = out["manifest"]["protocol"]
        self.assertGreater(p["duplicateValidationRows"], 0)
        self.assertGreater(p["duplicateTestRows"], 0)
        self.assertTrue(any("cross splits" in issue for issue in out["issues"]))


if __name__ == "__main__":
    unittest.main()
