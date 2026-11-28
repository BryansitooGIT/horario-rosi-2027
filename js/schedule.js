function cycleId(key) {
  const diff = Math.floor((U.num(U.monday(key)) - U.num(ROT_ANCHOR)) / 7);
  if (diff < 0) return null;
  return (((ROT_ANCHOR_ID - 1 + diff) % CYCLE) + CYCLE) % CYCLE + 1;
}

function idText(id) {
  return id ? `Id ${id}` : 'Sin ciclo';
}

function shiftLetter(shift) {
  return shift === 'X' ? '?' : shift;
}

const Sched = {
  base(key) {
    const id = cycleId(key);
    return id ? ROTATION[id][U.weekday(key)] : 'X';
  },
  defaultSchedule(shift) {
    if (shift === 'N') return 'n22';
    if (shift === 'L' || shift === 'X') return null;
    return Store.state.defaults[shift];
  },
  resolve(key) {
    const s = Store.state;
    const o = s.days[key] || {};
    const id = cycleId(key);
    const wd = U.weekday(key);
    const base = id ? ROTATION[id][wd] : 'X';
    const shift = SHIFTS[o.shift] ? o.shift : base;
    let scheduleId = null;
    let start = '';
    let end = '';
    if (shift !== 'L' && shift !== 'X') {
      if (o.custom && o.custom.start && o.custom.end) {
        scheduleId = 'custom';
        start = o.custom.start;
        end = o.custom.end;
      } else {
        scheduleId = o.schedule && SCHEDULES[o.schedule] && SCHEDULES[o.schedule].shift === shift ? o.schedule : Sched.defaultSchedule(shift);
        start = SCHEDULES[scheduleId].start;
        end = SCHEDULES[scheduleId].end;
      }
    }
    const absence = ABSENCES[o.absence] ? o.absence : null;
    const worked = shift !== 'L' && shift !== 'X' && !absence;
    return {
      key,
      id,
      wd,
      base,
      shift,
      scheduleId,
      start,
      end,
      absence,
      worked,
      hours: worked ? U.duration(start, end) : 0,
      holiday: s.holidays[key] || null,
      note: typeof o.note === 'string' ? o.note : '',
      weekend: wd >= 5,
      modified: Boolean(shift !== base || o.schedule || o.custom || absence)
    };
  },
  clean(key, o) {
    const base = Sched.base(key);
    if (!SHIFTS[o.shift] || o.shift === base) delete o.shift;
    const shift = o.shift || base;
    const sch = SCHEDULES[o.schedule];
    if (!sch || shift === 'L' || shift === 'N' || sch.shift !== shift || o.schedule === Store.state.defaults[shift]) delete o.schedule;
    if (!o.custom || !o.custom.start || !o.custom.end || shift === 'L' || shift === 'X') delete o.custom;
    if (!ABSENCES[o.absence]) delete o.absence;
    if (typeof o.note !== 'string' || !o.note.trim()) delete o.note;
    if (Object.keys(o).length) Store.state.days[key] = o;
    else delete Store.state.days[key];
  },
  set(key, patch) {
    Sched.clean(key, { ...(Store.state.days[key] || {}), ...patch });
  },
  resetDay(key) {
    const o = Store.state.days[key];
    if (o) Sched.clean(key, { note: o.note });
  },
  resetAll() {
    Object.keys(Store.state.days).forEach(Sched.resetDay);
  },
  assignment(r) {
    return {
      shift: r.shift,
      schedule: r.scheduleId && r.scheduleId !== 'custom' ? r.scheduleId : undefined,
      custom: r.scheduleId === 'custom' ? { start: r.start, end: r.end } : undefined
    };
  },
  swap(a, b) {
    const ra = Sched.resolve(a);
    const rb = Sched.resolve(b);
    Sched.set(a, Sched.assignment(rb));
    Sched.set(b, Sched.assignment(ra));
  },
  stats(keys) {
    const st = { hours: 0, M: 0, T: 0, N: 0, L: 0, X: 0, worked: 0, hol: 0, holWorked: 0, weekendDays: 0, weekends: 0, vac: 0, ap: 0, baja: 0, perm: 0, notes: 0, abs: 0 };
    const weeks = new Set();
    keys.forEach(k => {
      const r = Sched.resolve(k);
      st.hours += r.hours;
      if (r.absence) {
        st[r.absence]++;
        st.abs++;
      } else {
        st[r.shift]++;
      }
      if (r.worked) st.worked++;
      if (r.holiday) {
        st.hol++;
        if (r.worked) st.holWorked++;
      }
      if (r.note) st.notes++;
      if (r.weekend && r.worked) {
        st.weekendDays++;
        weeks.add(U.monday(k));
      }
    });
    st.weekends = weeks.size;
    return st;
  },
  matches(r, f) {
    if (f === 'hol') return Boolean(r.holiday);
    if (f === 'note') return Boolean(r.note);
    if (f === 'abs') return Boolean(r.absence);
    return r.shift === f && !r.absence;
  }
};
