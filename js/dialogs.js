const DayModal = {
  key: null,
  draft: null,
  get el() {
    return App.$('dayDialog');
  },
  get form() {
    return App.$('dayForm');
  },
  field(name) {
    return DayModal.form.elements.namedItem(name);
  },
  open(key) {
    if (!U.inYear(key)) return;
    const r = Sched.resolve(key);
    const schedule = r.scheduleId === 'custom' ? Sched.defaultSchedule(r.shift) : r.scheduleId;
    DayModal.key = key;
    DayModal.draft = {
      shift: r.shift,
      schedule,
      custom: r.scheduleId === 'custom',
      start: r.start || '09:00',
      end: r.end || '14:00',
      absence: r.absence || '',
      note: r.note,
      holiday: Boolean(r.holiday),
      holName: r.holiday ? r.holiday.name : '',
      holScope: r.holiday ? r.holiday.scope : 'Otro'
    };
    DayModal.render();
    if (!DayModal.el.open) DayModal.el.showModal();
  },
  scheduleHtml(d) {
    if (d.shift === 'L') return '<p class="hint">Día de descanso · 0h. Elige otro turno para asignarle un horario.</p>';
    if (d.shift === 'X') return '<p class="hint">Día sin asignar. Elige un turno (M, T, N o L) y después podrás escoger su horario o uno personalizado.</p>';
    const def = Sched.defaultSchedule(d.shift);
    const opts = Object.entries(SCHEDULES).filter(([, v]) => v.shift === d.shift).map(([id, v]) => `<label class="radio"><input type="radio" name="sched" value="${id}" ${!d.custom && d.schedule === id ? 'checked' : ''}><span>${v.start} - ${v.end}</span><em>${U.fmtH(U.duration(v.start, v.end))}${id === def ? ' · por defecto' : ''}</em></label>`).join('');
    return `<div class="options">${opts}<label class="radio"><input type="radio" name="sched" value="custom" ${d.custom ? 'checked' : ''}><span>Personalizado</span><em>Excepción puntual</em></label></div>
<div class="row custom-row" ${d.custom ? '' : 'hidden'}><input class="input" type="time" name="cstart" value="${d.start}" aria-label="Hora de inicio"><span class="muted">a</span><input class="input" type="time" name="cend" value="${d.end}" aria-label="Hora de fin"></div>`;
  },
  render() {
    const k = DayModal.key;
    const d = DayModal.draft;
    const r = Sched.resolve(k);
    App.$('dayEyebrow').textContent = `Semana del ciclo · ${idText(r.id)}`;
    App.$('dayTitle').textContent = U.cap(U.longDate(k));
    const readOnly = !Sync.token;
    DayModal.form.querySelector('[type="submit"]').disabled = readOnly;
    App.$('dayReset').disabled = readOnly;
    App.$('dayBody').innerHTML = `${readOnly ? '<p class="ro-note">Solo lectura en este dispositivo. Activa la edición en <b>Ajustes</b> para guardar cambios.</p>' : ''}<div class="chips">
<span class="chip">${r.base === 'X' ? 'Rotación: sin turno asignado' : `Rotación: ${SHIFTS[r.base].name} (${r.base})`}</span>
${r.modified ? '<span class="chip accent">Modificado</span>' : ''}
${r.holiday ? `<span class="chip chip-hol">★ ${U.esc(r.holiday.name)}</span>` : ''}
${r.weekend ? '<span class="chip">Fin de semana</span>' : ''}
</div>
<fieldset class="field"><legend>Turno</legend><div class="shift-picker">${['M', 'T', 'N', 'L'].map(s => `<button type="button" class="shift-opt s-${s} ${d.shift === s ? 'on' : ''}" data-shift="${s}" aria-pressed="${d.shift === s}"><b>${s}</b><small>${SHIFTS[s].name}</small></button>`).join('')}</div></fieldset>
<fieldset class="field"><legend>Horario</legend>${DayModal.scheduleHtml(d)}</fieldset>
<label class="field"><span>Ausencia especial</span><select class="input" name="absence"><option value="">Ninguna</option>${Object.entries(ABSENCES).map(([id, a]) => `<option value="${id}" ${d.absence === id ? 'selected' : ''}>${a.label}</option>`).join('')}</select></label>
<fieldset class="field"><legend>Festivo</legend><label class="check"><input type="checkbox" name="hol" ${d.holiday ? 'checked' : ''}><span>Marcar este día como festivo</span></label>
<div class="row hol-fields" ${d.holiday ? '' : 'hidden'}><input class="input" type="text" name="holName" placeholder="Nombre del festivo" value="${U.esc(d.holName)}"><select class="input" name="holScope">${HOLIDAY_SCOPES.map(sc => `<option ${d.holScope === sc ? 'selected' : ''}>${sc}</option>`).join('')}</select></div></fieldset>
<div class="field"><div class="field-row"><span class="field-label">Notas</span><button type="button" class="btn ghost sm" data-act="clear-note"><svg class="ic"><use href="#i-trash"/></svg>Borrar nota</button></div><textarea class="input" name="note" rows="3" placeholder="Escribe una nota para este día…">${U.esc(d.note)}</textarea></div>
<fieldset class="field"><legend>Intercambio rápido</legend><div class="row"><input class="input" type="date" name="swapWith" min="${YEAR}-01-01" max="${YEAR}-12-31" aria-label="Fecha con la que intercambiar"><button type="button" class="btn" data-act="swap"><svg class="ic"><use href="#i-swap"/></svg>Intercambiar turno</button></div><p class="hint">Intercambia turno y horario con la fecha elegida. Antes se guardan los cambios de esta ficha.</p></fieldset>
<div class="dm-summary"><span>Horas computadas</span><b id="dmHours"></b></div>`;
    DayModal.live();
  },
  sync() {
    const d = DayModal.draft;
    const f = DayModal.field;
    const sched = DayModal.form.querySelector('input[name="sched"]:checked');
    if (sched) {
      d.custom = sched.value === 'custom';
      if (!d.custom) d.schedule = sched.value;
    }
    if (f('cstart')) d.start = f('cstart').value;
    if (f('cend')) d.end = f('cend').value;
    d.absence = f('absence').value;
    d.note = f('note').value;
    d.holiday = f('hol').checked;
    d.holName = f('holName').value;
    d.holScope = f('holScope').value;
  },
  hours() {
    const d = DayModal.draft;
    if (d.shift === 'L' || d.absence) return 0;
    if (d.custom) return U.duration(d.start, d.end);
    const s = SCHEDULES[d.schedule];
    return s ? U.duration(s.start, s.end) : 0;
  },
  live() {
    DayModal.sync();
    const form = DayModal.form;
    const cr = form.querySelector('.custom-row');
    if (cr) cr.hidden = !DayModal.draft.custom;
    form.querySelector('.hol-fields').hidden = !DayModal.draft.holiday;
    App.$('dmHours').textContent = U.fmtH(DayModal.hours());
  },
  pickShift(shift) {
    DayModal.sync();
    const d = DayModal.draft;
    d.shift = shift;
    d.custom = false;
    d.schedule = Sched.defaultSchedule(shift);
    if (d.schedule) {
      d.start = SCHEDULES[d.schedule].start;
      d.end = SCHEDULES[d.schedule].end;
    }
    DayModal.render();
  },
  apply() {
    DayModal.sync();
    const k = DayModal.key;
    const d = DayModal.draft;
    if (d.custom && d.shift !== 'L' && (!d.start || !d.end)) {
      App.toast('Indica la hora de inicio y de fin');
      return false;
    }
    Sched.set(k, {
      shift: d.shift,
      schedule: d.custom ? undefined : d.schedule,
      custom: d.custom && d.shift !== 'L' ? { start: d.start, end: d.end } : undefined,
      absence: d.absence || undefined,
      note: d.note
    });
    if (d.holiday) Store.state.holidays[k] = { name: d.holName.trim() || 'Festivo', scope: HOLIDAY_SCOPES.includes(d.holScope) ? d.holScope : 'Otro' };
    else delete Store.state.holidays[k];
    return true;
  },
  save() {
    if (!DayModal.apply()) return;
    DayModal.el.close();
    App.commit('Día guardado');
  },
  swap() {
    const target = DayModal.field('swapWith').value;
    if (!U.inYear(target)) {
      App.toast(`Elige una fecha de ${YEAR}`);
      return;
    }
    if (target === DayModal.key) {
      App.toast('Elige una fecha distinta');
      return;
    }
    if (!DayModal.apply()) return;
    Sched.swap(DayModal.key, target);
    DayModal.el.close();
    App.commit(`Intercambiado ${U.shortDate(DayModal.key)} ⇄ ${U.shortDate(target)}`);
  },
  reset() {
    Sched.resetDay(DayModal.key);
    App.commit('Día restablecido a la rotación original');
    DayModal.open(DayModal.key);
  },
  bind() {
    const form = DayModal.form;
    form.addEventListener('submit', e => {
      e.preventDefault();
      DayModal.save();
    });
    form.addEventListener('input', DayModal.live);
    form.addEventListener('change', DayModal.live);
    form.addEventListener('click', e => {
      const sh = e.target.closest('[data-shift]');
      if (sh) {
        DayModal.pickShift(sh.dataset.shift);
        return;
      }
      const act = e.target.closest('[data-act]');
      if (!act) return;
      if (act.dataset.act === 'clear-note') {
        DayModal.field('note').value = '';
        DayModal.live();
        DayModal.field('note').focus();
      }
      if (act.dataset.act === 'swap') DayModal.swap();
    });
    App.$('dayReset').addEventListener('click', DayModal.reset);
  }
};

