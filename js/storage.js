/** storage.js — localStorage: registros, contadores, configurações e duplicidade. */
const Store = (() => {
  const RK = 'qrleitor.records', SK = 'qrleitor.stats', CK = 'qrleitor.config';
  const read = (k, f) => { try { return JSON.parse(localStorage.getItem(k)) ?? f; } catch { return f; } };
  const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { console.error(e); return false; } };
  /** Remove separadores e coloca em maiúsculas: E0:AB:92... -> E0AB92... */
  const norm = m => String(m || '').replace(/[^0-9a-f]/gi, '').toUpperCase();
  return {
    norm,
    records: () => read(RK, []),
    /** Adiciona um registro; recusa se o MAC (normalizado) já existir. */
    add(rec) {
      const list = this.records(), mac = norm(rec.mac);
      if (list.some(r => norm(r.mac) === mac)) return { ok: false, dup: true };
      const r = { ...rec, mac, uid: Date.now().toString(36) + Math.random().toString(36).slice(2, 7), createdAt: new Date().toISOString() };
      list.push(r);
      return { ok: write(RK, list), record: r };
    },
    remove(uid) { write(RK, this.records().filter(r => r.uid !== uid)); },
    clear() { write(RK, []); },
    stats: () => ({ reads: 0, dups: 0, invalid: 0, ...read(SK, {}) }),
    bump(k) { const s = this.stats(); s[k]++; write(SK, s); },
    resetStats() { write(SK, { reads: 0, dups: 0, invalid: 0 }); },
    config: () => ({ sound: true, debounce: 3, ...read(CK, {}) }),
    setConfig(c) { write(CK, { ...this.config(), ...c }); }
  };
})();
