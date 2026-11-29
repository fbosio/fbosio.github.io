'use strict';

var test = require('node:test');
var assert = require('node:assert/strict');
var validate = require('../pipeline/lib/validate');
var helpers = require('./helpers');

['gdp.json', 'unemployment.json', 'inflation.json'].forEach(function (name) {
  test('valid fixture ' + name + ' passes consistency', function () {
    var result = validate.validateFile(helpers.loadFixture(name));
    assert.equal(result.ok, true, result.errors.join('; '));
  });
});

test('detects a gap between periods', function () {
  var file = helpers.clone(helpers.loadFixture('inflation.json'));
  file.datasets[0].points.splice(1, 1);
  var result = validate.validateFile(file);
  assert.equal(result.ok, false);
  assert.match(result.errors.join('; '), /gap between 2026-08-01 and 2026-10-01/);
});

test('detects a duplicated period', function () {
  var file = helpers.clone(helpers.loadFixture('inflation.json'));
  file.datasets[0].points[2].t = file.datasets[0].points[1].t;
  var result = validate.validateFile(file);
  assert.equal(result.ok, false);
});

test('detects out-of-order periods', function () {
  var file = helpers.clone(helpers.loadFixture('inflation.json'));
  var points = file.datasets[0].points;
  var first = points[0];
  points[0] = points[1];
  points[1] = first;
  var result = validate.validateFile(file);
  assert.equal(result.ok, false);
});

test('detects a percentile ordering violation', function () {
  var file = helpers.clone(helpers.loadFixture('unemployment.json'));
  file.datasets[1].points[0].p25 = 8.0;
  var result = validate.validateFile(file);
  assert.equal(result.ok, false);
  assert.match(result.errors.join('; '), /p10 <= p25 <= value <= p75 <= p90/);
});

test('detects a domain violation', function () {
  var file = helpers.clone(helpers.loadFixture('unemployment.json'));
  file.datasets[0].points[0].value = 120;
  var result = validate.validateFile(file, { domain: { min: 0, max: 100 } });
  assert.equal(result.ok, false);
  assert.match(result.errors.join('; '), /above maximum/);
});

test('allows negative changes when no domain is set', function () {
  var result = validate.validateFile(helpers.loadFixture('gdp.json'));
  assert.equal(result.ok, true, result.errors.join('; '));
});

test('detects lost history when an observed period disappears', function () {
  var previous = helpers.clone(helpers.loadFixture('unemployment.json'));
  var file = helpers.clone(helpers.loadFixture('unemployment.json'));
  file.datasets[0].points.shift();
  var result = validate.validateFile(file, { previousFile: previous });
  assert.equal(result.ok, false);
  assert.match(result.errors.join('; '), /lost history: observed period 2025-10-01/);
});

test('lost history tolerates revised values for existing periods', function () {
  var previous = helpers.clone(helpers.loadFixture('unemployment.json'));
  var file = helpers.clone(helpers.loadFixture('unemployment.json'));
  file.datasets[0].points[0].value = 7.4;
  var result = validate.validateFile(file, { previousFile: previous });
  assert.equal(result.ok, true, result.errors.join('; '));
});

test('freshness matches the 2026-11-29 example', function () {
  var now = new Date(Date.UTC(2026, 10, 29));
  var inflation = validate.checkFreshness(
    helpers.loadFixture('inflation.json'), now, { observedDays: 50, projectionDays: 45 });
  assert.equal(inflation.ok, true, inflation.errors.join('; '));
  assert.equal(inflation.ages.observedDays, 29);
  assert.equal(inflation.ages.projectionDays, 24);

  var unemployment = validate.checkFreshness(
    helpers.loadFixture('unemployment.json'), now, { observedDays: 185, projectionDays: 45 });
  assert.equal(unemployment.ok, true, unemployment.errors.join('; '));
  assert.equal(unemployment.ages.observedDays, 152);
  assert.equal(unemployment.ages.projectionDays, 24);
});

test('freshness fails when the observed period is too old', function () {
  var now = new Date(Date.UTC(2027, 0, 15));
  var result = validate.checkFreshness(
    helpers.loadFixture('inflation.json'), now, { observedDays: 50 });
  assert.equal(result.ok, false);
  assert.match(result.errors.join('; '), /observed age/);
});

test('freshness fails when the edition is too old', function () {
  var now = new Date(Date.UTC(2026, 11, 25));
  var result = validate.checkFreshness(
    helpers.loadFixture('inflation.json'), now, { projectionDays: 45 });
  assert.equal(result.ok, false);
  assert.match(result.errors.join('; '), /projection age/);
});

test('lastObservedPeriod and lastPublished', function () {
  var file = helpers.loadFixture('unemployment.json');
  assert.equal(validate.lastObservedPeriod(file), '2026-04-01');
  assert.equal(validate.lastPublished(file), '2026-11-05');
});
