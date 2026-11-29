'use strict';

/**
 * Assemble a data file from parsed pieces (specification sections 3 and 5).
 *
 * Observed datasets are replaced with the latest published values on each
 * run. Projection datasets are appended; a dataset already present (same
 * `source` and `edition`) is replaced, never duplicated, and older
 * editions stay in the file.
 */

var HISTORY_START = '2017-01-01';

/**
 * Drop points strictly before the common history start.
 * @param {Array<{t: string}>} points
 * @param {string} [start]
 * @returns {Array<{t: string}>}
 */
function cutHistory(points, start) {
  start = start || HISTORY_START;
  return points.filter(function (point) { return point.t >= start; });
}

/**
 * Key a projection dataset by source and edition.
 * @param {object} dataset
 * @returns {string}
 */
function projectionKey(dataset) {
  return String(dataset.source) + '\u0000' + String(dataset.edition);
}

/**
 * Merge new projections with older editions kept from the previous file.
 * @param {object|null} previousFile
 * @param {Array<object>} newProjections
 * @returns {Array<object>}
 */
function mergeProjections(previousFile, newProjections) {
  var merged = [];
  var index = {};
  newProjections.forEach(function (projection) {
    var key = projectionKey(projection);
    if (index[key] === undefined) {
      index[key] = merged.length;
      merged.push(projection);
    } else {
      merged[index[key]] = projection;
    }
  });
  if (previousFile) {
    previousFile.datasets.forEach(function (dataset) {
      if (dataset.kind !== 'projection') return;
      var key = projectionKey(dataset);
      if (index[key] === undefined) {
        index[key] = merged.length;
        merged.push(dataset);
      }
    });
  }
  return merged;
}

/**
 * @param {object} input
 * @param {object} input.series {fileId, label, unit, freq}
 * @param {object} input.observed {source, ref, points} already derived
 * @param {Array<object>} [input.projections] projection datasets
 * @param {Array<object>} [input.manualDatasets] manual observed datasets
 * @param {object|null} [input.previous] previously published file
 * @param {string} [input.updated]
 * @returns {object} data file
 */
function buildDataFile(input) {
  var series = input.series;
  var datasets = [{
    kind: 'observed',
    source: input.observed.source,
    ref: input.observed.ref,
    points: cutHistory(input.observed.points)
  }];
  (input.manualDatasets || []).forEach(function (dataset) {
    datasets.push(dataset);
  });
  mergeProjections(input.previous || null, input.projections || []).forEach(function (projection) {
    datasets.push(projection);
  });
  return {
    schema: 2,
    id: series.fileId,
    label: series.label,
    unit: series.unit,
    freq: series.freq,
    updated: input.updated || new Date().toISOString(),
    datasets: datasets
  };
}

module.exports = {
  HISTORY_START: HISTORY_START,
  cutHistory: cutHistory,
  mergeProjections: mergeProjections,
  buildDataFile: buildDataFile
};
