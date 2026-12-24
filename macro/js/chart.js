(function (root) {
  'use strict';

  var Macro = root.Macro = root.Macro || {};
  var format = Macro.format;
  var period = Macro.period;

  var patternCache = {};

  function cssVar(name, fallback) {
    var value = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
    return value || fallback;
  }

  function isProjector() {
    return document.documentElement.classList.contains('projector');
  }

  function escapeHtml(value) {
    return String(value === null || value === undefined ? '' : value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  /**
   * Build a repeating hatch pattern for the outer band. Colour is not the
   * only cue: the hatch survives greyscale and colour-blindness.
   */
  function bandPattern(fillColor, hatchColor) {
    var key = fillColor + '|' + hatchColor;
    if (patternCache[key]) return patternCache[key];
    // Tile 14px with lines at y = x and y = x +/- 7: continuous "\" diagonals
    // every 7/sqrt(2) ~= 4.95px, matching the legend's 45deg CSS gradient.
    // Each line runs past the tile edges so repeated tiles join seamlessly.
    var size = 14;
    var half = size / 2;
    var canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    var context = canvas.getContext('2d');
    context.fillStyle = fillColor;
    context.fillRect(0, 0, size, size);
    context.strokeStyle = hatchColor;
    context.lineWidth = 1;
    context.beginPath();
    context.moveTo(-2, -2);
    context.lineTo(size + 2, size + 2);
    context.moveTo(-2, half - 2);
    context.lineTo(half + 2, size + 2);
    context.moveTo(half - 2, -2);
    context.lineTo(size + 2, half + 2);
    context.stroke();
    var pattern = context.createPattern(canvas, 'repeat');
    patternCache[key] = pattern;
    return pattern;
  }

  function dateValues(u, splits) {
    var span = (u.scales.x.max - u.scales.x.min) / 86400;
    var options = span > 1200 ?
      { year: 'numeric' } : { month: 'short', year: '2-digit' };
    var formatter = new Intl.DateTimeFormat('es-AR', options);
    return splits.map(function (value) {
      return formatter.format(new Date(value * 1000));
    });
  }

  function renderTooltip(tooltip, rows, freq) {
    var html = ['<strong>' + escapeHtml(period.periodLabel(rows[0].t, freq)) + '</strong>'];
    rows.forEach(function (row) {
      var source = escapeHtml(row.source) + (row.edition ? ' ' + escapeHtml(row.edition) : '');
      var extras = [];
      if (row.p25 !== null && row.p75 !== null) {
        extras.push('P25-P75: ' + format.percent(row.p25, 2) + ' – ' + format.percent(row.p75, 2));
      }
      if (row.p10 !== null && row.p90 !== null) {
        extras.push('P10-P90: ' + format.percent(row.p10, 2) + ' – ' + format.percent(row.p90, 2));
      }
      if (row.n !== null) extras.push('n: ' + row.n);
      html.push('<div class="tip-row"><span class="tip-src">' + source + '</span> ' +
        '<b>' + format.percent(row.value, 2) + '</b>' +
        (extras.length ? '<br><small>' + extras.join(' · ') + '</small>' : '') + '</div>');
    });
    if (rows.some(function (row) { return row.note; })) {
      html.push('<small class="tip-note">Dato manual</small>');
    }
    tooltip.innerHTML = html.join('');
  }

  /**
   * Create a uPlot chart for one panel.
   *
   * @param {HTMLElement} container
   * @param {object} built result of Macro.data.buildPanelData
   * @param {object} [options]
   * @param {number} [options.height]
   * @param {function(number, number): void} [options.onScale]
   * @returns {{u: object, built: object, destroy: function(): void}}
   */
  function createChart(container, built, options) {
    options = options || {};
    var projector = isProjector();
    var observedColor = cssVar('--c-observed', '#000000');
    var projectionColor = cssVar('--c-projection', '#0072B2');
    var manualColor = cssVar('--c-manual', '#E69F00');
    var edgeColor = cssVar('--c-edge', '#0072B2');
    var gridColor = cssVar('--c-grid', '#dddddd');
    var axisColor = cssVar('--c-axis', '#444444');
    var innerFill = cssVar('--c-band-inner', 'rgba(0,114,178,0.18)');
    var outerFill = cssVar('--c-band-outer', 'rgba(0,114,178,0.08)');
    var outerHatch = cssVar('--c-band-hatch', 'rgba(0,114,178,0.35)');
    var lineWidth = projector ? 3 : 2;

    var data = [built.x];
    var uSeries = [{ label: 'Fecha' }];
    var keyIndex = {};

    built.series.forEach(function (series) {
      keyIndex[series.key] = uSeries.length;
      data.push(series.values);
      if (series.role === 'observed') {
        uSeries.push({
          label: 'Observado',
          stroke: observedColor,
          width: lineWidth,
          points: { show: true, size: projector ? 6 : 4, stroke: observedColor, fill: observedColor },
          spanGaps: false
        });
      } else if (series.role === 'manual') {
        uSeries.push({
          label: 'Manual',
          stroke: manualColor,
          width: lineWidth,
          dash: [3, 3],
          points: { show: true, size: projector ? 9 : 7, stroke: manualColor, fill: manualColor },
          spanGaps: false
        });
      } else if (series.role === 'projection') {
        uSeries.push({
          label: series.label,
          stroke: projectionColor,
          width: lineWidth,
          dash: [7, 4],
          points: { show: false },
          spanGaps: false
        });
      } else if (series.role === 'edge') {
        var dotted = series.edge === 'p10' || series.edge === 'p90';
        uSeries.push({
          label: '',
          stroke: edgeColor,
          width: 1,
          dash: dotted ? [2, 3] : null,
          points: { show: false },
          spanGaps: false
        });
      }
    });

    var bands = built.bands.map(function (band) {
      var fill;
      if (band.kind === 'outer') {
        fill = function () { return bandPattern(outerFill, outerHatch); };
      } else {
        fill = innerFill;
      }
      // uPlot fills from the first series' curve down to the scale minimum and
      // clips it with the region above the second series' curve, so the first
      // series must be the upper edge. Bands are stored low-to-high.
      return { series: [keyIndex[band.to], keyIndex[band.from]], fill: fill };
    });

    var tooltip = document.createElement('div');
    tooltip.className = 'chart-tooltip';
    tooltip.hidden = true;

    var opts = {
      width: container.clientWidth || 600,
      height: options.height || 260,
      legend: { show: false },
      cursor: { y: false, drag: { x: true, y: false }, points: { size: 6 } },
      scales: { x: { time: true }, y: { auto: true } },
      bands: bands,
      axes: [
        {
          stroke: axisColor,
          grid: { stroke: gridColor, width: 1 },
          ticks: { stroke: gridColor },
          font: '12px system-ui, -apple-system, sans-serif',
          values: dateValues
        },
        {
          stroke: axisColor,
          grid: { stroke: gridColor, width: 1 },
          ticks: { stroke: gridColor },
          font: '12px system-ui, -apple-system, sans-serif',
          size: 56,
          values: function (u, splits) {
            return splits.map(function (value) { return format.percent(value, 1); });
          }
        }
      ],
      series: uSeries,
      hooks: {
        setCursor: [function (u) {
          var index = u.cursor.idx;
          if (index === null || index === undefined) {
            tooltip.hidden = true;
            return;
          }
          var x = built.x[index];
          var rows = built.records.filter(function (record) { return record.x === x; });
          if (!rows.length) {
            tooltip.hidden = true;
            return;
          }
          renderTooltip(tooltip, rows, built.freq);
          tooltip.hidden = false;
          var left = u.bbox.left + u.cursor.left;
          var top = u.bbox.top + (u.cursor.top || 0);
          tooltip.style.left = Math.max(0, Math.min(left, u.width - 200)) + 'px';
          tooltip.style.top = Math.max(0, top) + 'px';
        }],
        setScale: [function (u, key) {
          if (key !== 'x' || !options.onScale) return;
          var min = u.scales.x.min;
          var max = u.scales.x.max;
          // uPlot also fires this hook while it recalculates a scale, when one
          // bound is momentarily undefined; propagating that would corrupt
          // the other panels' windows.
          if (!Macro.range.isValidRange(min, max)) return;
          options.onScale(min, max);
        }]
      }
    };

    var u = new root.uPlot(opts, data, container);
    u.root.style.position = 'relative';
    u.root.appendChild(tooltip);

    function resize() {
      if (container.clientWidth) {
        u.setSize({ width: container.clientWidth, height: options.height || 260 });
      }
    }
    if (typeof ResizeObserver !== 'undefined') {
      var observer = new ResizeObserver(resize);
      observer.observe(container);
    }

    return {
      u: u,
      built: built,
      destroy: function () {
        if (typeof ResizeObserver !== 'undefined' && observer) observer.disconnect();
        u.destroy();
      }
    };
  }

  Macro.chart = { createChart: createChart, bandPattern: bandPattern };
})(typeof window !== 'undefined' ? window : null);
