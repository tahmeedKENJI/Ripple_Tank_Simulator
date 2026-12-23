// Visual themes. The CSS side of a theme lives in css/style.css under
// body[data-theme=...]; everything drawn on canvases (tank, handles, scope,
// 3D) reads its colours from RT.theme, defined here.
//
// The Custom theme is generated from four user colours (background, panel,
// text, accent) by buildCustom(): it derives every canvas colour here and
// the CSS custom properties, which are set inline on <body>.
(function () {
  const FONT = '"Schibsted Grotesk", "Helvetica Neue", Arial, sans-serif';

  // ------------------------------------------------------------ colour maths

  const hexRgb = (hex) => {
    const v = parseInt(hex.slice(1), 16);
    return [(v >> 16) & 255, (v >> 8) & 255, v & 255];
  };
  const rgbHex = (c) => '#' + c.map((v) => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0')).join('');
  /** Blend a -> b by t (0..1). */
  const mix = (a, b, t) => { const p = hexRgb(a), q = hexRgb(b); return rgbHex(p.map((v, i) => v + (q[i] - v) * t)); };
  const rgba = (hex, a) => { const [r, g, b] = hexRgb(hex); return `rgba(${r},${g},${b},${a})`; };
  /** WCAG relative luminance. */
  const lum = (hex) => {
    const [r, g, b] = hexRgb(hex).map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  /** WCAG contrast ratio between two colours (1..21). */
  const contrast = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
  const gl3 = (hex) => hexRgb(hex).map((v) => +(v / 255).toFixed(3));

  // Source / receiver palettes for dark and light grounds (all >= 4.5:1).
  const PAL_DARK = {
    source: ['#ff8c42', '#ff5e5b', '#ffb347', '#e9c46a', '#f4a261'],
    receiver: ['#ffd166', '#ff6b9d', '#a78bfa', '#7cfc8a', '#ff9f43', '#f368e0', '#54a0ff', '#c8d6e5'],
  };
  const PAL_LIGHT = {
    source: ['#1b1917', '#c42b1c', '#7a1d12', '#4a4540', '#9c4316'],
    receiver: ['#1f4e8c', '#7a5200', '#2d6a4f', '#6b3fa0', '#0f6670', '#7a4b2a', '#4a4540', '#a3215a'],
  };

  RT.themes = {
    midnight: {
      label: 'Midnight',
      wave: { peak: '#00ffff', flat: '#008080', trough: '#000000' },
      palette: PAL_DARK,
      canvas: {
        bg: '#0b0f14',
        rim: '#52627a',
        sponge: 'rgba(255,255,255,0.16)',
        grip: 'rgba(200,215,230,0.6)',
        accent: '#22d3ee',
        accentLine: 'rgba(34,211,238,0.7)',
        accentInk: '#04161b',
        select: '#ffffff',
        hover: 'rgba(255,255,255,0.7)',
        handleFill: '#ffffff',
        handleStroke: '#0b0f14',
        halo: 'rgba(0,0,0,0.8)',
        haloWidth: 4,
        markerHalo: 'rgba(0,0,0,0.6)',
        ink: '#e8eef4',
        focus: 'rgba(255,255,255,0.4)',
        hatch: 'rgba(255,255,255,0.12)',
        nLabel: '#e8eef4',
        path: '#e8eef4',
        font: `600 12.5px ${FONT}`,
        materials: {
          reflective: { fill: '#cfd8e3', stroke: '#ffffff', shell: '#cfd8e3' },
          opaque: { fill: '#24242c', stroke: '#a3afbc', shell: '#24242c' },
          refractive: { fill: 'rgba(167, 139, 250, 0.22)', stroke: '#c4b5fd', shell: 'rgba(167,139,250,0.55)' },
        },
      },
      scope: {
        bg: '#121820', empty: '#a3afbc', grid: 'rgba(255,255,255,0.07)', tick: '#a3afbc',
        sel: '#0f2c35', lane: 'rgba(255,255,255,0.1)', zero: 'rgba(255,255,255,0.22)',
        sub: '#a3afbc', nameFont: `700 13px ${FONT}`, subFont: `12px ${FONT}`, line: 1.6,
      },
      gl: { clear: [0.043, 0.059, 0.078], wall: [0.8, 0.84, 0.89], opaque: [0.15, 0.15, 0.19], refr: [0.65, 0.55, 0.98], refrMix: 0.35, spec: 0.35 },
      swatch: { reflective: '#cfd8e3', opaque: '#a3afbc', refractive: '#c4b5fd' },
    },

    ivory: {
      label: 'White & Red',
      // Still water is paper-white; crests red, troughs ink, like a lit ripple tank.
      wave: { peak: '#c42b1c', flat: '#fbfaf8', trough: '#3b3633' },
      palette: PAL_LIGHT,
      canvas: {
        bg: '#e7e4df',
        rim: '#1b1917',
        sponge: 'rgba(27,25,23,0.28)',
        grip: 'rgba(27,25,23,0.6)',
        accent: '#c42b1c',
        accentLine: 'rgba(196,43,28,0.7)',
        accentInk: '#ffffff',
        select: '#1b1917',
        hover: 'rgba(27,25,23,0.6)',
        handleFill: '#ffffff',
        handleStroke: '#1b1917',
        halo: '#ffffff',
        haloWidth: 4,
        markerHalo: '#ffffff',
        ink: '#1b1917',
        focus: 'rgba(27,25,23,0.5)',
        hatch: 'rgba(255,255,255,0.2)',
        nLabel: '#1b1917',
        path: '#1b1917',
        font: `600 12.5px ${FONT}`,
        materials: {
          reflective: { fill: '#d6d1cb', stroke: '#1b1917', shell: '#2e2a27' },
          opaque: { fill: '#2e2a27', stroke: '#1b1917', shell: '#2e2a27' },
          refractive: { fill: 'rgba(255,255,255,0.45)', stroke: '#1b1917', shell: 'rgba(255,255,255,0.85)' },
        },
      },
      scope: {
        bg: '#ffffff', empty: '#57514b', grid: 'rgba(27,25,23,0.08)', tick: '#57514b',
        sel: '#fbe9e6', lane: 'rgba(27,25,23,0.12)', zero: 'rgba(27,25,23,0.3)',
        sub: '#57514b', nameFont: `700 13px ${FONT}`, subFont: `12px ${FONT}`, line: 1.6,
      },
      gl: { clear: [0.906, 0.894, 0.875], wall: [0.84, 0.82, 0.8], opaque: [0.18, 0.165, 0.153], refr: [1, 1, 1], refrMix: 0.4, spec: 0.22 },
      swatch: { reflective: '#756d65', opaque: '#2e2a27', refractive: '#a6534a' },
    },

    mono: {
      label: 'Black & White',
      // White & Red inverted: black where it was white, white where it was red.
      wave: { peak: '#ffffff', flat: '#000000', trough: '#6e6e6e' },
      palette: {
        source: ['#ffffff', '#d9d9d9', '#b3b3b3', '#e6e6e6', '#9e9e9e'],
        receiver: ['#ffffff', '#cccccc', '#a6a6a6', '#e0e0e0', '#bfbfbf', '#999999', '#f0f0f0', '#b8b8b8'],
      },
      canvas: {
        bg: '#1c1c1c',
        rim: '#f5f5f5',
        sponge: 'rgba(255,255,255,0.3)',
        grip: 'rgba(255,255,255,0.65)',
        accent: '#ffffff',
        accentLine: 'rgba(255,255,255,0.75)',
        accentInk: '#000000',
        select: '#ffffff',
        hover: 'rgba(255,255,255,0.65)',
        handleFill: '#000000',
        handleStroke: '#ffffff',
        halo: '#000000',
        haloWidth: 4,
        markerHalo: '#000000',
        ink: '#f5f5f5',
        focus: 'rgba(255,255,255,0.5)',
        hatch: 'rgba(255,255,255,0.22)',
        nLabel: '#ffffff',
        path: '#f5f5f5',
        font: `600 12.5px ${FONT}`,
        materials: {
          reflective: { fill: '#d9d9d9', stroke: '#ffffff', shell: '#d9d9d9' },
          opaque: { fill: '#262626', stroke: '#ffffff', shell: '#262626' },
          refractive: { fill: 'rgba(255,255,255,0.16)', stroke: '#ffffff', shell: 'rgba(255,255,255,0.6)' },
        },
      },
      scope: {
        bg: '#000000', empty: '#b5b5b5', grid: 'rgba(255,255,255,0.09)', tick: '#b5b5b5',
        sel: '#262626', lane: 'rgba(255,255,255,0.14)', zero: 'rgba(255,255,255,0.3)',
        sub: '#b5b5b5', nameFont: `700 13px ${FONT}`, subFont: `12px ${FONT}`, line: 1.6,
      },
      gl: { clear: [0.11, 0.11, 0.11], wall: [0.85, 0.85, 0.85], opaque: [0.15, 0.15, 0.15], refr: [1, 1, 1], refrMix: 0.3, spec: 0.3 },
      swatch: { reflective: '#d9d9d9', opaque: '#8c8c8c', refractive: '#ffffff' },
    },

    contrast: {
      label: 'High contrast',
      // Pure black ground, white text, yellow for state; vivid wave colours.
      wave: { peak: '#ffff00', flat: '#000000', trough: '#00ffff' },
      palette: {
        source: ['#ffff00', '#ff9900', '#ff66ff', '#ffffff', '#66ff66'],
        receiver: ['#00ffff', '#ffffff', '#66ff66', '#ff66ff', '#ff9900', '#ffff00', '#99ccff', '#ffcc99'],
      },
      canvas: {
        bg: '#000000',
        rim: '#ffffff',
        sponge: 'rgba(255,255,255,0.45)',
        grip: '#ffffff',
        accent: '#ffff00',
        accentLine: '#ffff00',
        accentInk: '#000000',
        select: '#ffffff',
        hover: '#ffff00',
        handleFill: '#ffff00',
        handleStroke: '#000000',
        halo: '#000000',
        haloWidth: 5,
        markerHalo: '#000000',
        ink: '#ffffff',
        focus: '#ffffff',
        hatch: 'rgba(255,255,255,0.35)',
        nLabel: '#ffffff',
        path: '#ffffff',
        font: `700 14px ${FONT}`,
        materials: {
          reflective: { fill: '#ffffff', stroke: '#ffffff', shell: '#ffffff' },
          opaque: { fill: '#333333', stroke: '#ffffff', shell: '#333333' },
          refractive: { fill: 'rgba(0,255,255,0.2)', stroke: '#00ffff', shell: '#00ffff' },
        },
      },
      scope: {
        bg: '#000000', empty: '#ffffff', grid: 'rgba(255,255,255,0.2)', tick: '#ffffff',
        sel: '#333300', lane: '#ffffff', zero: 'rgba(255,255,255,0.5)',
        sub: '#e6e6e6', nameFont: `700 14px ${FONT}`, subFont: `600 13px ${FONT}`, line: 2.2,
      },
      gl: { clear: [0, 0, 0], wall: [1, 1, 1], opaque: [0.2, 0.2, 0.2], refr: [0, 1, 1], refrMix: 0.35, spec: 0.4 },
      swatch: { reflective: '#ffffff', opaque: '#bfbfbf', refractive: '#00ffff' },
    },
  };

  // ---------------------------------------------------------------- custom

  const CUSTOM_DEFAULT = { bg: '#20242b', panel: '#2b3039', text: '#f2efe9', accent: '#ffa62b' };
  RT.customDefaults = { ...CUSTOM_DEFAULT };
  RT.customColors = { ...CUSTOM_DEFAULT };

  /** Pick black or white, whichever reads better on `hex`. */
  const inkOn = (hex) => (contrast(hex, '#000000') >= contrast(hex, '#ffffff') ? '#000000' : '#ffffff');

  /**
   * Derive a full theme (canvas side and CSS variables) from four colours.
   * Secondary text is pulled toward the text colour until it reaches 4.5:1.
   */
  function buildCustom(c) {
    const { bg, panel, text, accent } = c;
    const dark = lum(panel) < 0.3;
    const accentDim = mix(panel, accent, dark ? 0.2 : 0.12);
    // Secondary text must read on the panel and on selected rows (accentDim).
    const worst = (fg) => Math.min(contrast(fg, panel), contrast(fg, accentDim));
    let muted = mix(text, panel, 0.3);
    for (let t = 0.3; t > 0 && worst(muted) < 4.5; t -= 0.05) muted = mix(text, panel, Math.max(0, t - 0.05));
    const accentText = contrast(accent, accentDim) >= 4.5 ? accent : text;
    const onAccent = inkOn(accent);
    const line = mix(panel, text, 0.14);
    const lineStrong = mix(panel, text, 0.45);
    const css = {
      '--bg': bg, '--panel': panel, '--panel-2': mix(panel, text, 0.06),
      '--line': line, '--line-strong': lineStrong, '--text': text, '--muted': muted,
      '--accent': accent, '--accent-dim': accentDim, '--accent-text': accentText,
      '--accent-strong': mix(accent, onAccent, 0.15), '--on-accent': onAccent,
      '--active-bg': mix(panel, text, 0.12), '--danger': accentText, '--danger-dim': accentDim,
      '--overlay': rgba(panel, 0.96), '--ic': text, '--ic-src': accent, '--ic-rcv': muted,
      '--select-arrow': `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='9' height='6'%3E%3Cpath d='M.5.5l4 4.5 4-4.5' fill='none' stroke='%23${text.slice(1)}' stroke-width='1.4'/%3E%3C/svg%3E")`,
      'color-scheme': dark ? 'dark' : 'light',
    };
    const theme = {
      label: 'Custom',
      wave: { peak: accent, flat: panel, trough: text },
      palette: dark ? PAL_DARK : PAL_LIGHT,
      canvas: {
        bg, rim: text, sponge: rgba(text, 0.25), grip: rgba(text, 0.6),
        accent, accentLine: rgba(accent, 0.75), accentInk: onAccent,
        select: text, hover: rgba(text, 0.6), handleFill: panel, handleStroke: text,
        halo: panel, haloWidth: 4, markerHalo: panel, ink: text, focus: rgba(text, 0.5),
        hatch: rgba(text, 0.18), nLabel: text, path: text, font: `600 12.5px ${FONT}`,
        materials: {
          reflective: { fill: mix(panel, text, 0.75), stroke: text, shell: mix(panel, text, 0.75) },
          opaque: { fill: mix(panel, text, 0.2), stroke: text, shell: mix(panel, text, 0.2) },
          refractive: { fill: rgba(accent, 0.2), stroke: text, shell: rgba(accent, 0.6) },
        },
      },
      scope: {
        bg: panel, empty: muted, grid: rgba(text, 0.08), tick: muted, sel: accentDim,
        lane: rgba(text, 0.12), zero: rgba(text, 0.3), sub: muted,
        nameFont: `700 13px ${FONT}`, subFont: `12px ${FONT}`, line: 1.6,
      },
      gl: { clear: gl3(bg), wall: gl3(mix(panel, text, 0.75)), opaque: gl3(mix(panel, text, 0.2)), refr: gl3(accent), refrMix: 0.35, spec: 0.3 },
      swatch: { reflective: mix(panel, text, 0.75), opaque: muted, refractive: accent },
      css,
      // Contrast of the panel text, for the readout under the pickers.
      ratios: { text: contrast(text, panel), muted: contrast(muted, panel), accent: contrast(accentText, panel) },
    };
    return addPartial(theme);
  }

  RT.themes.custom = buildCustom(RT.customColors);

  /** Change the custom colours (any subset); re-applies if Custom is active. */
  RT.setCustomColors = (c) => {
    RT.customColors = { ...RT.customColors, ...c };
    RT.themes.custom = buildCustom(RT.customColors);
    if (RT.themeName === 'custom') RT.applyTheme('custom');
    return RT.themes.custom;
  };

  /** Colour with a given alpha ('#rrggbb' or 'rgba(...)'/'rgb(...)'). */
  function withAlpha(c, a) {
    if (c[0] === '#') { const [r, g, b] = hexRgb(c); return `rgba(${r}, ${g}, ${b}, ${a})`; }
    const m = c.match(/[\d.]+/g) || [0, 0, 0];
    return `rgba(${m[0]}, ${m[1]}, ${m[2]}, ${a})`;
  }

  /**
   * Partly reflective obstacles look like a see-through reflective one
   * (their outline is drawn dashed by the 2D view), in every theme.
   */
  function addPartial(t) {
    const r = t.canvas.materials.reflective;
    t.canvas.materials.partial = t.canvas.materials.partial || { fill: withAlpha(r.fill, 0.3), stroke: r.stroke, shell: withAlpha(r.shell, 0.6) };
    t.swatch.partial = t.swatch.partial || t.swatch.reflective;
    return t;
  }
  for (const t of Object.values(RT.themes)) addPartial(t);

  RT.theme = RT.themes.midnight;
  RT.themeName = 'midnight';

  /** Switch the active theme (CSS + canvas colours). Returns the theme. */
  RT.applyTheme = (name) => {
    if (!RT.themes[name]) name = 'midnight';
    RT.theme = RT.themes[name];
    RT.themeName = name;
    const body = document.body;
    body.dataset.theme = name;
    // Custom sets its CSS variables inline; every other theme clears them.
    for (const k of Object.keys(RT.themes.custom.css)) body.style.removeProperty(k);
    if (name === 'custom') for (const [k, v] of Object.entries(RT.theme.css)) body.style.setProperty(k, v);
    return RT.theme;
  };

  RT.colorMath = { mix, contrast, lum, hexRgb, rgbHex };
})();
