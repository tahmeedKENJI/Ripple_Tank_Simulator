// Application controller: owns the simulation, the two workspaces and their
// object lists, wires up the toolbar, pointer editing in the 2D view and the
// animation loop, and saves the page state.
(function () {
  const K = RT.const;
  const O = RT.objects;
  const $ = (sel) => document.querySelector(sel);

  /** Workspaces: each keeps its own objects and tank size. ('tank' is the Stationary workspace.) */
  const WORKSPACES = {
    tank: { label: 'Stationary', tank: [K.W, K.H], preset: 'double-slit' },
    doppler: { label: 'Doppler', tank: [600, 320], preset: 'doppler-pass' },
    farfield: { label: 'Far field', tank: [900, 700], preset: 'ff-array' },
  };
  const WS_ORDER = ['tank', 'doppler', 'farfield'];

  /** Tool keys per workspace (selection tools are shared). */
  const COMMON_KEYS = { v: 'select', m: 'boxsel', o: 'lasso', d: 'delete', p: 'point', w: 'linesrc', a: 'array', h: 'headlight', k: 'laser', i: 'curvesrc', r: 'receiver', y: 'rxarray', t: 'curverx', b: 'parabola', x: 'box', n: 'lens', u: 'freeform' };
  const TOOL_KEYS = {
    tank: { ...COMMON_KEYS, l: 'line', c: 'circle' },
    farfield: { ...COMMON_KEYS, l: 'line', c: 'circle' },
    // In the Doppler workspace plain L and C draw paths, so the obstacle Line
    // and Circle move to Shift+L and Shift+C.
    doppler: { ...COMMON_KEYS, l: 'dline', c: 'dcircle', g: 'pen', f: 'free', L: 'line', C: 'circle' },
  };

  /** Tools that draw a curve: what they make, and the shape (curve arrays use the chosen curve shape). */
  const DRAW_TOOLS = {
    dline: { target: 'path', shape: 'line' },
    dcircle: { target: 'path', shape: 'circle' },
    pen: { target: 'path', shape: 'pen' },
    free: { target: 'path', shape: 'free' },
    freeform: { target: 'freeform', shape: 'free' },
    curvesrc: { target: 'curvesrc', shape: null },
    curverx: { target: 'curverx', shape: null },
  };

  /** Hints shown over the 2D view while a tool needs explaining. */
  const SHAPE_HINTS = {
    line: 'Drag from the start of the curve to its end',
    circle: 'Drag from the centre outwards · the curve starts on the right and runs clockwise',
    pen: 'Click to add points · drag to curve · click the first point to close · double-click or Enter to finish · Backspace removes a point · Esc cancels',
    free: 'Drag to draw the curve',
  };
  const TOOL_HINTS = {
    boxsel: 'Drag a box around objects to select them · Shift adds to the selection',
    lasso: 'Draw around objects to select them · Shift adds to the selection',
    delete: 'Click an object, or drag across several, to delete them',
    dline: 'Drag from the start of the path to its end',
    dcircle: 'Drag from the centre outwards · the path starts on the right and runs clockwise',
    pen: SHAPE_HINTS.pen,
    free: 'Drag to draw the path',
    freeform: 'Drag to draw the obstacle · end near the start to close it into a shape',
  };

  /** Is the point inside the polygon? (even-odd rule) */
  function insidePolygon(x, y, pts) {
    let inside = false;
    for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
      const [xi, yi] = pts[i], [xj, yj] = pts[j];
      if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
    }
    return inside;
  }

  class App {
    constructor() {
      this.sim = new RT.Simulation(K.W, K.H);
      this.ws = 'tank';
      this.spaces = {};
      for (const k of WS_ORDER) this.spaces[k] = { objects: [], tank: WORKSPACES[k].tank.slice(), visited: k === 'tank', viewports: [] };
      this.objects = this.spaces.tank.objects; // the active workspace's objects
      this.selection = [];
      this.tool = 'select';
      this.curveShape = 'line'; // shape drawn by the "on a curve" tools
      this.running = true;
      // Playback speed as a fraction of real time (1 = 2 x wave speed steps per second).
      this.speed = 0.1;
      this.waveSpeed = K.C_DEFAULT; // open-water wave speed, mm/s (shared by every workspace)
      this.stepAcc = 0;
      this.lastFrame = null;
      this.gain = 2.5;
      this.scopeSpan = 0.5;
      this.scopeRange = 'auto'; // receivers' vertical range: 'auto' (each lane), 'shared' or 'fixed'
      this.scopeFixed = 0.5;    // ± value used when the range is fixed
      this.view = '2d';
      // Gridlines (shown, spacing mm, opacity 0..1) and snapping of the pivot / rotation.
      this.grid = { show: true, step: 10, opacity: 0.25, snap: false, snapRot: false, rotStep: 15 };
      // Far-field beam pattern: frequency follows the sources ('auto') or is fixed.
      this.beam = { auto: true, freq: 15, overlay: false, scale: 'db' };
      this.farfield = new RT.FarField();
      this.beamPattern = null;
      this.beamClock = 0;
      this.viewports = [];  // extra viewports (View > Add viewport)
      this.cursor = null;   // where a draw tool will put its next point
      this.noSave = false;  // set while restoring defaults
      const saved = this.readSaved();
      if (saved) this.applySavedSettings(saved);
      try { RT.setCustomColors(JSON.parse(localStorage.getItem('rt.custom') || '{}')); } catch (e) { /* ignore */ }
      let savedTheme = 'midnight';
      try { savedTheme = localStorage.getItem('rt.theme') || savedTheme; } catch (e) { /* ignore */ }
      RT.applyTheme(savedTheme);
      document.body.dataset.ws = this.ws;
      this.colors = { ...RT.theme.wave };
      this.tankDrag = null; // live preview while dragging a tank edge
      this.draft = null;    // curve being drawn
      this.marquee = null;  // box-select rectangle
      this.lasso = null;    // lasso-select outline
      this.mediumDirty = true;
      this.elementsDirty = true;
      this.drag = null;

      this.recorder = new RT.Recorder();
      this.r2d = new RT.Render2D($('#c2d'), this); // the 2D view being used (the main one, or an extra viewport)
      this.mainR2d = this.r2d;
      this.r3d = new RT.Render3D($('#c3d'), this);
      this.scope = new RT.Scope($('#scope'), this);
      this.inspector = new RT.Inspector($('#props'), $('#objlist'), this);

      RT.icons.fill();
      RT.tips.init();
      RT.dialogs.init();
      this.menubar = new RT.MenuBar($('#menus'), this.menuDefinition());
      this.bindRibbon();
      this.bindToolsPanel();
      this.bindDialogs();
      this.bindPanels();
      this.bindCanvas($('#c2d'), this.mainR2d);
      this.bindKeys();
      window.addEventListener('resize', () => this.resize());
      if (!this.r3d.ok) $('#view3d').classList.add('no-gl');

      if (!(saved && this.restoreScene(saved))) {
        this.enterWorkspace('tank');
        this.loadPreset('double-slit');
      }
      this.setView(saved && ['2d', '3d', 'split'].includes(saved.view) ? saved.view : '2d');
      if (saved && saved.running === false) this.setRunning(false);
      this.lastSaved = this.snapshot();
      this.saveTimer = 0;
      window.addEventListener('pagehide', () => this.save());
      document.addEventListener('visibilitychange', () => { if (document.hidden) this.save(); });
      this.frame = this.frame.bind(this);
      requestAnimationFrame(this.frame);
    }

    // ----------------------------------------------------------- objects

    add(o) {
      if (o.kind === 'source') o.start = this.sim.time;
      this.objects.push(o);
      this.objectChanged(o);
      this.recorder.sync(this.objects);
      this.inspector.buildList();
    }

    /** Remove several objects at once. */
    removeMany(list) {
      const gone = new Set(list.filter(Boolean));
      if (!gone.size) return;
      this.objects = this.objects.filter((x) => !gone.has(x));
      this.selection = this.selection.filter((x) => !gone.has(x));
      if (gone.has(this.r2d.hover)) this.r2d.hover = null;
      this.mediumDirty = this.elementsDirty = true;
      this.recorder.sync(this.objects);
      this.inspector.build();
      this.inspector.buildList();
    }

    remove(o) { this.removeMany([o]); }

    /** Copy of one object, 15 mm down and right (snapped if snapping is on). */
    cloneOffset(o) {
      const c = O.clone(o);
      c.x = this.snapPos(c.x + 15, this.sim.W - 1);
      c.y = this.snapPos(c.y + 15, this.sim.H - 1);
      return c;
    }

    duplicate(o) {
      const c = this.cloneOffset(o);
      this.add(c);
      this.select(c);
    }

    /** Duplicate everything selected; the copies become the selection. */
    duplicateSelection() {
      const copies = this.selection.map((o) => this.cloneOffset(o));
      for (const c of copies) this.add(c);
      this.setSelection(copies);
    }

    // --------------------------------------------------------- selection

    /** The single selected object, or null when none or several are selected. */
    get selected() { return this.selection.length === 1 ? this.selection[0] : null; }

    isSelected(o) { return this.selection.includes(o); }

    select(o) { this.setSelection(o ? [o] : []); }

    setSelection(list) {
      this.selection = [...new Set(list.filter(Boolean))];
      this.inspector.build();
      this.inspector.buildList();
    }

    toggleSelect(o) {
      this.setSelection(this.isSelected(o) ? this.selection.filter((x) => x !== o) : [...this.selection, o]);
    }

    /** Mark whatever the object's change affects for a rebuild next frame. */
    objectChanged(o) {
      if (o.kind === 'obstacle' || o.type === 'headlight') this.mediumDirty = true;
      if (o.kind === 'source') this.elementsDirty = true;
      if (O.isRxArray(o)) this.recorder.sync(this.objects); // element count may have changed
      if (O.isCurve(o)) {
        // Its geometry may have changed; what a path carries can change its kind.
        O.syncPathKind(o);
        RT.paths.invalidate(o);
        this.elementsDirty = true;
        if (o.carries === 'obstacle' || this.sim.dynCells.length) this.mediumDirty = true; // re-stamp moving obstacles
        this.recorder.sync(this.objects);
      }
    }

    clearAll() {
      this.objects = [];
      this.selection = [];
      this.r2d.hover = null;
      O.resetCounters();
      this.mediumDirty = this.elementsDirty = true;
      this.resetWaves();
      this.recorder.sync(this.objects);
      this.inspector.build();
      this.inspector.buildList();
    }

    /** Properties › Send pulse / Send chirp: one manual pulse or sweep from `o`, starting now (or when playback resumes). */
    sendPulse(o) {
      O.trigger(o, this.sim.time);
    }

    resetWaves() {
      this.sim.clearField();
      for (const o of this.objects) if (o.kind === 'source') { o.start = 0; O.clearTriggers(o); }
      RT.paths.resetAll(this.objects);
      RT.paths.stampObstacles(this.objects, this.sim); // moving obstacles back at their start
      this.recorder.clear();
      this.farfield.reset();
      this.beamPattern = null;
    }

    /**
     * Set the open-water wave speed (mm/s) for both workspaces. The solver
     * keeps its Courant number, so this changes how long one step lasts:
     * source elements (quarter-wave spacings, delays), the waveform history
     * and the path speed limit follow, and the waves restart.
     */
    setWaveSpeed(c) {
      c = RT.setWaveSpeed(c);
      const changed = c !== this.waveSpeed;
      this.waveSpeed = c;
      if (changed) {
        this.recorder.reset();
        this.recorder.sync(this.objects);
        this.elementsDirty = true;
        this.resetWaves();
        this.inspector.build(); // wavelengths, resolution warning and the path speed limit
      }
      this.showWaveSpeed();
    }

    /** Wave speed controls and their tooltip (what the speed allows). */
    showWaveSpeed() {
      const c = this.waveSpeed;
      $('#waveSpeed').value = c;
      if (document.activeElement !== $('#waveSpeedNum')) $('#waveSpeedNum').value = c;
      const sharp = Math.floor(c / K.MIN_CELLS_PER_WAVE); // highest frequency with >= 6 cells per wavelength
      $('#waveField').dataset.tip = `Wave speed ${c} mm/s (restarts the waves). `
        + (sharp >= K.FREQ_MAX ? `Every frequency up to ${K.FREQ_MAX} Hz stays sharp` : `Waves stay sharp up to ${sharp} Hz`)
        + `; paths move at up to ${2 * c} mm/s (Mach 2).`;
    }

    /**
     * Resize the tank (anchored top-left). The water in the overlap is kept;
     * objects whose centre would fall outside are pulled back inside.
     */
    resizeTank(W, H) {
      const [minW, minH] = K.TANK_MIN, [maxW, maxH] = K.TANK_MAX;
      W = Math.round(RT.clamp(W, minW, maxW));
      H = Math.round(RT.clamp(H, minH, maxH));
      this.sim.resize(W, H);
      O.setTank(W, H);
      for (const o of this.objects) {
        o.x = RT.clamp(o.x, 0, W - 1);
        o.y = RT.clamp(o.y, 0, H - 1);
        if (O.isCurve(o)) RT.paths.invalidate(o);
      }
      this.mediumDirty = this.elementsDirty = true;
      $('#tankW').value = W;
      $('#tankH').value = H;
      for (const v of this.views2d()) { v.zoom = 1; v.resize(); }
      this.r3d.resetCamera();
      this.inspector.build(); // size limits in the schema follow the tank
    }

    // -------------------------------------------------------- workspaces

    /** Make `ws` the active workspace (without storing the current one). */
    enterWorkspace(ws) {
      this.cancelDraft();
      // Each workspace has its own extra viewports: close this one's panes
      // (the list was stored by setWorkspace), then open the new one's.
      this.closeViewports();
      this.ws = ws;
      const sp = this.spaces[ws];
      for (const t of sp.viewports || []) this.addViewport(t);
      this.objects = sp.objects;
      this.selection = [];
      for (const v of this.views2d()) v.hover = null;
      document.body.dataset.ws = ws;
      $('#wsBadge').textContent = WORKSPACES[ws].label;
      // Shared tool buttons whose shortcut differs per workspace ("stationary|doppler|far field").
      const wi = WS_ORDER.indexOf(ws);
      document.querySelectorAll('.tool[data-keys]').forEach((b) => {
        if (!b.dataset.base) b.dataset.base = b.title;
        b.title = `${b.dataset.base} (${b.dataset.keys.split('|')[wi]})`;
      });
      if (DRAW_TOOLS[this.tool] && DRAW_TOOLS[this.tool].target === 'path' && ws !== 'doppler') this.tool = 'select';
      this.resizeTank(sp.tank[0], sp.tank[1]);
      for (const o of this.objects) if (O.isCurve(o)) RT.paths.invalidate(o);
      this.mediumDirty = this.elementsDirty = true;
      this.resetWaves();
      this.recorder.sync(this.objects);
      this.setTool('select');
      this.inspector.build();
      this.inspector.buildList();
    }

    /** Switch workspace, keeping the one we leave as it was. */
    setWorkspace(ws) {
      if (ws === this.ws || !WORKSPACES[ws]) return;
      const cur = this.spaces[this.ws];
      cur.objects = this.objects;
      cur.tank = [this.sim.W, this.sim.H];
      cur.viewports = this.viewports.map((v) => v.type);
      this.enterWorkspace(ws);
      const sp = this.spaces[ws];
      if (!sp.visited) {
        sp.visited = true;
        if (!sp.objects.length) this.loadPreset(WORKSPACES[ws].preset);
        // The far-field workspace opens with a beam pattern viewport.
        if (ws === 'farfield' && !this.viewports.some((v) => v.type === 'beam')) this.addViewport('beam');
      }
    }

    /** Presets of the active workspace: [key, preset] pairs. */
    workspacePresets() {
      return Object.entries(RT.presets).filter(([, p]) => (p.ws || 'tank') === this.ws);
    }

    // -------------------------------------------------------- appearance

    /** Switch theme: interface, canvases, object palette and wave colours. */
    setTheme(name) {
      RT.applyTheme(name);
      try { localStorage.setItem('rt.theme', RT.themeName); } catch (e) { /* ignore */ }
      O.recolor(this.objects);
      for (const sp of Object.values(this.spaces)) O.recolor(sp.objects);
      this.setColors({ ...RT.theme.wave });
      this.showCustomTheme();
      this.inspector.build();
      this.inspector.buildList();
      this.resize(); // fonts and paddings may change panel sizes
    }

    /** Show the custom colour pickers (Custom theme only) and their contrast readout. */
    showCustomTheme() {
      const on = RT.themeName === 'custom';
      $('#customTheme').classList.toggle('hidden', !on);
      if (!on) return;
      const c = RT.customColors;
      $('#cBg').value = c.bg; $('#cPanel').value = c.panel; $('#cText').value = c.text; $('#cAccent').value = c.accent;
      const r = RT.themes.custom.ratios;
      const low = Math.min(r.text, r.muted, r.accent) < 4.5;
      const out = $('#cContrast');
      out.textContent = `Contrast on panel: text ${r.text.toFixed(1)}:1, secondary ${r.muted.toFixed(1)}:1, accent ${r.accent.toFixed(1)}:1` +
        (low ? '. Below 4.5:1 is hard to read.' : '.');
      out.classList.toggle('warn', low);
    }

    /** Wave colours { peak, flat, trough }; any subset, the rest are kept. */
    setColors(c) {
      this.colors = { ...this.colors, ...c };
      const { peak, flat, trough } = this.colors;
      $('#peakColor').value = peak;
      $('#flatColor').value = flat;
      $('#troughColor').value = trough;
      for (const v of this.views2d()) v.setColors(peak, trough, flat);
    }

    loadPreset(name) {
      const p = RT.presets[name];
      if (!p) return;
      this.clearAll();
      if (p.tank) this.resizeTank(p.tank[0], p.tank[1]);
      for (const o of p.build(this.sim.W, this.sim.H)) this.add(o);
      this.select(null);
      this.resetWaves();
    }

    // ------------------------------------------------------ user presets
    // A user preset is one workspace's tank: { v: 1, name, ws, tank, objects }.
    // They are kept in localStorage ('rt.presets') or downloaded as files.

    /** This workspace as a preset record. */
    presetRecord(name) {
      const objects = this.objects.map((o) => { const { color, start, id, ...rest } = o; return JSON.parse(JSON.stringify(rest)); });
      return { v: 1, app: 'ripple-tank', name, ws: this.ws, tank: [this.sim.W, this.sim.H], objects };
    }

    userPresets() {
      try {
        const list = JSON.parse(localStorage.getItem('rt.presets') || '[]');
        return Array.isArray(list) ? list.filter((p) => p && p.name && Array.isArray(p.objects)) : [];
      } catch (e) { return []; }
    }

    storeUserPresets(list) {
      try { localStorage.setItem('rt.presets', JSON.stringify(list)); return true; } catch (e) { return false; }
    }

    /** Save this workspace in the browser under `name` (replacing one of the same name). */
    saveUserPreset(name) {
      const rec = this.presetRecord(name);
      const list = this.userPresets().filter((p) => !(p.name === name && p.ws === rec.ws));
      list.push(rec);
      return this.storeUserPresets(list);
    }

    deleteUserPreset(name, ws) {
      this.storeUserPresets(this.userPresets().filter((p) => !(p.name === name && p.ws === ws)));
    }

    /** Download this workspace as a preset file. */
    downloadPreset(name) {
      const blob = new Blob([JSON.stringify(this.presetRecord(name), null, 1)], { type: 'application/json' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = (name.replace(/[^\w\- ]+/g, '').trim() || 'preset') + '.rtpreset.json';
      document.body.appendChild(a);
      a.click();
      setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 0);
    }

    /**
     * Load a user preset record (from the browser or a file). It opens in its
     * own workspace. Returns false if the record is not a usable preset.
     */
    applyPresetRecord(rec) {
      if (!rec || !Array.isArray(rec.objects) || !Array.isArray(rec.tank)) return false;
      const ws = WORKSPACES[rec.ws] ? rec.ws : 'tank';
      if (ws !== this.ws) { this.setWorkspace(ws); }
      this.spaces[ws].visited = true;
      this.clearAll();
      this.resizeTank(+rec.tank[0] || this.sim.W, +rec.tank[1] || this.sim.H);
      const objs = rec.objects.map((o) => { const { id, ...rest } = o || {}; return O.restore(rest); }).filter(Boolean);
      O.importCounters(null, objs);
      // Name counters continue after the loaded names (S3 -> next is S4).
      for (const o of objs) this.add(o);
      this.select(null);
      this.resetWaves();
      return true;
    }

    /** Ask for a preset file and load it. */
    loadPresetFile() {
      const input = $('#presetFile');
      input.value = '';
      input.onchange = () => {
        const f = input.files && input.files[0];
        if (!f) return;
        f.text().then((txt) => {
          let rec = null;
          try { rec = JSON.parse(txt); } catch (e) { rec = null; }
          if (!this.applyPresetRecord(rec)) RT.dialogs.confirm('Could not load the preset', 'That file is not a Ripple tank preset.', 'OK');
        });
      };
      input.click();
    }

    /** File > Restore defaults: forget the saved tanks and settings, then reload. */
    async restoreDefaults() {
      const ok = await RT.dialogs.confirm('Restore defaults?',
        'Every workspace goes back to its first preset and every setting (wave speed, grid, playback, views and panels) to its default. Your theme and your saved presets are kept.',
        'Restore defaults');
      if (!ok) return;
      this.noSave = true;
      try { localStorage.removeItem('rt.scene'); localStorage.removeItem('rt.panels'); } catch (e) { /* ignore */ }
      location.reload();
    }

    // ------------------------------------------------------- page state
    // Both workspaces (objects, tank sizes) and the settings are kept in
    // localStorage so a refresh comes back to the same layout. The waves
    // themselves restart.

    snapshot() {
      const strip = (list) => list.map((o) => {
        const { color, start, ...rest } = o; // colour follows the theme; start resets
        return rest;
      });
      const spaces = {};
      for (const [k, sp] of Object.entries(this.spaces)) {
        const active = k === this.ws;
        spaces[k] = {
          tank: active ? [this.sim.W, this.sim.H] : sp.tank,
          objects: strip(active ? this.objects : sp.objects),
          visited: sp.visited,
          viewports: active ? this.viewports.map((v) => v.type) : (sp.viewports || []),
        };
      }
      return JSON.stringify({
        v: 2,
        ws: this.ws,
        spaces,
        names: O.exportCounters(),
        speed: this.speed, gain: this.gain, edges: this.sim.edges, waveSpeed: this.waveSpeed,
        scopeSpan: this.scopeSpan, scopeRange: this.scopeRange, scopeFixed: this.scopeFixed,
        colors: this.colors, view: this.view, running: this.running, grid: this.grid,
        beam: this.beam, curveShape: this.curveShape,
      });
    }

    save() {
      if (this.noSave) return;
      const s = this.snapshot();
      if (s === this.lastSaved) return;
      try { localStorage.setItem('rt.scene', s); this.lastSaved = s; } catch (e) { /* full or blocked: skip */ }
    }

    readSaved() {
      try {
        const s = JSON.parse(localStorage.getItem('rt.scene') || 'null');
        return s && (s.v === 1 || s.v === 2) ? s : null;
      } catch (e) { return null; }
    }

    /** Settings read by the toolbar when it binds, so apply them first. */
    applySavedSettings(s) {
      const num = (v, lo, hi, d) => (Number.isFinite(v) ? RT.clamp(v, lo, hi) : d);
      this.speed = num(s.speed, K.SPEED_MIN, K.SPEED_MAX, this.speed);
      this.gain = num(s.gain, 0.3, 10, this.gain);
      if ([0.25, 0.5, 1, 2, 4, 6].includes(s.scopeSpan)) this.scopeSpan = s.scopeSpan;
      if (['auto', 'shared', 'fixed'].includes(s.scopeRange)) this.scopeRange = s.scopeRange;
      if (Number.isFinite(s.scopeFixed) && s.scopeFixed > 0) this.scopeFixed = s.scopeFixed;
      if (s.edges === 'absorb' || s.edges === 'reflect') this.sim.edges = s.edges;
      if (Number.isFinite(s.waveSpeed)) this.waveSpeed = RT.setWaveSpeed(s.waveSpeed);
      const g = s.grid || {};
      this.grid = {
        show: g.show !== false,
        step: num(g.step, 2, 200, this.grid.step),
        opacity: num(g.opacity, 0, 1, this.grid.opacity),
        snap: g.snap === true,
        snapRot: g.snapRot === true,
        rotStep: num(g.rotStep, 0.5, 180, this.grid.rotStep),
      };
      const b = s.beam || {};
      this.beam = { auto: b.auto !== false, freq: num(b.freq, 3, K.FREQ_MAX, 15), overlay: b.overlay === true, scale: b.scale === 'linear' ? 'linear' : 'db' };
      if (['line', 'circle', 'pen', 'free'].includes(s.curveShape)) this.curveShape = s.curveShape;
    }

    /** Rebuild the saved workspaces. Returns false if there is nothing usable. */
    restoreScene(s) {
      try {
        let raw;
        if (s.v === 2 && s.spaces) raw = s.spaces;
        else if (Array.isArray(s.objects) && Array.isArray(s.tank)) raw = { tank: { tank: s.tank, objects: s.objects, visited: true } };
        else return false;
        // Viewports are per workspace (older saves had one list: give it to
        // the workspace that was open). A beam pattern belongs to Far field.
        const vps = (x, k) => {
          const list = x && Array.isArray(x.viewports) ? x.viewports : (k === s.ws && Array.isArray(s.viewports) ? s.viewports : []);
          return list.filter((t) => t === '2d' || (t === 'beam' && k === 'farfield')).slice(0, 2);
        };
        const build = (x, def, visited, k) => ({
          tank: x && Array.isArray(x.tank) ? [+x.tank[0] || def[0], +x.tank[1] || def[1]] : def.slice(),
          objects: x && Array.isArray(x.objects) ? x.objects.map((o) => O.restore(o)).filter(Boolean) : [],
          visited: x ? x.visited !== false : visited,
          viewports: vps(x, k),
        });
        this.spaces = {};
        for (const k of WS_ORDER) this.spaces[k] = build(raw[k], WORKSPACES[k].tank, k === 'tank', k);
        O.importCounters(s.names, WS_ORDER.flatMap((k) => this.spaces[k].objects));
        this.enterWorkspace(WORKSPACES[s.ws] ? s.ws : 'tank');
        this.showEdges();
        if (s.colors && s.colors.peak) this.setColors(s.colors);
        return true;
      } catch (e) {
        console.warn('Could not restore the saved tank', e);
        for (const k of WS_ORDER) this.spaces[k] = { objects: [], tank: WORKSPACES[k].tank.slice(), visited: k === 'tank', viewports: [] };
        this.objects = this.spaces.tank.objects;
        return false;
      }
    }

    // ------------------------------------------------------------ snapping

    /** Snap a pivot coordinate to the grid (unless off or `free`), kept inside 0..max. */
    snapPos(v, max, free = false) {
      if (!this.grid.snap || free) return RT.clamp(v, 0, max);
      const s = this.grid.step;
      let r = Math.round(v / s) * s;
      if (r > max) r -= s;
      return RT.clamp(r, 0, max);
    }

    /** Snap an angle (radians) to the rotation interval, if that is on. */
    snapAngle(a, free = false) {
      if (!this.grid.snapRot || free) return a;
      const s = RT.rad(this.grid.rotStep);
      return Math.round(a / s) * s;
    }

    // ------------------------------------------------------------- loop

    rebuild() {
      if (this.mediumDirty || this.elementsDirty) this.farfield.reset(); // the beam pattern starts averaging again
      if (this.mediumDirty) {
        O.rasterize(this.sim, this.objects);
        RT.paths.stampObstacles(this.objects, this.sim); // moving obstacles go on top of the static media
        this.mediumDirty = false;
      }
      if (this.elementsDirty) {
        O.buildElements(this.sim, this.objects);
        this.elementsDirty = false;
      }
    }

    /** Is anything showing the far-field pattern (a beam viewport or the overlay)? */
    get beamWanted() {
      // Far-field features work only in the Far-field workspace.
      if (this.ws !== 'farfield') return false;
      return this.beam.overlay || this.viewports.some((v) => v.type === 'beam');
    }

    /** Frequency of the beam pattern: the selected source's, else the first source's (auto), or the fixed one. */
    beamFreq() {
      if (!this.beam.auto) return this.beam.freq;
      const src = (this.selected && this.selected.kind === 'source') ? this.selected : this.objects.find((o) => o.kind === 'source');
      return src ? src.freq : this.beam.freq;
    }

    advance(steps) {
      this.rebuild();
      const ff = this.beamWanted ? this.farfield : null;
      if (ff) ff.setFreq(this.beamFreq());
      for (let k = 0; k < steps; k++) {
        RT.paths.advanceAll(this.objects, this.sim, K.DT); // moving sources, receivers and obstacles
        this.sim.step();
        this.recorder.record(this.sim, this.objects);
        if (ff) ff.accumulate(this.sim);
      }
    }

    frame(now) {
      // Ask for the next frame first and catch errors, so one bad object or
      // setting cannot stop the animation for good (the error is logged once
      // and kept in lastError for the tests).
      requestAnimationFrame(this.frame);
      try { this.frameBody(now); } catch (err) {
        if (!this.lastError || this.lastError.message !== err.message) console.error(err);
        this.lastError = err;
      }
    }

    frameBody(now) {
      // Run as many solver steps as the chosen speed calls for since the last
      // frame, so playback speed does not depend on the display's refresh rate.
      const dt = this.lastFrame === null ? 1 / 60 : Math.min(0.1, (now - this.lastFrame) / 1000);
      this.lastFrame = now;
      if (this.running) {
        this.stepAcc += (this.speed * dt) / K.DT;
        let n = Math.floor(this.stepAcc);
        this.stepAcc -= n;
        if (n > K.MAX_STEPS_PER_FRAME) { n = K.MAX_STEPS_PER_FRAME; this.stepAcc = 0; } // big tanks: drop, don't spiral
        this.advance(n);
        if (n && this.selected && this.selected.type === 'path') this.inspector.refresh(); // live speed readout
      } else this.rebuild();
      // The far-field pattern is recomputed a few times a second.
      if (this.beamWanted && (this.beamClock += dt) > 0.3) {
        this.beamClock = 0;
        const pat = this.farfield.pattern(360);
        if (pat) this.beamPattern = pat; // keep the last pattern while a new average starts
      }
      if (this.view !== '3d') this.mainR2d.draw();
      if (this.view !== '2d') this.r3d.draw();
      for (const v of this.viewports) v.view.draw();
      this.scope.draw();
      $('#clock').textContent = `t = ${this.sim.time.toFixed(2)} s`;
      if ((this.saveTimer += dt) > 1) { this.saveTimer = 0; this.save(); }
    }

    // --------------------------------------------------------------- UI

    /** Every 2D view: the main one and any extra 2D viewports. */
    views2d() {
      return [this.mainR2d, ...(this.viewports || []).filter((v) => v.type === '2d').map((v) => v.view)].filter(Boolean);
    }

    setView(v) {
      this.view = v;
      $('#view2d').classList.toggle('hidden', v === '3d');
      $('#view3d').classList.toggle('hidden', v === '2d');
      this.resize();
    }

    /**
     * View > Add viewport: an extra pane beside the main view, either another
     * 2D view (with its own zoom and pan, fully editable) or a beam pattern.
     */
    addViewport(type) {
      if (!['2d', 'beam'].includes(type) || this.viewports.length >= 2) return;
      if (type === 'beam' && this.ws !== 'farfield') return; // a Far-field feature
      const el = document.createElement('div');
      el.className = 'view extra';
      el.innerHTML = `<div class="vp-head"><span class="vp-title">${type === '2d' ? '2D view' : 'Beam pattern'}</span>
        <span class="vp-ctl"></span><button class="vp-close" title="Close this viewport" aria-label="Close this viewport">×</button></div>
        <div class="vp-body"><canvas></canvas></div>`;
      $('#views').appendChild(el);
      const canvas = el.querySelector('canvas');
      const vp = { type, el, canvas, view: null };
      const ctl = el.querySelector('.vp-ctl');
      if (type === '2d') {
        vp.view = new RT.Render2D(canvas, this);
        vp.view.setColors(this.colors.peak, this.colors.trough, this.colors.flat);
        this.bindCanvas(canvas, vp.view);
        ctl.innerHTML = '<button data-act="fit" title="Fit the tank to this viewport">Fit</button>';
        ctl.querySelector('[data-act="fit"]').addEventListener('click', () => vp.view.resetView());
      } else {
        vp.view = new RT.BeamView(canvas, this);
        vp.view.scale = this.beam.scale;
        ctl.innerHTML = `<label class="vp-check" title="Use the selected source's frequency (or the first source's)"><input type="checkbox" data-act="auto"> Auto</label>
          <input type="number" data-act="freq" min="3" max="${K.FREQ_MAX}" step="0.5" aria-label="Beam pattern frequency in Hz"><span class="unit">Hz</span>
          <select data-act="scale" aria-label="Beam pattern scale"><option value="db">dB</option><option value="linear">Linear</option></select>`;
        const auto = ctl.querySelector('[data-act="auto"]'), fr = ctl.querySelector('[data-act="freq"]'), sc = ctl.querySelector('[data-act="scale"]');
        const sync = () => { auto.checked = this.beam.auto; fr.disabled = this.beam.auto; if (document.activeElement !== fr) fr.value = +this.beamFreq().toFixed(2); sc.value = this.beam.scale; };
        vp.sync = sync;
        auto.addEventListener('change', () => { this.beam.auto = auto.checked; if (!auto.checked) this.beam.freq = +fr.value || this.beam.freq; sync(); });
        fr.addEventListener('change', () => { const v = parseFloat(fr.value); if (Number.isFinite(v)) this.beam.freq = RT.clamp(v, 3, K.FREQ_MAX); sync(); });
        fr.addEventListener('keydown', (e) => { if (e.key === 'Enter') fr.blur(); });
        sc.addEventListener('change', () => { this.beam.scale = sc.value; for (const x of this.viewports) if (x.type === 'beam') x.view.scale = sc.value; sc.blur(); });
        sync();
        const tick = setInterval(() => { if (!el.isConnected) clearInterval(tick); else sync(); }, 500);
      }
      el.querySelector('.vp-close').addEventListener('click', () => this.removeViewport(vp));
      this.viewports.push(vp);
      this.farfield.reset();
      this.resize();
      this.inspector.refresh(); // far-field rows show while a beam pattern does
    }

    /** Close every extra viewport of the active workspace (on a workspace switch). */
    closeViewports() {
      for (const vp of this.viewports || []) vp.el.remove();
      this.viewports = [];
      if (this.r2d !== this.mainR2d) this.r2d = this.mainR2d;
    }

    removeViewport(vp) {
      this.viewports = this.viewports.filter((v) => v !== vp);
      vp.el.remove();
      if (this.r2d === vp.view) this.r2d = this.mainR2d;
      this.resize();
      this.inspector.refresh();
    }

    setTool(t) {
      if (t !== this.tool) this.cancelDraft();
      this.tool = t;
      this.cursor = null;
      document.querySelectorAll('.tool').forEach((b) => b.classList.toggle('on', b.dataset.tool === t));
      for (const v of this.views2d()) v.canvas.style.cursor = t === 'select' ? 'default' : 'crosshair';
      if (t === 'lens') $('#material').value = 'refractive';
      const hint = $('#drawHint');
      const text = TOOL_HINTS[t] || (DRAW_TOOLS[t] ? SHAPE_HINTS[this.curveShape] : '');
      hint.textContent = text;
      hint.classList.toggle('hidden', !text);
    }

    /** Shape drawn by the "on a curve" tools. */
    setCurveShape(shape) {
      this.cancelDraft();
      this.curveShape = shape;
      document.querySelectorAll('.curve-shape [data-curve]').forEach((b) => b.classList.toggle('on', b.dataset.curve === shape));
      this.setTool(this.tool); // refresh the hint
    }

    setRunning(r) {
      this.running = r;
      const b = $('#btnPlay');
      RT.icons.set(b, r ? 'pause' : 'play');
      b.dataset.tip = r ? 'Pause (Space)' : 'Play (Space)';
      b.setAttribute('aria-label', b.dataset.tip);
      b.classList.toggle('on', !r);
    }

    setEdges(e) {
      this.sim.edges = e === 'reflect' ? 'reflect' : 'absorb';
      this.mediumDirty = true;
      this.showEdges();
    }

    showEdges() {
      document.querySelectorAll('[data-edges]').forEach((b) => {
        const on = b.dataset.edges === this.sim.edges;
        b.classList.toggle('on', on);
        b.setAttribute('aria-pressed', String(on));
      });
    }

    resize() {
      for (const v of this.views2d()) v.resize();
      this.r3d.resize();
      for (const v of this.viewports) if (v.type === 'beam') v.view.resize();
      this.scope.resize();
    }

    /** Ribbon: playback, grid and simulation controls. */
    bindRibbon() {
      // Buttons should not keep focus, or Space would both press them and toggle play.
      document.addEventListener('click', (e) => { const b = e.target.closest && e.target.closest('button'); if (b && !b.closest('.menu-pop') && !b.closest('dialog')) b.blur(); });
      // Icon-only controls are named by their tooltip text for screen readers.
      document.querySelectorAll('#ribbon [data-tip]').forEach((el) => {
        const target = el.matches('button') ? el : el.querySelector('input, select');
        if (target && !target.getAttribute('aria-label')) target.setAttribute('aria-label', el.dataset.tip);
      });
      $('#btnPlay').addEventListener('click', () => this.setRunning(!this.running));
      $('#btnStep').addEventListener('click', () => { this.setRunning(false); this.advance(K.STEP_BUTTON_STEPS); });
      $('#btnResetWaves').addEventListener('click', () => this.resetWaves());
      $('#btnClear').addEventListener('click', () => this.clearAll());
      this.setRunning(this.running);

      // Speed slider is logarithmic: 0..100 -> SPEED_MIN..SPEED_MAX x real time.
      const speed = $('#speed');
      const [sMin, sMax] = [K.SPEED_MIN, K.SPEED_MAX];
      const toSpeed = (v) => sMin * Math.pow(sMax / sMin, v / 100);
      const toSlider = (x) => (100 * Math.log(x / sMin)) / Math.log(sMax / sMin);
      const showSpeed = () => { $('#speedLabel').textContent = (this.speed < 0.1 ? this.speed.toFixed(3) : this.speed.toFixed(2)) + '×'; };
      speed.value = toSlider(this.speed);
      showSpeed();
      speed.addEventListener('input', () => { this.speed = toSpeed(+speed.value); showSpeed(); });
      const gain = $('#gain');
      gain.value = this.gain;
      gain.addEventListener('input', () => { this.gain = +gain.value; });
      document.querySelectorAll('[data-edges]').forEach((b) => b.addEventListener('click', () => this.setEdges(b.dataset.edges)));
      this.showEdges();
      $('#span').addEventListener('change', (e) => { this.scopeSpan = +e.target.value; });
      $('#span').value = String(this.scopeSpan);

      // Vertical range of receiver lanes
      const range = $('#vrange'), fixedBox = $('#vfixed');
      const syncRange = () => { fixedBox.disabled = this.scopeRange !== 'fixed'; };
      range.value = this.scopeRange;
      fixedBox.value = this.scopeFixed;
      range.addEventListener('change', () => { this.scopeRange = range.value; syncRange(); range.blur(); });
      const applyFixed = () => {
        const v = parseFloat(fixedBox.value);
        if (Number.isFinite(v) && v > 0) this.scopeFixed = v;
      };
      fixedBox.addEventListener('input', applyFixed);
      fixedBox.addEventListener('change', () => { applyFixed(); fixedBox.value = this.scopeFixed; });
      fixedBox.addEventListener('keydown', (e) => { if (e.key === 'Enter') fixedBox.blur(); });
      syncRange();

      // Wave speed (slider and number box; both restart the waves)
      const ws = $('#waveSpeed'), wsNum = $('#waveSpeedNum');
      for (const box of [ws, wsNum]) { box.min = K.C_MIN; box.max = K.C_MAX; }
      ws.addEventListener('input', () => this.setWaveSpeed(+ws.value));
      wsNum.addEventListener('change', () => { const v = parseFloat(wsNum.value); this.setWaveSpeed(Number.isFinite(v) ? v : this.waveSpeed); wsNum.value = this.waveSpeed; });
      wsNum.addEventListener('keydown', (e) => { if (e.key === 'Enter') wsNum.blur(); });
      this.showWaveSpeed();

      // Tank size
      const applySize = () => this.resizeTank(+$('#tankW').value || this.sim.W, +$('#tankH').value || this.sim.H);
      for (const id of ['#tankW', '#tankH']) {
        const box = $(id);
        box.min = id === '#tankW' ? K.TANK_MIN[0] : K.TANK_MIN[1];
        box.max = id === '#tankW' ? K.TANK_MAX[0] : K.TANK_MAX[1];
        box.addEventListener('change', applySize);
        box.addEventListener('keydown', (e) => { if (e.key === 'Enter') box.blur(); });
      }
      $('#tankW').value = this.sim.W;
      $('#tankH').value = this.sim.H;
      $('#tankFit').addEventListener('click', () => this.fitTank());

      // Grid: shown, opacity, spacing, snapping
      const gridShow = $('#gridShow'), op = $('#gridOpacity'), gridStep = $('#gridStep');
      const snapMove = $('#snapMove'), snapRot = $('#snapRot'), rotStep = $('#rotStep');
      const press = (b, on) => { b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); };
      this.showGrid = () => {
        press(gridShow, this.grid.show);
        op.value = Math.round(this.grid.opacity * 100);
        op.disabled = !this.grid.show;
        if (document.activeElement !== gridStep) gridStep.value = this.grid.step;
        press(snapMove, this.grid.snap);
        press(snapRot, this.grid.snapRot);
        if (document.activeElement !== rotStep) rotStep.value = this.grid.rotStep;
        rotStep.disabled = !this.grid.snapRot;
      };
      this.showGrid();
      const numBox = (box, lo, hi, set) => {
        box.addEventListener('input', () => { const v = parseFloat(box.value); if (Number.isFinite(v) && v >= lo && v <= hi) set(v); });
        box.addEventListener('change', () => { const v = parseFloat(box.value); if (Number.isFinite(v)) set(RT.clamp(v, lo, hi)); box.blur(); this.showGrid(); });
        box.addEventListener('keydown', (e) => { if (e.key === 'Enter') box.blur(); });
      };
      numBox(gridStep, 2, 200, (v) => { this.grid.step = v; });
      numBox(rotStep, 0.5, 180, (v) => { this.grid.rotStep = v; });
      op.addEventListener('input', () => { this.grid.opacity = +op.value / 100; });
      gridShow.addEventListener('click', () => this.toggleGrid('show'));
      snapMove.addEventListener('click', () => this.toggleGrid('snap'));
      snapRot.addEventListener('click', () => this.toggleGrid('snapRot'));

      // 2D zoom controls (main view)
      const zoomBy = (f) => this.mainR2d.zoomAt(this.mainR2d.cssW / 2, this.mainR2d.cssH / 2, f);
      $('#zoomIn').addEventListener('click', () => zoomBy(1.25));
      $('#zoomOut').addEventListener('click', () => zoomBy(0.8));
      $('#zoomFit').addEventListener('click', () => this.mainR2d.resetView());
      this.mainR2d.onViewChange = (z) => { $('#zoomLabel').textContent = Math.round(z * 100) + '%'; };
    }

    /** Flip a grid setting: 'show', 'snap' or 'snapRot'. */
    toggleGrid(key) {
      this.grid[key] = !this.grid[key];
      this.showGrid();
      this.cursor = null;
    }

    /** Match the tank's aspect ratio to the main 2D view, keeping its area. */
    fitTank() {
      const v = $('#view2d').getBoundingClientRect();
      const area = this.sim.W * this.sim.H;
      const aspect = Math.max(0.2, (v.width - 36) / Math.max(1, v.height - 36));
      this.resizeTank(Math.sqrt(area * aspect), Math.sqrt(area / aspect));
    }

    /** Tools panel: tool buttons and the curve shape picker. */
    bindToolsPanel() {
      document.querySelectorAll('.tool').forEach((b) => b.addEventListener('click', () => this.setTool(b.dataset.tool)));
      // Picking a shape also picks the tool of its group (sources or receivers on a curve).
      document.querySelectorAll('.curve-shape [data-curve]').forEach((b) => b.addEventListener('click', () => {
        this.setCurveShape(b.dataset.curve);
        this.setTool(b.closest('.curve-shape').dataset.for);
      }));
      this.setCurveShape(this.curveShape);
    }

    /** Dialogs: save preset, colours (wave and custom theme), shortcuts. */
    bindDialogs() {
      const name = $('#presetName');
      const doSave = (download) => {
        const n = name.value.trim();
        if (!n) { name.focus(); return; }
        if (download) this.downloadPreset(n);
        else if (!this.saveUserPreset(n)) { RT.dialogs.confirm('Could not save', 'The browser refused to store the preset (storage may be full or blocked). Download it as a file instead.', 'OK'); return; }
        $('#dlgSavePreset').close();
      };
      $('#presetSave').addEventListener('click', () => doSave(false));
      $('#presetDownload').addEventListener('click', () => doSave(true));
      name.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); doSave(false); } });

      // Wave colours
      $('#peakColor').addEventListener('input', (e) => this.setColors({ peak: e.target.value }));
      $('#flatColor').addEventListener('input', (e) => this.setColors({ flat: e.target.value }));
      $('#troughColor').addEventListener('input', (e) => this.setColors({ trough: e.target.value }));
      $('#colorReset').addEventListener('click', () => this.setColors({ ...RT.theme.wave }));
      // Custom theme colours
      const customIds = { bg: '#cBg', panel: '#cPanel', text: '#cText', accent: '#cAccent' };
      const setCustom = (c) => {
        RT.setCustomColors(c);
        try { localStorage.setItem('rt.custom', JSON.stringify(RT.customColors)); } catch (e) { /* ignore */ }
        this.setTheme('custom');
      };
      for (const [k, id] of Object.entries(customIds)) $(id).addEventListener('input', (e) => setCustom({ [k]: e.target.value }));
      $('#cReset').addEventListener('click', () => setCustom({ ...RT.customDefaults }));
      this.showCustomTheme();
      this.setColors(this.colors);
      $('#shortcutsBody').innerHTML = this.shortcutsHtml();
    }

    openSavePreset() {
      const n = $('#presetName');
      const base = { tank: 'My stationary preset', doppler: 'My Doppler preset', farfield: 'My far-field preset' }[this.ws];
      n.value = base;
      RT.dialogs.open('#dlgSavePreset');
      n.select();
    }

    openColors() {
      this.showCustomTheme();
      this.setColors(this.colors);
      RT.dialogs.open('#dlgColors');
    }

    /** Help > Keyboard shortcuts: the dialog's tables. */
    shortcutsHtml() {
      const k = (...keys) => keys.map((x) => `<kbd>${x}</kbd>`).join(' ');
      const table = (title, rows) => `<h3>${title}</h3><table class="keys">${rows.map(([a, b]) => `<tr><td>${a}</td><td>${b}</td></tr>`).join('')}</table>`;
      return table('General', [
        [k('Space'), 'Play / pause'],
        [k('1') + ' ' + k('2') + ' ' + k('3'), '2D view, 3D view, split'],
        [k('+') + ' ' + k('−') + ' ' + k('0'), 'Zoom the 2D view in, out, fit'],
        [k('[') + ' ' + k(']') + ' ' + k('\\'), 'Show or hide the tools, Properties and waveform panels'],
        [k('Ctrl', 'S'), 'Save preset'],
        [k('?'), 'This list'],
      ]) + table('Editing', [
        [k('V') + ' ' + k('M') + ' ' + k('O') + ' ' + k('D'), 'Select, box select, lasso select, delete tool'],
        [k('Delete') + ' / ' + k('Backspace'), 'Delete the selection'],
        [k('Ctrl', 'D'), 'Duplicate the selection'],
        [k('Ctrl', 'A'), 'Select everything'],
        [k('Q') + ' / ' + k('E'), 'Rotate the selection anticlockwise / clockwise'],
        [k('Esc'), 'Cancel a drawing, or deselect'],
        [k('Alt') + ' + drag', 'Place or move without snapping'],
        [k('Shift') + ' + click', 'Add to the selection; keep a placing tool active'],
      ]) + table('Create', [
        [k('P') + ' ' + k('W') + ' ' + k('A') + ' ' + k('H') + ' ' + k('K') + ' ' + k('I'), 'Sources: point, line, linear array, headlight, laser, on a curve'],
        [k('R') + ' ' + k('Y') + ' ' + k('T'), 'Detectors: receiver, receiver array, on a curve'],
        [k('L') + ' ' + k('B') + ' ' + k('X') + ' ' + k('C') + ' ' + k('N') + ' ' + k('U'), 'Obstacles: line, parabola, box, circle, lens, freehand (Doppler: Shift+L, Shift+C)'],
        [k('L') + ' ' + k('C') + ' ' + k('G') + ' ' + k('F'), 'Doppler paths: line, circle, pen, free draw'],
        [k('Enter') + ' / double-click', 'Finish a pen curve'],
        [k('Backspace'), 'While drawing with the pen: remove the last point'],
      ]) + table('Mouse in the 2D view', [
        ['Drag an object', 'Move it (with everything selected)'],
        ['Drag a white square / the round dot', 'Resize / rotate'],
        ['Drag a tank-edge grip', 'Resize the tank'],
        ['Right-click', 'Delete the object (while drawing: cancel)'],
        ['Wheel', 'Zoom about the pointer'],
        ['Drag empty water (zoomed in) or middle-drag', 'Pan'],
        ['Double-click empty water', 'Fit the view'],
      ]);
    }

    /** The menu bar's menus (read each time a menu opens). */
    menuDefinition() {
      const tool = (label, t, key) => ({ label, key, checked: this.tool === t, radio: true, action: () => this.setTool(t) });
      const curveItems = (t) => [['line', 'Line'], ['circle', 'Circle'], ['pen', 'Pen'], ['free', 'Free draw']].map(([sh, lab]) => ({
        label: lab, checked: this.tool === t && this.curveShape === sh, radio: true,
        action: () => { this.setCurveShape(sh); this.setTool(t); },
      }));
      // Read the workspace when a menu opens, not when the menu bar is built.
      const isDoppler = () => this.ws === 'doppler';
      const obKey = (k) => (isDoppler() && (k === 'L' || k === 'C') ? 'Shift+' + k : k);
      return [
        { id: 'file', label: 'File', items: () => {
          const mine = this.userPresets().filter((p) => p.ws === this.ws);
          return [
            { label: 'Restore defaults…', action: () => this.restoreDefaults() },
            { sep: true },
            { label: 'Save preset…', key: 'Ctrl+S', action: () => this.openSavePreset() },
            { label: 'Load preset', sub: () => [
              { header: `${WORKSPACES[this.ws].label} presets` },
              ...this.workspacePresets().map(([k, p]) => ({ label: p.label, action: () => this.loadPreset(k) })),
              { header: 'Saved in this browser' },
              ...(mine.length ? mine.map((p) => ({ label: p.name, action: () => this.applyPresetRecord(p) })) : [{ label: 'None yet', disabled: true }]),
              { sep: true },
              { label: 'From file…', action: () => this.loadPresetFile() },
            ] },
            { label: 'Delete saved preset', disabled: !mine.length, sub: () => mine.map((p) => ({ label: p.name, action: () => this.deleteUserPreset(p.name, p.ws) })) },
          ];
        } },
        { id: 'edit', label: 'Edit', items: () => [
          tool('Select / move', 'select', 'V'),
          tool('Box select', 'boxsel', 'M'),
          tool('Lasso select', 'lasso', 'O'),
          tool('Delete tool', 'delete', 'D'),
          { sep: true },
          { label: 'Delete selection', key: 'Del', disabled: !this.selection.length, action: () => this.removeMany(this.selection) },
          { label: 'Duplicate selection', key: 'Ctrl+D', disabled: !this.selection.length, action: () => this.duplicateSelection() },
          { label: 'Select all', key: 'Ctrl+A', disabled: !this.objects.length, action: () => this.setSelection(this.objects) },
        ] },
        { id: 'view', label: 'View', items: () => [
          { label: '2D top', key: '1', checked: this.view === '2d', radio: true, action: () => this.setView('2d') },
          { label: '3D', key: '2', checked: this.view === '3d', radio: true, action: () => this.setView('3d') },
          { label: 'Split (2D and 3D)', key: '3', checked: this.view === 'split', radio: true, action: () => this.setView('split') },
          { sep: true },
          { label: 'Add viewport', disabled: this.viewports.length >= 2, sub: [
            { label: '2D view', action: () => this.addViewport('2d') },
            { label: 'Beam pattern (far field)', disabled: this.ws !== 'farfield', title: this.ws === 'farfield' ? '' : 'Only in the Far-field workspace', action: () => this.addViewport('beam') },
          ] },
          { label: 'Close extra viewports', disabled: !this.viewports.length, action: () => { for (const v of [...this.viewports]) this.removeViewport(v); } },
          { label: 'Beam pattern on the tank', checked: this.ws === 'farfield' && this.beam.overlay, disabled: this.ws !== 'farfield', title: this.ws === 'farfield' ? '' : 'Only in the Far-field workspace', action: () => { this.beam.overlay = !this.beam.overlay; this.farfield.reset(); this.inspector.refresh(); } },
          { sep: true },
          { label: 'Gridlines', checked: this.grid.show, action: () => this.toggleGrid('show') },
          { label: 'Tools panel', key: '[', checked: !$('#tools').classList.contains('collapsed'), action: () => this.togglePanel('tools') },
          { label: 'Properties panel', key: ']', checked: !$('#inspector').classList.contains('collapsed'), action: () => this.togglePanel('inspector') },
          { label: 'Waveform panel', key: '\\', checked: !$('#scopePanel').classList.contains('collapsed'), action: () => this.togglePanel('scope') },
          { sep: true },
          { label: 'Zoom in', key: '+', action: () => this.mainR2d.zoomAt(this.mainR2d.cssW / 2, this.mainR2d.cssH / 2, 1.25) },
          { label: 'Zoom out', key: '−', action: () => this.mainR2d.zoomAt(this.mainR2d.cssW / 2, this.mainR2d.cssH / 2, 0.8) },
          { label: 'Fit tank in view', key: '0', action: () => this.mainR2d.resetView() },
        ] },
        { id: 'create', label: 'Create', items: () => [
          { label: 'Sources', sub: () => [
            tool('Point', 'point', 'P'), tool('Line (plane wave)', 'linesrc', 'W'), tool('Linear array', 'array', 'A'),
            tool('Parabolic headlight', 'headlight', 'H'), tool('Laser', 'laser', 'K'),
            { label: 'On a curve', key: 'I', sub: () => curveItems('curvesrc') },
          ] },
          { label: 'Detectors', sub: () => [
            tool('Receiver', 'receiver', 'R'), tool('Receiver array', 'rxarray', 'Y'),
            { label: 'On a curve', key: 'T', sub: () => curveItems('curverx') },
          ] },
          { label: 'Obstacles', sub: () => [
            { label: 'Material', sub: () => Object.entries(RT.MATERIALS).map(([k, m]) => ({ label: m.label, checked: $('#material').value === k, radio: true, action: () => { $('#material').value = k; } })) },
            { sep: true },
            tool('Line', 'line', obKey('L')), tool('Parabola', 'parabola', 'B'), tool('Box', 'box', 'X'),
            tool('Circle', 'circle', obKey('C')), tool('Lens', 'lens', 'N'), tool('Freehand', 'freeform', 'U'),
          ] },
          { label: 'Paths', disabled: !isDoppler(), title: isDoppler() ? '' : 'Paths are drawn in the Doppler workspace', sub: () => [
            tool('Line', 'dline', 'L'), tool('Circle', 'dcircle', 'C'), tool('Pen', 'pen', 'G'), tool('Free draw', 'free', 'F'),
          ] },
        ] },
        { id: 'workspace', label: 'Workspace', items: () => WS_ORDER.map((k) => ({ label: WORKSPACES[k].label, checked: this.ws === k, radio: true, action: () => this.setWorkspace(k) })) },
        { id: 'prefs', label: 'Preferences', items: () => [
          { label: 'Theme', sub: () => Object.entries(RT.themes).map(([k, t]) => ({ label: t.label, checked: RT.themeName === k, radio: true, action: () => this.setTheme(k) })) },
          { label: 'Colours…', action: () => this.openColors() },
        ] },
        { id: 'help', label: 'Help', items: () => [
          { label: 'Keyboard shortcuts', key: '?', action: () => RT.dialogs.open('#dlgShortcuts') },
          { label: 'User manual', action: () => window.open('docs/USER_MANUAL.md', '_blank', 'noopener') },
        ] },
      ];
    }

    pointerGrid(e) {
      const r = e.currentTarget.getBoundingClientRect();
      return this.r2d.toGrid(e.clientX - r.left, e.clientY - r.top);
    }

    /** Topmost object under the pointer: receivers, then sources, then paths and obstacles. */
    pick(gx, gy) {
      const tol = 7 / this.r2d.scale;
      const rank = (o) => (o.type === 'path' ? 1.5 : { receiver: 0, source: 1, obstacle: 2 }[o.kind]);
      const cands = this.objects.filter((o) => O.hit(o, gx, gy, tol));
      cands.sort((a, b) => rank(a) - rank(b) || this.objects.indexOf(b) - this.objects.indexOf(a));
      return cands[0] || null;
    }

    pickHandle(e) {
      if (!this.selected) return null;
      const r = e.currentTarget.getBoundingClientRect();
      const px = e.clientX - r.left, py = e.clientY - r.top;
      let best = null, bestD = 10;
      for (const h of this.r2d.handlePositions(this.selected)) {
        const d = Math.hypot(h.sx - px, h.sy - py);
        if (d < bestD) { best = h; bestD = d; }
      }
      return best;
    }

    /** Collapsible side panels and waveform panel (state remembered per browser). */
    bindPanels() {
      const panels = { tools: '#tools', inspector: '#inspector', scope: '#scopePanel' };
      let saved = {};
      try { saved = JSON.parse(localStorage.getItem('rt.panels') || '{}'); } catch (e) { /* ignore */ }
      const store = () => { try { localStorage.setItem('rt.panels', JSON.stringify(saved)); } catch (e) { /* ignore */ } };
      const set = (name, collapsed) => {
        const el = $(panels[name]);
        el.classList.toggle('collapsed', collapsed);
        document.querySelector(`.side-grip[data-panel="${name}"]`)?.classList.toggle('hidden', collapsed);
        const btn = el.querySelector('.collapse-btn');
        btn.setAttribute('aria-expanded', String(!collapsed));
        btn.title = (collapsed ? 'Show ' : 'Hide ') + btn.dataset.label;
        saved[name] = collapsed;
        try { localStorage.setItem('rt.panels', JSON.stringify(saved)); } catch (e) { /* ignore */ }
        this.resize();
      };
      for (const name of Object.keys(panels)) {
        const el = $(panels[name]);
        el.querySelector('.collapse-btn').addEventListener('click', () => set(name, !el.classList.contains('collapsed')));
        if (saved[name]) set(name, true);
      }
      // Waveform panel height: drag its top edge.
      const scopePanel = $('#scopePanel'), grip = scopePanel.querySelector('.scope-grip');
      const setScopeH = (h) => {
        h = Math.round(RT.clamp(h, 90, Math.max(120, window.innerHeight * 0.75)));
        scopePanel.style.height = h + 'px';
        saved.scopeH = h;
        try { localStorage.setItem('rt.panels', JSON.stringify(saved)); } catch (e) { /* ignore */ }
        this.resize();
      };
      if (saved.scopeH) setScopeH(saved.scopeH);
      grip.addEventListener('pointerdown', (e) => {
        const y0 = e.clientY, h0 = scopePanel.getBoundingClientRect().height;
        grip.setPointerCapture(e.pointerId);
        grip.classList.add('dragging');
        const move = (ev) => setScopeH(h0 - (ev.clientY - y0));
        const up = () => { grip.classList.remove('dragging'); grip.removeEventListener('pointermove', move); grip.removeEventListener('pointerup', up); };
        grip.addEventListener('pointermove', move);
        grip.addEventListener('pointerup', up);
      });
      // Side panel widths: drag the grip on the panel's inner edge; double-click resets.
      const WIDTH = { tools: [170, 440], inspector: [240, 620] };
      const setW = (name, w) => {
        const el = $(panels[name]);
        if (w == null) {
          el.style.removeProperty('--w');
          delete saved[name + 'W'];
        } else {
          // Keep at least 360 px for the tank between the two panels.
          const other = $(panels[name === 'tools' ? 'inspector' : 'tools']).getBoundingClientRect().width;
          const [lo, hi] = WIDTH[name];
          w = Math.round(RT.clamp(w, lo, Math.max(lo, Math.min(hi, window.innerWidth - other - 360))));
          el.style.setProperty('--w', w + 'px');
          saved[name + 'W'] = w;
        }
        store();
        this.resize();
      };
      for (const name of ['tools', 'inspector']) {
        if (Number.isFinite(saved[name + 'W'])) setW(name, saved[name + 'W']);
        const g = document.querySelector(`.side-grip[data-panel="${name}"]`);
        const dir = name === 'tools' ? 1 : -1; // the inspector grows as its left edge moves left
        g.addEventListener('pointerdown', (e) => {
          if (e.button !== 0) return;
          e.preventDefault();
          const x0 = e.clientX, w0 = $(panels[name]).getBoundingClientRect().width;
          g.setPointerCapture(e.pointerId);
          g.classList.add('dragging');
          document.body.classList.add('resizing-x');
          const move = (ev) => setW(name, w0 + dir * (ev.clientX - x0));
          const up = () => {
            g.classList.remove('dragging');
            document.body.classList.remove('resizing-x');
            g.removeEventListener('pointermove', move);
            g.removeEventListener('pointerup', up);
            g.removeEventListener('pointercancel', up);
          };
          g.addEventListener('pointermove', move);
          g.addEventListener('pointerup', up);
          g.addEventListener('pointercancel', up);
        });
        g.addEventListener('dblclick', () => setW(name, null));
      }
      this.togglePanel = (name) => set(name, !$(panels[name]).classList.contains('collapsed'));
    }

    pickTankGrip(e) {
      if (this.tool !== 'select') return null;
      const r = e.currentTarget.getBoundingClientRect();
      const px = e.clientX - r.left, py = e.clientY - r.top;
      const grips = this.r2d.tankGrips();
      // The corner wins where it overlaps an edge grip.
      for (const g of [grips[2], grips[0], grips[1]]) {
        const tolX = g.id === 's' ? 18 : 8, tolY = g.id === 'e' ? 18 : 8;
        if (Math.abs(px - g.sx) <= tolX && Math.abs(py - g.sy) <= tolY) return g;
      }
      return null;
    }

    // ------------------------------------------------------- path drawing

    cancelDraft() {
      this.draft = null;
    }

    /** A grid point for drawing: snapped when snapping is on (and Alt is not held), kept in the tank. */
    drawPoint(gx, gy, e) {
      const free = e && e.altKey;
      return [this.snapPos(gx, this.sim.W - 1, free), this.snapPos(gy, this.sim.H - 1, free)];
    }

    /** Pointer down with a draw tool: start (or extend) a drawing. */
    drawDown(tool, gx, gy, e) {
      const spec = DRAW_TOOLS[tool];
      const shape = spec.shape || this.curveShape, target = spec.target;
      const p = this.drawPoint(gx, gy, e);
      const keep = e.shiftKey;
      if (shape === 'line') this.draft = { shape, target, a: p, b: p.slice(), keep };
      else if (shape === 'circle') this.draft = { shape, target, c: p, r: 0, keep };
      else if (shape === 'free') this.draft = { shape, target, pts: [p], keep, alt: e.altKey };
      else {
        if (!this.draft || this.draft.shape !== 'pen' || this.draft.target !== target) this.draft = { shape: 'pen', target, anchors: [], keep };
        const d = this.draft, A = d.anchors;
        if (A.length >= 3) {
          // Clicking the first anchor closes the curve (a loop needs three points).
          const [fx, fy] = this.r2d.toScreen(A[0].x, A[0].y), [sx, sy] = this.r2d.toScreen(gx, gy);
          if (Math.hypot(fx - sx, fy - sy) < 9) { d.closed = true; this.finishPen(); return; }
        }
        A.push({ x: p[0], y: p[1], ix: 0, iy: 0, ox: 0, oy: 0 });
        d.dragging = true;
        d.keep = d.keep || keep;
      }
      this.drag = { mode: 'draw' };
    }

    drawMove(gx, gy, e) {
      const d = this.draft;
      if (!d) return;
      const W = this.sim.W - 1, H = this.sim.H - 1;
      if (d.shape === 'line') d.b = this.drawPoint(gx, gy, e);
      else if (d.shape === 'circle') {
        let r = Math.hypot(gx - d.c[0], gy - d.c[1]);
        if (this.grid.snap && !e.altKey) r = Math.round(r / this.grid.step) * this.grid.step;
        d.r = r;
      } else if (d.shape === 'free') {
        const last = d.pts[d.pts.length - 1];
        if (Math.hypot(gx - last[0], gy - last[1]) >= 0.8) d.pts.push([RT.clamp(gx, 0, W), RT.clamp(gy, 0, H)]);
        d.alt = e.altKey;
      } else if (d.shape === 'pen' && d.dragging) {
        // Dragging out from a new anchor pulls symmetric Bezier handles.
        const a = d.anchors[d.anchors.length - 1];
        const ox = gx - a.x, oy = gy - a.y;
        const on = Math.hypot(ox, oy) >= 1.5;
        a.ox = on ? ox : 0; a.oy = on ? oy : 0; a.ix = -a.ox; a.iy = -a.oy;
      }
    }

    drawUp() {
      const d = this.draft;
      if (!d) return;
      if (d.shape === 'pen') { d.dragging = false; return; }
      let ok = false;
      if (d.shape === 'line') ok = Math.hypot(d.b[0] - d.a[0], d.b[1] - d.a[1]) >= 3;
      else if (d.shape === 'circle') ok = d.r >= 3;
      else if (d.shape === 'free') {
        // A freehand stroke starts on the grid (when snapping) and ends on it too.
        const last = d.pts[d.pts.length - 1];
        if (this.grid.snap && !d.alt) d.pts[d.pts.length - 1] = this.drawPoint(last[0], last[1]);
        d.pts = RT.paths.simplify(d.pts, 0.6);
        let L = 0;
        for (let i = 1; i < d.pts.length; i++) L += Math.hypot(d.pts[i][0] - d.pts[i - 1][0], d.pts[i][1] - d.pts[i - 1][1]);
        ok = d.pts.length >= 2 && L >= 3;
        // A freehand obstacle that ends near its start closes into a shape.
        if (ok && d.target === 'freeform' && d.pts.length >= 4) {
          const [a, b] = [d.pts[0], d.pts[d.pts.length - 1]];
          if (Math.hypot(a[0] - b[0], a[1] - b[1]) <= Math.max(8, 0.08 * L)) { d.pts.pop(); d.closed = true; }
        }
      }
      if (ok) this.createDrawn(d);
      else this.draft = null;
    }

    /** Finish a pen drawing (double-click, Enter or closing click). */
    finishPen() {
      const d = this.draft;
      if (!d || d.shape !== 'pen') return;
      // A double-click adds two anchors on top of each other: keep one.
      const A = [];
      for (const a of d.anchors) {
        const prev = A[A.length - 1];
        if (prev && Math.hypot(a.x - prev.x, a.y - prev.y) < 1.5) { if (a.ox || a.oy) Object.assign(prev, { ix: a.ix, iy: a.iy, ox: a.ox, oy: a.oy }); continue; }
        A.push(a);
      }
      d.anchors = A;
      if (A.length >= 2) this.createDrawn(d);
      else this.draft = null;
    }

    /** Turn a finished drawing into its object: a path, a curve array or a freehand obstacle. */
    createDrawn(d) {
      let o;
      if (d.target === 'freeform') {
        const xs = d.pts.map((p) => p[0]), ys = d.pts.map((p) => p[1]);
        const cx = (Math.min(...xs) + Math.max(...xs)) / 2, cy = (Math.min(...ys) + Math.max(...ys)) / 2;
        o = O.create('freeform', cx, cy, { pts: d.pts.map(([x, y]) => [x - cx, y - cy]), closed: !!d.closed, material: $('#material').value });
      } else if (d.target === 'curvesrc' || d.target === 'curverx') {
        const { x, y, opts } = RT.paths.fromDrawing(d, 'start');
        o = O.create(d.target, x, y, opts);
      } else {
        const { x, y, opts } = RT.paths.fromDrawing(d);
        o = O.create('path', x, y, opts);
      }
      this.draft = null;
      this.add(o);
      this.select(o);
      if (!d.keep) this.setTool('select');
    }

    // ---------------------------------------------------- selection tools

    finishMarquee() {
      const m = this.marquee;
      this.marquee = null;
      const [x0, x1] = [Math.min(m.x0, m.x1), Math.max(m.x0, m.x1)], [y0, y1] = [Math.min(m.y0, m.y1), Math.max(m.y0, m.y1)];
      const hits = this.objects.filter((o) => o.x >= x0 && o.x <= x1 && o.y >= y0 && o.y <= y1);
      this.setSelection(m.add ? [...this.selection, ...hits] : hits);
    }

    finishLasso() {
      const pts = this.lasso;
      this.lasso = null;
      const hits = pts.length >= 3 ? this.objects.filter((o) => insidePolygon(o.x, o.y, pts)) : [];
      this.setSelection(this.lassoAdd ? [...this.selection, ...hits] : hits);
    }

    /** Pointer editing in a 2D view (the main one or an extra viewport). */
    bindCanvas(c, view) {
      c.addEventListener('contextmenu', (e) => e.preventDefault());
      c.addEventListener('wheel', (e) => {
        e.preventDefault();
        this.r2d = view;
        const r = c.getBoundingClientRect();
        // Pinch-zoom on trackpads arrives as ctrl+wheel with small deltas.
        const k = e.ctrlKey ? 0.01 : 0.0015;
        this.r2d.zoomAt(e.clientX - r.left, e.clientY - r.top, Math.exp(-e.deltaY * k));
      }, { passive: false });
      c.addEventListener('dblclick', (e) => {
        this.r2d = view;
        if (this.draft && this.draft.shape === 'pen') { this.finishPen(); return; }
        const [gx, gy] = this.pointerGrid(e);
        if (this.tool === 'select' && !this.pick(gx, gy)) this.r2d.resetView();
      });
      c.addEventListener('pointerdown', (e) => {
        this.r2d = view;
        // Give keyboard shortcuts back to the tank (canvas is not focusable).
        if (document.activeElement && document.activeElement !== document.body) document.activeElement.blur();
        const [gx, gy] = this.pointerGrid(e);
        c.setPointerCapture(e.pointerId);
        if (e.button === 1) { // middle-drag pans in any mode
          e.preventDefault();
          this.drag = { mode: 'pan', x: e.clientX, y: e.clientY };
          c.style.cursor = 'grabbing';
          return;
        }
        if (e.button === 2) {
          if (this.draft) { this.cancelDraft(); return; }
          const o = this.pick(gx, gy);
          if (o) this.removeMany([o]);
          return;
        }
        const tool = this.tool;
        if (DRAW_TOOLS[tool]) { this.drawDown(tool, gx, gy, e); return; }
        if (tool === 'delete') {
          this.drag = { mode: 'erase' };
          const o = this.pick(gx, gy);
          if (o) this.removeMany([o]);
          return;
        }
        if (tool === 'boxsel') {
          this.marquee = { x0: gx, y0: gy, x1: gx, y1: gy, add: e.shiftKey };
          this.drag = { mode: 'marquee' };
          return;
        }
        if (tool === 'lasso') {
          this.lasso = [[gx, gy]];
          this.lassoAdd = e.shiftKey;
          this.drag = { mode: 'lasso' };
          return;
        }
        if (tool !== 'select') {
          if (gx < 0 || gy < 0 || gx > this.sim.W || gy > this.sim.H) return;
          const opts = RT.TYPES[tool].kind === 'obstacle' ? { material: $('#material').value } : {};
          const o = O.create(tool, this.snapPos(gx, this.sim.W - 1, e.altKey), this.snapPos(gy, this.sim.H - 1, e.altKey), opts);
          this.add(o);
          this.select(o);
          if (!e.shiftKey) this.setTool('select');
          this.drag = { mode: 'move', lead: o, dx: 0, dy: 0, items: [o] };
          return;
        }
        const h = this.pickHandle(e);
        if (h) {
          this.drag = { mode: 'handle', o: this.selected, h };
          return;
        }
        const grip = this.pickTankGrip(e);
        if (grip) {
          this.drag = { mode: 'tank', grip };
          this.tankDrag = { W: this.sim.W, H: this.sim.H };
          return;
        }
        const o = this.pick(gx, gy);
        if (o) {
          if (e.shiftKey) { this.toggleSelect(o); return; }
          if (!this.isSelected(o)) this.select(o);
          // Drag moves the whole selection, led by the object under the pointer.
          this.drag = { mode: 'move', lead: o, dx: gx - o.x, dy: gy - o.y, items: this.selection.slice() };
        } else {
          if (!e.shiftKey) this.select(null);
          if (this.r2d.zoom > 1) { // drag empty water to pan when zoomed in
            this.drag = { mode: 'pan', x: e.clientX, y: e.clientY };
            c.style.cursor = 'grabbing';
          }
        }
      });
      c.addEventListener('pointermove', (e) => {
        if (!this.drag) this.r2d = view;
        else if (this.r2d !== view) return; // a drag belongs to the view it started in
        const [gx, gy] = this.pointerGrid(e);
        const d = this.drag;
        if (DRAW_TOOLS[this.tool]) {
          // Where the next point goes (snapped while snapping is on).
          const [sx, sy] = this.drawPoint(gx, gy, e);
          this.cursor = { x: sx, y: sy, snapped: this.grid.snap && !e.altKey, view };
        }
        if (!d) {
          const picking = this.tool === 'select' || this.tool === 'delete';
          this.r2d.hover = picking ? this.pick(gx, gy) : null;
          if (this.draft && this.draft.shape === 'pen') this.draft.hover = this.cursor ? [this.cursor.x, this.cursor.y] : [gx, gy];
          if (this.tool === 'select') {
            const grip = this.pickTankGrip(e);
            c.style.cursor = this.pickHandle(e) ? 'grab' : grip ? grip.cursor : this.r2d.hover ? 'move' : this.r2d.zoom > 1 ? 'grab' : 'default';
          }
          return;
        }
        if (d.mode === 'pan') {
          this.r2d.panBy(e.clientX - d.x, e.clientY - d.y);
          d.x = e.clientX;
          d.y = e.clientY;
          return;
        }
        if (d.mode === 'tank') {
          const [minW, minH] = K.TANK_MIN, [maxW, maxH] = K.TANK_MAX;
          if (d.grip.id !== 's') this.tankDrag.W = Math.round(RT.clamp(gx, minW, maxW));
          if (d.grip.id !== 'e') this.tankDrag.H = Math.round(RT.clamp(gy, minH, maxH));
          return;
        }
        if (d.mode === 'erase') { const o = this.pick(gx, gy); if (o) this.removeMany([o]); return; }
        if (d.mode === 'marquee') { this.marquee.x1 = gx; this.marquee.y1 = gy; return; }
        if (d.mode === 'lasso') {
          const last = this.lasso[this.lasso.length - 1];
          if (Math.hypot(gx - last[0], gy - last[1]) * this.r2d.scale >= 3) this.lasso.push([gx, gy]);
          return;
        }
        if (d.mode === 'draw') { this.drawMove(gx, gy, e); return; }
        if (d.mode === 'move') {
          // The lead object's pivot follows the pointer (snapped); the rest keep their offsets.
          const lead = d.lead;
          const nx = this.snapPos(gx - d.dx, this.sim.W - 1, e.altKey);
          const ny = this.snapPos(gy - d.dy, this.sim.H - 1, e.altKey);
          const mx = nx - lead.x, my = ny - lead.y;
          for (const o of d.items) {
            o.x = RT.clamp(o.x + mx, 0, this.sim.W - 1);
            o.y = RT.clamp(o.y + my, 0, this.sim.H - 1);
            this.objectChanged(o);
          }
        } else {
          const [lx, ly] = O.toLocal(d.o, gx, gy);
          const a0 = d.o.angle;
          d.h.apply(d.o, lx, ly, gx, gy);
          if (d.o.angle !== a0) d.o.angle = this.snapAngle(d.o.angle, e.altKey);
          this.objectChanged(d.o);
        }
        this.inspector.refresh();
      });
      const end = () => {
        const d = this.drag;
        this.drag = null;
        if (!d) return;
        if (d.mode === 'tank') {
          const { W, H } = this.tankDrag;
          this.tankDrag = null;
          this.resizeTank(W, H);
        } else if (d.mode === 'pan') {
          c.style.cursor = this.tool === 'select' ? 'default' : 'crosshair';
        } else if (d.mode === 'marquee') this.finishMarquee();
        else if (d.mode === 'lasso') this.finishLasso();
        else if (d.mode === 'draw') this.drawUp();
        else if (d.mode === 'move' || d.mode === 'handle') this.inspector.build();
      };
      c.addEventListener('pointerup', end);
      c.addEventListener('pointercancel', end);
      c.addEventListener('pointerleave', () => { view.hover = null; if (this.cursor && this.cursor.view === view) this.cursor = null; });
    }

    bindKeys() {
      window.addEventListener('keydown', (e) => {
        const tag = (e.target.tagName || '').toLowerCase();
        if (tag === 'input' || tag === 'select' || tag === 'textarea') return;
        if (document.querySelector('dialog[open]') || this.menubar.isOpen) return;
        if (e.target.closest && e.target.closest('#menus')) return;
        if ((e.ctrlKey || e.metaKey) && (e.key === 's' || e.key === 'S')) { e.preventDefault(); this.openSavePreset(); return; }
        if ((e.ctrlKey || e.metaKey) && (e.key === 'a' || e.key === 'A')) { e.preventDefault(); this.setSelection(this.objects); return; }
        if (e.key === '?') { RT.dialogs.open('#dlgShortcuts'); return; }
        // While drawing with the pen: Enter finishes, Backspace removes the last point, Esc cancels.
        if (this.draft && this.draft.shape === 'pen') {
          if (e.key === 'Enter') { e.preventDefault(); this.finishPen(); return; }
          if (e.key === 'Backspace' || e.key === 'Delete') {
            e.preventDefault();
            this.draft.anchors.pop();
            if (!this.draft.anchors.length) this.cancelDraft();
            return;
          }
        }
        if (e.key === ' ') { e.preventDefault(); this.setRunning(!this.running); }
        else if (e.key === 'Delete' || e.key === 'Backspace') { if (this.selection.length) { e.preventDefault(); this.removeMany(this.selection); } }
        else if (e.key === 'Escape') {
          if (this.draft) this.cancelDraft();
          else { this.setTool('select'); this.select(null); }
        } else if ((e.key === 'd' || e.key === 'D') && (e.ctrlKey || e.metaKey)) { e.preventDefault(); if (this.selection.length) this.duplicateSelection(); }
        else if ((e.key === 'q' || e.key === 'e') && this.selection.length) {
          const step = RT.rad(this.grid.snapRot ? this.grid.rotStep : 5);
          for (const o of this.selection) {
            if (o.type === 'point' || o.type === 'receiver') continue;
            let a = o.angle + (e.key === 'e' ? step : -step);
            a = Math.atan2(Math.sin(a), Math.cos(a)); // keep within ±180°
            o.angle = this.snapAngle(a);
            this.objectChanged(o);
          }
          this.inspector.refresh();
        } else {
          const keys = TOOL_KEYS[this.ws];
          const t = keys[e.key] || keys[e.key.toLowerCase()]; // exact case first (Shift+L), then plain
          if (t && !e.ctrlKey && !e.metaKey) this.setTool(t);
        }
        if (e.key === '0') this.r2d.resetView();
        if (e.key === '=' || e.key === '+') this.r2d.zoomAt(this.r2d.cssW / 2, this.r2d.cssH / 2, 1.25);
        if (e.key === '-') this.r2d.zoomAt(this.r2d.cssW / 2, this.r2d.cssH / 2, 0.8);
        if (e.key === '[') this.togglePanel('tools');
        if (e.key === ']') this.togglePanel('inspector');
        if (e.key === '\\') this.togglePanel('scope');
        if (e.key === '1') this.setView('2d');
        if (e.key === '2') this.setView('3d');
        if (e.key === '3') this.setView('split');
      });
    }
  }

  window.addEventListener('DOMContentLoaded', () => { RT.app = new App(); });
})();
