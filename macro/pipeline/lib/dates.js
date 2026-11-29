'use strict';

/**
 * Date and period helpers.
 *
 * Periods are identified by the first day of the period as an ISO date
 * string (`YYYY-MM-DD`). All arithmetic uses UTC so that the result does
 * not depend on the machine's time zone or daylight-saving rules.
 */

var MS_PER_DAY = 86400000;
var ISO_DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

/**
 * Number of days in a month. `month` is 1-based.
 * @param {number} year
 * @param {number} month
 * @returns {number}
 */
function daysInMonth(year, month) {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

/**
 * Parse a strict `YYYY-MM-DD` string into a UTC-midnight Date.
 * @param {string} value
 * @returns {Date|null} null when the string is not a valid calendar date
 */
function parseIsoDate(value) {
  if (typeof value !== 'string') return null;
  var match = ISO_DATE_RE.exec(value);
  if (!match) return null;
  var year = Number(match[1]);
  var month = Number(match[2]);
  var day = Number(match[3]);
  if (month < 1 || month > 12) return null;
  if (day < 1 || day > daysInMonth(year, month)) return null;
  return new Date(Date.UTC(year, month - 1, day));
}

/**
 * Format a Date as `YYYY-MM-DD` using its UTC components.
 * @param {Date} date
 * @returns {string}
 */
function formatIsoDate(date) {
  var year = date.getUTCFullYear();
  var month = String(date.getUTCMonth() + 1).padStart(2, '0');
  var day = String(date.getUTCDate()).padStart(2, '0');
  return year + '-' + month + '-' + day;
}

/**
 * Whether a date is the first day of its month, quarter or year.
 * @param {string} value ISO date string
 * @param {string} freq one of `M`, `Q`, `A`
 * @returns {boolean}
 */
function isFirstOfPeriod(value, freq) {
  var date = parseIsoDate(value);
  if (!date) return false;
  var day = date.getUTCDate();
  var month = date.getUTCMonth() + 1;
  if (freq === 'M') return day === 1;
  if (freq === 'Q') {
    return day === 1 && (month === 1 || month === 4 || month === 7 || month === 10);
  }
  if (freq === 'A') return day === 1 && month === 1;
  return false;
}

/**
 * Last day of the period that starts on `value`.
 * @param {string} value ISO date string, first day of a period
 * @param {string} freq one of `M`, `Q`, `A`
 * @returns {Date|null}
 */
function endOfPeriod(value, freq) {
  var date = parseIsoDate(value);
  if (!date) return null;
  var year = date.getUTCFullYear();
  var month = date.getUTCMonth() + 1;
  if (freq === 'M') {
    return new Date(Date.UTC(year, month - 1, daysInMonth(year, month)));
  }
  if (freq === 'Q') {
    var endMonth = Math.floor((month - 1) / 3) * 3 + 3;
    return new Date(Date.UTC(year, endMonth - 1, daysInMonth(year, endMonth)));
  }
  if (freq === 'A') {
    return new Date(Date.UTC(year, 11, 31));
  }
  return null;
}

/**
 * First day of the period that follows the one starting on `value`.
 * @param {string} value ISO date string, first day of a period
 * @param {string} freq one of `M`, `Q`, `A`
 * @returns {string|null}
 */
function nextPeriod(value, freq) {
  var date = parseIsoDate(value);
  if (!date) return null;
  var year = date.getUTCFullYear();
  var month = date.getUTCMonth();
  if (freq === 'M') return formatIsoDate(new Date(Date.UTC(year, month + 1, 1)));
  if (freq === 'Q') return formatIsoDate(new Date(Date.UTC(year, month + 3, 1)));
  if (freq === 'A') return formatIsoDate(new Date(Date.UTC(year + 1, 0, 1)));
  return null;
}

/**
 * Every period from `first` to `last` inclusive.
 * @param {string} first ISO date string
 * @param {string} last ISO date string
 * @param {string} freq one of `M`, `Q`, `A`
 * @returns {string[]}
 */
function periodsBetween(first, last, freq) {
  var periods = [];
  var current = first;
  var guard = 0;
  while (current && current <= last && guard < 100000) {
    periods.push(current);
    current = nextPeriod(current, freq);
    guard += 1;
  }
  return periods;
}

/**
 * Whole days between two dates (`to - from`).
 * @param {Date} from
 * @param {Date} to
 * @returns {number}
 */
function diffDays(from, to) {
  return Math.floor((to.getTime() - from.getTime()) / MS_PER_DAY);
}

module.exports = {
  parseIsoDate: parseIsoDate,
  formatIsoDate: formatIsoDate,
  isFirstOfPeriod: isFirstOfPeriod,
  endOfPeriod: endOfPeriod,
  nextPeriod: nextPeriod,
  periodsBetween: periodsBetween,
  diffDays: diffDays
};
