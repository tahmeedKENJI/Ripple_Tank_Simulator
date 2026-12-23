// Beam pattern viewport: a polar plot of the far-field pattern computed by
// RT.FarField (see core/farfield.js), in dB or linear.
//
// The plot is drawn the way the tank is seen from above: 0° points right,
// 90° down, -90° up (angles turn clockwise, like the Rotation setting).
(function () {
  const TC = () => RT.theme.canvas;
  const FLOOR_DB = -40;

  class BeamView {
    constructor(canvas, app) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d');
      this.app = app;
      this.scale = 'db'; // 'db' or 'linear'
    }

    resize() {
      const r = this.canvas.parentElement.getBoundingClientRect();
      const dpr = window.devicePixelRatio || 1;
      this.cssW = Math.max(10, r.width);
      this.cssH = Math.max(10, r.height);
      this.canvas.width = Math.round(this.cssW * dpr);
      this.canvas.height = Math.round(this.cssH * dpr);
      this.canvas.style.width = this.cssW + 'px';
      this.canvas.style.height = this.cssH + 'px';
      this.dpr = dpr;
    }

    /** Radius (0..1) for a linear magnitude in the current scale. */
    radius(v) {
      if (this.scale === 'linear') return v;
      const db = 20 * Math.log10(Math.max(v, 1e-9));
      return Math.max(0, (db - FLOOR_DB) / -FLOOR_DB);
    }

    draw() {
      const { ctx } = this;
      const app = this.app, T = TC();
      ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
      ctx.fillStyle = T.bg;
      ctx.fillRect(0, 0, this.cssW, this.cssH);
      const top = 42; // room for the two readout lines
      const cx = this.cssW / 2, cy = top + (this.cssH - top) / 2;
      const R = Math.max(20, Math.min(this.cssW / 2 - 34, (this.cssH - top) / 2 - 22));
      ctx.font = T.font;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      // Rings and spokes.
      ctx.strokeStyle = T.ink;
      ctx.lineWidth = 1;
      const rings = this.scale === 'db' ? [0, -10, -20, -30] : [1, 0.75, 0.5, 0.25];
      for (const v of rings) {
        const r = R * (this.scale === 'db' ? (v - FLOOR_DB) / -FLOOR_DB : v);
        ctx.globalAlpha = v === rings[0] ? 0.5 : 0.22;
        ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.stroke();
      }
      ctx.globalAlpha = 0.18;
      ctx.beginPath();
      for (let a = 0; a < 360; a += 30) {
        const t = (a * Math.PI) / 180;
        ctx.moveTo(cx, cy); ctx.lineTo(cx + R * Math.cos(t), cy + R * Math.sin(t));
      }
      ctx.stroke();
      ctx.globalAlpha = 1;
      // Angle labels (tank directions).
      for (let a = -150; a <= 180; a += 30) {
        const t = (a * Math.PI) / 180;
        this.text(`${a}°`, cx + (R + 17) * Math.cos(t), cy + (R + 12) * Math.sin(t), T.ink, 0.85);
      }
      // Ring labels along the -60° spoke.
      rings.forEach((v) => {
        const r = R * (this.scale === 'db' ? (v - FLOOR_DB) / -FLOOR_DB : v);
        const t = (-60 * Math.PI) / 180;
        this.text(this.scale === 'db' ? `${v} dB` : `${v}`, cx + r * Math.cos(t) + 4, cy + r * Math.sin(t), T.ink, 0.8);
      });

      const ff = app.farfield;
      const msg = (m) => { ctx.textAlign = 'left'; this.text(m, 10, 13, T.ink, 1, 'left'); };
      // Where the numbers come from (the dotted line is drawn in the 2D views).
      this.text('From the field on the dotted line in the tank · 0° = right, clockwise', 10, 31, T.ink, 1, 'left');
      if (app.sim.edges !== 'absorb') { msg('The far field needs absorbing edges (Edges in the ribbon).'); return; }
      if (!app.objects.some((o) => o.kind === 'source' || (o.type === 'path' && o.carries === 'source'))) { msg('Add a source to see its beam pattern.'); return; }
      const pat = app.beamPattern;
      if (!pat) { msg(`Collecting ${ff.freq.toFixed(1)} Hz…`); return; }
      // The pattern.
      ctx.beginPath();
      const n = pat.length;
      for (let j = 0; j <= n; j++) {
        const t = (2 * Math.PI * (j % n)) / n, r = R * this.radius(pat[j % n]);
        const x = cx + r * Math.cos(t), y = cy + r * Math.sin(t);
        if (j === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.closePath();
      ctx.fillStyle = T.accent;
      ctx.globalAlpha = 0.18;
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.strokeStyle = T.accent;
      ctx.lineWidth = 2;
      ctx.lineJoin = 'round';
      ctx.stroke();
      // Peak direction and -3 dB width.
      const L = RT.farfieldLobe(pat);
      const tp = (L.peak * Math.PI) / 180;
      ctx.setLineDash([4, 4]);
      ctx.strokeStyle = T.ink;
      ctx.globalAlpha = 0.6;
      ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + R * Math.cos(tp), cy + R * Math.sin(tp)); ctx.stroke();
      ctx.setLineDash([]);
      ctx.globalAlpha = 1;
      const settling = ff.settled(app.sim) ? '' : ' · settling…';
      msg(`${ff.freq.toFixed(1)} Hz · peak ${L.peak.toFixed(0)}° · −3 dB width ${L.width.toFixed(1)}°${settling}`);
    }

    text(s, x, y, color, alpha = 1, align = 'center') {
      const ctx = this.ctx, T = TC();
      ctx.save();
      ctx.textAlign = align;
      ctx.globalAlpha = alpha;
      ctx.lineWidth = T.haloWidth || 3;
      ctx.lineJoin = 'round';
      ctx.strokeStyle = T.halo;
      ctx.strokeText(s, x, y);
      ctx.fillStyle = color;
      ctx.fillText(s, x, y);
      ctx.restore();
    }
  }

  RT.BeamView = BeamView;
})();
