const Exporter = {
  TIMEZONE: [
    'BEGIN:VTIMEZONE',
    'TZID:Europe/Madrid',
    'BEGIN:DAYLIGHT',
    'TZOFFSETFROM:+0100',
    'TZOFFSETTO:+0200',
    'TZNAME:CEST',
    'DTSTART:19700329T020000',
    'RRULE:FREQ=YEARLY;BYMONTH=3;BYDAY=-1SU',
    'END:DAYLIGHT',
    'BEGIN:STANDARD',
    'TZOFFSETFROM:+0200',
    'TZOFFSETTO:+0100',
    'TZNAME:CET',
    'DTSTART:19701025T030000',
    'RRULE:FREQ=YEARLY;BYMONTH=10;BYDAY=-1SU',
    'END:STANDARD',
    'END:VTIMEZONE'
  ],
  text(t) {
    return String(t).replace(/\\/g, '\\\\').replace(/\r?\n/g, '\\n').replace(/([,;])/g, '\\$1');
  },
  fold(line) {
    const enc = new TextEncoder();
    if (enc.encode(line).length <= 75) return line;
    const out = [];
    let cur = '';
    let len = 0;
    for (const ch of line) {
      const b = enc.encode(ch).length;
      if (len + b > 75) {
        out.push(cur);
        cur = ` ${ch}`;
        len = 1 + b;
      } else {
        cur += ch;
        len += b;
      }
    }
    out.push(cur);
    return out.join('\r\n');
  },
  date(key) {
    return key.replace(/-/g, '');
  },
  dateTime(key, time) {
    return `${Exporter.date(key)}T${time.replace(':', '')}00`;
  },
  ics() {
    const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Horario Rosi Lopez Jaimez//2027//ES', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', 'X-WR-CALNAME:Horario Rosi López Jaimez 2027', 'X-WR-TIMEZONE:Europe/Madrid', ...Exporter.TIMEZONE];
    const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '');
    const t = Exporter.text;
    const event = (uid, props) => lines.push('BEGIN:VEVENT', `UID:${uid}@horario-rosi-${YEAR}`, `DTSTAMP:${stamp}`, ...props, 'END:VEVENT');
    const allDay = k => [`DTSTART;VALUE=DATE:${Exporter.date(k)}`, `DTEND;VALUE=DATE:${Exporter.date(U.addDays(k, 1))}`];
    U.yearKeys().forEach(k => {
      const r = Sched.resolve(k);
      const desc = [`Semana del ciclo: ${idText(r.id)}`];
      if (r.holiday) desc.push(`Festivo: ${r.holiday.name} (${r.holiday.scope})`);
      if (r.note) desc.push(`Nota: ${r.note}`);
      const description = `DESCRIPTION:${t(desc.join('\n'))}`;
      if (r.absence) {
        event(`${k}-ausencia`, [...allDay(k), `SUMMARY:${t(ABSENCES[r.absence].label)}`, description, 'CATEGORIES:Ausencia', 'TRANSP:TRANSPARENT']);
      } else if (r.shift === 'L') {
        event(`${k}-libre`, [...allDay(k), 'SUMMARY:Libre (L)', description, 'CATEGORIES:Libre', 'TRANSP:TRANSPARENT']);
      } else if (r.shift !== 'X') {
        const endKey = U.toMin(r.end) < U.toMin(r.start) ? U.addDays(k, 1) : k;
        event(`${k}-turno`, [
          `DTSTART;TZID=Europe/Madrid:${Exporter.dateTime(k, r.start)}`,
          `DTEND;TZID=Europe/Madrid:${Exporter.dateTime(endKey, r.end)}`,
          `SUMMARY:${t(`Turno ${SHIFTS[r.shift].name} (${r.shift}) ${r.start}-${r.end}`)}`,
          description,
          `CATEGORIES:${t(`Turno ${SHIFTS[r.shift].name}`)}`,
          'TRANSP:OPAQUE'
        ]);
      }
      if (r.holiday) {
        event(`${k}-festivo`, [...allDay(k), `SUMMARY:${t(`★ ${r.holiday.name}`)}`, `DESCRIPTION:${t(`Festivo ${r.holiday.scope}`)}`, 'CATEGORIES:Festivo', 'TRANSP:TRANSPARENT']);
      }
    });
    lines.push('END:VCALENDAR');
    return `${lines.map(Exporter.fold).join('\r\n')}\r\n`;
  },
  downloadIcs() {
    U.download(`horario-rosi-lopez-jaimez-${YEAR}.ics`, Exporter.ics(), 'text/calendar;charset=utf-8');
    App.toast('Calendario .ics exportado');
  },
  downloadJson() {
    const { filter, ...data } = Store.state;
    const payload = { app: `horario-rosi-${YEAR}`, exportedAt: new Date().toISOString(), ...data };
    U.download(`copia-horario-rosi-${YEAR}-${U.todayKey()}.json`, JSON.stringify(payload, null, 2), 'application/json');
    App.toast('Copia de seguridad descargada');
  },
  importJson(file) {
    const reader = new FileReader();
    reader.onload = () => {
      let data = null;
      try {
        data = JSON.parse(reader.result);
      } catch (e) {
        data = null;
      }
      if (!Store.isObj(data) || (!Store.isObj(data.days) && !Store.isObj(data.holidays))) {
        App.toast('El archivo no es una copia de seguridad válida');
        return;
      }
      if (!confirm('¿Reemplazar los datos actuales por los de la copia de seguridad?')) return;
      Store.state = Store.merge(data);
      App.commit('Copia de seguridad importada');
    };
    reader.onerror = () => App.toast('No se pudo leer el archivo');
    reader.readAsText(file);
  }
};
