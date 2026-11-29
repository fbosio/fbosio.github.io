'use strict';

var test = require('node:test');
var assert = require('node:assert/strict');
var fs = require('node:fs');
var os = require('node:os');
var path = require('node:path');
var write = require('../pipeline/lib/write');

function tmpFile(name) {
  var dir = fs.mkdtempSync(path.join(os.tmpdir(), 'macro-write-'));
  return path.join(dir, name);
}

test('writeIfChanged writes new content', function () {
  var file = tmpFile('a.json');
  var data = { schema: 2, id: 'x', datasets: [] };
  var result = write.writeIfChanged(file, data, null);
  assert.equal(result.changed, true);
  assert.deepEqual(write.readJson(file), data);
});

test('writeIfChanged skips identical datasets and keeps updated', function () {
  var file = tmpFile('b.json');
  var previous = { schema: 2, id: 'x', updated: 'old', datasets: [{ kind: 'observed', points: [{ t: '2026-01-01', value: 1 }] }] };
  write.writeJson(file, previous);
  var next = { schema: 2, id: 'x', updated: 'new', datasets: [{ kind: 'observed', points: [{ t: '2026-01-01', value: 1 }] }] };
  var result = write.writeIfChanged(file, next, previous);
  assert.equal(result.changed, false);
  assert.equal(result.file.updated, 'old');
  assert.equal(write.readJson(file).updated, 'old');
});

test('writeIfChanged writes when datasets differ', function () {
  var file = tmpFile('c.json');
  var previous = { schema: 2, id: 'x', updated: 'old', datasets: [{ kind: 'observed', points: [{ t: '2026-01-01', value: 1 }] }] };
  write.writeJson(file, previous);
  var next = { schema: 2, id: 'x', updated: 'new', datasets: [{ kind: 'observed', points: [{ t: '2026-01-01', value: 2 }] }] };
  var result = write.writeIfChanged(file, next, previous);
  assert.equal(result.changed, true);
  assert.equal(write.readJson(file).updated, 'new');
});
