# Macro dashboard

Single-page app with three connected time-series panels for Argentina:

1. Real GDP, quarter-on-quarter change, seasonally adjusted (%).
2. Unemployment rate (% of the PEA).
3. Monthly CPI inflation (%).

Each panel shows observed data from INDEC (through Datos Argentina) and
the projections published in the BCRA's REM. UI text is in Spanish (es-AR);
the specification is `../mvp_spec.md`.

## Layout

```
index.html        single page
css/              styles
js/               browser modules (no build step)
data/             JSON written only by the pipeline
manual/           hand-entered values, read only by the pipeline
pipeline/         Node scripts run by GitHub Actions
tests/            Node tests
```

## Data files

One JSON file per series in `data/`. A file lists datasets of kind
`observed` or `projection`; each point has a `t` (first day of the period)
and a `value`; projection points may also carry `p10`, `p25`, `p75`, `p90`
and `n`. See specification section 5 for the full format.

## Local validation

From this folder:

```sh
npm test
```

Runs the Node test suite for the date helpers, the schema validation and
the consistency checks (specification sections 5 and 8).

## Status

Phase 1 (validation foundation) is complete. The pipeline, the interface
and the workflows are being added in later phases.
