'use strict';

/**
 * Locate the current REM XLSX on the BCRA page and read its edition and
 * publication date. The page lists the file as
 * `relevamiento-expectativas-mercado-tablas-YYYY-MM.xlsx` and states the
 * publication date in a sentence such as "publicado el día 5 de noviembre
 * de 2026".
 */

var SPANISH_MONTHS = {
  enero: 1, febrero: 2, marzo: 3, abril: 4, mayo: 5, junio: 6,
  julio: 7, agosto: 8, septiembre: 9, setiembre: 9, octubre: 10,
  noviembre: 11, diciembre: 12
};

/**
 * @param {string} url
 * @returns {string}
 */
function basename(url) {
  var parts = String(url).split('/');
  return parts[parts.length - 1];
}

/**
 * @param {string} html
 * @returns {string}
 */
function stripTags(html) {
  return String(html).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
}

/**
 * @param {string} html
 * @param {string} baseUrl
 * @returns {{edition: string, published: string, url: string, ref: string}}
 */
function findRemFile(html, baseUrl) {
  var re = /href="([^"]*relevamiento-expectativas-mercado-tablas-(\d{4}-\d{2})\.xlsx)"/g;
  var best = null;
  var match;
  while ((match = re.exec(html))) {
    if (!best || match[2] > best.edition) {
      best = { href: match[1], edition: match[2] };
    }
  }
  if (!best) throw new Error('REM page: no tablas XLSX link found');

  var url = best.href.charAt(0) === '/' ? 'https://www.bcra.gob.ar' + best.href : best.href;
  var text = stripTags(html);
  var published = null;
  var dateMatch = /publicado el d[ií]a (\d{1,2}) de ([a-z]+) de (\d{4})/i.exec(text);
  if (dateMatch) {
    var month = SPANISH_MONTHS[dateMatch[2].toLowerCase()];
    if (month) {
      published = dateMatch[3] + '-' + String(month).padStart(2, '0') + '-' +
        String(Number(dateMatch[1])).padStart(2, '0');
    }
  }
  if (!published) {
    var parts = best.edition.split('-');
    var year = Number(parts[0]);
    var nextMonth = Number(parts[1]) + 1;
    if (nextMonth > 12) { nextMonth = 1; year += 1; }
    published = year + '-' + String(nextMonth).padStart(2, '0') + '-01';
  }
  return { edition: best.edition, published: published, url: url, ref: basename(url) };
}

module.exports = {
  findRemFile: findRemFile,
  stripTags: stripTags,
  basename: basename
};
