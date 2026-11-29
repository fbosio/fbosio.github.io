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
 * Path of a stored source file.
 * @param {string} name
 * @returns {string}
 */
function sourcePath(name) {
  return path.join(__dirname, 'fixtures', 'sources', name);
}

/**
 * @param {string} name
 * @returns {string}
 */
function loadSourceText(name) {
  return fs.readFileSync(sourcePath(name), 'utf8');
}

/**
 * @param {string} name
 * @returns {Buffer}
 */
function loadSourceBuffer(name) {
  return fs.readFileSync(sourcePath(name));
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
  sourcePath: sourcePath,
  loadSourceText: loadSourceText,
  loadSourceBuffer: loadSourceBuffer,
  clone: clone
};
