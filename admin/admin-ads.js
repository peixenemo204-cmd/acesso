/* admin-ads.js — publicidade (anúncios e patrocinadores principais) e ofertas */
(function () {
  'use strict';
  const AL = window.AL, ADM = window.ADM, E = AL.esc;
  ADM.ui.pub = { aba: 'anuncios' }; ADM.ui.ofe = { f: 'todas' };
  const FORMATO = { banner: 'Banner', card: 'Card', video: 'Vídeo (link)' };
  const PRIO = { baixa: 'Baixa', normal: 'Normal', alta: 'Alta' };
  const STATUS_OPTS = [['rascunho', 'Rascunho'], ['ativa', 'Ativa'], ['pausada', 'Pausada'], ['encerrada', 'Encerrada']];
  const HOMES = [['acessos', 'Home do Acessos'], ['loja', 'Home da Loja']];
  const datas = x => (x.inicio || x.fim) ? `${x.inicio ? AL.fmtData(x.inicio) : '…'} → ${x.fim ? AL.fmtData(x.fim) : 'sem fim'}` : 'Sem datas (sempre)';
  const vencendo = x => AL.statusEfetivo(x) === 'ativa' && x.fim && AL.diasAte(x.fim) >= 0 && AL.diasAte(x.fim) <= 7;
  const sobrepoe = (a, b) => (a.inicio || '0000') <= (b.fim || '9999') && (b.inicio || '0000') <= (a.fim || '9999');
  const checarDatas = (el, i, f) => { const a = ADM.v(el, i), b = ADM.v(el, f); return ADM.erro(el, f, a && b && b < a ? 'A data final não pode ser anterior à inicial.' : ''); };

  /* ---------- listas: ações comuns ---------- */
  async function acaoComum(lista, it, acao, rotulo) {
    const S = ADM.S;
    if (acao === 'pa') { it.status = it.status === 'ativa' ? 'pausada' : 'ativa'; ADM.salvar(); AL.toast(it.status === 'ativa' ? 'Ativado' : 'Pausado', 'ok'); }
    else if (acao === 'en') { if (!(await AL.confirm({ titulo: 'Encerrar?', corpo: `<p>Encerrar <b>${E(rotulo)}</b>? Ele deixará de aparecer ao público depois da próxima publicação.</p>`, ok: 'Encerrar' }))) return; it.status = 'encerrada'; ADM.salvar(); AL.toast('Encerrado', 'ok'); }
    else if (acao === 'du') { const c = AL.clone(it); c.id = AL.rid(it.id.split('_')[0]); c.status = 'rascunho'; if (c.titulo) c.titulo += ' (cópia)'; else if (c.empresa) c.empresa += ' (cópia)'; lista.push(c); ADM.salvar(); AL.toast('Duplicado como rascunho', 'ok'); }
    else if (acao === 'rm') { if (!(await AL.confirm({ titulo: 'Excluir?', perigo: true, ok: 'Excluir', corpo: `<p>Excluir <b>${E(rotulo)}</b> definitivamente?</p>` }))) return; lista.splice(lista.indexOf(it), 1); ADM.salvar(); AL.toast('Excluído', 'ok'); }
    else return false;
    ADM.render(); return true;
  }
  const botoes = (id, it, prev) => `<div class="acts-r">${prev ? `<button class="btn sm ghost" data-a="pv" data-id="${id}">${AL.ico('eye')} Prévia</button>` : ''}<button class="btn sm soft" data-a="ed" data-id="${id}">${AL.ico('edit')} Editar</button><button class="btn sm ghost" data-a="du" data-id="${id}">Duplicar</button>${AL.statusEfetivo(it) === 'encerrada' && it.status === 'encerrada' ? '' : `<button class="btn sm ghost" data-a="pa" data-id="${id}">${it.status === 'ativa' ? 'Pausar' : 'Ativar'}</button><button class="btn sm ghost" data-a="en" data-id="${id}">Encerrar</button>`}<button class="btn sm ghost" data-a="rm" data-id="${id}" aria-label="Excluir">${AL.ico('trash')}</button></div>`;

  /* ---------- Publicidade ---------- */
  ADM.V.publicidade = function () {
    const S = ADM.S, u = ADM.ui.pub;
    const todos = S.anuncios.concat(S.patrocinadores);
    const ativas = todos.filter(x => AL.statusEfetivo(x) === 'ativa').length, venc = todos.filter(vencendo), agend = todos.filter(x => AL.statusEfetivo(x) === 'agendada').length;
    const html = `${ADM.pageHead('Publicidade', `<div class="row wrap"><button class="btn" id="n-anu">${AL.ico('plus')} Novo anúncio</button><button class="btn gold" id="n-pat">${AL.ico('plus')} Novo patrocinador</button></div>`)}
      <div class="stats"><div class="stat"><div class="n">${ativas}</div><div class="t">Campanhas ativas agora</div></div><div class="stat ${venc.length ? 'warn' : ''}"><div class="n">${venc.length}</div><div class="t">Vencendo em 7 dias</div></div><div class="stat"><div class="n">${agend}</div><div class="t">Agendadas</div></div></div>
      ${venc.length ? `<div class="notice warn mt">${AL.ico('alert')}<span>Vencendo: ${venc.map(v => E((v.titulo || v.empresa) + ' (' + AL.fmtData(v.fim) + ')')).join(', ')}.</span></div>` : ''}
      <div class="chips mt2"><button class="chip ${u.aba === 'anuncios' ? 'on' : ''}" data-aba="anuncios">Anúncios secundários (${S.anuncios.length})</button><button class="chip ${u.aba === 'patro' ? 'on' : ''}" data-aba="patro">Patrocinadores principais (${S.patrocinadores.length})</button></div>
      <div class="notice mt">${AL.ico('info')}<span>A frequência é contada por navegador/dispositivo (exibições por dia), não por pessoa, e pode ser manipulada. Os apps não coletam impressões nem cliques.</span></div>
      <div class="col mt" id="pub-list"></div>`;
    return {
      html,
      after(b) {
        const L = b.querySelector('#pub-list');
        if (u.aba === 'anuncios') {
          L.innerHTML = S.anuncios.length ? S.anuncios.map(a => `<div class="arow"><div class="thumb"><img src="${E(AL.mediaUrl(a.imagem) || AL.PH)}" alt=""></div><div class="grow">
            <div class="row wrap" style="gap:6px"><b>${E(a.titulo)}</b><span class="badge">${FORMATO[a.formato]}</span>${ADM.estadoBadge(a)}</div><div class="small muted">${E(a.empresa)} · ${datas(a)}</div>
            <div class="small">${(a.posicoes || []).map(p => `<span class="badge mut" title="${E(AL.POSICOES[p] || p)}">${p}</span>`).join(' ')} · prioridade ${PRIO[a.prioridade] || 'Normal'} · frequência ${a.frequencia ? a.frequencia + '×/dia' : 'ilimitada'}</div></div>${botoes(a.id, a, true)}</div>`).join('')
            : AL.estadoHtml('📣', 'Nenhum anúncio', 'Crie um anúncio secundário (banner, card ou vídeo por link).');
        } else {
          L.innerHTML = S.patrocinadores.length ? S.patrocinadores.map(s => {
            const conf = S.patrocinadores.filter(o => o.id !== s.id && ocupa(o) && ocupa(s) && compartilha(o, s) && sobrepoe(o, s));
            return `<div class="arow"><div class="thumb"><img src="${E(AL.mediaUrl(s.imagem) || AL.PH)}" alt=""></div><div class="grow"><div class="row wrap" style="gap:6px"><b>${E(s.empresa)}</b><span class="badge gold">${E(s.segmento)}</span>${ADM.estadoBadge(s)}</div>
            <div class="small muted">${datas(s)} · ${(s.homes || []).map(h => h === 'acessos' ? 'Home Acessos' : 'Home Loja').join(' + ')}</div>
            ${conf.length ? `<div class="small warn">${AL.ico('alert')} Conflito de posição com ${E(conf.map(c => c.empresa).join(', '))}: apenas um é exibido por Home (o de início mais antigo).</div>` : ''}</div>${botoes(s.id, s, true)}</div>`;
          }).join('') : AL.estadoHtml('⭐', 'Nenhum patrocinador principal', 'O patrocinador principal ocupa a posição premium nas Homes (A1 e L1).');
        }
        b.querySelector('#n-anu').onclick = () => ADM.formAnuncio(); b.querySelector('#n-pat').onclick = () => ADM.formPatrocinador();
        b.addEventListener('click', async e => {
          const ab = e.target.closest('[data-aba]'); if (ab) { u.aba = ab.dataset.aba; ADM.render(); return; }
          const a = e.target.closest('[data-a]'); if (!a) return;
          const lista = u.aba === 'anuncios' ? S.anuncios : S.patrocinadores, it = lista.find(x => x.id === a.dataset.id); if (!it) return;
          if (a.dataset.a === 'ed') return u.aba === 'anuncios' ? ADM.formAnuncio(it.id) : ADM.formPatrocinador(it.id);
          if (a.dataset.a === 'pv') return u.aba === 'anuncios' ? previaAnuncio(it) : previaPatrocinador(it);
          acaoComum(lista, it, a.dataset.a, it.titulo || it.empresa);
        });
      }
    };
  };
  const ocupa = s => ['ativa', 'pausada'].includes(s.status) && AL.statusEfetivo(s) !== 'encerrada';
  const compartilha = (a, b) => (a.homes || []).some(h => (b.homes || []).includes(h));

  /* ---------- prévia ---------- */
  function previaAnuncio(a) {
    const pos = (a.posicoes && a.posicoes.length) ? a.posicoes : ['A2'];
    AL.sheet({ titulo: 'Prévia do anúncio', html: `<p class="small muted">Assim o anúncio aparece nos apps. A prévia não publica nada.</p>${pos.map(p => `<div class="prevframe"><div class="tiny muted" style="margin-bottom:8px">${p} · ${E(AL.POSICOES[p] || '')}</div>${AL.adHtml(a, { preview: true })}</div>`).join('')}<div class="acts"><button class="btn" data-x>Fechar</button></div>`, onMount: (el, close) => el.querySelector('[data-x]').onclick = () => close() });
  }
  function previaPatrocinador(s) {
    const homes = (s.homes && s.homes.length) ? s.homes : ['acessos'];
    AL.sheet({ titulo: 'Prévia do patrocinador principal', html: `<p class="small muted">Posição premium fixa acima dos anúncios secundários. A prévia não publica nada.</p>${homes.map(h => `<div class="prevframe"><div class="tiny muted" style="margin-bottom:8px">${h === 'acessos' ? 'A1 · Home do Acessos' : 'L1 · Home da Loja'}</div>${AL.sponsorHtml(s, { preview: true })}</div>`).join('')}<div class="acts"><button class="btn" data-x>Fechar</button></div>`, onMount: (el, close) => el.querySelector('[data-x]').onclick = () => close() });
  }

  /* ---------- formulário de anúncio ---------- */
  ADM.formAnuncio = function (id) {
    const S = ADM.S, a = id ? S.anuncios.find(x => x.id === id) : null;
    const fr = a ? a.frequencia : 0, freqSel = [0, 1, 3, 5, 10].includes(fr) ? String(fr) : 'custom';
    AL.sheet({
      titulo: a ? 'Editar anúncio' : 'Novo anúncio', largo: true, fixo: true, semFoco: true,
      html: `<div>${ADM.campo('a-emp', 'Empresa', a && a.empresa, { req: 1 })}${ADM.campo('a-tit', 'Título', a && a.titulo, { req: 1 })}${ADM.campo('a-desc', 'Descrição curta', a && a.descricao)}
        <label class="f" for="a-fmt">Formato</label><select class="inp" id="a-fmt">${ADM.opts(Object.entries(FORMATO), a ? a.formato : 'banner')}</select>
        <label class="f">Imagem <span id="a-img-req" class="req">*</span></label>${ADM.campoImagem('a-img', a && a.imagem, { max: 1600, prefixo: 'ad', dica: 'Banner: ideal horizontal (ex.: 1600×600). Para vídeo é a miniatura (opcional).' })}<div class="hint err hidden" id="a-img-e"></div>
        <div id="a-video-box" class="hidden">${ADM.campo('a-vid', 'Link do vídeo (YouTube ou plataforma compatível)', a && a.videoUrl, { ph: 'https://youtube.com/…', dica: 'O vídeo abre em link externo. Não há upload de vídeo.' })}</div>
        <div id="a-dest-box">${ADM.destinoCampos('a-d', a && a.destino)}</div>
        <label class="f">Posições (uma ou mais) <span class="req">*</span></label><div>${ADM.checks('a-pos', Object.entries(AL.POSICOES), a && a.posicoes)}</div><div class="hint err hidden" id="a-pos-e"></div>
        <div class="row" style="gap:12px"><div class="grow"><label class="f" for="a-pri">Prioridade</label><select class="inp" id="a-pri">${ADM.opts(Object.entries(PRIO), a ? a.prioridade : 'normal')}</select></div>
        <div class="grow"><label class="f" for="a-frq">Limite de frequência (por dia, por aparelho)</label><select class="inp" id="a-frq">${ADM.opts([['0', 'Ilimitado'], ['1', '1 vez'], ['3', '3 vezes'], ['5', '5 vezes'], ['10', '10 vezes'], ['custom', 'Personalizado…']], freqSel)}</select></div></div>
        <div id="a-frq-box" class="${freqSel === 'custom' ? '' : 'hidden'}">${ADM.campo('a-frqn', 'Exibições por dia (personalizado)', freqSel === 'custom' ? fr : '', { tipo: 'number', min: 1, step: 1 })}</div>
        <div class="row" style="gap:12px"><div class="grow">${ADM.campo('a-ini', 'Início', a && a.inicio, { tipo: 'date' })}</div><div class="grow">${ADM.campo('a-fim', 'Fim', a && a.fim, { tipo: 'date' })}</div></div>
        <label class="f" for="a-st">Status</label><select class="inp" id="a-st">${ADM.opts(STATUS_OPTS, a ? a.status : 'rascunho')}</select><div class="hint">“Ativa” com início futuro fica agendada automaticamente; depois do fim, encerra sozinha.</div>
        <div class="acts"><button class="btn ghost" id="a-cancel">Cancelar</button><button class="btn soft" id="a-prev">${AL.ico('eye')} Pré-visualizar</button><button class="btn" id="a-save">Salvar anúncio</button></div></div>`,
      onMount(el, close) {
        ADM.ligarImagens(el); ADM.ligarDestino(el, 'a-d', a && a.destino);
        const fmt = el.querySelector('#a-fmt'), reflete = () => { const v = fmt.value === 'video'; el.querySelector('#a-video-box').classList.toggle('hidden', !v); el.querySelector('#a-dest-box').classList.toggle('hidden', v); el.querySelector('#a-img-req').classList.toggle('hidden', fmt.value !== 'banner'); };
        fmt.onchange = reflete; reflete();
        el.querySelector('#a-frq').onchange = e => el.querySelector('#a-frq-box').classList.toggle('hidden', e.target.value !== 'custom');
        el.querySelector('#a-cancel').onclick = () => close(null);
        const ler = (validar) => {
          let ok = true; const f = fmt.value;
          const emp = ADM.v(el, 'a-emp'), tit = ADM.v(el, 'a-tit'), img = ADM.valImagem(el, 'a-img'), pos = ADM.marcados(el, 'a-pos'), vid = ADM.v(el, 'a-vid');
          if (validar) {
            ok = ADM.erro(el, 'a-emp', emp ? '' : 'Informe a empresa.') && ok; ok = ADM.erro(el, 'a-tit', tit ? '' : 'Informe o título.') && ok;
            const ei = el.querySelector('#a-img-e'); const faltaImg = f === 'banner' && !img; ei.textContent = faltaImg ? 'O banner precisa de uma imagem.' : ''; ei.classList.toggle('hidden', !faltaImg); ok = ok && !faltaImg;
            if (f === 'video') ok = ADM.erro(el, 'a-vid', AL.safeUrl(vid) ? '' : 'Informe um link de vídeo válido (http/https).') && ok;
            const ep = el.querySelector('#a-pos-e'); ep.textContent = pos.length ? '' : 'Selecione ao menos uma posição.'; ep.classList.toggle('hidden', !!pos.length); ok = ok && !!pos.length;
            ok = checarDatas(el, 'a-ini', 'a-fim') && ok;
          }
          let frq = ADM.v(el, 'a-frq'); if (frq === 'custom') { frq = ADM.num(ADM.v(el, 'a-frqn')); if (validar) ok = ADM.erro(el, 'a-frqn', Number.isInteger(frq) && frq >= 1 ? '' : 'Informe um número inteiro de 1 ou mais.') && ok; } else frq = Number(frq);
          let destino = { tipo: 'nenhum' };
          if (f === 'video') destino = { tipo: 'video', valor: vid };
          else { const d = ADM.lerDestino(el, 'a-d'); destino = d.destino; if (validar) ok = d.ok && ok; }
          return { ok, a: { empresa: emp, titulo: tit, descricao: ADM.v(el, 'a-desc'), formato: f, imagem: img, videoUrl: f === 'video' ? vid : '', cta: f === 'video' ? (destino.texto || '') : (destino.texto || ''), destino, posicoes: pos, prioridade: ADM.v(el, 'a-pri'), inicio: ADM.v(el, 'a-ini'), fim: ADM.v(el, 'a-fim'), frequencia: frq || 0, status: ADM.v(el, 'a-st') } };
        };
        el.querySelector('#a-prev').onclick = () => { const r = ler(false); previaAnuncio(Object.assign({ id: 'previa' }, r.a)); };
        el.querySelector('#a-save').onclick = () => {
          const r = ler(true); if (!r.ok) { AL.toast('Confira os campos destacados', 'err'); return; }
          if (a) Object.assign(a, r.a); else S.anuncios.push(Object.assign({ id: AL.rid('a') }, r.a));
          ADM.salvar(); close(true); AL.toast('Anúncio salvo', 'ok'); ADM.render();
        };
      }
    });
  };

  /* ---------- formulário de patrocinador ---------- */
  ADM.formPatrocinador = function (id) {
    const S = ADM.S, s = id ? S.patrocinadores.find(x => x.id === id) : null;
    const segs = [...new Set(S.patrocinadores.map(x => x.segmento).filter(Boolean))];
    AL.sheet({
      titulo: s ? 'Editar patrocinador principal' : 'Novo patrocinador principal', largo: true, fixo: true, semFoco: true,
      html: `<div>${ADM.campo('s-emp', 'Nome do negócio', s && s.empresa, { req: 1 })}
        <label class="f" for="s-seg">Segmento (exclusividade) <span class="req">*</span></label><input class="inp" id="s-seg" list="s-segs" value="${E(s ? s.segmento : '')}" placeholder="Ex.: supermercado, farmácia, restaurante"><datalist id="s-segs">${segs.map(x => `<option value="${E(x)}">`).join('')}</datalist><div class="hint">Dois patrocinadores do mesmo segmento não podem ocupar a mesma Home no mesmo período.</div><div class="hint err hidden" id="s-seg-e"></div>
        ${ADM.campo('s-txt', 'Texto curto', s && s.texto)}
        <label class="f">Imagem / logo</label>${ADM.campoImagem('s-img', s && s.imagem, { max: 1400, prefixo: 'pat' })}
        <label class="f" for="s-it">Como exibir a imagem</label><select class="inp" id="s-it">${ADM.opts([['logo', 'Logo (quadrado, ao lado do texto)'], ['banner', 'Banner (largura total)']], s ? s.imagemTipo : 'logo')}</select>
        ${ADM.destinoCampos('s-d', s && s.destino)}
        <label class="f">Homes contratadas <span class="req">*</span></label><div>${ADM.checks('s-home', HOMES, s && s.homes)}</div><div class="hint err hidden" id="s-home-e"></div>
        <div class="row" style="gap:12px"><div class="grow">${ADM.campo('s-ini', 'Início do contrato', s && s.inicio, { tipo: 'date' })}</div><div class="grow">${ADM.campo('s-fim', 'Fim do contrato', s && s.fim, { tipo: 'date' })}</div></div>
        <label class="f" for="s-st">Status</label><select class="inp" id="s-st">${ADM.opts(STATUS_OPTS, s ? s.status : 'rascunho')}</select>
        <div class="acts"><button class="btn ghost" id="s-cancel">Cancelar</button><button class="btn soft" id="s-prev">${AL.ico('eye')} Pré-visualizar</button><button class="btn" id="s-save">Salvar patrocinador</button></div></div>`,
      onMount(el, close) {
        ADM.ligarImagens(el); ADM.ligarDestino(el, 's-d', s && s.destino); el.querySelector('#s-cancel').onclick = () => close(null);
        const ler = validar => {
          let ok = true; const emp = ADM.v(el, 's-emp'), seg = ADM.v(el, 's-seg'), homes = ADM.marcados(el, 's-home');
          if (validar) {
            ok = ADM.erro(el, 's-emp', emp ? '' : 'Informe o nome do negócio.') && ok; ok = ADM.erro(el, 's-seg', seg ? '' : 'Informe o segmento.') && ok;
            const eh = el.querySelector('#s-home-e'); eh.textContent = homes.length ? '' : 'Selecione ao menos uma Home.'; eh.classList.toggle('hidden', !!homes.length); ok = ok && !!homes.length; ok = checarDatas(el, 's-ini', 's-fim') && ok;
          }
          const d = ADM.lerDestino(el, 's-d'); if (validar) ok = d.ok && ok;
          return { ok, s: { empresa: emp, segmento: seg, texto: ADM.v(el, 's-txt'), imagem: ADM.valImagem(el, 's-img'), imagemTipo: ADM.v(el, 's-it'), destino: d.destino, cta: d.destino.texto || '', homes, inicio: ADM.v(el, 's-ini'), fim: ADM.v(el, 's-fim'), status: ADM.v(el, 's-st') } };
        };
        el.querySelector('#s-prev').onclick = () => previaPatrocinador(Object.assign({ id: 'previa' }, ler(false).s));
        el.querySelector('#s-save').onclick = async () => {
          const r = ler(true); if (!r.ok) { AL.toast('Confira os campos destacados', 'err'); return; }
          const novo = Object.assign({ id: s ? s.id : '__novo' }, r.s);
          if (ocupa(novo)) {
            const outros = S.patrocinadores.filter(o => o.id !== novo.id && ocupa(o) && compartilha(o, novo) && sobrepoe(o, novo));
            const mesmo = outros.filter(o => AL.norm(o.segmento) === AL.norm(novo.segmento));
            if (mesmo.length) { ADM.erro(el, 's-seg', `Exclusividade: ${mesmo.map(o => o.empresa).join(', ')} já ocupa(m) a mesma Home no mesmo período neste segmento.`); AL.toast('Conflito de exclusividade por segmento', 'err'); return; }
            if (outros.length && !(await AL.confirm({ titulo: 'Outro patrocinador na mesma Home', ok: 'Salvar mesmo assim', corpo: `<p>${E(outros.map(o => o.empresa).join(', '))} (segmento diferente) já ocupa(m) a mesma posição principal nesse período.</p><p class="small muted">Só um patrocinador principal é exibido por Home: será exibido o de início mais antigo.</p>` }))) return;
          }
          if (s) Object.assign(s, r.s); else S.patrocinadores.push(Object.assign({ id: AL.rid('s') }, r.s));
          ADM.salvar(); close(true); AL.toast('Patrocinador salvo', 'ok'); ADM.render();
        };
      }
    });
  };

  /* ---------- Ofertas ---------- */
  ADM.V.ofertas = function () {
    const S = ADM.S, u = ADM.ui.ofe;
    const ef = o => AL.statusEfetivo(o);
    const filtros = [['todas', 'Todas'], ['comercial', 'Comerciais'], ['resgate', 'Resgate'], ['desconto', 'Descontos'], ['ativa', 'Ativas'], ['agendada', 'Agendadas'], ['encerrada', 'Encerradas'], ['rascunho', 'Rascunhos']];
    const casa = (o, f) => f === 'todas' || (f === 'comercial' && o.tipo === 'comercial') || (f === 'resgate' && o.tipo === 'resgate') || (f === 'desconto' && o.tipo === 'desconto') || ef(o) === f;
    const html = `${ADM.pageHead('Ofertas', `<div class="row wrap"><button class="btn" id="o-com">${AL.ico('plus')} Oferta comercial</button><button class="btn gold" id="o-res">${AL.ico('plus')} Oferta de resgate</button><button class="btn" id="o-dsc">${AL.ico('plus')} Desconto no balcão</button></div>`)}
      <div class="notice mb">${AL.ico('info')}<span><b>Comercial</b> não consome Acessos (condições do anunciante). <b>Resgate</b> usa um produto cadastrado, consome Acessos e segue o fluxo de resgate do app Acessos. <b>Desconto no balcão</b>: o cliente mostra um cupom ao vivo no comércio e recebe o desconto lá; não consome Acessos nem é registrado pelo painel.</span></div>
      ${ADM.chipsF(filtros.map(([v, t]) => [v, t, S.ofertas.filter(o => casa(o, v)).length]), u.f, 'of')}<div class="col mt" id="o-list"></div>`;
    return {
      html,
      after(b) {
        const l = S.ofertas.filter(o => casa(o, u.f));
        b.querySelector('#o-list').innerHTML = l.length ? l.map(o => {
          const p = o.tipo === 'resgate' ? AL.produtoPorId(o.produtoId) : null; const v = AL.ofertaView(o) || {};
          const titulo = o.tipo === 'resgate' ? (o.titulo || (p ? p.nome : 'Produto removido')) : o.titulo;
          const img = o.tipo === 'resgate' ? (p && p.imagem) : o.imagem;
          return `<div class="arow"><div class="thumb"><img src="${E(AL.mediaUrl(img) || AL.PH)}" alt=""></div><div class="grow"><div class="row wrap" style="gap:6px"><b>${E(titulo)}</b>${o.tipo === 'resgate' ? '<span class="badge gold">Resgate</span>' : o.tipo === 'desconto' ? '<span class="badge ok">Desconto</span>' : '<span class="badge">Comercial</span>'}${ADM.estadoBadge(o)}${o.destaque && (o.destaque.acessosHome || o.destaque.lojaHome) ? '<span class="badge gold">Destaque</span>' : ''}${o.superOferta ? '<span class="badge gold">Super oferta</span>' : ''}</div>
            <div class="small muted">${o.tipo === 'resgate' ? (p ? `${E(p.nome)} · ${E(p.codigo)} · ${AL.acessosTxt(p.precoAcessos)} · estoque ${p.estoque}` : '<span class="err">Produto removido: oferta não aparece</span>') : (o.tipo === 'desconto' ? `${E(o.empresa)} · ${E(AL.brl(o.precoDesconto))} (de ${E(AL.brl(o.precoOriginal))}) · ${AL.descPct(o.precoOriginal, o.precoDesconto)}% OFF` : `${E(o.empresa)}${o.precoPromo !== '' && o.precoPromo != null ? ' · ' + E(AL.brl(o.precoPromo)) : ''}`)}</div>
            <div class="small muted">${datas(o)}</div></div>${botoes(o.id, o, false)}</div>`;
        }).join('') : (S.ofertas.length ? AL.estadoHtml('🔎', 'Nenhuma oferta neste filtro', '') : AL.estadoHtml('🏷️', 'Nenhuma oferta', 'Crie uma oferta comercial ou de resgate.'));
        b.querySelector('#o-com').onclick = () => ADM.formOferta(null, 'comercial'); b.querySelector('#o-res').onclick = () => ADM.formOferta(null, 'resgate'); b.querySelector('#o-dsc').onclick = () => ADM.formOferta(null, 'desconto');
        b.addEventListener('click', e => {
          const f = e.target.closest('[data-of]'); if (f) { u.f = f.dataset.of; ADM.render(); return; }
          const a = e.target.closest('[data-a]'); if (!a) return; const o = S.ofertas.find(x => x.id === a.dataset.id); if (!o) return;
          if (a.dataset.a === 'ed') return ADM.formOferta(o.id);
          acaoComum(S.ofertas, o, a.dataset.a, o.titulo || 'esta oferta');
        });
      }
    };
  };
  ADM.formOferta = function (id, tipoNovo) {
    const S = ADM.S, o = id ? S.ofertas.find(x => x.id === id) : null, tipo = o ? o.tipo : (tipoNovo || 'comercial'), oid = o ? o.id : AL.rid('o');
    const catOpts = [['', 'Sem categoria']].concat(S.categorias.map(c => [c.id, c.nome + (c.ativa === false ? ' (desativada)' : '')]));
    const prodOpts = [['', 'Selecione um produto…']].concat(S.produtos.filter(p => !AL.ehReais(p)).map(p => [p.id, `${p.nome} — ${p.codigo}${p.status !== 'ativo' ? ' (pausado)' : ''}${p.estoque <= 0 ? ' (sem estoque)' : ''}`]));
    const dest = (o && o.destaque) || {};
    const grupoCom = `<div id="g-com">${ADM.campo('o-emp', 'Empresa', o && o.empresa, { req: 1 })}${ADM.campo('o-tit', 'Título', o && o.titulo, { req: 1 })}${ADM.campo('o-desc', 'Descrição', o && o.descricao, { area: 1 })}
      <label class="f">Imagem</label>${ADM.campoImagem('o-img', o && o.imagem, { max: 1400, prefixo: 'of' })}
      <div class="row" style="gap:12px"><div class="grow">${ADM.campo('o-pp', 'Preço promocional (R$)', o && o.precoPromo, { tipo: 'number', min: 0, step: '0.01', inputmode: 'decimal' })}</div><div class="grow">${ADM.campo('o-po', 'Preço original (R$, opcional)', o && o.precoOriginal, { tipo: 'number', min: 0, step: '0.01', inputmode: 'decimal' })}</div></div>
      <label class="f" for="o-cat">Categoria</label><select class="inp" id="o-cat">${ADM.opts(catOpts, o ? o.categoriaId || '' : '')}</select>
      ${ADM.campo('o-cond', 'Condições', o && o.condicoes, { area: 1, dica: 'Definidas pelo anunciante. Oferta comercial não consome Acessos.' })}
      ${ADM.destinoCampos('o-d', o && o.destino, ['whatsapp', 'instagram', 'maps', 'website', 'oferta', 'nenhum'])}</div>`;
    const grupoRes = `<div id="g-res"><label class="f" for="o-prod">Produto cadastrado <span class="req">*</span></label><select class="inp" id="o-prod">${ADM.opts(prodOpts, o ? o.produtoId : '')}</select><div class="hint err hidden" id="o-prod-e"></div><div id="o-prodinfo" class="mt"></div>
      ${ADM.campo('o-rtit', 'Título promocional (opcional)', o && tipo === 'resgate' ? o.titulo : '', { dica: 'Se vazio, usa o nome do produto.' })}</div>`;
    const DIAS_OPTS = [['0', 'Dom'], ['1', 'Seg'], ['2', 'Ter'], ['3', 'Qua'], ['4', 'Qui'], ['5', 'Sex'], ['6', 'Sáb']];
    const grupoDesc = `<div id="g-dsc">${ADM.campo('o-emp', 'Comércio (empresa)', o && o.empresa, { req: 1 })}${ADM.campo('o-tit', 'Produto com desconto', o && o.titulo, { req: 1, ph: 'Ex.: Pão francês (unidade)' })}${ADM.campo('o-desc', 'Descrição (opcional)', o && o.descricao, { area: 1 })}
      <label class="f">Imagem</label>${ADM.campoImagem('o-img', o && o.imagem, { max: 1400, prefixo: 'of' })}
      <div class="row" style="gap:12px"><div class="grow">${ADM.campo('o-po', 'Preço normal (R$)', o && o.precoOriginal, { req: 1, tipo: 'number', min: 0, step: '0.01', inputmode: 'decimal', ph: 'Ex.: 1,00' })}</div><div class="grow">${ADM.campo('o-pd', 'Preço com desconto (R$)', o && o.precoDesconto, { req: 1, tipo: 'number', min: 0, step: '0.01', inputmode: 'decimal', ph: 'Ex.: 0,50' })}</div></div>
      <div class="hint" id="o-pct"></div>
      ${ADM.campo('o-lu', 'Limite de unidades por cliente (opcional)', o && o.limiteUnidades, { tipo: 'number', min: 1, step: 1, inputmode: 'numeric', dica: 'Aparece no cupom. Quem confere é o atendente.' })}
      <label class="f">Dias em que vale <span class="muted small">(nenhum marcado = todos os dias)</span></label><div>${ADM.checks('o-dias', DIAS_OPTS, ((o && o.dias) || []).map(String))}</div>
      <div class="row" style="gap:12px"><div class="grow">${ADM.campo('o-hi', 'Horário inicial (opcional)', o && o.horaIni, { tipo: 'time' })}</div><div class="grow">${ADM.campo('o-hf', 'Horário final (opcional)', o && o.horaFim, { tipo: 'time' })}</div></div>
      <label class="f" for="o-uso">Quantas vezes o cliente pode usar</label><select class="inp" id="o-uso">${ADM.opts([['ilimitado', 'Sem limite'], ['dia', '1 vez por dia'], ['unico', '1 vez no total']], o ? o.limiteUso || 'ilimitado' : 'ilimitado')}</select><div class="hint">O controle é local, por aparelho (pode ser burlado). O atendente é quem confere no balcão.</div>
      ${ADM.campo('o-end', 'Endereço (opcional)', o && o.endereco)}
      <label class="f" for="o-cat">Categoria</label><select class="inp" id="o-cat">${ADM.opts(catOpts, o ? o.categoriaId || '' : '')}</select>
      ${ADM.campo('o-cond', 'Condições', o && o.condicoes, { area: 1, dica: 'Combinadas com o comerciante. Não consome Acessos.' })}
      ${ADM.destinoCampos('o-d', o && o.destino, ['maps', 'whatsapp', 'instagram', 'website', 'nenhum'])}</div>`;
    AL.sheet({
      titulo: (o ? 'Editar ' : 'Nova ') + (tipo === 'resgate' ? 'oferta de resgate' : tipo === 'desconto' ? 'desconto no balcão' : 'oferta comercial'), largo: true, fixo: true, semFoco: true,
      html: `<div>${tipo === 'resgate' ? grupoRes : tipo === 'desconto' ? grupoDesc : grupoCom}
        <div class="row" style="gap:12px"><div class="grow">${ADM.campo('o-ini', 'Início da exibição', o && o.inicio, { tipo: 'date' })}</div><div class="grow">${ADM.campo('o-fim', 'Fim da exibição', o && o.fim, { tipo: 'date' })}</div></div>
        <label class="switch mt"><input type="checkbox" id="o-dest" ${dest.acessosHome || dest.lojaHome ? 'checked' : ''}><span>Destacar oferta</span></label>
        <div id="o-dest-box" class="${dest.acessosHome || dest.lojaHome ? '' : 'hidden'}" style="margin-top:6px">${ADM.checks('o-home', HOMES, [dest.acessosHome ? 'acessos' : '', dest.lojaHome ? 'loja' : ''])}</div>
        <div class="mt"><label class="switch"><input type="checkbox" id="o-super" ${o && o.superOferta ? 'checked' : ''}><span>Mostrar em “Super ofertas” na Home da Loja</span></label></div>
        <label class="f" for="o-st">Status</label><select class="inp" id="o-st">${ADM.opts(STATUS_OPTS, o ? o.status : 'rascunho')}</select><div class="hint">“Ativa” com início futuro fica agendada; depois do fim, encerra sozinha.</div>
        <div class="acts"><button class="btn ghost" id="o-cancel">Cancelar</button><button class="btn" id="o-save">Salvar oferta</button></div></div>`,
      onMount(el, close) {
        ADM.ligarImagens(el); el.querySelector('#o-cancel').onclick = () => close(null);
        el.querySelector('#o-dest').onchange = e => el.querySelector('#o-dest-box').classList.toggle('hidden', !e.target.checked);
        if (tipo === 'desconto') {
          const pc = () => { const a = ADM.num(ADM.v(el, 'o-po')), b = ADM.num(ADM.v(el, 'o-pd')); el.querySelector('#o-pct').textContent = a > 0 && b >= 0 && b < a ? `Desconto de ${AL.descPct(a, b)}% (economia de ${AL.brl(a - b)})` : ''; };
          el.querySelector('#o-po').oninput = pc; el.querySelector('#o-pd').oninput = pc; pc();
        }
        if (tipo === 'comercial' || tipo === 'desconto') ADM.ligarDestino(el, 'o-d', o && o.destino, { selfId: oid });
        else {
          const sel = el.querySelector('#o-prod'), info = el.querySelector('#o-prodinfo');
          const mostra = () => { const p = AL.produtoPorId(sel.value); info.innerHTML = p ? `<div class="arow"><div class="thumb"><img src="${E(AL.mediaUrl(p.imagem) || AL.PH)}" alt=""></div><div class="grow"><b>${E(p.nome)}</b><div class="small muted">${E(p.estabelecimento)} · <code>${E(p.codigo)}</code></div><div class="small"><span class="gold">${AL.acessosTxt(p.precoAcessos)}</span> · estoque ${p.estoque}${p.estoque <= 0 ? ' <span class="err">(oferta ficará indisponível)</span>' : ''}${p.status !== 'ativo' ? ' <span class="warn">(produto pausado: oferta não aparece)</span>' : ''}</div></div></div><div class="hint">Foto, preço, código e estoque acompanham o cadastro do produto.</div>` : ''; };
          sel.onchange = mostra; mostra();
        }
        el.querySelector('#o-save').onclick = () => {
          let ok = true; const d = { tipo, status: ADM.v(el, 'o-st'), inicio: ADM.v(el, 'o-ini'), fim: ADM.v(el, 'o-fim'), superOferta: ADM.v(el, 'o-super') };
          const homes = ADM.v(el, 'o-dest') ? ADM.marcados(el, 'o-home') : []; d.destaque = { acessosHome: homes.includes('acessos'), lojaHome: homes.includes('loja') };
          ok = checarDatas(el, 'o-ini', 'o-fim') && ok;
          if (ADM.v(el, 'o-dest') && !homes.length) { AL.toast('Escolha em qual Home destacar (ou desmarque “Destacar”).', 'err'); return; }
          if (tipo === 'resgate') {
            const pid = ADM.v(el, 'o-prod'); const e = el.querySelector('#o-prod-e'); e.textContent = pid ? '' : 'Selecione o produto.'; e.classList.toggle('hidden', !!pid); ok = ok && !!pid;
            Object.assign(d, { produtoId: pid, titulo: ADM.v(el, 'o-rtit') });
          } else if (tipo === 'desconto') {
            const emp = ADM.v(el, 'o-emp'), tit = ADM.v(el, 'o-tit'); ok = ADM.erro(el, 'o-emp', emp ? '' : 'Informe o comércio.') && ok; ok = ADM.erro(el, 'o-tit', tit ? '' : 'Informe o produto com desconto.') && ok;
            const po = ADM.num(ADM.v(el, 'o-po')), pd = ADM.num(ADM.v(el, 'o-pd')), lu = ADM.v(el, 'o-lu') === '' ? '' : ADM.num(ADM.v(el, 'o-lu')), hi = ADM.v(el, 'o-hi'), hf = ADM.v(el, 'o-hf');
            ok = ADM.erro(el, 'o-po', typeof po === 'number' && po > 0 ? '' : 'Informe o preço normal, maior que zero.') && ok;
            ok = ADM.erro(el, 'o-pd', typeof pd === 'number' && pd >= 0 && ADM.v(el, 'o-pd') !== '' ? (typeof po === 'number' && pd >= po ? 'O preço com desconto deve ser menor que o preço normal.' : '') : 'Informe o preço com desconto.') && ok;
            ok = ADM.erro(el, 'o-lu', lu === '' || (Number.isInteger(lu) && lu >= 1) ? '' : 'Informe um número inteiro, de 1 ou mais.') && ok;
            ok = ADM.erro(el, 'o-hi', (hi && !hf) ? 'Informe também o horário final.' : '') && ok; ok = ADM.erro(el, 'o-hf', (hf && !hi) ? 'Informe também o horário inicial.' : '') && ok;
            const dd = ADM.lerDestino(el, 'o-d', { selfId: oid }); ok = dd.ok && ok;
            Object.assign(d, { empresa: emp, titulo: tit, descricao: ADM.v(el, 'o-desc'), imagem: ADM.valImagem(el, 'o-img'), precoOriginal: po, precoDesconto: pd, limiteUnidades: lu, dias: ADM.marcados(el, 'o-dias').map(Number), horaIni: hi, horaFim: hf, limiteUso: ADM.v(el, 'o-uso'), endereco: ADM.v(el, 'o-end'), categoriaId: ADM.v(el, 'o-cat'), condicoes: ADM.v(el, 'o-cond'), destino: dd.destino });
          } else {
            const emp = ADM.v(el, 'o-emp'), tit = ADM.v(el, 'o-tit'); ok = ADM.erro(el, 'o-emp', emp ? '' : 'Informe a empresa.') && ok; ok = ADM.erro(el, 'o-tit', tit ? '' : 'Informe o título.') && ok;
            const pp = ADM.v(el, 'o-pp') === '' ? '' : ADM.num(ADM.v(el, 'o-pp')), po = ADM.v(el, 'o-po') === '' ? '' : ADM.num(ADM.v(el, 'o-po'));
            ok = ADM.erro(el, 'o-pp', pp === '' || (typeof pp === 'number' && pp >= 0) ? '' : 'Valor inválido.') && ok;
            ok = ADM.erro(el, 'o-po', po === '' ? '' : (typeof po === 'number' && po >= 0 ? (pp !== '' && po < pp ? 'O preço original deve ser maior ou igual ao promocional.' : '') : 'Valor inválido.')) && ok;
            const dd = ADM.lerDestino(el, 'o-d', { selfId: oid }); ok = dd.ok && ok;
            Object.assign(d, { empresa: emp, titulo: tit, descricao: ADM.v(el, 'o-desc'), imagem: ADM.valImagem(el, 'o-img'), precoPromo: pp, precoOriginal: po, categoriaId: ADM.v(el, 'o-cat'), condicoes: ADM.v(el, 'o-cond'), destino: dd.destino });
          }
          if (!ok) { AL.toast('Confira os campos destacados', 'err'); return; }
          if (o) Object.assign(o, d); else S.ofertas.push(Object.assign({ id: oid, criadoEm: new Date().toISOString() }, d));
          ADM.salvar(); close(true); AL.toast('Oferta salva', 'ok'); ADM.render();
        };
      }
    });
  };
})();
