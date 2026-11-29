'use strict';

/**
 * Series registry for the pipeline.
 *
 * File-level metadata, source access and the rules that are specific to
 * each series live here so that the generic validator stays series-agnostic.
 */

module.exports = {
  gdp: {
    fileId: 'gdp_indec',
    label: 'PBI real (variación trimestral)',
    unit: '%',
    freq: 'Q',
    freshnessLimitDays: 185,
    domain: null,
    sourceName: 'INDEC',
    ref: '3.2_OGP_D_2004_T_17',
    url: 'https://apis.datos.gob.ar/series/api/series/?ids=3.2_OGP_D_2004_T_17&format=json&limit=1000&sort=asc'
  },
  unemployment: {
    fileId: 'unemployment_eph',
    label: 'Tasa de desocupación',
    unit: '% de la PEA',
    freq: 'Q',
    freshnessLimitDays: 185,
    domain: { min: 0, max: 100 },
    sourceName: 'INDEC (EPH)',
    ref: '42.3_EPH_PUNTUATAL_0_M_30',
    url: 'https://apis.datos.gob.ar/series/api/series/?ids=42.3_EPH_PUNTUATAL_0_M_30&format=json&limit=1000&sort=asc'
  },
  inflation: {
    fileId: 'inflation_indec',
    label: 'Inflación mensual (IPC)',
    unit: '%',
    freq: 'M',
    freshnessLimitDays: 50,
    domain: null,
    sourceName: 'INDEC',
    ref: 'serie_ipc_divisiones.csv',
    url: 'https://www.indec.gob.ar/ftp/cuadros/economia/serie_ipc_divisiones.csv'
  },
  rem: {
    freshnessLimitDays: 45,
    pageUrl: 'https://www.bcra.gob.ar/relevamiento-expectativas-mercado-rem/'
  }
};
