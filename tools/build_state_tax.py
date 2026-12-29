"""Regenerates src/apps/bucketwise/core/stateTax.json: state income tax and employee payroll tax tables.

Each table is a list of [income, tax] points, joined by straight lines. The figures come from
PolicyEngine US (https://policyengine.org), an open-source model of US tax law.

    python3 -m venv .venv && .venv/bin/pip install policyengine-us
    .venv/bin/python scripts/build_state_tax.py 2026 2027
"""
import json, os, sys, warnings
from concurrent.futures import ProcessPoolExecutor
from importlib.metadata import version
warnings.filterwarnings("ignore")

STATES = "AL AK AZ AR CA CO CT DE DC FL GA HI ID IL IN IA KS KY LA ME MD MA MI MN MS MO MT NE NV NH NJ NM NY NC ND OH OK OR PA RI SC SD TN TX UT VT VA WA WV WI WY".split()
COMBOS = [("single", 0)] + [("hoh", k) for k in (1, 2, 3, 4)] + [("joint", k) for k in (0, 1, 2, 3, 4)]
# Fine steps where credits phase out and brackets are narrow, coarse ones higher up.
GRID = [*range(0, 30_000, 250), *range(30_000, 120_000, 500), *range(120_000, 300_000, 2_000), *range(300_000, 1_500_001, 20_000)]
BATCH = 10  # states per simulation; more is faster but needs more memory
TOLERANCE = 5  # dollars a year


def situation(states, year, status, kids, split, nyc=False):
    """One household per state, all swept over the same incomes in a single simulation."""
    y = str(year)
    groups = {g: {} for g in ("families", "tax_units", "spm_units", "marital_units", "households")}
    people, axes = {}, []
    for state in states:
        earners = [f"{state}a"] + ([f"{state}b"] if status == "joint" else [])
        children = [f"{state}k{i}" for i in range(kids)]
        for n, p in enumerate(earners):
            if n == 0 or split:
                axes.append({"name": "employment_income", "min": 0, "max": 1,  # real incomes are set in run()
                             "count": len(GRID), "period": y, "index": len(people)})
            people[p] = {"age": {y: 40}}
        people.update({c: {"age": {y: 10}} for c in children})
        everyone = earners + children
        for g in ("families", "tax_units", "spm_units"):
            groups[g][state] = {"members": everyone}
        groups["marital_units"][state] = {"members": earners}
        groups["marital_units"].update({c: {"members": [c]} for c in children})
        groups["households"][state] = {"members": everyone, "state_code": {y: state}}
        if nyc:
            groups["households"][state]["in_nyc"] = {y: True}
    return {"people": people, **groups, "axes": [axes]}


def simplify(xs, ys):
    """Drop points that straight lines already reproduce to within TOLERANCE."""
    keep, stack = {0, len(xs) - 1}, [(0, len(xs) - 1)]
    while stack:
        a, b = stack.pop()
        if b - a < 2:
            continue
        slope = (ys[b] - ys[a]) / (xs[b] - xs[a])
        worst, at = max((abs(ys[i] - ys[a] - slope * (xs[i] - xs[a])), i) for i in range(a + 1, b))
        if worst > TOLERANCE:
            keep.add(at)
            stack += [(a, at), (at, b)]
    return [[int(xs[i]), round(float(ys[i]))] for i in sorted(keep)]


def run(job):
    """Returns {state: [tax at each income]} for one household type."""
    from policyengine_us import Simulation
    kind, year, status, kids, split, states = job
    variable = {"income": "state_income_tax_before_refundable_credits", "payroll": "employee_state_payroll_tax",
                "nyc": "nyc_income_tax_before_refundable_credits"}[kind]
    sim = Simulation(situation=situation(states, year, status, kids, split, kind == "nyc"))
    wages = sim.calculate("employment_income", year).reshape(len(GRID), -1) * 0
    size, share = wages.shape[1] // len(states), 0.5 if split else 1
    for i in range(len(states)):
        for earner in range(2 if split else 1):
            wages[:, i * size + earner] = [x * share for x in GRID]
    sim.set_input("employment_income", year, wages.reshape(-1))
    entity = sim.tax_benefit_system.variables[variable].entity.key
    out = sim.calculate(variable, year).reshape(len(GRID), -1)
    per_state = out.shape[1] // len(states)  # payroll tax is per person, the rest per tax unit
    assert per_state == (1 + (status == "joint") + kids if entity == "person" else 1), (variable, out.shape)
    print(*job, file=sys.stderr, flush=True)
    return job, {s: out[:, i * per_state].astype(float).tolist() for i, s in enumerate(states)}


if __name__ == "__main__":
    years = [int(y) for y in sys.argv[1:]] or [2026, 2027]
    batches = [tuple(STATES[i:i + BATCH]) for i in range(0, len(STATES), BATCH)]
    jobs = []
    for y in years:
        for b in batches:
            jobs += [("income", y, s, k, split, b) for s, k in COMBOS for split in ((False, True) if s == "joint" else (False,))]
            jobs += [("payroll", y, "single", 0, False, b)]
        jobs += [("nyc", y, s, k, False, ("NY",)) for s, k in COMBOS]
    done = {}
    # Each worker is replaced after a few jobs so memory is handed back.
    with ProcessPoolExecutor(max(1, min((os.cpu_count() or 2) - 1, 8)), max_tasks_per_child=6) as pool:
        for job, by_state in pool.map(run, jobs):
            done.setdefault(job[:5], {}).update(by_state)
    xs = GRID
    result = {"source": f"policyengine-us {version('policyengine-us')}", "years": {}}
    for y in years:
        table = result["years"][str(y)] = {}
        for state in STATES:
            income = {}
            for s, k in COMBOS:
                one = done["income", y, s, k, False][state]
                income[f"{s}{k}"] = simplify(xs, one)
                if s == "joint":  # some states tax two earners less than one
                    even = done["income", y, s, k, True][state]
                    if max(abs(p - q) for p, q in zip(one, even)) > TOLERANCE:
                        income[f"jointEven{k}"] = simplify(xs, even)
            table[state] = {"income": income, "payroll": simplify(xs, done["payroll", y, "single", 0, False][state])}
        table["NY"]["nyc"] = {f"{s}{k}": simplify(xs, done["nyc", y, s, k, False]["NY"]) for s, k in COMBOS}
    path = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "src", "apps", "bucketwise", "core", "stateTax.json")
    with open(path, "w") as f:
        json.dump(result, f, separators=(",", ":"))
    print(path, os.path.getsize(path), "bytes")
