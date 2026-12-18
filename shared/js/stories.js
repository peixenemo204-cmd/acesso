/* stories.js — "Em alta": stories em tela flutuante (toque para avançar/voltar, pausa ao segurar). Controlado em Admin → Stories. */
(function () {
  'use strict';
  const AL = window.AL, E = AL.esc;
  const SK = 'acessos.stories.v1';
  const FUNDOS = { laranja: ['#ff8a2a', '#e85d00'], ambar: ['#ffc446', '#e08a00'], azul: ['#3b82f6', '#1e3a8a'], verde: ['#22c3a0', '#0b6b52'], rosa: ['#f472b6', '#9d174d'], grafite: ['#4b5563', '#111827'] };
  AL.STORY_FUNDOS = { laranja: 'Laranja', ambar: 'Âmbar', azul: 'Azul', verde: 'Verde', rosa: 'Rosa', grafite: 'Grafite' };
  const vistos = () => (AL.store.get(SK, {}) || {}).v || [];
  const marcar = id => { const v = vistos(); if (v.indexOf(id) < 0) { v.push(id); AL.store.set(SK, { v: v.slice(-200) }); } };

  AL.stories = {
    cfg() { return Object.assign({ ativo: true, nome: 'Em alta', imagem: '', duracaoPadrao: 5 }, AL.cfg().stories || {}); },
    lista() {
      const h = AL.hoje();
      return (AL.cat.stories || []).filter(s => s && s.status !== 'pausado' && (s.titulo || s.imagem || s.texto) && (!s.inicio || h >= s.inicio) && (!s.fim || h <= s.fim));
    },
    novos() { const v = vistos(); return this.lista().some(s => v.indexOf(s.id) < 0); },
    dur(s) { const d = Number(s.duracao) > 0 ? Number(s.duracao) : Number(this.cfg().duracaoPadrao) || 5; return Math.max(1, Math.min(60, d)) * 1000; },
    bar() {
      const c = this.cfg(); if (!c.ativo || !this.lista().length) return '';
      const img = c.imagem ? `<img src="${E(AL.mediaUrl(c.imagem))}" alt="" loading="eager">` : AL.ico('megaphone');
      return `<section class="stories-bar" aria-label="Stories"><button class="st-bub" id="st-open" type="button" aria-label="Abrir stories: ${E(c.nome)}"><span class="st-ring ${this.novos() ? 'new' : 'seen'}"><span class="st-img">${img}</span></span><span class="st-nome">${E(c.nome)}</span></button></section>`;
    },

    /* ---------- carrossel da Home (loop infinito, barras de progresso como nos stories) ---------- */
    slideHtml(s) {
      let st;
      if (s.imagem) st = `background:#111 center/cover no-repeat url("${AL.mediaUrl(s.imagem)}")`;
      else { const f = FUNDOS[s.fundo] || FUNDOS.laranja; st = `background:linear-gradient(160deg,${f[0]},${f[1]})`; }
      return `<div class="hc-s" style="${E(st)}"><div class="hc-shade"></div><div class="hc-t">${s.titulo ? `<h3>${E(s.titulo)}</h3>` : ''}${s.texto ? `<p>${E(s.texto)}</p>` : ''}</div></div>`;
    },
    carrossel() {
      const c = this.cfg(), L = this.lista(); if (!c.ativo || !L.length) return '';
      return `<section class="blk hc-wrap" aria-roledescription="carrossel" aria-label="${E(c.nome)}"><div class="blk-h"><h2>${E(c.nome)}</h2></div>
        <div class="hc${(() => { try { return localStorage.getItem('acessos.stories.dica') ? ' visto' : ''; } catch (e) { return ''; } })()}" id="hc" tabindex="0" aria-live="off"><div class="hc-bars">${L.map(() => '<span><i></i></span>').join('')}</div>
        <div class="hc-track" id="hc-track">${L.map(s => this.slideHtml(s)).join('')}${L.length > 1 ? this.slideHtml(L[0]) : ''}</div>
        <span class="hc-dica" aria-hidden="true"><i class="hc-dedo">${AL.ico('play')}</i><span>Toque para abrir</span></span>
        ${L.length > 1 ? `<button class="hc-nav prev" id="hc-prev" type="button" aria-label="Slide anterior">‹</button><button class="hc-nav next" id="hc-next" type="button" aria-label="Próximo slide">›</button>` : ''}</div></section>`;
    },
    ligarCarrossel(root) {
      const hc = (root || document).querySelector('#hc'); if (!hc) return;
      const L = this.lista(), N = L.length; if (!N) return;
      const track = hc.querySelector('#hc-track'), bars = [...hc.querySelectorAll('.hc-bars i')];
      let i = 0, dec = 0, ult = 0, seguro = false, hover = false, visivel = true, x0 = 0, t0 = 0, mov = false, hold = 0;
      const cur = () => i % N, dur = () => this.dur(L[cur()]);
      const ir = (n, anim) => { track.style.transition = anim ? 'transform .45s ease' : 'none'; track.style.transform = `translateX(-${n * 100}%)`; };
      const pinta = () => bars.forEach((b, k) => { b.style.width = k < cur() ? '100%' : k > cur() ? '0%' : Math.min(100, dec / dur() * 100) + '%'; });
      const prox = () => { dec = 0; if (N < 2) return pinta(); i++; ir(i, true); if (i === N) setTimeout(() => { if (i === N) { i = 0; ir(0, false); pinta(); } }, 480); pinta(); };
      const ant = () => { dec = 0; if (N < 2) return pinta(); if (i === 0) { i = N; ir(N, false); void track.offsetWidth; } i--; ir(i, true); pinta(); };
      if ('IntersectionObserver' in window) new IntersectionObserver(es => { visivel = es[0].isIntersecting; }, { threshold: 0.25 }).observe(hc);
      const volta = t => {
        if (!hc.isConnected) return;
        const dt = Math.min(120, t - (ult || t)); ult = t;
        if (!seguro && !hover && visivel && !document.hidden && !document.getElementById('st-ov') && !document.getElementById('pop-ov')) { dec += dt; if (dec >= dur()) prox(); else pinta(); }
        requestAnimationFrame(volta);
      };
      const bt = (id, f) => { const b = hc.querySelector(id); if (!b) return; ['pointerdown', 'pointerup', 'pointercancel'].forEach(t => b.addEventListener(t, e => e.stopPropagation())); b.addEventListener('click', e => { e.stopPropagation(); f(); }); };
      bt('#hc-prev', ant); bt('#hc-next', prox);
      hc.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') hover = true; }); hc.addEventListener('pointerleave', () => { hover = false; });
      hc.addEventListener('pointerdown', e => { x0 = e.clientX; t0 = Date.now(); mov = false; clearTimeout(hold); hold = setTimeout(() => { seguro = true; }, 250); });
      hc.addEventListener('pointermove', e => { if (Math.abs(e.clientX - x0) > 10) mov = true; });
      const fim = (e, cancel) => {
        clearTimeout(hold); const dx = e.clientX - x0, estava = seguro; seguro = false; if (cancel) return;
        if (Math.abs(dx) > 40) return dx < 0 ? prox() : ant();
        if (!mov && !estava) AL.stories.abrir(cur());
      };
      hc.addEventListener('pointerup', e => fim(e, false)); hc.addEventListener('pointercancel', e => fim(e, true));
      hc.addEventListener('keydown', e => { if (e.key === 'ArrowRight') prox(); else if (e.key === 'ArrowLeft') ant(); else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); AL.stories.abrir(cur()); } });
      pinta(); requestAnimationFrame(volta);
    },
    /* opts: {lista, previa} */
    abrir(inicio, opts) {
      opts = opts || {};
      if (document.getElementById('st-ov')) return;
      const L = opts.lista || this.lista(); if (!L.length) return;
      if (!opts.previa) { try { localStorage.setItem('acessos.stories.dica', '1'); } catch (e) { /* ignore */ } const h = document.getElementById('hc'); if (h) h.classList.add('visto'); }
      const v = vistos(); let i = typeof inicio === 'number' ? inicio : (() => { const k = L.findIndex(s => v.indexOf(s.id) < 0); return k < 0 ? 0 : k; })();
      const c = this.cfg(), ant = document.activeElement;
      const ov = document.createElement('div'); ov.id = 'st-ov'; ov.className = 'st-ov'; ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true'); ov.setAttribute('aria-label', 'Stories: ' + c.nome);
      ov.innerHTML = `<div class="st"><div class="st-bars">${L.map(() => '<span><i></i></span>').join('')}</div>
        <div class="st-top"><span class="st-av">${c.imagem ? `<img src="${E(AL.mediaUrl(c.imagem))}" alt="">` : AL.ico('megaphone')}</span><b>${E(c.nome)}</b><span class="grow"></span><button class="st-x" id="st-x" type="button" aria-label="Fechar stories">×</button></div>
        <div class="st-bg" id="st-bg"></div><div class="st-shade"></div>
        <div class="st-zone st-prev" id="st-prev" aria-hidden="true"></div><div class="st-zone st-next" id="st-next" aria-hidden="true"></div>
        <div class="st-body" id="st-body" aria-live="polite"></div></div>`;
      document.body.appendChild(ov); document.body.classList.add('pop-lock'); requestAnimationFrame(() => ov.classList.add('on'));
      const bars = [...ov.querySelectorAll('.st-bars i')], bg = ov.querySelector('#st-bg'), body = ov.querySelector('#st-body');
      let dur = 5000, dec = 0, pausado = false, ult = 0, raf = 0, fechado = false;
      const pinta = () => bars.forEach((b, k) => { b.style.width = k < i ? '100%' : k > i ? '0%' : Math.min(100, dec / dur * 100) + '%'; });
      const mostrar = () => {
        const s = L[i]; dur = this.dur(s); dec = 0; pausado = false;
        if (s.imagem) { bg.style.background = `#111 center/cover no-repeat url("${AL.mediaUrl(s.imagem)}")`; bg.className = 'st-bg'; }
        else { const f = FUNDOS[s.fundo] || FUNDOS.laranja; bg.style.background = `linear-gradient(160deg,${f[0]},${f[1]})`; bg.className = 'st-bg plain'; }
        const dest = AL.dest.resolve(s.destino);
        body.innerHTML = `${s.titulo ? `<h2>${E(s.titulo)}</h2>` : ''}${s.texto ? `<p>${E(s.texto)}</p>` : ''}${dest ? `<a class="btn st-cta" id="st-cta"${AL.dest.attrs(dest)}>${E((s.destino && s.destino.texto) || 'Saiba mais')}</a>` : ''}`;
        const cta = body.querySelector('#st-cta'); if (cta) { cta.addEventListener('pointerdown', e => e.stopPropagation()); cta.addEventListener('click', () => fechar()); }
        if (!opts.previa) marcar(s.id);
        const nx = L[i + 1]; if (nx && nx.imagem) { const im = new Image(); im.src = AL.mediaUrl(nx.imagem); }
        pinta();
      };
      const proximo = () => { if (i >= L.length - 1) return fechar(); i++; mostrar(); };
      const anterior = () => { if (i > 0) i--; mostrar(); };
      const volta = t => { if (fechado) return; const dt = Math.min(120, t - (ult || t)); ult = t; if (!pausado && !document.hidden) { dec += dt; if (dec >= dur) { proximo(); } else pinta(); } raf = requestAnimationFrame(volta); };
      let empilhado = false;
      const aoVoltar = () => { if (empilhado) { empilhado = false; fechar(); } };
      function fechar() { if (fechado) return; fechado = true; window.removeEventListener('popstate', aoVoltar); if (empilhado) { empilhado = false; try { history.back(); } catch (e) { /* ignore */ } } cancelAnimationFrame(raf); document.removeEventListener('keydown', tecla); ov.classList.remove('on'); document.body.classList.remove('pop-lock'); setTimeout(() => ov.remove(), 200); const rg = document.querySelector('#st-open .st-ring'); if (rg && !opts.previa) rg.className = 'st-ring ' + (AL.stories.novos() ? 'new' : 'seen'); try { if (ant && ant.focus) ant.focus(); } catch (e) { /* ignore */ } }
      const tecla = e => { if (e.key === 'Escape') fechar(); else if (e.key === 'ArrowRight') proximo(); else if (e.key === 'ArrowLeft') anterior(); else if (e.key === 'Tab') { const f = ov.querySelectorAll('a[href],button'); if (!f.length) return; const a = f[0], z = f[f.length - 1]; if (e.shiftKey && document.activeElement === a) { e.preventDefault(); z.focus(); } else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus(); } } };
      document.addEventListener('keydown', tecla);
      ov.querySelector('#st-x').onclick = fechar;
      /* toque: esquerda volta, direita avança; segurar pausa; arrastar para baixo fecha */
      let tDown = 0, y0 = 0, seguro = false, hold = 0;
      ov.querySelectorAll('.st-zone').forEach(z => {
        z.addEventListener('pointerdown', e => { tDown = Date.now(); y0 = e.clientY; seguro = false; hold = setTimeout(() => { seguro = true; pausado = true; ov.classList.add('hold'); }, 220); try { z.setPointerCapture(e.pointerId); } catch (er) { /* ignore */ } });
        const fim = (e, cancel) => { clearTimeout(hold); ov.classList.remove('hold'); const dy = e.clientY - y0; if (seguro) { pausado = false; if (dy > 110) fechar(); return; } if (cancel) return; if (dy > 110) return fechar(); if (z.id === 'st-prev') anterior(); else proximo(); };
        z.addEventListener('pointerup', e => fim(e, false)); z.addEventListener('pointercancel', e => fim(e, true));
      });
      ov.addEventListener('click', e => { if (e.target === ov) fechar(); });
      try { history.pushState({ st: 1 }, '', location.href); empilhado = true; window.addEventListener('popstate', aoVoltar); } catch (e) { empilhado = false; }
      mostrar(); raf = requestAnimationFrame(volta); ov.querySelector('#st-x').focus();
      return { fechar };
    }
  };
  document.addEventListener('click', e => { const b = e.target.closest('#st-open'); if (b) AL.stories.abrir(); });
})();
