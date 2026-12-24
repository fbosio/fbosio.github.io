(function (root) {
  'use strict';

  /**
   * Export the visible window of the panels as consolidated CSV or JSON.
   */

  var COLUMNS = ['panel', 'kind', 'source', 'edition', 'period', 'value', 'p10', 'p25', 'p75', 'p90', 'n'];

  function escapeCsv(value) {
    if (value === null || value === undefined) return '';
    var text = String(value);
    if (/[",\n\r]/.test(text)) return '"' + text.replace(/"/g, '""') + '"';
    return text;
  }

  function exportRecord(record) {
    return {
      panel: record.panel,
      kind: record.kind,
      source: record.source,
      edition: record.edition,
      period: record.t,
      value: record.value,
      p10: record.p10,
      p25: record.p25,
      p75: record.p75,
      p90: record.p90,
      n: record.n
    };
  }

  function visible(records, xMin, xMax) {
    return records.filter(function (record) {
      if (xMin !== null && xMin !== undefined && record.x < xMin) return false;
      if (xMax !== null && xMax !== undefined && record.x > xMax) return false;
      return true;
    });
  }

  function toCsv(records) {
    var lines = [COLUMNS.join(',')];
    records.forEach(function (record) {
      var exported = exportRecord(record);
      lines.push(COLUMNS.map(function (column) {
        return escapeCsv(exported[column]);
      }).join(','));
    });
    return lines.join('\n') + '\n';
  }

  function toJson(records) {
    return JSON.stringify(records.map(exportRecord), null, 2) + '\n';
  }

  function download(filename, content, mime) {
    var blob = new Blob([content], { type: mime + ';charset=utf-8' });
    var url = URL.createObjectURL(blob);
    var link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }

  var api = {
    COLUMNS: COLUMNS,
    exportRecord: exportRecord,
    visible: visible,
    toCsv: toCsv,
    toJson: toJson,
    download: download
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (root) {
    root.Macro = root.Macro || {};
    root.Macro.export = api;
  }
})(typeof window !== 'undefined' ? window : null);
