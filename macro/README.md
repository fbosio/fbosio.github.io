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
tests/            Node tests and stored source fixtures
```

## Data files

One JSON file per series in `data/`: `gdp.json`, `unemployment.json` and
`inflation.json`. A file lists datasets of kind `observed` or
`projection`; each point has a `t` (first day of the period) and a
`value`; projection points may also carry `p10`, `p25`, `p75`, `p90` and
`n`. See specification section 5 for the full format.

## Local validation

From this folder:

```sh
npm ci
npm test
```

Runs the Node test suite: date helpers, schema and consistency checks,
parsers (including a stored REM XLSX), the end-to-end pipeline against
stored sources, and the browser data/state/export logic.

## Refreshing the data

```sh
node pipeline/run.cjs --dry-run   # fetch and validate, write nothing
node pipeline/run.cjs             # fetch, validate and write data/
```

Useful modes and options:

```sh
node pipeline/run.cjs --series inflation
node pipeline/run.cjs --source-dir tests/fixtures/sources   # no network
node pipeline/run.cjs --now 2026-11-29T12:00:00Z            # fixed clock
node pipeline/run.cjs --skip-freshness                     # report, do not fail
node pipeline/run.cjs --check-freshness                    # re-check data/, no network
node pipeline/run.cjs --validate-manual                    # validate manual/
```

Exit codes: `0` success, `1` a validation or freshness check failed,
`2` an unexpected error. A failed series keeps its previous data file.

## GitHub Actions

### `macro-pipeline.yml`

- Runs daily (`cron: 17 6 * * *`, UTC) and on demand.
- `prepare`: installs dependencies, runs the tests and computes the matrix.
- `series`: one job per series (`fail-fast: false`); downloads with
  retries, parses, validates and writes `data/<series>.json` as an
  artifact. Only files that pass are offered to the publish job.
- `publish` (`if: always()`): downloads the artifacts that passed and
  commits/pushes only `macro/data/`. A failed series keeps its previous
  file. It writes nothing else.
- `check`: fails the workflow if any series job failed or any published
  file is stale.

Dispatch inputs: `series` (`all`, `gdp`, `unemployment`, `inflation`),
`dry_run`, and `source_dir` (reprocess stored files).

Scheduled workflows run from the default branch and GitHub disables them
after 60 days without repository activity. Defences: the pipeline commits
monthly data, the page shows a stale banner computed in the browser, and
the owner can re-enable with `gh workflow enable macro-pipeline.yml`.

### Required secret: `PAGES_PUSH_TOKEN`

GitHub Pages publishes this site from branch `main` (root). Commits pushed
by a workflow with the default `GITHUB_TOKEN` do not trigger a Pages
build, so the publish job must push with a token stored as a secret:

1. Create a fine-grained PAT with **Contents: Read and write** on this
   repository (or a classic PAT with `repo` scope).
2. Store it as a repository secret:

   ```sh
   gh secret set PAGES_PUSH_TOKEN
   ```

If the secret is absent the job prints a warning and falls back to
`GITHUB_TOKEN`: data is committed, but Pages may not rebuild.

### `macro-validate-manual.yml`

Runs on pull requests touching `macro/manual/**`. It validates the manual
files and runs the test suite, failing the pull request when a file is
invalid.

## Manual data entry

Use this when a source is down or a parser is broken. Manual data never
changes what the site shows directly: the site reads only `data/`, which
the pipeline rewrites after validation.

1. `git switch -c manual/<series-id>-<period>`
2. Create `manual/<series-id>.json`, where `<series-id>` is the data file
   `id` (`gdp_indec`, `unemployment_eph`, `inflation_indec`), with the same
   structure as a data file and one dataset with `source: "manual"`:

   ```json
   {
     "schema": 2,
     "id": "gdp_indec",
     "label": "PBI real (variación trimestral)",
     "unit": "%",
     "freq": "Q",
     "updated": "2026-11-29T00:00:00Z",
     "datasets": [
       {
         "kind": "observed",
         "source": "manual",
         "ref": "manual",
         "note": "INDEC site down; value from the press release",
         "entered_by": "fede",
         "entered_on": "2026-11-29",
         "points": [{ "t": "2026-07-01", "value": 0.4 }]
       }
     ]
   }
   ```

3. `cd macro && node pipeline/run.cjs --validate-manual` (must report success).
4. Commit only that file, push the branch and open a pull request.
5. The validation workflow checks the file; the owner reviews and merges.
6. Run the pipeline in dry-run, then normally
   (`gh workflow run macro-pipeline.yml`), and check the result.
7. When the source recovers, delete the manual file with the same
   procedure; the pipeline then stops using it.

Direct push (owner only): steps 1-3, then commit and push only the file
under `manual/`.

Manual points are drawn with a distinct marker and listed in the panel
table. To undo a wrong entry: `git revert <commit>`, push, then run the
pipeline again. Files under `manual/` are public; never put private
information there.

## Failure runbook

| Event | Behaviour |
|-------|-----------|
| Download fails after all retries | The series job fails; the previous file stays published; the workflow ends red. |
| Parsing or schema validation fails | Same as above; the downloaded data is not committed. |
| Consistency check fails | Treated as a validation failure. |
| Freshness limit exceeded | The workflow ends red even if every download succeeded. |
| Scheduled runs stop | The page's stale banner appears; the owner runs `gh workflow list --all` and `gh workflow enable`. |
| Wrong manual value | `git revert` the commit, push, run the pipeline again. |

## Publishing

Pages publishes from branch `main` at the repository root. This folder is
served at `/macro/`. The publish job only writes `macro/data/`; the
interface and the pipeline are changed through pull requests.

## Status

Phases 1-4 (validation, pipeline, interface, workflows) are implemented.
The uPlot rendering checks listed in specification section 12 are still
manual browser checks: hatch pattern, dashed connector, linked zoom,
es-AR labels, touch zoom, tooltip accessibility and projector mode.
