'use strict';

var fs = require('node:fs');
var path = require('node:path');

/**
 * Load a fixture file from `tests/fixtures`.
 * @param {string} name
 * @returns {object}
 */
function loadFixture(name) {
  var file = path.join(__dirname, 'fixtures', name);
  return JSON.parse(fs.readFileSync(file, 'utf8'));
}

/**
 * Deep clone a JSON value.
 * @param {object} value
 * @returns {object}
 */
function clone(value) {
  return JSON.parse(JSON.stringify(value));
}

module.exports = {
  loadFixture: loadFixture,
  clone: clone
};
