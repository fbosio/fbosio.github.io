#!/usr/bin/env node
'use strict';

/**
 * Pipeline entry point.
 *
 *   node pipeline/run.cjs [--series gdp,unemployment,inflation]
 *                         [--dry-run] [--out-dir DIR] [--manual-dir DIR]
 *                         [--source-dir DIR] [--now ISO] [--skip-freshness]
 *                         [--check-freshness] [--validate-manual]
 *                         [--rem-url URL --rem-edition YYYY-MM --rem-published YYYY-MM-DD]
 *
 * Modes:
 *   (default)          fetch, parse, validate, write data files
 *   --dry-run          fetch, parse, validate, write nothing
 *   --check-freshness  re-check the published data files, no network
 *   --validate-manual  validate files under manual/, no network
 *
 * --source-dir reads stored source files instead of the network, which
 * makes a run reproducible and lets a parser fix be reprocessed offline.
 */

var fs = require('node:fs');
var path = require('node:path');
var seriesConfig = require('./lib/series');
var build = require('./lib/build');
var validate = require('./lib/validate');
var write = require('./lib/write');
var derive = require('./lib/derive');
var fetchLib = require('./lib/fetch');
var datos = require('./lib/parse/datos');
var cpi = require('./lib/parse/indec-cpi');
var remParser = require('./lib/parse/rem');
var remPage = require('./lib/parse/rem-page');

var APP_DIR = path.resolve(__dirname, '..');
var ALL_SERIES = ['gdp', 'unemployment', 'inflation'];

/**
 * @param {string[]} argv
 * @returns {object}
 */
function parseArgs(argv) {
  var options = { series: [], dryRun: false };
  for (var i = 0; i < argv.length; i += 1) {
    var arg = argv[i];
    if (arg === '--dry-run') {
      options.dryRun = true;
    } else if (arg === '--skip-freshness') {
      options.skipFreshness = true;
    } else if (arg === '--check-freshness') {
      options.checkFreshness = true;
    } else if (arg === '--validate-manual') {
      options.validateManual = true;
    } else if (arg === '--series') {
      options.series = options.series.concat(String(argv[++i]).split(','));
    } else if (arg === '--out-dir') {
      options.outDir = argv[++i];
    } else if (arg === '--manual-dir') {
      options.manualDir = argv[++i];
    } else if (arg === '--source-dir') {
      options.sourceDir = argv[++i];
    } else if (arg === '--now') {
      options.now = new Date(argv[++i]);
    } else if (arg === '--rem-url') {
      options.remUrl = argv[++i];
    } else if (arg === '--rem-edition') {
      options.remEdition = argv[++i];
    } else if (arg === '--rem-published') {
      options.remPublished = argv[++i];
    } else {
      throw new Error('unknown argument: ' + arg);
    }
  }
  if (options.series.length === 0) options.series = ALL_SERIES.slice();
  return options;
}

/**
 * @param {string} key
 * @param {object} options
 * @returns {Promise<{text?: string, buffer?: Buffer}>}
 */
async function loadObserved(key, options) {
  var config = seriesConfig[key];
  if (options.sourceDir) {
    if (key === 'inflation') {
      return { buffer: fs.readFileSync(path.join(options.sourceDir, 'indec-cpi.csv')) };
    }
    var name = key === 'gdp' ? 'datos-gdp.json' : 'datos-unemployment.json';
    return { text: fs.readFileSync(path.join(options.sourceDir, name), 'utf8') };
  }
  var downloaded = await fetchLib.download(config.url);
  if (key === 'inflation') return { buffer: downloaded.buffer };
  return { text: downloaded.buffer.toString('utf8') };
}

/**
 * @param {object} options
 * @returns {Promise<{buffer: Buffer, meta: object, parsed: object}>}
 */
