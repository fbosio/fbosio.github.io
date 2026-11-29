'use strict';

/**
 * Minimal XLSX reader.
 *
 * An XLSX file is a ZIP archive of XML parts. `fflate` handles the ZIP
 * layer; the XML here (shared strings and one worksheet) is regular enough
 * for a small, dependency-light reader. Anything unexpected throws, so the
 * pipeline fails closed instead of writing half-parsed data.
 */

var fflate = require('fflate');

/**
 * @param {Uint8Array} bytes
 * @returns {string}
 */
function decodeUtf8(bytes) {
  return new TextDecoder('utf-8').decode(bytes);
}

/**
 * Unescape the XML entities that can appear in cell text.
 * @param {string} text
 * @returns {string}
 */
function xmlUnescape(text) {
  return String(text)
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#x([0-9a-fA-F]+);/g, function (match, hex) {
      return String.fromCodePoint(parseInt(hex, 16));
    })
    .replace(/&#(\d+);/g, function (match, dec) {
      return String.fromCodePoint(parseInt(dec, 10));
    })
    .replace(/&amp;/g, '&');
}

/**
 * Parse all `<t>` runs inside a fragment, joining rich-text runs.
 * @param {string} fragment
 * @returns {string}
 */
function collectText(fragment) {
  var parts = [];
  var re = /<t\b[^>]*>([\s\S]*?)<\/t>/g;
  var match;
  while ((match = re.exec(fragment))) {
    parts.push(xmlUnescape(match[1]));
  }
  return parts.join('');
}

/**
 * @param {string} xml
 * @returns {string[]}
 */
function parseSharedStrings(xml) {
  var strings = [];
  var re = /<si\b[^>]*>([\s\S]*?)<\/si>/g;
  var match;
  while ((match = re.exec(xml))) {
    strings.push(collectText(match[1]));
  }
  return strings;
}

/**
 * @param {string} xml
 * @returns {Array<{name: string, path: string}>}
 */
function parseWorkbookSheets(xml, relsXml) {
  var rels = {};
  var relRe = /<Relationship\b([^>]*?)\/?>/g;
  var relMatch;
  while ((relMatch = relRe.exec(relsXml))) {
    var id = (/Id="([^"]+)"/.exec(relMatch[1]) || [])[1];
    var target = (/Target="([^"]+)"/.exec(relMatch[1]) || [])[1];
    if (id && target) rels[id] = target;
  }
  var sheets = [];
  var sheetRe = /<sheet\b([^>]*?)\/?>/g;
  var sheetMatch;
  while ((sheetMatch = sheetRe.exec(xml))) {
    var name = (/name="([^"]+)"/.exec(sheetMatch[1]) || [])[1];
    var rid = (/r:id="([^"]+)"/.exec(sheetMatch[1]) || [])[1];
    if (!name) continue;
    var target = rels[rid];
    var resolved = null;
    if (target) {
      resolved = target.charAt(0) === '/' ? target.slice(1) : 'xl/' + target;
    }
    sheets.push({ name: xmlUnescape(name), path: resolved });
  }
  return sheets;
}

/**
 * Read one cell value.
 * @param {string|undefined} type
 * @param {string} inner
 * @param {string[]} sharedStrings
 * @returns {string|number|boolean|null}
 */
function readCellValue(type, inner, sharedStrings) {
  if (type === 'inlineStr') {
    return collectText(inner);
  }
  var valueMatch = /<v\b[^>]*>([\s\S]*?)<\/v>/.exec(inner);
  if (!valueMatch) return null;
  var raw = xmlUnescape(valueMatch[1]);
  if (raw === '') return null;
  if (type === 's') {
    var shared = sharedStrings[Number(raw)];
    return shared === undefined ? null : shared;
  }
  if (type === 'str') return raw;
  if (type === 'b') return raw === '1';
  if (type === 'e') return raw;
  var number = Number(raw);
  return isFinite(number) ? number : raw;
}

/**
 * Parse one worksheet into rows of `{row, cells}` where `cells` is keyed
 * by column letter.
 * @param {string} xml
 * @param {string[]} sharedStrings
 * @returns {Array<{row: number, cells: Object<string, string|number|boolean>}>}
 */
function parseSheetRows(xml, sharedStrings) {
  var rows = [];
  var rowRe = /<row\b([^>]*?)(?:\/>|>([\s\S]*?)<\/row>)/g;
  var rowMatch;
  while ((rowMatch = rowRe.exec(xml))) {
    var attrs = rowMatch[1];
    var inner = rowMatch[2] || '';
    var rowNumber = Number((/r="(\d+)"/.exec(attrs) || [])[1]) || rows.length + 1;
    var cells = {};
    var cellRe = /<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g;
    var cellMatch;
    while ((cellMatch = cellRe.exec(inner))) {
      var cellAttrs = cellMatch[1];
      var ref = (/r="([A-Z]+)\d+"/.exec(cellAttrs) || [])[1];
      if (!ref) continue;
      var type = (/t="([^"]+)"/.exec(cellAttrs) || [])[1];
      cells[ref] = readCellValue(type, cellMatch[2] || '', sharedStrings);
    }
    rows.push({ row: rowNumber, cells: cells });
  }
  return rows;
}

/**
 * Read all rows of a named worksheet.
 * @param {Buffer} buffer raw XLSX bytes
 * @param {string} sheetName
 * @returns {{rows: Array<{row: number, cells: object}>, sheetNames: string[]}}
 */
function readXlsxSheet(buffer, sheetName) {
  var files = fflate.unzipSync(new Uint8Array(buffer));
  var sharedStrings = files['xl/sharedStrings.xml'] ?
    parseSharedStrings(decodeUtf8(files['xl/sharedStrings.xml'])) : [];
  var workbookPath = 'xl/workbook.xml';
  var relsPath = 'xl/_rels/workbook.xml.rels';
  if (!files[workbookPath]) throw new Error('xlsx: missing workbook.xml');
  var sheets = parseWorkbookSheets(
    decodeUtf8(files[workbookPath]),
    files[relsPath] ? decodeUtf8(files[relsPath]) : ''
  );
  var sheetNames = sheets.map(function (sheet) { return sheet.name; });
  var target = sheets.filter(function (sheet) { return sheet.name === sheetName; })[0];
  if (!target || !target.path || !files[target.path]) {
    throw new Error('xlsx: sheet not found: ' + sheetName + ' (have ' + sheetNames.join(', ') + ')');
  }
  return { rows: parseSheetRows(decodeUtf8(files[target.path]), sharedStrings), sheetNames: sheetNames };
}

module.exports = {
  readXlsxSheet: readXlsxSheet,
  xmlUnescape: xmlUnescape,
  parseSharedStrings: parseSharedStrings,
  parseSheetRows: parseSheetRows
};
