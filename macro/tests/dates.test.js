'use strict';

var test = require('node:test');
var assert = require('node:assert/strict');
var dates = require('../pipeline/lib/dates');

test('parseIsoDate accepts valid dates and rejects invalid ones', function () {
  assert.equal(dates.formatIsoDate(dates.parseIsoDate('2026-04-01')), '2026-04-01');
  assert.equal(dates.parseIsoDate('2026-02-29'), null);
  assert.notEqual(dates.parseIsoDate('2024-02-29'), null);
  assert.equal(dates.parseIsoDate('2026-13-01'), null);
  assert.equal(dates.parseIsoDate('26-01-01'), null);
  assert.equal(dates.parseIsoDate(null), null);
});

test('isFirstOfPeriod', function () {
  assert.equal(dates.isFirstOfPeriod('2026-04-01', 'Q'), true);
  assert.equal(dates.isFirstOfPeriod('2026-04-01', 'M'), true);
  assert.equal(dates.isFirstOfPeriod('2026-04-01', 'A'), false);
  assert.equal(dates.isFirstOfPeriod('2026-01-01', 'A'), true);
  assert.equal(dates.isFirstOfPeriod('2026-05-01', 'Q'), false);
  assert.equal(dates.isFirstOfPeriod('2026-04-02', 'M'), false);
});

test('endOfPeriod', function () {
  assert.equal(dates.formatIsoDate(dates.endOfPeriod('2026-10-01', 'M')), '2026-10-31');
  assert.equal(dates.formatIsoDate(dates.endOfPeriod('2026-04-01', 'Q')), '2026-06-30');
  assert.equal(dates.formatIsoDate(dates.endOfPeriod('2026-10-01', 'Q')), '2026-12-31');
  assert.equal(dates.formatIsoDate(dates.endOfPeriod('2026-01-01', 'A')), '2026-12-31');
  assert.equal(dates.formatIsoDate(dates.endOfPeriod('2024-02-01', 'M')), '2024-02-29');
});

test('nextPeriod crosses year boundaries', function () {
  assert.equal(dates.nextPeriod('2026-10-01', 'Q'), '2027-01-01');
  assert.equal(dates.nextPeriod('2026-12-01', 'M'), '2027-01-01');
  assert.equal(dates.nextPeriod('2026-01-01', 'A'), '2027-01-01');
});

test('periodsBetween counts consecutive periods', function () {
  assert.deepEqual(dates.periodsBetween('2026-08-01', '2026-10-01', 'M'),
    ['2026-08-01', '2026-09-01', '2026-10-01']);
  assert.equal(dates.periodsBetween('2025-10-01', '2026-04-01', 'Q').length, 3);
});

test('diffDays matches the specification freshness examples', function () {
  var november29 = new Date(Date.UTC(2026, 10, 29));
  assert.equal(dates.diffDays(dates.endOfPeriod('2026-10-01', 'M'), november29), 29);
  assert.equal(dates.diffDays(dates.endOfPeriod('2026-04-01', 'Q'), november29), 152);
  assert.equal(dates.diffDays(new Date(Date.UTC(2026, 10, 5)), november29), 24);
  assert.equal(dates.diffDays(november29, dates.endOfPeriod('2026-10-01', 'M')), -29);
});
