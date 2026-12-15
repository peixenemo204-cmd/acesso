/* Webapp Loja — catálogo, busca, categorias, detalhes e ofertas. Não desconta Acessos:
   o resgate acontece somente no Webapp Acessos. */
(function () {
  'use strict';
  const AL = window.AL, P = AL.pub, E = AL.esc;
  const ctx = {
    app: 'loja',
    resgatarHref: cod => '../acessos/#/resgatar?codigo=' + encodeURIComponent(cod),
    produtoHref: p => '#/produto/' + encodeURIComponent(p.id),
    produtoCta: 'Ver produto',
    adOfertas: 'L3'
  };

  /* ---------- busca ---------- */
  function buscar(lista, q) {
    const n = AL.norm(q); if (!n) return lista;
    return lista.filter(p => [p.nome, p.estabelecimento, AL.categoriaNome(p.categoriaId), p.codigo, p.descricao].some(x => AL.norm(x).includes(n)) || AL.normCodigo(p.codigo).toLowerCase().includes(AL.normCodigo(q).toLowerCase()) && AL.normCodigo(q).length > 1);
  }
  const semResultado = 'Não encontramos esse produto. Tente pesquisar por outro nome ou confira as categorias disponíveis.';
  function searchBox(id, valor) {
    return `<div class="searchbox">${AL.ico('search')}<input class="inp" id="${id}" type="search" inputmode="search" placeholder="Buscar produto, loja ou código" value="${E(valor || '')}" autocomplete="off" aria-label="Buscar produtos"><button class="clr ${valor ? '' : 'hidden'}" type="button" aria-label="Limpar busca">${AL.ico('x')}</button></div>`;
  }
  function bindSearch(root, id, onInput) {
    const i = root.querySelector('#' + id), c = i.parentNode.querySelector('.clr');
    i.addEventListener('input', () => { c.classList.toggle('hidden', !i.value); onInput(i.value); });
    c.addEventListener('click', () => { i.value = ''; c.classList.add('hidden'); onInput(''); i.focus(); });
    return i;
  }
  const chipsCat = ativo => P.chips([{ id: 'todos', nome: 'Todos' }].concat(AL.categoriasAtivas().map(c => ({ id: c.id, nome: c.nome }))), ativo, 'cat');

  /* ---------- Home ---------- */
  function inicio() {
    const sp = AL.ads.sponsor('loja'), dest = AL.ofertasDestaque('loja');
    const supers = AL.ofertasPublicas().filter(v => v.o.superOferta).slice(0, 6);
    const prods = AL.produtosPublicos().filter(AL.produtoDisponivel).slice(0, 6);
    const cats = AL.categoriasAtivas();
    const secoes = `
      ${P.notasAtalho('loja')}
      ${cats.length ? `<div class="chips" aria-label="Categorias">${cats.map(c => `<a class="chip" href="#/catalogo?cat=${encodeURIComponent(c.id)}">${E(c.icone || '')} ${E(c.nome)}</a>`).join('')}</div>` : ''}
      ${sp ? `<section class="blk">${AL.sponsorHtml(sp)}</section>` : ''}
      ${dest.length ? `<section class="blk"><div class="blk-h"><h2>Destaques</h2><a href="#/ofertas">Ver ofertas</a></div><div class="carousel">${dest.map(v => `<div>${P.ofertaCard(v)}</div>`).join('')}</div></section>` : ''}
      ${AL.slotBlock('L3')}
      <section class="blk"><div class="blk-h"><h2>Produtos em destaque</h2><a href="#/catalogo">Ver tudo</a></div>
        ${prods.length ? `<div class="grid">${prods.map(P.produtoCard).join('')}</div>` : AL.estadoHtml('📦', 'Nenhum produto disponível', 'Novos produtos serão cadastrados em breve.')}</section>
      ${supers.length ? `<section class="blk"><div class="blk-h"><h2>Super ofertas</h2><a href="#/ofertas">Ver todas</a></div><div class="carousel">${supers.map(v => `<div>${P.ofertaCard(v)}</div>`).join('')}</div></section>` : ''}`;
    const html = `${AL.topbarHtml({ titulo: 'Loja', sub: AL.cfg().cidade, semSaldo: true })}
      <div class="saldo-card mini"><div><div class="lbl">Seu saldo</div><div class="val" style="margin-top:2px"><span class="coin sm"></span><span class="num" data-saldo>${AL.int(AL.user.get().saldo)}</span><span class="un">Acessos</span></div></div><a class="btn sm gold" href="#/carteira">Ver carteira</a></div>
      <div class="mt">${searchBox('hs', '')}</div>
      <div id="home-body">${secoes}</div>`;
    return {
      html, nav: 'inicio',
      after(root) {
        const body = root.querySelector('#home-body');
        bindSearch(root, 'hs', q => {
          if (!q.trim()) { body.innerHTML = secoes; return; }
          const r = buscar(AL.produtosPublicos(), q);
          body.innerHTML = r.length ? `<section class="blk"><div class="blk-h"><h2>Resultados</h2><span class="small muted">${r.length}</span></div><div class="grid">${r.map(P.produtoCard).join('')}</div></section>`
            : `<section class="blk">${AL.estadoHtml('🔎', 'Nenhum resultado', semResultado)}${chipsCat('x').replace(/data-cat/g, 'data-go')}</section>`;
        });
        root.addEventListener('click', e => { const g = e.target.closest('[data-go]'); if (g) location.hash = '#/catalogo?cat=' + encodeURIComponent(g.dataset.go === 'todos' ? '' : g.dataset.go); });
      }
    };
  }

  /* ---------- Catálogo ---------- */
  const cs = { q: '', cat: 'todos', ordem: 'relevancia', soDisp: false, forma: 'todas' };
  function catalogo(rt) {
    if (rt.query.cat !== undefined) cs.cat = rt.query.cat || 'todos';
    if (rt.query.q !== undefined) cs.q = rt.query.q;
    if (cs.cat !== 'todos' && !AL.categoriasAtivas().some(c => c.id === cs.cat)) cs.cat = 'todos';
    const total = AL.produtosPublicos().length;
    const html = `${AL.topbarHtml({ titulo: 'Catálogo', sub: AL.cfg().cidade, semSaldo: true })}
      <div class="mt">${searchBox('cq', cs.q)}</div><div id="c-chips"></div>
      <div class="row between wrap" style="gap:8px"><select class="inp" id="c-ord" style="width:auto;min-height:38px;padding:6px 10px" aria-label="Ordenar">
        <option value="relevancia">Relevância</option><option value="menor">Menor preço</option><option value="maior">Maior preço</option><option value="recentes">Mais recentes</option></select>
        <select class="inp" id="c-forma" style="width:auto;min-height:38px;padding:6px 10px" aria-label="Forma de pagamento"><option value="todas">Acessos e Reais</option><option value="acessos">Só em Acessos</option><option value="reais">Só em Reais (R$)</option></select>
        <label class="switch small"><input type="checkbox" id="c-disp"><span>Somente disponíveis</span></label></div>
      <div class="small muted mt" id="c-n" aria-live="polite"></div><div id="c-list" class="mt"></div>`;
    return {
      html, nav: 'inicio',
      after(root) {
        const ordSel = root.querySelector('#c-ord'), disp = root.querySelector('#c-disp'), formaSel = root.querySelector('#c-forma'); ordSel.value = cs.ordem; disp.checked = cs.soDisp; formaSel.value = cs.forma;
        let adsL2 = null;
        const draw = () => {
          root.querySelector('#c-chips').innerHTML = chipsCat(cs.cat);
          let l = AL.produtosPublicos();
          if (cs.cat !== 'todos') l = l.filter(p => p.categoriaId === cs.cat);
          l = buscar(l, cs.q);
          if (cs.forma === 'acessos') l = l.filter(p => !AL.ehReais(p)); else if (cs.forma === 'reais') l = l.filter(AL.ehReais);
          if (cs.soDisp) l = l.filter(AL.produtoDisponivel);
          const idx = new Map(AL.cat.produtos.map((p, i) => [p.id, i]));
          /* preço: produtos em Acessos primeiro, depois os em Reais; cada grupo ordenado pelo seu próprio valor */
          const gp = p => AL.ehReais(p) ? 1 : 0, vp = p => AL.ehReais(p) ? Number(p.precoReais) : Number(p.precoAcessos);
          if (cs.ordem === 'menor') l.sort((a, b) => gp(a) - gp(b) || vp(a) - vp(b));
          else if (cs.ordem === 'maior') l.sort((a, b) => gp(a) - gp(b) || vp(b) - vp(a));
          else if (cs.ordem === 'recentes') l.sort((a, b) => String(b.criadoEm || '').localeCompare(String(a.criadoEm || '')) || idx.get(b.id) - idx.get(a.id));
          root.querySelector('#c-n').textContent = l.length ? l.length + (l.length === 1 ? ' produto' : ' produtos') : '';
          const box = root.querySelector('#c-list');
          if (!l.length) {
            if (!total) { box.innerHTML = AL.estadoHtml('📦', 'Nenhum produto cadastrado', 'Novos produtos serão cadastrados em breve.'); return; }
            const fb = AL.produtosPublicos().filter(AL.produtoDisponivel).slice(0, 4);
            box.innerHTML = AL.estadoHtml('🔎', 'Nenhum resultado', semResultado, cs.q || cs.cat !== 'todos' ? '<button class="btn soft" id="c-clear">Limpar busca e filtros</button>' : '') +
              (fb.length ? `<div class="blk-h mt2"><h2>Produtos disponíveis</h2></div><div class="grid">${fb.map(P.produtoCard).join('')}</div>` : '');
            const b = box.querySelector('#c-clear'); if (b) b.onclick = () => { cs.q = ''; cs.cat = 'todos'; root.querySelector('#cq').value = ''; root.querySelector('.clr').classList.add('hidden'); draw(); };
            return;
          }
          const slots = Math.min(3, Math.floor(l.length / 6));
          if (adsL2 === null || adsL2.length < slots) adsL2 = AL.ads.pick('L2', 3);
          let h = '', k = 0;
          l.forEach((p, i) => {
            h += P.produtoCard(p);
            if ((i + 1) % 6 === 0 && k < slots && adsL2[k]) { h += `<div class="span-all adslot" data-pos="L2">${AL.adHtml(adsL2[k])}</div>`; k++; }
          });
          box.innerHTML = `<div class="grid">${h}</div>`;
        };
        bindSearch(root, 'cq', q => { cs.q = q; draw(); });
        ordSel.onchange = () => { cs.ordem = ordSel.value; draw(); };
        disp.onchange = () => { cs.soDisp = disp.checked; draw(); };
        formaSel.onchange = () => { cs.forma = formaSel.value; draw(); };
        root.addEventListener('click', e => { const c = e.target.closest('[data-cat]'); if (c) { cs.cat = c.dataset.cat; draw(); } });
        draw();
      }
    };
  }

  /* ---------- Produto ---------- */
  function compraReais(p, ok) {
    if (!ok) return '<span class="btn block disabled">Indisponível no momento</span>';
    const link = AL.waCompraLink(p);
    return `${link ? `<a class="btn gold block" href="${E(link)}" target="_blank" rel="noopener noreferrer">${AL.ico('wa')} Comprar pelo WhatsApp</a>` : `<div class="notice err">${AL.ico('alert')}<span>O número de WhatsApp do atendimento ainda não foi configurado. Tente novamente mais tarde.</span></div>`}
      <div class="notice">${AL.ico('info')}<span><b>Este produto é vendido em dinheiro (R$), não em Acessos.</b> A compra segue o mesmo caminho do resgate: você envia o pedido pelo WhatsApp e o atendimento confirma a disponibilidade e combina pagamento e entrega ou retirada. Seu saldo de Acessos não é usado.</span></div>`;
  }
  function produto(rt) {
    const p = AL.produtoPorId(rt.seg[1]);
    if (!p || p.status !== 'ativo') return { nav: 'inicio', html: `${AL.topbarHtml({ titulo: 'Produto', voltar: '#/catalogo', semSaldo: true })}${AL.estadoHtml('📦', 'Produto indisponível', 'Este produto não está disponível no momento.', '<a class="btn" href="#/catalogo">Ver catálogo</a>')}` };
    const ok = AL.produtoDisponivel(p), cat = AL.categoriaNome(p.categoriaId);
    const html = `${AL.topbarHtml({ titulo: 'Produto', voltar: '#/catalogo', semSaldo: true })}
      <div class="pdet"><div class="hero"><img src="${E(AL.mediaUrl(p.imagem) || AL.PH)}" alt="${E(p.nome)}"></div>
      <div class="col mt"><div class="row wrap">${AL.ehReais(p) ? '<span class="badge gold">Compra em R$</span>' : '<span class="badge gold">Para resgate</span>'}${cat ? `<span class="badge mut">${E(cat)}</span>` : ''}${ok ? '<span class="badge ok">Disponível</span>' : '<span class="badge err">Indisponível</span>'}</div>
        <h1>${E(p.nome)}</h1><div class="muted">${E(p.estabelecimento)}</div>
        <div class="price" style="font-size:1.6rem">${AL.ehReais(p) ? E(AL.brl(p.precoReais)) : `${AL.coinMini()} ${AL.int(p.precoAcessos)} ${AL.plural(p.precoAcessos, 'Acesso', 'Acessos')}`}</div>
        ${p.descricao ? `<div class="prose">${AL.prose(p.descricao)}</div>` : ''}
        <dl class="kv"><dt>Estoque informado</dt><dd>${ok ? AL.int(p.estoque) : 'Esgotado'}</dd></dl>
        <div><div class="small muted" style="margin-bottom:6px">Código permanente do produto</div><div class="codebox"><code>${E(p.codigo)}</code><button class="btn sm soft" data-copy="${E(p.codigo)}" data-msg="Código copiado!">${AL.ico('copy')} Copiar código</button></div></div>
        ${AL.ehReais(p) ? compraReais(p, ok) : `${ok ? `<a class="btn gold block" href="${E(ctx.resgatarHref(p.codigo))}">${AL.ico('gift')} Quero resgatar</a>` : '<span class="btn block disabled">Indisponível no momento</span>'}
        <div class="notice">${AL.ico('info')}<span>O resgate é feito no app Acessos, com o código acima. A Loja não desconta seus Acessos. O atendimento confirma a disponibilidade pelo WhatsApp.</span></div>`}
        ${AL.slot('L4', 1)}</div></div>`;
    return { html, nav: 'inicio' };
  }

  /* ---------- Carteira (somente leitura) ---------- */
  function carteira() {
    const u = AL.user.get();
    const html = `${AL.topbarHtml({ titulo: 'Carteira', sub: AL.cfg().nomePlataforma, semSaldo: true })}
      <div class="saldo-card"><div class="lbl">Seu saldo</div><div class="val"><span class="coin"></span><span class="num" data-saldo>${AL.int(u.saldo)}</span><span class="un">Acessos</span></div></div>
      <div class="card mt"><h3>Como usar</h3><div class="prose small" style="margin-top:8px">${AL.prose(AL.cfg().textos.acessos)}</div>
        <p class="small muted">A recompensa diária e os resgates acontecem no app Acessos. Aqui você apenas consulta o saldo guardado neste navegador.</p>
        <div class="row wrap mt"><a class="btn gold" href="../acessos/#/resgatar">${AL.ico('gift')} Resgatar</a><a class="btn soft" href="../acessos/#/carteira">Carteira completa</a></div></div>
      <div class="notice warn mt2">${AL.ico('alert')}<span>${E(AL.cfg().textos.armazenamentoLocal)}</span></div>`;
    return { html, nav: 'carteira' };
  }

  P.iniciar({ titulo: 'Loja', ctx, rotas: { inicio, catalogo, produto, carteira } });
})();
