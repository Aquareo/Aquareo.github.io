# Society — Living city (v3)

The main page is a new annual, spatial household lifecycle model, not the previous lattice sorting model. The original model and its research tools remain available at classic.html.

## Run
Serve this directory over HTTP or visit https://aquareo.github.io/society/. No server-side computation, database, external API, or third-party dependencies.

## City and people
48 blocks contain 128 residential homes and fixed workplaces, schools and parks. The default seed creates 94 occupied homes and 246 residents before annual updates. Each person has an age, family, skill, education, job, parent link (when modeled), children, and dated event log. Initial people are synthetic and no pre-simulation biographies are invented.

Annual updates: aging and age-dependent stochastic mortality; education accumulation for school-age children (nearest school assignment, crowding adjustment and public funding); education-to-skill transition at age 18; retirement at 65; vacancy-constrained independent household formation with an internal family gift; stochastic births; employment transitions with finite sector capacities and skill requirements; annual income, tax, housing, consumption, and household savings. The current implementation does not simulate matching or marriage. Relatives may follow one another through family links. Wealth is pooled within households; surviving members retain household savings, and assets of dissolved households transfer to the municipal account. This is not a legal inheritance or demographic model.

## Accounting and policy
Household-sector assets reconcile with gross income minus tax, rent, consumption, plus subsidies, minus estates transferred out. Family gifts are internal transfers. Municipal assets reconcile with taxes plus estates minus funded education, job support, and housing relief. Spending is bounded by the current municipal balance. Labor and housing-market counterparties are not modeled; rents and consumption leave the modeled household sector. The policy menu selects one priority at a time; temporary recession is independent and lasts three years. All parameters, wages and units are hypothetical. No real policy forecasts or demographic claims.

## Visualization
Canvas draws a schematic map of actual model building locations, occupancy, schools and workplaces. Clicking a building opens its inhabitants or employees; selecting a person follows them across moves, with a life history. The animated route is illustrative, not a daily traffic model. City diary entries derive from simulated events. The wealth layer uses a logarithmic color scale; parks are decorative.

## Research
A worker runs seeded pairs of the same town lifecycle model under standard governance and a selected policy; reports terminal means and differences, exports per-trial CSV. Shared seeds do not ensure strict common random number coupling after paths diverge. No claim of calibrated causal effects. Classic model remains independent.

## Tests
Executed 40 annual updates in two identically seeded simulations, including a policy change, and checked exact history reproducibility, resident membership, school and job assignments, nonnegative finite savings, and household/municipal accounting residuals < 1e-7. Four 30-year policy runs were exercised. DOM-stub interaction tests checked default resident, policy, stepping and following, school and housing selection, recession and its countdown, page navigation and reset. Worker message test ran three paired trials. JS syntax and static IDs checked. Real browser visual and performance testing has not been performed.

## Limitations
Fixed housing supply, stylized education and job matching, no endogenous companies or markets, no marriage/partnership matching, no complete kinship simulation for initial residents, no calibrated demographic or economic data. Annual time-step order affects outcomes. At most 4,500 historical residents can be created. No model of daily commuting or physical traffic.