async function loadRem(options) {
  var buffered = null;
  var meta = null;
  if (options.sourceDir) {
    buffered = fs.readFileSync(path.join(options.sourceDir, 'rem-2026-10.xlsx'));
    var html = fs.readFileSync(path.join(options.sourceDir, 'rem-page-2026-10.html'), 'utf8');
    meta = remPage.findRemFile(html, seriesConfig.rem.pageUrl);
  } else if (options.remUrl) {
    if (!options.remEdition || !options.remPublished) {
      throw new Error('--rem-url requires --rem-edition and --rem-published');
    }
    buffered = (await fetchLib.download(options.remUrl)).buffer;
    meta = {
      edition: options.remEdition,
      published: options.remPublished,
      url: options.remUrl,
      ref: remPage.basename(options.remUrl)
    };
  } else {
    var page = await fetchLib.download(seriesConfig.rem.pageUrl);
    meta = remPage.findRemFile(page.buffer.toString('utf8'), seriesConfig.rem.pageUrl);
    buffered = (await fetchLib.download(meta.url)).buffer;
  }
  if (options.remEdition) meta.edition = options.remEdition;
  if (options.remPublished) meta.published = options.remPublished;
  return { buffer: buffered, meta: meta, parsed: remParser.parseRemWorkbook(buffered) };
}

/**
 * Read and validate a manual file, if present.
 * @param {string} key
 * @param {string} manualDir
 * @param {object} config
 * @returns {Array<object>}
 */
function loadManual(key, manualDir, config) {
  var manualPath = path.join(manualDir, config.fileId + '.json');
  if (!fs.existsSync(manualPath)) return [];
  var manualFile = write.readJson(manualPath);
  var result = validate.validateFile(manualFile, { domain: config.domain });
  if (!result.ok) {
    throw new Error('manual file invalid for ' + key + ': ' + result.errors.join('; '));
  }
  return manualFile.datasets;
}

/**
 * Build, validate and write one series.
 * @param {string} key
 * @param {{text?: string, buffer?: Buffer}} observedSource
 * @param {{parsed: object, meta: object}} rem
 * @param {object} options
 * @returns {object}
 */
function processSeries(key, observedSource, rem, options) {
  var config = seriesConfig[key];
  var observed;
  if (key === 'gdp') {
    observed = {
      source: config.sourceName,
      ref: config.ref,
      points: derive.quarterOnQuarterChange(datos.parseDatosSeries(observedSource.text).points)
    };
  } else if (key === 'unemployment') {
    observed = {
      source: config.sourceName,
      ref: config.ref,
      points: derive.fractionToPercent(datos.parseDatosSeries(observedSource.text).points)
    };
  } else if (key === 'inflation') {
    observed = {
      source: config.sourceName,
      ref: config.ref,
      points: cpi.parseIndecCpi(observedSource.buffer)
    };
  } else {
    throw new Error('unknown series: ' + key);
  }

  var projections = [{
    kind: 'projection',
    source: 'REM',
    edition: rem.meta.edition,
    published: rem.meta.published,
    ref: rem.meta.ref,
    points: rem.parsed[key]
  }];
  var manualDatasets = loadManual(key, options.manualDir, config);
  var outFile = path.join(options.outDir, key + '.json');
  var previous = fs.existsSync(outFile) ? write.readJson(outFile) : null;

  var file = build.buildDataFile({
    series: config,
    observed: observed,
    projections: projections,
    manualDatasets: manualDatasets,
    previous: previous,
    updated: options.now.toISOString()
  });

  var validation = validate.validateFile(file, { previousFile: previous, domain: config.domain });
  var freshness = validate.checkFreshness(file, options.now, {
    observedDays: config.freshnessLimitDays,
    projectionDays: seriesConfig.rem.freshnessLimitDays
  });
  var result = {
    series: key,
    ok: validation.ok && (options.skipFreshness ? true : freshness.ok),
    validationOk: validation.ok,
    freshnessOk: freshness.ok,
    changed: false,
    errors: validation.errors,
    freshnessErrors: freshness.errors,
    ages: freshness.ages
  };
  if (!validation.ok) return result; // keep the previous published file
  if (!options.dryRun) {
    var written = write.writeIfChanged(outFile, file, previous);
    result.changed = written.changed;
  }
  return result;
}

/**
 * Re-check freshness of already written data files (no network).
 * @param {string} outDir
 * @param {Date} now
 * @returns {{ok: boolean, results: object[]}}
 */
