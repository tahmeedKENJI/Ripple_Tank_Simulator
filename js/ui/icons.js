// Line icons for the ribbon: 24 x 24 SVG paths drawn with currentColor, so
// they follow the theme's text and accent colours. RT.icons.fill() replaces
// every element with a data-icon attribute by its icon.
(function () {
  // Each entry is the inner SVG markup (paths, circles, ...).
  const P = {
    play: '<path d="M8 5.5v13l10.5-6.5z" fill="currentColor" stroke="none"/>',
    pause: '<rect x="7" y="5.5" width="3.5" height="13" rx="1" fill="currentColor" stroke="none"/><rect x="13.5" y="5.5" width="3.5" height="13" rx="1" fill="currentColor" stroke="none"/>',
    step: '<path d="M6 5.5v13l9-6.5z" fill="currentColor" stroke="none"/><path d="M17.5 5.5v13"/>',
    reset: '<path d="M4.5 12a7.5 7.5 0 1 0 2.2-5.3"/><path d="M4.5 4.5v4.2h4.2"/>',
    clear: '<path d="M5 7h14M9.5 7V5h5v2M7 7l.8 12h8.4L17 7"/><path d="M10.5 10.5v5.5M13.5 10.5v5.5"/>',
    grid: '<rect x="4" y="4" width="16" height="16" rx="1"/><path d="M9.3 4v16M14.7 4v16M4 9.3h16M4 14.7h16"/>',
    opacity: '<circle cx="12" cy="12" r="7.5"/><path d="M12 4.5a7.5 7.5 0 0 1 0 15z" fill="currentColor" stroke="none"/>',
    spacing: '<path d="M5 5v14M19 5v14M8 12h8"/><path d="M10.5 9.5L8 12l2.5 2.5M13.5 9.5L16 12l-2.5 2.5"/>',
    magnet: '<path d="M6 4.5v7a6 6 0 0 0 12 0v-7"/><path d="M6 8.5h3.5M14.5 8.5H18"/><path d="M9.5 4.5v7a2.5 2.5 0 0 0 5 0v-7"/>',
    angle: '<path d="M4.5 19.5h15M4.5 19.5L16 6"/><path d="M11 19.5a6.5 6.5 0 0 0-1.9-4.6"/>',
    angleStep: '<path d="M4.5 19.5h15M4.5 19.5l11.5-13.5"/><path d="M9 19.5a4.5 4.5 0 0 0-1.3-3.2M13.5 19.5a9 9 0 0 0-2.6-6.4"/>',
    wave: '<path d="M2.5 12c2.4-5.5 4.8-5.5 7.1 0s4.8 5.5 7.1 0 3.6-3.7 4.8-2.2"/><path d="M15.5 5.5h5v5" /><path d="M20.5 5.5l-4 4"/>',
    speed: '<path d="M4.2 16.5a8.5 8.5 0 1 1 15.6 0"/><path d="M12 13.5l4-5"/><circle cx="12" cy="13.5" r="1.4" fill="currentColor"/>',
    gain: '<circle cx="12" cy="12" r="3.5"/><path d="M12 3v2.5M12 18.5V21M3 12h2.5M18.5 12H21M5.6 5.6l1.8 1.8M16.6 16.6l1.8 1.8M5.6 18.4l1.8-1.8M16.6 7.4l1.8-1.8"/>',
    edgeAbsorb: '<rect x="3.5" y="3.5" width="17" height="17" rx="1" stroke-dasharray="2.6 2.4"/><path d="M8 12h8M13.5 9l3 3-3 3"/>',
    edgeReflect: '<rect x="3.5" y="3.5" width="17" height="17" rx="1"/><path d="M7.5 9.5l6 3.5-6 3.5" /><path d="M16.5 7v10"/>',
    tank: '<rect x="3.5" y="6" width="17" height="12" rx="1"/><path d="M3.5 21h17M3.5 19.8v2.4M20.5 19.8v2.4"/>',
    fit: '<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/><rect x="8" y="8" width="8" height="8" rx="1"/>',
  };

  const svg = (name) => `<svg class="svg-ic" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${P[name] || ''}</svg>`;

  /** Put the icon named by data-icon inside every such element under root. */
  function fill(root = document) {
    root.querySelectorAll('[data-icon]').forEach((el) => {
      if (el.dataset.iconDone === el.dataset.icon) return;
      el.innerHTML = svg(el.dataset.icon);
      el.dataset.iconDone = el.dataset.icon;
    });
  }

  /** Swap an element's icon (e.g. play / pause). */
  function set(el, name) {
    el.dataset.icon = name;
    fill(el.parentElement || document);
  }

  RT.icons = { svg, fill, set, names: Object.keys(P) };
})();
