/** scanner.js — câmera (html5-qrcode), leitura contínua e interpretação da URL do QR Code. */
const Scanner = (() => {
  let qr = null, active = false, paused = false, last = { text: '', t: 0 }, onRead = () => {};

  /** Interpreta o conteúdo lido e extrai MAC (m), s, d e número adicional. */
  function parse(raw) {
    const text = String(raw || '').trim(), base = { raw: text, valid: false };
    const um = text.match(/https?:\/\/[^\s]+/i);
    if (!um) return { ...base, error: 'o conteúdo não contém uma URL.' };
    let url;
    try { url = new URL(um[0]); } catch { return { ...base, error: 'URL inválida.' }; }
    const m = url.searchParams.get('m');
    if (!m) return { ...base, error: 'parâmetro m (MAC) ausente.' };
    // 6 pares hexadecimais; qualquer dígito colado ao final vira "número adicional"
    const mm = m.trim().match(/^((?:[0-9a-f]{2}[:\-]?){5}[0-9a-f]{2})(\d*)$/i);
    if (!mm) return { ...base, error: 'o parâmetro m não contém um endereço MAC válido.' };
    const tail = text.replace(um[0], '').match(/\d{6,}/);
    return { ...base, valid: true, url: um[0], mac: Store.norm(mm[1]),
      s: url.searchParams.get('s') || '', d: url.searchParams.get('d') || '', extra: mm[2] || (tail ? tail[0] : '') };
  }

  /** Callback do html5-qrcode: ignora a mesma leitura repetida dentro da janela de tempo. */
  function handle(text) {
    const now = Date.now(), same = text === last.text && now - last.t < Store.config().debounce * 1000;
    last = { text, t: now };
    if (!same) onRead(text);
  }

  const OPTS = { formatsToSupport: [Html5QrcodeSupportedFormats.QR_CODE], experimentalFeatures: { useBarCodeDetectorIfSupported: true }, verbose: false };

  const errMsg = e => {
    const n = (e && (e.name || e)) + '';
    if (!window.isSecureContext) return 'A câmera exige HTTPS ou localhost.';
    if (/NotAllowed|Permission/i.test(n)) return 'Permissão da câmera negada. Libere o acesso no navegador.';
    if (/NotFound|Requested device/i.test(n)) return 'Nenhuma câmera encontrada.';
    if (/NotReadable|TrackStart/i.test(n)) return 'A câmera está em uso por outro aplicativo.';
    return 'Erro ao acessar a câmera: ' + (e && e.message ? e.message : n);
  };

  return {
    parse, errMsg,
    onRead(fn) { onRead = fn; },
    state: () => ({ active, paused }),
    cameras: () => Html5Qrcode.getCameras(),
    /** Lê o QR Code de uma foto/imagem (alternativa quando a câmera ao vivo não foca). */
    async scanFile(file) {
      const q = new Html5Qrcode('fileReader', OPTS);
      try { return await q.scanFile(file, false); } finally { try { q.clear(); } catch {} }
    },
    async start(deviceId) {
      if (active) await this.stop();
      qr = qr || new Html5Qrcode('reader', OPTS);
      // Sem qrbox: o QR é procurado no quadro inteiro (qualquer tamanho/distância). Resolução maior ajuda QR pequeno.
      const facing = deviceId ? { deviceId: { exact: deviceId } } : { facingMode: 'environment' };
      await qr.start(deviceId || { facingMode: 'environment' },
        { fps: 15, videoConstraints: { ...facing, width: { ideal: 1280 }, height: { ideal: 720 } } }, handle, () => {});
      active = true; paused = false;
    },
    pause() { if (active && !paused) { qr.pause(true); paused = true; } },
    resume() { if (active && paused) { qr.resume(); paused = false; } },
    async stop() {
      if (!qr || !active) return;
      try { await qr.stop(); qr.clear(); } catch (e) { console.warn(e); }
      active = false; paused = false;
    }
  };
})();
