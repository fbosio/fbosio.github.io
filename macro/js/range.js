(function (root) {
  'use strict';

  /**
   * A usable x-window: both bounds finite numbers with min < max.
   *
   * uPlot fires the scale hook while it recalculates a scale, when one bound
   * can be momentarily missing. Propagating such a range to the linked
   * panels corrupts their scales (the axis and series then disappear).
   *
   * @param {*} min
   * @param {*} max
   * @returns {boolean}
   */
  function isValidRange(min, max) {
    return min !== null && max !== null &&
      Number.isFinite(min) && Number.isFinite(max) && min < max;
  }

  var api = { isValidRange: isValidRange };

  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (root) {
    root.Macro = root.Macro || {};
    root.Macro.range = api;
  }
})(typeof window !== 'undefined' ? window : null);
