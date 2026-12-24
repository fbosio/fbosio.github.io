(function (root) {
  'use strict';

  /**
   * Single glossary module. Every acronym in the interface is an <abbr>
   * with a data-term attribute; the same terms fill the glossary panel.
   */

  var TERMS = [
    { id: 'pbi-real', abbr: 'PBI real', expansion: 'Producto Bruto Interno a precios constantes', definition: 'Valor de los bienes y servicios finales producidos en un período que descuenta el efecto de la inflación.', source: 'INDEC' },
    { id: 'tasa-desocupacion', abbr: 'Desocupación', expansion: '', definition: 'Personas sin trabajo como porcentaje de la Población Económicamente Activa (PEA), conformada por todas las personas ocupadas y desocupadas que lo buscan activamente.', source: 'INDEC' },
    { id: 'ipc', abbr: 'IPC', expansion: 'Índice de Precios al Consumidor', definition: 'Mide la evolución de los precios de un conjunto de bienes y servicios representativo del consumo de los hogares urbanos.', source: 'INDEC' },
    { id: 'eph', abbr: 'EPH', expansion: 'Encuesta Permanente de Hogares', definition: 'Encuesta continua de hogares urbanos que provee las estadísticas del mercado de trabajo.', source: 'INDEC' },
    { id: 'rem', abbr: 'REM', expansion: 'Relevamiento de Expectativas de Mercado', definition: 'Encuesta de especialistas que releva pronósticos macroeconómicos; sus pronósticos no son proyecciones del BCRA. Resume las respuestas con la mediana (valor que deja la mitad por debajo y la mitad por encima) y con los percentiles 25, 75, 10 y 90, que delimitan el 50% y el 80% central.', source: 'BCRA' },
    { id: 'n', abbr: 'n', expansion: 'Cantidad de respuestas', definition: 'Número de respuestas que respaldan un pronóstico.', source: 'BCRA' },
    { id: 'indec', abbr: 'INDEC', expansion: 'Instituto Nacional de Estadística y Censos', definition: 'Organismo público que produce las estadísticas oficiales de la República Argentina.', source: 'INDEC' },
    { id: 'bcra', abbr: 'BCRA', expansion: 'Banco Central de la República Argentina', definition: 'Autoridad monetaria nacional; publica el REM.', source: 'BCRA' }
  ];

  var BY_ID = {};
  TERMS.forEach(function (term) { BY_ID[term.id] = term; });

  function createPopover() {
    var popover = document.createElement('div');
    popover.className = 'macro-popover';
    popover.setAttribute('role', 'tooltip');
    popover.hidden = true;
    document.body.appendChild(popover);
    return popover;
  }

  function positionPopover(popover, anchor) {
    var rect = anchor.getBoundingClientRect();
    popover.style.left = '0px';
    popover.style.top = '0px';
    var width = popover.offsetWidth;
    var left = Math.min(
      Math.max(8, rect.left + window.pageXOffset),
      window.pageXOffset + document.documentElement.clientWidth - width - 8
    );
    popover.style.left = left + 'px';
    popover.style.top = (rect.bottom + window.pageYOffset + 6) + 'px';
  }

  function show(popover, anchor) {
    var term = BY_ID[anchor.getAttribute('data-term')];
    if (!term) return;
    popover.textContent = '';
    var expansion = document.createElement('strong');
    expansion.textContent = term.expansion;
    var definition = document.createElement('span');
    definition.textContent = term.definition;
    var source = document.createElement('small');
    source.textContent = 'Fuente: ' + term.source;
    popover.appendChild(expansion);
    popover.appendChild(definition);
    popover.appendChild(source);
    popover.hidden = false;
    positionPopover(popover, anchor);
    anchor.setAttribute('aria-expanded', 'true');
  }

  function hide(popover, anchor) {
    popover.hidden = true;
    if (anchor) anchor.setAttribute('aria-expanded', 'false');
  }

  /**
   * Wire hover, focus, tap and Escape for all glossary abbreviations.
   */
  function init() {
    var popover = createPopover();
    var current = null;

    document.querySelectorAll('[data-term]').forEach(function (element) {
      element.setAttribute('tabindex', '0');
      element.setAttribute('aria-expanded', 'false');
    });

    document.addEventListener('mouseover', function (event) {
      var anchor = event.target.closest('[data-term]');
      if (!anchor) return;
      current = anchor;
      show(popover, anchor);
    });

    document.addEventListener('mouseout', function (event) {
      var anchor = event.target.closest('[data-term]');
      if (!anchor) return;
      hide(popover, anchor);
      current = null;
    });

    document.addEventListener('focusin', function (event) {
      var anchor = event.target.closest('[data-term]');
      if (!anchor) return;
      current = anchor;
      show(popover, anchor);
    });

    document.addEventListener('focusout', function (event) {
      var anchor = event.target.closest('[data-term]');
      if (!anchor) return;
      hide(popover, anchor);
      current = null;
    });

    document.addEventListener('click', function (event) {
      var anchor = event.target.closest('[data-term]');
      if (anchor) {
        current = anchor;
        show(popover, anchor);
        return;
      }
      if (!event.target.closest('.macro-popover')) hide(popover, current);
    });

    document.addEventListener('keydown', function (event) {
      if (event.key === 'Escape') hide(popover, current);
    });

    window.addEventListener('resize', function () {
      if (current && !popover.hidden) positionPopover(popover, current);
    });
  }

  function render(container) {
    if (!container) return;
    container.textContent = '';
    TERMS.forEach(function (term) {
      var wrapper = document.createElement('div');
      wrapper.className = 'glossary-entry';
      var abbreviation = document.createElement('dt');
      var abbr = document.createElement('abbr');
      abbr.setAttribute('data-term', term.id);
      abbr.textContent = term.abbr;
      abbreviation.appendChild(abbr);
      if (term.expansion && term.expansion.toLowerCase() !== term.abbr.toLowerCase()) {
        var expansion = document.createElement('span');
        expansion.textContent = ' — ' + term.expansion;
        abbreviation.appendChild(expansion);
      }
      var definition = document.createElement('dd');
      definition.textContent = term.definition;
      wrapper.appendChild(abbreviation);
      wrapper.appendChild(definition);
      container.appendChild(wrapper);
    });
  }

  var api = { TERMS: TERMS, init: init, render: render };

  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (root) {
    root.Macro = root.Macro || {};
    root.Macro.glossary = api;
  }
})(typeof window !== 'undefined' ? window : null);