function checkFreshnessOnly(outDir, now) {
  var results = ALL_SERIES.map(function (key) {
    var config = seriesConfig[key];
    var filePath = path.join(outDir, key + '.json');
    if (!fs.existsSync(filePath)) {
      return { series: key, ok: false, errors: ['missing data file: ' + filePath], ages: {} };
    }
    var file = write.readJson(filePath);
    var validation = validate.validateFile(file, { domain: config.domain });
    var freshness = validate.checkFreshness(file, now, {
      observedDays: config.freshnessLimitDays,
      projectionDays: seriesConfig.rem.freshnessLimitDays
    });
    return {
      series: key,
      ok: validation.ok && freshness.ok,
      errors: validation.errors,
      freshnessErrors: freshness.errors,
      ages: freshness.ages
    };
  });
  return { ok: results.every(function (result) { return result.ok; }), results: results };
}

/**
 * Validate every file under manual/ (no network).
 * @param {string} manualDir
 * @returns {{ok: boolean, results: object[]}}
 */
function validateManual(manualDir) {
  if (!fs.existsSync(manualDir)) {
    return { ok: true, results: [{ file: null, ok: true, errors: [], note: 'no manual directory' }] };
  }
  var names = fs.readdirSync(manualDir).filter(function (name) {
    return /\.json$/.test(name);
  });
  if (names.length === 0) {
    return { ok: true, results: [{ file: null, ok: true, errors: [], note: 'no manual files' }] };
  }
  var byFileId = {};
  ALL_SERIES.forEach(function (key) {
    byFileId[seriesConfig[key].fileId] = key;
  });
  var results = names.map(function (name) {
    var file;
    try {
      file = write.readJson(path.join(manualDir, name));
    } catch (error) {
      return { file: name, ok: false, errors: ['invalid JSON: ' + error.message] };
    }
    var key = byFileId[file.id];
    if (!key) {
      return { file: name, ok: false, errors: ['unknown series id: ' + file.id] };
    }
    var config = seriesConfig[key];
    var errors = validate.validateFile(file, { domain: config.domain }).errors.slice();
    if (path.basename(name, '.json') !== config.fileId) {
      errors.push('file must be named ' + config.fileId + '.json');
    }
    var hasManual = (file.datasets || []).some(function (dataset) {
      return dataset.source === 'manual';
    });
    if (!hasManual) errors.push('manual file must contain a dataset with source "manual"');
    return { file: name, ok: errors.length === 0, errors: errors };
  });
  return { ok: results.every(function (result) { return result.ok; }), results: results };
}

/**
 * Run the pipeline.
 * @param {object} [options]
 * @returns {Promise<{ok: boolean, results: object[]}>}
 */
async function run(options) {
  options = options || {};
  var now = options.now instanceof Date ? options.now : new Date();
  var outDir = options.outDir || path.join(APP_DIR, 'data');
  var manualDir = options.manualDir || path.join(APP_DIR, 'manual');

  if (options.checkFreshness) return checkFreshnessOnly(outDir, now);
  if (options.validateManual) return validateManual(manualDir);

  var seriesList = options.series && options.series.length ? options.series : ALL_SERIES.slice();
  var runOptions = {
    now: now,
    dryRun: !!options.dryRun,
    skipFreshness: !!options.skipFreshness,
    outDir: outDir,
    manualDir: manualDir,
    sourceDir: options.sourceDir || null
  };
  var rem = null;
  var results = [];
  for (var i = 0; i < seriesList.length; i += 1) {
    var key = seriesList[i];
    if (!seriesConfig[key]) throw new Error('unknown series: ' + key);
    var observedSource = await loadObserved(key, runOptions);
    if (!rem) {
      rem = await loadRem({
        sourceDir: runOptions.sourceDir,
        remUrl: options.remUrl,
        remEdition: options.remEdition,
        remPublished: options.remPublished
      });
    }
    results.push(processSeries(key, observedSource, rem, runOptions));
  }
  return {
    ok: results.every(function (result) { return result.ok; }),
    results: results
  };
}

function main() {
  var options = parseArgs(process.argv.slice(2));
  run(options).then(function (result) {
    console.log(JSON.stringify(result, null, 2));
    process.exit(result.ok ? 0 : 1);
  }).catch(function (error) {
    console.error(error.stack || String(error));
    process.exit(2);
  });
}

if (require.main === module) main();

module.exports = {
  run: run,
  parseArgs: parseArgs,
  main: main,
  checkFreshnessOnly: checkFreshnessOnly,
  validateManual: validateManual,
  ALL_SERIES: ALL_SERIES
};
