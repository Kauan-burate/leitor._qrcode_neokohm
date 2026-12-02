/** app.js — inicialização, navegação, tabela, modal, notificações e ligação entre os módulos. */
const App = (() => {
  const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
  const st = { q: '', filter: 'all', asc: false, page: 1, size: 10 };
  const fmt = i => new Date(i).toLocaleString('pt-BR');
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const TITLES = { dashboard: 'Dashboard', reader: 'Leitor QR Code', devices: 'Equipamentos registrados', exports: 'Exportações', settings: 'Configurações' };
  let modal;

  function toast(msg, type = 'success') {
    const el = document.createElement('div');
    el.className = `toast align-items-center text-bg-${type} border-0`; el.setAttribute('role', 'alert');
    el.innerHTML = `<div class="d-flex"><div class="toast-body">${esc(msg)}</div><button class="btn-close btn-close-white me-2 m-auto" data-bs-dismiss="toast"></button></div>`;
    $('#toasts').appendChild(el);
    el.addEventListener('hidden.bs.toast', () => el.remove());
    new bootstrap.Toast(el, { delay: 3500 }).show();
  }
  function beep(ok) {
    if (!Store.config().sound) return;
    try {
      const c = beep.c || (beep.c = new (window.AudioContext || window.webkitAudioContext)()), o = c.createOscillator(), g = c.createGain();
      o.frequency.value = ok ? 880 : 220; g.gain.value = .08; o.connect(g); g.connect(c.destination); o.start(); o.stop(c.currentTime + .12);
    } catch { /* sem áudio */ }
  }

  function show(view) {
    $$('.view').forEach(v => v.classList.toggle('d-none', v.id !== 'view-' + view));
    $$('.nav-btn').forEach(b => b.classList.toggle('active', b.dataset.view === view));
    $('#viewTitle').textContent = TITLES[view];
    document.body.classList.remove('menu-open');
    render();
  }

  /** Registros filtrados por busca (MAC), período e ordenação por data. */
  function filtered() {
    const q = Store.norm(st.q), now = Date.now(), today = new Date().toDateString();
    return Store.records()
      .filter(r => !st.q.trim() || (q && r.mac.includes(q)))
      .filter(r => st.filter === 'all' || (st.filter === 'today' ? new Date(r.createdAt).toDateString() === today : now - new Date(r.createdAt) < 7 * 864e5))
      .sort((a, b) => (a.createdAt < b.createdAt ? -1 : 1) * (st.asc ? 1 : -1));
  }

  /** Processa o texto de um QR Code (câmera ou entrada manual). */
  function process(text) {
    Store.bump('reads');
    const p = Scanner.parse(text);
    if (!p.valid) { Store.bump('invalid'); toast('Leitura inválida: ' + p.error, 'danger'); beep(false); return render(); }
    $('#lastMac').textContent = p.mac;
    const r = Store.add({ mac: p.mac, s: p.s, d: p.d, extra: p.extra, url: p.url, raw: p.raw });
    if (r.dup) { Store.bump('dups'); toast('Este equipamento já foi registrado!', 'warning'); beep(false); }
    else if (r.ok) { toast('Leitura realizada: ' + p.mac); beep(true); }
    else toast('Não foi possível salvar (armazenamento do navegador cheio).', 'danger');
    render();
  }

  function render() {
    const all = Store.records(), s = Store.stats(), list = filtered();
    $('#kRecords').textContent = all.length; $('#kReads').textContent = s.reads;
    $('#kDups').textContent = s.dups; $('#kInvalid').textContent = s.invalid;
    $('#navCount').textContent = all.length;
    $('#expAll').textContent = all.length; $('#expFil').textContent = list.length;
    $('#recentBody').innerHTML = all.slice(-5).reverse().map(r => `<tr><td><code>${r.mac}</code></td><td>${fmt(r.createdAt)}</td></tr>`).join('')
      || '<tr><td colspan="2" class="text-secondary">Nenhum registro ainda.</td></tr>';

    const pages = Math.max(1, Math.ceil(list.length / st.size));
    st.page = Math.min(st.page, pages);
    const num = new Map(all.map((r, i) => [r.uid, i + 1]));
    $('#tbody').innerHTML = list.slice((st.page - 1) * st.size, st.page * st.size).map(r => `
      <tr data-uid="${r.uid}"><td>${num.get(r.uid)}</td><td><code>${r.mac}</code></td><td>${esc(r.s)}</td><td>${esc(r.d)}</td><td>${fmt(r.createdAt)}</td>
      <td class="text-end"><button class="btn btn-sm btn-outline-danger" data-del="${r.uid}" title="Excluir"><i class="bi bi-trash3"></i></button></td></tr>`).join('')
      || '<tr><td colspan="6" class="text-center text-secondary py-4">Nenhum registro encontrado.</td></tr>';
    $('#counter').textContent = `${list.length} de ${all.length} registro(s)`;
    $('#pageInfo').textContent = `Página ${st.page} de ${pages}`;
    $('#prev').disabled = st.page <= 1; $('#next').disabled = st.page >= pages;
    $('#sortBtn span').textContent = st.asc ? 'Mais antigos' : 'Mais recentes';
    $('#sortBtn i').className = 'bi bi-sort-' + (st.asc ? 'up' : 'down');
  }

  function detail(uid) {
    const r = Store.records().find(x => x.uid === uid); if (!r) return;
    const row = (k, v) => `<dt class="col-sm-4">${k}</dt><dd class="col-sm-8">${v}</dd>`;
    $('#detailBody').innerHTML = row('MAC Bluetooth', `<code>${r.mac}</code>`) + row('Parâmetro S', esc(r.s) || '—') + row('Parâmetro D', esc(r.d) || '—')
      + row('Número adicional', esc(r.extra) || '—') + row('Data da leitura', fmt(r.createdAt))
      + row('URL original', `<code class="text-break">${esc(r.url)}</code>`) + row('Conteúdo bruto', `<code class="text-break">${esc(r.raw)}</code>`);
    modal.show();
  }

  function camUI() {
    const { active, paused } = Scanner.state(), b = $('#camBadge');
    b.className = 'cam-badge ' + (active ? (paused ? 'paused' : 'on') : 'off');
    b.querySelector('span').textContent = active ? (paused ? 'Leitura pausada' : 'Câmera ativa — lendo') : 'Câmera inativa';
    $('#readerWrap').classList.toggle('live', active);
    $('#btnStart').disabled = active && !paused; $('#btnPause').disabled = !active || paused; $('#btnStop').disabled = !active;
  }
  async function loadCams() {
    try {
      const cams = await Scanner.cameras(), sel = $('#cameraSelect'), cur = sel.value;
      sel.innerHTML = '<option value="">Câmera padrão (traseira)</option>' + cams.map((c, i) => `<option value="${esc(c.id)}">${esc(c.label || 'Câmera ' + (i + 1))}</option>`).join('');
      sel.value = cur;
    } catch (e) { /* lista opcional */ }
  }
  async function startCam() {
    try {
      if (Scanner.state().paused) Scanner.resume(); else { await Scanner.start($('#cameraSelect').value || null); loadCams(); }
    } catch (e) { toast(Scanner.errMsg(e), 'danger'); }
    camUI();
  }

  function exportNow(kind) {
    const list = document.querySelector('input[name=scope]:checked').value === 'filtered' ? filtered().slice().reverse() : Store.records();
    if (!list.length) return toast('Não há registros para exportar.', 'warning');
    try { Exporter[kind](list); toast(`Exportação ${kind.toUpperCase()} concluída (${list.length} registro(s)).`); }
    catch (e) { console.error(e); toast('Falha na exportação. Verifique a conexão (bibliotecas CDN).', 'danger'); }
  }
  function wipe() { if (confirm('Apagar TODOS os registros? Esta ação não pode ser desfeita.')) { Store.clear(); render(); toast('Todos os registros foram apagados.', 'info'); } }

  function init() {
    modal = new bootstrap.Modal('#detailModal');
    $$('.nav-btn').forEach(b => b.onclick = () => show(b.dataset.view));
    $('#menuBtn').onclick = () => document.body.classList.toggle('menu-open');
    $('#backdrop').onclick = () => document.body.classList.remove('menu-open');
    Scanner.onRead(process);
    $('#btnStart').onclick = startCam;
    $('#btnPause').onclick = () => { Scanner.pause(); camUI(); };
    $('#btnStop').onclick = async () => { await Scanner.stop(); camUI(); };
    $('#cameraSelect').onchange = () => { if (Scanner.state().active) { Scanner.stop().then(startCam); } };
    $('#btnManual').onclick = () => { const t = $('#manualInput').value.trim(); if (!t) return toast('Cole a URL ou o conteúdo do QR Code.', 'warning'); process(t); $('#manualInput').value = ''; };
    $('#fileInput').onchange = async e => {
      const f = e.target.files[0]; e.target.value = ''; if (!f) return;
      try { process(await Scanner.scanFile(f)); } catch { toast('Nenhum QR Code encontrado na imagem.', 'danger'); }
    };
    $('#search').oninput = e => { st.q = e.target.value; st.page = 1; render(); };
    $('#filter').onchange = e => { st.filter = e.target.value; st.page = 1; render(); };
    $('#sortBtn').onclick = () => { st.asc = !st.asc; render(); };
    $('#prev').onclick = () => { st.page--; render(); }; $('#next').onclick = () => { st.page++; render(); };
    $('#tbody').onclick = e => {
      const d = e.target.closest('[data-del]');
      if (d) { Store.remove(d.dataset.del); render(); return toast('Registro excluído.', 'info'); }
      const tr = e.target.closest('tr[data-uid]'); if (tr) detail(tr.dataset.uid);
    };
    $('#btnClear').onclick = wipe; $('#btnClear2').onclick = wipe;
    $$('[data-export]').forEach(b => b.onclick = () => exportNow(b.dataset.export));
    const c = Store.config(); $('#cfgSound').checked = c.sound; $('#cfgDebounce').value = c.debounce;
    $('#cfgSound').onchange = e => Store.setConfig({ sound: e.target.checked });
    $('#cfgDebounce').onchange = e => Store.setConfig({ debounce: +e.target.value });
    $('#btnResetStats').onclick = () => { Store.resetStats(); render(); toast('Contadores zerados.', 'info'); };
    window.addEventListener('beforeunload', () => Scanner.stop());
    camUI(); show('dashboard');
  }
  return { init };
})();
document.addEventListener('DOMContentLoaded', App.init);
