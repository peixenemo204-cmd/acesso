/* admin-st.js — stories "Em alta" (slides, ordem, duração, ícone) */
(function () {
  'use strict';
  const AL = window.AL, ADM = window.ADM, E = AL.esc;

  function situacao(s) {
    const h = AL.hoje();
    if (s.status === 'pausado') return '<span class="badge warn">Pausado</span>';
    if (s.fim && h > s.fim) return '<span class="badge err">Encerrado</span>';
    if (s.inicio && h < s.inicio) return `<span class="badge info">Agendado para ${E(AL.fmtData(s.inicio))}</span>`;
    return '<span class="badge ok">No ar</span>';
  }

  ADM.V.stories = function () {
    const S = ADM.S, c = S.config.stories, l = S.stories;
    const html = `${ADM.pageHead('Stories (Em alta)', `<button class="btn" id="sl-novo">${AL.ico('plus')} Novo slide</button>`)}
      <section class="card blk" id="st-cfg"><h3>Carrossel “Em alta” na tela inicial</h3>
        <label class="switch mt"><input type="checkbox" id="sc-ativo" ${c.ativo ? 'checked' : ''}><span>Mostrar o carrossel na tela inicial do app Acessos</span></label>
        ${ADM.campo('sc-nome', 'Título do carrossel', c.nome, { req: 1, dica: 'Aparece acima do carrossel e nos stories. Ex.: Em alta, Novidades.' })}
        <label class="f">Imagem do ícone (opcional)</label>${ADM.campoImagem('sc-img', c.imagem, { max: 256, prefixo: 'stico', dica: 'Pequeno círculo no topo dos stories em tela cheia.' })}
        ${ADM.campo('sc-dur', 'Duração padrão de cada slide (segundos)', c.duracaoPadrao, { tipo: 'number', min: 1, step: 1, dica: 'De 1 a 60. Cada slide pode ter a sua própria duração.' })}
        <button class="btn mt" id="sc-save">Salvar carrossel e duração</button></section>
      <div class="notice mt">${AL.ico('info')}<span>Os slides passam sozinhos num carrossel abaixo do saldo, em loop, com barras de progresso. O cliente pode deslizar ou usar as setas; ao tocar no slide, abre em tela flutuante (toque na direita avança, na esquerda volta, segurar pausa, arrastar para baixo fecha). Só aparece se houver pelo menos um slide no ar.</span></div>
      <div class="col mt" id="sl-list">${l.length ? l.map((s, k) => `<div class="arow"><div class="thumb sm">${s.imagem ? `<img src="${E(AL.mediaUrl(s.imagem))}" alt="">` : `<span style="display:block;width:100%;height:100%;background:linear-gradient(160deg,${(AL.STORY_FUNDOS && ({ laranja: '#ff8a2a', ambar: '#ffc446', azul: '#3b82f6', verde: '#22c3a0', rosa: '#f472b6', grafite: '#4b5563' })[s.fundo]) || '#ff8a2a'},#e85d00)"></span>`}</div>
        <div class="grow"><b>${E(s.titulo || s.texto || '(sem título)')}</b> ${situacao(s)}<div class="small muted">Slide ${k + 1} · ${s.duracao > 0 ? AL.int(s.duracao) + ' s' : 'duração padrão (' + AL.int(c.duracaoPadrao) + ' s)'}${s.inicio || s.fim ? ' · ' + E(s.inicio ? AL.fmtData(s.inicio) : '…') + ' a ' + E(s.fim ? AL.fmtData(s.fim) : '…') : ''}</div></div>
        <div class="acts-r"><button class="btn sm ghost" data-a="up" data-id="${E(s.id)}" aria-label="Mover para cima" ${k === 0 ? 'disabled' : ''}>${AL.ico('up')}</button><button class="btn sm ghost" data-a="dn" data-id="${E(s.id)}" aria-label="Mover para baixo" ${k === l.length - 1 ? 'disabled' : ''}>${AL.ico('down')}</button><button class="btn sm soft" data-a="pv" data-id="${E(s.id)}">${AL.ico('eye')} Ver</button><button class="btn sm soft" data-a="ed" data-id="${E(s.id)}">${AL.ico('edit')} Editar</button><button class="btn sm ghost" data-a="rm" data-id="${E(s.id)}">${AL.ico('trash')} Excluir</button></div></div>`).join('') : `<div class="notice warn">${AL.ico('alert')}<span>Nenhum slide cadastrado. O carrossel só aparece quando houver slides no ar.</span></div>`}</div>`;
    return {
      html,
      after(b) {
        ADM.ligarImagens(b);
        b.querySelector('#sl-novo').onclick = () => ADM.formStory();
        b.querySelector('#sc-save').onclick = () => {
          const nome = ADM.v(b, 'sc-nome'), d = ADM.num(ADM.v(b, 'sc-dur')); let k = true;
          k = ADM.erro(b, 'sc-nome', nome ? '' : 'Informe o título do carrossel.') && k;
          k = ADM.erro(b, 'sc-dur', Number.isInteger(d) && d >= 1 && d <= 60 ? '' : 'Informe um número inteiro de 1 a 60.') && k;
          if (!k) return; c.ativo = ADM.v(b, 'sc-ativo'); c.nome = nome; c.imagem = ADM.valImagem(b, 'sc-img'); c.duracaoPadrao = d;
          ADM.salvar(); AL.toast('Stories salvos', 'ok'); ADM.render();
        };
        b.querySelector('#sl-list').addEventListener('click', async e => {
          const t = e.target.closest('[data-a]'); if (!t || t.disabled) return; const s = l.find(x => x.id === t.dataset.id); if (!s) return; const k = l.indexOf(s);
          if (t.dataset.a === 'ed') return ADM.formStory(s.id);
          if (t.dataset.a === 'pv') return AL.stories.abrir(0, { lista: [s], previa: true });
          if (t.dataset.a === 'up' || t.dataset.a === 'dn') { const n = k + (t.dataset.a === 'up' ? -1 : 1); if (n < 0 || n >= l.length) return; l.splice(k, 1); l.splice(n, 0, s); ADM.salvar(); return ADM.render(); }
          if (!(await AL.confirm({ titulo: 'Excluir slide?', perigo: true, ok: 'Excluir', corpo: `<p>Excluir o slide <b>${E(s.titulo || '')}</b>?</p>` }))) return;
          l.splice(k, 1); ADM.salvar(); AL.toast('Excluído', 'ok'); ADM.render();
        });
      }
    };
  };

  ADM.formStory = function (id) {
    const S = ADM.S, s = id ? S.stories.find(x => x.id === id) : null;
    AL.sheet({
      titulo: s ? 'Editar slide' : 'Novo slide', largo: true, fixo: true, semFoco: true,
      html: `<div>${ADM.campo('sl-tit', 'Título (opcional)', s && s.titulo, { dica: 'Informe título, texto ou imagem.' })}${ADM.campo('sl-txt', 'Texto (opcional)', s && s.texto, { area: 1 })}
        <label class="f">Imagem de fundo (opcional)</label>${ADM.campoImagem('sl-img', s && s.imagem, { max: 1080, prefixo: 'story', dica: 'Ideal: vertical (9:16). Sem imagem, usa a cor de fundo.' })}
        <label class="f" for="sl-fundo">Cor de fundo (quando não há imagem)</label><select class="inp" id="sl-fundo">${ADM.opts(Object.entries(AL.STORY_FUNDOS), s ? s.fundo : 'laranja')}</select>
        ${ADM.destinoCampos('sl-d', s && s.destino)}
        ${ADM.campo('sl-dur', 'Duração deste slide em segundos (opcional)', s && s.duracao ? s.duracao : '', { tipo: 'number', min: 1, step: 1, dica: `Vazio = usa a duração padrão (${AL.int(S.config.stories.duracaoPadrao)} s). De 1 a 60.` })}
        <div class="row" style="gap:12px"><div class="grow">${ADM.campo('sl-ini', 'Início (opcional)', s && s.inicio, { tipo: 'date' })}</div><div class="grow">${ADM.campo('sl-fim', 'Fim (opcional)', s && s.fim, { tipo: 'date' })}</div></div>
        <label class="f" for="sl-st">Status</label><select class="inp" id="sl-st">${ADM.opts([['ativo', 'Ativo'], ['pausado', 'Pausado']], s ? s.status : 'ativo')}</select>
        <div class="acts"><button class="btn ghost" id="sl-cancel">Cancelar</button><button class="btn soft" id="sl-prev">${AL.ico('eye')} Pré-visualizar</button><button class="btn" id="sl-save">Salvar slide</button></div></div>`,
      onMount(el, close) {
        ADM.ligarImagens(el); ADM.ligarDestino(el, 'sl-d', s && s.destino);
        el.querySelector('#sl-cancel').onclick = () => close(null);
        const ler = validar => {
          let ok = true; const tit = ADM.v(el, 'sl-tit'), txt = ADM.v(el, 'sl-txt'), img = ADM.valImagem(el, 'sl-img'), ini = ADM.v(el, 'sl-ini'), fim = ADM.v(el, 'sl-fim'), dRaw = ADM.v(el, 'sl-dur'); let dur = 0;
          if (validar) {
            ok = ADM.erro(el, 'sl-tit', tit || txt || img ? '' : 'Informe título, texto ou imagem.') && ok;
            if (dRaw !== '') { dur = ADM.num(dRaw); ok = ADM.erro(el, 'sl-dur', Number.isInteger(dur) && dur >= 1 && dur <= 60 ? '' : 'Informe um número inteiro de 1 a 60 (ou deixe vazio).') && ok; } else ADM.erro(el, 'sl-dur', '');
            ok = ADM.erro(el, 'sl-fim', ini && fim && fim < ini ? 'O fim não pode ser antes do início.' : '') && ok;
          } else dur = dRaw === '' ? 0 : ADM.num(dRaw, 0);
          const dd = ADM.lerDestino(el, 'sl-d'); if (validar) ok = dd.ok && ok;
          return { ok, dados: { titulo: tit, texto: txt, imagem: img, fundo: ADM.v(el, 'sl-fundo'), destino: dd.destino, duracao: dRaw === '' ? 0 : dur, inicio: ini, fim, status: ADM.v(el, 'sl-st') } };
        };
        el.querySelector('#sl-prev').onclick = () => { const r = ler(false); const d = Object.assign({ id: 'previa' }, r.dados); if (!(d.titulo || d.texto || d.imagem)) return AL.toast('Informe título, texto ou imagem.', 'err'); AL.stories.abrir(0, { lista: [d], previa: true }); };
        el.querySelector('#sl-save').onclick = () => {
          const r = ler(true); if (!r.ok) return;
          const o = s || { id: AL.rid('st') }; Object.assign(o, r.dados); if (!s) S.stories.push(o);
          ADM.salvar(); close(true); AL.toast('Slide salvo', 'ok'); ADM.render();
        };
      }
    });
  };
})();
