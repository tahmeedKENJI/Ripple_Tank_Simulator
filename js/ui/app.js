// Application controller: owns the simulation, the two workspaces and their
// object lists, wires up the toolbar, pointer editing in the 2D view and the
// animation loop, and saves the page state.
(function () {
  const K = RT.const;
  const O = RT.objects;
  const $ = (sel) => document.querySelector(sel);

  /** Workspaces: each keeps its own objects and tank size. */
  const WORKSPACES = {
    tank: { label: 'Ripple tank', tank: [K.W, K.H], preset: 'double-slit' },
    doppler: { label: 'Doppler Zone', tank: [600, 320], preset: 'doppler-pass' },
  };

  /** Tool keys per workspace (selection tools are shared). */
  const TOOL_KEYS = {
    tank: { v: 'select', m: 'boxsel', o: 'lasso', d: 'delete', p: 'point', w: 'linesrc', a: 'array', h: 'headlight', k: 'laser', r: 'receiver', y: 'rxarray', l: 'line', b: 'parabola', x: 'box', c: 'circle', n: 'lens' },
    // Obstacles share the tank's keys, except Line and Circle (taken by the
    // draw tools), which move to Shift+L and Shift+C.
    doppler: { v: 'select', m: 'boxsel', o: 'lasso', d: 'delete', l: 'dline', c: 'dcircle', g: 'pen', f: 'free', p: 'point', r: 'receiver', L: 'line', b: 'parabola', x: 'box', C: 'circle', n: 'lens' },
  };

  /** Doppler Zone draw tools and the path shape each one makes. */
  const DRAW_TOOLS = { dline: 'line', dcircle: 'circle', pen: 'pen', free: 'free' };

  /** Hints shown over the 2D view while a tool needs explaining. */
  const TOOL_HINTS = {
    boxsel: 'Drag a box around objects to select them · Shift adds to the selection',
    lasso: 'Draw around objects to select them · Shift adds to the selection',
    delete: 'Click an object, or drag across several, to delete them',
    dline: 'Drag from the start of the path to its end',
    dcircle: 'Drag from the centre outwards · the path starts on the right and runs clockwise',
    pen: 'Click to add points · drag to curve · click the first point to close · double-click or Enter to finish · Backspace removes a point · Esc cancels',
    free: 'Drag to draw the path',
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
      this.spaces = {
        tank: { objects: [], tank: WORKSPACES.tank.tank.slice(), visited: true },
        doppler: { objects: [], tank: WORKSPACES.doppler.tank.slice(), visited: false },
      };
      this.objects = this.spaces.tank.objects; // the active workspace's objects
      this.selection = [];
      this.tool = 'select';
      this.running = true;
      // Playback speed as a fraction of real time (1 = 2 x wave speed steps per second).
      this.speed = 0.1;
      this.waveSpeed = K.C_DEFAULT; // open-water wave speed, mm/s (shared by both workspaces)
      this.stepAcc = 0;
      this.lastFrame = null;
      this.gain = 2.5;
      this.scopeSpan = 0.5;
      this.scopeRange = 'auto'; // receivers' vertical range: 'auto' (each lane), 'shared' or 'fixed'
      this.scopeFixed = 0.5;    // ± value used when the range is fixed
      this.view = '2d';
      // Gridlines (spacing mm, opacity 0..1) and snapping of the pivot / rotation.
      this.grid = { step: 10, opacity: 0.25, snap: false, snapRot: false, rotStep: 15 };
      const saved = this.readSaved();
      if (saved) this.applySavedSettings(saved);
      try { RT.setCustomColors(JSON.parse(localStorage.getItem('rt.custom') || '{}')); } catch (e) { /* ignore */ }
      let savedTheme = 'midnight';
      try { savedTheme = localStorage.getItem('rt.theme') || savedTheme; } catch (e) { /* ignore */ }
      RT.applyTheme(savedTheme);
      document.body.dataset.ws = this.ws;
      this.colors = { ...RT.theme.wave };
      this.tankDrag = null; // live preview while dragging a tank edge
      this.draft = null;    // path being drawn (Doppler Zone)
      this.marquee = null;  // box-select rectangle
      this.lasso = null;    // lasso-select outline
      this.mediumDirty = true;
      this.elementsDirty = true;
      this.drag = null;

      this.recorder = new RT.Recorder();
      this.r2d = new RT.Render2D($('#c2d'), this);
      this.r3d = new RT.Render3D($('#c3d'), this);
      this.scope = new RT.Scope($('#scope'), this);
      this.inspector = new RT.Inspector($('#props'), $('#objlist'), this);

      this.bindToolbar();
      this.bindPanels();
      this.bindCanvas();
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
      if (o.type === 'rxarray') this.recorder.sync(this.objects); // element count may have changed
      if (o.type === 'path') {
        // What it carries can change its kind; its geometry may have changed.
        O.syncPathKind(o);
        RT.paths.invalidate(o);
        this.elementsDirty = true;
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

    resetWaves() {
      this.sim.clearField();
      for (const o of this.objects) if (o.kind === 'source') o.start = 0;
      RT.paths.resetAll(this.objects);
      this.recorder.clear();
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

    /** Wave speed controls and the line under them. */
    showWaveSpeed() {
      const c = this.waveSpeed;
      $('#waveSpeed').value = c;
      if (document.activeElement !== $('#waveSpeedNum')) $('#waveSpeedNum').value = c;
      const sharp = Math.floor(c / K.MIN_CELLS_PER_WAVE); // highest frequency with >= 6 cells per wavelength
      $('#waveInfo').textContent = (sharp >= K.FREQ_MAX ? `Every frequency up to ${K.FREQ_MAX} Hz stays sharp` : `Waves stay sharp up to ${sharp} Hz`)
        + ` · paths move at up to ${2 * c} mm/s (Mach 2).`;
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
        if (o.type === 'path') RT.paths.invalidate(o);
      }
      this.mediumDirty = this.elementsDirty = true;
      $('#tankW').value = W;
      $('#tankH').value = H;
      this.r2d.zoom = 1;
      this.r2d.resize();
      this.r3d.resetCamera();
      this.inspector.build(); // size limits in the schema follow the tank
    }

    // -------------------------------------------------------- workspaces

    /** Make `ws` the active workspace (without storing the current one). */
    enterWorkspace(ws) {
      this.cancelDraft();
      this.ws = ws;
      const sp = this.spaces[ws];
      this.objects = sp.objects;
      this.selection = [];
      this.r2d.hover = null;
      document.body.dataset.ws = ws;
      document.querySelectorAll('#wsSeg button').forEach((b) => b.classList.toggle('on', b.dataset.workspace === ws));
      // Shared tool buttons whose shortcut differs per workspace ("tank key|doppler key").
      document.querySelectorAll('.tool[data-keys]').forEach((b) => {
        if (!b.dataset.base) b.dataset.base = b.title;
        b.title = `${b.dataset.base} (${b.dataset.keys.split('|')[ws === 'tank' ? 0 : 1]})`;
      });
      this.resizeTank(sp.tank[0], sp.tank[1]);
      for (const o of this.objects) if (o.type === 'path') RT.paths.invalidate(o);
      this.mediumDirty = this.elementsDirty = true;
      this.resetWaves();
      this.recorder.sync(this.objects);
      this.fillPresets();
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
      this.enterWorkspace(ws);
      const sp = this.spaces[ws];
      if (!sp.visited) {
        sp.visited = true;
        if (!sp.objects.length) this.loadPreset(WORKSPACES[ws].preset);
      }
    }

    /** Fill the preset menu with the active workspace's presets. */
    fillPresets() {
      const preset = $('#preset');
      preset.innerHTML = '<option value="">Load preset…</option>' +
        Object.entries(RT.presets).filter(([, p]) => (p.ws || 'tank') === this.ws)
          .map(([k, p]) => `<option value="${k}">${p.label}</option>`).join('');
    }

    // -------------------------------------------------------- appearance

    /** Switch theme: interface, canvases, object palette and wave colours. */
    setTheme(name) {
      RT.applyTheme(name);
      try { localStorage.setItem('rt.theme', RT.themeName); } catch (e) { /* ignore */ }
      $('#theme').value = RT.themeName;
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
      this.r2d.setColors(peak, trough, flat);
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
      });
    }

    save() {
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
        step: num(g.step, 2, 200, this.grid.step),
        opacity: num(g.opacity, 0, 1, this.grid.opacity),
        snap: g.snap === true,
        snapRot: g.snapRot === true,
        rotStep: num(g.rotStep, 0.5, 180, this.grid.rotStep),
      };
    }

    /** Rebuild the saved workspaces. Returns false if there is nothing usable. */
    restoreScene(s) {
      try {
        let raw;
        if (s.v === 2 && s.spaces) raw = s.spaces;
        else if (Array.isArray(s.objects) && Array.isArray(s.tank)) raw = { tank: { tank: s.tank, objects: s.objects, visited: true } };
        else return false;
        const build = (x, def, visited) => ({
          tank: x && Array.isArray(x.tank) ? [+x.tank[0] || def[0], +x.tank[1] || def[1]] : def.slice(),
          objects: x && Array.isArray(x.objects) ? x.objects.map((o) => O.restore(o)).filter(Boolean) : [],
          visited: x ? x.visited !== false : visited,
        });
        this.spaces = {
          tank: build(raw.tank, WORKSPACES.tank.tank, true),
          doppler: build(raw.doppler, WORKSPACES.doppler.tank, false),
        };
        O.importCounters(s.names, [...this.spaces.tank.objects, ...this.spaces.doppler.objects]);
        this.enterWorkspace(s.ws === 'doppler' ? 'doppler' : 'tank');
        $('#edges').value = this.sim.edges;
        if (s.colors && s.colors.peak) this.setColors(s.colors);
        return true;
      } catch (e) {
        console.warn('Could not restore the saved tank', e);
        this.spaces.tank.objects = [];
        this.spaces.doppler.objects = [];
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
      if (this.mediumDirty) {
        O.rasterize(this.sim, this.objects);
        this.mediumDirty = false;
      }
      if (this.elementsDirty) {
        O.buildElements(this.sim, this.objects);
        this.elementsDirty = false;
      }
    }

    advance(steps) {
      this.rebuild();
      for (let k = 0; k < steps; k++) {
        RT.paths.advanceAll(this.objects, this.sim, K.DT); // moving sources and receivers
        this.sim.step();
        this.recorder.record(this.sim, this.objects);
      }
    }

    frame(now) {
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
      if (this.view !== '3d') this.r2d.draw();
      if (this.view !== '2d') this.r3d.draw();
      this.scope.draw();
      $('#clock').textContent = `t = ${this.sim.time.toFixed(2)} s`;
      if ((this.saveTimer += dt) > 1) { this.saveTimer = 0; this.save(); }
      requestAnimationFrame(this.frame);
    }

    // --------------------------------------------------------------- UI

    setView(v) {
      this.view = v;
      document.querySelectorAll('#viewSeg button').forEach((b) => b.classList.toggle('on', b.dataset.view === v));
      $('#view2d').classList.toggle('hidden', v === '3d');
      $('#view3d').classList.toggle('hidden', v === '2d');
      this.resize();
    }

    setTool(t) {
      if (t !== this.tool) this.cancelDraft();
      this.tool = t;
      document.querySelectorAll('.tool').forEach((b) => b.classList.toggle('on', b.dataset.tool === t));
      $('#c2d').style.cursor = t === 'select' ? 'default' : 'crosshair';
      if (t === 'lens') $('#material').value = 'refractive';
      const hint = $('#drawHint');
      hint.textContent = TOOL_HINTS[t] || '';
      hint.classList.toggle('hidden', !TOOL_HINTS[t]);
    }

    setRunning(r) {
      this.running = r;
      $('#btnPlay').textContent = r ? '❚❚ Pause' : '▶ Play';
      $('#btnPlay').classList.toggle('on', !r);
    }

    resize() {
      this.r2d.resize();
      this.r3d.resize();
      this.scope.resize();
    }

    bindToolbar() {
      // Buttons should not keep focus, or Space would both press them and toggle play.
      document.addEventListener('click', (e) => { const b = e.target.closest && e.target.closest('button'); if (b) b.blur(); });
      $('#btnPlay').addEventListener('click', () => this.setRunning(!this.running));
      $('#btnStep').addEventListener('click', () => { this.setRunning(false); this.advance(K.STEP_BUTTON_STEPS); });
      $('#btnResetWaves').addEventListener('click', () => this.resetWaves());
      $('#btnClear').addEventListener('click', () => this.clearAll());
      document.querySelectorAll('#wsSeg button').forEach((b) => b.addEventListener('click', () => this.setWorkspace(b.dataset.workspace)));
      document.querySelectorAll('#viewSeg button').forEach((b) => b.addEventListener('click', () => this.setView(b.dataset.view)));
      document.querySelectorAll('.tool').forEach((b) => b.addEventListener('click', () => this.setTool(b.dataset.tool)));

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
      $('#edges').addEventListener('change', (e) => { this.sim.edges = e.target.value; this.mediumDirty = true; });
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
      $('#tankFit').addEventListener('click', () => {
        // Match the tank's aspect ratio to the 2D view, keeping its area.
        const v = $('#view2d').getBoundingClientRect();
        const area = this.sim.W * this.sim.H;
        const aspect = Math.max(0.2, (v.width - 36) / Math.max(1, v.height - 36));
        this.resizeTank(Math.sqrt(area * aspect), Math.sqrt(area / aspect));
      });

      // Grid: spacing, gridline opacity, snapping
      const gridStep = $('#gridStep'), op = $('#gridOpacity'), opNum = $('#gridOpacityNum');
      const snapMove = $('#snapMove'), snapRot = $('#snapRot'), rotStep = $('#rotStep');
      const showGrid = () => {
        gridStep.value = this.grid.step;
        op.value = opNum.value = Math.round(this.grid.opacity * 100);
        snapMove.checked = this.grid.snap;
        snapRot.checked = this.grid.snapRot;
        rotStep.value = this.grid.rotStep;
        rotStep.disabled = !this.grid.snapRot;
      };
      showGrid();
      const numBox = (box, lo, hi, set) => {
        box.addEventListener('input', () => { const v = parseFloat(box.value); if (Number.isFinite(v) && v >= lo && v <= hi) set(v); });
        box.addEventListener('change', () => { const v = parseFloat(box.value); if (Number.isFinite(v)) set(RT.clamp(v, lo, hi)); showGrid(); });
        box.addEventListener('keydown', (e) => { if (e.key === 'Enter') box.blur(); });
      };
      numBox(gridStep, 2, 200, (v) => { this.grid.step = v; });
      numBox(opNum, 0, 100, (v) => { this.grid.opacity = v / 100; op.value = v; });
      numBox(rotStep, 0.5, 180, (v) => { this.grid.rotStep = v; });
      op.addEventListener('input', () => { this.grid.opacity = +op.value / 100; opNum.value = op.value; });
      snapMove.addEventListener('change', () => { this.grid.snap = snapMove.checked; showGrid(); });
      snapRot.addEventListener('change', () => { this.grid.snapRot = snapRot.checked; showGrid(); });

      // 2D zoom controls
      const zoomBy = (f) => this.r2d.zoomAt(this.r2d.cssW / 2, this.r2d.cssH / 2, f);
      $('#zoomIn').addEventListener('click', () => zoomBy(1.25));
      $('#zoomOut').addEventListener('click', () => zoomBy(0.8));
      $('#zoomFit').addEventListener('click', () => this.r2d.resetView());
      this.r2d.onViewChange = (z) => { $('#zoomLabel').textContent = Math.round(z * 100) + '%'; };

      // Wave colours
      $('#peakColor').addEventListener('input', (e) => this.setColors({ peak: e.target.value }));
      $('#flatColor').addEventListener('input', (e) => this.setColors({ flat: e.target.value }));
      $('#troughColor').addEventListener('input', (e) => this.setColors({ trough: e.target.value }));
      $('#colorReset').addEventListener('click', () => this.setColors({ ...RT.theme.wave }));

      // Theme, and the Custom theme's colours
      const themeSel = $('#theme');
      themeSel.innerHTML = Object.entries(RT.themes).map(([k, t]) => `<option value="${k}">${t.label}</option>`).join('');
      themeSel.value = RT.themeName;
      themeSel.addEventListener('change', () => this.setTheme(themeSel.value));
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

      const preset = $('#preset');
      this.fillPresets();
      preset.addEventListener('change', () => {
        if (preset.value) this.loadPreset(preset.value);
        preset.value = '';
        preset.blur();
      });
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

    /** Pointer down with a draw tool: start (or extend) a path drawing. */
    drawDown(tool, gx, gy, e) {
      const W = this.sim.W - 1, H = this.sim.H - 1;
      const p = [this.snapPos(gx, W, e.altKey), this.snapPos(gy, H, e.altKey)];
      const keep = e.shiftKey;
      const shape = DRAW_TOOLS[tool];
      if (shape === 'line') this.draft = { shape, a: p, b: p.slice(), keep };
      else if (shape === 'circle') this.draft = { shape, c: p, r: 0, keep };
      else if (shape === 'free') this.draft = { shape, pts: [[RT.clamp(gx, 0, W), RT.clamp(gy, 0, H)]], keep };
      else {
        if (!this.draft || this.draft.shape !== 'pen') this.draft = { shape: 'pen', anchors: [], keep };
        const d = this.draft, A = d.anchors;
        if (A.length >= 3) {
          // Clicking the first anchor closes the path (a loop needs three points).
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
      if (d.shape === 'line') d.b = [this.snapPos(gx, W, e.altKey), this.snapPos(gy, H, e.altKey)];
      else if (d.shape === 'circle') {
        let r = Math.hypot(gx - d.c[0], gy - d.c[1]);
        if (this.grid.snap && !e.altKey) r = Math.round(r / this.grid.step) * this.grid.step;
        d.r = r;
      } else if (d.shape === 'free') {
        const last = d.pts[d.pts.length - 1];
        if (Math.hypot(gx - last[0], gy - last[1]) >= 0.8) d.pts.push([RT.clamp(gx, 0, W), RT.clamp(gy, 0, H)]);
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
        d.pts = RT.paths.simplify(d.pts, 0.6);
        let L = 0;
        for (let i = 1; i < d.pts.length; i++) L += Math.hypot(d.pts[i][0] - d.pts[i - 1][0], d.pts[i][1] - d.pts[i - 1][1]);
        ok = d.pts.length >= 2 && L >= 3;
      }
      if (ok) this.createPath(d);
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
      if (A.length >= 2) this.createPath(d);
      else this.draft = null;
    }

    createPath(d) {
      const { x, y, opts } = RT.paths.fromDrawing(d);
      const o = O.create('path', x, y, opts);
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

    bindCanvas() {
      const c = $('#c2d');
      c.addEventListener('contextmenu', (e) => e.preventDefault());
      c.addEventListener('wheel', (e) => {
        e.preventDefault();
        const r = c.getBoundingClientRect();
        // Pinch-zoom on trackpads arrives as ctrl+wheel with small deltas.
        const k = e.ctrlKey ? 0.01 : 0.0015;
        this.r2d.zoomAt(e.clientX - r.left, e.clientY - r.top, Math.exp(-e.deltaY * k));
      }, { passive: false });
      c.addEventListener('dblclick', (e) => {
        if (this.tool === 'pen') { this.finishPen(); return; }
        const [gx, gy] = this.pointerGrid(e);
        if (this.tool === 'select' && !this.pick(gx, gy)) this.r2d.resetView();
      });
      c.addEventListener('pointerdown', (e) => {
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
        const [gx, gy] = this.pointerGrid(e);
        const d = this.drag;
        if (!d) {
          const picking = this.tool === 'select' || this.tool === 'delete';
          this.r2d.hover = picking ? this.pick(gx, gy) : null;
          if (this.draft && this.draft.shape === 'pen') this.draft.hover = [gx, gy];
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
      c.addEventListener('pointerleave', () => { this.r2d.hover = null; });
    }

    bindKeys() {
      window.addEventListener('keydown', (e) => {
        const tag = (e.target.tagName || '').toLowerCase();
        if (tag === 'input' || tag === 'select' || tag === 'textarea') return;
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
