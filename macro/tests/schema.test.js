'use strict';

var test = require('node:test');
var assert = require('node:assert/strict');
var schema = require('../pipeline/lib/schema');
var helpers = require('./helpers');

['gdp.json', 'unemployment.json', 'inflation.json'].forEach(function (name) {
  test('valid fixture ' + name + ' passes schema', function () {
    var result = schema.validateSchema(helpers.loadFixture(name));
    assert.equal(result.ok, true, result.errors.join('; '));
  });
});

test('rejects wrong schema version', function () {
  var file = helpers.clone(helpers.loadFixture('gdp.json'));
  file.schema = 1;
  assert.equal(schema.validateSchema(file).ok, false);
});

test('rejects missing id', function () {
  var file = helpers.clone(helpers.loadFixture('gdp.json'));
  delete file.id;
  assert.equal(schema.validateSchema(file).ok, false);
});

test('rejects invalid freq', function () {
  var file = helpers.clone(helpers.loadFixture('gdp.json'));
  file.freq = 'W';
  assert.equal(schema.validateSchema(file).ok, false);
});

test('rejects projection without edition', function () {
  var file = helpers.clone(helpers.loadFixture('gdp.json'));
  delete file.datasets[1].edition;
  assert.equal(schema.validateSchema(file).ok, false);
});

test('rejects projection without published', function () {
  var file = helpers.clone(helpers.loadFixture('gdp.json'));
  delete file.datasets[1].published;
  assert.equal(schema.validateSchema(file).ok, false);
});

test('rejects manual dataset without note', function () {
  var file = helpers.clone(helpers.loadFixture('unemployment.json'));
  file.datasets[0].source = 'manual';
  file.datasets[0].entered_by = 'fede';
  file.datasets[0].entered_on = '2026-11-27';
  assert.equal(schema.validateSchema(file).ok, false);
});

test('accepts manual dataset with note, entered_by and entered_on', function () {
  var file = helpers.clone(helpers.loadFixture('unemployment.json'));
  file.datasets[0].source = 'manual';
  file.datasets[0].note = 'INDEC site down';
  file.datasets[0].entered_by = 'fede';
  file.datasets[0].entered_on = '2026-11-27';
  assert.equal(schema.validateSchema(file).ok, true);
});

test('rejects t that is not the first day of the period', function () {
  var file = helpers.clone(helpers.loadFixture('gdp.json'));
  file.datasets[0].points[0].t = '2026-02-01';
  assert.equal(schema.validateSchema(file).ok, false);
});

test('rejects partially present percentiles', function () {
  var file = helpers.clone(helpers.loadFixture('gdp.json'));
  delete file.datasets[1].points[0].p90;
  assert.equal(schema.validateSchema(file).ok, false);
});

test('rejects percentiles on observed points', function () {
  var file = helpers.clone(helpers.loadFixture('gdp.json'));
  var point = file.datasets[0].points[0];
  point.p10 = -1;
  point.p25 = -0.8;
  point.p75 = -0.2;
  point.p90 = 0.1;
  assert.equal(schema.validateSchema(file).ok, false);
});

test('rejects non-positive n', function () {
  var file = helpers.clone(helpers.loadFixture('gdp.json'));
  file.datasets[1].points[0].n = 0;
  assert.equal(schema.validateSchema(file).ok, false);
});

test('rejects non-integer n', function () {
  var file = helpers.clone(helpers.loadFixture('gdp.json'));
  file.datasets[1].points[0].n = 3.5;
  assert.equal(schema.validateSchema(file).ok, false);
});

test('rejects empty points', function () {
  var file = helpers.clone(helpers.loadFixture('gdp.json'));
  file.datasets[0].points = [];
  assert.equal(schema.validateSchema(file).ok, false);
});

test('rejects non-finite value', function () {
  var file = helpers.clone(helpers.loadFixture('gdp.json'));
  file.datasets[0].points[0].value = null;
  assert.equal(schema.validateSchema(file).ok, false);
});
