'use strict';

/**
 * Parse the BCRA REM XLSX (sheet "Cuadros de resultados").
 *
 * Sections are located by title text. Each section has one reference value
 * that identifies the rows the dashboard needs; annual and 12-month rows
 * carry a different reference and are therefore skipped. Monthly periods
 * arrive as Excel date serials; quarterly periods arrive as labels such as
 * "Trim. III-26".
 */

var xlsx = require('../xlsx');
var dates = require('../dates');

var SHEET_NAME = 'Cuadros de resultados';
var EXCEL_EPOCH_MS = Date.UTC(1899, 11, 30);
var ROMAN_QUARTERS = { I: 1, II: 2, III: 3, IV: 4 };

var COLUMN_NAMES = {
  'periodo': 'period',
  'referencia': 'reference',
  'mediana': 'value',
  'promedio': 'mean',
  'desvio': 'sd',
  'maximo': 'max',
  'minimo': 'min',
  'percentil 90': 'p90',
  'percentil 75': 'p75',
  'percentil 25': 'p25',
  'percentil 10': 'p10',
  'cantidad de participantes': 'n'
};

var SECTIONS = [
  {
    key: 'inflation',
    title: 'precios minoristas (ipc nivel general',
    reference: 'var. % mensual'
  },
  {
    key: 'unemployment',
    title: 'desocupacion abierta',
    reference: '% de la pea'
  },
  {
    key: 'gdp',
    title: 'pib a precios constantes',
    reference: 'var. % trim. s.e.'
  }
];

/**
 * Lower-case, strip accents and collapse whitespace.
 * @param {*} text
 * @returns {string}
 */
function normalise(text) {
  return String(text === null || text === undefined ? '' : text)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * @param {*} value
 * @returns {number|null}
 */
function toNumber(value) {
  if (typeof value === 'number' && isFinite(value)) return value;
  if (typeof value === 'string' && value.trim() !== '') {
    var number = Number(value);
    if (isFinite(number)) return number;
  }
  return null;
}

/**
 * Convert an Excel serial date to the first day of its month.
 * @param {number} serial
 * @returns {string}
 */
function serialToMonthStart(serial) {
  var date = new Date(EXCEL_EPOCH_MS + Math.round(serial) * 86400000);
  return dates.formatIsoDate(new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), 1)));
}

/**
 * Parse a period cell into the first day of the period.
 * @param {*} value
 * @returns {{t: string, kind: string}|null}
 */
function parsePeriodCell(value) {
  if (typeof value === 'number' && isFinite(value)) {
    return { t: serialToMonthStart(value), kind: 'month' };
  }
  if (typeof value !== 'string') return null;
  var text = value.trim();
  var quarterMatch = /^Trim\.\s*(I{1,3}|IV)\s*-\s*(\d{2})$/i.exec(text);
  if (quarterMatch) {
    var quarter = ROMAN_QUARTERS[quarterMatch[1].toUpperCase()];
    var year = 2000 + Number(quarterMatch[2]);
    var month = (quarter - 1) * 3 + 1;
    return { t: year + '-' + String(month).padStart(2, '0') + '-01', kind: 'quarter' };
  }
  if (/^\d{4}$/.test(text)) return null; // annual label such as "2026"
  if (/^\d+$/.test(text)) {
    return { t: serialToMonthStart(Number(text)), kind: 'month' };
  }
  return null;
}

/**
 * Map header labels to column letters.
 * @param {object} cells
 * @returns {Object<string, string>}
 */
function mapColumns(cells) {
  var columns = {};
  Object.keys(cells).forEach(function (letter) {
    var name = COLUMN_NAMES[normalise(cells[letter])];
    if (name) columns[name] = letter;
  });
  return columns;
}

/**
 * Find the header row after a section title.
 * @param {Array} rows
 * @param {number} titleIndex
 * @returns {number}
 */
