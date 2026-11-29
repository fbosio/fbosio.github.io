'use strict';

/**
 * Parse the INDEC national CPI CSV.
 *
 * File facts (checked 2026-11-27): separator `;`, decimal `,`, encoding
 * cp1252, CRLF line endings, `Periodo` as `AAAAMM`. The monthly change
 * used by the dashboard is column `v_m_IPC` for `Codigo=0` and
 * `Region=Nacional`; it is already expressed as a percentage.
 */

var dates = require('../dates');

/**
 * @param {Buffer} buffer raw file bytes
 * @returns {string}
 */
function decodeCp1252(buffer) {
  return new TextDecoder('windows-1252').decode(buffer);
}

/**
 * Split one CSV line on `;`, honouring double-quoted fields.
 * @param {string} line
 * @returns {string[]}
 */
function splitCsvLine(line) {
  var fields = [];
  var field = '';
  var inQuotes = false;
  for (var i = 0; i < line.length; i += 1) {
    var ch = line[i];
    if (inQuotes) {
      if (ch === '"') {
        if (line[i + 1] === '"') { field += '"'; i += 1; }
        else inQuotes = false;
      } else {
        field += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ';') {
      fields.push(field);
      field = '';
    } else {
      field += ch;
    }
  }
  fields.push(field);
  return fields;
}

/**
 * Parse a decimal-comma number; returns null for empty or `NA`.
 * @param {string} text
 * @returns {number|null}
 */
function parseDecimalComma(text) {
  var cleaned = String(text === undefined ? '' : text).trim().replace(',', '.');
  if (cleaned === '' || cleaned === 'NA') return null;
  var value = Number(cleaned);
  return isFinite(value) ? value : null;
}

/**
 * Convert `AAAAMM` to the first day of the month.
 * @param {string} period
 * @returns {string|null}
 */
function periodToDate(period) {
  if (!/^\d{6}$/.test(period)) return null;
  var t = period.slice(0, 4) + '-' + period.slice(4, 6) + '-01';
  return dates.parseIsoDate(t) ? t : null;
}

/**
 * @param {Buffer} buffer raw CSV bytes
 * @returns {Array<{t: string, value: number}>} monthly CPI changes, ascending
 */
function parseIndecCpi(buffer) {
  var text = decodeCp1252(buffer);
  var lines = text.split(/\r?\n/).filter(function (line) { return line.length > 0; });
  if (lines.length < 2) throw new Error('INDEC CPI: empty file');
  var header = splitCsvLine(lines[0]);
  var column = {};
  header.forEach(function (name, index) { column[name.trim()] = index; });
  ['Codigo', 'Periodo', 'v_m_IPC', 'Region'].forEach(function (name) {
    if (column[name] === undefined) throw new Error('INDEC CPI: missing column ' + name);
  });
  var points = [];
  for (var i = 1; i < lines.length; i += 1) {
    var row = splitCsvLine(lines[i]);
    if (row[column.Codigo] !== '0') continue;
    if (row[column.Region] !== 'Nacional') continue;
    var t = periodToDate(row[column.Periodo]);
    if (!t) continue;
    if (column.Indice_IPC !== undefined) {
      var index = parseDecimalComma(row[column.Indice_IPC]);
      if (index !== null && !(index > 0)) {
        throw new Error('INDEC CPI: non-positive index at ' + t);
      }
    }
    var value = parseDecimalComma(row[column.v_m_IPC]);
    if (value === null) continue;
    points.push({ t: t, value: value });
  }
  points.sort(function (a, b) { return a.t < b.t ? -1 : a.t > b.t ? 1 : 0; });
  return points;
}

module.exports = {
  parseIndecCpi: parseIndecCpi,
  splitCsvLine: splitCsvLine,
  parseDecimalComma: parseDecimalComma,
  periodToDate: periodToDate
};
