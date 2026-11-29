'use strict';

/**
 * Derived series written by the pipeline (specification section 3).
 */

/**
 * Round to a fixed number of decimals to keep JSON stable.
 * @param {number} value
 * @param {number} decimals
 * @returns {number}
 */
function round(value, decimals) {
  var factor = Math.pow(10, decimals);
  return Math.round(value * factor) / factor;
}

/**
 * Quarter-on-quarter percentage change between consecutive levels.
 * @param {Array<{t: string, value: number}>} levelPoints ascending
 * @param {number} [decimals]
 * @returns {Array<{t: string, value: number}>}
 */
function quarterOnQuarterChange(levelPoints, decimals) {
  decimals = decimals == null ? 2 : decimals;
  var points = [];
  for (var i = 1; i < levelPoints.length; i += 1) {
    var previous = levelPoints[i - 1];
    var current = levelPoints[i];
    if (!(previous.value > 0) || !(current.value > 0)) {
      throw new Error('level must be positive at ' + current.t);
    }
    points.push({
      t: current.t,
      value: round((current.value / previous.value - 1) * 100, decimals)
    });
  }
  return points;
}

/**
 * Convert a fraction (0.079) to a percentage (7.9).
 * @param {Array<{t: string, value: number}>} points
 * @param {number} [decimals]
 * @returns {Array<{t: string, value: number}>}
 */
function fractionToPercent(points, decimals) {
  decimals = decimals == null ? 1 : decimals;
  return points.map(function (point) {
    return { t: point.t, value: round(point.value * 100, decimals) };
  });
}

module.exports = {
  round: round,
  quarterOnQuarterChange: quarterOnQuarterChange,
  fractionToPercent: fractionToPercent
};
