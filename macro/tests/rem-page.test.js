'use strict';

var test = require('node:test');
var assert = require('node:assert/strict');
var remPage = require('../pipeline/lib/parse/rem-page');
var helpers = require('./helpers');

var html = helpers.loadSourceText('rem-page-2026-10.html');

test('REM page finds edition, publication date and URL', function () {
  var info = remPage.findRemFile(html, 'https://www.bcra.gob.ar/relevamiento-expectativas-mercado-rem/');
  assert.equal(info.edition, '2026-10');
  assert.equal(info.published, '2026-11-05');
  assert.match(info.url, /tablas-2026-10\.xlsx$/);
  assert.equal(info.ref, 'relevamiento-expectativas-mercado-tablas-2026-10.xlsx');
});

test('REM page falls back to the next month when no date is found', function () {
  var info = remPage.findRemFile(
    '<a href="/x/relevamiento-expectativas-mercado-tablas-2026-12.xlsx">x</a>', '');
  assert.equal(info.published, '2027-01-01');
});
