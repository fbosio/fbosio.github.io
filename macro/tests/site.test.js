'use strict';

var test = require('node:test');
var assert = require('node:assert/strict');
var fs = require('node:fs');
var path = require('node:path');
var data = require('../js/data');

var ROOT = path.join(__dirname, '..');

test('index.html local assets exist', function () {
  var html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  var refs = [];
  var re = /(?:src|href)="([^"]+)"/g;
  var match;
  while ((match = re.exec(html))) {
    var url = match[1];
    if (/^https?:/.test(url) || url.charAt(0) === '#') continue;
    refs.push(url);
  }
  assert.ok(refs.length >= 9, 'expected script and stylesheet references');
  refs.forEach(function (ref) {
    assert.ok(fs.existsSync(path.join(ROOT, ref)), 'missing asset: ' + ref);
  });
});

test('every committed data file validates and builds a panel', function () {
  ['gdp', 'unemployment', 'inflation'].forEach(function (key) {
    var file = JSON.parse(fs.readFileSync(path.join(ROOT, 'tests', 'fixtures', key + '.json'), 'utf8'));
    assert.equal(file.schema, 2, key + ': unexpected schema');
    assert.ok(Array.isArray(file.datasets) && file.datasets.length > 0, key + ': missing datasets');
    var built = data.buildPanelData(file, { key: key });
    assert.ok(built.x.length > 0, key + ': empty x axis');
    assert.ok(built.series.length >= 2, key + ': missing series');
    assert.ok(built.records.length > 0, key + ': missing records');
  });
});