function findHeaderRow(rows, titleIndex) {
  for (var i = titleIndex + 1; i < Math.min(rows.length, titleIndex + 6); i += 1) {
    var value = rows[i].cells.B;
    if (typeof value === 'string' && normalise(value) === 'periodo') return i;
  }
  return -1;
}

/**
 * Extract one section's periodic points.
 * @param {Array} rows
 * @param {object} section
 * @returns {Array<object>}
 */
function extractSection(rows, section) {
  var titleIndex = -1;
  for (var i = 0; i < rows.length; i += 1) {
    var label = rows[i].cells.B;
    if (typeof label === 'string' && normalise(label).indexOf(section.title) === 0) {
      titleIndex = i;
      break;
    }
  }
  if (titleIndex === -1) throw new Error('REM: section not found: ' + section.key);

  var headerIndex = findHeaderRow(rows, titleIndex);
  if (headerIndex === -1) throw new Error('REM: header row not found for ' + section.key);
  var columns = mapColumns(rows[headerIndex].cells);
  ['period', 'reference', 'value'].forEach(function (name) {
    if (columns[name] === undefined) {
      throw new Error('REM: missing column ' + name + ' in ' + section.key);
    }
  });

  var points = [];
  for (var j = headerIndex + 1; j < rows.length; j += 1) {
    var row = rows[j];
    var period = parsePeriodCell(row.cells[columns.period]);
    if (!period) {
      var raw = normalise(row.cells[columns.period]);
      if (raw === '') break;
      if (raw.indexOf('prox') === 0 || /^\d{4}$/.test(raw)) continue;
      break; // next section title or footer
    }
    var reference = row.cells[columns.reference];
    if (typeof reference !== 'string' || normalise(reference) !== section.reference) {
      continue; // annual and 12-month rows
    }
    var value = toNumber(row.cells[columns.value]);
    if (value === null) {
      throw new Error('REM: non-numeric median for ' + section.key + ' at ' + period.t);
    }
    var point = { t: period.t, value: value };
    var p10 = toNumber(row.cells[columns.p10]);
    var p25 = toNumber(row.cells[columns.p25]);
    var p75 = toNumber(row.cells[columns.p75]);
    var p90 = toNumber(row.cells[columns.p90]);
    if (p10 !== null && p25 !== null && p75 !== null && p90 !== null) {
      point.p10 = p10;
      point.p25 = p25;
      point.p75 = p75;
      point.p90 = p90;
    }
    var n = toNumber(row.cells[columns.n]);
    if (n !== null && n > 0 && Math.floor(n) === n) point.n = n;
    points.push(point);
  }

  points.sort(function (a, b) { return a.t < b.t ? -1 : a.t > b.t ? 1 : 0; });
  var seen = {};
  points = points.filter(function (point) {
    if (seen[point.t]) return false;
    seen[point.t] = true;
    return true;
  });
  if (points.length === 0) throw new Error('REM: no points for ' + section.key);
  return points;
}

/**
 * Parse a REM XLSX.
 * @param {Buffer} buffer
 * @returns {{title: string, sheetNames: string[],
 *   inflation: Array<object>, unemployment: Array<object>, gdp: Array<object>}}
 */
function parseRemWorkbook(buffer) {
  var sheet = xlsx.readXlsxSheet(buffer, SHEET_NAME);
  var title = '';
  sheet.rows.forEach(function (row) {
    var value = row.cells.B;
    if (!title && typeof value === 'string' &&
        normalise(value).indexOf('relevamiento de expectativas') !== -1) {
      title = value;
    }
  });
  var result = { title: title, sheetNames: sheet.sheetNames };
  SECTIONS.forEach(function (section) {
    result[section.key] = extractSection(sheet.rows, section);
  });
  return result;
}

module.exports = {
  parseRemWorkbook: parseRemWorkbook,
  parsePeriodCell: parsePeriodCell,
  normalise: normalise
};
