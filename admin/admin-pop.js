/* admin-pop.js — avisos em tela (pop-up) e ícones do app instalável */
(function () {
  'use strict';
  const AL = window.AL, ADM = window.ADM, E = AL.esc;
  const FREQ = { sempre: 'A cada visita ao app', dia: '1 vez por dia', unico: '1 vez só (por aparelho)' };
  const APPS = [['acessos', 'App Acessos'], ['loja', 'App Loja']];

  function periodo(p) {
    const h = AL.hoje();
    if (p.status === 'pausado') return '<span class="badge warn">Pausado</span>';
    if (p.fim && h > p.fim) return '<span class="badge err">Encerrado</span>';
    if (p.inicio && h < p.inicio) return `<span class="badge info">Agendado para ${E(AL.fmtData(p.inicio))}</span>`;
    return '<span class="badge ok">No ar</span>';
  }

  ADM.V.avisos = function () {
    const S = ADM.S, c = S.config.popups, l = S.popups;
    const html = `${ADM.pageHead('Avisos em tela', `<button class="btn" id="pp-novo">${AL.ico('plus')} Novo aviso</button>`)}
      <div class="notice">${AL.ico('info')}<span>Janela que aparece no meio da tela ao abrir o app, com botão de fechar. Aparece <b>1 aviso por visita</b>, depois de ${AL.int(c.atrasoSeg)} s. ${c.ativo ? '' : '<b>Está desativada</b> em Configurações. '}Ajuste em <a href="#/config">Configurações</a>.</span></div>
      <div class="col mt" id="pp-list">${l.length ? l.map(p => `<div class="arow"><div class="thumb sm">${p.imagem ? `<img src="${E(AL.mediaUrl(p.imagem))}" alt="">` : AL.ico('bell')}</div>
        <div class="grow"><b>${E(p.titulo || '(sem título)')}</b> ${periodo(p)} ${p.selo === 'publicidade' ? '<span class="badge gold">Publicidade</span>' : '<span class="badge">Aviso</span>'}
        <div class="small muted">${E(FREQ[p.freq] || FREQ.dia)} · ${(p.apps && p.apps.length ? p.apps : ['acessos', 'loja']).map(a => a === 'loja' ? 'Loja' : 'Acessos').join(' e ')}${p.inicio || p.fim ? ' · ' + E(p.inicio ? AL.fmtData(p.inicio) : '…') + ' a ' + E(p.fim ? AL.fmtData(p.fim) : '…') : ''} · prioridade ${AL.int(p.prioridade || 0)}</div></div>
        <div class="acts-r"><button class="btn sm soft" data-a="pv" data-id="${E(p.id)}">${AL.ico('eye')} Ver</button><button class="btn sm soft" data-a="ed" data-id="${E(p.id)}">${AL.ico('edit')} Editar</button><button class="btn sm ghost" data-a="rm" data-id="${E(p.id)}">${AL.ico('trash')} Excluir</button></div></div>`).join('') : `<div class="notice warn">${AL.ico('alert')}<span>Nenhum aviso cadastrado.</span></div>`}</div>
      <div class="notice mt2">${AL.ico('alert')}<span>A frequência (“1 vez por dia”, “1 vez só”) é controlada em cada aparelho: quem limpar os dados do navegador volta a ver o aviso. Não há contagem global de exibições.</span></div>`;
    return {
      html,
      after(b) {
        b.querySelector('#pp-novo').onclick = () => ADM.formAviso();
        b.querySelector('#pp-list').addEventListener('click', async e => {
          const t = e.target.closest('[data-a]'); if (!t) return; const p = l.find(x => x.id === t.dataset.id); if (!p) return;
          if (t.dataset.a === 'ed') return ADM.formAviso(p.id);
          if (t.dataset.a === 'pv') return AL.popups.mostrar(p, { previa: true });
          if (!(await AL.confirm({ titulo: 'Excluir aviso?', perigo: true, ok: 'Excluir', corpo: `<p>Excluir o aviso <b>${E(p.titulo || '')}</b>?</p>` }))) return;
          l.splice(l.indexOf(p), 1); ADM.salvar(); AL.toast('Excluído', 'ok'); ADM.render();
        });
      }
    };
  };

  ADM.formAviso = function (id) {
    const S = ADM.S, p = id ? S.popups.find(x => x.id === id) : null;
    AL.sheet({
      titulo: p ? 'Editar aviso' : 'Novo aviso', largo: true, fixo: true, semFoco: true,
      html: `<div>${ADM.campo('p-tit', 'Título', p && p.titulo, { req: 1 })}${ADM.campo('p-txt', 'Texto (opcional)', p && p.texto, { area: 1 })}
        <label class="f">Imagem (opcional)</label>${ADM.campoImagem('p-img', p && p.imagem, { max: 1000, prefixo: 'pop', dica: 'Ideal: vertical ou quadrada, boa legibilidade no celular.' })}
        <label class="f" for="p-selo">Tipo</label><select class="inp" id="p-selo">${ADM.opts([['aviso', 'Aviso da plataforma'], ['publicidade', 'Publicidade (mostra o selo “Publicidade”)']], p ? p.selo : 'aviso')}</select>
        ${ADM.destinoCampos('p-d', p && p.destino)}
        <label class="f">Aparece em <span class="req">*</span></label><div>${ADM.checks('p-apps', APPS, p && p.apps && p.apps.length ? p.apps : ['acessos', 'loja'])}</div><div class="hint err hidden" id="p-apps-e"></div>
        <label class="f" for="p-freq">Frequência</label><select class="inp" id="p-freq">${ADM.opts(Object.entries(FREQ), p ? p.freq : 'dia')}</select>
        <div class="row" style="gap:12px"><div class="grow">${ADM.campo('p-ini', 'Início (opcional)', p && p.inicio, { tipo: 'date' })}</div><div class="grow">${ADM.campo('p-fim', 'Fim (opcional)', p && p.fim, { tipo: 'date' })}</div></div>
        ${ADM.campo('p-pri', 'Prioridade', p ? p.prioridade : 1, { tipo: 'number', min: 0, step: 1, dica: 'Quando há mais de um aviso elegível, aparece o de maior prioridade.' })}
        <label class="f" for="p-st">Status</label><select class="inp" id="p-st">${ADM.opts([['ativo', 'Ativo'], ['pausado', 'Pausado']], p ? p.status : 'ativo')}</select>
        <div class="acts"><button class="btn ghost" id="p-cancel">Cancelar</button><button class="btn soft" id="p-prev">${AL.ico('eye')} Pré-visualizar</button><button class="btn" id="p-save">Salvar aviso</button></div></div>`,
      onMount(el, close) {
        ADM.ligarImagens(el); ADM.ligarDestino(el, 'p-d', p && p.destino);
        el.querySelector('#p-cancel').onclick = () => close(null);
        const ler = validar => {
          let ok = true; const tit = ADM.v(el, 'p-tit'), ini = ADM.v(el, 'p-ini'), fim = ADM.v(el, 'p-fim'), pri = ADM.num(ADM.v(el, 'p-pri'));
          const apps = ADM.marcados(el, 'p-apps');
          if (validar) {
            ok = ADM.erro(el, 'p-tit', tit ? '' : 'Informe o título.') && ok;
            ok = ADM.erro(el, 'p-fim', ini && fim && fim < ini ? 'O fim não pode ser antes do início.' : '') && ok;
            ok = ADM.erro(el, 'p-pri', Number.isInteger(pri) && pri >= 0 ? '' : 'Informe um número inteiro de 0 ou mais.') && ok;
            const ea = el.querySelector('#p-apps-e'); ea.textContent = apps.length ? '' : 'Marque pelo menos um app.'; ea.classList.toggle('hidden', !!apps.length); ok = !!apps.length && ok;
          }
          const dd = ADM.lerDestino(el, 'p-d'); if (validar) ok = dd.ok && ok;
          return { ok, dados: { titulo: tit, texto: ADM.v(el, 'p-txt'), imagem: ADM.valImagem(el, 'p-img'), selo: ADM.v(el, 'p-selo'), destino: dd.destino, apps, freq: ADM.v(el, 'p-freq'), inicio: ini, fim, prioridade: Number.isInteger(pri) ? pri : 1, status: ADM.v(el, 'p-st') } };
        };
        el.querySelector('#p-prev').onclick = () => { const r = ler(false); const d = Object.assign({ id: 'previa' }, r.dados); if (!(d.titulo || d.imagem)) return AL.toast('Informe título ou imagem para visualizar.', 'err'); AL.popups.mostrar(d, { previa: true }); };
        el.querySelector('#p-save').onclick = () => {
          const r = ler(true); if (!r.ok) return;
          const o = p || { id: AL.rid('pop') }; Object.assign(o, r.dados); if (!p) S.popups.push(o);
          ADM.salvar(); close(true); AL.toast('Aviso salvo', 'ok'); ADM.render();
        };
      }
    });
  };

  /* ---------- ícones do app instalável (gerados a partir da logo) ---------- */
  const canvasBlob = c => new Promise(ok => c.toBlob(ok, 'image/png'));
  async function desenhar(tam, pad, logoBmp, inicial) {
    const c = document.createElement('canvas'); c.width = c.height = tam; const g = c.getContext('2d');
    if (logoBmp) {
      g.fillStyle = '#ffffff'; g.fillRect(0, 0, tam, tam);
      const box = tam * (1 - 2 * pad), k = Math.min(box / logoBmp.width, box / logoBmp.height);
      const w = logoBmp.width * k, h = logoBmp.height * k; g.drawImage(logoBmp, (tam - w) / 2, (tam - h) / 2, w, h);
    } else {
      g.fillStyle = '#ff6b00'; g.fillRect(0, 0, tam, tam);
      g.fillStyle = '#fff'; g.font = `bold ${Math.round(tam * (pad > 0.1 ? 0.5 : 0.6))}px Arial, Helvetica, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(inicial, tam / 2, tam * 0.53);
      g.fillStyle = '#ffc446'; g.beginPath(); g.arc(tam * 0.76, tam * 0.24, tam * (pad > 0.1 ? 0.12 : 0.16), 0, Math.PI * 2); g.fill();
    }
    return canvasBlob(c);
  }
  /* retorna lista de arquivos {nome, dados} para o ZIP de atualização */
  ADM.arquivosApp = async function (blobMidia) {
    const cfg = ADM.S.config, nome = String(cfg.nomePlataforma || 'Acessos').trim() || 'Acessos';
    let bmp = null;
    if (cfg.logo) { try { const b = await blobMidia(cfg.logo); if (b) bmp = await createImageBitmap(b); } catch (e) { bmp = null; } }
    const ini = (nome[0] || 'A').toUpperCase();
    const man = (app, n) => JSON.stringify({ name: n, short_name: n.slice(0, 12), description: 'Plataforma ' + nome, start_url: '../' + app + '/', scope: '../' + app + '/', id: '../' + app + '/', display: 'standalone', orientation: 'portrait', background_color: '#ffffff', theme_color: '#ff6b00', lang: 'pt-BR',
      icons: [{ src: 'icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' }, { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' }, { src: 'icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' }] }, null, 1);
    return [
      { nome: 'data/manifest-acessos.webmanifest', dados: man('acessos', nome) },
      { nome: 'data/manifest-loja.webmanifest', dados: man('loja', nome + ' Loja') },
      { nome: 'data/icon-192.png', dados: await desenhar(192, 0.1, bmp, ini) },
      { nome: 'data/icon-512.png', dados: await desenhar(512, 0.1, bmp, ini) },
      { nome: 'data/icon-maskable-512.png', dados: await desenhar(512, 0.22, bmp, ini) }
    ];
  };
})();
