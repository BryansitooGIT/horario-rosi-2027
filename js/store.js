const Store = {
  KEY: 'rosi-lopez-jaimez-horario-2027',
  state: null,
  initialCursor() {
    const t = U.todayKey();
    return U.inYear(t) ? t : `${YEAR}-01-01`;
  },
  defaultHolidays() {
    return DEFAULT_HOLIDAYS.reduce((o, h) => {
      o[h.date] = { name: h.name, scope: h.scope };
      return o;
    }, {});
  },
  fresh() {
    return {
      version: 1,
      theme: 'dark',
      view: 'month',
      cursor: Store.initialCursor(),
      filter: null,
      defaults: { M: 'm7', T: 't14' },
      vacationTotal: 22,
      personalTotal: 2,
      days: {},
      holidays: Store.defaultHolidays()
    };
  },
  isObj(v) {
    return Boolean(v) && typeof v === 'object' && !Array.isArray(v);
  },
  count(v, fallback) {
    return typeof v === 'number' && Number.isFinite(v) ? Math.max(0, Math.round(v)) : fallback;
  },
  merge(src) {
    const base = Store.fresh();
    if (!Store.isObj(src)) return base;
    const def = Store.isObj(src.defaults) ? src.defaults : {};
    const days = {};
    if (Store.isObj(src.days)) {
      Object.entries(src.days).forEach(([k, v]) => {
        if (U.inYear(k) && Store.isObj(v)) days[k] = v;
      });
    }
    const holidays = {};
    if (Store.isObj(src.holidays)) {
      Object.entries(src.holidays).forEach(([k, v]) => {
        if (U.inYear(k) && Store.isObj(v)) holidays[k] = { name: String(v.name || 'Festivo'), scope: HOLIDAY_SCOPES.includes(v.scope) ? v.scope : 'Otro' };
      });
    }
    return {
      ...base,
      theme: src.theme === 'light' ? 'light' : 'dark',
      view: ['year', 'month', 'week'].includes(src.view) ? src.view : base.view,
      cursor: U.inYear(src.cursor) ? src.cursor : base.cursor,
      defaults: {
        M: SCHEDULES[def.M] && SCHEDULES[def.M].shift === 'M' ? def.M : 'm7',
        T: SCHEDULES[def.T] && SCHEDULES[def.T].shift === 'T' ? def.T : 't14'
      },
      vacationTotal: Store.count(src.vacationTotal, base.vacationTotal),
      personalTotal: Store.count(src.personalTotal, base.personalTotal),
      days,
      holidays: Store.isObj(src.holidays) ? holidays : base.holidays
    };
  },
  load() {
    let raw = null;
    try {
      raw = JSON.parse(localStorage.getItem(Store.KEY));
    } catch (e) {
      raw = null;
    }
    Store.state = Store.merge(raw);
  },
  save() {
    try {
      const { filter, ...data } = Store.state;
      localStorage.setItem(Store.KEY, JSON.stringify(data));
      return true;
    } catch (e) {
      return false;
    }
  },
  wipe() {
    try {
      localStorage.removeItem(Store.KEY);
    } catch (e) {
      return;
    }
  }
};