const HolidayDialog = {
  get el() {
    return App.$('holDialog');
  },
  open() {
    HolidayDialog.render();
    if (!HolidayDialog.el.open) HolidayDialog.el.showModal();
  },
  render() {
    const keys = Object.keys(Store.state.holidays).filter(k => U.inYear(k)).sort();
    let worked = 0;
    App.$('holList').innerHTML = keys.length ? keys.map(k => {
      const r = Sched.resolve(k);
      const p = U.parse(k);
      if (r.worked) worked++;
      const status = r.worked ? `Trabajado · ${SHIFTS[r.shift].name}` : r.absence ? ABSENCES[r.absence].label : r.shift === 'X' ? 'Sin asignar' : 'Día libre';
      return `<div class="hol-item ${r.worked ? 'work' : 'free'}">
<div class="hol-date"><b>${p.d}</b><small>${MONTHS_SHORT[p.m]}</small></div>
<div class="hol-main"><b>${U.esc(r.holiday.name)}</b><small>${U.cap(WEEKDAYS[r.wd])} · ${U.esc(r.holiday.scope)}</small></div>
<span class="tag ${r.worked ? 'tag-work' : 'tag-free'}">${status}</span>
<button type="button" class="icon-btn sm" data-edit="${k}" title="Editar día" aria-label="Editar"><svg class="ic"><use href="#i-edit"/></svg></button>
<button type="button" class="icon-btn sm" data-del="${k}" title="Eliminar festivo" aria-label="Eliminar"><svg class="ic"><use href="#i-trash"/></svg></button>
</div>`;
    }).join('') : '<p class="empty">No hay festivos configurados.</p>';
    App.$('holCount').textContent = `${keys.length} festivos · ${worked} en día trabajado · ${keys.length - worked} en día libre`;
  },
  bind() {
    App.$('holForm').addEventListener('submit', e => {
      e.preventDefault();
      const f = e.target.elements;
      const date = f.namedItem('date').value;
      const name = f.namedItem('name').value.trim();
      if (!U.inYear(date) || !name) {
        App.toast(`Indica una fecha de ${YEAR} y un nombre`);
        return;
      }
      Store.state.holidays[date] = { name, scope: f.namedItem('scope').value };
      e.target.reset();
      App.commit('Festivo añadido');
      HolidayDialog.render();
    });
    App.$('holList').addEventListener('click', e => {
      const ed = e.target.closest('[data-edit]');
      if (ed) {
        HolidayDialog.el.close();
        DayModal.open(ed.dataset.edit);
        return;
      }
      const del = e.target.closest('[data-del]');
      if (del) {
        const h = Store.state.holidays[del.dataset.del];
        delete Store.state.holidays[del.dataset.del];
        App.commit(`Festivo eliminado: ${h ? h.name : ''}`);
        HolidayDialog.render();
      }
    });
    App.$('holRestore').addEventListener('click', () => {
      Object.assign(Store.state.holidays, Store.defaultHolidays());
      App.commit('Festivos oficiales restaurados');
      HolidayDialog.render();
    });
  }
};

