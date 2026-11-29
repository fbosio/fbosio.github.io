(function (root) {
  'use strict';

  /**
   * Period helpers for the browser.
   *
   * Kept small and dependency-free so it can be tested in Node. Points are
   * plotted at the middle of their period so panels with different
   * frequencies align on a shared time axis.
   */

  function pad(value) {
    return String(value).padStart(2, '0');
  }

  function parseIsoDate(value) {
    var match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value || '');
    if (!match) return null;
    var year = Number(match[1]);
    var month = Number(match[2]);
    var day = Number(match[3]);
    var date = new Date(Date.UTC(year, month - 1, day));
    if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 ||
        date.getUTCDate() !== day) return null;
    return date;
  }

  function daysInMonth(year, month) {
    return new Date(Date.UTC(year, month, 0)).getUTCDate();
  }

  function endOfPeriod(value, freq) {
    var date = parseIsoDate(value);
    if (!date) return null;
    var year = date.getUTCFullYear();
    var month = date.getUTCMonth() + 1;
    if (freq === 'M') return new Date(Date.UTC(year, month - 1, daysInMonth(year, month)));
    if (freq === 'Q') {
      var endMonth = Math.floor((month - 1) / 3) * 3 + 3;
      return new Date(Date.UTC(year, endMonth - 1, daysInMonth(year, endMonth)));
    }
    if (freq === 'A') return new Date(Date.UTC(year, 11, 31));
    return null;
  }

  /**
   * Midpoint of a period, in seconds since the epoch (uPlot x value).
   * @param {string} value first day of the period
   * @param {string} freq M, Q or A
   * @returns {number|null}
   */
  function midpointSeconds(value, freq) {
    var start = parseIsoDate(value);
    var end = endOfPeriod(value, freq);
    if (!start || !end) return null;
    return ((start.getTime() + end.getTime()) / 2) / 1000;
  }

  /**
   * Human readable period label, es-AR friendly.
   * @param {string} value
   * @param {string} freq
   * @returns {string}
   */
  function periodLabel(value, freq) {
    var date = parseIsoDate(value);
    if (!date) return value;
    var months = ['ene', 'feb', 'mar', 'abr', 'may', 'jun',
      'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
    if (freq === 'M') return months[date.getUTCMonth()] + ' ' + date.getUTCFullYear();
    if (freq === 'Q') {
      return date.getUTCFullYear() + '-T' + (Math.floor(date.getUTCMonth() / 3) + 1);
    }
    return String(date.getUTCFullYear());
  }

  function isoDate(ms) {
    var date = new Date(ms);
    return date.getUTCFullYear() + '-' + pad(date.getUTCMonth() + 1) + '-' + pad(date.getUTCDate());
  }

  var api = {
    parseIsoDate: parseIsoDate,
    endOfPeriod: endOfPeriod,
    midpointSeconds: midpointSeconds,
    periodLabel: periodLabel,
    isoDate: isoDate
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (root) {
    root.Macro = root.Macro || {};
    root.Macro.period = api;
  }
})(typeof window !== 'undefined' ? window : null);
