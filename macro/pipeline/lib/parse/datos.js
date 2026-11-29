'use strict';

/**
 * Parse a Datos Argentina time-series response.
 *
 * The API answers with `{ "data": [["YYYY-MM-DD", value], ...], ... }`.
 * The trailing slash on `/series/` matters; without it the API answers
 * 301 with an empty body.
 */

var dates = require('../dates');

/**
 * @param {string} text JSON response body
 * @returns {{points: Array<{t: string, value: number}>, meta: object|null}}
 */
function parseDatosSeries(text) {
  var payload = JSON.parse(text);
  if (!payload || !Array.isArray(payload.data)) {
    throw new Error('Datos Argentina: response has no data array');
  }
  var points = [];
  payload.data.forEach(function (row) {
    if (!Array.isArray(row) || row.length < 2) {
      throw new Error('Datos Argentina: malformed row ' + JSON.stringify(row));
    }
    var t = row[0];
    var value = row[1];
    if (dates.parseIsoDate(t) === null) {
      throw new Error('Datos Argentina: invalid date ' + JSON.stringify(t));
    }
    if (value === null || value === undefined) return;
    if (typeof value !== 'number' || !isFinite(value)) {
      throw new Error('Datos Argentina: invalid value at ' + t);
    }
    points.push({ t: t, value: value });
  });
  points.sort(function (a, b) { return a.t < b.t ? -1 : a.t > b.t ? 1 : 0; });
  return { points: points, meta: payload.meta || null };
}

module.exports = { parseDatosSeries: parseDatosSeries };
