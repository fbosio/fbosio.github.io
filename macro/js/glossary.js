(function (root) {
  'use strict';

  /**
   * Single glossary module. Every acronym in the interface is an <abbr>
   * with a data-term attribute; the same terms fill the glossary panel.
   */

  var TERMS = [
    { id: 'pbi', abbr: 'PBI', expansion: 'Producto Bruto Interno', definition: 'Valor de los bienes y servicios finales producidos en un período.', source: 'INDEC' },
    { id: 'pbi-real', abbr: 'PBI real', expansion: 'PBI a precios constantes', definition: 'PBI medido a precios constantes, que descuenta el efecto de la inflación.', source: 'INDEC' },
    { id: 'desestacionalizado', abbr: 'desestacionalizado', expansion: 'Serie desestacionalizada', definition: 'Serie a la que se le quitan los efectos estacionales para poder comparar trimestres consecutivos.', source: 'INDEC' },
    { id: 'ipc', abbr: 'IPC', expansion: 'Índice de Precios al Consumidor', definition: 'Mide la evolución de los precios de un conjunto de bienes y servicios representativo del consumo de los hogares urbanos.', source: 'INDEC' },
    { id: 'eph', abbr: 'EPH', expansion: 'Encuesta Permanente de Hogares', definition: 'Encuesta continua de hogares urbanos que provee las estadísticas del mercado de trabajo.', source: 'INDEC' },
    { id: 'pea', abbr: 'PEA', expansion: 'Población Económicamente Activa', definition: 'Personas ocupadas o, sin trabajo, que lo buscan activamente; ocupados más desocupados.', source: 'INDEC' },
    { id: 'tasa-desocupacion', abbr: 'tasa de desocupación', expansion: 'Tasa de desocupación', definition: 'Desocupados como porcentaje de la PEA.', source: 'INDEC' },
    { id: 'rem', abbr: 'REM', expansion: 'Relevamiento de Expectativas de Mercado', definition: 'Encuesta de especialistas que releva pronósticos macroeconómicos. Sus pronósticos no son proyecciones del BCRA.', source: 'BCRA' },
    { id: 'mediana', abbr: 'mediana', expansion: 'Mediana', definition: 'Valor que deja la mitad de las respuestas por debajo y la mitad por encima.', source: 'BCRA' },
    { id: 'percentil', abbr: 'percentil', expansion: 'Percentil', definition: 'Valor por debajo del cual queda un porcentaje dado de las respuestas.', source: 'BCRA' },
    { id: 'rango-intercuartil', abbr: 'rango intercuartil', expansion: 'Rango intercuartil', definition: 'Distancia entre el percentil 25 y el percentil 75; contiene el 50% central de las respuestas.', source: 'BCRA' },
    { id: 'n', abbr: 'n', expansion: 'Cantidad de participantes', definition: 'Número de respuestas que respaldan un pronóstico.', source: 'BCRA' },
    { id: 'pp', abbr: 'p.p.', expansion: 'puntos porcentuales', definition: 'Diferencia entre dos porcentajes.', source: '—' },
    { id: 'indec', abbr: 'INDEC', expansion: 'Instituto Nacional de Estadística y Censos', definition: 'Organismo nacional de estadística de la República Argentina.', source: 'INDEC' },
    { id: 'bcra', abbr: 'BCRA', expansion: 'Banco Central de la República Argentina', definition: 'Banco central de la República Argentina.', source: 'BCRA' }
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
      var expansion = document.createElement('span');
      expansion.textContent = ' — ' + term.expansion;
      abbreviation.appendChild(expansion);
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
