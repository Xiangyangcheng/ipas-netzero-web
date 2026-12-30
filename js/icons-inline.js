/* ============================================================================
 * icons-inline.js
 * 零外部 CDN 內嵌 SVG Sprite 與輕量圖示渲染引擎（涵蓋全站 21 個 Lucide 圖示）
 * - 保留既有 data-lucide="..." HTML 屬性不需更動
 * - 提供 window.renderInlineIcons() 與向下相容之 window.lucide.createIcons()
 * ============================================================================ */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    var api = factory();
    root.renderInlineIcons = api.renderInlineIcons;
    root.IpasInlineIcons = api;
    root.lucide = { createIcons: api.renderInlineIcons };
  }
})(typeof window !== 'undefined' ? window : (typeof globalThis !== 'undefined' ? globalThis : this), function () {
  'use strict';

  var SVG_NS = 'http://www.w3.org/2000/svg';
  var XLINK_NS = 'http://www.w3.org/1999/xlink';
  var SPRITE_ID = 'ipas-inline-icon-sprite';

  var ICON_SHAPES = {
    'award': '<circle cx="12" cy="8" r="6"/><path d="M15.477 12.89 17 22l-5-3-5 3 1.523-9.11"/>',
    'book-open': '<path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"/><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/>',
    'calculator': '<rect width="16" height="20" x="4" y="2" rx="2"/><line x1="8" x2="16" y1="6" y2="6"/><line x1="16" x2="16" y1="14" y2="18"/><path d="M16 10h.01"/><path d="M12 10h.01"/><path d="M8 10h.01"/><path d="M12 14h.01"/><path d="M8 14h.01"/><path d="M12 18h.01"/><path d="M8 18h.01"/>',
    'calendar': '<path d="M8 2v4"/><path d="M16 2v4"/><rect width="18" height="18" x="3" y="4" rx="2"/><path d="M3 10h18"/>',
    'check-circle': '<path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><path d="m9 11 3 3L22 4"/>',
    'check-square': '<rect width="18" height="18" x="3" y="3" rx="2"/><path d="m9 12 2 2 4-4"/>',
    'chevron-right': '<path d="m9 18 6-6-6-6"/>',
    'circle': '<circle cx="12" cy="12" r="10"/>',
    'clipboard-check': '<rect width="8" height="4" x="8" y="2" rx="1" ry="1"/><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"/><path d="m9 14 2 2 4-4"/>',
    'clock': '<circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/>',
    'database': '<ellipse cx="12" cy="5" rx="9" ry="3"/><path d="M3 5v14a9 3 0 0 0 18 0V5"/><path d="M3 12a9 3 0 0 0 18 0"/>',
    'download': '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" x2="12" y1="15" y2="3"/>',
    'help-circle': '<circle cx="12" cy="12" r="10"/><path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3"/><path d="M12 17h.01"/>',
    'leaf': '<path d="M11 20A7 7 0 0 1 9.8 6.1C15.5 5 17 4.48 19 2c1 2 2 4.18 2 8 0 5.5-4.78 10-10 10Z"/><path d="M2 21c0-3 1.85-5.36 5.08-6C9.5 14.52 12 13 13 12"/>',
    'map': '<polygon points="3 6 9 3 15 6 21 3 21 18 15 21 9 18 3 21"/><line x1="9" x2="9" y1="3" y2="18"/><line x1="15" x2="15" y1="6" y2="21"/>',
    'menu': '<line x1="4" x2="20" y1="12" y2="12"/><line x1="4" x2="20" y1="6" y2="6"/><line x1="4" x2="20" y1="18" y2="18"/>',
    'play-circle': '<circle cx="12" cy="12" r="10"/><polygon points="10 8 16 12 10 16 10 8"/>',
    'refresh-cw': '<path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8"/><path d="M21 3v5h-5"/><path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16"/><path d="M8 16H3v5"/>',
    'sparkles': '<path d="m12 3-1.912 5.813a2 2 0 0 1-1.275 1.275L3 12l5.813 1.912a2 2 0 0 1 1.275 1.275L12 21l1.912-5.813a2 2 0 0 1 1.275-1.275L21 12l-5.813-1.912a2 2 0 0 1-1.275-1.275L12 3Z"/><path d="M5 3v4"/><path d="M19 17v4"/><path d="M3 5h4"/><path d="M17 19h4"/>',
    'target': '<circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="2"/>',
    'x': '<path d="M18 6 6 18"/><path d="m6 6 12 12"/>'
  };

  function ensureIconSprite() {
    if (typeof document === 'undefined' || !document.body) return null;
    var existing = document.getElementById(SPRITE_ID);
    if (existing) return existing;
    var wrapper = document.createElement('div');
    var keys = Object.keys(ICON_SHAPES);
    var symbols = [];
    for (var i = 0; i < keys.length; i++) {
      var name = keys[i];
      symbols.push('<symbol id="ipas-ic-' + name + '" viewBox="0 0 24 24">' + ICON_SHAPES[name] + '</symbol>');
    }
    wrapper.innerHTML = '<svg xmlns="' + SVG_NS + '" id="' + SPRITE_ID + '" aria-hidden="true" style="position:absolute;width:0;height:0;overflow:hidden"><defs>' + symbols.join('') + '</defs></svg>';
    var svgEl = wrapper.firstChild;
    if (svgEl) document.body.insertBefore(svgEl, document.body.firstChild);
    return svgEl;
  }

  function renderInlineIcons(rootEl) {
    if (typeof document === 'undefined') return 0;
    ensureIconSprite();
    var scope = (rootEl && typeof rootEl.querySelectorAll === 'function') ? rootEl : document;
    var nodes = scope.querySelectorAll('i[data-lucide]');
    var replaced = 0;
    for (var i = 0; i < nodes.length; i++) {
      var el = nodes[i];
      var name = String(el.getAttribute('data-lucide') || '').trim();
      if (!name || !Object.prototype.hasOwnProperty.call(ICON_SHAPES, name)) continue;
      var svg = document.createElementNS(SVG_NS, 'svg');
      svg.setAttribute('viewBox', '0 0 24 24');
      svg.setAttribute('fill', 'none');
      svg.setAttribute('stroke', 'currentColor');
      svg.setAttribute('stroke-width', '2');
      svg.setAttribute('stroke-linecap', 'round');
      svg.setAttribute('stroke-linejoin', 'round');
      svg.setAttribute('data-lucide', name);
      var cls = el.getAttribute('class');
      if (cls) svg.setAttribute('class', cls);
      var ariaLabel = el.getAttribute('aria-label');
      var ariaHidden = el.getAttribute('aria-hidden');
      if (ariaLabel) {
        svg.setAttribute('aria-label', ariaLabel);
        svg.setAttribute('role', 'img');
      } else {
        svg.setAttribute('aria-hidden', ariaHidden || 'true');
      }
      var useEl = document.createElementNS(SVG_NS, 'use');
      var ref = '#ipas-ic-' + name;
      useEl.setAttribute('href', ref);
      try { useEl.setAttributeNS(XLINK_NS, 'xlink:href', ref); } catch (e) {}
      svg.appendChild(useEl);
      if (el.parentNode) {
        el.parentNode.replaceChild(svg, el);
        replaced += 1;
      }
    }
    return replaced;
  }

  return {
    ICON_SHAPES: ICON_SHAPES,
    ICON_NAMES: Object.keys(ICON_SHAPES),
    SPRITE_ID: SPRITE_ID,
    ensureIconSprite: ensureIconSprite,
    renderInlineIcons: renderInlineIcons
  };
});
