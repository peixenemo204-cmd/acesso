/* convite.js — atalhos editáveis da tela inicial, tela "Indicar um amigo" (QR code + compartilhar) e boas-vindas do convite */
(function () {
  'use strict';
  const AL = window.AL, E = AL.esc;

  const PADRAO = [
    { id: 'loja', nome: 'Ir para a Loja', icone: 'store', link: '', ativo: true, destaque: false },
    { id: 'contato', nome: 'Fale conosco', icone: 'wa', link: '', ativo: true, destaque: false },
    { id: 'indicar', nome: 'Indicar um amigo', icone: 'share', link: '', ativo: true, destaque: false },
    { id: 'notas', nome: 'Ganhe Acessos com suas notas fiscais', icone: 'scan', link: '', ativo: true, destaque: true }
  ];
  const ICONES = ['store', 'wa', 'scan', 'share', 'users', 'gift', 'tag', 'star', 'heart', 'cart', 'percent', 'megaphone', 'bell', 'wallet', 'home', 'phone', 'pin', 'link', 'mail', 'camera', 'smile', 'help', 'info', 'book', 'shield', 'play', 'download', 'send'];

  const cfgAtalhos = () => (AL.cfg().atalhos || []);
  /* lista completa: itens salvos (na ordem) + atalhos padrão que ainda não aparecem */
  function lista() {
    const salvos = cfgAtalhos(), vistos = new Set(), out = [];
    salvos.forEach(x => {
      const base = PADRAO.find(p => p.id === x.id);
      out.push(Object.assign({}, base || { icone: 'link', link: '', ativo: true, destaque: false }, x, { padrao: !!base })); vistos.add(x.id);
    });
    PADRAO.forEach(p => { if (!vistos.has(p.id)) out.push(Object.assign({}, p, { padrao: true })); });
    return out;
  }
  function linkPadrao(id) {
    const c = AL.cfg();
    if (id === 'loja') return '../loja/';
    if (id === 'notas') return '#/notas';
    if (id === 'indicar') return '#/indicar';
    if (id === 'contato') return AL.waLink(c.whatsapp, c.mensagemPadrao) || '#/mais';
    return '';
  }
  const externo = h => /^(https?:|tel:|mailto:|sms:)/i.test(h);
  function destino(a) { const h = String(a.link || '').trim() || linkPadrao(a.id); return h; }

  function html() {
    const fid = AL.modoFid();
    const it = lista().filter(a => a.ativo !== false && !(fid && a.id === 'loja') && !(a.id === 'notas' && !(AL.notas && AL.notas.cfg().ativa)) && !(a.id === 'indicar' && AL.cfg().convite.ativo === false) && destino(a));
    if (!it.length) return '';
    return `<section class="atalhos" aria-label="Atalhos">${it.map(a => {
      const h = destino(a), ex = externo(h), nome = fid && a.id === 'notas' && a.nome === PADRAO[3].nome ? 'Junte notas e ganhe prêmios' : a.nome;
      return `<a class="atl ${a.destaque ? 'destaque' : ''}" href="${E(h)}"${ex && /^https?:/i.test(h) ? ' target="_blank" rel="noopener noreferrer"' : ''}${a.id === 'notas' ? ' id="atl-notas"' : ''} data-atl="${E(a.id)}"><span class="atl-ic">${AL.ico(a.icone || 'link')}</span><span class="atl-t">${E(nome)}</span></a>`;
    }).join('')}</section>`;
  }

  /* ---------- link do convite ---------- */
  function linkApp() {
    const c = AL.cfg().convite || {}; let base = String(c.link || '').trim();
    if (!base) { const u = new URL('../acessos/', location.href); base = u.origin + u.pathname; if (/\/admin\/?$/.test(location.pathname)) base = u.origin + u.pathname; }
    try { const u = new URL(base, location.href); u.searchParams.set('conv', '1'); return u.href; } catch (e) { return base; }
  }
  const msgCompartilhar = () => AL.tpl(AL.cfg().convite.mensagem || '', { nome: AL.cfg().nomePlataforma || 'Acessos', link: linkApp() });

  let qrP = null;
  const carregarQR = () => window.qrcode ? Promise.resolve() : (qrP = qrP || new Promise((res, rej) => {
    const sc = document.createElement('script'); sc.src = new URL('../shared/js/qrcode.js?v=1', location.href).href; sc.onload = res; sc.onerror = () => { qrP = null; rej(new Error('qr')); }; document.head.appendChild(sc);
  }));
  function qrSvg(texto) {
    const q = window.qrcode(0, 'M'); q.addData(texto); q.make();
    return q.createSvgTag({ cellSize: 6, margin: 0, scalable: true });
  }

  function compartilharSheet() {
    const link = linkApp(), msg = msgCompartilhar(), t = encodeURIComponent(msg), l = encodeURIComponent(link);
    const op = (href, ic, tx, extra) => `<a class="menu-item" href="${E(href)}" target="_blank" rel="noopener noreferrer">${extra || AL.ico(ic)}<span>${tx}</span>${AL.ico('ext')}</a>`;
    AL.sheet({ titulo: 'Compartilhar convite', semFoco: true,
      html: `<div class="menu-list">${op('https://wa.me/?text=' + t, 'wa', 'WhatsApp')}${op('https://t.me/share/url?url=' + l + '&text=' + encodeURIComponent(AL.tpl(AL.cfg().convite.mensagem || '', { nome: AL.cfg().nomePlataforma || 'Acessos', link: '' }).trim()), 'send', 'Telegram')}${op('https://www.facebook.com/sharer/sharer.php?u=' + l, 'users', 'Facebook')}${op('https://twitter.com/intent/tweet?text=' + t, 'share', 'X (Twitter)')}${op('sms:?&body=' + t, 'phone', 'Mensagem de texto (SMS)')}${op('mailto:?subject=' + encodeURIComponent('Convite: ' + (AL.cfg().nomePlataforma || 'Acessos')) + '&body=' + t, 'mail', 'E-mail')}</div><div class="acts"><button class="btn ghost" id="cv-x">Fechar</button></div>`,
      onMount(el, close) { el.querySelector('#cv-x').onclick = () => close(null); } });
  }
  async function copiar() {
    const link = linkApp();
    try { await navigator.clipboard.writeText(link); AL.toast('Link copiado', 'ok'); } catch (e) {
      const i = document.createElement('input'); i.value = link; document.body.appendChild(i); i.select(); try { document.execCommand('copy'); AL.toast('Link copiado', 'ok'); } catch (er) { AL.toast('Não foi possível copiar. Selecione o link e copie.', 'err'); } i.remove();
    }
  }
  async function compartilhar() {
    const dados = { title: AL.cfg().nomePlataforma || 'Acessos', text: msgCompartilhar().replace(linkApp(), '').trim(), url: linkApp() };
    if (navigator.share) { try { await navigator.share(dados); return; } catch (e) { if (e && e.name === 'AbortError') return; } }
    compartilharSheet();
  }

  /* ---------- tela "Indicar um amigo" ---------- */
  function view() {
    const c = AL.cfg().convite, link = linkApp();
    if (c.ativo === false) return { nav: 'inicio', html: `${AL.topbarHtml({ titulo: 'Indicar um amigo', voltar: '#/', semSaldo: true })}<div class="empty"><p>Esta função está desativada no momento.</p></div>` };
    const html = `${AL.topbarHtml({ titulo: c.titulo || 'Indicar um amigo', voltar: '#/', semSaldo: true })}
      <div class="page-title"><h1>${E(c.titulo || 'Indicar um amigo')}</h1></div>
      <section class="card ind-card"><div class="ind-qr" id="ind-qr" role="img" aria-label="QR code do convite"><span class="small muted">Gerando QR code…</span></div>
        <p class="ind-tx">${E(c.texto || '')}</p>
        <div class="ind-link small"><span id="ind-link">${E(link)}</span></div>
        <button class="btn block lg" id="ind-share">${AL.ico('share')} Compartilhar com amigos</button>
        <div class="ind-redes" id="ind-redes">
          <a class="ind-r" href="https://wa.me/?text=${encodeURIComponent(msgCompartilhar())}" target="_blank" rel="noopener noreferrer"><i>${AL.ico('wa')}</i><span>WhatsApp</span></a>
          <a class="ind-r" href="https://t.me/share/url?url=${encodeURIComponent(link)}" target="_blank" rel="noopener noreferrer"><i>${AL.ico('send')}</i><span>Telegram</span></a>
          <a class="ind-r" href="https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(link)}" target="_blank" rel="noopener noreferrer"><i>${AL.ico('users')}</i><span>Facebook</span></a>
          <button class="ind-r" id="ind-mais" type="button"><i>${AL.ico('dots')}</i><span>Mais</span></button>
          <button class="ind-r" id="ind-copy" type="button"><i>${AL.ico('copy')}</i><span>Copiar link</span></button>
        </div></section>`;
    return { nav: 'inicio', html, after(root) {
      const r = root || document;
      carregarQR().then(() => { const b = r.querySelector('#ind-qr'); if (b) b.innerHTML = qrSvg(link); }).catch(() => { const b = r.querySelector('#ind-qr'); if (b) b.innerHTML = '<span class="small err">Não foi possível gerar o QR code. Use o link abaixo.</span>'; });
      const g = id => r.querySelector(id);
      if (g('#ind-share')) g('#ind-share').onclick = compartilhar;
      if (g('#ind-mais')) g('#ind-mais').onclick = compartilharSheet;
      if (g('#ind-copy')) g('#ind-copy').onclick = copiar;
    } };
  }

  /* ---------- boas-vindas de quem abriu o convite ---------- */
  const CH = 'acessos.convite.v1';
  function bemVindo(forcar) {
    if (document.getElementById('conv-ov')) return;
    const q = new URLSearchParams(location.search);
    if (!forcar) {
      if (!q.has('conv')) return;
      try { const u = new URL(location.href); u.searchParams.delete('conv'); history.replaceState(history.state, '', u.pathname + (u.search || '') + u.hash); } catch (e) { /* ignore */ }
      if (AL.pwa && AL.pwa.estado().standalone) return;
      if (!AL.pwa) return;
      if (AL.cfg().convite.ativo === false || (AL.cfg().pwa || {}).ativo === false) return;
      if (AL.store.get(CH, null)) return;
    }
    const c = AL.cfg().convite, logo = AL.cfg().logo;
    const d = document.createElement('div'); d.id = 'conv-ov'; d.className = 'conv-ov'; d.setAttribute('role', 'dialog'); d.setAttribute('aria-modal', 'true'); d.setAttribute('aria-label', c.boasTitulo || 'Convite');
    d.innerHTML = `<div class="conv-in"><div class="conv-logo">${logo ? `<img src="${E(AL.mediaUrl(logo))}" alt="">` : AL.ico('gift')}</div>
      <h1>${E(c.boasTitulo || '')}</h1><p>${E(AL.modoFid() && c.boasTexto === 'Instale o app para acompanhar ofertas, ganhar Acessos e resgatar produtos.' ? 'Instale o app para ler notas fiscais, juntar notas nos comércios parceiros e trocar por prêmios.' : (c.boasTexto || ''))}</p><div id="conv-passos" class="conv-passos" hidden></div>
      <button class="btn lg block conv-go" id="conv-go">${AL.ico('download')} ${E(c.boasBotao || 'Instalar app')}</button>
      <button class="conv-skip" id="conv-skip" type="button">${E(c.boasContinuar || 'Continuar no navegador')}</button></div>`;
    document.body.appendChild(d); document.body.style.overflow = 'hidden';
    const fim = () => { if (!forcar) AL.store.set(CH, { visto: new Date().toISOString() }); d.remove(); document.body.style.overflow = ''; };
    d.querySelector('#conv-skip').onclick = fim;
    d.querySelector('#conv-go').onclick = async () => {
      if (!AL.pwa) return fim();
      const r = await AL.pwa.instalar({ inline: d.querySelector('#conv-passos') });
      if (r === 'ok') fim();
    };
    d.addEventListener('keydown', e => { if (e.key === 'Escape') fim(); });
    setTimeout(() => { const b = d.querySelector('#conv-go'); if (b) b.focus(); }, 50);
  }

  AL.atalhos = { PADRAO, ICONES, lista, html, linkPadrao, destino };
  AL.convite = { linkApp, view, bemVindo, compartilhar, copiar, mensagem: msgCompartilhar };
  if (AL.pub) AL.pub.atalhosHome = html;
})();
