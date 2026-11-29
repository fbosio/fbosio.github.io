'use strict';

/**
 * Structural validation of a data file (specification section 5).
 *
 * A data file is self-describing: it carries the unit, frequency, source
 * and update time that the interface needs. This module only checks shape;
 * cross-point rules live in `validate.js`.
 */

var dates = require('./dates');

var VALID_FREQS = { M: true, Q: true, A: true };
var VALID_KINDS = { observed: true, projection: true };
var PERCENTILES = ['p10', 'p25', 'p75', 'p90'];

/**
 * @param {*} value
 * @returns {boolean}
 */
function isNonEmptyString(value) {
  return typeof value === 'string' && value.length > 0;
}

/**
 * @param {*} value
 * @returns {boolean}
 */
function isFiniteNumber(value) {
  return typeof value === 'number' && isFinite(value);
}

/**
 * @param {*} value
 * @returns {boolean}
 */
function isPositiveInteger(value) {
  return typeof value === 'number' && isFinite(value) && Math.floor(value) === value && value > 0;
}

/**
 * @param {*} value
 * @returns {boolean}
 */
function isValidDateTime(value) {
  return typeof value === 'string' && !isNaN(Date.parse(value));
}

/**
 * @param {number} index
 * @param {string} message
 * @returns {string}
 */
function datasetLabel(index, message) {
  return 'datasets[' + index + ']: ' + message;
}

/**
 * Validate one point of one dataset.
 * @param {object} point
 * @param {string} freq
 * @param {string} kind
 * @param {string} where human-readable location, for error messages
 * @param {string[]} errors
 */
function validatePoint(point, freq, kind, where, errors) {
  if (!point || typeof point !== 'object' || Array.isArray(point)) {
    errors.push(where + ': point must be an object');
    return;
  }
  if (!dates.isFirstOfPeriod(point.t, freq)) {
    errors.push(where + ': t must be the first day of a ' + freq + ' period, got ' + JSON.stringify(point.t));
  }
  if (!isFiniteNumber(point.value)) {
    errors.push(where + ': value must be a finite number');
  }

  var presentPercentiles = PERCENTILES.filter(function (key) {
    return point[key] !== undefined;
  });
  if (presentPercentiles.length > 0) {
    if (presentPercentiles.length !== PERCENTILES.length) {
      errors.push(where + ': percentiles must be all present or all absent');
    }
    PERCENTILES.forEach(function (key) {
      if (!isFiniteNumber(point[key])) {
        errors.push(where + ': ' + key + ' must be a finite number');
      }
    });
    if (kind !== 'projection') {
      errors.push(where + ': percentiles are only allowed on projection points');
    }
  }

  if (point.n !== undefined && !isPositiveInteger(point.n)) {
    errors.push(where + ': n must be a positive integer');
  }
  if (point.n !== undefined && kind !== 'projection') {
    errors.push(where + ': n is only allowed on projection points');
  }
}

/**
 * Validate one dataset.
 * @param {object} dataset
 * @param {number} index
 * @param {string} freq
 * @param {string[]} errors
 */
function validateDataset(dataset, index, freq, errors) {
  if (!dataset || typeof dataset !== 'object' || Array.isArray(dataset)) {
    errors.push('datasets[' + index + ']: dataset must be an object');
    return;
  }
  if (!VALID_KINDS[dataset.kind]) {
    errors.push(datasetLabel(index, 'kind must be "observed" or "projection"'));
  }
  if (!isNonEmptyString(dataset.source)) {
    errors.push(datasetLabel(index, 'source must be a non-empty string'));
  }
  if (!isNonEmptyString(dataset.ref)) {
    errors.push(datasetLabel(index, 'ref must be a non-empty string'));
  }

  if (dataset.kind === 'projection') {
    if (!isNonEmptyString(dataset.edition)) {
      errors.push(datasetLabel(index, 'projection datasets require a non-empty edition'));
    }
    if (dates.parseIsoDate(dataset.published) === null) {
      errors.push(datasetLabel(index, 'projection datasets require published as YYYY-MM-DD'));
    }
  }

  if (dataset.source === 'manual') {
    if (!isNonEmptyString(dataset.note)) {
      errors.push(datasetLabel(index, 'manual datasets require note'));
    }
    if (!isNonEmptyString(dataset.entered_by)) {
      errors.push(datasetLabel(index, 'manual datasets require entered_by'));
    }
    if (!isNonEmptyString(dataset.entered_on)) {
      errors.push(datasetLabel(index, 'manual datasets require entered_on'));
    }
    if (dataset.kind !== 'observed') {
      errors.push(datasetLabel(index, 'manual datasets must have kind "observed"'));
    }
  }

  if (!Array.isArray(dataset.points) || dataset.points.length === 0) {
    errors.push(datasetLabel(index, 'points must be a non-empty array'));
    return;
  }
  dataset.points.forEach(function (point, pointIndex) {
    validatePoint(point, freq, dataset.kind,
      'datasets[' + index + '].points[' + pointIndex + ']', errors);
  });
}

/**
 * Validate the structure of a data file.
 * @param {object} file parsed JSON
 * @returns {{ok: boolean, errors: string[]}}
 */
function validateSchema(file) {
  var errors = [];
  if (!file || typeof file !== 'object' || Array.isArray(file)) {
    return { ok: false, errors: ['file must be a JSON object'] };
  }
  if (file.schema !== 2) {
    errors.push('schema must be 2');
  }
  if (!isNonEmptyString(file.id)) {
    errors.push('id must be a non-empty string');
  }
  if (!isNonEmptyString(file.label)) {
    errors.push('label must be a non-empty string');
  }
  if (!isNonEmptyString(file.unit)) {
    errors.push('unit must be a non-empty string');
  }
  if (!VALID_FREQS[file.freq]) {
    errors.push('freq must be one of M, Q, A');
  }
  if (!isValidDateTime(file.updated)) {
    errors.push('updated must be an ISO date-time string');
  }
  if (!Array.isArray(file.datasets) || file.datasets.length === 0) {
    errors.push('datasets must be a non-empty array');
    return { ok: false, errors: errors };
  }
  file.datasets.forEach(function (dataset, index) {
    validateDataset(dataset, index, file.freq, errors);
  });
  return { ok: errors.length === 0, errors: errors };
}

module.exports = {
  validateSchema: validateSchema,
  isFiniteNumber: isFiniteNumber,
  isPositiveInteger: isPositiveInteger,
  isNonEmptyString: isNonEmptyString,
  isValidDateTime: isValidDateTime
};
