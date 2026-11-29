'use strict';

var test = require('node:test');
var assert = require('node:assert/strict');
var range = require('../js/range.js');

test('isValidRange accepts a finite ascending window', function () {
  assert.equal(range.isValidRange(1483228800, 1807790400), true);
});

test('isValidRange rejects a missing bound', function () {
  assert.equal(range.isValidRange(1807790400, null), false);
  assert.equal(range.isValidRange(1807790400, undefined), false);
  assert.equal(range.isValidRange(undefined, 1807790400), false);
});

test('isValidRange rejects non-finite and empty windows', function () {
  assert.equal(range.isValidRange(NaN, 1), false);
  assert.equal(range.isValidRange(0, Infinity), false);
  assert.equal(range.isValidRange(5, 5), false);
  assert.equal(range.isValidRange(6, 5), false);
  assert.equal(range.isValidRange('0', '1'), false);
});
