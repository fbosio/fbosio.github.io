'use strict';

/**
 * Read and write data files. Writes are atomic (temporary file + rename)
 * and happen only when the datasets changed, so a scheduled run that
 * downloaded the same data does not create an empty commit.
 */

var fs = require('node:fs');
var path = require('node:path');

/**
 * @param {string} filePath
 * @returns {object}
 */
function readJson(filePath) {
  return JSON.parse(fs.readFileSync(filePath, 'utf8'));
}

/**
 * @param {string} filePath
 * @param {object} value
 */
function writeJson(filePath, value) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  var tmp = filePath + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(value, null, 2) + '\n');
  fs.renameSync(tmp, filePath);
}

/**
 * Deep equality of datasets, used to detect "no change".
 * @param {Array} a
 * @param {Array} b
 * @returns {boolean}
 */
function sameDatasets(a, b) {
  return JSON.stringify(a) === JSON.stringify(b);
}

/**
 * Write only when datasets changed; keep the previous file (and its
 * `updated` timestamp) when nothing changed.
 * @param {string} filePath
 * @param {object} file
 * @param {object|null} previousFile
 * @returns {{changed: boolean, file: object}}
 */
function writeIfChanged(filePath, file, previousFile) {
  if (previousFile && sameDatasets(file.datasets, previousFile.datasets)) {
    return { changed: false, file: previousFile };
  }
  writeJson(filePath, file);
  return { changed: true, file: file };
}

module.exports = {
  readJson: readJson,
  writeJson: writeJson,
  sameDatasets: sameDatasets,
  writeIfChanged: writeIfChanged
};
