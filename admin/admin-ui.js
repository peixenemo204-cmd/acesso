/* admin-ui.js — login, estrutura, dashboard, produtos e categorias */
(function () {
  'use strict';
  const AL = window.AL, ADM = window.ADM, E = AL.esc;
  ADM.ui = { prod: { q: '', f: 'todos' } };
  const root = () => AL.$('#root');

  /* ---------- login ---------- */
  ADM.telaLogin = function () {
    const nova = !ADM.temSenha();
    root().innerHTML = `<div class="login"><div class="card glow login-card"><div class="logo-dot" style="width:54px;height:54px;font-size:1.5rem;margin:0 auto 12px">A</div>
      <h1 style="text-align:center">Painel Administrativo</h1><p class="muted small" style="text-align:center">${nova ? 'Primeiro acesso: defina uma senha para este painel.' : 'Digite a senha para entrar.'}</p>
      <form id="lf" autocomplete="off"><label class="f" for="l-s">${nova ? 'Nova senha (mínimo 4 caracteres)' : 'Senha'}</label><input class="inp" id="l-s" type="password" autocomplete="${nova ? 'new-password' : 'current-password'}">
      ${nova ? '<label class="f" for="l-s2">Repita a senha</label><input class="inp" id="l-s2" type="password" autocomplete="new-password">' : ''}
      <div class="hint err hidden" id="l-e" role="alert"></div><button class="btn block mt" type="submit">${nova ? 'Definir senha e entrar' : 'Entrar'}</button></form>
      <div class="notice warn mt">${AL.ico('alert')}<span>Esta senha é só uma barreira visual neste navegador. Em hospedagem estática ela <b>não</b> protege os dados nem o código de verdade. Não use senhas importantes.</span></div></div></div>`;
    const err = m => { const e = AL.$('#l-e'); e.textContent = m; e.classList.toggle('hidden', !m); };
    AL.$('#lf').addEventListener('submit', async ev => {
      ev.preventDefault(); const s = AL.$('#l-s').value;
      if (nova) {
        if (s.length < 4) return err('A senha precisa ter pelo menos 4 caracteres.');
        if (s !== AL.$('#l-s2').value) return err('As senhas não são iguais.');
        await ADM.definirSenha(s);
      } else if (!(await ADM.conferirSenha(s))) return err('Senha incorreta.');
      ADM.entrar(); ADM.abrir();
    });
    setTimeout(() => AL.$('#l-s') && AL.$('#l-s').focus(), 30);
  };

  /* ---------- estrutura ---------- */
  const NAV = [['dashboard', 'Dashboard', 'dash'], ['produtos', 'Produtos', 'pkg'], ['categorias', 'Categorias', 'tag'], ['publicidade', 'Publicidade', 'megaphone'], ['ofertas', 'Ofertas', 'gift'], ['comercios', 'Comércios e notas', 'store2'], ['avisos', 'Avisos em tela', 'bell'], ['stories', 'Stories (Em alta)', 'play'], ['atalhos', 'Atalhos e convite', 'share'], ['resgates', 'Resgates', 'wallet'], ['config', 'Configurações', 'cog'], ['publicar', 'Exportar / Backup', 'upload']];
  ADM.abrir = function () {
    root().innerHTML = `<div class="adm"><div class="scrim hidden" id="scrim"></div>
      <aside class="side" id="side"><div class="brand"><div class="logo-dot">A</div><div><b>Admin</b><div class="tiny muted">${E(AL.cfg().nomePlataforma)}</div></div></div>
      <nav>${NAV.map(([k, t, ic]) => `<a href="#/${k}" data-nav="${k}">${AL.ico(ic)}<span>${t}</span><em class="cnt hidden" data-cnt="${k}"></em></a>`).join('')}</nav>
      <div class="side-ft"><button class="btn ghost sm block" id="b-lock">${AL.ico('lock')} Sair / bloquear</button></div></aside>
      <div class="main"><header class="atop"><button class="iconbtn menu-btn" id="b-menu" aria-label="Abrir menu">${AL.ico('menu')}</button><h1 id="atitle">Dashboard</h1>
        <a href="#/publicar" class="badge warn hidden" id="pend-badge" style="margin-left:auto">${AL.ico('upload')} Alterações pendentes de exportação</a></header>
      <main id="view" class="aview" tabindex="-1"></main></div></div>`;
    AL.$('#b-lock').onclick = () => { ADM.sair(); ADM.telaLogin(); };
    const side = AL.$('#side'), sc = AL.$('#scrim');
    const tog = f => { side.classList.toggle('open', f); sc.classList.toggle('hidden', !f); };
    AL.$('#b-menu').onclick = () => tog(true); sc.onclick = () => tog(false); side.addEventListener('click', e => { if (e.target.closest('a')) tog(false); });
    window.removeEventListener('hashchange', ADM.render); window.addEventListener('hashchange', ADM.render);
    ADM.salvar(); ADM.render();
  };
  ADM.render = async function () {
    if (!ADM.logado()) return;
    const rt = AL.parseHash(); let nome = rt.seg[0] || 'dashboard'; if (!ADM.V[nome]) nome = 'dashboard';
    const out = await ADM.V[nome](rt);
    const view = AL.$('#view'); if (!view) return;
    view.innerHTML = ''; const box = document.createElement('div'); box.innerHTML = (ADM.S.config.modoFidelidade && nome !== 'config' ? `<div class="notice warn mb" id="fid-banner">${AL.ico('alert')}<span><b>Modo notas e fidelidade ligado.</b> Loja, Acessos, saldo, recompensa diária e resgates estão ocultos para os clientes. <a href="#/config">Mudar em Configurações</a></span></div>` : '') + out.html; view.appendChild(box);
    AL.$$('[data-nav]').forEach(a => a.classList.toggle('on', a.dataset.nav === nome));
    AL.$('#atitle').textContent = (NAV.find(n => n[0] === nome) || [0, ''])[1];
    const pend = ADM.R.filter(r => r.estado === 'pendente').length; const c = AL.$('[data-cnt="resgates"]'); if (c) { c.textContent = pend; c.classList.toggle('hidden', !pend); }
    AL.$('#pend-badge').classList.toggle('hidden', !ADM.pendente());
    if (out.after) out.after(box);
  };
  ADM.redesenhar = () => ADM.render();
  window.addEventListener('DOMContentLoaded', async () => {
    await ADM.init();
    if (ADM.logado()) ADM.abrir(); else ADM.telaLogin();
  });

  const pageHead = (t, acao) => `<div class="row between wrap mb"><div><h2>${t}</h2></div>${acao || ''}</div>`;
  const chipsF = (lista, ativo, attr) => `<div class="chips">${lista.map(([v, t, n]) => `<button class="chip ${v === ativo ? 'on' : ''}" data-${attr}="${v}">${E(t)}${n != null ? ` <span class="tiny">(${n})</span>` : ''}</button>`).join('')}</div>`;
  ADM.pageHead = pageHead; ADM.chipsF = chipsF;

  /* ---------- Dashboard ---------- */
  ADM.V.dashboard = function () {
    const S = ADM.S, R = ADM.R, L = ADM.LIMITE_BAIXO;
    const pend = R.filter(r => r.estado === 'pendente').length;
    const anAtivos = S.anuncios.filter(a => AL.statusEfetivo(a) === 'ativa').length + S.patrocinadores.filter(a => AL.statusEfetivo(a) === 'ativa').length;
    const ativos = S.produtos.filter(p => p.status === 'ativo');
    const disp = ativos.filter(p => p.estoque > 0), esg = ativos.filter(p => p.estoque <= 0), baixo = ativos.filter(p => p.estoque > 0 && p.estoque <= L);
    const venc = [].concat(S.anuncios.map(x => ({ t: 'Anúncio', n: x.titulo || x.empresa, x })), S.patrocinadores.map(x => ({ t: 'Patrocinador', n: x.empresa, x })), S.ofertas.map(x => ({ t: 'Oferta', n: x.titulo || (AL.produtoPorId(x.produtoId) || {}).nome, x })))
      .filter(i => AL.statusEfetivo(i.x) === 'ativa' && i.x.fim && AL.diasAte(i.x.fim) <= 7 && AL.diasAte(i.x.fim) >= 0).sort((a, b) => a.x.fim.localeCompare(b.x.fim));
    const codDisp = codigosDisponiveis();
    const alertas = [];
    if (pend) alertas.push(['warn', `${pend} ${pend === 1 ? 'resgate aguardando' : 'resgates aguardando'} decisão.`, '#/resgates']);
    if (esg.length) alertas.push(['err', `Esgotado${esg.length > 1 ? 's' : ''}: ${esg.slice(0, 3).map(p => p.nome).join(', ')}${esg.length > 3 ? '…' : ''}.`, '#/produtos']);
    if (baixo.length) alertas.push(['warn', `Estoque baixo (até ${L}): ${baixo.slice(0, 3).map(p => p.nome + ' (' + p.estoque + ')').join(', ')}${baixo.length > 3 ? '…' : ''}.`, '#/produtos']);
    venc.slice(0, 4).forEach(v => alertas.push(['warn', `${v.t} “${v.n}” termina em ${AL.fmtData(v.x.fim)}${AL.diasAte(v.x.fim) === 0 ? ' (hoje)' : ''}.`, v.t === 'Oferta' ? '#/ofertas' : '#/publicidade']));
    if (!AL.waNumber(S.config.whatsapp)) alertas.push(['err', 'O WhatsApp oficial não está configurado: os clientes não conseguirão enviar pedidos.', '#/config']);
    if (codDisp < 5) alertas.push([codDisp ? 'warn' : 'err', codDisp ? `Restam só ${codDisp} códigos de validação. Gere mais e publique.` : 'Não há códigos de validação disponíveis: o resgate no app Acessos ficará indisponível até você gerar e publicar códigos.', '#/config']);
    S.ofertas.filter(o => o.tipo === 'resgate' && AL.statusEfetivo(o) === 'ativa').forEach(o => { const p = AL.produtoPorId(o.produtoId); if (!p || p.status !== 'ativo' || p.estoque <= 0) alertas.push(['warn', `A oferta de resgate “${o.titulo || (p ? p.nome : 'produto removido')}” está indisponível (produto ${!p ? 'removido' : p.status !== 'ativo' ? 'pausado' : 'sem estoque'}).`, '#/ofertas']); });
    if (ADM.pendente()) alertas.push(['warn', 'Há alterações que ainda não foram exportadas/publicadas. Os apps públicos só mudam depois da publicação.', '#/publicar']);
    const card = (n, t, cls, href) => `<a class="stat ${cls || ''}" href="${href || '#'}"><div class="n">${n}</div><div class="t">${t}</div></a>`;
    const html = `${pageHead('Resumo operacional')}
      <div class="stats">${card(pend, 'Resgates pendentes', pend ? 'warn' : '', '#/resgates')}${card(anAtivos, 'Anúncios ativos', '', '#/publicidade')}${card(disp.length, 'Produtos disponíveis', '', '#/produtos')}
        ${card(esg.length + ' / ' + baixo.length, 'Esgotados / estoque baixo', esg.length ? 'err' : '', '#/produtos')}${card(venc.length, 'Campanhas vencendo (7 dias)', venc.length ? 'warn' : '', '#/publicidade')}${card(ADM.pendente() ? 'Sim' : 'Não', 'Alterações pendentes de exportação', ADM.pendente() ? 'warn' : 'ok', '#/publicar')}</div>
      <section class="blk"><h3>Ações rápidas</h3><div class="row wrap mt"><button class="btn" data-q="prod">${AL.ico('plus')} Adicionar produto</button><button class="btn soft" data-q="anu">${AL.ico('megaphone')} Criar anúncio</button><button class="btn soft" data-q="ofe">${AL.ico('gift')} Criar oferta</button><button class="btn soft" data-q="val">${AL.ico('check')} Validar resgate</button><a class="btn gold" href="#/publicar">${AL.ico('upload')} Exportar atualização</a></div></section>
      <section class="blk"><h3>Alertas</h3><div class="col mt">${alertas.length ? alertas.map(a => `<a class="notice ${a[0] === 'err' ? 'err' : 'warn'}" href="${a[2]}" style="color:inherit">${AL.ico('alert')}<span>${E(a[1])}</span></a>`).join('') : `<div class="notice ok">${AL.ico('check')}<span>Tudo certo por aqui. Nenhum alerta no momento.</span></div>`}</div></section>
      <p class="small muted mt2">Os números acima vêm somente do conteúdo e dos registros deste navegador. Não há métricas de visitantes, cliques, impressões ou faturamento, porque os apps não têm servidor para coletá-las.</p>`;
    return { html, after(b) { b.addEventListener('click', e => { const q = e.target.closest('[data-q]'); if (!q) return; ({ prod: () => ADM.formProduto(), anu: () => ADM.formAnuncio(), ofe: () => ADM.formOferta(), val: () => ADM.formValidar() })[q.dataset.q](); }); } };
  };
  function codigosDisponiveis() { const usados = new Set(ADM.R.map(r => AL.normCodigo(r.codigoValidacao))); return ADM.S.codigosValidacao.filter(c => c.ativo !== false && !usados.has(AL.normCodigo(c.codigo))).length; }
  ADM.codigosDisponiveis = codigosDisponiveis;

  /* ---------- Produtos ---------- */
  ADM.V.produtos = function () {
    const u = ADM.ui.prod, S = ADM.S;
    const cnt = { todos: S.produtos.length, ativos: S.produtos.filter(p => p.status === 'ativo').length, pausados: S.produtos.filter(p => p.status === 'pausado').length, esgotados: S.produtos.filter(p => Number(p.estoque) <= 0).length };
    const html = `${pageHead('Produtos', `<button class="btn" id="p-novo">${AL.ico('plus')} Novo produto</button>`)}
      <div class="searchbox">${AL.ico('search')}<input class="inp" id="p-q" placeholder="Buscar por nome, estabelecimento ou código" value="${E(u.q)}" aria-label="Buscar produtos"></div>
      <div id="p-chips" class="mt">${chipsF([['todos', 'Todos', cnt.todos], ['ativo', 'Ativos', cnt.ativos], ['pausado', 'Pausados', cnt.pausados], ['esgotado', 'Esgotados', cnt.esgotados]], u.f, 'pf')}</div>
      <div class="small muted" id="p-n"></div><div class="col mt" id="p-list"></div>`;
    return {
      html,
      after(b) {
        const draw = () => {
          const n = AL.norm(u.q);
          const l = S.produtos.filter(p => (u.f === 'todos' || (u.f === 'ativo' && p.status === 'ativo') || (u.f === 'pausado' && p.status === 'pausado') || (u.f === 'esgotado' && Number(p.estoque) <= 0)) &&
            (!n || [p.nome, p.estabelecimento, p.codigo].some(x => AL.norm(x).includes(n))));
          const disp = S.produtos.filter(AL.produtoDisponivel).length;
          b.querySelector('#p-n').textContent = `${S.produtos.length} ${S.produtos.length === 1 ? 'produto' : 'produtos'} · ${disp} disponíveis${l.length !== S.produtos.length ? ` · exibindo ${l.length}` : ''}`;
          b.querySelector('#p-list').innerHTML = l.length ? l.map(p => `<div class="arow"><div class="thumb"><img src="${E(AL.mediaUrl(p.imagem) || AL.PH)}" alt=""></div>
            <div class="grow"><div class="row wrap" style="gap:6px"><b>${E(p.nome)}</b>${p.status === 'ativo' ? '<span class="badge ok">Ativo</span>' : '<span class="badge warn">Pausado</span>'}${Number(p.estoque) <= 0 ? '<span class="badge err">Esgotado</span>' : Number(p.estoque) <= ADM.LIMITE_BAIXO ? '<span class="badge warn">Estoque baixo</span>' : ''}</div>
              <div class="small muted">${E(p.estabelecimento)} · <code>${E(p.codigo)}</code>${p.categoriaId ? ' · ' + E(AL.categoriaNome(p.categoriaId) || 'categoria removida') : ''}</div>
              <div class="small"><span class="gold">${AL.ehReais(p) ? E(AL.brl(p.precoReais)) + '</span> <span class="badge mut">Compra em R$</span>' : AL.acessosTxt(p.precoAcessos) + '</span>'} · estoque ${AL.int(p.estoque)}</div></div>
            <div class="acts-r"><button class="btn sm soft" data-a="ed" data-id="${p.id}">${AL.ico('edit')} Editar</button><button class="btn sm ghost" data-a="ps" data-id="${p.id}">${p.status === 'ativo' ? 'Pausar' : 'Reativar'}</button><button class="btn sm ghost" data-a="rm" data-id="${p.id}" aria-label="Excluir ${E(p.nome)}">${AL.ico('trash')}</button></div></div>`).join('')
            : (S.produtos.length ? AL.estadoHtml('🔎', 'Nenhum produto encontrado', 'Ajuste a busca ou o filtro.') : AL.estadoHtml('📦', 'Nenhum produto cadastrado', 'Toque em “Novo produto” para começar.'));
        };
        b.querySelector('#p-q').addEventListener('input', e => { u.q = e.target.value; draw(); });
        b.querySelector('#p-novo').onclick = () => ADM.formProduto();
        b.addEventListener('click', async e => {
          const f = e.target.closest('[data-pf]'); if (f) { u.f = f.dataset.pf; ADM.render(); return; }
          const a = e.target.closest('[data-a]'); if (!a) return; const p = S.produtos.find(x => x.id === a.dataset.id); if (!p) return;
          if (a.dataset.a === 'ed') ADM.formProduto(p.id);
          if (a.dataset.a === 'ps') { p.status = p.status === 'ativo' ? 'pausado' : 'ativo'; ADM.salvar(); AL.toast(p.status === 'ativo' ? 'Produto reativado' : 'Produto pausado: não aparece ao público', 'ok'); ADM.render(); }
          if (a.dataset.a === 'rm') {
            const of = S.ofertas.filter(o => o.tipo === 'resgate' && o.produtoId === p.id);
            const ok = await AL.confirm({ titulo: 'Excluir produto?', perigo: true, ok: 'Excluir produto', corpo: `<p>Você vai excluir <b>${E(p.nome)}</b> (código <b>${E(p.codigo)}</b>).</p><p class="small muted">O código ${E(p.codigo)} nunca será reutilizado para outro produto.${of.length ? ` ${of.length} oferta(s) de resgate ligada(s) a este produto também serão removidas.` : ''}</p>` });
            if (!ok) return; S.produtos = S.produtos.filter(x => x.id !== p.id); S.ofertas = S.ofertas.filter(o => !(o.tipo === 'resgate' && o.produtoId === p.id)); ADM.salvar(); AL.toast('Produto excluído', 'ok'); ADM.render();
          }
        });
        draw();
      }
    };
  };
  ADM.formProduto = function (id) {
    const S = ADM.S, p = id ? S.produtos.find(x => x.id === id) : null;
    const catOpts = [['', 'Sem categoria']].concat(S.categorias.map(c => [c.id, c.nome + (c.ativa === false ? ' (desativada)' : '')]));
    const sh = AL.sheet({
      titulo: p ? 'Editar produto' : 'Novo produto', largo: true, fixo: true, semFoco: true,
      html: `<div id="pf">${ADM.campoImagem('p-img', p && p.imagem, { max: 1200, prefixo: 'prod', dica: 'Foto do produto (galeria ou câmera). É reduzida e otimizada automaticamente.' })}
        ${ADM.campo('p-nome', 'Nome do produto', p && p.nome, { req: 1 })}${ADM.campo('p-desc', 'Descrição', p && p.descricao, { area: 1 })}${ADM.campo('p-est', 'Estabelecimento', p && p.estabelecimento, { req: 1 })}
        <label class="f" for="p-cat">Categoria (opcional)</label><select class="inp" id="p-cat">${ADM.opts(catOpts, p ? p.categoriaId || '' : '')}</select>
        <label class="f" for="p-moeda">Como este produto é vendido?</label><select class="inp" id="p-moeda">${ADM.opts([['acessos', 'Em Acessos (resgate pelo app Acessos)'], ['reais', 'Em Reais, R$ (compra pelo WhatsApp)']], AL.ehReais(p) ? 'reais' : 'acessos')}</select>
        <div class="hint" id="p-moeda-h"></div>
        <div class="row" style="gap:12px"><div class="grow"><div id="g-pac" class="${AL.ehReais(p) ? 'hidden' : ''}">${ADM.campo('p-preco', 'Preço em Acessos', p && !AL.ehReais(p) ? p.precoAcessos : '', { req: 1, tipo: 'number', min: 1, step: 1, inputmode: 'numeric' })}</div>
          <div id="g-prs" class="${AL.ehReais(p) ? '' : 'hidden'}">${ADM.campo('p-reais', 'Preço em Reais (R$)', p && AL.ehReais(p) ? String(p.precoReais).replace('.', ',') : '', { req: 1, inputmode: 'decimal', ph: 'Ex.: 12,50' })}</div></div><div class="grow">${ADM.campo('p-estq', 'Estoque', p ? p.estoque : 1, { req: 1, tipo: 'number', min: 0, step: 1, inputmode: 'numeric' })}</div></div>
        <label class="f">Código do produto</label><div class="codebox"><code>${p ? E(p.codigo) : 'Gerado automaticamente ao salvar'}</code></div><div class="hint">O código é permanente: não muda ao editar nem é reutilizado depois de excluir.</div>
        <label class="f" for="p-st">Status</label><select class="inp" id="p-st">${ADM.opts([['ativo', 'Ativo (visível ao público)'], ['pausado', 'Pausado (oculto)']], p ? p.status : 'ativo')}</select>
        <div class="acts"><button class="btn ghost" id="p-cancel">Cancelar</button><button class="btn" id="p-save">Salvar produto</button></div></div>`,
      onMount(el, close) {
        ADM.ligarImagens(el); el.querySelector('#p-cancel').onclick = () => close(null);
        const selM = el.querySelector('#p-moeda');
        const moedaUi = () => {
          const r = selM.value === 'reais';
          el.querySelector('#g-pac').classList.toggle('hidden', r); el.querySelector('#g-prs').classList.toggle('hidden', !r);
          el.querySelector('#p-moeda-h').textContent = r ? 'O cliente verá o preço em R$ e um botão “Comprar pelo WhatsApp”. Não usa nem desconta Acessos.' : 'O cliente resgata com o código no app Acessos, usando o saldo de Acessos.';
        };
        selM.onchange = moedaUi; moedaUi();
        el.querySelector('#p-save').onclick = () => {
          const reais = selM.value === 'reais';
          const nome = ADM.v(el, 'p-nome'), est = ADM.v(el, 'p-est'), preco = ADM.num(ADM.v(el, 'p-preco')), precoR = ADM.num(ADM.v(el, 'p-reais')), estq = ADM.num(ADM.v(el, 'p-estq'));
          let ok = true;
          ok = ADM.erro(el, 'p-nome', nome ? '' : 'Informe o nome.') && ok; ok = ADM.erro(el, 'p-est', est ? '' : 'Informe o estabelecimento.') && ok;
          if (reais) {
            ok = ADM.erro(el, 'p-reais', precoR > 0 && Math.round(precoR * 100) / 100 === precoR ? '' : 'Informe o preço em reais, maior que zero e com até 2 casas decimais (ex.: 12,50).') && ok;
            if (ok && p && !AL.ehReais(p) && S.ofertas.some(o => o.tipo === 'resgate' && o.produtoId === p.id)) { AL.toast('Este produto está em uma oferta de resgate (que usa Acessos). Exclua ou altere a oferta antes de vender em Reais.', 'err'); return; }
          } else ok = ADM.erro(el, 'p-preco', Number.isInteger(preco) && preco >= 1 ? '' : 'Informe um preço inteiro, de 1 Acesso ou mais.') && ok;
          ok = ADM.erro(el, 'p-estq', Number.isInteger(estq) && estq >= 0 ? '' : 'Informe o estoque (número inteiro, 0 ou mais).') && ok;
          if (!ok) return;
          const dados = { nome, descricao: ADM.v(el, 'p-desc'), estabelecimento: est, categoriaId: ADM.v(el, 'p-cat'), moeda: reais ? 'reais' : 'acessos', precoAcessos: reais ? 0 : preco, precoReais: reais ? precoR : null, estoque: estq, status: ADM.v(el, 'p-st'), imagem: ADM.valImagem(el, 'p-img') };
          if (p) Object.assign(p, dados);
          else {
            let n = Math.max(Number(S.contadorProdutos) || 0, ...S.produtos.map(x => parseInt(String(x.codigo).replace(/\D/g, ''), 10) || 0)) + 1;
            S.contadorProdutos = n; S.produtos.push(Object.assign({ id: AL.rid('p'), codigo: 'PRD-' + String(n).padStart(4, '0'), criadoEm: new Date().toISOString() }, dados));
          }
          ADM.salvar(); close(true); AL.toast(p ? 'Produto atualizado' : 'Produto criado', 'ok'); ADM.render();
        };
      }
    });
    return sh;
  };

  /* ---------- Categorias ---------- */
  ADM.V.categorias = function () {
    const S = ADM.S;
    const html = `${pageHead('Categorias', `<button class="btn" id="c-novo">${AL.ico('plus')} Nova categoria</button>`)}
      <p class="small muted mb">A categoria “Todos” sempre existe nos apps. Arraste pelo ícone ⋮⋮ (ou use as setas) para definir a ordem. Desativar oculta a categoria do público; excluir mantém os produtos, que passam a ficar sem categoria.</p>
      <div class="col" id="catlist">${S.categorias.length ? S.categorias.map((c, i) => {
        const n = S.produtos.filter(p => p.categoriaId === c.id).length;
        return `<div class="arow catrow" data-id="${c.id}"><button class="grip" aria-label="Arrastar para reordenar" title="Arraste para reordenar">${AL.ico('grip')}</button>
          <div class="thumb sm">${c.imagem ? `<img src="${E(AL.mediaUrl(c.imagem))}" alt="">` : `<span style="font-size:1.4rem">${E(c.icone || '🏷️')}</span>`}</div>
          <div class="grow"><b>${E(c.nome)}</b> ${c.ativa === false ? '<span class="badge warn">Desativada</span>' : '<span class="badge ok">Ativa</span>'}<div class="small muted">${n} ${n === 1 ? 'produto' : 'produtos'}</div></div>
          <div class="acts-r"><button class="btn sm ghost" data-a="up" data-id="${c.id}" aria-label="Mover para cima" ${i === 0 ? 'disabled' : ''}>${AL.ico('up')}</button><button class="btn sm ghost" data-a="dn" data-id="${c.id}" aria-label="Mover para baixo" ${i === S.categorias.length - 1 ? 'disabled' : ''}>${AL.ico('down')}</button>
          <button class="btn sm soft" data-a="ed" data-id="${c.id}">${AL.ico('edit')} Editar</button><button class="btn sm ghost" data-a="tg" data-id="${c.id}">${c.ativa === false ? 'Ativar' : 'Desativar'}</button><button class="btn sm ghost" data-a="rm" data-id="${c.id}" aria-label="Excluir ${E(c.nome)}">${AL.ico('trash')}</button></div></div>`;
      }).join('') : AL.estadoHtml('🏷️', 'Nenhuma categoria', 'Crie categorias para organizar produtos e ofertas.')}</div>`;
    return {
      html,
      after(b) {
        b.querySelector('#c-novo').onclick = () => ADM.formCategoria();
        const list = b.querySelector('#catlist');
        list.addEventListener('pointerdown', e => {
          const g = e.target.closest('.grip'); if (!g) return; e.preventDefault();
          const row = g.closest('.catrow'); row.classList.add('dragging');
          /* ouvintes no document: não dependem de pointer capture (que o navegador pode soltar) */
          const mover = ev => { const rows = [...list.querySelectorAll('.catrow:not(.dragging)')]; let alvo = null; for (const r of rows) { const bb = r.getBoundingClientRect(); if (ev.clientY < bb.top + bb.height / 2) { alvo = r; break; } } if (alvo) list.insertBefore(row, alvo); else list.appendChild(row); };
          const fim = () => {
            document.removeEventListener('pointermove', mover); document.removeEventListener('pointerup', fim); document.removeEventListener('pointercancel', fim); row.classList.remove('dragging');
            const ids = [...list.querySelectorAll('.catrow')].map(r => r.dataset.id); S.categorias.sort((x, y) => ids.indexOf(x.id) - ids.indexOf(y.id)); ADM.salvar(); ADM.render();
          };
          document.addEventListener('pointermove', mover); document.addEventListener('pointerup', fim); document.addEventListener('pointercancel', fim);
        });
        b.addEventListener('click', async e => {
          const a = e.target.closest('[data-a]'); if (!a) return; const i = S.categorias.findIndex(x => x.id === a.dataset.id); if (i < 0) return; const c = S.categorias[i];
          if (a.dataset.a === 'ed') ADM.formCategoria(c.id);
          if (a.dataset.a === 'up' && i > 0) { S.categorias.splice(i - 1, 0, S.categorias.splice(i, 1)[0]); ADM.salvar(); ADM.render(); }
          if (a.dataset.a === 'dn' && i < S.categorias.length - 1) { S.categorias.splice(i + 1, 0, S.categorias.splice(i, 1)[0]); ADM.salvar(); ADM.render(); }
          if (a.dataset.a === 'tg') { c.ativa = c.ativa === false; ADM.salvar(); AL.toast(c.ativa ? 'Categoria ativada' : 'Categoria desativada: oculta ao público', 'ok'); ADM.render(); }
          if (a.dataset.a === 'rm') {
            const n = S.produtos.filter(p => p.categoriaId === c.id).length;
            const ok = await AL.confirm({ titulo: 'Excluir categoria?', perigo: true, ok: 'Excluir categoria', corpo: `<p>Excluir <b>${E(c.nome)}</b>?</p><p class="small muted">${n ? `${n} produto(s) NÃO serão excluídos: ficam sem categoria e continuam aparecendo em “Todos”.` : 'Nenhum produto usa esta categoria.'}</p>` });
            if (!ok) return; S.categorias.splice(i, 1); S.produtos.forEach(p => { if (p.categoriaId === c.id) p.categoriaId = ''; }); S.ofertas.forEach(o => { if (o.categoriaId === c.id) o.categoriaId = ''; });
            ADM.salvar(); AL.toast('Categoria excluída. Produtos mantidos.', 'ok'); ADM.render();
          }
        });
      }
    };
  };
  ADM.formCategoria = function (id) {
    const S = ADM.S, c = id ? S.categorias.find(x => x.id === id) : null;
    AL.sheet({
      titulo: c ? 'Editar categoria' : 'Nova categoria', fixo: true, semFoco: true,
      html: `${ADM.campo('c-nome', 'Nome', c && c.nome, { req: 1 })}${ADM.campo('c-ico', 'Ícone (emoji ou símbolo)', c ? c.icone : '🏷️', { dica: 'Exemplos: 🍔 🥤 💊 🎬. Se enviar uma imagem abaixo, ela é usada no lugar.' })}
        <label class="f">Imagem (opcional)</label>${ADM.campoImagem('c-img', c && c.imagem, { max: 256, png: true, prefixo: 'cat' })}
        <label class="switch mt"><input type="checkbox" id="c-ativa" ${!c || c.ativa !== false ? 'checked' : ''}><span>Categoria ativa (visível ao público)</span></label>
        <div class="acts"><button class="btn ghost" id="c-cancel">Cancelar</button><button class="btn" id="c-save">Salvar</button></div>`,
      onMount(el, close) {
        ADM.ligarImagens(el); el.querySelector('#c-cancel').onclick = () => close(null);
        el.querySelector('#c-save').onclick = () => {
          const nome = ADM.v(el, 'c-nome'); if (!ADM.erro(el, 'c-nome', nome ? (S.categorias.some(x => x.id !== (c && c.id) && AL.norm(x.nome) === AL.norm(nome)) ? 'Já existe uma categoria com esse nome.' : '') : 'Informe o nome.')) return;
          const d = { nome, icone: ADM.v(el, 'c-ico') || '🏷️', imagem: ADM.valImagem(el, 'c-img'), ativa: ADM.v(el, 'c-ativa') };
          if (c) Object.assign(c, d); else S.categorias.push(Object.assign({ id: AL.rid('c') }, d));
          ADM.salvar(); close(true); AL.toast('Categoria salva', 'ok'); ADM.render();
        };
      }
    });
  };
})();
