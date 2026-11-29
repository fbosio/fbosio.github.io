(function (root) {
  'use strict';

  /**
   * URL-hash state: visible window, per-panel linked flag and projector mode.
   * Example: #win=2017-01-01..2027-04-01&link=gdp:1,unemployment:1,inflation:1&proj=1
   */

  function parse(hash) {
    var state = { window: null, linked: {}, projector: false };
    var text = String(hash === null || hash === undefined ? '' : hash).replace(/^#/, '');
    if (!text) return state;
    var params = {};
    text.split('&').forEach(function (pair) {
      var index = pair.indexOf('=');
      if (index === -1) {
        params[decodeURIComponent(pair)] = '';
      } else {
        params[decodeURIComponent(pair.slice(0, index))] = decodeURIComponent(pair.slice(index + 1));
      }
    });
    if (params.win) {
      var parts = params.win.split('..');
      if (parts.length === 2 && parts[0] && parts[1]) {
        state.window = { start: parts[0], end: parts[1] };
      }
    }
    if (params.link) {
      params.link.split(',').forEach(function (entry) {
        var kv = entry.split(':');
        if (kv.length === 2 && kv[0]) state.linked[kv[0]] = kv[1] === '1';
      });
    }
    state.projector = params.proj === '1';
    return state;
  }

  function serialize(state) {
    var params = [];
    if (state.window && state.window.start && state.window.end) {
      params.push('win=' + state.window.start + '..' + state.window.end);
    }
    var linked = Object.keys(state.linked || {}).map(function (key) {
      return key + ':' + (state.linked[key] ? '1' : '0');
    });
    if (linked.length) params.push('link=' + linked.join(','));
    if (state.projector) params.push('proj=1');
    return params.join('&');
  }

  var api = { parse: parse, serialize: serialize };

  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (root) {
    root.Macro = root.Macro || {};
    root.Macro.state = api;
  }
})(typeof window !== 'undefined' ? window : null);
