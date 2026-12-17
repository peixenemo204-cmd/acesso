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
  const padrao = () => ({ usadas: {}, hist: [], dia: { d: '', n: 0 }, prog: {} });
  AL.notas = {
    get() { const d = Object.assign(padrao(), AL.store.get(NK, null) || {}); return d; },
    save(d) { AL.store.set(NK, d); },
    cfg() { return Object.assign({ ativa: true, acessosPorNota: 1, limiteDia: 5, soMesAtual: true }, AL.cfg().notas || {}); },
    comercios() { return (AL.cat.comercios || []).filter(c => c && c.ativo !== false); },
    comercioPorCnpj(cnpj) { return this.comercios().find(c => AL.cnpjLimpo(c.cnpj) === cnpj) || null; },
    acessosDe(c) { const g = this.cfg(); const v = c && c.acessosPorNota; return (v === '' || v == null || isNaN(Number(v))) ? Math.max(0, Math.floor(Number(g.acessosPorNota) || 0)) : Math.max(0, Math.floor(Number(v))); },
    /* programa de fidelidade do comércio: ativo, preenchido e dentro da validade */
    programa(c) {
      const g = c && c.programa; if (!g || !g.ativo || !g.produto || !(Number(g.notasNecessarias) >= 1)) return null;
      if (g.validade && AL.diasAte(g.validade) < 0) return null;
      return { produto: g.produto, descricao: g.descricao || '', imagem: g.imagem || '', condicoes: g.condicoes || '', validade: g.validade || '', necessarias: Math.floor(Number(g.notasNecessarias)) };
    },
    progresso(c) { const d = this.get(); const l = ((d.prog[c.id] || {}).lista || []); return { lista: l, n: l.length, ret: (d.prog[c.id] || {}).ret || 0 }; },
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
      const ac = this.acessosDe(c), u = AL.user.get(), de = u.saldo;
      u.saldo += ac; AL.user.save(u);
      d.usadas[chave] = { em: new Date().toISOString(), c: c.id, a: ac };
      d.dia.n++;
      d.hist.unshift({ em: new Date().toISOString(), c: c.id, nome: c.nome, a: ac, num: info.numero, serie: info.serie });
      d.hist = d.hist.slice(0, 30);
      const pg = this.programa(c);
      if (pg) { const pr = d.prog[c.id] || { lista: [], ret: 0 }; pr.lista.push({ em: new Date().toISOString(), num: info.numero, serie: info.serie }); d.prog[c.id] = pr; }
      this.save(d);
      return { ok: true, comercio: c, acessos: ac, de, para: u.saldo, programa: pg ? { produto: pg.produto, n: d.prog[c.id].lista.length, necessarias: pg.necessarias } : null };
    },
    /* consome as notas do programa depois que o cliente recebeu o prêmio */
    retirar(c) {
      const pg = this.programa(c); if (!pg) return false;
      const d = this.get(), pr = d.prog[c.id]; if (!pr || pr.lista.length < pg.necessarias) return false;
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
        let bd = null; if ('BarcodeDetector' in window) { try { bd = new window.BarcodeDetector({ formats: ['qr_code'] }); } catch (e) { bd = null; } }
        if (!bd) { try { await carregarJsQR(); } catch (e) { st.innerHTML = '<span class="err">Não foi possível carregar o leitor. Use “Foto do QR” ou digite a chave.</span>'; return; } }
        const cv = document.createElement('canvas'), g = cv.getContext('2d', { willReadFrequently: true });
        const volta = async () => {
          if (parado) return;
          if (v.readyState >= 2 && v.videoWidth) {
            let txt = null;
            try {
              if (bd) { const r = await bd.detect(v); if (r && r[0]) txt = r[0].rawValue; }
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

  /* ---------- cupom do prêmio (balcão) ---------- */
  function cupomPremio(c, aoRetirar) {
    const pg = AL.notas.programa(c), pr = AL.notas.progresso(c); if (!pg) return;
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
      el.querySelector('#cp-ok').onclick = () => { if (AL.notas.retirar(c)) { close(true); AL.toast('Prêmio registrado. Boa!', 'ok'); if (aoRetirar) aoRetirar(); } else { close(null); AL.toast('Notas insuficientes.', 'err'); if (aoRetirar) aoRetirar(); } };
    } });
  }

  /* ---------- UI pública ---------- */
  function cartaoPrograma(c) {
    const pg = AL.notas.programa(c); if (!pg) return '';
    const pr = AL.notas.progresso(c), n = Math.min(pr.n, pg.necessarias), pct = Math.round(n / pg.necessarias * 100), pronto = pr.n >= pg.necessarias;
    const img = pg.imagem ? `<img src="${E(AL.mediaUrl(pg.imagem))}" alt="" loading="lazy">` : AL.ico('gift');
    return `<article class="card prog ${pronto ? 'pronto' : ''}" data-prog="${E(c.id)}"><div class="row" style="align-items:flex-start;gap:12px"><div class="pimg">${img}</div>
      <div class="grow"><div class="small muted">${E(c.nome)}</div><h3>${E(pg.produto)}</h3>${pg.descricao ? `<div class="small muted">${E(pg.descricao)}</div>` : ''}</div></div>
      <div class="pbar mt" role="progressbar" aria-valuemin="0" aria-valuemax="${pg.necessarias}" aria-valuenow="${n}"><i style="width:${pct}%"></i></div>
      <div class="row between small mt"><b>${n}/${pg.necessarias} ${pg.necessarias === 1 ? 'nota' : 'notas'}</b><span class="muted">${pg.validade ? 'Até ' + E(AL.fmtData(pg.validade)) : 'Sem prazo definido'}</span></div>
      ${pronto ? `<button class="btn gold block mt" data-premio="${E(c.id)}">${AL.ico('gift')} Resgatar prêmio no balcão</button>` : `<div class="small muted mt">Faltam ${pg.necessarias - n} ${pg.necessarias - n === 1 ? 'nota' : 'notas'}. Só valem notas de ${E(c.nome)}.</div>`}
      ${pr.ret ? `<div class="tiny muted mt">Prêmios já retirados neste aparelho: ${pr.ret}</div>` : ''}</article>`;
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

  P.notasView = function (rt) {
    const g = AL.notas.cfg();
    const html = `${AL.topbarHtml({ titulo: AL.texto('notasTitulo'), sub: 'Ganhe Acessos e prêmios' })}
      <div class="page-title"><h1>${E(AL.texto('notasTitulo'))}</h1><p>${E(AL.texto('notasSub'))}</p></div>
      ${g.ativa ? `<section class="card glow" id="nf-box">
        <div class="row wrap"><button class="btn grow" id="nf-cam">${AL.ico('scan')} Ler QR code</button><label class="btn soft grow" for="nf-foto">${AL.ico('image')} Foto do QR</label><input type="file" accept="image/*" id="nf-foto" class="sr"></div>
        <label class="f" for="nf-chave">Ou digite a chave de acesso (44 números)</label>
        <div class="row"><input class="inp grow" id="nf-chave" inputmode="numeric" autocomplete="off" placeholder="0000 0000 0000 …" aria-describedby="nf-regras"><button class="btn" id="nf-ok">Validar</button></div>
        <div id="nf-res" class="mt" aria-live="polite"></div>
        <div class="small muted mt" id="nf-regras">${E(AL.tpl(AL.texto('notasRegras'), { mes: g.soMesAtual ? ', precisa ser do mês atual' : '', limite: Number(g.limiteDia) > 0 ? ` e há limite de ${Number(g.limiteDia)} por dia` : '' }))}</div></section>`
      : `<div class="notice warn">${AL.ico('alert')}<span>${E(AL.texto('notasDesativada'))}</span></div>`}
      <div id="nf-dyn"></div>
      <div class="notice mt2">${AL.ico('info')}<span>${E(AL.texto('notasAviso'))}</span></div>`;
    return {
      html, nav: 'notas',
      after(root) {
        const dyn = root.querySelector('#nf-dyn'), res = root.querySelector('#nf-res');
        const pintar = () => {
          const cs = AL.notas.comercios(), d = AL.notas.get();
          const progs = cs.map(cartaoPrograma).filter(Boolean);
          const hist = d.hist.slice(0, 8);
          dyn.innerHTML = `${progs.length ? `<section class="blk"><div class="blk-h"><h2>Programas de fidelidade</h2></div><div class="col">${progs.join('')}</div></section>` : ''}
            <section class="blk"><div class="blk-h"><h2>Comércios parceiros</h2></div>${cs.length ? `<div class="col">${cs.map(c => `<div class="card row" style="gap:12px"><div class="pimg sm">${c.logo ? `<img src="${E(AL.mediaUrl(c.logo))}" alt="" loading="lazy">` : AL.ico('store2')}</div><div class="grow"><b>${E(c.nome)}</b>${c.endereco ? `<div class="small muted">${E(c.endereco)}</div>` : ''}</div><span class="badge gold">+${AL.int(AL.notas.acessosDe(c))} ${AL.plural(AL.notas.acessosDe(c), 'Acesso', 'Acessos')}</span></div>`).join('')}</div>` : `<div class="notice">${AL.ico('info')}<span>Ainda não há comércios parceiros cadastrados.</span></div>`}</section>
            ${hist.length ? `<section class="blk"><div class="blk-h"><h2>Últimas notas lidas</h2></div><div class="col">${hist.map(h => `<div class="card row between"><div><b>${E(h.nome)}</b><div class="small muted">Nota nº ${E(h.num)} · ${E(AL.fmtDataHora(h.em))}</div></div><span class="badge ok">+${AL.int(h.a)}</span></div>`).join('')}</div></section>` : ''}`;
        };
        pintar();
        const mostrar = r => {
          if (!r.ok) { res.innerHTML = `<div class="notice err" role="alert">${AL.ico('alert')}<span>${E(r.erro)}</span></div>`; AL.toast(r.erro, 'err', 4500); return; }
          const pg = r.programa;
          res.innerHTML = `<div class="notice ok">${AL.ico('check')}<span>${E(AL.tpl(AL.texto('notasMsgOk'), { comercio: r.comercio.nome }))} ${r.acessos > 0 ? `+${AL.int(r.acessos)} ${AL.plural(r.acessos, 'Acesso', 'Acessos')}. Seu saldo agora é de ${AL.acessosTxt(r.para)}.` : ''}${pg ? ` Cartão “${E(pg.produto)}”: ${Math.min(pg.n, pg.necessarias)}/${pg.necessarias}.` : ''}</span></div>
            <button class="btn soft block mt" id="nf-outra">${AL.ico('scan')} Ler outra nota</button>`;
          const o = res.querySelector('#nf-outra'); if (o) o.onclick = () => abrirCamera(processar);
          if (r.acessos > 0) {
            const els = AL.$$('[data-saldo]'); els.forEach(e => { e.textContent = AL.int(r.de); });
            AL.flyCoin(AL.$('[data-saldo-target]'), 'receber').then(() => { AL.$$('[data-saldo]').forEach(e => AL.countUp(e, r.de, r.para, 800)); });
            AL.toast(`+${AL.int(r.acessos)} ${AL.plural(r.acessos, 'Acesso', 'Acessos')}!`, 'gold', 3500);
          }
        };
        const processar = texto => { const r = AL.notas.processar(texto); mostrar(r); pintar(); };
        if (g.ativa) {
          root.querySelector('#nf-cam').onclick = () => abrirCamera(processar);
          const chave = root.querySelector('#nf-chave');
          root.querySelector('#nf-ok').onclick = () => { const r = AL.notas.processar(chave.value); mostrar(r); pintar(); if (r.ok) chave.value = ''; };
          chave.addEventListener('keydown', e => { if (e.key === 'Enter') root.querySelector('#nf-ok').click(); });
          root.querySelector('#nf-foto').onchange = async e => {
            const f = e.target.files && e.target.files[0]; e.target.value = ''; if (!f) return;
            res.innerHTML = `<div class="small muted">Lendo a imagem…</div>`;
            let t = null; try { t = await lerFoto(f); } catch (er) { t = null; }
            if (!t) { res.innerHTML = `<div class="notice err" role="alert">${AL.ico('alert')}<span>Não consegui ler um QR code nesta foto. Tente uma foto mais nítida, com o QR inteiro e bem iluminado, ou digite a chave.</span></div>`; return; }
            processar(t);
          };
        }
        dyn.addEventListener('click', e => { const b = e.target.closest('[data-premio]'); if (!b) return; const c = AL.notas.comercios().find(x => x.id === b.dataset.premio); if (c) cupomPremio(c, pintar); });
      }
    };
  };
})();
