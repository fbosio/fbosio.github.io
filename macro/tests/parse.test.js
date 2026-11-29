'use strict';

var test = require('node:test');
var assert = require('node:assert/strict');
var datos = require('../pipeline/lib/parse/datos');
var cpi = require('../pipeline/lib/parse/indec-cpi');
var derive = require('../pipeline/lib/derive');
var dates = require('../pipeline/lib/dates');
var helpers = require('./helpers');

test('Datos Argentina GDP parses and derives -0.59% for 2026-Q2', function () {
  var parsed = datos.parseDatosSeries(helpers.loadSourceText('datos-gdp.json'));
  assert.equal(parsed.points.length, 90);
  assert.equal(parsed.points[0].t, '2004-01-01');
  assert.equal(parsed.points[parsed.points.length - 1].t, '2026-04-01');
  var changes = derive.quarterOnQuarterChange(parsed.points);
  var last = changes[changes.length - 1];
  assert.equal(last.t, '2026-04-01');
  assert.equal(last.value, -0.59);
});

test('Datos Argentina unemployment parses fractions', function () {
  var parsed = datos.parseDatosSeries(helpers.loadSourceText('datos-unemployment.json'));
  assert.equal(parsed.points.length, 92); // two pre-2017 quarters are null and dropped
  var percents = derive.fractionToPercent(parsed.points);
  assert.deepEqual(percents.slice(-3), [
    { t: '2025-10-01', value: 7.5 },
    { t: '2026-01-01', value: 7.8 },
    { t: '2026-04-01', value: 7.9 }
  ]);
});

test('Datos Argentina rejects malformed responses', function () {
  assert.throws(function () { datos.parseDatosSeries('{}'); });
  assert.throws(function () { datos.parseDatosSeries('{"data": [["bad", 1]]}'); });
  assert.throws(function () { datos.parseDatosSeries('{"data": [["2026-01-01", "x"]]}'); });
});

test('INDEC CPI parses Codigo=0 Nacional monthly changes', function () {
  var points = cpi.parseIndecCpi(helpers.loadSourceBuffer('indec-cpi.csv'));
  assert.equal(points[0].t, '2017-01-01');
  assert.equal(points[points.length - 1].t, '2026-10-01');
  var byDate = {};
  points.forEach(function (point) { byDate[point.t] = point.value; });
  assert.equal(byDate['2026-08-01'], 1.7);
  assert.equal(byDate['2026-09-01'], 1.9);
  assert.equal(byDate['2026-10-01'], 2.2);
});

test('INDEC CPI points are consecutive months', function () {
  var points = cpi.parseIndecCpi(helpers.loadSourceBuffer('indec-cpi.csv'));
  for (var i = 1; i < points.length; i += 1) {
    assert.equal(dates.nextPeriod(points[i - 1].t, 'M'), points[i].t);
  }
});

test('CSV helpers', function () {
  assert.deepEqual(cpi.splitCsvLine('a;"b;c";d'), ['a', 'b;c', 'd']);
  assert.equal(cpi.parseDecimalComma('2,2'), 2.2);
  assert.equal(cpi.parseDecimalComma('NA'), null);
  assert.equal(cpi.parseDecimalComma(''), null);
  assert.equal(cpi.periodToDate('202610'), '2026-10-01');
  assert.equal(cpi.periodToDate('20261'), null);
});
