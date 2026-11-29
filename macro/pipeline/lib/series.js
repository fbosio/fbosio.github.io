'use strict';

/**
 * Series registry for the pipeline.
 *
 * File-level metadata and the rules that are specific to each series live
 * here so that the generic validator stays series-agnostic. `domain` is
 * applied to every point value in the file.
 */

module.exports = {
  gdp: {
    fileId: 'gdp_indec',
    label: 'PBI real (variación trimestral)',
    unit: '%',
    freq: 'Q',
    freshnessLimitDays: 185,
    domain: null
  },
  unemployment: {
    fileId: 'unemployment_eph',
    label: 'Tasa de desocupación',
    unit: '% de la PEA',
    freq: 'Q',
    freshnessLimitDays: 185,
    domain: { min: 0, max: 100 }
  },
  inflation: {
    fileId: 'inflation_indec',
    label: 'Inflación mensual (IPC)',
    unit: '%',
    freq: 'M',
    freshnessLimitDays: 50,
    domain: null
  },
  rem: {
    freshnessLimitDays: 45
  }
};
