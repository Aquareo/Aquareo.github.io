# Evolution · Artificial Life Laboratory

A dependency-free browser simulation of a spatial, stochastic predator–prey ecosystem with inherited traits. This is a toy mathematical model, not a calibrated biological predictor.

## Run
Open the deployed GitHub Pages site or serve this directory over HTTP (e.g. `python -m http.server 8000`). The research Web Worker requires HTTP rather than a file URL. No API, credentials, server, or installation is required.

## Dynamics
A 960 × 600 periodic domain contains 40 × 25 resource cells. Vegetation in cell j recovers toward its local capacity K_j by the explicit update F_j ← clip(F_j + r(t)(K_j − F_j) Δt, 0, K_j), where r(t) = r(1 + a sin(t/35)). Herbivores consume local vegetation; predators chase nearby herbivores and gain energy upon capture, with a handling cooldown and an energy-dependent eligibility rule.

Agents move with direction-dependent deterministic steering plus random Gaussian angular perturbations. Their speed and sensing radius depend on two inherited traits. Energy expenditure increases quadratically with these traits. Reproduction occurs with per-step probability 1 − exp(−λ Δt) when energy and cooldown conditions are met, and splits energy between parent and child. Offspring traits are clipped lognormal mutations g' = clip(g exp(σ Z), 0.5, 2.5). Agents die from energy depletion, maximum age, or predation. Updates are sequential within a time step; the spatial grid is rebuilt each step. This introduces order and time-discretization effects, which should be investigated in future versions.

## Research
Run repeated independent seeded trials in the current initial configuration and a resource-recovery reduction of 40%. Each pair shares a seed, but events may consume random numbers differently, so this is not a strict common-random-numbers coupling. Report terminal extinction fractions and Wilson 95% binomial intervals per group; an initially absent species is excluded from extinction interpretation. Export individual trial records as CSV. The batch runs in a dedicated Web Worker. The initial settings are used, not live interventions or current animal positions.

This individual-based model is a finite interacting stochastic system. It does not prove a McKean–Vlasov limit or implement a continuous SDE solver. Potential extensions include synchronous updates, time-step convergence, spatial statistics, genealogical trees, density-dependent birth/death processes, and empirical parameter calibration.

## Verification
The final engine was executed for two identical 600-step seeded runs, with exact statistics reproducibility. Checked population accounting (initial + births − deaths), bounded vegetation, positions and trait bounds, map spawning, initially absent predator handling, and a Wilson interval reference case. Four 200-unit trial runs with seeds 2026–2029 were also executed during tuning; extinction remained possible and frequent under these parameters. Coexistence is not guaranteed. Browser UI and worker integration have not been tested in an actual browser by the authoring environment.

## Files
- engine.js: standalone simulation, seeded PRNG, statistics.
- app.js: canvas rendering, controls, charts, inspector, CSV.
- worker.js: batch experiment runner.
- index.html / style.css: responsive interface.
