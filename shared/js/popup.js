/* popup.js — tela flutuante (aviso/publicidade) no meio da tela, com botão de fechar. Controlada em Admin → Avisos em tela. */
(function () {
  'use strict';
  const AL = window.AL, E = AL.esc;
  const SK = 'acessos.popups.v1', SESSAO = 'acessos.pop.sessao';

  const uso = () => AL.store.get(SK, {}) || {};
  const hojeOk = (p, h) => (!p.inicio || h >= p.inicio) && (!p.fim || h <= p.fim);

  AL.popups = {
    cfg() { return Object.assign({ ativo: true, atrasoSeg: 2 }, AL.cfg().popups || {}); },
    elegivel(p, app) {
      if (!p || p.status === 'pausado') return false;
      if (!(p.titulo || p.imagem)) return false;
      const apps = Array.isArray(p.apps) && p.apps.length ? p.apps : ['acessos', 'loja'];
      if (apps.indexOf(app) < 0) return false;
      const h = AL.hoje(); if (!hojeOk(p, h)) return false;
      const u = uso()[p.id] || { total: 0, dia: '' };
      if (p.freq === 'unico') return !u.total;
      if (p.freq === 'dia') return u.dia !== h;
      return true;
    },
    escolher(app) {
      const l = (AL.cat.popups || []).map((p, i) => ({ p, i })).filter(x => this.elegivel(x.p, app));
      l.sort((a, b) => (Number(b.p.prioridade) || 0) - (Number(a.p.prioridade) || 0) || a.i - b.i);
      return l.length ? l[0].p : null;
    },
    registrar(p) { const u = uso(), h = AL.hoje(), x = u[p.id] || { total: 0, dia: '' }; x.total++; x.dia = h; u[p.id] = x; AL.store.set(SK, u); },
    /* abre a janela; opts.previa = não registra uso */
    mostrar(p, opts) {
      opts = opts || {};
      if (document.getElementById('pop-ov')) return null;
      const dest = AL.dest.resolve(p.destino);
      const ant = document.activeElement;
      const ov = document.createElement('div'); ov.id = 'pop-ov'; ov.className = 'pop-ov';
      ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true'); ov.setAttribute('aria-labelledby', 'pop-t');
      const img = p.imagem ? `<img class="pop-img" src="${E(AL.mediaUrl(p.imagem))}" alt="" loading="eager">` : '';
      const selo = p.selo === 'publicidade' ? `<span class="pop-selo${p.imagem ? '' : ' in'}">Publicidade</span>` : '';
      const cta = dest ? `<a class="btn block pop-cta" id="pop-cta"${AL.dest.attrs(dest)}>${E((p.destino && p.destino.texto) || 'Saiba mais')}</a>` : '';
      ov.innerHTML = `<div class="pop"><button class="pop-x" id="pop-x" type="button" aria-label="Fechar">×</button>${p.imagem ? selo : ''}${img}<div class="pop-body">${p.imagem ? '' : selo}<h2 id="pop-t">${E(p.titulo || 'Aviso')}</h2>${p.texto ? `<p>${E(p.texto)}</p>` : ''}${cta}<button class="pop-fechar" id="pop-f" type="button">Fechar</button></div></div>`;
      document.body.appendChild(ov); document.body.classList.add('pop-lock');
      requestAnimationFrame(() => ov.classList.add('on'));
      if (!opts.previa) this.registrar(p);
      const fechar = () => { document.removeEventListener('keydown', tecla); ov.classList.remove('on'); document.body.classList.remove('pop-lock'); setTimeout(() => ov.remove(), 200); try { if (ant && ant.focus) ant.focus(); } catch (e) { /* ignore */ } };
      const tecla = e => { if (e.key === 'Escape') fechar(); else if (e.key === 'Tab') { const f = ov.querySelectorAll('a[href],button'); if (!f.length) return; const a = f[0], z = f[f.length - 1]; if (e.shiftKey && document.activeElement === a) { e.preventDefault(); z.focus(); } else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus(); } } };
      document.addEventListener('keydown', tecla);
      ov.querySelector('#pop-x').onclick = fechar; ov.querySelector('#pop-f').onclick = fechar;
      ov.addEventListener('click', e => { if (e.target === ov) fechar(); });
      const c = ov.querySelector('#pop-cta'); if (c) c.addEventListener('click', () => { if (dest && !dest.ext) setTimeout(fechar, 0); else fechar(); });
      ov.querySelector('#pop-x').focus();
      return { fechar };
    },
    iniciar(app) {
      const c = this.cfg(); if (!c.ativo) return;
      try { if (sessionStorage.getItem(SESSAO + '.' + app)) return; } catch (e) { /* ignore */ }
      let tent = 0;
      const tentar = () => {
        if (document.querySelector('.ov, .sheet, #pop-ov, #st-ov')) { if (++tent < 4) setTimeout(tentar, 1500); return; }
        const p = this.escolher(app); if (!p) return;
        try { sessionStorage.setItem(SESSAO + '.' + app, '1'); } catch (e) { /* ignore */ }
        this.mostrar(p);
      };
      setTimeout(tentar, Math.max(0, Math.min(30, Number(c.atrasoSeg) || 0)) * 1000);
    }
  };
})();