const SettingsDialog = {
  get el() {
    return App.$('setDialog');
  },
  open() {
    SettingsDialog.render();
    if (!SettingsDialog.el.open) SettingsDialog.el.showModal();
  },
  radios(name, ids, current) {
    return ids.map(id => {
      const s = SCHEDULES[id];
      return `<label class="radio"><input type="radio" name="${name}" value="${id}" ${current === id ? 'checked' : ''}><span>${s.start} - ${s.end}</span><em>${U.fmtH(U.duration(s.start, s.end))}</em></label>`;
    }).join('');
  },
  syncHtml() {
    const status = `<p class="sync-line"><span class="dot-state sync-${Sync.state}"></span>${U.esc(Sync.label())}${Sync.message ? ` · ${U.esc(Sync.message)}` : ''}</p>`;
    if (Sync.token) {
      return `<fieldset class="field sync-box"><legend>Sincronización entre dispositivos</legend>${status}
<p class="hint">Edición activada en este dispositivo. Los cambios se guardan en GitHub y se ven igual desde cualquier dispositivo con el enlace.</p>
<div class="row"><button type="button" class="btn" data-act="sync-now"><svg class="ic"><use href="#i-reset"/></svg>Sincronizar ahora</button><button type="button" class="btn danger" data-act="sync-off">Desactivar edición aquí</button></div></fieldset>`;
    }
    return `<fieldset class="field sync-box"><legend>Sincronización entre dispositivos</legend>${status}
<p class="hint">Este dispositivo está en modo solo lectura: ve siempre el horario actualizado, pero no puede cambiarlo. Para editar, pega una vez un token de GitHub:</p>
<ol class="steps">
<li>Abre <a href="https://github.com/settings/personal-access-tokens/new" target="_blank" rel="noopener">github.com/settings/personal-access-tokens/new</a> con la cuenta ${Sync.OWNER}.</li>
<li>Ponle un nombre y una caducidad (por ejemplo, 1 año).</li>
<li>En «Repository access» elige «Only select repositories» y marca <b>${Sync.REPO}</b>.</li>
<li>En «Permissions» › «Repository permissions» › «Contents» elige <b>Read and write</b>.</li>
<li>Pulsa «Generate token», cópialo y pégalo aquí.</li>
</ol>
<div class="row"><input class="input" type="password" name="ghToken" placeholder="github_pat_…" autocomplete="off" spellcheck="false" aria-label="Token de GitHub"><button type="button" class="btn primary" data-act="sync-on">Activar edición</button></div>
<p class="hint">El token solo se guarda en este navegador y solo se envía a api.github.com.</p></fieldset>`;
  },
  render() {
    const s = Store.state;
    App.$('setBody').innerHTML = `${SettingsDialog.syncHtml()}<fieldset class="field"><legend>Horario por defecto · Mañana (M)</legend><div class="options two">${SettingsDialog.radios('defM', ['m7', 'm8'], s.defaults.M)}</div></fieldset>
<fieldset class="field"><legend>Horario por defecto · Tarde (T)</legend><div class="options two">${SettingsDialog.radios('defT', ['t14', 't15'], s.defaults.T)}</div></fieldset>
<p class="hint">Se aplica a todos los días que no tengan un horario concreto. La Noche (N) es fija: 22:00 - 07:00 (9h).</p>
<div class="field-grid">
<label class="field"><span>Días de vacaciones</span><input class="input" type="number" min="0" max="365" name="vacationTotal" value="${s.vacationTotal}"></label>
<label class="field"><span>Días de asuntos propios</span><input class="input" type="number" min="0" max="365" name="personalTotal" value="${s.personalTotal}"></label>
</div>
<fieldset class="field"><legend>Tema</legend><div class="options two">
<label class="radio"><input type="radio" name="theme" value="dark" ${s.theme === 'dark' ? 'checked' : ''}><span>Modo oscuro</span></label>
<label class="radio"><input type="radio" name="theme" value="light" ${s.theme === 'light' ? 'checked' : ''}><span>Modo claro</span></label>
</div></fieldset>
<fieldset class="field"><legend>Restablecer</legend><div class="row">
<button type="button" class="btn danger" data-act="reset-all"><svg class="ic"><use href="#i-reset"/></svg>Restablecer todo el calendario</button>
<button type="button" class="btn danger" data-act="wipe"><svg class="ic"><use href="#i-trash"/></svg>Borrar todos los datos</button>
</div><p class="hint">«Restablecer» devuelve todos los días a la rotación original (turnos, horarios y ausencias) y conserva notas y festivos.</p></fieldset>`;
  },
  bind() {
    const body = App.$('setBody');
    body.addEventListener('change', e => {
      const t = e.target;
      const s = Store.state;
      if (t.name === 'defM') s.defaults.M = t.value;
      else if (t.name === 'defT') s.defaults.T = t.value;
      else if (t.name === 'theme') s.theme = t.value;
      else if (t.name === 'vacationTotal' || t.name === 'personalTotal') s[t.name] = Math.max(0, parseInt(t.value, 10) || 0);
      else return;
      App.commit('Ajustes guardados');
    });
    body.addEventListener('click', async e => {
      const act = e.target.closest('[data-act]');
      if (!act) return;
      if (act.dataset.act === 'sync-on') {
        act.disabled = true;
        await Sync.connect(body.querySelector('[name="ghToken"]').value);
        SettingsDialog.render();
        return;
      }
      if (act.dataset.act === 'sync-now') {
        act.disabled = true;
        if (Sync.hasPending()) await Sync.push();
        else await Sync.pull(true);
        SettingsDialog.render();
        return;
      }
      if (act.dataset.act === 'sync-off') {
        if (Sync.hasPending() && !confirm('Hay cambios que aún no se han guardado en la nube y se perderán. ¿Desactivar la edición igualmente?')) return;
        await Sync.disconnect();
        SettingsDialog.render();
        App.toast('Edición desactivada en este dispositivo');
        return;
      }
      if (act.dataset.act === 'reset-all' && confirm('¿Restablecer todo el calendario a la rotación original en todos los dispositivos? Se conservarán las notas y los festivos.')) {
        Sched.resetAll();
        App.commit('Calendario restablecido');
      }
      if (act.dataset.act === 'wipe' && confirm('¿Borrar todos los datos (cambios, notas, festivos y ajustes) en todos los dispositivos? Esta acción no se puede deshacer.')) {
        const keep = { theme: Store.state.theme, view: Store.state.view, cursor: Store.state.cursor };
        Store.wipe();
        Store.state = { ...Store.fresh(), ...keep };
        App.commit('Datos borrados');
        SettingsDialog.render();
      }
    });
  }
};
