const DAY_MS = 86400000;
const MONTHS = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const MONTHS_SHORT = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
const WEEKDAYS = ['lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado', 'domingo'];
const WEEKDAYS_SHORT = ['L', 'M', 'X', 'J', 'V', 'S', 'D'];

const U = {
  pad(n) {
    return String(n).padStart(2, '0');
  },
  key(y, m, d) {
    return `${y}-${U.pad(m + 1)}-${U.pad(d)}`;
  },
  parse(key) {
    const [y, m, d] = key.split('-').map(Number);
    return { y, m: m - 1, d };
  },
  num(key) {
    const p = U.parse(key);
    return Math.round(Date.UTC(p.y, p.m, p.d) / DAY_MS);
  },
  fromNum(n) {
    const dt = new Date(n * DAY_MS);
    return U.key(dt.getUTCFullYear(), dt.getUTCMonth(), dt.getUTCDate());
  },
  weekday(key) {
    return (new Date(U.num(key) * DAY_MS).getUTCDay() + 6) % 7;
  },
  addDays(key, n) {
    return U.fromNum(U.num(key) + n);
  },
  monday(key) {
    return U.addDays(key, -U.weekday(key));
  },
  daysInMonth(y, m) {
    return new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
  },
  inYear(key) {
    return typeof key === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(key) && key.startsWith(`${YEAR}-`);
  },
  yearKeys() {
    const out = [];
    const end = U.num(`${YEAR}-12-31`);
    for (let n = U.num(`${YEAR}-01-01`); n <= end; n++) out.push(U.fromNum(n));
    return out;
  },
  monthKeys(m) {
    return Array.from({ length: U.daysInMonth(YEAR, m) }, (_, i) => U.key(YEAR, m, i + 1));
  },
  todayKey() {
    const t = new Date();
    return U.key(t.getFullYear(), t.getMonth(), t.getDate());
  },
  toMin(t) {
    const [h, m] = String(t).split(':').map(Number);
    return (h || 0) * 60 + (m || 0);
  },
  duration(start, end) {
    if (!start || !end) return 0;
    return ((U.toMin(end) - U.toMin(start) + 1440) % 1440) / 60;
  },
  fmtH(h) {
    const total = Math.round(h * 60);
    const H = Math.floor(Math.abs(total) / 60);
    const M = Math.abs(total) % 60;
    return `${total < 0 ? '-' : ''}${H}h${M ? ` ${U.pad(M)}m` : ''}`;
  },
  cap(s) {
    return s.charAt(0).toUpperCase() + s.slice(1);
  },
  esc(s) {
    return String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  },
  longDate(key) {
    const p = U.parse(key);
    return `${WEEKDAYS[U.weekday(key)]}, ${p.d} de ${MONTHS[p.m]} de ${p.y}`;
  },
  shortDate(key) {
    const p = U.parse(key);
    return `${p.d} ${MONTHS_SHORT[p.m]}`;
  },
  clock() {
    const t = new Date();
    return `${U.pad(t.getHours())}:${U.pad(t.getMinutes())}`;
  },
  download(name, content, type) {
    const blob = new Blob([content], { type });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
  }
};
