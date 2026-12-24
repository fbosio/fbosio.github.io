'use strict';

var test = require('node:test');
var assert = require('node:assert/strict');
var glossary = require('../js/glossary');
var fs = require('node:fs');
var path = require('node:path');

test('glossary keeps only interface terms and source acronyms', function () {
  var ids = glossary.TERMS.map(function (term) { return term.id; }).sort();
  assert.deepEqual(ids, [
    'bcra', 'eph', 'indec', 'ipc', 'n', 'pbi-real', 'rem', 'tasa-desocupacion'
  ]);
});

test('glossary entries do not repeat their abbreviation as expansion', function () {
  glossary.TERMS.forEach(function (term) {
    if (!term.expansion) return;
    assert.notEqual(term.expansion.toLowerCase(), term.abbr.toLowerCase(), term.id);
  });
});

test('glossary terms are referenced outside the glossary', function () {
  var root = path.join(__dirname, '..');
  var sources = [
    fs.readFileSync(path.join(root, 'index.html'), 'utf8'),
    fs.readFileSync(path.join(root, 'js', 'panels.js'), 'utf8')
  ].join('\n');
  glossary.TERMS.forEach(function (term) {
    assert.ok(sources.indexOf(term.id) !== -1, 'unused glossary term: ' + term.id);
  });
});
