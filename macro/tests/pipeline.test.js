'use strict';

var test = require('node:test');
var assert = require('node:assert/strict');
var fs = require('node:fs');
var os = require('node:os');
var path = require('node:path');
var pipeline = require('../pipeline/run.cjs');

var SOURCES = path.join(__dirname, 'fixtures', 'sources');

function tempDir() {
  return fs.mkdtempSync(path.join(os.tmpdir(), 'macro-pipe-'));
}

test('pipeline builds all three files from stored sources', async function () {
  var outDir = tempDir();
  var result = await pipeline.run({
    series: ['gdp', 'unemployment', 'inflation'],
    outDir: outDir,
    manualDir: path.join(outDir, 'manual'),
    sourceDir: SOURCES,
    now: new Date(Date.UTC(2026, 10, 29))
  });
  assert.equal(result.ok, true, JSON.stringify(result.results));

  var gdp = JSON.parse(fs.readFileSync(path.join(outDir, 'gdp.json')));
  assert.equal(gdp.id, 'gdp_indec');
  assert.equal(gdp.datasets[0].kind, 'observed');
  var gdpObserved = gdp.datasets[0].points;
  assert.equal(gdpObserved[0].t, '2017-01-01');
  assert.equal(gdpObserved[gdpObserved.length - 1].t, '2026-04-01');
  assert.equal(gdpObserved[gdpObserved.length - 1].value, -0.59);
  var projection = gdp.datasets.filter(function (d) { return d.kind === 'projection'; })[0];
  assert.equal(projection.edition, '2026-10');
  assert.equal(projection.published, '2026-11-05');
  assert.equal(projection.points[0].value, -2.3);

  var unemployment = JSON.parse(fs.readFileSync(path.join(outDir, 'unemployment.json')));
  var unemploymentObserved = unemployment.datasets[0].points;
  assert.equal(unemploymentObserved[unemploymentObserved.length - 1].value, 7.9);

  var inflation = JSON.parse(fs.readFileSync(path.join(outDir, 'inflation.json')));
  var inflationObserved = inflation.datasets[0].points;
  assert.equal(inflationObserved.length, 118);
  assert.equal(inflationObserved[0].t, '2017-01-01');
  assert.equal(inflationObserved[inflationObserved.length - 1].value, 2.2);
});

test('second run is idempotent', async function () {
  var outDir = tempDir();
  var options = {
    series: ['inflation'],
    outDir: outDir,
    manualDir: path.join(outDir, 'manual'),
    sourceDir: SOURCES,
    now: new Date(Date.UTC(2026, 10, 29))
  };
  var first = await pipeline.run(options);
  assert.equal(first.results[0].changed, true);
  var second = await pipeline.run(options);
  assert.equal(second.results[0].changed, false);
});

test('dry run writes nothing', async function () {
  var outDir = tempDir();
  var result = await pipeline.run({
    series: ['gdp'],
    outDir: outDir,
    manualDir: path.join(outDir, 'manual'),
    sourceDir: SOURCES,
    now: new Date(Date.UTC(2026, 10, 29)),
    dryRun: true
  });
  assert.equal(result.ok, true, JSON.stringify(result.results));
  assert.equal(fs.existsSync(path.join(outDir, 'gdp.json')), false);
});
