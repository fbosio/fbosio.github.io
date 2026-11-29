'use strict';

/**
 * Download a URL with retries, a timeout and exponential backoff.
 * Uses the global `fetch` available since Node 18.
 */

var DEFAULT_RETRIES = 3;
var DEFAULT_TIMEOUT_MS = 30000;

/**
 * @param {number} ms
 * @returns {Promise<void>}
 */
function sleep(ms) {
  return new Promise(function (resolve) { setTimeout(resolve, ms); });
}

/**
 * @param {string} url
 * @param {object} [options]
 * @param {number} [options.retries] additional attempts after the first
 * @param {number} [options.timeoutMs]
 * @param {object} [options.headers]
 * @returns {Promise<{url: string, status: number, headers: object, buffer: Buffer}>}
 */
async function download(url, options) {
  options = options || {};
  var retries = options.retries == null ? DEFAULT_RETRIES : options.retries;
  var timeoutMs = options.timeoutMs == null ? DEFAULT_TIMEOUT_MS : options.timeoutMs;
  var lastError;
  for (var attempt = 0; attempt <= retries; attempt += 1) {
    var controller = new AbortController();
    var timer = setTimeout(function () { controller.abort(); }, timeoutMs);
    try {
      var response = await fetch(url, {
        signal: controller.signal,
        headers: options.headers || {}
      });
      clearTimeout(timer);
      if (!response.ok) {
        throw new Error('HTTP ' + response.status + ' for ' + url);
      }
      var buffer = Buffer.from(await response.arrayBuffer());
      return { url: url, status: response.status, headers: response.headers, buffer: buffer };
    } catch (error) {
      clearTimeout(timer);
      lastError = error;
      if (attempt < retries) {
        await sleep(Math.pow(2, attempt) * 500);
      }
    }
  }
  throw new Error('download failed after ' + (retries + 1) + ' attempts: ' +
    url + ': ' + lastError.message);
}

/**
 * Decode a downloaded buffer as UTF-8 text.
 * @param {Buffer} buffer
 * @returns {string}
 */
function bufferToText(buffer) {
  return buffer.toString('utf8');
}

module.exports = {
  download: download,
  bufferToText: bufferToText
};
