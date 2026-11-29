'use strict';

var test = require('node:test');
var assert = require('node:assert/strict');
var fs = require('node:fs');
var os = require('node:os');
var path = require('node:path');
var pipeline = require('../pipeline/run.cjs');

function manualFile(overrides) {
  var file = {
    schema: 2,
    id: 'gdp_indec',
    label: 'PBI real (variación trimestral)',
    unit: '%',
    freq: 'Q',
    updated: '2026-11-29T00:00:00Z',
    datasets: [{
      kind: 'observed',
      source: 'manual',
      ref: 'manual',
      note: 'INDEC down; value from the press release',
      entered_by: 'fede',
      entered_on: '2026-11-29',
      points: [{ t: '2026-07-01', value: 0.4 }]
    }]
  };
  Object.keys(overrides || {}).forEach(function (key) { file[key] = overrides[key]; });
  return file;
}

function tempDir() {
  return fs.mkdtempSync(path.join(os.tmpdir(), 'macro-manual-'));
}

test('validateManual accepts a valid manual file', function () {
  var dir = tempDir();
  fs.writeFileSync(path.join(dir, 'gdp_indec.json'), JSON.stringify(manualFile()));
  var result = pipeline.validateManual(dir);
  assert.equal(result.ok, true, JSON.stringify(result.results));
});

test('validateManual rejects a misnamed file', function () {
  var dir = tempDir();
  fs.writeFileSync(path.join(dir, 'gdp.json'), JSON.stringify(manualFile()));
  var result = pipeline.validateManual(dir);
  assert.equal(result.ok, false);
  assert.match(result.results[0].errors.join('; '), /must be named gdp_indec\.json/);
});

test('validateManual rejects an unknown id', function () {
  var dir = tempDir();
  fs.writeFileSync(path.join(dir, 'gdp_indec.json'), JSON.stringify(manualFile({ id: 'nope' })));
  var result = pipeline.validateManual(dir);
  assert.equal(result.ok, false);
  assert.match(result.results[0].errors.join('; '), /unknown series id/);
});

test('validateManual requires a dataset with source manual', function () {
  var dir = tempDir();
  var file = manualFile();
  file.datasets[0] = {
    kind: 'observed', source: 'INDEC', ref: 'r', points: [{ t: '2026-07-01', value: 0.4 }]
  };
  fs.writeFileSync(path.join(dir, 'gdp_indec.json'), JSON.stringify(file));
  var result = pipeline.validateManual(dir);
  assert.equal(result.ok, false);
  assert.match(result.results[0].errors.join('; '), /source "manual"/);
});

test('a manual file merges into the published data file', async function () {
  var outDir = tempDir();
  var manualDir = tempDir();
  fs.writeFileSync(path.join(manualDir, 'gdp_indec.json'), JSON.stringify(manualFile({
    datasets: [{
      kind: 'observed', source: 'manual', ref: 'manual', note: 'x',
      entered_by: 'fede', entered_on: '2026-11-29',
      points: [{ t: '2026-07-01', value: 0.4 }]
    }]
  })));
  var result = await pipeline.run({
    series: ['gdp'],
    outDir: outDir,
    manualDir: manualDir,
    sourceDir: path.join(__dirname, 'fixtures', 'sources'),
    now: new Date(Date.UTC(2026, 10, 29))
  });
  assert.equal(result.ok, true, JSON.stringify(result.results));
  var file = JSON.parse(fs.readFileSync(path.join(outDir, 'gdp.json'), 'utf8'));
  var manual = file.datasets.filter(function (dataset) { return dataset.source === 'manual'; });
  assert.equal(manual.length, 1);
  assert.equal(manual[0].points[0].value, 0.4);
});
