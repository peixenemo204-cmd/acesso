/* Webapp Acessos — recompensa diária, carteira, resgate e devolução */
(function () {
  'use strict';
  const AL = window.AL, P = AL.pub, E = AL.esc;
  const ctx = {
    app: 'acessos',
    resgatarHref: cod => '#/resgatar?codigo=' + encodeURIComponent(cod),
    produtoHref: p => '#/resgatar?codigo=' + encodeURIComponent(p.codigo),
    produtoCta: 'Resgatar',
    adOfertas: null
  };

  /* ---------- recompensa diária (local) ---------- */
  const fmt = (tpl, q) => String(tpl || '').replace(/\{qtd\}/g, AL.int(q)).replace(/\{acessos\}/g, AL.plural(q, 'Acesso', 'Acessos')).replace(/\{recebidos\}/g, AL.plural(q, 'recebido', 'recebidos'));
  let recompensa = { estado: 'desativada', qtd: 1, de: 0, para: 0 };
  function checarRecompensa() {
    const rc = AL.cfg().recompensa, u = AL.user.get(), h = AL.hoje();
    const q = Math.max(1, Math.floor(Number(rc.quantidade) || 1));
    recompensa.qtd = q;
    if (AL.modoFid() || !rc.ativa) { recompensa.estado = 'desativada'; return; }
    if (u.ultimaRecompensa === h) { recompensa.estado = 'ja'; return; }
    recompensa = { estado: 'recebida', qtd: q, de: u.saldo, para: u.saldo + q, pendente: true };
    u.saldo += q; u.ultimaRecompensa = h; AL.user.save(u);
  }
  function statusDiario() {
    const rc = AL.cfg().recompensa, q = recompensa.qtd;
    if (recompensa.estado === 'desativada') return `<div class="daily off"><span class="dot"></span><div><b>Recompensa diária</b><div class="small muted">A recompensa diária está indisponível no momento. Seu saldo continua guardado.</div></div></div>`;
    if (recompensa.estado === 'recebida') return `<div class="daily got"><span class="dot"></span><div><b>Recompensa de hoje recebida</b><div class="small muted">${E(fmt(rc.msgRecebida, q))} Volte amanhã para receber mais ${AL.acessosTxt(q)}.</div></div></div>`;
    return `<div class="daily got"><span class="dot"></span><div><b>Recompensa de hoje já recebida</b><div class="small muted">${E(fmt(rc.msgJaRecebida, q))}</div></div></div>`;
  }
  function saldoCard(grande = true) {
    return `<div class="saldo-card"><div class="lbl">Seu saldo</div><div class="val" data-saldo-target><span class="coin"></span><span class="num" data-saldo>${AL.int(AL.user.get().saldo)}</span><span class="un">Acessos</span></div></div>`;
  }
  /* anima a recompensa assim que a tela estiver desenhada */
  async function animarRecompensaSeNecessario() {
    if (recompensa.estado === 'ja' && !recompensa.avisou) {
      recompensa.avisou = true; AL.toast(fmt(AL.cfg().recompensa.msgJaRecebida, recompensa.qtd), 'gold', 5500); return;
    }
    if (recompensa.estado !== 'recebida' || !recompensa.pendente) return;
    recompensa.pendente = false;
    const els = AL.$$('[data-saldo]'); els.forEach(e => { e.textContent = AL.int(recompensa.de); });
    const alvo = AL.$('.saldo-card [data-saldo-target]') || AL.$('[data-saldo-target]');
    await AL.flyCoin(alvo, 'receber');
    AL.$$('[data-saldo]').forEach(e => AL.countUp(e, recompensa.de, recompensa.para, 900));
    AL.toast(fmt(AL.cfg().recompensa.msgRecebida, recompensa.qtd), 'gold', 4200);
  }

  /* ---------- Home ---------- */
  function inicio() {
    const sp = AL.ads.sponsor('acessos'), dest = AL.ofertasDestaque('acessos');
    /* sorteia até 2 anúncios distintos de uma só vez (conta a frequência uma vez cada) */
    const a2 = AL.ads.pick('A2', 2).map(a => `<section class="blk"><div class="adslot" data-pos="A2">${AL.adHtml(a)}</div></section>`);
    const html = `${AL.topbarHtml({ semSaldo: true })}
      ${AL.modoFid() ? '' : saldoCard() + statusDiario()}
      ${AL.stories ? AL.stories.carrossel() : ''}
      ${AL.atalhos ? AL.atalhos.html() : ''}
      ${AL.catInfo.origem === 'cache-antigo' ? `<div class="notice warn mt">${AL.ico('alert')}<span>Não foi possível atualizar o catálogo. Exibindo o último conteúdo salvo neste aparelho.</span></div>` : ''}
      ${sp ? `<section class="blk">${AL.sponsorHtml(sp)}</section>` : ''}
      ${a2[0] || ''}
      ${dest.length ? `<section class="blk"><div class="blk-h"><h2>Ofertas em destaque</h2><a href="#/ofertas">Ver todas</a></div><div class="carousel">${dest.map(v => `<div>${P.ofertaCard(v)}</div>`).join('')}</div></section>` : ''}
      ${AL.modoFid() ? '' : `<section class="blk"><div class="blk-h"><h2>Produtos para resgate</h2><a href="../loja/">Abrir a Loja</a></div>${P.produtosHome(4)}</section>`}
      ${a2[1] || ''}`;
    return { html, nav: 'inicio', after: root => { animarRecompensaSeNecessario(); if (AL.stories) AL.stories.ligarCarrossel(document); } };
  }

  /* ---------- Carteira ---------- */
  function carteira() {
    if (AL.modoFid()) return P.notasView(null, { meusPremios: true });
    const c = AL.cfg();
    const html = `${AL.topbarHtml({ titulo: 'Carteira', sub: c.nomePlataforma, semSaldo: true })}
      ${saldoCard()}${statusDiario()}
      ${P.notasAtalho('acessos')}
      <section class="blk card"><h3>O que são Acessos?</h3><div class="prose small" style="margin-top:8px">${AL.prose(c.textos.acessos)}</div>
        <div class="row wrap mt"><a class="btn" href="../loja/">${AL.ico('store')} Explorar a Loja</a><a class="btn gold" href="#/resgatar">${AL.ico('gift')} Resgatar produtos</a></div></section>
      ${AL.slotBlock('A3')}
      <section class="blk card" id="devol"><h3>Resgatar devolução</h3>
        <p class="small muted" style="margin-top:6px">Recebeu um código de devolução pelo WhatsApp? Informe abaixo para recuperar seus Acessos.</p>
        <label class="f" for="dv-cod">Código de devolução</label><input class="inp" id="dv-cod" placeholder="DEV-XXX-XXXXX-XXXX" autocomplete="off" autocapitalize="characters" spellcheck="false">
        <div id="dv-msg" class="mt" aria-live="polite"></div>
        <button class="btn block mt" id="dv-btn">Resgatar devolução</button></section>
      <div class="notice warn mt2">${AL.ico('alert')}<span>${E(c.textos.armazenamentoLocal)}</span></div>`;
    return {
      html, nav: 'carteira',
      after(root) {
        const inp = root.querySelector('#dv-cod'), msg = root.querySelector('#dv-msg');
        const go = async () => {
          const r = devolver(inp.value);
          if (!r.ok) { msg.innerHTML = `<div class="notice err">${AL.ico('alert')}<span>${E(r.erro)}</span></div>`; return; }
          msg.innerHTML = ''; inp.value = '';
          const els = AL.$$('[data-saldo]'); els.forEach(e => { e.textContent = AL.int(r.de); });
          await AL.flyCoin(root.querySelector('.saldo-card [data-saldo-target]'), 'devolver');
          els.forEach(e => AL.countUp(e, r.de, r.para, 800));
          AL.toast('+' + AL.int(r.valor) + ' ' + AL.plural(r.valor, 'Acesso devolvido', 'Acessos devolvidos') + '!', 'gold', 4500);
          msg.innerHTML = `<div class="notice ok">${AL.ico('check')}<span>+${AL.int(r.valor)} ${AL.plural(r.valor, 'Acesso devolvido', 'Acessos devolvidos')}! Seu saldo agora é de ${AL.acessosTxt(r.para)}.</span></div>`;
        };
        root.querySelector('#dv-btn').onclick = go;
        inp.addEventListener('keydown', e => { if (e.key === 'Enter') go(); });
      }
    };
  }
  function devolver(texto) {
    const seg = AL.cfg().segredoCodigos;
    if (!String(texto || '').trim()) return { ok: false, erro: 'Digite o código de devolução.' };
    if (!seg) return { ok: false, erro: 'Devoluções indisponíveis no momento. Fale com o atendimento pelo WhatsApp.' };
    const v = AL.devol.validar(seg, texto);
    if (!v.ok) return { ok: false, erro: 'Código de devolução inválido. Confira o código e tente novamente.' };
    if ((AL.cat.codigosDevolucaoCancelados || []).some(c => AL.normCodigo(c) === v.norm)) return { ok: false, erro: 'Este código de devolução foi cancelado. Fale com o atendimento pelo WhatsApp.' };
    const u = AL.user.get();
    if (u.devolucoesUsadas.includes(v.norm)) return { ok: false, erro: 'Este código de devolução já foi utilizado neste aparelho.' };
    const de = u.saldo; u.saldo += v.valor; u.devolucoesUsadas.push(v.norm);
    const ped = u.pedidos.find(p => p.id === v.pedido); if (ped) ped.estado = 'devolvido';
    AL.user.save(u);
    return { ok: true, valor: v.valor, de, para: u.saldo };
  }

  /* ---------- Resgatar ---------- */
  function mensagemWhatsApp(p) {
    return `${AL.cfg().mensagemPadrao || 'Olá!'}\n\n*Resgate de Acessos*\nProduto: ${p.produtoNome}\nCódigo do produto: ${p.produtoCodigo}\nValor: ${AL.int(p.custo)} ${AL.plural(p.custo, 'Acesso', 'Acessos')}\nPedido: ${p.id}\nCódigo de validação: ${p.codigoValidacao}`;
  }
  function criarPedido(prod) {
    const u = AL.user.get(), c = AL.cfg();
    if (!(Number(prod.estoque) > 0) || prod.status !== 'ativo') return { ok: false, erro: 'Este produto está indisponível no momento.' };
    if (u.saldo < prod.precoAcessos) return { ok: false, erro: 'Saldo insuficiente.' };
    const usados = new Set(u.validacoesUsadas.map(AL.normCodigo));
    const cv = (AL.cat.codigosValidacao || []).find(x => x.ativo !== false && !usados.has(AL.normCodigo(x.codigo)));
    if (!cv) return { ok: false, erro: 'Os resgates estão temporariamente indisponíveis. Fale com o atendimento pelo WhatsApp. Seu saldo não foi alterado.' };
    let n, id; do { n = 100000 + Math.floor(Math.random() * 899999); id = AL.pedidoId(n); } while (u.pedidos.some(p => p.id === id));
    const ped = { id, produtoCodigo: prod.codigo, produtoNome: prod.nome, custo: prod.precoAcessos, codigoValidacao: cv.codigo, criadoEm: new Date().toISOString(), estado: 'enviado' };
    u.saldo -= prod.precoAcessos; u.validacoesUsadas.push(cv.codigo); u.pedidos.unshift(ped); AL.user.save(u);
    return { ok: true, pedido: ped };
  }
  function resgatar(rt) {
    if (AL.modoFid()) { location.hash = '#/'; return inicio(); }
    const html = `${AL.topbarHtml({ titulo: 'Resgatar', sub: 'Use seus Acessos' })}<div id="rg"></div>
      ${AL.slotBlock('A4')}`;
    return {
      html, nav: 'carteira',
      after(root) {
        const box = root.querySelector('#rg'); let codigo = rt.query.codigo || '';
        const notaLim = `<div class="notice mt">${AL.ico('info')}<span>O estoque não é reservado automaticamente. O atendimento confirma a disponibilidade e combina a entrega ou retirada pelo WhatsApp.</span></div>`;
        function form(erro, prod, extra) {
          const u = AL.user.get();
          box.innerHTML = `<div class="page-title"><h1>Resgatar produto</h1><p>Informe o código do produto, que você encontra na Loja.</p></div>
            <label class="f" for="rg-cod">Código do produto</label>
            <div class="row"><input class="inp grow" id="rg-cod" placeholder="Ex.: PRD-0001" autocomplete="off" autocapitalize="characters" spellcheck="false" value="${E(codigo)}"><button class="btn" id="rg-go">Consultar</button></div>
            <div class="small muted mt">Seu saldo: <b class="gold">${AL.acessosTxt(u.saldo)}</b></div>
            ${erro ? `<div class="notice err mt" role="alert">${AL.ico('alert')}<span>${E(erro)}</span></div>` : ''}
            ${prod ? detalhe(prod) : ''}${extra || ''}${notaLim}${pedidosRecentes()}`;
          const inp = box.querySelector('#rg-cod');
          const consultar = () => { codigo = inp.value; consulta(); };
          box.querySelector('#rg-go').onclick = consultar;
          inp.addEventListener('keydown', e => { if (e.key === 'Enter') consultar(); });
          const bt = box.querySelector('#rg-confirm'); if (bt) bt.onclick = () => confirmar(prod);
        }
        function detalheReais(p) {
          const link = AL.waCompraLink(p);
          return `<article class="card mt glow"><div class="row" style="align-items:flex-start"><div style="width:88px;height:88px;border-radius:14px;overflow:hidden;flex:none;background:var(--card2)"><img src="${E(AL.mediaUrl(p.imagem) || AL.PH)}" alt="${E(p.nome)}" style="width:100%;height:100%;object-fit:cover"></div>
            <div class="grow"><h2>${E(p.nome)}</h2><div class="small muted">${E(p.estabelecimento)}</div><div class="price mt" style="font-size:1.2rem">${E(AL.brl(p.precoReais))}</div></div></div>
            <dl class="kv mt"><dt>Código</dt><dd>${E(p.codigo)}</dd><dt>Forma de compra</dt><dd>Dinheiro (R$)</dd></dl>
            <div class="notice warn mt">${AL.ico('info')}<span><b>Este produto é vendido em dinheiro, não em Acessos.</b> Seu saldo não será usado nem descontado. Para comprar, envie o pedido pelo WhatsApp: o atendimento confirma a disponibilidade e combina pagamento e entrega ou retirada.</span></div>
            ${link ? `<a class="btn gold block mt" href="${E(link)}" target="_blank" rel="noopener noreferrer">${AL.ico('wa')} Comprar pelo WhatsApp</a>` : `<div class="notice err mt">${AL.ico('alert')}<span>O número de WhatsApp do atendimento ainda não foi configurado.</span></div>`}</article>`;
        }
        function detalhe(p) {
          if (AL.ehReais(p)) return detalheReais(p);
          const u = AL.user.get(), apos = u.saldo - p.precoAcessos, falta = p.precoAcessos - u.saldo;
          return `<article class="card mt glow"><div class="row" style="align-items:flex-start"><div style="width:88px;height:88px;border-radius:14px;overflow:hidden;flex:none;background:var(--card2)"><img src="${E(AL.mediaUrl(p.imagem) || AL.PH)}" alt="${E(p.nome)}" style="width:100%;height:100%;object-fit:cover"></div>
            <div class="grow"><h2>${E(p.nome)}</h2><div class="small muted">${E(p.estabelecimento)}</div><div class="price mt" style="font-size:1.2rem">${AL.coinMini()} ${AL.int(p.precoAcessos)} ${AL.plural(p.precoAcessos, 'Acesso', 'Acessos')}</div></div></div>
            ${p.descricao ? `<p class="small muted mt">${E(p.descricao)}</p>` : ''}
            <dl class="kv mt"><dt>Código</dt><dd>${E(p.codigo)}</dd><dt>Estoque informado</dt><dd>${AL.int(p.estoque)}</dd><dt>Seu saldo</dt><dd class="gold">${AL.acessosTxt(u.saldo)}</dd><dt>Saldo após o resgate</dt><dd class="${apos < 0 ? 'err' : ''}">${apos < 0 ? '—' : AL.acessosTxt(apos)}</dd></dl>
            ${falta > 0 ? `<div class="notice err mt" role="alert">${AL.ico('alert')}<span>Saldo insuficiente. Você tem ${AL.acessosTxt(u.saldo)} e este produto custa ${AL.acessosTxt(p.precoAcessos)}. Faltam ${AL.acessosTxt(falta)}.</span></div>` : ''}
            <button class="btn gold block mt" id="rg-confirm" ${falta > 0 ? 'disabled' : ''}>Resgatar agora</button></article>`;
        }
        function consulta() {
          const q = AL.normCodigo(codigo);
          if (!q) { form('Digite o código do produto.'); return; }
          const p = AL.produtoPorCodigo(codigo);
          if (!p) { form('Código de produto não encontrado. Confira o código e tente novamente.'); return; }
          if (p.status !== 'ativo' || !(Number(p.estoque) > 0)) { form('Este produto está indisponível no momento.'); return; }
          form(null, p);
        }
        async function confirmar(p) {
          const u = AL.user.get(), apos = u.saldo - p.precoAcessos;
          if (apos < 0) { form('Saldo insuficiente.', p); return; }
          const ok = await AL.confirm({
            titulo: 'Confirmar resgate?', ok: 'Confirmar resgate', ouro: true,
            corpo: `<p><b>${E(p.nome)}</b><br><span class="muted">${E(p.estabelecimento)}</span></p><dl class="kv"><dt>Custo</dt><dd class="gold">${AL.acessosTxt(p.precoAcessos)}</dd><dt>Saldo atual</dt><dd>${AL.acessosTxt(u.saldo)}</dd><dt>Saldo após o resgate</dt><dd>${AL.acessosTxt(apos)}</dd></dl><p class="small muted mt">Seus Acessos só são descontados agora, ao confirmar.</p>`
          });
          if (!ok) return;
          const r = criarPedido(AL.produtoPorCodigo(p.codigo) || p);
          if (!r.ok) { form(r.erro, r.erro === 'Saldo insuficiente.' ? p : null); AL.refreshSaldo(); return; }
          sucesso(r.pedido);
        }
        function linksPedido(ped) {
          const msg = mensagemWhatsApp(ped), link = AL.waLink(AL.cfg().whatsapp, msg);
          return { msg, link };
        }
        function sucesso(ped) {
          const { msg, link } = linksPedido(ped);
          box.innerHTML = `<div class="page-title"><h1>Pedido criado!</h1><p>Seu saldo foi atualizado para <b class="gold">${AL.acessosTxt(AL.user.get().saldo)}</b>.</p></div>
            <div class="card glow"><dl class="kv"><dt>Pedido</dt><dd>${E(ped.id)}</dd><dt>Produto</dt><dd>${E(ped.produtoNome)}</dd><dt>Código do produto</dt><dd>${E(ped.produtoCodigo)}</dd><dt>Custo</dt><dd class="gold">${AL.acessosTxt(ped.custo)}</dd><dt>Código de validação</dt><dd>${E(ped.codigoValidacao)}</dd></dl></div>
            <div class="notice warn mt">${AL.ico('alert')}<span><b>Falta só um passo:</b> envie estes dados pelo WhatsApp. O atendimento confere o pedido e combina a entrega ou retirada. Enquanto isso, o pedido ainda não está confirmado.</span></div>
            ${link ? `<a class="btn wa block mt" id="wa-open" href="${E(link)}" target="_blank" rel="noopener noreferrer">${AL.ico('wa')} Enviar pelo WhatsApp</a>` : `<div class="notice err mt">${AL.ico('alert')}<span>O número de WhatsApp do atendimento ainda não foi configurado. Copie a mensagem abaixo e envie ao atendimento.</span></div>`}
            <button class="btn soft block mt" id="cp-msg">${AL.ico('copy')} Copiar mensagem</button>
            <a class="btn ghost block mt" href="#/resgatar" id="novo">Fazer outro resgate</a>
            <p class="small muted mt">Se o pedido for recusado, você receberá um código de devolução pelo WhatsApp e poderá resgatá-lo na Carteira.</p>`;
          box.querySelector('#cp-msg').onclick = () => AL.copy(msg, 'Mensagem copiada!');
          box.querySelector('#novo').onclick = e => { e.preventDefault(); codigo = ''; form(); };
          const w = box.querySelector('#wa-open'); if (w) w.addEventListener('click', () => { setTimeout(() => { if (document.visibilityState === 'visible') { /* não detectável com segurança */ } }, 0); });
          window.scrollTo(0, 0); AL.refreshSaldo();
        }
        function pedidosRecentes() {
          const l = AL.user.get().pedidos.slice(0, 5); if (!l.length) return '';
          return `<section class="blk"><h3>Seus pedidos neste aparelho</h3><div class="col mt">${l.map(p => {
            const { link } = linksPedido(p);
            return `<div class="card"><div class="row between"><b>${E(p.id)}</b><span class="badge ${p.estado === 'devolvido' ? 'ok' : 'warn'}">${p.estado === 'devolvido' ? 'Devolvido' : 'Aguardando confirmação'}</span></div>
              <div class="small muted">${E(p.produtoNome)} · ${AL.acessosTxt(p.custo)} · ${E(AL.fmtDataHora(p.criadoEm))}</div>
              <div class="row wrap" style="margin-top:8px">${link ? `<a class="btn sm wa" href="${E(link)}" target="_blank" rel="noopener noreferrer">${AL.ico('wa')} Reenviar</a>` : ''}<button class="btn sm soft" data-copy="${E(linksPedido(p).msg)}" data-msg="Mensagem copiada!">${AL.ico('copy')} Copiar mensagem</button></div></div>`;
          }).join('')}</div><p class="tiny muted mt">O estado é apenas informativo: o atendimento confirma cada pedido manualmente.</p></section>`;
        }
        if (codigo) consulta(); else form();
      }
    };
  }

  P.iniciar({
    titulo: 'Acessos', ctx,
    aposCatalogo: () => { checarRecompensa(); },
    rotas: { inicio, carteira, resgatar, notas: P.notasView, indicar: () => AL.convite.view() }
  });
})();
