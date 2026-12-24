(function (root) {
  'use strict';

  var Macro = root.Macro = root.Macro || {};
  var format = Macro.format;
  var period = Macro.period;

  /**
   * Base URL of the published data files in the macro-data repository.
   */
  var DATA_BASE = 'https://fedebosio.com/macro-data/data/';

  /**
   * Panel registry. A panel is an instance of a prototype plus a data file.
   * Adding a panel means adding an entry here and a file in data/.
   */
  var PANELS = [
    {
      key: 'gdp', id: 'gdp_indec', type: 'timeseries', file: DATA_BASE + 'gdp.json',
      title: 'PBI real', term: 'pbi-real',
      unit: '% · variación trimestral desestacionalizada',
      freshnessLimitDays: 185
    },
    {
      key: 'unemployment', id: 'unemployment_eph', type: 'timeseries', file: DATA_BASE + 'unemployment.json',
      title: 'Desocupación', term: 'tasa-desocupacion',
      unit: '% de la población económicamente activa (PEA)', freshnessLimitDays: 185
    },
    {
      key: 'inflation', id: 'inflation_indec', type: 'timeseries', file: DATA_BASE + 'inflation.json',
      title: 'Inflación (IPC)', term: 'ipc',
      unit: '% mensual, nivel general nacional', freshnessLimitDays: 50
    }
  ];

  var DAY_MS = 86400000;

  function el(tag, className, text) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined && text !== null) node.textContent = text;
    return node;
  }

  function uniqueSources(file) {
    var sources = [];
    file.datasets.forEach(function (dataset) {
      if (sources.indexOf(dataset.source) === -1) sources.push(dataset.source);
    });
    return sources;
  }

  var SOURCE_TERMS = { EPH: 'eph', INDEC: 'indec', REM: 'rem', BCRA: 'bcra' };

  /**
   * Append text to a node, turning known source acronyms into glossary terms.
   * @param {Node} node
   * @param {string} text
   */
  function appendLinkedTerms(node, text) {
    var pattern = /\b(EPH|INDEC|REM|BCRA)\b/g;
    var last = 0;
    var match;
    while ((match = pattern.exec(text))) {
      if (match.index > last) {
        node.appendChild(document.createTextNode(text.slice(last, match.index)));
      }
      var abbr = el('abbr', null, match[0]);
      abbr.setAttribute('data-term', SOURCE_TERMS[match[0]]);
      node.appendChild(abbr);
      last = match.index + match[0].length;
    }
    if (last < text.length) {
      node.appendChild(document.createTextNode(text.slice(last)));
    }
  }

  function updatedLabel(file) {
    var formatter = new Intl.DateTimeFormat('es-AR', { day: '2-digit', month: '2-digit', year: 'numeric' });
    return formatter.format(new Date(Date.parse(file.updated)));
  }

  function buildHeader(section, config, panel) {
    var head = el('header', 'panel-head');
    var title = el('h2');
    var abbr = el('abbr', null, config.title);
    abbr.setAttribute('data-term', config.term);
    title.appendChild(abbr);
    head.appendChild(title);
    head.appendChild(el('p', 'unit', config.unit));

    var controls = el('div', 'panel-controls');

    var linkLabel = el('label', 'link-toggle');
    var linkInput = document.createElement('input');
    linkInput.type = 'checkbox';
    linkInput.checked = panel.linked;
    linkLabel.appendChild(linkInput);
    linkLabel.appendChild(document.createTextNode(' Enlazado'));
    controls.appendChild(linkLabel);
    head.appendChild(controls);

    linkInput.addEventListener('change', function () {
      panel.setLinked(linkInput.checked);
    });
    panel.linkInput = linkInput;
    return head;
  }

  function buildLegend(built) {
    var legend = el('div', 'legend');
    legend.appendChild(el('span', 'key key-observed', 'Observado'));
    built.series.forEach(function (series) {
      if (series.role === 'manual') {
        legend.appendChild(el('span', 'key key-manual', 'Manual'));
      }
    });
    built.projections.forEach(function (projection) {
      var key = el('span', 'key key-projection');
      appendLinkedTerms(key, projection.source + ' mediana');
      legend.appendChild(key);
    });
    if (built.projections.length) {
      legend.appendChild(el('span', 'key key-band-inner', 'Rango P25-P75'));
      legend.appendChild(el('span', 'key key-band-outer', 'P10-P90 (pronóstico)'));
    }
    return legend;
  }

  function recordsOfKind(built, kind) {
    return built.records.filter(function (record) {
      return record.kind === kind;
    }).sort(function (a, b) { return a.x - b.x; });
  }

  function buildTableHead(columns) {
    var thead = el('thead');
    var headRow = el('tr');
    columns.forEach(function (column) {
      var th = el('th');
      if (column.term) {
        var abbr = el('abbr', null, column.label);
        abbr.setAttribute('data-term', column.term);
        th.appendChild(abbr);
      } else {
        th.textContent = column.label;
      }
      headRow.appendChild(th);
    });
    thead.appendChild(headRow);
    return thead;
  }

  function buildHistoricTable(built) {
    var records = recordsOfKind(built, 'observed');
    var details = el('details', 'panel-table panel-table-history');
    details.appendChild(el('summary', null,
      'Ver tabla de valores históricos (' + records.length + ')'));
    var wrap = el('div', 'table-wrap');
    var table = el('table');
    table.appendChild(buildTableHead([
      { label: 'Período' }, { label: 'Fuente' }, { label: 'Valor' }
    ]));
    var tbody = el('tbody');
    records.forEach(function (record) {
      var row = el('tr');
      row.appendChild(el('td', null, period.periodLabel(record.t, built.freq)));
      var sourceCell = el('td');
      appendLinkedTerms(sourceCell, record.source);
      row.appendChild(sourceCell);
      row.appendChild(el('td', 'num', format.percent(record.value, 2)));
      tbody.appendChild(row);
    });
    table.appendChild(tbody);
    wrap.appendChild(table);
    details.appendChild(wrap);
    return details;
  }

  function buildProjectionTable(built) {
    var records = recordsOfKind(built, 'projection');
    if (!records.length) return null;
    var details = el('details', 'panel-table panel-table-projection');
    details.appendChild(el('summary', null,
      'Ver tabla de proyecciones (' + records.length + ')'));
    var wrap = el('div', 'table-wrap');
    var table = el('table');
    table.appendChild(buildTableHead([
      { label: 'Período' }, { label: 'Fuente' }, { label: 'Edición' },
      { label: 'Mediana' }, { label: 'P25-P75' }, { label: 'P10-P90' },
      { label: 'n', term: 'n' }
    ]));
    var tbody = el('tbody');
    records.forEach(function (record) {
      var row = el('tr');
      row.appendChild(el('td', null, period.periodLabel(record.t, built.freq)));
      var sourceCell = el('td');
      appendLinkedTerms(sourceCell, record.source);
      row.appendChild(sourceCell);
      row.appendChild(el('td', null, record.edition || '—'));
      row.appendChild(el('td', 'num', format.percent(record.value, 2)));
      row.appendChild(el('td', 'num', record.p25 === null ? '—' :
        format.percent(record.p25, 2) + ' – ' + format.percent(record.p75, 2)));
      row.appendChild(el('td', 'num', record.p10 === null ? '—' :
        format.percent(record.p10, 2) + ' – ' + format.percent(record.p90, 2)));
      row.appendChild(el('td', 'num', record.n === null ? '—' : String(record.n)));
      tbody.appendChild(row);
    });
    table.appendChild(tbody);
    wrap.appendChild(table);
    details.appendChild(wrap);
    return details;
  }

  function buildTables(built) {
    var container = el('div', 'panel-tables');
    container.appendChild(buildHistoricTable(built));
    var projectionTable = buildProjectionTable(built);
    if (projectionTable) container.appendChild(projectionTable);
    return container;
  }

  function staleDays(file) {
    return Math.floor((Date.now() - Date.parse(file.updated)) / DAY_MS);
  }

  /**
   * Load and render one time-series panel.
   * @param {HTMLElement} container
   * @param {object} config entry from PANELS
   * @param {object} [options]
   * @returns {Promise<object>} panel object
   */
  async function createTimeSeriesPanel(container, config, options) {
    options = options || {};
    var section = el('section', 'panel');
    section.setAttribute('data-panel', config.key);
    container.appendChild(section);

    var panel = {
      key: config.key,
      config: config,
      linked: true,
      file: null,
      built: null,
      chart: null,
      setLinked: function (linked) {
        panel.linked = !!linked;
        if (panel.linkInput) panel.linkInput.checked = panel.linked;
      },
      isLinked: function () { return panel.linked; },
      applyWindow: function (min, max) {
        if (!Macro.range.isValidRange(min, max)) return;
        if (panel.chart) panel.chart.u.setScale('x', { min: min, max: max });
      },
      getWindow: function () {
        if (!panel.chart) return null;
        return { min: panel.chart.u.scales.x.min, max: panel.chart.u.scales.x.max };
      },
      rebuild: function () {
        if (!panel.built) return;
        var windowRange = panel.getWindow();
        if (panel.chart) panel.chart.destroy();
        var wrap = section.querySelector('.chart-wrap');
        wrap.textContent = '';
        panel.chart = Macro.chart.createChart(wrap, panel.built, {
          height: 260,
          onScale: options.onScale
        });
        if (windowRange) panel.applyWindow(windowRange.min, windowRange.max);
      }
    };

    var message = el('div', 'panel-message');
    message.hidden = true;
    section.appendChild(message);

    var loading = el('p', 'panel-loading', 'Cargando…');
    section.appendChild(loading);

    var file;
    try {
      var response = await fetch(config.file, { cache: 'no-cache' });
      if (!response.ok) throw new Error('HTTP ' + response.status);
      file = await response.json();
      if (!file || file.schema !== 2) throw new Error('schema no soportado');
    } catch (error) {
      loading.remove();
      message.hidden = false;
      message.textContent = 'No se pudieron cargar los datos de este panel.';
      if (root.console) root.console.error('[macro] ' + config.key + ':', error);
      return panel;
    }
    loading.remove();

    panel.file = file;
    var built = Macro.data.buildPanelData(file, config);
    panel.built = built;

    section.appendChild(buildHeader(section, config, panel));

    var sourceLine = el('p', 'source-line');
    sourceLine.appendChild(document.createTextNode('Fuente: '));
    uniqueSources(file).forEach(function (source, index) {
      if (index) sourceLine.appendChild(document.createTextNode(' · '));
      appendLinkedTerms(sourceLine, source);
    });
    sourceLine.appendChild(document.createTextNode(' · Actualizado: ' + updatedLabel(file)));
    section.appendChild(sourceLine);

    var days = staleDays(file);
    if (days > config.freshnessLimitDays) {
      var stale = el('div', 'panel-message panel-stale',
        'Datos posiblemente desactualizados: última actualización hace ' + days + ' días.');
      section.appendChild(stale);
    }

    var wrap = el('div', 'chart-wrap');
    wrap.setAttribute('role', 'img');
    wrap.setAttribute('aria-label', 'Gráfico de ' + config.title + ': ' + config.unit +
      '. Las tablas siguientes contienen los mismos datos.');
    section.appendChild(wrap);

    panel.chart = Macro.chart.createChart(wrap, built, {
      height: 260,
      onScale: options.onScale
    });

    section.appendChild(buildLegend(built));
    section.appendChild(buildTables(built));

    return panel;
  }

  Macro.panels = {
    PANELS: PANELS,
    createTimeSeriesPanel: createTimeSeriesPanel
  };
})(typeof window !== 'undefined' ? window : null);
