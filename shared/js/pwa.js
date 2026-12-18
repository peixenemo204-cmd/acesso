/* pwa.js — botão flutuante "Instalar app" + service worker. Controlado em Admin → Configurações → Aplicativo no celular. */
(function () {
  'use strict';
  const AL = window.AL, E = AL.esc;
  const ST = 'acessos.pwa.v1';
  let evt = null;
  window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); evt = e; window.dispatchEvent(new Event('al:pwa')); });

  const standalone = () => (window.matchMedia && matchMedia('(display-mode: standalone)').matches) || navigator.standalone === true;
  const ua = navigator.userAgent || '';
  const ios = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
  const safari = ios && /Safari/.test(ua) && !/CriOS|FxiOS|EdgiOS|OPiOS/.test(ua);

  function registrarSW() {
    if (!('serviceWorker' in navigator)) return;
    const local = /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname);
    let forca = false; try { forca = localStorage.getItem('acessos.sw') === '1'; } catch (e) { /* ignore */ }
    if (local && !forca) return;
    navigator.serviceWorker.register('sw.js').catch(() => { /* sem service worker o app continua normal */ });
  }

  /* quando o Admin exportou ícones/nome próprios, usa o manifesto da pasta data */
  function manifestoProprio(app) {
    const pw = AL.cfg().pwa || {}; if (!pw.arquivos) return;
    const m = document.getElementById('al-manifest'); if (m) m.href = '../data/manifest-' + app + '.webmanifest';
    const a = document.getElementById('al-apple'); if (a) a.href = '../data/icon-512.png';
    const t = document.querySelector('meta[name="apple-mobile-web-app-title"]'); if (t) t.content = (app === 'loja' ? AL.cfg().nomePlataforma + ' Loja' : AL.cfg().nomePlataforma).slice(0, 14);
  }

  const dias = (iso) => { const d = Date.parse(iso); return isNaN(d) ? 9999 : (Date.now() - d) / 86400000; };
  const lerSt = () => AL.store.get(ST, {}) || {};

  function passos() {
    const nome = E(AL.cfg().nomePlataforma || 'Acessos');
    if (ios && !safari) return `<p>Para instalar no iPhone, abra este site no <b>Safari</b> e siga os passos:</p><ol class="pwa-steps"><li>Toque em <b>Compartilhar</b> (quadrado com uma seta para cima).</li><li>Role e toque em <b>Adicionar à Tela de Início</b>.</li><li>Toque em <b>Adicionar</b>.</li></ol>`;
    if (ios) return `<p>Instale o ${nome} na tela inicial do iPhone:</p><ol class="pwa-steps"><li>Toque em <b>Compartilhar</b> (quadrado com uma seta para cima), na barra do Safari.</li><li>Role e toque em <b>Adicionar à Tela de Início</b>.</li><li>Toque em <b>Adicionar</b>. O ícone aparece na tela, como um aplicativo.</li></ol>`;
    return `<p>No menu do navegador (⋮), toque em <b>Instalar app</b> ou <b>Adicionar à tela inicial</b>.</p>`;
  }

  /* instala (ou ensina a instalar). opts.inline: elemento onde mostrar o passo a passo em vez de abrir uma janela */
  async function instalar(opts) {
    opts = opts || {};
    if (evt) {
      try { evt.prompt(); const r = await evt.userChoice; evt = null; if (r && r.outcome === 'accepted') { AL.store.set(ST, Object.assign(lerSt(), { instalou: true })); const f = document.getElementById('pwa-fab'); if (f) f.remove(); return 'ok'; } return 'recusou'; } catch (e) { evt = null; }
    }
    const h = `<div class="prose">${passos()}</div>`;
    if (opts.inline) { opts.inline.hidden = false; opts.inline.innerHTML = h; return 'passos'; }
    AL.sheet({ titulo: 'Instalar o app', html: `${h}<div class="acts"><button class="btn" id="pwa-ok">Entendi</button></div>`, onMount(el, close) { el.querySelector('#pwa-ok').onclick = () => close(null); } });
    return 'passos';
  }
  /* botão fixo da aba Mais (não some, serve também para reinstalar depois de desinstalar) */
  function maisHtml() {
    const pw = AL.cfg().pwa || {}; if (pw.ativo === false || pw.maisAtivo === false) return '';
    if (standalone()) return `<div class="mais-inst ok" role="status"><span class="mi-ic">${AL.ico('check')}</span><span class="mi-t"><b>App instalado neste aparelho</b><small>Você já está usando o app pela tela inicial.</small></span></div>`;
    return `<button class="mais-inst" id="mais-inst" type="button"><span class="mi-ic">${AL.ico('download')}</span><span class="mi-t"><b>${E(pw.maisTitulo || 'Instalar app')}</b><small>${E(pw.maisTexto || '')}</small></span>${AL.ico('next')}</button>`;
  }
  document.addEventListener('click', e => { if (e.target.closest && e.target.closest('#mais-inst')) instalar(); });

  AL.pwa = {
    instalar, maisHtml,
    estado() { return { evento: !!evt, standalone: standalone(), ios, safari }; },
    iniciar(app) {
      registrarSW(); manifestoProprio(app);
      const pw = AL.cfg().pwa || {}; if (pw.ativo === false || standalone()) return;
      const st = lerSt();
      if (st.fechouEm && dias(st.fechouEm) < Math.max(0, Number(pw.diasSemMostrar) || 0)) return;
      const montar = () => {
        if (document.getElementById('pwa-fab')) return;
        if (!evt && !ios) return;
        const d = document.createElement('div'); d.id = 'pwa-fab'; d.className = 'pwa-fab';
        d.innerHTML = `<button class="pwa-btn" id="pwa-go" type="button">${AL.ico('download')}<span>${E(pw.texto || 'Instalar app')}</span></button><button class="pwa-x" id="pwa-x" type="button" aria-label="Dispensar">×</button>`;
        document.body.appendChild(d);
        d.querySelector('#pwa-go').onclick = async () => {
          if (evt) { try { evt.prompt(); const r = await evt.userChoice; if (r && r.outcome === 'accepted') { AL.store.set(ST, Object.assign(lerSt(), { instalou: true })); d.remove(); } } catch (e) { /* ignore */ } evt = null; if (!standalone()) d.remove(); }
          else AL.sheet({ titulo: 'Instalar o app', html: `<div class="prose">${passos()}</div><div class="acts"><button class="btn" id="pwa-ok">Entendi</button></div>`, onMount(el, close) { el.querySelector('#pwa-ok').onclick = () => close(null); } });
        };
        d.querySelector('#pwa-x').onclick = () => { AL.store.set(ST, Object.assign(lerSt(), { fechouEm: new Date().toISOString() })); d.remove(); };
      };
      window.addEventListener('al:pwa', montar);
      window.addEventListener('appinstalled', () => { AL.store.set(ST, Object.assign(lerSt(), { instalou: true })); const f = document.getElementById('pwa-fab'); if (f) f.remove(); });
      setTimeout(montar, 1200);
    }
  };
})();
