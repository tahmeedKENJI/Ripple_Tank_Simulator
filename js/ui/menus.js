// Menu bar, floating tooltips and dialogs.
//
// RT.MenuBar builds the menu bar from a definition (see App.menuDefinition):
//   [{ id, label, items: () => [item, ...] }, ...]
// where an item is one of
//   { label, key, action, checked, radio, disabled, sub }   (sub: items or () => items)
//   { sep: true }        a separator
//   { header: 'text' }   a small heading inside a menu
// Items are re-read every time a menu opens, so check marks, disabled
// states and lists (presets) are always current.
//
// RT.tips shows the data-tip text of the hovered or focused element in a
// floating label (the ribbon's icons have no visible text).
//
// RT.dialogs opens the <dialog> elements in index.html and offers confirm().
(function () {
  const $ = (s) => document.querySelector(s);

  class MenuBar {
    constructor(nav, menus) {
      this.nav = nav;
      this.menus = menus;
      this.openId = null;
      this.pops = []; // open popups, outermost first
      nav.innerHTML = '';
      this.buttons = menus.map((m) => {
        const b = document.createElement('button');
        b.className = 'menu-btn';
        b.textContent = m.label;
        b.setAttribute('role', 'menuitem');
        b.setAttribute('aria-haspopup', 'true');
        b.setAttribute('aria-expanded', 'false');
        b.dataset.menu = m.id;
        b.addEventListener('pointerdown', (e) => {
          e.preventDefault();
          if (this.openId === m.id) this.close(); else this.open(m.id);
        });
        b.addEventListener('pointerenter', () => { if (this.openId && this.openId !== m.id) this.open(m.id); });
        b.addEventListener('keydown', (e) => {
          if (e.key === 'Enter' || e.key === ' ' || e.key === 'ArrowDown') { e.preventDefault(); this.open(m.id, true); }
          else if (e.key === 'ArrowRight') { e.preventDefault(); this.moveTop(m.id, 1, false); }
          else if (e.key === 'ArrowLeft') { e.preventDefault(); this.moveTop(m.id, -1, false); }
        });
        nav.appendChild(b);
        return b;
      });
      document.addEventListener('pointerdown', (e) => {
        if (!this.openId) return;
        if (this.nav.contains(e.target) || this.pops.some((p) => p.contains(e.target))) return;
        this.close();
      });
      document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && this.openId) { e.preventDefault(); e.stopPropagation(); this.close(); } }, true);
      window.addEventListener('resize', () => this.close());
      window.addEventListener('blur', () => this.close());
    }

    get isOpen() { return !!this.openId; }

    /** Open top-level menu `id`; `focusFirst` moves keyboard focus into it. */
    open(id, focusFirst = false) {
      this.closePops(0);
      const m = this.menus.find((x) => x.id === id);
      const btn = this.buttons.find((b) => b.dataset.menu === id);
      this.buttons.forEach((b) => { b.classList.toggle('open', b === btn); b.setAttribute('aria-expanded', String(b === btn)); });
      this.openId = id;
      const r = btn.getBoundingClientRect();
      const pop = this.popup(typeof m.items === 'function' ? m.items() : m.items, 0);
      this.place(pop, r.left, r.bottom + 2);
      if (focusFirst) this.focusItem(pop, 0);
      if (window.RT && RT.tips) RT.tips.hide();
    }

    close() {
      this.closePops(0);
      this.openId = null;
      this.buttons.forEach((b) => { b.classList.remove('open'); b.setAttribute('aria-expanded', 'false'); });
    }

    moveTop(id, dir, openIt = true) {
      const i = this.menus.findIndex((x) => x.id === id);
      const next = this.menus[(i + dir + this.menus.length) % this.menus.length];
      if (openIt) this.open(next.id, true);
      else this.buttons.find((b) => b.dataset.menu === next.id).focus();
    }

    closePops(level) {
      while (this.pops.length > level) this.pops.pop().remove();
    }

    place(pop, x, y) {
      document.body.appendChild(pop);
      const w = pop.offsetWidth, h = pop.offsetHeight;
      pop.style.left = Math.max(4, Math.min(x, window.innerWidth - w - 4)) + 'px';
      pop.style.top = Math.max(4, Math.min(y, window.innerHeight - h - 4)) + 'px';
    }

    focusItem(pop, idx) {
      const items = [...pop.querySelectorAll('.mi:not([disabled])')];
      if (items.length) items[(idx + items.length) % items.length].focus();
    }

    /** Build one popup (level 0 = top menu, 1+ = submenus). */
    popup(items, level) {
      const pop = document.createElement('div');
      pop.className = 'menu-pop';
      pop.setAttribute('role', 'menu');
      for (const it of items) {
        if (!it) continue;
        if (it.sep) { const hr = document.createElement('div'); hr.className = 'menu-sep'; hr.setAttribute('role', 'separator'); pop.appendChild(hr); continue; }
        if (it.header) { const h = document.createElement('div'); h.className = 'menu-head'; h.textContent = it.header; pop.appendChild(h); continue; }
        const b = document.createElement('button');
        b.className = 'mi';
        const checkable = it.checked !== undefined;
        b.setAttribute('role', checkable ? (it.radio ? 'menuitemradio' : 'menuitemcheckbox') : 'menuitem');
        if (checkable) b.setAttribute('aria-checked', String(!!it.checked));
        if (it.disabled) b.disabled = true;
        const mark = checkable ? (it.checked ? (it.radio ? '●' : '✓') : '') : '';
        b.innerHTML = `<span class="mi-check">${mark}</span><span class="mi-label"></span><span class="mi-key"></span><span class="mi-sub">${it.sub ? '›' : ''}</span>`;
        b.querySelector('.mi-label').textContent = it.label;
        b.querySelector('.mi-key').textContent = it.key || '';
        if (it.sub) b.setAttribute('aria-haspopup', 'true');
        if (it.title) b.title = it.title;
        const openSub = (focus) => {
          this.closePops(level + 1);
          const subItems = typeof it.sub === 'function' ? it.sub() : it.sub;
          const r = b.getBoundingClientRect();
          const sp = this.popup(subItems, level + 1);
          this.place(sp, r.right - 2, r.top - 5);
          if (sp.offsetLeft < r.right - 10) sp.style.left = Math.max(4, r.left - sp.offsetWidth + 2) + 'px'; // no room on the right
          if (focus) this.focusItem(sp, 0);
        };
        b.addEventListener('pointerenter', () => {
          clearTimeout(this.subTimer);
          if (it.sub && !it.disabled) this.subTimer = setTimeout(() => openSub(false), 110);
          else this.subTimer = setTimeout(() => this.closePops(level + 1), 110);
        });
        b.addEventListener('click', () => {
          if (it.disabled) return;
          if (it.sub) { openSub(true); return; }
          this.close();
          if (it.action) it.action();
        });
        b.addEventListener('keydown', (e) => {
          const list = [...pop.querySelectorAll('.mi:not([disabled])')];
          const i = list.indexOf(b);
          if (e.key === 'ArrowDown') { e.preventDefault(); list[(i + 1) % list.length].focus(); }
          else if (e.key === 'ArrowUp') { e.preventDefault(); list[(i - 1 + list.length) % list.length].focus(); }
          else if (e.key === 'ArrowRight') { e.preventDefault(); if (it.sub) openSub(true); else this.moveTop(this.openId, 1); }
          else if (e.key === 'ArrowLeft') {
            e.preventDefault();
            if (level > 0) { this.closePops(level); const parent = this.pops[level - 1]; if (parent) parent.querySelector('.mi:focus-within, .mi') && this.focusItem(parent, 0); }
            else this.moveTop(this.openId, -1);
          } else if (e.key === 'Escape') {
            e.preventDefault();
            const id = this.openId;
            this.close();
            this.buttons.find((x) => x.dataset.menu === id).focus();
          }
        });
        pop.appendChild(b);
      }
      this.pops[level] = pop;
      return pop;
    }
  }

  // ------------------------------------------------------------- tooltips

  const tips = {
    el: null,
    timer: 0,
    target: null,
    init() {
      this.el = $('#tip');
      document.addEventListener('pointerover', (e) => {
        const t = e.target.closest && e.target.closest('[data-tip]');
        if (t === this.target) return;
        this.hide();
        if (!t) return;
        this.target = t;
        this.timer = setTimeout(() => this.show(t), 350);
      });
      document.addEventListener('focusin', (e) => {
        const t = e.target.closest && e.target.closest('[data-tip]');
        if (t && e.target.matches(':focus-visible')) { this.target = t; this.show(t); }
      });
      document.addEventListener('focusout', () => this.hide());
      document.addEventListener('pointerdown', () => this.hide());
      document.addEventListener('keydown', (e) => { if (e.key === 'Escape') this.hide(); });
    },
    show(t) {
      const text = t.dataset.tip;
      if (!text || !this.el) return;
      this.el.textContent = text;
      this.el.hidden = false;
      const r = t.getBoundingClientRect();
      const w = this.el.offsetWidth, h = this.el.offsetHeight;
      let x = r.left + r.width / 2 - w / 2, y = r.bottom + 8;
      if (y + h > window.innerHeight - 4) y = r.top - h - 8;
      this.el.style.left = Math.max(4, Math.min(x, window.innerWidth - w - 4)) + 'px';
      this.el.style.top = y + 'px';
    },
    hide() {
      clearTimeout(this.timer);
      this.target = null;
      if (this.el) this.el.hidden = true;
    },
  };

  // -------------------------------------------------------------- dialogs

  const dialogs = {
    init() {
      document.querySelectorAll('dialog.dlg').forEach((d) => {
        d.querySelectorAll('[data-close]').forEach((b) => b.addEventListener('click', () => d.close()));
        // Click on the backdrop closes.
        d.addEventListener('click', (e) => { if (e.target === d) d.close(); });
      });
    },
    open(id) {
      const d = $(id);
      if (d && !d.open) d.showModal();
      return d;
    },
    /** Ask a yes/no question; resolves true for OK. */
    confirm(title, text, okLabel = 'OK') {
      const d = $('#dlgConfirm');
      $('#dlgConfirmTitle').textContent = title;
      $('#dlgConfirmText').textContent = text;
      const ok = $('#dlgConfirmOk');
      ok.textContent = okLabel;
      return new Promise((resolve) => {
        let answer = false;
        const onOk = () => { answer = true; d.close(); };
        ok.addEventListener('click', onOk, { once: true });
        d.addEventListener('close', () => { ok.removeEventListener('click', onOk); resolve(answer); }, { once: true });
        d.showModal();
      });
    },
  };

  RT.MenuBar = MenuBar;
  RT.tips = tips;
  RT.dialogs = dialogs;
})();
