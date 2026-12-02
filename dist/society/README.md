# Society · Human Society Laboratory

A dependency-free, interactive spatial agent-based model of a fictional city's migration, neighborhood sorting, labor market and wealth distribution. Built for exploring mathematical mechanisms, not for forecasting real communities or endorsing policies.

## Run
Open https://aquareo.github.io/society/ or serve the directory over HTTP using `python -m http.server 8000`. No paid API, backend, database or dependencies. Run `node test.js` for the model checks.

## Model
There are 32 × 24 housing cells, 12 fixed districts and up to 700 residents (default 580). Two arbitrary groups A and B have identical initialization and behavioral rules. Initial skill and wealth have bounded lognormal distributions, location is randomized, and 93% of residents are initially employed in expectation. Cell amenities are fixed, stylized spatial fields.

Every month:
1. Employment switches stochastically. Employed residents lose employment with probability 0.025 + shock (clipped), unemployed residents find work with probability 0.32(1 - 1.5 shock). The temporary shock adds 0.14 for 12 months.
2. Income depends on skill, current employment, amenities and bounded random multiplicative noise. Unemployed income is 0.28 units.
3. Tax rate tau applies to income. Transfers equal the entire tax pool, with fraction 1 - targeting split equally and fraction targeting weighted by 1/(1+wealth). Actual housing and consumption payments cannot exceed available funds. Unpaid rent is measured but does not accumulate as debt.
4. In random order, residents may search 12 sampled vacancies. Utility is preference times local same-group share + (1-preference) times amenity minus an affordability penalty. Moving requires a positive utility improvement, ability to afford the new dwelling, and cash to pay moving costs. Moves update occupancy immediately.

The resident-sector ledger is W(t+1)-W(t)=income-tax+transfers-paid rent-consumption-moving costs. Housing, production and consumption counterparties are outside the model. Taxes and transfers balance by construction. No births, deaths, eviction or endogenous prices; population is fixed. No demographic labels are used.

## Statistics and experiments
- Wealth Gini: 2 sum(i*w_sorted_i)/(n sum(w)) - (n+1)/n, zero convention when all wealth is zero.
- Same-group neighbor share: ratio of same-group occupied neighbor edges to all occupied neighbor edges (Moore neighborhood). Isolated residents do not contribute edges.
- District dissimilarity: 0.5 sum |A_j/A - B_j/B| across 12 fixed districts; no causal interpretation.
- Low savings: wealth < 1 model unit. Not an official poverty definition.
- Wealth histogram, median and top-decile share, unemployment and unpaid-rent rates.
- Paired-seed experiments compare tax 0 vs 0.25, preference 0.2 vs 0.8, or rent multiplier 0.8 vs 1.4 with other settings held fixed. A dedicated Web Worker runs repetitions and exports all trial records. Means ± sample standard deviations and normal-approximation intervals for paired mean differences are reported. Shared seeds do not guarantee strict common-random-number coupling because branches consume random draws differently. These intervals quantify simulation uncertainty, not real-world uncertainty.

## Verification
Executed two identical 120-month simulations; histories matched exactly. Checked resident-sector ledger residual < 1e-7 each month, nonnegative finite wealth, distinct occupied cells, occupancy consistency, Gini reference case and tax/transfer balance. Four preset trials were executed at seed 2026. A worker-message smoke test returned three paired results and completion. JavaScript syntax and UI DOM IDs checked; real browser rendering and interactions are not yet verified.

At seed 2026 and 120 months: default Gini 0.4523, same-neighbor share 0.9485; high-rent/no-tax preset Gini 0.6466; recession preset Gini 0.7693 and unemployment 0.3569. These are illustrative model outputs, not real data. The high-rent preset changes both rent and tax, so use the controlled research experiments to isolate one input.

## Limitations and research extensions
Parameters are illustrative, not calibrated. Initial skills are fixed; the model omits household formation, endogenous employment and wages, wealth inheritance, strategic government behavior, housing supply and social networks. The local sorting rule is inspired by Schelling-type models; no theorem about equilibria or mean-field convergence is claimed. Study sensitivity to update order, lattice size, vacancy rate, mobility, and model structure before interpreting results.
