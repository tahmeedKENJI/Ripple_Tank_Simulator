// Global namespace and physical constants for the ripple tank.
//
// The tank is a W x H grid of 1 mm cells. Waves travel at C_CELLS cells per
// second (0.3 m/s by default, roughly a shallow-water ripple tank; the user
// can change it with RT.setWaveSpeed). The time step always keeps the
// Courant number c*dt/dx = 0.5, comfortably below the 2D stability limit of
// 1/sqrt(2); refractive media slow the wave further. So the solver itself
// never changes with the wave speed: only the length of one step in seconds.
window.RT = window.RT || {};

RT.const = {
  W: 400,            // default tank width in cells (the tank is resizable)
  H: 250,            // default tank height in cells
  TANK_MIN: [120, 80],   // smallest tank, cells (w, h)
  TANK_MAX: [1000, 800], // largest tank; cost grows with area (~1 ms per 100k cells per step)
  DX_MM: 1,          // cell size in mm (for readouts only)
  C_CELLS: 300,      // open-water wave speed, cells / second (set by RT.setWaveSpeed)
  DT: 1 / 600,       // seconds per simulation step (= 0.5 / C_CELLS)
  C_DEFAULT: 300,    // default wave speed, mm/s
  C_MIN: 50,         // wave speed range, mm/s
  C_MAX: 1000,
  FREQ_MAX: 100,     // highest source frequency, Hz
  MIN_CELLS_PER_WAVE: 6, // below this many cells per wavelength the grid smears waves (the inspector warns)
  C2: 0.25,          // (c dt / dx)^2 in open water
  SPONGE: 30,        // thickness in cells of the absorbing layer (PML) at the tank edge
  PML_R: 1e-5,       // PML design reflection (sets its peak damping)
  PML_POWER: 3,      // PML damping profile exponent across the layer
  OPAQUE_DAMP: 0.6,  // damping rate (per step) inside opaque obstacles, before blurring
  HISTORY: 4096,     // waveform samples kept per trace (~6.8 s; scaled with the wave speed)
  N_MIN: 0.75,       // refractive index range (lower bound keeps the solver stable)
  N_MAX: 3,
  SPEED_MIN: 0.01,         // playback speed range, fraction of real time
  SPEED_MAX: 1,
  MAX_STEPS_PER_FRAME: 20, // cap so large tanks slow down instead of freezing
  STEP_BUTTON_STEPS: 10,   // solver steps per press of "Step"
  // Colours (UI, canvases, default wave colours) live in js/ui/themes.js.
};

RT.clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);

/**
 * Set the open-water wave speed (mm/s). The Courant number stays 0.5, so
 * the step shortens as the speed rises (more steps per simulated second)
 * and the waveform history grows to keep covering the same ~6.8 s. Callers
 * must rebuild source elements and restart the waves afterwards.
 */
RT.setWaveSpeed = (c) => {
  const K = RT.const;
  c = RT.clamp(Math.round(+c) || K.C_DEFAULT, K.C_MIN, K.C_MAX);
  K.C_CELLS = c;
  K.DT = 0.5 / c;
  K.HISTORY = Math.round((4096 * c) / K.C_DEFAULT);
  return c;
};
RT.deg = (rad) => (rad * 180) / Math.PI;
RT.rad = (deg) => (deg * Math.PI) / 180;
