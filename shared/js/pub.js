/* ==========================================================
   pub.js — telas e componentes públicos compartilhados
   entre Webapp Acessos e Webapp Loja (Ofertas, Mais, detalhes
   de oferta, cartões de produto) + inicialização dos apps.
   ========================================================== */
(function () {
  'use strict';
  const AL = window.AL, E = AL.esc;
  const P = (AL.pub = { ctx: { app: 'acessos' } });

  /* ---------- cartões ---------- */
  P.produtoCard = function (p) {
    const ok = AL.produtoDisponivel(p), href = P.ctx.produtoHref(p);
    return `<article class="pcard ${ok ? '' : 'off'}">
      <a class="im" href="${E(href)}" aria-label="${E(p.nome)}"><img src="${E(AL.mediaUrl(p.imagem) || AL.PH)}" alt="${E(p.nome)}" loading="lazy" decoding="async">
        ${ok ? '' : '<span class="ribbon badge err">Indisponível</span>'}</a>
      <div class="bd"><span class="tag">${AL.ehReais(p) ? 'Compra em R$' : 'Para resgate'}</span><div class="nm">${E(p.nome)}</div><div class="es">${E(p.estabelecimento)}</div>
        <div class="price" style="margin-top:2px">${AL.ehReais(p) ? E(AL.brl(p.precoReais)) : `${AL.coinMini()} ${AL.int(p.precoAcessos)} <span class="small" style="font-weight:600">${AL.plural(p.precoAcessos, 'Acesso', 'Acessos')}</span>`}</div>
        <a class="btn sm ${ok ? '' : 'disabled'} block" style="margin-top:8px" href="${E(href)}" ${ok ? '' : 'aria-disabled="true" tabindex="-1"'}>${E(P.ctx.produtoCta || 'Ver produto')}</a></div></article>`;
  };
  P.tipoBadge = v => v.tipo === 'resgate' ? '<span class="badge gold">Oferta de resgate</span>' : v.tipo === 'desconto' ? '<span class="badge ok">Desconto no balcão</span>' : '<span class="badge">Oferta comercial</span>';
  P.precoDesc = (v, grande) => `<div class="pr" style="${grande ? 'display:flex;gap:10px;align-items:baseline;flex-wrap:wrap' : ''}"><b ${grande ? 'class="gold" style="font-size:1.8rem"' : ''}>${E(AL.brl(v.precoDesconto))}</b><s ${grande ? 'class="muted"' : ''}>${E(AL.brl(v.precoOriginal))}</s>${v.pct ? `<span class="off">${v.pct}% OFF</span>` : ''}</div>`;
  P.ofertaCard = function (v) {
    const tipo = P.tipoBadge(v);
    let preco = '', cta = '';
    if (v.tipo === 'desconto') {
      preco = P.precoDesc(v); cta = `<a class="btn sm gold block" href="#/oferta/${encodeURIComponent(v.id)}">Ver desconto</a>`;
    } else if (v.tipo === 'resgate') {
      preco = `<div class="pr"><span class="price" style="font-size:1.1rem">${AL.coinMini()} ${AL.int(v.precoAcessos)} ${AL.plural(v.precoAcessos, 'Acesso', 'Acessos')}</span></div>`;
      cta = v.indisponivel ? '<span class="btn sm block disabled">Indisponível</span>' : `<a class="btn sm gold block" href="${E(P.ctx.resgatarHref(v.codigo))}">Quero resgatar</a>`;
    } else {
      if (v.precoPromo !== '' && v.precoPromo != null) preco = `<div class="pr"><b>${E(AL.brl(v.precoPromo))}</b>${v.precoOriginal ? `<s>${E(AL.brl(v.precoOriginal))}</s>` : ''}</div>`;
      const d = AL.dest.resolve(v.destino);
      const txt = (v.destino && v.destino.texto) || (d && d.ext ? 'Ver oferta' : 'Ver detalhes');
      cta = d && d.ext ? `<a class="btn sm block"${AL.dest.attrs(d)}>${E(txt)} ${AL.ico('ext')}</a>` : `<a class="btn sm block" href="#/oferta/${encodeURIComponent(v.id)}">${E(txt)}</a>`;
    }
    const val = AL.validadeTxt(v);
    return `<article class="ofc ${v.indisponivel ? 'off' : ''}"><a class="main" href="#/oferta/${encodeURIComponent(v.id)}">
      <div class="im"><img src="${E(AL.mediaUrl(v.imagem) || AL.PH)}" alt="${E(v.titulo)}" loading="lazy" decoding="async">${tipo}</div>
      <div class="bd"><div class="co">${E(v.empresa)}</div><div class="ti">${E(v.titulo)}</div>${preco}${val ? `<div class="va">${E(val)}</div>` : ''}</div></a><div class="ft">${cta}</div></article>`;
  };

  /* ---------- chips ---------- */
  P.chips = (itens, ativo, attr) => `<div class="chips" role="tablist">${itens.map(i => `<button class="chip ${i.id === ativo ? 'on' : ''}" role="tab" aria-selected="${i.id === ativo}" data-${attr}="${E(i.id)}">${E(i.nome)}</button>`).join('')}</div>`;

  /* ---------- Ofertas ---------- */
  const of = { cat: 'todos', tipo: 'todas' };
  P.ofertasView = function () {
    const ctx = P.ctx, todas = AL.ofertasPublicas(), dest = AL.ofertasDestaque(ctx.app);
    const cats = [{ id: 'todos', nome: 'Todos' }].concat(AL.categoriasAtivas().map(c => ({ id: c.id, nome: c.nome })));
    if (!cats.some(c => c.id === of.cat)) of.cat = 'todos';
    const tipos = [{ id: 'todas', nome: 'Todas' }, { id: 'comercial', nome: 'Comerciais' }, { id: 'resgate', nome: 'Resgate' }, { id: 'desconto', nome: 'Descontos' }];
    const html = `${AL.topbarHtml({ titulo: 'Ofertas', sub: AL.cfg().cidade })}
      <div class="page-title"><h1>Ofertas em ${E(AL.cfg().cidade)}</h1><p>Ofertas cadastradas para a plataforma. Ofertas comerciais e descontos no balcão não usam Acessos; ofertas de resgate usam.</p></div>
      <div id="of-cats"></div><div id="of-tipos"></div>
      ${dest.length ? `<section class="blk"><div class="blk-h"><h2>Em destaque</h2></div><div class="carousel">${dest.map(v => `<div>${P.ofertaCard(v)}</div>`).join('')}</div></section>` : ''}
      <section class="blk"><div class="blk-h"><h2>Ofertas disponíveis</h2><span class="small muted" id="of-n"></span></div><div id="of-list"></div></section>
      ${ctx.adOfertas ? AL.slotBlock(ctx.adOfertas) : ''}`;
    return {
      html, nav: 'ofertas',
      after(root) {
        const draw = () => {
          root.querySelector('#of-cats').innerHTML = P.chips(cats, of.cat, 'ofcat');
          root.querySelector('#of-tipos').innerHTML = P.chips(tipos, of.tipo, 'oftipo');
          const l = todas.filter(v => (of.cat === 'todos' || v.categoriaId === of.cat) && (of.tipo === 'todas' || v.tipo === of.tipo));
          root.querySelector('#of-n').textContent = l.length ? l.length + (l.length === 1 ? ' oferta' : ' ofertas') : '';
          root.querySelector('#of-list').innerHTML = l.length ? `<div class="oflist">${l.map(P.ofertaCard).join('')}</div>`
            : (todas.length ? AL.estadoHtml('🔎', 'Nenhuma oferta com esses filtros', 'Tente outra categoria ou tipo de oferta.', '<button class="btn soft" data-of-limpar>Limpar filtros</button>')
              : AL.estadoHtml('🏷️', 'Nenhuma oferta disponível no momento', 'Volte em breve para conferir as novidades.'));
        };
        root.addEventListener('click', e => {
          const a = e.target.closest('[data-ofcat]'), b = e.target.closest('[data-oftipo]'), c = e.target.closest('[data-of-limpar]');
          if (a) { of.cat = a.dataset.ofcat; draw(); } else if (b) { of.tipo = b.dataset.oftipo; draw(); } else if (c) { of.cat = 'todos'; of.tipo = 'todas'; draw(); }
        });
        draw();
      }
    };
  };

  /* ---------- Detalhe da oferta ---------- */
  P.ofertaDetalhe = function (id) {
    const o = AL.cat.ofertas.find(x => x.id === id); const v = o && AL.statusEfetivo(o) === 'ativa' ? AL.ofertaView(o) : null;
    if (!v) return { nav: 'ofertas', html: `${AL.topbarHtml({ titulo: 'Oferta', voltar: '#/ofertas' })}${AL.estadoHtml('⏳', 'Oferta indisponível', 'Esta oferta não está mais disponível ou foi encerrada.', '<a class="btn" href="#/ofertas">Ver outras ofertas</a>')}` };
    let preco = '', cta = '';
    if (v.tipo === 'desconto') {
      preco = P.precoDesc(v, true);
      const d = AL.dest.resolve(v.destino && v.destino.tipo !== 'oferta' ? v.destino : null);
      cta = '<div id="desc-cta"></div>' + (d ? `<a class="btn soft block" style="margin-top:10px"${AL.dest.attrs(d)}>${E((v.destino && v.destino.texto) || 'Como chegar')} ${AL.ico('ext')}</a>` : '');
    } else if (v.tipo === 'resgate') {
      preco = `<div class="price" style="font-size:1.5rem">${AL.coinMini()} ${AL.int(v.precoAcessos)} ${AL.plural(v.precoAcessos, 'Acesso', 'Acessos')}</div>`;
      cta = (v.indisponivel ? '<span class="btn block disabled">Indisponível no momento</span>' : `<a class="btn gold block" href="${E(P.ctx.resgatarHref(v.codigo))}">Quero resgatar</a>`) +
        (P.ctx.produtoHref && P.ctx.app === 'loja' ? `<a class="btn soft block" style="margin-top:10px" href="${E(P.ctx.produtoHref(v.produto))}">Ver produto</a>` : '');
    } else {
      if (v.precoPromo !== '' && v.precoPromo != null) preco = `<div class="pr" style="display:flex;gap:10px;align-items:baseline"><b class="gold" style="font-size:1.6rem">${E(AL.brl(v.precoPromo))}</b>${v.precoOriginal ? `<s class="muted">${E(AL.brl(v.precoOriginal))}</s>` : ''}</div>`;
      const d = AL.dest.resolve(v.destino && v.destino.tipo !== 'oferta' ? v.destino : null);
      cta = d ? `<a class="btn block"${AL.dest.attrs(d)}>${E((v.destino && v.destino.texto) || 'Ver oferta')} ${AL.ico('ext')}</a>` : '';
    }
    const html = `${AL.topbarHtml({ titulo: 'Oferta', voltar: '#/ofertas' })}
      <div class="pdet"><div class="hero"><img src="${E(AL.mediaUrl(v.imagem) || AL.PH)}" alt="${E(v.titulo)}"></div>
      <div class="col mt"><div class="row wrap">${P.tipoBadge(v)}${v.categoriaId ? `<span class="badge mut">${E(AL.categoriaNome(v.categoriaId))}</span>` : ''}</div>
      <h1>${E(v.titulo)}</h1><div class="muted">${E(v.empresa)}</div>${preco}
      ${AL.validadeTxt(v) ? `<div class="small muted">${E(AL.validadeTxt(v))}</div>` : ''}
      ${v.descricao ? `<div class="prose">${AL.prose(v.descricao)}</div>` : ''}
      ${v.condicoes ? `<div class="card"><h3 style="margin-bottom:6px">Condições</h3><div class="prose small">${AL.prose(v.condicoes)}</div></div>` : ''}
      ${v.tipo === 'desconto' ? descInfo(v) : ''}
      ${v.tipo === 'comercial' ? '<div class="notice">' + AL.ico('info') + '<span>Oferta comercial: não consome Acessos. As condições são definidas pelo anunciante.</span></div>' : ''}
      ${cta}</div></div>`;
    const after = v.tipo !== 'desconto' ? undefined : root => {
      const pintar = () => {
        const dis = AL.descDisponivel(v), box = root.querySelector('#desc-cta'); if (!box) return;
        box.innerHTML = dis.ok ? `<button class="btn gold block" id="usar-desc">${AL.ico('gift')} Usar desconto</button>` : `<div class="notice warn">${AL.ico('info')}<span>${E(dis.motivo)}</span></div><button class="btn block disabled" disabled style="margin-top:10px">Usar desconto</button>`;
        const b = root.querySelector('#usar-desc'); if (b) b.onclick = () => { const d2 = AL.descDisponivel(v); if (!d2.ok) { pintar(); return; } P.descCupom(v, pintar); };
      };
      pintar();
    };
    return { html, nav: 'ofertas', after };
  };
  function descInfo(v) {
    const q = AL.descQuandoTxt(v), usoTxt = v.limiteUso === 'dia' ? '1 vez por dia' : v.limiteUso === 'unico' ? '1 vez por cliente' : '';
    return `<div class="card"><dl class="kv"><dt>Onde</dt><dd>${E(v.empresa)}${v.endereco ? '<br><span class="small muted">' + E(v.endereco) + '</span>' : ''}</dd>${q ? `<dt>Quando vale</dt><dd>${E(q)}</dd>` : ''}${v.limiteUnidades ? `<dt>Limite</dt><dd>até ${Number(v.limiteUnidades)} ${Number(v.limiteUnidades) === 1 ? 'unidade' : 'unidades'} por cliente</dd>` : ''}${usoTxt ? `<dt>Uso do cupom</dt><dd>${usoTxt}</dd>` : ''}</dl></div>
      <div class="notice">${AL.ico('info')}<span><b>Desconto no balcão.</b> Vá até o estabelecimento, mostre o cupom desta tela ao atendente e peça o desconto. Não consome Acessos. O desconto é dado pelo próprio estabelecimento, nas condições acima.</span></div>`;
  }
  /* Cupom ao vivo: relógio com segundos e animação provam ao atendente que a tela está aberta agora (não é um print antigo). */
  P.descCupom = function (v, aoUsar) {
    const c = AL.cfg(), limitado = v.limiteUso && v.limiteUso !== 'ilimitado';
    const html = `<div class="cupom"><div class="cp-top"><span>${E(c.nomePlataforma || 'Acessos')}${c.cidade ? ' · ' + E(c.cidade) : ''}</span><span class="cp-live"><i></i>AO VIVO</span></div>
      <div class="cp-emp">${E(v.empresa)}</div><div class="cp-tit">${E(v.titulo)}</div>
      <div class="cp-pr"><s>${E(AL.brl(v.precoOriginal))}</s><b>${E(AL.brl(v.precoDesconto))}</b>${v.pct ? `<span class="cp-pct">${v.pct}% OFF</span>` : ''}</div>
      <div class="cp-rel"><div class="cp-data" id="cp-data"></div><div class="cp-hora" id="cp-hora">--:--:--</div><div class="cp-bar"><i></i></div></div>
      ${v.limiteUnidades ? `<div class="cp-i">Limite: até ${Number(v.limiteUnidades)} ${Number(v.limiteUnidades) === 1 ? 'unidade' : 'unidades'} por cliente</div>` : ''}
      ${AL.validadeTxt(v) ? `<div class="cp-i">${E(AL.validadeTxt(v))}</div>` : ''}
      <div class="cp-av">Mostre esta tela ao atendente antes de pagar. O desconto é dado pelo estabelecimento.</div>
      ${limitado ? `<button class="btn gold block" id="cp-ok">Já recebi o desconto</button><div class="small muted" style="text-align:center;margin:6px 0 10px">Toque só depois de receber o desconto: o uso fica registrado neste aparelho.</div>` : ''}
      <button class="btn ${limitado ? 'ghost' : ''} block" id="cp-x">Fechar</button></div>`;
    AL.sheet({ titulo: 'Cupom de desconto', html, semFoco: true, onMount(el, close) {
      const h = el.querySelector('#cp-hora'), dt = el.querySelector('#cp-data');
      const tick = () => { if (!el.isConnected) { clearInterval(t); return; } const d = new Date(); h.textContent = d.toLocaleTimeString('pt-BR', { hour12: false }); dt.textContent = d.toLocaleDateString('pt-BR', { weekday: 'long', day: '2-digit', month: 'long', year: 'numeric' }); };
      const t = setInterval(tick, 250); tick();
      el.querySelector('#cp-x').onclick = () => close(null);
      const ok = el.querySelector('#cp-ok');
      if (ok) ok.onclick = () => { AL.descUso.registrar(v.id); close(true); AL.toast('Uso do desconto registrado', 'ok'); if (aoUsar) aoUsar(); };
    } });
  };

  /* ---------- Mais ---------- */
  P.maisView = function () {
    const c = AL.cfg(), ctx = P.ctx;
    const wa = AL.waLink(c.whatsapp, c.mensagemPadrao);
    const it = (href, ic, t, ext) => `<a class="menu-item" href="${E(href)}"${ext ? ' target="_blank" rel="noopener noreferrer"' : ''}>${AL.ico(ic)}<span>${E(t)}</span>${AL.ico(ext ? 'ext' : 'next')}</a>`;
    const fid = AL.modoFid();
    const outro = fid ? '' : (ctx.app === 'acessos' ? it('../loja/', 'store', 'Abrir a Loja') : it('../acessos/', 'wallet', 'Abrir o app Acessos'));
    const html = `${AL.topbarHtml({ titulo: 'Mais', sub: c.nomePlataforma })}
      <div class="page-title"><h1>Mais</h1></div>
      ${AL.pwa ? AL.pwa.maisHtml() : ''}
      <div class="menu-list">
        ${ctx.app === 'acessos' ? it('#/notas', 'scan', 'Ler nota fiscal e programas') : it('../acessos/#/notas', 'scan', 'Ler nota fiscal e programas')}
        ${it('#/texto/comoFunciona', 'help', AL.TEXTOS_ROTULOS.comoFunciona)}
        ${it('#/texto/regras', 'book', AL.TEXTOS_ROTULOS.regras)}
        ${fid ? '' : it('#/texto/politicaResgate', 'gift', AL.TEXTOS_ROTULOS.politicaResgate)}
        ${fid ? '' : it('#/texto/acessos', 'info', AL.TEXTOS_ROTULOS.acessos)}
        ${it('#/texto/armazenamentoLocal', 'shield', 'Armazenamento local e limitações')}
        ${wa ? it(wa, 'wa', 'Ajuda e contato pelo WhatsApp', true) : it('#/texto/contato', 'wa', 'Ajuda e contato')}
        ${it('#/texto/sobre', 'info', AL.TEXTOS_ROTULOS.sobre)}
        ${outro}
      </div>`;
    return { html, nav: 'mais' };
  };
  P.textoView = function (chave) {
    const c = AL.cfg(); const rot = chave === 'armazenamentoLocal' ? 'Armazenamento local e limitações' : AL.TEXTOS_ROTULOS[chave];
    if (!rot) return P.maisView();
    const wa = AL.waLink(c.whatsapp, c.mensagemPadrao);
    let extra = '';
    if (chave === 'contato') extra = wa ? `<a class="btn wa block mt" href="${E(wa)}" target="_blank" rel="noopener noreferrer">${AL.ico('wa')} Falar pelo WhatsApp</a>` : '<div class="notice warn mt">' + AL.ico('alert') + '<span>O número de WhatsApp ainda não foi configurado.</span></div>';
    if (chave === 'armazenamentoLocal') extra = '<ul class="small muted" style="margin-top:14px;padding-left:1.2em"><li>O saldo não é sincronizado entre aparelhos ou navegadores.</li><li>O estoque e os pedidos não são sincronizados em tempo real: o atendimento confirma tudo manualmente pelo WhatsApp.</li><li>Dados locais podem ser alterados por quem tem acesso ao navegador; por isso a confirmação do atendimento é sempre manual.</li></ul>';
    return { nav: 'mais', html: `${AL.topbarHtml({ titulo: rot, voltar: '#/mais', semSaldo: true })}<div class="page-title"><h1>${E(rot)}</h1></div><div class="prose">${AL.prose(c.textos[chave] || '')}</div>${extra}` };
  };

  /* ---------- inicialização ---------- */
  P.iniciar = async function (cfg) {
    const root = AL.$('#app'); P.ctx = cfg.ctx; document.documentElement.lang = 'pt-BR';
    root.innerHTML = AL.carregandoHtml();
    const r = await AL.carregarCatalogo();
    if (r.ok) {
      document.title = (cfg.titulo || AL.cfg().nomePlataforma) + ' · ' + AL.cfg().nomePlataforma;
      const k = 'acessos.versaoVista', ant = AL.store.get(k, null);
      if (ant !== null && ant !== AL.cat.versao && r.origem !== 'cache-antigo') setTimeout(() => AL.toast('Catálogo atualizado', 'ok'), 600);
      AL.store.set(k, AL.cat.versao);
      if (cfg.aposCatalogo) { try { await cfg.aposCatalogo(); } catch (e) { console.error(e); } }
    }
    let ultima = null;
    async function render() {
      if (!r.ok) {
        root.innerHTML = `<div class="shell noNav">${AL.estadoHtml('📡', 'Conteúdo indisponível', 'Não foi possível carregar o catálogo agora. Verifique sua conexão e tente novamente.', '<button class="btn" id="retry">Tentar novamente</button>')}</div>`;
        const b = AL.$('#retry'); if (b) b.onclick = () => location.reload(); return;
      }
      const rt = AL.parseHash(); const nome = rt.seg[0] || 'inicio';
      let out;
      if (AL.modoFid() && cfg.ctx.app === 'loja') {
        root.innerHTML = `<div class="shell noNav">${AL.estadoHtml('🛍️', 'Loja indisponível', 'A Loja não está disponível no momento. Você pode ler notas fiscais e acompanhar seus prêmios de fidelidade no app.', '<a class="btn" href="../acessos/">Abrir o app</a>')}</div>`; return;
      }
      try {
        const fn = cfg.rotas[nome];
        out = fn ? await fn(rt) : (nome === 'oferta' ? P.ofertaDetalhe(rt.seg[1]) : nome === 'ofertas' ? P.ofertasView() : nome === 'mais' ? P.maisView() : nome === 'texto' ? P.textoView(rt.seg[1]) : await cfg.rotas.inicio(rt));
      } catch (e) {
        console.error(e);
        out = { html: AL.estadoHtml('⚠️', 'Algo deu errado', 'Não foi possível abrir esta tela.', '<a class="btn" href="#/">Voltar ao início</a>'), semNav: false, nav: 'inicio' };
      }
      root.innerHTML = `<div class="shell ${out.semNav ? 'noNav' : ''}">${out.html}</div>` + (out.semNav ? '' : AL.navHtml(cfg.ctx.app, out.nav || nome));
      const chave = location.hash.split('?')[0];
      if (chave !== ultima) { window.scrollTo(0, 0); ultima = chave; }
      AL.refreshSaldo();
      if (out.after) out.after(root);
    }
    window.addEventListener('hashchange', render);
    window.addEventListener('al:user', AL.refreshSaldo);
    if (r.ok) { try { if (AL.pwa) AL.pwa.iniciar(cfg.ctx.app); let conv = false; if (AL.convite && cfg.ctx.app === 'acessos') { const ja = new URLSearchParams(location.search).has('conv'); AL.convite.bemVindo(); conv = ja && !!document.getElementById('conv-ov'); } if (AL.popups && !conv) AL.popups.iniciar(cfg.ctx.app); } catch (e) { console.error(e); } }
    /* tocar no item da barra que já está aberto recarrega a tela (ex.: sair do "Pedido criado" para um novo resgate) */
    root.addEventListener('click', e => { const a = e.target.closest('.bnav a'); if (a && a.getAttribute('href') === location.hash) { e.preventDefault(); render(); } });
    render();
    return { render, ok: r.ok };
  };

  /* seção de produtos reutilizável (Home) */
  P.produtosHome = function (max = 6) {
    const l = AL.produtosPublicos().filter(AL.produtoDisponivel).slice(0, max);
    return l.length ? `<div class="grid">${l.map(P.produtoCard).join('')}</div>` : AL.estadoHtml('📦', 'Nenhum produto disponível', 'Novos produtos serão cadastrados em breve.');
  };
})();
