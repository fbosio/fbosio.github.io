'use strict';

var test = require('node:test');
var assert = require('node:assert/strict');
var period = require('../js/period');
var data = require('../js/data');
var exporter = require('../js/export');
var state = require('../js/state');
var format = require('../js/format');

test('period midpoints align months and quarters', function () {
  assert.equal(period.isoDate(period.midpointSeconds('2026-10-01', 'M') * 1000), '2026-10-16');
  assert.equal(period.isoDate(period.midpointSeconds('2026-07-01', 'Q') * 1000), '2026-08-15');
  assert.equal(period.periodLabel('2026-10-01', 'M'), 'oct 2026');
  assert.equal(period.periodLabel('2026-07-01', 'Q'), '2026-T3');
});

test('format uses es-AR decimals', function () {
  assert.equal(format.number(2.2, 1), '2,2');
  assert.equal(format.percent(7.9), '7,9%');
  assert.equal(format.number(null), '');
});

test('state round-trips through the hash', function () {
  var original = {
    window: { start: '2017-01-01', end: '2027-04-01' },
    linked: { gdp: true, unemployment: false },
    projector: true
  };
  var parsed = state.parse('#' + state.serialize(original));
  assert.deepEqual(parsed.window, original.window);
  assert.equal(parsed.linked.gdp, true);
  assert.equal(parsed.linked.unemployment, false);
  assert.equal(parsed.projector, true);
});

function sampleFile() {
  return {
    schema: 2,
    id: 'unemployment_eph',
    label: 'U',
    unit: '%',
    freq: 'Q',
    updated: '2026-11-29T00:00:00Z',
    datasets: [
      {
        kind: 'observed', source: 'INDEC (EPH)', ref: 'r',
        points: [{ t: '2026-01-01', value: 7.8 }, { t: '2026-04-01', value: 7.9 }]
      },
      {
        kind: 'projection', source: 'REM', edition: '2026-09', published: '2026-10-06',
        ref: 'r', points: [{ t: '2026-07-01', value: 7.7 }]
      },
      {
        kind: 'projection', source: 'REM', edition: '2026-10', published: '2026-11-05',
        ref: 'r', points: [
          { t: '2026-04-01', value: 7.9 },
          { t: '2026-07-01', value: 7.6, p10: 6.94, p25: 7.35, p75: 7.85, p90: 8.04, n: 35 }
        ]
      }
    ]
  };
}

test('buildPanelData draws only the newest edition after the last observed period', function () {
  var built = data.buildPanelData(sampleFile(), { key: 'unemployment' });
  assert.equal(built.x.length, 3);
  var observed = built.series.filter(function (s) { return s.key === 'observed'; })[0];
  assert.deepEqual(observed.values, [7.8, 7.9, null]);
  var median = built.series.filter(function (s) { return s.key === 'proj:REM:median'; })[0];
  assert.deepEqual(median.values, [null, 7.9, 7.6]);
  var p10 = built.series.filter(function (s) { return s.key === 'proj:REM:p10'; })[0];
  assert.deepEqual(p10.values, [null, null, 6.94]);
  assert.equal(built.records.filter(function (r) { return r.kind === 'projection'; }).length, 1);
  assert.equal(built.records.filter(function (r) { return r.kind === 'projection'; })[0].edition, '2026-10');
  assert.equal(built.bands.length, 2);
});

test('buildPanelData keeps manual points as a separate series', function () {
  var file = sampleFile();
  file.datasets.push({
    kind: 'observed', source: 'manual', ref: 'manual',
    note: 'INDEC down', entered_by: 'fede', entered_on: '2026-11-27',
    points: [{ t: '2026-07-01', value: 7.65 }]
  });
  var built = data.buildPanelData(file, { key: 'unemployment' });
  var manual = built.series.filter(function (s) { return s.key === 'manual'; })[0];
  assert.deepEqual(manual.values, [null, null, 7.65]);
  assert.equal(built.records.filter(function (r) { return r.source === 'manual'; })[0].note, 'INDEC down');
});

test('export filters by visible window and quotes CSV', function () {
  var built = data.buildPanelData(sampleFile(), { key: 'unemployment' });
  var all = exporter.visible(built.records, null, null);
  assert.equal(all.length, 3);
  var csv = exporter.toCsv(all);
  var lines = csv.trim().split('\n');
  assert.equal(lines[0], 'panel,kind,source,edition,period,value,p10,p25,p75,p90,n');
  assert.equal(lines.length, 4);
  var middle = exporter.visible(built.records,
    built.x[0], built.x[1]);
  assert.equal(middle.length, 2);
  assert.match(exporter.toJson(all), /"period": "2026-07-01"/);
});

test('export consolidates records from several panels into one CSV', function () {
  var gdp = data.buildPanelData(sampleFile(), { key: 'gdp' });
  var unemployment = data.buildPanelData(sampleFile(), { key: 'unemployment' });
  var records = exporter.visible(gdp.records, null, null)
    .concat(exporter.visible(unemployment.records, null, null));
  var lines = exporter.toCsv(records).trim().split('\n');
  assert.equal(lines.length, 7);
  assert.match(lines[1], /^gdp,/);
  assert.match(lines[4], /^unemployment,/);
  var parsed = JSON.parse(exporter.toJson(records));
  assert.equal(parsed.length, 6);
  assert.deepEqual(parsed.map(function (record) { return record.panel; }),
    ['gdp', 'gdp', 'gdp', 'unemployment', 'unemployment', 'unemployment']);
});
