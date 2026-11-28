const App = {
  today: U.todayKey(),
  swapMode: false,
  swapFirst: null,
  toastTimer: null,
  $(id) {
    return document.getElementById(id);
  },
  init() {
    Store.load();
    DayModal.bind();
    HolidayDialog.bind();
    SettingsDialog.bind();
    App.bind();
    App.render();
    Sync.init();
  },
  bounds() {
    const s = Store.state;
    if (s.view === 'year') return [false, false];
    if (s.view === 'month') {
      const m = U.parse(s.cursor).m;
      return [m > 0, m < 11];
    }
    const mon = U.monday(s.cursor);
    return [U.num(mon) > U.num(`${YEAR}-01-01`), U.num(U.addDays(mon, 7)) <= U.num(`${YEAR}-12-31`)];
  },
  render() {
    const s = Store.state;
    document.documentElement.dataset.theme = s.theme;
    document.querySelector('meta[name="theme-color"]').setAttribute('content', s.theme === 'dark' ? '#160c12' : '#fff5f9');
    App.$('btnTheme').querySelector('use').setAttribute('href', s.theme === 'dark' ? '#i-sun' : '#i-moon');
    document.querySelectorAll('#viewTabs [data-view]').forEach(b => {
      const on = b.dataset.view === s.view;
      b.classList.toggle('on', on);
      b.setAttribute('aria-selected', on);
    });
    App.$('periodTitle').textContent = Views.title();
    const view = App.$('view');
    view.className = `view view-${s.view}`;
    view.innerHTML = Views[s.view]();
    App.$('dashboard').innerHTML = Views.dashboard();
    App.$('legend').innerHTML = Views.legend();
    const [canPrev, canNext] = App.bounds();
    App.$('prev').disabled = !canPrev;
    App.$('next').disabled = !canNext;
    App.$('btnSwap').classList.toggle('on', App.swapMode);
    App.$('swapBanner').hidden = !App.swapMode;
    App.$('swapText').textContent = App.swapFirst
      ? `Primer día: ${U.shortDate(App.swapFirst)} (${Sched.resolve(App.swapFirst).shift}). Ahora elige el segundo día.`
      : 'Modo intercambio: elige el primer día del calendario.';
  },
  commit(msg) {
    if (!Sync.token && Sync.isDirty()) {
      Sync.revert();
      App.render();
      App.toast('Modo solo lectura: activa la edición en Ajustes para guardar cambios');
      return;
    }
    Store.save();
    App.render();
    if (Sync.hasPending()) Sync.schedule();
    if (msg) App.toast(msg);
  },
  toast(msg) {
    const t = App.$('toast');
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(App.toastTimer);
    App.toastTimer = setTimeout(() => t.classList.remove('show'), 2400);
  },
  move(dir) {
    const s = Store.state;
    const [canPrev, canNext] = App.bounds();
    if ((dir < 0 && !canPrev) || (dir > 0 && !canNext)) return;
    if (s.view === 'month') s.cursor = U.key(YEAR, U.parse(s.cursor).m + dir, 1);
    if (s.view === 'week') {
      const k = U.addDays(U.monday(s.cursor), 7 * dir);
      s.cursor = U.inYear(k) ? k : `${YEAR}-01-01`;
    }
    App.commit();
  },
  goTo(view, cursor) {
    Store.state.view = view;
    if (cursor) Store.state.cursor = U.inYear(cursor) ? cursor : `${YEAR}-01-01`;
    App.commit();
  },
  toggleSwap(force) {
    App.swapMode = typeof force === 'boolean' ? force : !App.swapMode;
    App.swapFirst = null;
    App.render();
  },
  onDay(key) {
    if (!U.inYear(key)) return;
    if (!App.swapMode) {
      DayModal.open(key);
      return;
    }
    if (!App.swapFirst) {
      App.swapFirst = key;
      App.render();
      return;
    }
    if (App.swapFirst === key) {
      App.swapFirst = null;
      App.render();
      return;
    }
    const first = App.swapFirst;
    Sched.swap(first, key);
    App.swapMode = false;
    App.swapFirst = null;
    App.commit(`Intercambiado ${U.shortDate(first)} ⇄ ${U.shortDate(key)}`);
  },
  bind() {
    App.$('viewTabs').addEventListener('click', e => {
      const b = e.target.closest('[data-view]');
      if (b) App.goTo(b.dataset.view);
    });
    App.$('prev').addEventListener('click', () => App.move(-1));
    App.$('next').addEventListener('click', () => App.move(1));
    App.$('today').addEventListener('click', () => {
      Store.state.cursor = U.inYear(App.today) ? App.today : `${YEAR}-01-01`;
      App.commit();
    });
    App.$('view').addEventListener('click', e => {
      const m = e.target.closest('[data-month]');
      if (m) {
        App.goTo('month', U.key(YEAR, Number(m.dataset.month), 1));
        return;
      }
      const w = e.target.closest('[data-week]');
      if (w) {
        App.goTo('week', w.dataset.week);
        return;
      }
      const d = e.target.closest('[data-key]');
      if (d && !d.disabled) App.onDay(d.dataset.key);
    });
    App.$('legend').addEventListener('click', e => {
      const b = e.target.closest('[data-filter]');
      if (!b) return;
      const f = b.dataset.filter || null;
      Store.state.filter = Store.state.filter === f ? null : f;
      App.render();
    });
    App.$('dashboard').addEventListener('change', e => {
      const t = e.target.closest('[data-setting]');
      if (!t) return;
      Store.state[t.dataset.setting] = Math.max(0, parseInt(t.value, 10) || 0);
      App.commit('Contador actualizado');
    });
    App.$('dashboard').addEventListener('click', e => {
      if (e.target.closest('[data-open="holidays"]')) {
        HolidayDialog.open();
        return;
      }
      const d = e.target.closest('[data-key]');
      if (d) DayModal.open(d.dataset.key);
    });
    App.$('btnSwap').addEventListener('click', () => App.toggleSwap());
    App.$('swapCancel').addEventListener('click', () => App.toggleSwap(false));
    App.$('btnHolidays').addEventListener('click', HolidayDialog.open);
    App.$('btnSettings').addEventListener('click', SettingsDialog.open);
    App.$('syncState').addEventListener('click', SettingsDialog.open);
    App.$('btnIcs').addEventListener('click', Exporter.downloadIcs);
    App.$('btnPrint').addEventListener('click', () => window.print());
    App.$('btnExport').addEventListener('click', Exporter.downloadJson);
    App.$('btnImport').addEventListener('click', () => App.$('importFile').click());
    App.$('importFile').addEventListener('change', e => {
      const file = e.target.files[0];
      e.target.value = '';
      if (file) Exporter.importJson(file);
    });
    App.$('btnTheme').addEventListener('click', () => {
      Store.state.theme = Store.state.theme === 'dark' ? 'light' : 'dark';
      App.commit();
    });
    document.addEventListener('click', e => {
      const c = e.target.closest('[data-close]');
      if (c) {
        c.closest('dialog').close();
        return;
      }
      if (e.target.tagName === 'DIALOG') e.target.close();
    });
    document.addEventListener('keydown', e => {
      if (document.querySelector('dialog[open]')) return;
      if (e.target.closest && e.target.closest('input, textarea, select')) return;
      if (e.key === 'ArrowLeft') App.move(-1);
      else if (e.key === 'ArrowRight') App.move(1);
      else if (e.key === 'Escape' && App.swapMode) App.toggleSwap(false);
    });
  }
};

App.init();
