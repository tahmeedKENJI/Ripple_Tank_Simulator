// Ready-made tank layouts. Each sets its own tank size (W x H, in mm) and
// returns a fresh list of objects laid out for that size.
(function () {
  const C = (...a) => RT.objects.create(...a);
  // Doppler presets give speeds as Mach numbers so they keep their meaning
  // at any wave speed (Tank panel): M(0.4) is 0.4 x the current wave speed.
  const M = (mach) => Math.round(mach * RT.const.C_CELLS);
  // Far-field presets give wavelengths: F(12) is the frequency (to 0.5 Hz)
  // of a 12 mm wave at the current wave speed.
  const F = (lambda) => Math.round((2 * RT.const.C_CELLS) / lambda) / 2;
  const LAM = 12;
  /** N sources on a straight vertical line centred on (cx, cy), spacing d (pivot at the top). */
  const lineArray = (cx, cy, N, d, opts = {}) =>
    C('curvesrc', cx, cy - ((N - 1) * d) / 2, { shape: 'line', pts: [[0, 0], [0, (N - 1) * d]], elements: N, freq: F(LAM), ...opts });
  /** A ring of receivers of radius r around (cx, cy), shown as an image (angle x time). */
  const ringRx = (cx, cy, r, N = 36) => C('curverx', cx + r, cy, { shape: 'circle', r, elements: N, display: 'image' });

  RT.presets = {
    'double-slit': {
      label: 'Double slit',
      tank: [400, 250],
      build: (W, H) => {
        const mid = H / 2;
        const gap = 10;
        const slitY = [mid - 20, mid + 20];
        const top = slitY[0] - gap / 2, mid0 = slitY[0] + gap / 2, mid1 = slitY[1] - gap / 2, bot = slitY[1] + gap / 2;
        const seg = (y0, y1) => C('line', 150, (y0 + y1) / 2, { length: y1 - y0, thickness: 4, angleDeg: 90 });
        return [
          C('linesrc', 70, mid, { span: 'full', freq: 20 }),
          seg(-20, top), seg(mid0, mid1), seg(bot, H + 20),
          C('receiver', 300, mid),
          // A vertical receiver array across the fringes: its image shows the pattern.
          C('rxarray', 340, mid, { length: 190, elements: 32, display: 'image' }),
        ];
      },
    },
    'two-sources': {
      label: 'Two-source interference',
      tank: [400, 250],
      build: (W, H) => [
        C('point', 110, H / 2 - 20, { freq: 15 }),
        C('point', 110, H / 2 + 20, { freq: 15 }),
        C('receiver', 300, H / 2),
        C('receiver', 300, H / 2 + 30),
      ],
    },
    'plane-refraction': {
      label: 'Plane-wave refraction (Snell)',
      tank: [520, 320],
      build: (W, H) => [
        C('linesrc', 70, H / 2, { span: 'full', freq: 15 }),
        C('box', 340, H / 2, { w: 160, h: 520, material: 'refractive', n: 1.6, angleDeg: 25 }),
        C('receiver', 200, H / 2),
        C('receiver', 400, H / 2),
      ],
    },
    headlight: {
      label: 'Parabolic headlight',
      tank: [400, 250],
      build: (W, H) => [
        C('headlight', 80, H / 2, { freq: 20, focal: 10, aperture: 90 }),
        C('receiver', 300, H / 2),
        C('receiver', 300, H / 2 + 70),
      ],
    },
    lens: {
      label: 'Lens focusing',
      tank: [400, 250],
      build: (W, H) => [
        C('linesrc', 60, H / 2, { span: 'full', freq: 20 }),
        C('lens', 155, H / 2, { aperture: 150, thickness: 44, material: 'refractive', n: 1.5 }),
        C('receiver', 285, H / 2),
        C('receiver', 285, H / 2 + 30),
      ],
    },
    mirror: {
      label: 'Parabolic mirror',
      tank: [400, 250],
      build: (W, H) => [
        C('linesrc', 60, H / 2, { length: 190, freq: 20 }),
        C('parabola', 345, H / 2, { focal: 40, aperture: 170, thickness: 4, angleDeg: 180 }),
        C('receiver', 305, H / 2),
        C('receiver', 230, H / 2),
      ],
    },
    laser: {
      label: 'Laser through a glass block',
      tank: [520, 320],
      build: (W, H) => [
        // A tilted beam refracts into a slab (n = 1.5), bends toward the
        // normal, and leaves parallel to where it came in, shifted sideways.
        C('laser', 70, 245, { freq: 30, width: 50, angleDeg: -25 }),
        C('box', 290, H / 2, { w: 110, h: 420, material: 'refractive', n: 1.5 }),
        C('receiver', 440, 70),
        C('rxarray', 450, 95, { length: 170, elements: 24, display: 'image', angleDeg: -25 }),
      ],
    },
    'phased-array': {
      label: 'Phased array (steered)',
      tank: [400, 250],
      build: (W, H) => [
        C('array', 90, H / 2, { length: 120, elements: 13, steer: 25, freq: 15 }),
        C('receiver', 300, H / 2),
        // Arrival times across this array show the steered wavefront's tilt.
        C('rxarray', 320, H / 2, { length: 160, elements: 12, display: 'stacked' }),
      ],
    },
    sandbox: {
      label: 'Obstacle sandbox',
      tank: [400, 250],
      build: (W, H) => [
        C('point', 70, H / 2, { freq: 18 }),
        C('box', 180, H / 2 - 55, { w: 40, h: 50, material: 'opaque' }),
        C('circle', 190, H / 2 + 50, { r: 24, material: 'reflective' }),
        C('box', 290, H / 2, { w: 50, h: 90, material: 'refractive', n: 1.8, angleDeg: 20 }),
        C('receiver', 350, H / 2 - 60),
        C('receiver', 350, H / 2 + 60),
      ],
    },
    fdm: {
      label: 'Multi-tone (FDM)',
      tank: [400, 250],
      build: (W, H) => [
        // One plane wave carrying three tones through a double slit: each tone
        // makes its own fringe spacing; the receiver array shows the mix.
        C('linesrc', 60, H / 2, { span: 'full', freq: 12, amp: 0.8, tones: [{ freq: 20, amp: 0.6, phase: 0 }, { freq: 30, amp: 0.4, phase: 0 }] }),
        C('line', 140, (H / 2 - 18 - 5 - 20) / 2, { length: H / 2 - 18 - 5 + 20, thickness: 4, angleDeg: 90 }),
        C('line', 140, H / 2, { length: 26, thickness: 4, angleDeg: 90 }),
        C('line', 140, (H / 2 + 18 + 5 + H + 20) / 2, { length: H / 2 - 18 - 5 + 20, thickness: 4, angleDeg: 90 }),
        C('receiver', 300, H / 2),
        C('rxarray', 330, H / 2, { length: 180, elements: 24, display: 'image' }),
      ],
    },
    empty: { label: 'Empty tank (keep size)', build: () => [] },

    // ---------------------------------------------------- Doppler Zone
    // `ws: 'doppler'` lists a preset in the Doppler Zone's menu instead.
    'doppler-pass': {
      ws: 'doppler',
      label: 'Passing source',
      tank: [600, 320],
      build: (W, H) => [
        // A 20 Hz source at Mach 0.4 sweeps left to right. R1 ahead hears a
        // higher pitch (about 33 Hz), R2 behind a lower one (about 14 Hz).
        C('path', W / 2, H / 2, { shape: 'line', pts: [[-200, 0], [200, 0]], carries: 'source', freq: 20, speed: M(0.4) }),
        C('receiver', W - 40, H / 2),
        C('receiver', 40, H / 2),
      ],
    },
    'doppler-mach': {
      ws: 'doppler',
      label: 'Supersonic source (Mach cone)',
      tank: [700, 320],
      build: (W, H) => [
        // Faster than the waves (Mach 1.5): the wavefronts pile up into a cone.
        C('path', W / 2, H / 2, { shape: 'line', pts: [[-280, 0], [280, 0]], carries: 'source', freq: 15, speed: M(1.5) }),
        C('receiver', W / 2 + 100, H / 2 + 100),
      ],
    },
    'doppler-circle': {
      ws: 'doppler',
      label: 'Circling source',
      tank: [600, 360],
      build: (W, H) => [
        C('path', W / 2 - 80, H / 2, { shape: 'circle', r: 80, carries: 'source', freq: 15, speed: M(0.5) }),
        C('receiver', W - 70, H / 2),
      ],
    },
    'doppler-observer': {
      ws: 'doppler',
      label: 'Moving receiver',
      tank: [600, 320],
      build: (W, H) => [
        // A stationary source; the receiver runs back and forth towards and away from it.
        C('point', 70, H / 2, { freq: 20 }),
        C('path', W / 2 + 60, H / 2, { shape: 'line', pts: [[-150, 0], [150, 0]], carries: 'receiver', speed: M(0.5), replay: 'oscillate' }),
      ],
    },
    'doppler-accel': {
      ws: 'doppler',
      label: 'Accelerating source',
      tank: [600, 320],
      build: (W, H) => [
        // Starts slow and speeds up along the path; the pitch ahead keeps rising.
        // (Acceleration scales with the wave speed squared, so it reaches the
        // same Mach number at the same point on the path.)
        C('path', W / 2, H / 2, { shape: 'line', pts: [[-220, 0], [220, 0]], carries: 'source', freq: 18, motion: 'accel', speed: M(0.067), accel: Math.min(1000, Math.round(150 * (RT.const.C_CELLS / 300) ** 2)) }),
        C('receiver', W - 30, H / 2),
      ],
    },
    'doppler-slit': {
      ws: 'doppler',
      label: 'Moving source behind a slit',
      tank: [600, 320],
      build: (W, H) => {
        // The source runs up and down behind a wall with a narrow slit. The
        // slit re-radiates what reaches it, so R1 beyond the wall hears the
        // pitch shifted by the source's motion towards and away from the slit.
        const wallX = 300, gap = 16;
        const seg = (y0, y1) => C('line', wallX, (y0 + y1) / 2, { length: y1 - y0, thickness: 4, angleDeg: 90 });
        return [
          seg(-20, H / 2 - gap / 2), seg(H / 2 + gap / 2, H + 20),
          C('path', 150, H / 2, { shape: 'line', pts: [[0, -110], [0, 110]], carries: 'source', freq: 15, speed: M(0.4), replay: 'oscillate' }),
          C('receiver', W - 70, H / 2),
        ];
      },
    },
    'doppler-mirror': {
      ws: 'doppler',
      label: 'Moving mirror',
      tank: [600, 320],
      build: (W, H) => [
        // A wall carried back and forth at Mach 0.2 in front of a still
        // 15 Hz source. The echo is shifted twice: about 22.5 Hz while the
        // mirror approaches, 10 Hz while it recedes.
        C('point', 70, H / 2, { freq: 15 }),
        C('path', 400, H / 2, { shape: 'line', pts: [[120, 0], [-120, 0]], carries: 'obstacle', obShape: 'line', obLen: 220, obThick: 4, speed: M(0.2), replay: 'oscillate' }),
        C('receiver', 130, H / 2 + 40),
      ],
    },
    'doppler-empty': { ws: 'doppler', label: 'Empty tank (keep size)', build: () => [] },

    // ------------------------------------------------------- Far field
    // `ws: 'farfield'`: big tanks, 12 mm waves and small apertures, so the
    // far field (beyond 2 D² / λ) fits in the tank. A ring of receivers
    // samples the pattern; the beam pattern viewport shows the true far field.
    'ff-array': {
      ws: 'farfield',
      label: 'Phased array (8 sources, λ/2 apart)',
      tank: [900, 700],
      build: (W, H) => [lineArray(450, H / 2, 8, LAM / 2), ringRx(450, H / 2, 300)],
    },
    'ff-steer': {
      ws: 'farfield',
      label: 'Phased array steered to 30°',
      tank: [900, 700],
      build: (W, H) => [lineArray(450, H / 2, 8, LAM / 2, { phasing: 'steer', steer: 30 }), ringRx(450, H / 2, 300)],
    },
    'ff-two': {
      ws: 'farfield',
      label: 'Two sources 2λ apart (grating lobes)',
      tank: [900, 700],
      build: (W, H) => [lineArray(450, H / 2, 2, 2 * LAM), ringRx(450, H / 2, 300)],
    },
    'ff-ring': {
      ws: 'farfield',
      label: 'Ring of 16 sources, steered to 0°',
      tank: [900, 700],
      // Ring radius 2λ; the pivot is the ring's start, on its right.
      build: (W, H) => [C('curvesrc', 450 + 2 * LAM, H / 2, { shape: 'circle', r: 2 * LAM, elements: 16, freq: F(LAM), phasing: 'steer', steer: 0 })],
    },
    'ff-dish': {
      ws: 'farfield',
      label: 'Parabolic dish (4λ aperture)',
      tank: [900, 700],
      build: (W, H) => [C('headlight', 330, H / 2, { freq: F(LAM), focal: 14, aperture: 4 * LAM }), ringRx(330, H / 2, 290)],
    },
    'ff-chirp': {
      ws: 'farfield',
      label: 'Chirped array (12 → 8 mm)',
      tank: [900, 700],
      // The beam narrows as the sweep rises: the array is wider in wavelengths.
      build: (W, H) => [lineArray(450, H / 2, 8, LAM / 2, { wave: 'chirp', chirpTo: F(8), chirpLen: 0.5, repeat: 0.8 }), ringRx(450, H / 2, 300)],
    },
    'ff-multipath': {
      ws: 'farfield',
      label: 'Multipath: array above a partly reflective wall',
      tank: [900, 700],
      build: (W, H) => [
        lineArray(450, H / 2 - 60, 8, LAM / 2),
        C('line', 450, H / 2 + 60, { length: 700, thickness: 3, material: 'partial', reflect: 50 }),
        ringRx(450, H / 2 - 60, 220),
      ],
    },
    'ff-empty': { ws: 'farfield', label: 'Empty tank (keep size)', build: () => [] },
  };
})();
