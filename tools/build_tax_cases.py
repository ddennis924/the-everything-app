"""Regenerates test/taxCases.json: made-up households with taxes calculated by PolicyEngine US.

    .venv/bin/python scripts/build_tax_cases.py
"""
import json, os, random, warnings
warnings.filterwarnings("ignore")
from policyengine_us import Simulation
from build_state_tax import STATES

random.seed(11)
cases = []
for i in range(102):
    status = random.choice(["single", "joint", "hoh"])
    pay = lambda: random.choice([random.randrange(18_000, 70_000), random.randrange(60_000, 160_000), random.randrange(150_000, 420_000)])
    people = 2 if status == "joint" else 1
    case = {"state": STATES[i % 51], "year": 2026 + i // 51, "status": status, "kids": 0 if status == "single" else random.randrange(status == "hoh", 5), "interest": random.choice([0, 0, 1500]), "people": []}
    for n in range(people):
        wages = 0 if n and random.random() < 0.3 else pay()
        case["people"].append({
            "wages": wages,
            "profit": random.choice([0, 0, 0, random.randrange(3_000, 90_000)]),
            "k401": round(min(wages, 200_000) * random.choice([0, 0.05, 0.1])),
            "health": random.choice([0, 1200, 3600]) if wages else 0,
            "hsa": random.choice([0, 0, 2400]) if wages else 0,
        })
    cases.append(case)

for year in (2026, 2027):
    y, group = str(year), [c for c in cases if c["year"] == year]
    s = {k: {} for k in ("people", "families", "tax_units", "spm_units", "marital_units", "households")}
    for i, c in enumerate(group):
        adults, children = [f"c{i}a{n}" for n in range(len(c["people"]))], [f"c{i}k{n}" for n in range(c["kids"])]
        for n, (name, p) in enumerate(zip(adults, c["people"])):
            s["people"][name] = {
                "age": {y: 40}, "employment_income": {y: p["wages"]}, "self_employment_income": {y: p["profit"]},
                "traditional_401k_contributions": {y: p["k401"]}, "pre_tax_health_insurance_premiums": {y: p["health"]},
                "health_savings_account_payroll_contributions": {y: p["hsa"]}, "taxable_interest_income": {y: 0 if n else c["interest"]},
                "ak_permanent_fund_dividend": {y: 0},
            }
        s["people"].update({k: {"age": {y: 10}} for k in children})
        for g in ("families", "tax_units", "spm_units"):
            s[g][f"c{i}"] = {"members": adults + children}
        s["marital_units"].update({f"c{i}": {"members": adults}, **{k: {"members": [k]} for k in children}})
        s["households"][f"c{i}"] = {"members": adults + children, "state_code": {y: c["state"]}}
    sim = Simulation(situation=s)
    unit = lambda v: sim.calculate(v, year, map_to="tax_unit").tolist()
    columns = {
        "federal": unit("income_tax_before_refundable_credits"), "socialSecurity": unit("employee_social_security_tax"),
        "medicare": [a + b for a, b in zip(unit("employee_medicare_tax"), unit("additional_medicare_tax"))],
        "selfEmployment": unit("self_employment_tax"), "statePayroll": unit("employee_state_payroll_tax"),
        "state": unit("state_income_tax_before_refundable_credits"),
        "itemizes": unit("tax_unit_itemizes"),
    }
    for i, c in enumerate(group):
        c["expected"] = {k: bool(v[i]) if k == "itemizes" else round(float(v[i]), 2) for k, v in columns.items()}

with open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "src", "apps", "bucketwise", "test", "taxCases.json"), "w") as f:
    f.write("[\n" + ",\n".join(json.dumps(c) for c in cases) + "\n]\n")
print(len(cases), "cases")
