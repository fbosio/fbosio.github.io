'use strict';

/**
 * Consistency and freshness checks (specification sections 6.4 and 8).
 *
 * A file that fails any check is rejected and keeps its previously
 * published version. No rule rejects a value for being unusually large or
 * small: shocks and revisions are real.
 */

var dates = require('./dates');
var schema = require('./schema');

/**
 * All periods in a dataset's points, in file order.
 * @param {object} dataset
 * @returns {string[]}
 */
function datasetPeriods(dataset) {
  return dataset.points.map(function (point) {
    return point.t;
  });
}

/**
 * Check points are unique, strictly increasing and gap-free.
 * @param {object} dataset
 * @param {string} freq
 * @param {number} index
 * @param {string[]} errors
 */
function validatePeriods(dataset, freq, index, errors) {
  var periods = datasetPeriods(dataset);
  var label = 'datasets[' + index + ']';
  for (var i = 1; i < periods.length; i += 1) {
    var previous = periods[i - 1];
    var current = periods[i];
    if (current === previous) {
      errors.push(label + ': duplicated period ' + current);
    } else if (current < previous) {
      errors.push(label + ': periods are not strictly increasing at ' + current);
    } else if (dates.nextPeriod(previous, freq) !== current) {
      errors.push(label + ': gap between ' + previous + ' and ' + current);
    }
  }
}

/**
 * Percentiles must bracket the central value from the outside in.
 * @param {object} dataset
 * @param {number} index
 * @param {string[]} errors
 */
function validatePercentiles(dataset, index, errors) {
  if (dataset.kind !== 'projection') return;
  dataset.points.forEach(function (point, pointIndex) {
    if (point.p10 === undefined) return;
    var ordered = point.p10 <= point.p25 &&
      point.p25 <= point.value &&
      point.value <= point.p75 &&
      point.p75 <= point.p90;
    if (!ordered) {
      errors.push('datasets[' + index + '].points[' + pointIndex +
        ']: require p10 <= p25 <= value <= p75 <= p90');
    }
  });
}

/**
 * Apply a numeric domain to every point value in the file.
 * @param {object} file
 * @param {{min?: number, max?: number}} domain
 * @param {string[]} errors
 */
function validateDomain(file, domain, errors) {
  if (!domain) return;
  file.datasets.forEach(function (dataset, index) {
    dataset.points.forEach(function (point, pointIndex) {
      var where = 'datasets[' + index + '].points[' + pointIndex + ']';
      if (domain.min !== undefined && point.value < domain.min) {
        errors.push(where + ': value ' + point.value + ' is below minimum ' + domain.min);
      }
      if (domain.max !== undefined && point.value > domain.max) {
        errors.push(where + ': value ' + point.value + ' is above maximum ' + domain.max);
      }
    });
  });
}

/**
 * Set of periods covered by observed datasets.
 * @param {object} file
 * @returns {Object<string, boolean>}
 */
function observedPeriods(file) {
  var periods = {};
  file.datasets.forEach(function (dataset) {
    if (dataset.kind !== 'observed') return;
    dataset.points.forEach(function (point) {
      periods[point.t] = true;
    });
  });
  return periods;
}

/**
 * A new file may not drop any period that the previous file had.
 * @param {object} file
 * @param {object} previousFile
 * @param {string[]} errors
 */
function validateLostHistory(file, previousFile, errors) {
  if (!previousFile) return;
  var current = observedPeriods(file);
  var previous = observedPeriods(previousFile);
  Object.keys(previous).forEach(function (period) {
    if (!current[period]) {
      errors.push('lost history: observed period ' + period + ' disappeared');
    }
  });
}

/**
 * Validate a data file against the specification.
 * @param {object} file parsed JSON
 * @param {object} [options]
 * @param {object} [options.previousFile] previously published file
 * @param {{min?: number, max?: number}} [options.domain] numeric domain for values
 * @returns {{ok: boolean, errors: string[]}}
 */
function validateFile(file, options) {
  options = options || {};
  var schemaResult = schema.validateSchema(file);
  var errors = schemaResult.errors.slice();
  if (!schemaResult.ok) {
    return { ok: false, errors: errors };
  }
  file.datasets.forEach(function (dataset, index) {
    validatePeriods(dataset, file.freq, index, errors);
    validatePercentiles(dataset, index, errors);
  });
  validateDomain(file, options.domain, errors);
  validateLostHistory(file, options.previousFile, errors);
  return { ok: errors.length === 0, errors: errors };
}

/**
 * Most recent observed period in the file.
 * @param {object} file
 * @returns {string|null}
 */
function lastObservedPeriod(file) {
  var latest = null;
  file.datasets.forEach(function (dataset) {
    if (dataset.kind !== 'observed') return;
    dataset.points.forEach(function (point) {
      if (latest === null || point.t > latest) latest = point.t;
    });
  });
  return latest;
}

/**
 * Most recent projection publication date in the file.
 * @param {object} file
 * @returns {string|null}
 */
function lastPublished(file) {
  var latest = null;
  file.datasets.forEach(function (dataset) {
    if (dataset.kind !== 'projection') return;
    if (dataset.published === undefined) return;
    if (latest === null || dataset.published > latest) latest = dataset.published;
  });
  return latest;
}

/**
 * Freshness check (specification section 6.4).
 * @param {object} file
 * @param {Date} now
 * @param {object} limits
 * @param {number} [limits.observedDays] allowed age of the last observed period
 * @param {number} [limits.projectionDays] allowed age since the last edition was published
 * @returns {{ok: boolean, errors: string[], ages: object}}
 */
function checkFreshness(file, now, limits) {
  limits = limits || {};
  var errors = [];
  var ages = {};
  if (limits.observedDays !== undefined) {
    var last = lastObservedPeriod(file);
    if (last === null) {
      errors.push('freshness: no observed periods');
    } else {
      var end = dates.endOfPeriod(last, file.freq);
      ages.observedDays = dates.diffDays(end, now);
      if (ages.observedDays > limits.observedDays) {
        errors.push('freshness: observed age ' + ages.observedDays +
          ' days exceeds ' + limits.observedDays);
      }
    }
  }
  if (limits.projectionDays !== undefined) {
    var published = lastPublished(file);
    if (published === null) {
      errors.push('freshness: no projection published date');
    } else {
      ages.projectionDays = dates.diffDays(dates.parseIsoDate(published), now);
      if (ages.projectionDays > limits.projectionDays) {
        errors.push('freshness: projection age ' + ages.projectionDays +
          ' days exceeds ' + limits.projectionDays);
      }
    }
  }
  return { ok: errors.length === 0, errors: errors, ages: ages };
}

module.exports = {
  validateFile: validateFile,
  checkFreshness: checkFreshness,
  lastObservedPeriod: lastObservedPeriod,
  lastPublished: lastPublished,
  observedPeriods: observedPeriods
};
