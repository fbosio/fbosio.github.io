'use strict';

var test = require('node:test');
var assert = require('node:assert/strict');
var rem = require('../pipeline/lib/parse/rem');
var xlsx = require('../pipeline/lib/xlsx');
var dates = require('../pipeline/lib/dates');
var helpers = require('./helpers');

var parsed = rem.parseRemWorkbook(helpers.loadSourceBuffer('rem-2026-10.xlsx'));

test('REM title and sheet names', function () {
  assert.match(parsed.title, /Octubre 2026/i);
  assert.ok(parsed.sheetNames.indexOf('Cuadros de resultados') !== -1);
});

test('REM inflation keeps the general IPC section only', function () {
  var points = parsed.inflation;
  assert.equal(points.length, 7);
  assert.equal(points[0].t, '2026-10-01');
  assert.equal(points[0].value, 1.8);
  assert.equal(points[0].n, 45);
  assert.ok(Math.abs(points[0].p10 - 1.678) < 1e-9);
  assert.ok(Math.abs(points[0].p25 - 1.7) < 1e-9);
  assert.ok(Math.abs(points[0].p75 - 1.869236654856008) < 1e-9);
  assert.ok(Math.abs(points[0].p90 - 1.956) < 1e-9);
  assert.equal(points[points.length - 1].t, '2027-04-01');
});

test('REM unemployment quarterly points', function () {
  var points = parsed.unemployment;
  assert.equal(points.length, 3);
  assert.equal(points[0].t, '2026-07-01');
  assert.equal(points[0].value, 7.6);
  assert.equal(points[0].n, 35);
});

test('REM GDP quarterly points', function () {
  var points = parsed.gdp;
  assert.equal(points.length, 3);
  assert.equal(points[0].t, '2026-07-01');
  assert.equal(points[0].value, -2.3);
  assert.equal(points[0].n, 38);
});

test('REM periodic points are consecutive', function () {
  var freq = { inflation: 'M', unemployment: 'Q', gdp: 'Q' };
  Object.keys(freq).forEach(function (key) {
    var points = parsed[key];
    for (var i = 1; i < points.length; i += 1) {
      assert.equal(dates.nextPeriod(points[i - 1].t, freq[key]), points[i].t,
        key + ' gap at ' + points[i].t);
    }
  });
});

test('REM percentile ordering holds', function () {
  ['inflation', 'unemployment', 'gdp'].forEach(function (key) {
    parsed[key].forEach(function (point) {
      assert.ok(point.p10 <= point.p25, key + ': p10 > p25');
      assert.ok(point.p25 <= point.value, key + ': p25 > value');
      assert.ok(point.value <= point.p75, key + ': value > p75');
      assert.ok(point.p75 <= point.p90, key + ': p75 > p90');
    });
  });
});

test('parsePeriodCell handles serials and quarterly labels', function () {
  assert.deepEqual(rem.parsePeriodCell(46326), { t: '2026-10-01', kind: 'month' });
  assert.deepEqual(rem.parsePeriodCell('Trim. III-26'), { t: '2026-07-01', kind: 'quarter' });
  assert.equal(rem.parsePeriodCell('2026'), null);
  assert.equal(rem.parsePeriodCell('próx. 12 meses'), null);
});

test('xlsx reader exposes rows and unescapes XML', function () {
  var sheet = xlsx.readXlsxSheet(helpers.loadSourceBuffer('rem-2026-10.xlsx'), 'Cuadros de resultados');
  assert.ok(sheet.rows.length > 100);
  assert.equal(xlsx.xmlUnescape('a &amp; b &lt;c&gt; &#65;'), 'a & b <c> A');
});
