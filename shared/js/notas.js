/* notas.js — Notas fiscais (QR code), comércios parceiros e programas de fidelidade.
   Tudo é local (neste aparelho). A nota NÃO é consultada na SEFAZ: valem só as regras abaixo. */
(function () {
  'use strict';
  const AL = window.AL, P = AL.pub || {}, E = AL.esc;

  /* ---------- CNPJ ---------- */
  AL.cnpjLimpo = s => String(s || '').replace(/\D/g, '');
  AL.cnpjOk = function (v) {
    const s = AL.cnpjLimpo(v);
    if (s.length !== 14 || /^(\d)\1+$/.test(s)) return false;
    const dv = n => { let t = 0, p = n - 7; for (let i = 0; i < n; i++) { t += Number(s[i]) * p--; if (p < 2) p = 9; } const r = t % 11; return r < 2 ? 0 : 11 - r; };
    return dv(12) === Number(s[12]) && dv(13) === Number(s[13]);
  };
  AL.cnpjFmt = v => { const s = AL.cnpjLimpo(v); return s.length === 14 ? s.replace(/^(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})$/, '$1.$2.$3/$4-$5') : String(v || ''); };

  /* ---------- Chave de acesso (44 dígitos) ---------- */
  const UFS = [11, 12, 13, 14, 15, 16, 17, 21, 22, 23, 24, 25, 26, 27, 28, 29, 31, 32, 33, 35, 41, 42, 43, 50, 51, 52, 53];
  AL.nf = {
    /* extrai a chave do texto lido do QR (URL da NFC-e, texto só com números ou chave digitada) */
    extrair(texto) {
      const t = String(texto == null ? '' : texto).trim();
      if (!t) return null;
      let m = t.match(/(?:[?&;]p=|chNFe=|chave=)\s*(\d{44})/i); if (m) return m[1];
      if (/^[\d\s.\-]+$/.test(t)) { const d = t.replace(/\D/g, ''); return d.length === 44 ? d : null; }
      m = t.match(/(?<!\d)(\d{44})(?!\d)/); return m ? m[1] : null;
    },
    dvOk(c) {
      if (!/^\d{44}$/.test(c)) return false;
      let t = 0, p = 2; for (let i = 42; i >= 0; i--) { t += Number(c[i]) * p; p = p === 9 ? 2 : p + 1; }
      const r = t % 11, dv = r < 2 ? 0 : 11 - r; return dv === Number(c[43]);
    },
    /* completa uma chave de 43 dígitos com o dígito verificador (usado em testes) */
    comDv(c43) { let t = 0, p = 2; for (let i = 42; i >= 0; i--) { t += Number(c43[i]) * p; p = p === 9 ? 2 : p + 1; } const r = t % 11; return c43 + (r < 2 ? 0 : 11 - r); },
    parse(c) { return { uf: Number(c.slice(0, 2)), aamm: c.slice(2, 6), cnpj: c.slice(6, 20), modelo: c.slice(20, 22), serie: String(Number(c.slice(22, 25))), numero: String(Number(c.slice(25, 34))) }; },
    mesAtualAamm() { const h = AL.hoje(); return h.slice(2, 4) + h.slice(5, 7); }
  };

  /* ---------- Estado local ---------- */
  const NK = 'acessos.notas.v1';
  const padrao = () => ({ usadas: {}, hist: [], dia: { d: '', n: 0 }, prog: {}, pend: {} });
  AL.notas = {
    get() { const d = Object.assign(padrao(), AL.store.get(NK, null) || {}); return d; },
    save(d) { AL.store.set(NK, d); },
    cfg() { return Object.assign({ ativa: true, acessosPorNota: 1, limiteDia: 5, soMesAtual: true, festa: true }, AL.cfg().notas || {}); },
    comercios() { return (AL.cat.comercios || []).filter(c => c && c.ativo !== false); },
    comercioPorCnpj(cnpj) { return this.comercios().find(c => AL.cnpjLimpo(c.cnpj) === cnpj) || null; },
    acessosDe(c) { const g = this.cfg(); const v = c && c.acessosPorNota; return (v === '' || v == null || isNaN(Number(v))) ? Math.max(0, Math.floor(Number(g.acessosPorNota) || 0)) : Math.max(0, Math.floor(Number(v))); },
    /* prêmios do programa do comércio (aceita o formato antigo, com um prêmio só): ativos, preenchidos e dentro da validade */
    premios(c) {
      const g = c && c.programa; if (!g || !g.ativo) return [];
      const bruto = Array.isArray(g.premios) && g.premios.length ? g.premios : (g.produto ? [{ id: 'p1', produto: g.produto, descricao: g.descricao, imagem: g.imagem, notasNecessarias: g.notasNecessarias, validade: g.validade, condicoes: g.condicoes }] : []);
      return bruto.map((p, k) => ({ p, k })).filter(({ p }) => p && p.produto && Number(p.notasNecessarias) >= 1 && p.ativo !== false && !(p.validade && AL.diasAte(p.validade) < 0))
        .map(({ p, k }) => ({ id: p.id || 'p' + (k + 1), produto: p.produto, descricao: p.descricao || '', imagem: p.imagem || '', condicoes: p.condicoes || '', validade: p.validade || '', necessarias: Math.floor(Number(p.notasNecessarias)) }));
    },
    premio(c, id) { const l = this.premios(c); return id ? (l.find(x => x.id === id) || null) : (l[0] || null); },
    programa(c) { return this.premio(c); },
    chaveProg(c, pg) { return !pg || pg.id === 'p1' ? c.id : c.id + '|' + pg.id; },
    progresso(c, pg) { const d = this.get(), k = this.chaveProg(c, pg || this.premio(c)), r = d.prog[k] || {}; const l = r.lista || []; return { lista: l, n: l.length, ret: r.ret || 0 }; },
    pendentes(c) { return (this.get().pend[c.id] || []).slice(); },
    /* manda uma nota (já lida) que estava sem destino para o cartão de um prêmio */
    atribuir(c, premioId, chave) {
      const pg = this.premio(c, premioId); if (!pg) return { ok: false };
      const d = this.get(), l = d.pend[c.id] || [], k = chave ? l.findIndex(x => x.chave === chave) : 0; if (k < 0 || !l.length) return { ok: false };
      const nt = l.splice(k, 1)[0]; if (!l.length) delete d.pend[c.id];
      const ch = this.chaveProg(c, pg), pr = d.prog[ch] || { lista: [], ret: 0 }; pr.lista.push({ em: nt.em, num: nt.num, serie: nt.serie }); d.prog[ch] = pr; this.save(d);
      return { ok: true, premio: pg, n: pr.lista.length, necessarias: pg.necessarias };
    },
    /* processa o texto lido (QR ou digitado). Retorna {ok, erro} ou {ok, comercio, acessos, de, para, prog} */
    processar(texto) {
      const cfg = this.cfg();
      if (!cfg.ativa) return { ok: false, erro: 'A leitura de notas fiscais está desativada no momento.' };
      const chave = AL.nf.extrair(texto);
      if (!chave) return { ok: false, erro: AL.texto('notasMsgSemChave') };
      if (!AL.nf.dvOk(chave) || UFS.indexOf(Number(chave.slice(0, 2))) < 0) return { ok: false, erro: AL.texto('notasMsgChaveInvalida') };
      const info = AL.nf.parse(chave);
      if (info.modelo !== '55' && info.modelo !== '65') return { ok: false, erro: AL.texto('notasMsgModelo') };
      const c = this.comercioPorCnpj(info.cnpj);
      if (!c) return { ok: false, erro: AL.texto('notasMsgNaoParceiro') };
      if (cfg.soMesAtual && info.aamm !== AL.nf.mesAtualAamm()) return { ok: false, erro: AL.texto('notasMsgMes') };
      const d = this.get();
      if (d.usadas[chave]) return { ok: false, erro: AL.texto('notasMsgRepetida') };
      const h = AL.hoje(); if (d.dia.d !== h) d.dia = { d: h, n: 0 };
      const lim = Math.floor(Number(cfg.limiteDia) || 0);
      if (lim > 0 && d.dia.n >= lim) return { ok: false, erro: AL.tpl(AL.texto('notasMsgLimite'), { limite: lim, notas: lim === 1 ? 'nota' : 'notas' }) };
      const ac = AL.modoFid() ? 0 : this.acessosDe(c), u = AL.user.get(), de = u.saldo;
      if (ac > 0) { u.saldo += ac; AL.user.save(u); }
      d.usadas[chave] = { em: new Date().toISOString(), c: c.id, a: ac };
      d.dia.n++;
      d.hist.unshift({ em: new Date().toISOString(), c: c.id, nome: c.nome, a: ac, num: info.numero, serie: info.serie });
      d.hist = d.hist.slice(0, 30);
      const ps = this.premios(c), agora = new Date().toISOString();
      let pg = null, escolher = null;
      if (ps.length === 1) { const ch = this.chaveProg(c, ps[0]), pr = d.prog[ch] || { lista: [], ret: 0 }; pr.lista.push({ em: agora, num: info.numero, serie: info.serie }); d.prog[ch] = pr; pg = { produto: ps[0].produto, n: pr.lista.length, necessarias: ps[0].necessarias }; }
      else if (ps.length > 1) { (d.pend[c.id] = d.pend[c.id] || []).push({ chave, em: agora, num: info.numero, serie: info.serie }); escolher = { chave, comercio: c }; }
      this.save(d);
      return { ok: true, comercio: c, acessos: ac, de, para: u.saldo, programa: pg, escolher };
    },
    /* consome as notas do programa depois que o cliente recebeu o prêmio */
    retirar(c, premioId) {
      const pg = this.premio(c, premioId); if (!pg) return false;
      const d = this.get(), pr = d.prog[this.chaveProg(c, pg)]; if (!pr || pr.lista.length < pg.necessarias) return false;
      pr.lista.splice(0, pg.necessarias); pr.ret = (pr.ret || 0) + 1; this.save(d); return true;
    }
  };

  /* ---------- leitor de QR ---------- */
  let jsqrP = null;
  const carregarJsQR = () => window.jsQR ? Promise.resolve() : (jsqrP = jsqrP || new Promise((res, rej) => {
    const s = document.createElement('script'); s.src = new URL('../shared/js/jsQR.js?v=1', location.href).href; s.onload = res; s.onerror = () => { jsqrP = null; rej(new Error('jsQR')); }; document.head.appendChild(s);
  }));
  function decodificarImagemData(img) {
    const r = window.jsQR(img.data, img.width, img.height, { inversionAttempts: 'attemptBoth' }); return r ? r.data : null;
  }
  async function lerFoto(file) {
    await carregarJsQR();
    let bmp; try { bmp = await createImageBitmap(file); } catch (e) { bmp = await new Promise((ok, no) => { const i = new Image(), u = URL.createObjectURL(file); i.onload = () => { ok(i); }; i.onerror = no; i.src = u; }); }
    const W = bmp.width || bmp.naturalWidth, H = bmp.height || bmp.naturalHeight;
    for (const max of [1600, 1000, 600, 2400]) {
      const k = Math.min(1, max / Math.max(W, H)); const cv = document.createElement('canvas'); cv.width = Math.round(W * k); cv.height = Math.round(H * k);
      const g = cv.getContext('2d', { willReadFrequently: true }); g.fillStyle = '#fff'; g.fillRect(0, 0, cv.width, cv.height); g.drawImage(bmp, 0, 0, cv.width, cv.height);
      const t = decodificarImagemData(g.getImageData(0, 0, cv.width, cv.height)); if (t) return t;
    }
    return null;
  }

  function abrirCamera(aoLer) {
    let stream = null, parado = false, timer = null;
    const parar = () => { parado = true; clearTimeout(timer); if (stream) { stream.getTracks().forEach(t => t.stop()); stream = null; } };
    AL.sheet({
      titulo: 'Ler QR code da nota', largo: true, fixo: true, semFoco: true,
      html: `<div class="scanbox"><video id="sc-v" playsinline muted autoplay></video><div class="scanframe"><i></i></div></div>
        <div class="small muted" id="sc-s" style="text-align:center;margin-top:10px" aria-live="polite">Abrindo a câmera…</div>
        <div class="acts"><button class="btn ghost" id="sc-x">Cancelar</button></div>`,
      onClose: parar,
      async onMount(el, close) {
        el.querySelector('#sc-x').onclick = () => close(null);
        const st = el.querySelector('#sc-s'), v = el.querySelector('#sc-v');
        if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia || !window.isSecureContext) { st.innerHTML = '<span class="err">A câmera só funciona em endereço seguro (https). Use “Foto do QR” ou digite a chave.</span>'; return; }
        try {
          stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 } }, audio: false });
          if (parado) { parar(); return; }
          v.srcObject = stream; await v.play();
        } catch (e) { st.innerHTML = '<span class="err">Não foi possível usar a câmera (permissão negada ou indisponível). Use “Foto do QR” ou digite a chave.</span>'; return; }
        st.textContent = 'Aponte a câmera para o QR code da nota fiscal.';
        let bd = null; if ('BarcodeDetector' in window) { try { bd = new window.BarcodeDetector({ formats: ['qr_code', 'code_128', 'itf'] }); } catch (e) { bd = null; } }
        if (!bd) { try { await carregarJsQR(); } catch (e) { st.innerHTML = '<span class="err">Não foi possível carregar o leitor. Use “Foto do QR” ou digite a chave.</span>'; return; } }
        const cv = document.createElement('canvas'), g = cv.getContext('2d', { willReadFrequently: true });
        const volta = async () => {
          if (parado) return;
          if (v.readyState >= 2 && v.videoWidth) {
            let txt = null;
            try {
              if (bd) { const r = await bd.detect(v); for (const b of r || []) { if (AL.nf.extrair(String(b.rawValue))) { txt = b.rawValue; break; } } }
              if (!txt && window.jsQR) { const k = Math.min(1, 720 / v.videoWidth); cv.width = Math.round(v.videoWidth * k); cv.height = Math.round(v.videoHeight * k); g.drawImage(v, 0, 0, cv.width, cv.height); const r = window.jsQR(g.getImageData(0, 0, cv.width, cv.height).data, cv.width, cv.height, { inversionAttempts: 'dontInvert' }); if (r) txt = r.data; }
            } catch (e) { /* tenta de novo */ }
            if (txt) { parar(); close(null); aoLer(txt); return; }
          }
          timer = setTimeout(volta, 140);
        };
        volta();
      }
    });
  }

  /* ---------- leitor de código de barras (QuaggaJS: Code 128 e Intercalado 2 de 5) ---------- */
  let quaggaP = null;
  const carregarQuagga = () => window.Quagga ? Promise.resolve() : (quaggaP = quaggaP || new Promise((res, rej) => {
    const sc = document.createElement('script'); sc.src = new URL('../shared/js/quagga.min.js?v=1', location.href).href; sc.onload = res; sc.onerror = () => { quaggaP = null; rej(new Error('quagga')); }; document.head.appendChild(sc);
  }));
  const LEITORES = ['code_128_reader', 'i2of5_reader'];
  /* devolve a chave de 44 números se o texto lido for uma chave válida (descarta leituras erradas) */
  const chaveDeBarras = t => { const ch = t && AL.nf.extrair(String(t)); return ch && AL.nf.dvOk(ch) ? ch : null; };
  /* alguns cupons imprimem a chave em DOIS códigos de barras de 22 números: junta as duas metades (em qualquer ordem) */
  const parte22 = t => { const d = String(t || '').replace(/\D/g, ''); return d.length === 22 ? d : null; };
  const juntar = partes => { for (const a of partes) for (const b of partes) if (a !== b) { const ch = chaveDeBarras(a + b); if (ch) return ch; } return null; };
  /* recebe os textos lidos de um quadro; acumula metades em `partes` e devolve a chave quando completar */
  const acharChave = (lidos, partes) => { for (const t of lidos || []) { const ch = chaveDeBarras(t); if (ch) return ch; const p = parte22(t); if (p) partes.add(p); } return partes.size > 1 ? juntar([...partes]) : null; };
  const lidosQuagga = r => (Array.isArray(r) ? r : [r]).map(x => x && x.codeResult && x.codeResult.code).filter(Boolean);
  async function lerFotoBarras(file) {
    await carregarQuagga();
    let bmp; try { bmp = await createImageBitmap(file); } catch (e) { bmp = await new Promise((ok, no) => { const i = new Image(), u = URL.createObjectURL(file); i.onload = () => ok(i); i.onerror = no; i.src = u; }); }
    const W = bmp.width || bmp.naturalWidth, H = bmp.height || bmp.naturalHeight, partes = new Set();
    for (const max of [1600, 1000, 2400, 700]) for (const patch of ['medium', 'large', 'small']) {
      const k = Math.min(1, max / Math.max(W, H)); const cv = document.createElement('canvas'); cv.width = Math.round(W * k); cv.height = Math.round(H * k);
      const g = cv.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, cv.width, cv.height); g.drawImage(bmp, 0, 0, cv.width, cv.height);
      const url = cv.toDataURL('image/png');
      const t = await new Promise(ok => { try { window.Quagga.decodeSingle({ src: url, numOfWorkers: 0, locate: true, multiple: true, inputStream: { size: Math.max(cv.width, cv.height), singleChannel: false }, locator: { patchSize: patch, halfSample: false }, decoder: { readers: LEITORES, multiple: true } }, r => ok(lidosQuagga(r))); } catch (e) { ok([]); } });
      const ch = acharChave(t, partes); if (ch) return ch;
    }
    return null;
  }
  /* Câmera única para código de barras: usa o leitor nativo do navegador quando existe (rápido e preciso)
     e, em paralelo, o QuaggaJS sobre quadros inteiros em alta resolução (também tenta girado). */
  function abrirCameraBarras(aoLer) {
    let stream = null, parado = false, timer = null, nativo = null;
    const parar = () => { parado = true; clearTimeout(timer); if (stream) { stream.getTracks().forEach(t => t.stop()); stream = null; } };
    AL.sheet({
      titulo: 'Ler código de barras da nota', largo: true, fixo: true, semFoco: true,
      html: `<div class="scanbox barras"><video id="sc-v" playsinline muted autoplay></video><div class="scanframe wide"><i></i></div></div>
        <div class="small muted" id="sc-s" style="text-align:center;margin-top:10px" aria-live="polite">Abrindo a câmera…</div>
        <div class="small muted" style="text-align:center;margin-top:4px">Dica: deixe o código deitado, bem esticado, com boa luz e a uns 15 a 20 cm. Se a nota estiver amassada, alise antes.</div>
        <div class="acts"><button class="btn ghost" id="sc-x">Cancelar</button></div>`,
      onClose: parar,
      async onMount(el, close) {
        el.querySelector('#sc-x').onclick = () => close(null);
        const st = el.querySelector('#sc-s'), v = el.querySelector('#sc-v');
        const falha = m => { st.innerHTML = `<span class="err">${m}</span>`; };
        if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia || !window.isSecureContext) return falha('A câmera só funciona em endereço seguro (https). Use “Foto” ou digite a chave.');
        try {
          stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1080 } }, audio: false });
          if (parado) { parar(); return; }
          v.srcObject = stream; await v.play();
          try { const tr = stream.getVideoTracks()[0], cap = tr.getCapabilities ? tr.getCapabilities() : {}; const adv = {}; if (cap.focusMode && cap.focusMode.indexOf('continuous') >= 0) adv.focusMode = 'continuous'; if (Object.keys(adv).length) await tr.applyConstraints({ advanced: [adv] }); } catch (e) { /* foco automático não disponível */ }
        } catch (e) { return falha('Não foi possível usar a câmera (permissão negada ou indisponível). Use “Foto” ou digite a chave.'); }
        st.textContent = 'Aponte a câmera para o código de barras da nota fiscal.';
        if ('BarcodeDetector' in window) { try { nativo = new window.BarcodeDetector({ formats: ['code_128', 'itf', 'qr_code'] }); } catch (e) { nativo = null; } }
        try { await carregarQuagga(); } catch (e) { if (!nativo) return falha('Não foi possível carregar o leitor de código de barras. Use “Foto” ou digite a chave.'); }
        const cv = document.createElement('canvas'), g = cv.getContext('2d', { willReadFrequently: true });
        let n = 0, avisou = 0; const partes = new Set();
        const quadro = rot => {
          const W = v.videoWidth, H = v.videoHeight, k = Math.min(1, 1600 / Math.max(W, H));
          const w = Math.round(W * k), h = Math.round(H * k);
          if (rot) { cv.width = h; cv.height = w; g.setTransform(0, 1, -1, 0, h, 0); } else { cv.width = w; cv.height = h; g.setTransform(1, 0, 0, 1, 0, 0); }
          g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); g.drawImage(v, 0, 0, w, h);
          return cv.toDataURL('image/png');
        };
        const quagga = (url, patch, tam) => new Promise(ok => { try { window.Quagga.decodeSingle({ src: url, numOfWorkers: 0, locate: true, multiple: true, inputStream: { size: tam, singleChannel: false }, locator: { patchSize: patch, halfSample: false }, decoder: { readers: LEITORES, multiple: true } }, r => ok(lidosQuagga(r))); } catch (e) { ok([]); } });
        const volta = async () => {
          if (parado) return;
          if (v.readyState >= 2 && v.videoWidth) {
            let ch = null;
            try {
              if (nativo) { const r = await nativo.detect(v); ch = acharChave((r || []).map(b => b.rawValue), partes); }
              if (!ch && window.Quagga && !parado) {
                n++; const rot = n % 4 === 0, patch = n % 2 ? 'large' : 'medium';
                const url = quadro(rot), tam = Math.max(cv.width, cv.height);
                ch = acharChave(await quagga(url, patch, tam), partes);
              }
            } catch (e) { /* tenta de novo */ }
            if (ch && !parado) { parar(); close(null); aoLer(ch); return; }
            if (partes.size === 1 && !avisou) { avisou = 1; st.textContent = 'Li metade da chave. Agora aponte para o outro código de barras da nota.'; }
          }
          timer = setTimeout(volta, 120);
        };
        volta();
      }
    });
  }

  /* ---------- cupom do prêmio (balcão) ---------- */
  function cupomPremio(c, premioId, aoRetirar) {
    const pg = AL.notas.premio(c, premioId), pr = pg && AL.notas.progresso(c, pg); if (!pg) return;
    const cf = AL.cfg();
    const notas = pr.lista.slice(0, pg.necessarias).map(n => `<li>Nota nº ${E(n.num)} (série ${E(n.serie)}) · ${E(AL.fmtData(String(n.em).slice(0, 10)))}</li>`).join('');
    const html = `<div class="cupom"><div class="cp-top"><span>${E(cf.nomePlataforma || 'Acessos')}${cf.cidade ? ' · ' + E(cf.cidade) : ''}</span><span class="cp-live"><i></i>AO VIVO</span></div>
      <div class="cp-emp">${E(c.nome)}</div><div class="cp-tit">Prêmio: ${E(pg.produto)}</div>
      <div class="cp-i">Cartão completo: ${pg.necessarias} ${pg.necessarias === 1 ? 'nota fiscal' : 'notas fiscais'} deste comércio.</div>
      <div class="cp-rel"><div class="cp-data" id="cp-data"></div><div class="cp-hora" id="cp-hora">--:--:--</div><div class="cp-bar"><i></i></div></div>
      <details class="cp-i"><summary>Notas usadas neste prêmio</summary><ul class="cp-notas">${notas}</ul></details>
      ${pg.condicoes ? `<div class="cp-i">${E(pg.condicoes)}</div>` : ''}
      <div class="cp-av">Mostre esta tela ao atendente. Quem entrega o prêmio é o comércio; ele pode conferir os números das notas.</div>
      <button class="btn gold block" id="cp-ok">Já recebi o prêmio</button>
      <div class="small muted" style="text-align:center;margin:6px 0 10px">Toque só depois de receber: as ${pg.necessarias} notas serão descontadas do seu cartão neste aparelho.</div>
      <button class="btn ghost block" id="cp-x">Fechar</button></div>`;
    AL.sheet({ titulo: 'Cupom do prêmio', html, semFoco: true, onMount(el, close) {
      const h = el.querySelector('#cp-hora'), dt = el.querySelector('#cp-data');
      const tick = () => { if (!el.isConnected) { clearInterval(t); return; } const d = new Date(); h.textContent = d.toLocaleTimeString('pt-BR', { hour12: false }); dt.textContent = d.toLocaleDateString('pt-BR', { weekday: 'long', day: '2-digit', month: 'long', year: 'numeric' }); };
      const t = setInterval(tick, 250); tick();
      el.querySelector('#cp-x').onclick = () => close(null);
      el.querySelector('#cp-ok').onclick = () => { if (AL.notas.retirar(c, pg.id)) { close(true); AL.toast('Prêmio registrado. Boa!', 'ok'); if (aoRetirar) aoRetirar(); } else { close(null); AL.toast('Notas insuficientes.', 'err'); if (aoRetirar) aoRetirar(); } };
    } });
  }

  /* ---------- UI pública ---------- */
  function cartaoPrograma(c, pg, varios, temPend) {
    const pr = AL.notas.progresso(c, pg), n = Math.min(pr.n, pg.necessarias), pct = Math.round(n / pg.necessarias * 100), pronto = pr.n >= pg.necessarias;
    const img = pg.imagem ? `<img src="${E(AL.mediaUrl(pg.imagem))}" alt="" loading="lazy">` : AL.ico('gift');
    return `<article class="card prog ${pronto ? 'pronto' : ''}" data-prog="${E(c.id)}" data-pid="${E(pg.id)}"><div class="row" style="align-items:flex-start;gap:12px"><div class="pimg">${img}</div>
      <div class="grow"><div class="small muted">${E(c.nome)}</div><h3>${E(pg.produto)}</h3>${pg.descricao ? `<div class="small muted">${E(pg.descricao)}</div>` : ''}</div></div>
      <div class="pbar mt" role="progressbar" aria-valuemin="0" aria-valuemax="${pg.necessarias}" aria-valuenow="${n}"><i style="width:${pct}%"></i></div>
      <div class="row between small mt"><b>${n}/${pg.necessarias} ${pg.necessarias === 1 ? 'nota' : 'notas'}</b><span class="muted">${pg.validade ? 'Até ' + E(AL.fmtData(pg.validade)) : 'Sem prazo definido'}</span></div>
      ${pronto ? `<button class="btn gold block mt" data-premio="${E(c.id)}" data-pid="${E(pg.id)}">${AL.ico('gift')} Resgatar prêmio no balcão</button>` : `<div class="small muted mt">Faltam ${pg.necessarias - n} ${pg.necessarias - n === 1 ? 'nota' : 'notas'}. Só valem notas de ${E(c.nome)}.</div>`}
      ${varios && temPend ? `<button class="btn soft sm block mt" data-usar="${E(c.id)}" data-pid="${E(pg.id)}">Usar uma nota aguardando neste prêmio</button>` : ''}
      ${pr.ret ? `<div class="tiny muted mt">Prêmios já retirados neste aparelho: ${pr.ret}</div>` : ''}</article>`;
  }
  /* todos os cartões de um comércio (um por prêmio) + aviso de notas aguardando escolha */
  function cartoesComercio(c) {
    const ps = AL.notas.premios(c); if (!ps.length) return '';
    const pend = AL.notas.pendentes(c).length;
    const aviso = pend ? `<div class="notice warn" data-pend="${E(c.id)}">${AL.ico('alert')}<span><b>${pend} ${pend === 1 ? 'nota aguardando' : 'notas aguardando'} escolha</b> em ${E(c.nome)}. Escolha para qual prêmio ${pend === 1 ? 'ela vai' : 'elas vão'}.</span><button class="btn sm" data-escolher="${E(c.id)}">Escolher prêmio</button></div>` : '';
    return aviso + ps.map(p => cartaoPrograma(c, p, ps.length > 1, pend > 0)).join('');
  }
  /* janela "para qual prêmio vai esta nota?" */
  function escolherPremio(c, chave, aoFim) {
    const ps = AL.notas.premios(c); if (ps.length < 2) return;
    const item = p => { const pr = AL.notas.progresso(c, p), n = Math.min(pr.n, p.necessarias); return `<button class="card row esc-op" style="gap:12px;text-align:left;width:100%" data-ep="${E(p.id)}"><div class="pimg sm">${p.imagem ? `<img src="${E(AL.mediaUrl(p.imagem))}" alt="">` : AL.ico('gift')}</div><div class="grow"><b>${E(p.produto)}</b><div class="pbar" style="margin:6px 0 2px"><i style="width:${Math.round(n / p.necessarias * 100)}%"></i></div><div class="small muted">${n}/${p.necessarias} ${p.necessarias === 1 ? 'nota' : 'notas'}</div></div>${AL.ico('check', 'chev')}</button>`; };
    AL.sheet({ titulo: 'Para qual prêmio vai esta nota?', semFoco: true,
      html: `<p class="small muted">Nota lida em <b>${E(c.nome)}</b>. Escolha o brinde que você quer juntar. Se fechar agora, a nota fica guardada e você escolhe depois.</p><div class="col" id="esc-l">${ps.map(item).join('')}</div><div class="acts"><button class="btn ghost" id="esc-x">Escolher depois</button></div>`,
      onMount(el, close) {
        el.querySelector('#esc-x').onclick = () => close(null);
        el.querySelector('#esc-l').addEventListener('click', e => {
          const b = e.target.closest('[data-ep]'); if (!b) return; const r = AL.notas.atribuir(c, b.dataset.ep, chave);
          close(r.ok ? r : null); if (r.ok) AL.toast(`Nota enviada para “${r.premio.produto}”: ${Math.min(r.n, r.necessarias)}/${r.necessarias}`, 'ok', 3500); if (aoFim) aoFim(r);
        });
      } });
  }

  /* ---------- festa ao validar uma nota (confete, check animado e progresso do cartão) ---------- */
  function celebrar(r) {
    return new Promise(fim => {
      const g = AL.notas.cfg();
      if (g.festa === false || document.getElementById('nf-fest')) return fim();
      const reduz = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
      const pg = r.programa, pronto = pg && pg.n >= pg.necessarias;
      const chips = [];
      if (r.acessos > 0) chips.push(`<span class="fest-chip gold">+${AL.int(r.acessos)} ${AL.plural(r.acessos, 'Acesso', 'Acessos')}</span>`);
      if (pg) chips.push(`<span class="fest-chip">Cartão ${E(pg.produto)}: ${Math.min(pg.n, pg.necessarias)}/${pg.necessarias}</span>`);
      if (r.escolher) chips.push('<span class="fest-chip">Escolha seu prêmio</span>');
      const d = document.createElement('div'); d.id = 'nf-fest'; d.className = 'nf-fest' + (pronto ? ' pronto' : ''); d.setAttribute('role', 'status');
      d.innerHTML = `<canvas class="fest-cv" aria-hidden="true"></canvas>
        <div class="fest-card"><div class="fest-check"><svg viewBox="0 0 52 52" aria-hidden="true"><circle class="fc-c" cx="26" cy="26" r="23"/><path class="fc-p" d="M14 27l8 8 16-17"/></svg></div>
          <h2>${pronto ? 'Prêmio liberado!' : 'Nota validada!'}</h2><p>${E(r.comercio.nome)}</p>
          ${pg ? `<div class="fest-bar"><i style="width:0"></i></div>` : ''}
          <div class="fest-chips">${chips.join('')}</div>
          ${pronto ? `<div class="fest-gift">${AL.ico('gift')}<span>Retire no balcão em “Programas de fidelidade”</span></div>` : ''}
          <small>Toque para continuar</small></div>`;
      document.body.appendChild(d);
      const cv = d.querySelector('.fest-cv'), ctx = cv.getContext('2d'); let raf = 0, parado = false;
      const barra = d.querySelector('.fest-bar i'); if (barra) requestAnimationFrame(() => setTimeout(() => { barra.style.width = Math.min(100, pg.n / pg.necessarias * 100) + '%'; }, 450));
      try { if (navigator.vibrate) navigator.vibrate(pronto ? [80, 50, 80, 50, 160] : [70, 40, 90]); } catch (e) { /* ignore */ }
      const encerrar = () => { if (parado) return; parado = true; cancelAnimationFrame(raf); d.classList.add('sai'); setTimeout(() => { d.remove(); fim(); }, 280); };
      d.addEventListener('click', encerrar); d.addEventListener('keydown', e => { if (e.key === 'Escape' || e.key === 'Enter') encerrar(); });
      const total = reduz ? 1800 : (pronto ? 4200 : 3000); setTimeout(encerrar, total);
      if (reduz) return;
      const dpr = Math.min(2, window.devicePixelRatio || 1), W = cv.width = innerWidth * dpr, H = cv.height = innerHeight * dpr;
      const cores = ['#ff6b00', '#ffb020', '#ffffff', '#2fcf6b', '#ff3d81', '#3aa0ff', '#ffd966'];
      const n = pronto ? 220 : 150, ps = [];
      for (let i = 0; i < n; i++) {
        const lado = i % 3, ang = lado === 0 ? -Math.PI / 2 + (Math.random() - .5) * 1.2 : lado === 1 ? -Math.PI * 0.28 + (Math.random() - .5) * .8 : -Math.PI * 0.72 + (Math.random() - .5) * .8;
        const v = (9 + Math.random() * 11) * dpr, ox = lado === 0 ? W / 2 : lado === 1 ? 0 : W, oy = lado === 0 ? H * 0.55 : H * 0.85;
        ps.push({ x: ox, y: oy, vx: Math.cos(ang) * v, vy: Math.sin(ang) * v, w: (6 + Math.random() * 8) * dpr, h: (4 + Math.random() * 6) * dpr, r: Math.random() * 6, vr: (Math.random() - .5) * .35, c: cores[(Math.random() * cores.length) | 0], f: Math.random() < .25 });
      }
      let t0 = 0;
      const quadro = t => {
        if (parado) return; if (!t0) t0 = t; const dt = Math.min(2, (t - (quadro.u || t)) / 16.7); quadro.u = t;
        ctx.clearRect(0, 0, W, H);
        ps.forEach(p => {
          p.vy += .32 * dpr * dt; p.vx *= .992; p.x += p.vx * dt; p.y += p.vy * dt; p.r += p.vr * dt;
          const a = Math.max(0, 1 - Math.max(0, (t - t0 - total * .65)) / (total * .35)); if (a <= 0 || p.y > H + 40) return;
          ctx.save(); ctx.globalAlpha = a; ctx.translate(p.x, p.y); ctx.rotate(p.r); ctx.fillStyle = p.c;
          if (p.f) { ctx.beginPath(); ctx.arc(0, 0, p.w / 2.2, 0, 7); ctx.fill(); } else ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h * (.4 + Math.abs(Math.cos(p.r * 2))));
          ctx.restore();
        });
        raf = requestAnimationFrame(quadro);
      };
      raf = requestAnimationFrame(quadro);
    });
  }

  /* cartão de atalho para Home/Carteira */
  P.notasAtalho = function (app) {
    const g = AL.notas.cfg(); if (!g.ativa) return '';
    const href = app === 'loja' ? '../acessos/#/notas' : '#/notas';
    const nc = AL.notas.comercios().length;
    return `<a class="card notas-cta" href="${href}" id="notas-cta"><span class="nc-ic">${AL.ico('scan')}</span><div class="grow"><b>Ganhe Acessos com suas notas fiscais</b><div class="small muted">${nc ? `Leia o QR code da nota de compra em ${nc === 1 ? '1 comércio parceiro' : nc + ' comércios parceiros'}.` : 'Em breve: notas de comércios parceiros.'}</div></div>${AL.ico('down', 'chev')}</a>`;
  };

  /* atalhos da Home: Loja, Fale conosco e Ganhe Acessos com notas (destaque) */
  P.atalhosHome = function () {
    const c = AL.cfg(), wa = AL.waLink(c.whatsapp, c.mensagemPadrao), g = AL.notas.cfg();
    const t = (href, ic, tx, extra, attrs) => `<a class="atl ${extra || ''}" href="${href}"${attrs || ''}><span class="atl-ic">${AL.ico(ic)}</span><span class="atl-t">${tx}</span></a>`;
    return `<section class="atalhos" aria-label="Atalhos">${t('../loja/', 'store', 'Ir para a Loja')}${wa ? t(E(wa), 'wa', 'Fale conosco', '', ' target="_blank" rel="noopener noreferrer"') : t('#/mais', 'wa', 'Fale conosco')}${g.ativa ? t('#/notas', 'scan', 'Ganhe Acessos com suas notas fiscais', 'destaque', ' id="atl-notas"') : ''}</section>`;
  };

  P.notasView = function (rt, opt) {
    opt = opt || {}; const fid = AL.modoFid(), g = Object.assign({}, AL.notas.cfg()); if (opt.meusPremios) g.ativa = false;
    const avisoPadrao = AL.texto('notasAviso') === AL.TEXTOS_PADRAO.notasAviso;
    const html = opt.meusPremios ? `${AL.topbarHtml({ titulo: 'Meus prêmios', sub: AL.cfg().nomePlataforma, semSaldo: true })}
      <div class="page-title"><h1>Meus prêmios</h1><p>Seus cartões de fidelidade e as últimas notas lidas.</p></div>
      ${AL.notas.cfg().ativa ? `<a class="btn block lg" href="#/notas">${AL.ico('scan')} Escanear nota fiscal</a>` : ''}
      <div id="nf-dyn"></div>` : `${AL.topbarHtml({ titulo: AL.texto('notasTitulo'), sub: fid ? 'Junte notas e ganhe prêmios' : 'Ganhe Acessos e prêmios' })}
      <div class="page-title"><h1>${E(AL.texto('notasTitulo'))}</h1><p>${E(AL.texto('notasSub'))}</p></div>
      ${g.ativa ? `<section class="card glow" id="nf-box">
        <div class="row wrap"><button class="btn grow" id="nf-cam">${AL.ico('scan')} Ler QR code</button><button class="btn grow" id="nf-bar">${AL.ico('barcode')} Ler código de barras</button></div>
        <div class="row wrap mt"><label class="btn soft grow" for="nf-foto">${AL.ico('image')} Foto do QR ou do código de barras</label><input type="file" accept="image/*" id="nf-foto" class="sr"></div>
        <label class="f" for="nf-chave">Ou digite a chave de acesso (44 números)</label>
        <div class="row"><input class="inp grow" id="nf-chave" inputmode="numeric" autocomplete="off" placeholder="0000 0000 0000 …" aria-describedby="nf-regras"><button class="btn" id="nf-ok">Validar</button></div>
        <div id="nf-res" class="mt" aria-live="polite"></div>
        <div class="small muted mt" id="nf-regras">${E(AL.tpl(AL.texto('notasRegras'), { mes: g.soMesAtual ? ', precisa ser do mês atual' : '', limite: Number(g.limiteDia) > 0 ? ` e há limite de ${Number(g.limiteDia)} por dia` : '' }))}</div></section>`
      : `<div class="notice warn">${AL.ico('alert')}<span>${E(AL.texto('notasDesativada'))}</span></div>`}
      <div id="nf-dyn"></div>
      <div class="notice mt2">${AL.ico('info')}<span>${E(fid && avisoPadrao ? AL.TEXTOS_PADRAO.notasAvisoFid : AL.texto('notasAviso'))}</span></div>`;
    return {
      html, nav: 'notas',
      after(root) {
        const dyn = root.querySelector('#nf-dyn'), res = root.querySelector('#nf-res');
        const pintar = () => {
          const cs = AL.notas.comercios(), d = AL.notas.get();
          const progs = cs.map(cartoesComercio).filter(Boolean);
          const hist = d.hist.slice(0, 8);
          dyn.innerHTML = `${progs.length ? `<section class="blk"><div class="blk-h"><h2>Programas de fidelidade</h2></div><div class="col" id="nf-progs">${progs.join('')}</div></section>` : ''}
            <section class="blk"><div class="blk-h"><h2>Comércios parceiros</h2></div>${cs.length ? `<div class="col">${cs.map(c => `<div class="card row" style="gap:12px"><div class="pimg sm">${c.logo ? `<img src="${E(AL.mediaUrl(c.logo))}" alt="" loading="lazy">` : AL.ico('store2')}</div><div class="grow"><b>${E(c.nome)}</b>${c.endereco ? `<div class="small muted">${E(c.endereco)}</div>` : ''}</div>${fid ? (AL.notas.premios(c).length ? '<span class="badge gold">Fidelidade</span>' : '') : `<span class="badge gold">+${AL.int(AL.notas.acessosDe(c))} ${AL.plural(AL.notas.acessosDe(c), 'Acesso', 'Acessos')}</span>`}</div>`).join('')}</div>` : `<div class="notice">${AL.ico('info')}<span>Ainda não há comércios parceiros cadastrados.</span></div>`}</section>
            ${hist.length ? `<section class="blk"><div class="blk-h"><h2>Últimas notas lidas</h2></div><div class="col">${hist.map(h => `<div class="card row between"><div><b>${E(h.nome)}</b><div class="small muted">Nota nº ${E(h.num)} · ${E(AL.fmtDataHora(h.em))}</div></div>${fid ? '<span class="badge ok">Lida</span>' : `<span class="badge ok">+${AL.int(h.a)}</span>`}</div>`).join('')}</div></section>` : ''}`;
        };
        pintar();
        const mostrar = r => {
          if (!r.ok) { res.innerHTML = `<div class="notice err" role="alert">${AL.ico('alert')}<span>${E(r.erro)}</span></div>`; AL.toast(r.erro, 'err', 4500); return; }
          const pg = r.programa;
          res.innerHTML = `<div class="notice ok">${AL.ico('check')}<span>${E(AL.tpl(AL.texto('notasMsgOk'), { comercio: r.comercio.nome }))} ${r.acessos > 0 ? `+${AL.int(r.acessos)} ${AL.plural(r.acessos, 'Acesso', 'Acessos')}. Seu saldo agora é de ${AL.acessosTxt(r.para)}.` : ''}${pg ? ` Cartão “${E(pg.produto)}”: ${Math.min(pg.n, pg.necessarias)}/${pg.necessarias}.` : ''}${r.escolher ? ' Escolha para qual prêmio esta nota vai.' : ''}</span></div>
            <button class="btn soft block mt" id="nf-outra">${AL.ico('scan')} Ler outra nota</button>`;
          const o = res.querySelector('#nf-outra'); if (o) o.onclick = () => abrirCamera(processar);
          celebrar(r).then(() => { if (r.escolher) escolherPremio(r.comercio, r.escolher.chave, pintar); });
          if (r.acessos > 0) {
            const els = AL.$$('[data-saldo]'); els.forEach(e => { e.textContent = AL.int(r.de); });
            AL.flyCoin(AL.$('[data-saldo-target]'), 'receber').then(() => { AL.$$('[data-saldo]').forEach(e => AL.countUp(e, r.de, r.para, 800)); });
            AL.toast(`+${AL.int(r.acessos)} ${AL.plural(r.acessos, 'Acesso', 'Acessos')}!`, 'gold', 3500);
          }
        };
        const processar = texto => { const r = AL.notas.processar(texto); mostrar(r); pintar(); };
        if (g.ativa) {
          root.querySelector('#nf-cam').onclick = () => abrirCamera(processar);
          root.querySelector('#nf-bar').onclick = () => abrirCameraBarras(processar);
          const chave = root.querySelector('#nf-chave');
          root.querySelector('#nf-ok').onclick = () => { const r = AL.notas.processar(chave.value); mostrar(r); pintar(); if (r.ok) chave.value = ''; };
          chave.addEventListener('keydown', e => { if (e.key === 'Enter') root.querySelector('#nf-ok').click(); });
          root.querySelector('#nf-foto').onchange = async e => {
            const f = e.target.files && e.target.files[0]; e.target.value = ''; if (!f) return;
            res.innerHTML = `<div class="small muted">Lendo a imagem…</div>`;
            let t = null; try { t = await lerFoto(f); } catch (er) { t = null; }
            if (!t) { try { t = await lerFotoBarras(f); } catch (er) { t = null; } }
            if (!t) { res.innerHTML = `<div class="notice err" role="alert">${AL.ico('alert')}<span>Não consegui ler um QR code nem um código de barras nesta foto. Tente uma foto mais nítida, com o código inteiro e bem iluminado, ou digite a chave.</span></div>`; return; }
            processar(t);
          };
        }
        dyn.addEventListener('click', e => {
          const comOf = id => AL.notas.comercios().find(x => x.id === id);
          let b = e.target.closest('[data-premio]'); if (b) { const c = comOf(b.dataset.premio); if (c) cupomPremio(c, b.dataset.pid, pintar); return; }
          b = e.target.closest('[data-escolher]'); if (b) { const c = comOf(b.dataset.escolher), l = c && AL.notas.pendentes(c); if (l && l.length) escolherPremio(c, l[0].chave, pintar); return; }
          b = e.target.closest('[data-usar]'); if (b) { const c = comOf(b.dataset.usar); if (!c) return; const r = AL.notas.atribuir(c, b.dataset.pid); if (r.ok) AL.toast(`Nota enviada para “${r.premio.produto}”: ${Math.min(r.n, r.necessarias)}/${r.necessarias}`, 'ok', 3500); pintar(); }
        });
      }
    };
  };
})();
