(function (root) {
  'use strict';

  var Macro = root.Macro;

  document.addEventListener('DOMContentLoaded', function () {
    'use strict';

    var container = document.getElementById('paneles');
    var panels = [];
    var syncing = false;
    var initializing = true;
    var state = Macro.state.parse(root.location.hash);
    var storage = root.localStorage;

    var projectorInput = document.getElementById('projector');
    var storedProjector = null;
    try { storedProjector = storage.getItem('macro.projector'); } catch (error) { storedProjector = null; }
    var projector = state.projector || storedProjector === '1';
    document.documentElement.classList.toggle('projector', projector);
    if (projectorInput) projectorInput.checked = projector;

    function dateToSeconds(iso) {
      return Date.parse(iso + 'T00:00:00Z') / 1000;
    }

    function findPanel(key) {
      return panels.filter(function (panel) { return panel.key === key; })[0] || null;
    }

    function updateHash() {
      var anchor = panels.filter(function (panel) { return panel.chart; })[0];
      var windowRange = null;
      if (anchor) {
        var window = anchor.getWindow();
        if (window && isFinite(window.min) && isFinite(window.max)) {
          windowRange = {
            start: Macro.period.isoDate(window.min * 1000),
            end: Macro.period.isoDate(window.max * 1000)
          };
        }
      }
      var linked = {};
      panels.forEach(function (panel) { linked[panel.key] = panel.isLinked(); });
      var hash = Macro.state.serialize({
        window: windowRange,
        linked: linked,
        projector: document.documentElement.classList.contains('projector')
      });
      var base = root.location.pathname + root.location.search;
      root.history.replaceState(null, '', hash ? '#' + hash : base);
    }

    function handleScale(key, min, max) {
      if (initializing || syncing) return;
      if (!Macro.range.isValidRange(min, max)) return;
      var source = findPanel(key);
      if (source && !source.isLinked()) {
        updateHash();
        return;
      }
      syncing = true;
      try {
        panels.forEach(function (panel) {
          if (panel.key === key || !panel.isLinked()) return;
          panel.applyWindow(min, max);
        });
      } finally {
        syncing = false;
      }
      updateHash();
    }

    function applyAll(min, max) {
      if (!Macro.range.isValidRange(min, max)) return;
      syncing = true;
      try {
        panels.forEach(function (panel) { panel.applyWindow(min, max); });
      } finally {
        syncing = false;
      }
      updateHash();
    }

    function bounds() {
      var min = null;
      var max = null;
      panels.forEach(function (panel) {
        if (!panel.built) return;
        panel.built.x.forEach(function (value) {
          if (min === null || value < min) min = value;
          if (max === null || value > max) max = value;
        });
      });
      return { min: min, max: max };
    }

    function applyDefaultWindow() {
      var range = bounds();
      if (range.min === null) return;
      var january2017 = Date.UTC(2017, 0, 1) / 1000;
      applyAll(Math.min(range.min, january2017), range.max);
    }

    function rebuildAll() {
      syncing = true;
      try {
        panels.forEach(function (panel) { panel.rebuild(); });
      } finally {
        syncing = false;
      }
    }

    function wirePresets() {
      document.querySelectorAll('[data-preset]').forEach(function (button) {
        button.addEventListener('click', function () {
          var range = bounds();
          if (range.min === null) return;
          var preset = button.getAttribute('data-preset');
          var threshold = null;
          if (preset === '2') threshold = 2 * 365 * 86400;
          if (preset === '5') threshold = 5 * 365 * 86400;
          applyAll(threshold === null ? range.min : range.max - threshold, range.max);
        });
      });
    }

    function wireProjector() {
      if (!projectorInput) return;
      projectorInput.addEventListener('change', function () {
        var enabled = projectorInput.checked;
        document.documentElement.classList.toggle('projector', enabled);
        try { storage.setItem('macro.projector', enabled ? '1' : '0'); } catch (error) { /* ignore */ }
        rebuildAll();
        updateHash();
      });
    }

    function wireTheme() {
      if (!root.matchMedia) return;
      var media = root.matchMedia('(prefers-color-scheme: dark)');
      var onChange = function () { rebuildAll(); };
      if (media.addEventListener) media.addEventListener('change', onChange);
      else if (media.addListener) media.addListener(onChange);
    }

    function exportRecords() {
      var records = [];
      panels.forEach(function (panel) {
        if (!panel.built) return;
        var windowRange = panel.getWindow() || {};
        records = records.concat(
          Macro.export.visible(panel.built.records, windowRange.min, windowRange.max));
      });
      return records;
    }

    function wireExport() {
      document.querySelectorAll('[data-export]').forEach(function (button) {
        button.addEventListener('click', function () {
          var kind = button.getAttribute('data-export');
          var records = exportRecords();
          var content = kind === 'json' ?
            Macro.export.toJson(records) : Macro.export.toCsv(records);
          Macro.export.download('macro.' + kind, content,
            kind === 'json' ? 'application/json' : 'text/csv');
        });
      });
    }

    (async function boot() {
      for (var i = 0; i < Macro.panels.PANELS.length; i += 1) {
        var config = Macro.panels.PANELS[i];
        var panel = await Macro.panels.createTimeSeriesPanel(container, config, {
          onScale: handleScale
        });
        if (state.linked[config.key] !== undefined) panel.setLinked(state.linked[config.key]);
        panels.push(panel);
      }
      initializing = false;

      if (state.window) {
        applyAll(dateToSeconds(state.window.start), dateToSeconds(state.window.end));
      } else {
        applyDefaultWindow();
      }

      Macro.glossary.render(document.getElementById('glosario-lista'));
      Macro.glossary.init();

      wirePresets();
      wireProjector();
      wireTheme();
      wireExport();
    })();
  });
})(window);
