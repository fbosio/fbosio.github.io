'use strict';

var test = require('node:test');
var assert = require('node:assert/strict');
var build = require('../pipeline/lib/build');

var series = { fileId: 'x', label: 'X', unit: '%', freq: 'Q' };

test('cutHistory drops points before 2017', function () {
  var points = [
    { t: '2016-10-01', value: 1 },
    { t: '2017-01-01', value: 2 },
    { t: '2017-04-01', value: 3 }
  ];
  assert.deepEqual(build.cutHistory(points).map(function (p) { return p.t; }),
    ['2017-01-01', '2017-04-01']);
});

test('mergeProjections keeps older editions and replaces the same edition', function () {
  var previous = { datasets: [
    { kind: 'projection', source: 'REM', edition: '2026-09', points: [{ t: '2026-10-01', value: 2 }] },
    { kind: 'projection', source: 'REM', edition: '2026-10', points: [{ t: '2026-11-01', value: 1.9 }] }
  ] };
  var fresh = { kind: 'projection', source: 'REM', edition: '2026-10', points: [{ t: '2026-11-01', value: 1.8 }] };
  var merged = build.mergeProjections(previous, [fresh]);
  assert.equal(merged.length, 2);
  var byEdition = {};
  merged.forEach(function (dataset) { byEdition[dataset.edition] = dataset; });
  assert.equal(byEdition['2026-09'].points[0].value, 2);
  assert.equal(byEdition['2026-10'].points[0].value, 1.8);
});

test('buildDataFile assembles observed, manual and projections', function () {
  var file = build.buildDataFile({
    series: series,
    observed: {
      source: 'INDEC',
      ref: 'r',
      points: [{ t: '2016-10-01', value: 0 }, { t: '2017-01-01', value: 1 }]
    },
    manualDatasets: [{
      kind: 'observed', source: 'manual', ref: 'manual', points: [{ t: '2017-04-01', value: 2 }]
    }],
    projections: [{
      kind: 'projection', source: 'REM', edition: '2026-10', published: '2026-11-05',
      ref: 'x', points: [{ t: '2017-07-01', value: 3 }]
    }],
    previous: null,
    updated: '2026-11-29T00:00:00Z'
  });
  assert.equal(file.schema, 2);
  assert.equal(file.id, 'x');
  assert.equal(file.updated, '2026-11-29T00:00:00Z');
  assert.deepEqual(file.datasets.map(function (d) { return d.kind + ':' + d.source; }),
    ['observed:INDEC', 'observed:manual', 'projection:REM']);
  assert.deepEqual(file.datasets[0].points.map(function (p) { return p.t; }), ['2017-01-01']);
});
