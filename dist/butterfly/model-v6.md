# Butterfly v6 — Hybrid stochastic model (Turing scenario)

## Scope
A hypothetical, uncalibrated counterfactual experiment, not a historical forecast. All state indices and transition intensities are modeling assumptions. The public-access/secret-access and replication/loss transitions are irreversible in this version. Historical numerical reference values are omitted for Turing. Other scenarios retain their threshold-based engines; fixed-date story injection is disabled globally.

## Continuous dynamics
The existing bounded Euler–Maruyama jump-diffusion is augmented by a sixth state H (hardware reproduction readiness, 0–100) and discrete event flags Z. The update is X[k+1] = clip(X[k] + (b(X[k],u[k]) + f(Z[k],X[k],t[k])) dt + sigma sqrt(dt) L epsilon[k] + jumps + impulses). Event transitions are evaluated after the continuous update and affect subsequent steps. This is a discrete approximation of a hybrid stochastic system, not an exact continuous-time simulation.

The new readiness row of the coupling matrix is (0.035, 0, 0, 0.012, 0.016, -0.045), initial readiness 12, equilibrium 43, base drift 0.18, diffusion 2. The added readiness noise is independent of the other Brownian components.

## Discrete transitions
At each time step, a constant-per-step intensity lambda gives transition probability 1-exp(-lambda*dt). Competing risks use the total intensity and relative rates.

- Policy: after 0.5 years, public rate = 0.10 + 0.003 max(openness-25,0); classified rate = 0.08 + 0.004 max(tension-35,0). At most one policy is selected.
- Replication: requires a policy decision and readiness >=32; rate = 0.015 + 0.008(readiness-32).
- Loss: before replication, rate = 0.035 + 0.055(1-min(1,readiness/100)) + 0.002 max(t-7,0).
- Household adoption: requires public policy, replication, readiness >=62 and AI index >=22; rate = 0.20 + 0.008(readiness-62).
- Medical/material application: requires replication and scientific productivity >=58; rate = 0.25.

Rates are per simulated year. These are stylized hypotheses, not empirically estimated probabilities.

## Feedback
While the prototype remains available, readiness drift receives +2.3 plus policy and replication effects. Public access increases openness drift by 0.85 and scientific productivity by 0.25; classification reduces openness by 1.55 and AI growth by 0.24. Replication adds 0.25 to compute drift and 0.55 to readiness. Household adoption adds 0.13 to compute and 0.6 to AI drift. Medical/material application adds 0.65 to science drift. Loss cancels the ongoing compute intervention drift and adds a downward adjustment toward a stylized compute trajectory.

## Monte Carlo
Use actual discrete event hit times and empirical frequencies, not Brownian bridge estimates for these transitions. Brownian bridge remains a separate benchmark for the appropriate 1D diffusion. A separate seeded random stream draws six uniforms per path and step regardless of eligibility, allowing paired simulations. The representative outcomes are grouped by actual terminal discrete state (open replication, classified replication, lost, incomplete), then a real sample near the median terminal AI index in each nonempty group is selected.

## Verification performed
500 paths, seed 2026, dt=0.25, 50 years: 76 open replication, 68 classified replication, 356 loss, 0 incomplete. The results are conditional on assumptions and seed. Tests checked identical-seed reproducibility, mutually exclusive replication/loss, prerequisites and temporal order for household and medical applications, no prototype-specific events in baseline, exact correspondence between displayed event times and simulated hit times, and total group counts. Apollo smoke test: 200 paths.

## Limitations
No calibrated historical dataset; no explicit model for Turing's personal fate, semiconductor supply chain, or institutional decisions beyond stylized indices. Other built-in scenarios have not been converted to hybrid feedback. Mid-course interventions re-simulate the full scenario rather than condition on a selected individual path. The legacy research equations describe the continuous part; the discrete feedback extension is defined here. The original browser archive schema does not version old model configurations, so rerunning pre-v6 archives may yield different results. Browser interaction and performance have not been verified here.
