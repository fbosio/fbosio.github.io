'use strict';

var test = require('node:test');
var assert = require('node:assert/strict');
var derive = require('../pipeline/lib/derive');

test('quarterOnQuarterChange computes percentage change', function () {
  var points = [
    { t: '2026-01-01', value: 752422.5367911529 },
    { t: '2026-04-01', value: 747969.9032567242 }
  ];
  var result = derive.quarterOnQuarterChange(points);
  assert.equal(result.length, 1);
  assert.equal(result[0].t, '2026-04-01');
  assert.equal(result[0].value, -0.59);
});

test('quarterOnQuarterChange rejects non-positive levels', function () {
  assert.throws(function () {
    derive.quarterOnQuarterChange([
      { t: '2026-01-01', value: 0 },
      { t: '2026-04-01', value: 10 }
    ]);
  });
});

test('fractionToPercent converts and rounds', function () {
  assert.deepEqual(derive.fractionToPercent([
    { t: '2026-01-01', value: 0.078 },
    { t: '2026-04-01', value: 0.079 },
    { t: '2025-04-01', value: 0.0757623890941418 }
  ]), [
    { t: '2026-01-01', value: 7.8 },
    { t: '2026-04-01', value: 7.9 },
    { t: '2025-04-01', value: 7.6 }
  ]);
});

test('round avoids floating noise', function () {
  assert.equal(derive.round(7.9000000000000004, 1), 7.9);
  assert.equal(derive.round(-0.5918, 2), -0.59);
});
