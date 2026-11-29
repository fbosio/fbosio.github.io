(function (root) {
  'use strict';

  /**
   * es-AR number formatting. uPlot's defaults are English, so panels pass
   * these callbacks to their axes and tooltips.
   */

  var number1 = new Intl.NumberFormat('es-AR', { maximumFractionDigits: 1 });
  var number2 = new Intl.NumberFormat('es-AR', { maximumFractionDigits: 2 });

  function isBlank(value) {
    return value === null || value === undefined || (typeof value === 'number' && isNaN(value));
  }

  function number(value, decimals) {
    if (isBlank(value)) return '';
    return (decimals === 2 ? number2 : number1).format(value);
  }

  function percent(value, decimals) {
    if (isBlank(value)) return '';
    return number(value, decimals) + '%';
  }

  var api = {
    number: number,
    percent: percent,
    isBlank: isBlank
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (root) {
    root.Macro = root.Macro || {};
    root.Macro.format = api;
  }
})(typeof window !== 'undefined' ? window : null);
