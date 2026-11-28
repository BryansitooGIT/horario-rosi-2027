const Views = {
  classes(r, extra) {
    const c = ['day', `s-${r.shift}`, extra];
    if (r.absence) c.push('is-abs');
    if (r.holiday) c.push(r.worked ? 'hol-work' : 'hol-free');
    if (r.note) c.push('has-note');
    if (r.modified) c.push('is-mod');
    if (r.key === App.today) c.push('is-today');
    const f = Store.state.filter;
    if (f) c.push(Sched.matches(r, f) ? 'hit' : 'dim');
    if (App.swapFirst === r.key) c.push('swap-sel');
    return c.join(' ');
  },
  timeLabel(r) {
    if (r.absence) return ABSENCES[r.absence].label;
    if (r.shift === 'L') return 'Descanso';
    if (r.shift === 'X') return 'Sin asignar';
    return `${r.start}-${r.end}`;
  },
  tip(r) {
    const lines = [U.cap(U.longDate(r.key)), `${idText(r.id)} · ${SHIFTS[r.shift].name}${r.start ? ` ${r.start}-${r.end}` : ''} · ${U.fmtH(r.hours)}`];
    if (r.absence) lines.push(ABSENCES[r.absence].label);
    if (r.holiday) lines.push(`★ ${r.holiday.name} (${r.holiday.scope}) · ${r.worked ? 'trabajado' : 'no trabajado'}`);
    if (r.note) lines.push(`✎ ${r.note}`);
    if (r.modified) lines.push(`Rotación original: ${SHIFTS[r.base].name}`);
    return U.esc(lines.join('\n'));
  },
  title() {
    const s = Store.state;
    if (s.view === 'year') return `Año ${YEAR}`;
    if (s.view === 'month') return `${U.cap(MONTHS[U.parse(s.cursor).m])} ${YEAR}`;
    const mon = U.monday(s.cursor);
    return `${idText(cycleId(mon))} · ${U.shortDate(mon)} – ${U.shortDate(U.addDays(mon, 6))}`;
  },
  year() {
    let html = '<div class="year-grid">';
    for (let m = 0; m < 12; m++) {
      const offset = U.weekday(U.key(YEAR, m, 1));
      let hours = 0;
      let cells = WEEKDAYS_SHORT.map(w => `<span class="mini-wd">${w}</span>`).join('');
      cells += '<span></span>'.repeat(offset);
      U.monthKeys(m).forEach(k => {
        const r = Sched.resolve(k);
        hours += r.hours;
        cells += `<button type="button" class="${Views.classes(r, 'mini')}" data-key="${k}" title="${Views.tip(r)}" aria-label="${U.esc(U.longDate(k))}">${U.parse(k).d}${r.holiday ? '<i class="dot dot-hol"></i>' : ''}${r.note ? '<i class="dot dot-note"></i>' : ''}</button>`;
      });
      html += `<article class="mini-month"><header><button type="button" class="mini-title" data-month="${m}">${U.cap(MONTHS[m])}</button><span class="mini-hours">${U.fmtH(hours)}</span></header><div class="mini-grid">${cells}</div></article>`;
    }
    return `${html}</div>`;
  },
  monthCell(r) {
    const d = U.parse(r.key).d;
    const short = r.absence ? ABSENCES[r.absence].short : r.hours ? U.fmtH(r.hours) : '';
    return `<button type="button" class="${Views.classes(r, 'm-cell')}" data-key="${r.key}" title="${Views.tip(r)}">
<span class="d-top"><span class="d-num">${d}</span><span class="d-badge">${shiftLetter(r.shift)}</span></span>
<span class="d-time">${U.esc(Views.timeLabel(r))}</span>
<span class="d-short">${short}</span>
${r.holiday ? `<span class="d-hol">★ ${U.esc(r.holiday.name)}</span>` : ''}
${r.note ? `<span class="d-note">✎ ${U.esc(r.note)}</span>` : ''}
<span class="d-icons">${r.holiday ? '<i class="ico-hol">★</i>' : ''}${r.note ? '<i class="ico-note">✎</i>' : ''}</span>
</button>`;
  },
  month() {
    const m = U.parse(Store.state.cursor).m;
    const last = U.num(U.key(YEAR, m, U.daysInMonth(YEAR, m)));
    let html = `<div class="month"><div class="month-head"><span>Ciclo</span>${WEEKDAYS.map(w => `<span><b class="full">${U.cap(w.slice(0, 3))}</b><b class="abbr">${w.charAt(0).toUpperCase()}</b></span>`).join('')}</div>`;
    for (let wk = U.monday(U.key(YEAR, m, 1)); U.num(wk) <= last; wk = U.addDays(wk, 7)) {
      let weekHours = 0;
      let row = '';
      for (let i = 0; i < 7; i++) {
        const k = U.addDays(wk, i);
        const r = Sched.resolve(k);
        if (U.inYear(k)) weekHours += r.hours;
        row += U.parse(k).m === m && U.inYear(k) ? Views.monthCell(r) : '<div class="day out" aria-hidden="true"></div>';
      }
      const wid = cycleId(wk);
      html += `<div class="month-row"><button type="button" class="wk-id" data-week="${wk}" title="Ver semana · ${idText(wid)}"><b>${wid ? `Id ${wid}` : '—'}</b><small>${U.fmtH(weekHours)}</small></button>${row}</div>`;
    }
    return `${html}</div>`;
  },
  week() {
    const mon = U.monday(Store.state.cursor);
    const id = cycleId(mon);
    let total = 0;
    let worked = 0;
    let rows = '';
    for (let i = 0; i < 7; i++) {
      const k = U.addDays(mon, i);
      const r = Sched.resolve(k);
      const inYear = U.inYear(k);
      if (inYear) {
        total += r.hours;
        if (r.worked) worked++;
      }
      const info = r.absence ? ABSENCES[r.absence].label : r.shift === 'L' ? 'Día de descanso' : r.shift === 'X' ? 'Pendiente de asignar turno y horario' : `${r.start} - ${r.end}${r.scheduleId === 'custom' ? ' · personalizado' : ''}`;
      rows += `<button type="button" class="${Views.classes(r, 'week-row')}" data-key="${k}" ${inYear ? '' : 'disabled'} title="${Views.tip(r)}">
<span class="w-date"><b>${U.cap(WEEKDAYS[i])}</b><small>${U.shortDate(k)}${inYear ? '' : ` ${U.parse(k).y}`}</small></span>
<span class="d-badge big">${shiftLetter(r.shift)}</span>
<span class="w-info"><b>${SHIFTS[r.shift].name}${r.modified ? ` <small>(rotación: ${SHIFTS[r.base].name})</small>` : ''}</b><small>${U.esc(info)}</small>${r.holiday ? `<span class="d-hol">★ ${U.esc(r.holiday.name)} · ${r.worked ? 'festivo trabajado' : 'festivo no trabajado'}</span>` : ''}${r.note ? `<span class="d-note">✎ ${U.esc(r.note)}</span>` : ''}</span>
<span class="w-hours">${U.fmtH(r.hours)}</span>
</button>`;
    }
    const ref = id ? REF_HOURS[id] : null;
    const diff = id ? total - ref : 0;
    const head = id
      ? `<h3>Id ${id} de ${CYCLE} · ${ROTATION[id].split('').join(' ')}</h3></div><span class="chip">Referencia del cuadrante: ${ref}h</span>`
      : '<h3>Fuera de la rotación · días por asignar</h3></div><span class="chip">La rotación empieza el lunes 11 de enero (Id 16)</span>';
    return `<div class="week-head"><div><p class="eyebrow">Semana del ciclo</p>${head}</div>
<div class="week-list">${rows}</div>
<div class="week-summary">
<div><small>Total semanal</small><b>${U.fmtH(total)}</b></div>
<div><small>Referencia</small><b>${id ? `${ref}h` : '—'}</b></div>
<div><small>Diferencia</small><b class="${diff > 0 ? 'pos' : diff < 0 ? 'neg' : ''}">${id ? `${diff > 0 ? '+' : ''}${U.fmtH(diff)}` : '—'}</b></div>
<div><small>Días trabajados</small><b>${worked}</b></div>
</div>`;
  },
  legend() {
    const yr = Sched.stats(U.yearKeys());
    const f = Store.state.filter;
    const items = [
      ...['T', 'M', 'L', 'N'].map(k => ({ k, sw: `<i class="sw s-${k}">${k}</i>`, label: SHIFTS[k].name, sub: SHIFTS[k].color, n: yr[k] })),
      { k: 'X', sw: '<i class="sw s-X">?</i>', label: 'Sin asignar', sub: '', n: yr.X },
      { k: 'hol', sw: '<i class="sw sw-hol">★</i>', label: 'Festivos', sub: 'trabajado / libre', n: yr.hol },
      { k: 'note', sw: '<i class="sw sw-note">✎</i>', label: 'Notas', sub: '', n: yr.notes },
      { k: 'abs', sw: '<i class="sw sw-abs">A</i>', label: 'Ausencias', sub: '', n: yr.abs }
    ];
    return `<div class="legend-inner"><span class="legend-label">Leyenda · filtrar</span><button type="button" class="legend-item plain ${f ? '' : 'on'}" data-filter="">Todo</button>${items.map(i => `<button type="button" class="legend-item ${f === i.k ? 'on' : ''}" data-filter="${i.k}" aria-pressed="${f === i.k}">${i.sw}${i.label}${i.sub ? ` <small>${i.sub}</small>` : ''}<span class="count">${i.n}</span></button>`).join('')}</div>`;
  },
  counter(title, setting, total, used, hint) {
    const left = total - used;
    const pct = total > 0 ? Math.min(100, Math.round((used / total) * 100)) : used > 0 ? 100 : 0;
    return `<section class="card"><div class="card-head"><h3>${title}</h3><label class="mini-input">Total<input type="number" min="0" max="365" data-setting="${setting}" value="${total}"></label></div>
<div class="meter"><span style="width:${pct}%"></span></div>
<div class="trio"><div><b>${total}</b><small>Disponibles</small></div><div><b>${used}</b><small>Usados</small></div><div><b class="${left < 0 ? 'neg' : ''}">${left}</b><small>Restantes</small></div></div>
<p class="hint">${hint}</p></section>`;
  },
  dashboard() {
    const s = Store.state;
    const yr = Sched.stats(U.yearKeys());
    const m = U.parse(s.cursor).m;
    const ms = Sched.stats(U.monthKeys(m));
    const mon = U.monday(s.cursor);
    const ws = Sched.stats(Array.from({ length: 7 }, (_, i) => U.addDays(mon, i)).filter(k => U.inYear(k)));
    const wid = cycleId(mon);
    const upcoming = Object.keys(s.holidays).filter(k => U.inYear(k) && k >= s.cursor).sort().slice(0, 4);
    const stat = (sw, label, value) => `<li>${sw}${label}<b>${value}</b></li>`;
    return `<section class="card hero"><p class="eyebrow">Horas trabajadas</p>
<div class="kpis">
<div class="kpi"><span>Semana · ${idText(wid)}</span><b>${U.fmtH(ws.hours)}</b><small>${wid ? `Ref. ${REF_HOURS[wid]}h` : 'Sin referencia'}</small></div>
<div class="kpi"><span>${U.cap(MONTHS[m])}</span><b>${U.fmtH(ms.hours)}</b><small>${ms.worked} días</small></div>
<div class="kpi accent"><span>Año ${YEAR}</span><b>${U.fmtH(yr.hours)}</b><small>${yr.worked} días</small></div>
</div></section>
${Views.counter('Vacaciones', 'vacationTotal', s.vacationTotal, yr.vac, 'Marca un día como «Vacaciones» desde su ficha.')}
${Views.counter('Asuntos propios', 'personalTotal', s.personalTotal, yr.ap, 'Se descuentan al marcar «Asuntos propios».')}
<section class="card"><div class="card-head"><h3>Estadísticas ${YEAR}</h3></div><ul class="stats">
${['M', 'T', 'N', 'L'].map(k => stat(`<i class="sw s-${k}">${k}</i>`, `Días de ${SHIFTS[k].name.toLowerCase()}`, yr[k])).join('')}
${stat('<i class="sw sw-hol">★</i>', 'Festivos trabajados', `${yr.holWorked}<small> / ${yr.hol}</small>`)}
${stat('<i class="sw sw-week">FS</i>', 'Fines de semana trabajados', `${yr.weekends}<small> · ${yr.weekendDays} días</small>`)}
${stat('<i class="sw sw-abs">B</i>', 'Baja médica', yr.baja)}
${stat('<i class="sw sw-abs">P</i>', 'Permiso retribuido', yr.perm)}
${stat('<i class="sw sw-note">✎</i>', 'Días con nota', yr.notes)}
</ul></section>
<section class="card"><div class="card-head"><h3>Próximos festivos</h3><button type="button" class="btn ghost sm" data-open="holidays">Ver todos</button></div><div class="next-hol">${upcoming.length ? upcoming.map(k => {
      const r = Sched.resolve(k);
      const p = U.parse(k);
      return `<button type="button" data-key="${k}"><span class="nh-date"><b>${p.d}</b><small>${MONTHS_SHORT[p.m]}</small></span><span class="nh-main"><b>${U.esc(r.holiday.name)}</b><small class="muted">${U.cap(WEEKDAYS[r.wd])} · ${U.esc(r.holiday.scope)}</small></span><span class="tag ${r.worked ? 'tag-work' : 'tag-free'}">${r.worked ? `Trabajo ${r.shift}` : r.absence ? ABSENCES[r.absence].short : r.shift === 'X' ? 'Sin asignar' : 'Libre'}</span></button>`;
    }).join('') : '<p class="empty">No quedan festivos este año.</p>'}</div></section>`;
  }
};
