'use strict';

var test = require('node:test');
var assert = require('node:assert/strict');
var fs = require('node:fs');
var path = require('node:path');
var validate = require('../pipeline/lib/validate');
var series = require('../pipeline/lib/series');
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
    var file = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', key + '.json'), 'utf8'));
    var config = series[key];
    var result = validate.validateFile(file, { domain: config.domain });
    assert.equal(result.ok, true, key + ': ' + result.errors.join('; '));
    var built = data.buildPanelData(file, { key: key });
    assert.ok(built.x.length > 0, key + ': empty x axis');
    assert.ok(built.series.length >= 2, key + ': missing series');
    assert.ok(built.records.length > 0, key + ': missing records');
  });
});
