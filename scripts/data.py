"""Regenerate the two synthetic examples and the attributed UCI wine sample."""

import json
from pathlib import Path
import numpy as np
from sklearn.datasets import load_wine

OUT = Path(__file__).resolve().parents[1] / "dist/data"


def save(key, title, kind, columns, data, source):
    (OUT / f"{key}.json").write_text(
        json.dumps(
            dict(
                key=key,
                name=title,
                task=kind,
                columns=columns,
                rows=data,
                source=source,
            ),
            separators=(",", ":"),
            allow_nan=False,
        )
    )


def churn():
    r = np.random.default_rng(8031)
    rows = []
    for _ in range(1200):
        months = int(r.integers(1, 73))
        contract = r.choice(["Monthly", "Annual", "Two years"], p=[0.55, 0.3, 0.15])
        bundle = r.choice(["Basic", "Plus", "Premium"])
        fee = round(
            float(r.normal({"Basic": 38, "Plus": 62, "Premium": 93}[bundle], 8)), 2
        )
        pay = r.choice(["Card", "Bank", "Invoice"])
        support = int(r.poisson(1.6))
        late = int(r.poisson(0.65))
        usage = round(float(r.gamma(2, 31)), 1)
        outages = int(r.poisson(1.3))
        promo = r.choice(["Yes", "No"])
        sat = int(r.integers(1, 6))
        devices = int(r.integers(1, 7))
        risk = (
            -3.35
            + 2.6 * (contract == "Monthly" and months <= 24)
            + 1.55 * (contract == "Monthly")
            + 2.9 * (support >= 3 and sat <= 3)
            + 1.85 * (sat <= 2)
            + 1.65 * (late >= 2)
            + 1.3 * (outages >= 3)
            + 0.95 * (fee > 75)
            - 1.1 * (promo == "Yes")
            - 0.65 * (usage > 60)
        )
        target = "Yes" if r.random() < 1 / (1 + np.exp(-risk)) else "No"
        rows.append(
            [
                str(v)
                for v in [
                    months,
                    contract,
                    bundle,
                    fee,
                    pay,
                    support,
                    late,
                    usage,
                    outages,
                    promo,
                    sat,
                    devices,
                    target,
                ]
            ]
        )
    save(
        "churn",
        "Customer churn",
        "classification",
        [
            "tenure_months",
            "contract",
            "plan",
            "monthly_fee",
            "payment",
            "support_calls",
            "late_payments",
            "usage_gb",
            "outages",
            "promotion",
            "satisfaction",
            "devices",
            "churn",
        ],
        rows,
        "Synthetic telecom accounts generated with seed 8031. Churn is sampled from a nonlinear probability model.",
    )


def housing():
    r = np.random.default_rng(572)
    rows = []
    for _ in range(800):
        size = int(r.integers(400, 3000))
        district = r.choice(["Central", "East", "West", "Suburb"])
        age = int(r.integers(0, 81))
        beds = max(1, round(size / 600 + r.normal(0, 0.4)))
        dist = round(float(r.exponential(4)), 1)
        parking = r.choice(["Yes", "No"])
        price = round(
            55000
            + size * 165
            + 18000 * beds
            - 800 * age
            - 3200 * dist
            + 19000 * (parking == "Yes")
            + {"Central": 140000, "East": 45000, "West": 65000, "Suburb": 0}[district]
            + r.normal(0, 41000)
        )
        rows.append(list(map(str, [size, district, age, beds, dist, parking, price])))
    save(
        "housing",
        "House prices",
        "regression",
        [
            "area_sqft",
            "district",
            "age_years",
            "bedrooms",
            "transit_km",
            "parking",
            "price",
        ],
        rows,
        "Synthetic homes with noisy simulated sale prices, generated with seed 572.",
    )


def wine():
    w = load_wine()
    save(
        "wine",
        "Wine cultivars",
        "classification",
        w.feature_names + ["cultivar"],
        [
            list(map(str, row)) + [f"Class {label + 1}"]
            for row, label in zip(w.data, w.target)
        ],
        "Wine, UCI Machine Learning Repository, DOI 10.24432/C5PC7J (CC BY 4.0). Scikit-learn copy with renamed class labels.",
    )


if __name__ == "__main__":
    churn()
    housing()
    wine()
