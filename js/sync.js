const Sync = {
  OWNER: 'BryansitooGIT',
  REPO: 'horario-rosi-2027',
  BRANCH: 'datos',
  PATH: 'horario.json',
  TOKEN_KEY: 'rosi-lopez-jaimez-horario-2027-token',
  META_KEY: 'rosi-lopez-jaimez-horario-2027-sync',
  token: '',
  sha: null,
  base: null,
  state: 'loading',
  message: '',
  lastSync: null,
  lastPull: 0,
  timer: null,
  loop: null,
  busy: false,
  api(path) {
    return `https://api.github.com/repos/${Sync.OWNER}/${Sync.REPO}${path}`;
  },
  fileUrl() {
    return Sync.api(`/contents/${Sync.PATH}`);
  },
  clone(v) {
    return JSON.parse(JSON.stringify(v));
  },
  canon(v) {
    if (Array.isArray(v)) return `[${v.map(Sync.canon).join(',')}]`;
    if (v && typeof v === 'object') {
      return `{${Object.keys(v).filter(k => v[k] !== undefined).sort().map(k => `${JSON.stringify(k)}:${Sync.canon(v[k])}`).join(',')}}`;
    }
    return JSON.stringify(v);
  },
  same(a, b) {
    return Sync.canon(a) === Sync.canon(b);
  },
  pick(s) {
    return Sync.clone({ defaults: s.defaults, vacationTotal: s.vacationTotal, personalTotal: s.personalTotal, days: s.days, holidays: s.holidays });
  },
  empty() {
    return Sync.pick(Store.fresh());
  },
  read(key) {
    try {
      return localStorage.getItem(key);
    } catch (e) {
      return null;
    }
  },
  write(key, value) {
    try {
      if (value === null) localStorage.removeItem(key);
      else localStorage.setItem(key, value);
    } catch (e) {
      return;
    }
  },
  loadMeta() {
    Sync.token = Sync.read(Sync.TOKEN_KEY) || '';
    try {
      const meta = JSON.parse(Sync.read(Sync.META_KEY));
      if (meta && meta.base) {
        Sync.base = Sync.pick(Store.merge(meta.base));
        Sync.sha = meta.sha || null;
      }
    } catch (e) {
      Sync.base = null;
    }
  },
  saveMeta() {
    Sync.write(Sync.META_KEY, JSON.stringify({ base: Sync.base, sha: Sync.sha }));
  },
  encode(text) {
    const bytes = new TextEncoder().encode(text);
    let bin = '';
    for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
    return btoa(bin);
  },
  decode(b64) {
    const bin = atob(String(b64).replace(/\s/g, ''));
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return new TextDecoder().decode(bytes);
  },
  headers() {
    const h = { Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28' };
    if (Sync.token) h.Authorization = `Bearer ${Sync.token}`;
    return h;
  },
  async error(res) {
    let detail = '';
    try {
      detail = (await res.json()).message || '';
    } catch (e) {
      detail = '';
    }
    if (res.status === 401) return new Error('El token no es válido o ha caducado');
    if (res.status === 403 && /rate limit/i.test(detail)) return new Error('Límite de consultas de GitHub alcanzado; se reintentará más tarde');
    if (res.status === 403 || res.status === 404) return new Error('El token no tiene permiso de escritura en el repositorio');
    return new Error(`GitHub respondió ${res.status}${detail ? `: ${detail}` : ''}`);
  },
  merge3(base, local, remote) {
    const out = Sync.clone(remote);
    ['days', 'holidays'].forEach(group => {
      const b = base[group] || {};
      const l = local[group] || {};
      new Set([...Object.keys(b), ...Object.keys(l)]).forEach(k => {
        if (Sync.same(b[k], l[k])) return;
        if (l[k] === undefined) delete out[group][k];
        else out[group][k] = Sync.clone(l[k]);
      });
    });
    ['vacationTotal', 'personalTotal'].forEach(f => {
      if (base[f] !== local[f]) out[f] = local[f];
    });
    ['M', 'T'].forEach(f => {
      if (base.defaults[f] !== local.defaults[f]) out.defaults[f] = local.defaults[f];
    });
    return out;
  },
  async fetchRemote() {
    const res = await fetch(`${Sync.fileUrl()}?ref=${Sync.BRANCH}`, { headers: Sync.headers(), cache: 'no-store' });
    if (res.status === 404) return { sha: null, data: Sync.empty() };
    if (!res.ok) throw await Sync.error(res);
    const json = await res.json();
    let raw = null;
    try {
      raw = JSON.parse(Sync.decode(json.content));
    } catch (e) {
      raw = null;
    }
    return { sha: json.sha, data: Sync.pick(Store.merge(raw)) };
  },
  adopt(snapshot, remote, sha) {
    const now = Sync.pick(Store.state);
    const next = Sync.merge3(snapshot, now, remote);
    const changed = !Sync.same(now, next);
    if (changed) {
      Object.assign(Store.state, next);
      Store.save();
    }
    Sync.base = Sync.clone(remote);
    Sync.sha = sha;
    Sync.saveMeta();
    return changed;
  },
  hasPending() {
    return Boolean(Sync.token) && !Sync.same(Sync.pick(Store.state), Sync.base || Sync.empty());
  },
  isDirty() {
    return Boolean(Sync.base) && !Sync.same(Sync.pick(Store.state), Sync.base);
  },
  revert() {
    Object.assign(Store.state, Sync.clone(Sync.base));
    Store.save();
  },
  async pull(force) {
    if (Sync.busy || (!force && Date.now() - Sync.lastPull < 10000)) return;
    Sync.busy = true;
    Sync.lastPull = Date.now();
    let changed = false;
    try {
      const remote = await Sync.fetchRemote();
      const snapshot = Sync.token ? Sync.base || Sync.empty() : Sync.pick(Store.state);
      changed = Sync.adopt(snapshot, remote.data, remote.sha);
    } catch (e) {
      Sync.busy = false;
      Sync.fail(e);
      return;
    }
    Sync.busy = false;
    if (changed) App.render();
    if (Sync.hasPending()) Sync.schedule(300);
    else Sync.done();
  },
  schedule(delay) {
    if (!Sync.token) return;
    clearTimeout(Sync.timer);
    Sync.show('saving');
    Sync.timer = setTimeout(Sync.push, typeof delay === 'number' ? delay : 1200);
  },
  async push() {
    if (!Sync.token) return;
    if (Sync.busy) {
      Sync.schedule(700);
      return;
    }
    Sync.busy = true;
    Sync.show('saving');
    let changed = false;
    try {
      let saved = false;
      for (let attempt = 0; attempt < 3 && !saved; attempt++) {
        const remote = await Sync.fetchRemote();
        const snapshot = Sync.pick(Store.state);
        const merged = Sync.merge3(Sync.base || Sync.empty(), snapshot, remote.data);
        let sha = remote.sha;
        if (!Sync.same(merged, remote.data)) {
          const body = {
            message: `Actualiza el horario · ${new Date().toLocaleString('es-ES')}`,
            content: Sync.encode(`${JSON.stringify({ version: 1, updatedAt: new Date().toISOString(), ...merged }, null, 2)}\n`),
            branch: Sync.BRANCH
          };
          if (sha) body.sha = sha;
          const res = await fetch(Sync.fileUrl(), { method: 'PUT', headers: { ...Sync.headers(), 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
          if (res.status === 409 || res.status === 422) continue;
          if (!res.ok) throw await Sync.error(res);
          sha = (await res.json()).content.sha;
        }
        changed = Sync.adopt(snapshot, merged, sha);
        saved = true;
      }
      if (!saved) throw new Error('Conflicto al guardar; se reintentará');
    } catch (e) {
      Sync.busy = false;
      Sync.fail(e);
      return;
    }
    Sync.busy = false;
    if (changed) App.render();
    if (Sync.hasPending()) Sync.schedule(500);
    else Sync.done();
  },
  done() {
    Sync.lastSync = new Date();
    Sync.show('ok');
  },
  fail(e) {
    Sync.show('error', e && e.message ? e.message : 'Sin conexión');
    if (Sync.hasPending()) {
      clearTimeout(Sync.timer);
      Sync.timer = setTimeout(Sync.push, 30000);
    }
  },
  show(state, message) {
    Sync.state = state;
    Sync.message = message || '';
    Sync.renderStatus();
  },
  label() {
    const d = Sync.lastSync;
    const time = d ? `${U.pad(d.getHours())}:${U.pad(d.getMinutes())}` : '';
    if (Sync.state === 'loading') return 'Conectando con la nube…';
    if (Sync.state === 'saving') return 'Guardando en la nube…';
    if (Sync.state === 'error') return Sync.token ? 'Sin sincronizar · reintentando' : 'Sin conexión con la nube';
    return Sync.token ? `Sincronizado · ${time}` : `Solo lectura · al día ${time}`;
  },
  renderStatus() {
    const el = document.getElementById('syncState');
    if (!el) return;
    el.textContent = Sync.label();
    el.className = `save-state sync-${Sync.state}${Sync.token ? '' : ' sync-ro'}`;
    el.title = Sync.message || (Sync.token ? 'Los cambios se guardan para todos los dispositivos' : 'Activa la edición en Ajustes para poder hacer cambios');
    const line = document.querySelector('.sync-line');
    if (line) line.innerHTML = `<span class="dot-state sync-${Sync.state}"></span>${U.esc(Sync.label())}${Sync.message ? ` · ${U.esc(Sync.message)}` : ''}`;
  },
  async connect(token) {
    const t = String(token || '').trim();
    if (!t) {
      App.toast('Pega primero el token de GitHub');
      return false;
    }
    const previous = Sync.token;
    Sync.token = t;
    try {
      const res = await fetch(Sync.api(''), { headers: Sync.headers(), cache: 'no-store' });
      if (!res.ok) throw await Sync.error(res);
      const repo = await res.json();
      if (repo.permissions && repo.permissions.push === false) throw new Error('El token no tiene permiso de escritura en el repositorio');
    } catch (e) {
      Sync.token = previous;
      App.toast(e.message);
      return false;
    }
    Sync.write(Sync.TOKEN_KEY, t);
    App.toast('Edición activada en este dispositivo');
    await Sync.pull(true);
    return true;
  },
  async disconnect() {
    clearTimeout(Sync.timer);
    Sync.token = '';
    Sync.write(Sync.TOKEN_KEY, null);
    await Sync.pull(true);
    App.render();
  },
  tick() {
    clearTimeout(Sync.loop);
    Sync.loop = setTimeout(() => {
      if (document.visibilityState === 'visible') {
        if (Sync.hasPending()) Sync.schedule(0);
        else Sync.pull();
      }
      Sync.tick();
    }, Sync.token ? 30000 : 75000);
  },
  init() {
    Sync.loadMeta();
    Sync.renderStatus();
    Sync.pull(true);
    Sync.tick();
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') Sync.pull();
    });
    window.addEventListener('online', () => Sync.pull(true));
  }
};
