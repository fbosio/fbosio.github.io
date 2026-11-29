(function (root) {
  'use strict';

  /**
   * Turn a data file into uPlot columns.
   *
   * Drawing rules (specification section 5): only the most recent edition
   * of each projection source is drawn, and only its points that are later
   * than the last observed period. The last observed point is added to the
   * projection series so the dashed line connects to it.
   */

  var period = (root && root.Macro && root.Macro.period) ||
    (typeof require === 'function' ? require('./period') : null);

  function midpoint(t, freq) {
    var value = period.midpointSeconds(t, freq);
    if (value === null) throw new Error('invalid period: ' + t);
    return value;
  }

  function makeRecord(panelKey, kind, dataset, point, freq, note) {
    return {
      panel: panelKey,
      kind: kind,
      source: dataset.source,
      edition: dataset.edition || null,
      t: point.t,
      x: midpoint(point.t, freq),
      value: point.value,
      p10: point.p10 === undefined ? null : point.p10,
      p25: point.p25 === undefined ? null : point.p25,
      p75: point.p75 === undefined ? null : point.p75,
      p90: point.p90 === undefined ? null : point.p90,
      n: point.n === undefined ? null : point.n,
      note: note || null
    };
  }

  /**
   * @param {object} file data file
   * @param {object} panel panel config (uses `key`)
   * @returns {object}
   */
  function buildPanelData(file, panel) {
    if (!file || file.schema !== 2) throw new Error('unsupported data file schema');
    var freq = file.freq;
    var datasets = file.datasets || [];

    var observed = datasets.filter(function (dataset) {
      return dataset.kind === 'observed' && dataset.source !== 'manual';
    });
    var manual = datasets.filter(function (dataset) {
      return dataset.kind === 'observed' && dataset.source === 'manual';
    });
    var projections = datasets.filter(function (dataset) {
      return dataset.kind === 'projection';
    });

    var main = null;
    observed.forEach(function (dataset) {
      if (!main || dataset.points.length > main.points.length) main = dataset;
    });

    var lastT = null;
    var lastValue = null;
    if (main) {
      main.points.forEach(function (point) {
        if (lastT === null || point.t > lastT) {
          lastT = point.t;
          lastValue = point.value;
        }
      });
    }

    var records = [];
    if (main) {
      main.points.forEach(function (point) {
        records.push(makeRecord(panel.key, 'observed', main, point, freq));
      });
    }
    manual.forEach(function (dataset) {
      dataset.points.forEach(function (point) {
        records.push(makeRecord(panel.key, 'observed', dataset, point, freq, dataset.note));
      });
    });

    var latest = {};
    projections.forEach(function (dataset) {
      var current = latest[dataset.source];
      if (!current || String(dataset.edition) > String(current.edition)) {
        latest[dataset.source] = dataset;
      }
    });

    var projectionSources = [];
    Object.keys(latest).forEach(function (source) {
      var dataset = latest[source];
      var points = dataset.points.filter(function (point) {
        return lastT === null || point.t > lastT;
      });
      points.forEach(function (point) {
        records.push(makeRecord(panel.key, 'projection', dataset, point, freq));
      });
      projectionSources.push({
        source: source,
        edition: dataset.edition,
        published: dataset.published,
        points: points
      });
    });

    var seen = {};
    records.forEach(function (record) { seen[record.x] = true; });
    var x = Object.keys(seen).map(Number).sort(function (a, b) { return a - b; });
    var indexOf = {};
    x.forEach(function (value, index) { indexOf[value] = index; });

    function blank() {
      return new Array(x.length).fill(null);
    }

    var observedValues = blank();
    if (main) {
      main.points.forEach(function (point) {
        observedValues[indexOf[midpoint(point.t, freq)]] = point.value;
      });
    }

    var manualValues = blank();
    var hasManual = false;
    manual.forEach(function (dataset) {
      dataset.points.forEach(function (point) {
        manualValues[indexOf[midpoint(point.t, freq)]] = point.value;
        hasManual = true;
      });
    });

    var series = [{
      key: 'observed', label: 'Observado', role: 'observed', values: observedValues
    }];
    if (hasManual) {
      series.push({ key: 'manual', label: 'Manual', role: 'manual', values: manualValues });
    }

    var bands = [];
    projectionSources.forEach(function (projection) {
      var prefix = 'proj:' + projection.source;
      var median = blank();
      if (lastT !== null) {
        median[indexOf[midpoint(lastT, freq)]] = lastValue;
      }
      var p10 = blank();
      var p25 = blank();
      var p75 = blank();
      var p90 = blank();
      projection.points.forEach(function (point) {
        var index = indexOf[midpoint(point.t, freq)];
        median[index] = point.value;
        if (point.p10 !== undefined) {
          p10[index] = point.p10;
          p25[index] = point.p25;
          p75[index] = point.p75;
          p90[index] = point.p90;
        }
      });
      series.push({
        key: prefix + ':median', label: projection.source + ' mediana',
        role: 'projection', source: projection.source, edition: projection.edition,
        values: median
      });
      series.push({ key: prefix + ':p10', role: 'edge', edge: 'p10', values: p10 });
      series.push({ key: prefix + ':p25', role: 'edge', edge: 'p25', values: p25 });
      series.push({ key: prefix + ':p75', role: 'edge', edge: 'p75', values: p75 });
      series.push({ key: prefix + ':p90', role: 'edge', edge: 'p90', values: p90 });
      bands.push({ from: prefix + ':p10', to: prefix + ':p90', kind: 'outer', source: projection.source });
      bands.push({ from: prefix + ':p25', to: prefix + ':p75', kind: 'inner', source: projection.source });
    });

    return {
      panel: panel,
      freq: freq,
      x: x,
      series: series,
      bands: bands,
      records: records,
      projections: projectionSources,
      lastObservedT: lastT,
      lastObservedValue: lastValue
    };
  }

  var api = { buildPanelData: buildPanelData };

  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (root) {
    root.Macro = root.Macro || {};
    root.Macro.data = api;
  }
})(typeof window !== 'undefined' ? window : null);
