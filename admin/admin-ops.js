/* admin-ops.js — resgates/validação/devoluções, configurações, exportação e backup */
(function () {
  'use strict';
  const AL = window.AL, ADM = window.ADM, E = AL.esc;
  ADM.ui.res = { f: 'pendente', q: '' }; ADM.ui.cod = { q: '' };
  const MOTIVOS = [['Produto indisponível', 'Produto indisponível'], ['Código inválido', 'Código inválido'], ['Pedido duplicado', 'Pedido duplicado'], ['Solicitação irregular', 'Solicitação irregular'], ['Outro', 'Outro']];
  const ROTULO = { pendente: ['warn', 'Pendente'], aprovado: ['ok', 'Aprovado'], rejeitado: ['err', 'Rejeitado'] };
  const nPedido = id => parseInt(String(id).replace(/\D/g, ''), 10) || 0;
  const codUsado = cv => ADM.R.find(r => AL.normCodigo(r.codigoValidacao) === AL.normCodigo(cv));
  const devAtiva = r => (r.devolucoes || []).find(d => d.estado !== 'cancelada') || null;
  const devBadge = d => d ? `<span class="badge ${{ gerada: 'warn', utilizada: 'ok', cancelada: 'err' }[d.estado]}">${{ gerada: 'Gerada', utilizada: 'Utilizada', cancelada: 'Cancelada' }[d.estado]}</span>` : '';

  /* ---------- Resgates ---------- */
  ADM.V.resgates = function () {
    const u = ADM.ui.res, R = ADM.R;
    const cnt = f => f === 'todas' ? R.length : R.filter(r => r.estado === f).length;
    const html = `${ADM.pageHead('Resgates', `<button class="btn" id="r-val">${AL.ico('check')} Validar resgate</button>`)}
      <div class="notice mb">${AL.ico('info')}<span>Os pedidos chegam pelo WhatsApp. Cole a mensagem do cliente em “Validar resgate”: o código é conferido na lista autorizada e o pedido é registrado aqui. Este painel não altera saldo nem estoque dos clientes.</span></div>
      <div class="searchbox">${AL.ico('search')}<input class="inp" id="r-q" placeholder="Buscar por ID do pedido ou código de validação" value="${E(u.q)}" aria-label="Buscar resgates"></div>
      <div class="mt">${ADM.chipsF([['pendente', 'Pendentes', cnt('pendente')], ['aprovado', 'Aprovados', cnt('aprovado')], ['rejeitado', 'Rejeitados', cnt('rejeitado')], ['todas', 'Todas', cnt('todas')]], u.f, 'rf')}</div><div class="col mt" id="r-list"></div>`;
    return {
      html,
      after(b) {
        const draw = () => {
          const q = AL.normCodigo(u.q);
          const l = R.filter(r => (u.f === 'todas' || r.estado === u.f) && (!q || AL.normCodigo(r.id).includes(q) || AL.normCodigo(r.codigoValidacao).includes(q))).sort((a, c) => String(c.criadoEm).localeCompare(String(a.criadoEm)));
          b.querySelector('#r-list').innerHTML = l.length ? l.map(r => `<div class="arow"><div class="grow"><div class="row wrap" style="gap:6px"><b>${E(r.id)}</b><span class="badge ${ROTULO[r.estado][0]}">${ROTULO[r.estado][1]}</span>${devBadge(devAtiva(r))}</div>
            <div class="small">${E(r.produtoNome)} · <code>${E(r.produtoCodigo)}</code> · <span class="gold">${AL.acessosTxt(r.custo)}</span></div><div class="small muted">Validação: ${E(r.codigoValidacao)} · registrado em ${E(AL.fmtDataHora(r.criadoEm))}</div></div>
            <div class="acts-r"><button class="btn sm soft" data-a="ab" data-id="${E(r.id)}">Abrir</button></div></div>`).join('')
            : AL.estadoHtml('📥', u.q ? 'Nada encontrado' : 'Nenhum registro neste filtro', u.q ? 'Confira o ID ou o código.' : 'Use “Validar resgate” quando um cliente enviar um pedido.');
        };
        b.querySelector('#r-q').addEventListener('input', e => { u.q = e.target.value; draw(); });
        b.querySelector('#r-val').onclick = () => ADM.formValidar();
        b.addEventListener('click', e => { const f = e.target.closest('[data-rf]'); if (f) { u.f = f.dataset.rf; ADM.render(); return; } const a = e.target.closest('[data-a="ab"]'); if (a) ADM.abrirResgate(a.dataset.id); });
        draw();
      }
    };
  };

  /* leitura da mensagem do WhatsApp enviada pelo app */
  function lerMensagem(t) {
    const g = re => { const m = re.exec(t); return m ? m[1].trim() : ''; };
    return { pedido: (/PED[-\s]?(\d{6})/i.exec(t) || [])[1] || '', validacao: g(/c[óo]digo de valida[çc][ãa]o\s*:\s*\*?([A-Z0-9-]+)/i), produto: g(/c[óo]digo do produto\s*:\s*\*?([A-Z0-9-]+)/i), custo: g(/valor\s*:\s*(\d+)/i) };
  }
  ADM.formValidar = function () {
    AL.sheet({
      titulo: 'Validar resgate', largo: true, fixo: true, semFoco: true,
      html: `<div><p class="small muted">Cole a mensagem enviada pelo cliente ou preencha os campos manualmente.</p>
        ${ADM.campo('v-msg', 'Mensagem do WhatsApp (opcional)', '', { area: 1, rows: 4, ph: 'Cole aqui a mensagem do cliente' })}
        <div class="row" style="gap:12px"><div class="grow">${ADM.campo('v-ped', 'ID do pedido', '', { req: 1, ph: 'PED-123456' })}</div><div class="grow">${ADM.campo('v-cv', 'Código de validação', '', { req: 1, ph: 'XXXX-XXXX' })}</div></div>
        <div class="row" style="gap:12px"><div class="grow">${ADM.campo('v-prod', 'Código do produto', '', { req: 1, ph: 'PRD-0001' })}</div><div class="grow">${ADM.campo('v-custo', 'Custo informado (Acessos)', '', { tipo: 'number', min: 1, step: 1, dica: 'Opcional: usa o preço do cadastro se vazio.' })}</div></div>
        <div id="v-res" class="mt" aria-live="polite"></div><div class="acts"><button class="btn ghost" id="v-cancel">Fechar</button><button class="btn" id="v-go">Validar</button></div></div>`,
      onMount(el, close) {
        el.querySelector('#v-cancel').onclick = () => close();
        el.querySelector('#v-msg').addEventListener('input', e => { const m = lerMensagem(e.target.value); if (m.pedido) el.querySelector('#v-ped').value = 'PED-' + m.pedido; if (m.validacao) el.querySelector('#v-cv').value = m.validacao; if (m.produto) el.querySelector('#v-prod').value = m.produto; if (m.custo) el.querySelector('#v-custo').value = m.custo; });
        el.querySelector('#v-go').onclick = () => {
          const res = el.querySelector('#v-res'); let ok = true;
          const pm = /^PED-?(\d{6})$/i.exec(ADM.v(el, 'v-ped').replace(/\s/g, '')), cv = ADM.v(el, 'v-cv'), pc = ADM.v(el, 'v-prod');
          ok = ADM.erro(el, 'v-ped', pm ? '' : 'Use o formato PED-123456.') && ok; ok = ADM.erro(el, 'v-cv', cv ? '' : 'Informe o código de validação.') && ok; ok = ADM.erro(el, 'v-prod', pc ? '' : 'Informe o código do produto.') && ok;
          if (!ok) return;
          const id = 'PED-' + pm[1], auth = ADM.S.codigosValidacao.find(c => AL.normCodigo(c.codigo) === AL.normCodigo(cv));
          const bad = m => { res.innerHTML = `<div class="notice err" role="alert">${AL.ico('alert')}<span>${m}</span></div>`; };
          if (!auth) return bad('Código de validação <b>não reconhecido</b>. Este pedido não pode ser aprovado por este código.');
          if (auth.ativo === false) return bad('Este código de validação está <b>desativado</b>. Não aprove este pedido.');
          const usado = codUsado(auth.codigo);
          if (usado) { res.innerHTML = `<div class="notice err" role="alert">${AL.ico('alert')}<span>Este código <b>já foi utilizado</b> no pedido ${E(usado.id)} (${ROTULO[usado.estado][1]}). Não aprove um segundo pedido com o mesmo código.</span></div><button class="btn soft mt" id="v-open">Abrir ${E(usado.id)}</button>`; el.querySelector('#v-open').onclick = () => { close(); ADM.abrirResgate(usado.id); }; return; }
          const dup = ADM.R.find(r => r.id === id); if (dup) return bad(`Já existe um registro para o pedido ${E(id)} com outro código de validação. Confira com o cliente.`);
          const p = AL.produtoPorCodigo(pc); if (!p) return bad('Código de produto <b>não encontrado</b> no catálogo atual.');
          const custoMsg = ADM.num(ADM.v(el, 'v-custo'), NaN); const custo = isNaN(custoMsg) ? p.precoAcessos : custoMsg;
          const div = []; if (!isNaN(custoMsg) && custoMsg !== p.precoAcessos) div.push(`Custo informado (${custoMsg}) diferente do preço atual do cadastro (${p.precoAcessos}).`);
          if (p.status !== 'ativo') div.push('O produto está pausado.'); if (p.estoque <= 0) div.push('O produto está sem estoque no cadastro.');
          const rec = { id, codigoValidacao: auth.codigo, produtoCodigo: p.codigo, produtoNome: p.nome, custo, estado: 'pendente', criadoEm: new Date().toISOString(), avisos: div, devolucoes: [] };
          ADM.R.unshift(rec); ADM.salvar(); ADM.ui.res.f = 'pendente';
          res.innerHTML = `<div class="notice ok">${AL.ico('check')}<span><b>Código válido.</b> Pedido registrado como pendente.</span></div><div class="card mt"><dl class="kv"><dt>Pedido</dt><dd>${E(id)}</dd><dt>Produto</dt><dd>${E(p.nome)}</dd><dt>Código do produto</dt><dd>${E(p.codigo)}</dd><dt>Custo</dt><dd class="gold">${AL.acessosTxt(custo)}</dd></dl>${div.length ? `<div class="notice warn mt">${AL.ico('alert')}<span>${div.map(E).join('<br>')}</span></div>` : ''}</div><button class="btn gold block mt" id="v-dec">Aprovar ou rejeitar agora</button>`;
          el.querySelector('#v-dec').onclick = () => { close(); ADM.abrirResgate(id); }; ADM.render();
        };
      }
    });
  };

  ADM.abrirResgate = function (id) {
    const r = ADM.R.find(x => x.id === id); if (!r) return;
    const d = devAtiva(r), todasCanc = (r.devolucoes || []).length && !d;
    const msgDev = dv => `Olá! Seu pedido ${r.id} (${r.produtoNome}) não pôde ser confirmado${r.motivo ? ' (' + r.motivo + ')' : ''}.\nPara recuperar seus ${dv.valor} ${AL.plural(dv.valor, 'Acesso', 'Acessos')}, abra o app Acessos > Carteira > Resgatar devolução e informe o código:\n${dv.codigo}`;
    const sh = AL.sheet({
      titulo: 'Pedido ' + r.id, largo: true, fixo: false, semFoco: true,
      html: `<div><div class="row wrap" style="gap:6px;margin-bottom:10px"><span class="badge ${ROTULO[r.estado][0]}">${ROTULO[r.estado][1]}</span>${devBadge(d)}</div>
        <dl class="kv"><dt>Produto</dt><dd>${E(r.produtoNome)}</dd><dt>Código do produto</dt><dd>${E(r.produtoCodigo)}</dd><dt>Custo</dt><dd class="gold">${AL.acessosTxt(r.custo)}</dd><dt>Código de validação</dt><dd>${E(r.codigoValidacao)}</dd><dt>Registrado em</dt><dd>${E(AL.fmtDataHora(r.criadoEm))}</dd>${r.decididoEm ? `<dt>Decidido em</dt><dd>${E(AL.fmtDataHora(r.decididoEm))}</dd>` : ''}${r.motivo ? `<dt>Motivo</dt><dd>${E(r.motivo)}</dd>` : ''}</dl>
        ${(r.avisos || []).length && r.estado === 'pendente' ? `<div class="notice warn mt">${AL.ico('alert')}<span>${r.avisos.map(E).join('<br>')}</span></div>` : ''}
        ${r.obs ? `<p class="small muted mt">Observação: ${E(r.obs)}</p>` : ''}
        ${r.estado === 'pendente' ? `<div class="acts"><button class="btn danger" id="x-rej">Rejeitar</button><button class="btn gold" id="x-apr">Aprovar resgate</button></div>` : ''}
        ${r.estado === 'aprovado' ? `<div class="notice ok mt">${AL.ico('check')}<span>Aprovado. Separe/reserve o produto e combine a entrega ou retirada com o cliente pelo WhatsApp. A reserva é manual: nada é sincronizado. Se necessário, atualize o estoque no cadastro do produto.</span></div>` : ''}
        ${r.estado === 'rejeitado' ? devolucaoHtml(r, d, todasCanc) : ''}
        <div class="acts"><button class="btn ghost" id="x-fechar">Fechar</button></div></div>`,
      onMount(el, close) {
        el.querySelector('#x-fechar').onclick = () => close();
        const apr = el.querySelector('#x-apr'), rej = el.querySelector('#x-rej');
        if (apr) apr.onclick = async () => {
          if (!(await AL.confirm({ titulo: 'Aprovar resgate?', ouro: true, ok: 'Aprovar', corpo: `<p>Aprovar o pedido <b>${E(r.id)}</b> (${E(r.produtoNome)}, ${AL.acessosTxt(r.custo)})?</p><p class="small muted">Isso só registra a aprovação neste painel. Combine a entrega ou retirada pelo WhatsApp.</p>` }))) return;
          r.estado = 'aprovado'; r.decididoEm = new Date().toISOString(); ADM.salvar(); close(); AL.toast('Resgate aprovado. Combine a entrega pelo WhatsApp.', 'ok'); ADM.render(); ADM.abrirResgate(id);
        };
        if (rej) rej.onclick = () => { close(); formRejeitar(r); };
        const cp = el.querySelector('[data-cp]'); if (cp) cp.onclick = () => AL.copy(cp.dataset.cp, 'Código copiado!');
        const cm = el.querySelector('#x-cmsg'); if (cm && d) cm.onclick = () => AL.copy(msgDev(d), 'Mensagem copiada!');
        const wa = el.querySelector('#x-wa'); if (wa && d) wa.href = 'https://wa.me/?text=' + encodeURIComponent(msgDev(d));
        const can = el.querySelector('#x-canc'); if (can) can.onclick = () => cancelarDev(r, d, close);
        const uti = el.querySelector('#x-uti'); if (uti) uti.onclick = async () => { if (!(await AL.confirm({ titulo: 'Marcar como utilizada?', ok: 'Marcar', corpo: '<p>Use apenas se o cliente confirmou que recuperou os Acessos. O painel não vê o saldo do cliente.</p>' }))) return; d.estado = 'utilizada'; ADM.salvar(); close(); ADM.render(); ADM.abrirResgate(id); };
        const nov = el.querySelector('#x-nova'); if (nov) nov.onclick = () => { gerarDev(r); close(); ADM.render(); ADM.abrirResgate(id); };
      }
    });
    return sh;
  };
  function devolucaoHtml(r, d, todasCanc) {
    if (!d) return `<div class="notice warn mt">${AL.ico('alert')}<span>${todasCanc ? 'O código de devolução anterior foi cancelado.' : 'Nenhum código de devolução gerado.'}</span></div><button class="btn mt" id="x-nova">Gerar novo código de devolução</button>`;
    const sem = ADM.S.config.segredoCodigos !== ADM.meta.segredoExportado;
    return `<h3 class="mt2">Código de devolução</h3><div class="codebox mt"><code>${E(d.codigo)}</code><button class="btn sm soft" data-cp="${E(d.codigo)}">${AL.ico('copy')} Copiar</button></div>
      <div class="small muted mt">${AL.acessosTxt(d.valor)} · ${devBadge(d)} · gerado em ${E(AL.fmtDataHora(d.geradoEm))}</div>
      ${sem ? `<div class="notice warn mt">${AL.ico('alert')}<span>Os apps ainda não conhecem este painel. <b>Exporte e publique a atualização</b> antes de enviar o código ao cliente.</span></div>` : ''}
      ${d.estado === 'gerada' ? `<p class="small muted mt">Envie o código ao cliente pelo WhatsApp. Ele resgata em <b>Carteira → Resgatar devolução</b>. O painel não altera o saldo do cliente.</p><div class="row wrap mt"><a class="btn wa sm" id="x-wa" target="_blank" rel="noopener noreferrer">${AL.ico('wa')} Abrir WhatsApp com mensagem</a><button class="btn sm soft" id="x-cmsg">${AL.ico('copy')} Copiar mensagem</button><button class="btn sm ghost" id="x-uti">Marcar como utilizada</button><button class="btn sm ghost" id="x-canc">Cancelar código</button></div>` : ''}
      <div class="notice mt">${AL.ico('info')}<span>Sem servidor, o código pode ser reutilizado em outro aparelho ou com dados locais alterados. Não há garantia de uso único global.</span></div>`;
  }
  function gerarDev(r) {
    r.devolucoes = r.devolucoes || []; const seg = ADM.S.config.segredoCodigos;
    const dv = { codigo: AL.devol.gerar(seg, r.custo, nPedido(r.id), r.devolucoes.length), valor: r.custo, estado: 'gerada', geradoEm: new Date().toISOString() };
    r.devolucoes.push(dv); ADM.salvar(); return dv;
  }
  async function cancelarDev(r, d, close) {
    if (!(await AL.confirm({ titulo: 'Cancelar código de devolução?', perigo: true, ok: 'Cancelar código', corpo: `<p>O código <b>${E(d.codigo)}</b> deixará de ser aceito pelos apps <b>após você exportar e publicar a atualização</b>.</p><p class="small muted">Se o cliente já resgatou antes, o saldo dele não é alterado.</p>` }))) return;
    d.estado = 'cancelada'; const l = ADM.S.codigosDevolucaoCancelados; if (!l.includes(d.codigo)) l.push(d.codigo); ADM.salvar(); if (close) close(); AL.toast('Código cancelado. Publique a atualização para valer nos apps.', 'ok'); ADM.render(); ADM.abrirResgate(r.id);
  }
  function formRejeitar(r) {
    AL.sheet({
      titulo: 'Rejeitar ' + r.id, fixo: true, semFoco: true,
      html: `<div><label class="f" for="j-mot">Motivo</label><select class="inp" id="j-mot">${ADM.opts(MOTIVOS, 'Produto indisponível')}</select>${ADM.campo('j-obs', 'Observação (obrigatória se “Outro”)', '', { area: 1 })}
        <div class="notice mt">${AL.ico('info')}<span>Ao rejeitar, será gerado um <b>código de devolução</b> de ${AL.acessosTxt(r.custo)}. Você o envia ao cliente pelo WhatsApp; ele recupera os Acessos na Carteira do app.</span></div>
        <div class="acts"><button class="btn ghost" id="j-c">Voltar</button><button class="btn danger" id="j-ok">Rejeitar pedido</button></div></div>`,
      onMount(el, close) {
        el.querySelector('#j-c').onclick = () => { close(); ADM.abrirResgate(r.id); };
        el.querySelector('#j-ok').onclick = async () => {
          const mot = ADM.v(el, 'j-mot'), obs = ADM.v(el, 'j-obs'); if (!ADM.erro(el, 'j-obs', mot === 'Outro' && !obs ? 'Descreva o motivo.' : '')) return;
          if (!(await AL.confirm({ titulo: 'Confirmar rejeição?', perigo: true, ok: 'Rejeitar e gerar código', corpo: `<p>Rejeitar <b>${E(r.id)}</b> (${E(mot)}) e gerar código de devolução de ${AL.acessosTxt(r.custo)}?</p>` }))) return;
          r.estado = 'rejeitado'; r.motivo = mot; r.obs = obs; r.decididoEm = new Date().toISOString(); gerarDev(r); close(); AL.toast('Pedido rejeitado. Envie o código de devolução ao cliente.', 'ok'); ADM.render(); ADM.abrirResgate(r.id);
        };
      }
    });
  }

  /* ---------- Configurações ---------- */
  ADM.V.config = function () {
    const S = ADM.S, c = S.config, rc = c.recompensa, nt = c.notas, pw = c.pwa, pp = c.popups;
    const bloco = (id, t, corpo, nota) => `<section class="card blk" id="${id}"><h3>${t}</h3>${nota ? `<p class="small muted">${nota}</p>` : ''}${corpo}</section>`;
    const usados = new Set(ADM.R.map(r => AL.normCodigo(r.codigoValidacao)));
    const stCod = k => k.ativo === false ? 'des' : (usados.has(AL.normCodigo(k.codigo)) ? 'uso' : 'disp');
    const html = `${ADM.pageHead('Configurações')}
      <div class="notice mb">${AL.ico('info')}<span>As alterações ficam salvas neste navegador e só chegam aos apps depois de <a href="#/publicar">exportar e publicar a atualização</a>.</span></div>
      ${bloco('cf-fid', 'Modo notas e fidelidade', `<label class="switch mt"><input type="checkbox" id="fid-ativo" ${c.modoFidelidade ? 'checked' : ''}><span><b>Ligar o modo notas e fidelidade</b></span></label>
        <div class="notice mt">${AL.ico('info')}<span><b>Ligado:</b> o cliente só vê notas fiscais, programas de fidelidade (aba “Meus prêmios”), ofertas comerciais e descontos no balcão, convite, stories e avisos. Ficam ocultos: a Loja (o endereço mostra “Loja indisponível”), os Acessos, o saldo, a recompensa diária, os resgates, os produtos e as ofertas de resgate, e as notas deixam de dar Acessos.<br><b>Desligado:</b> tudo volta ao normal. Nada é apagado, nem o saldo que o cliente já tem.</span></div>
        <button class="btn mt" id="fid-save">Salvar modo</button>`, 'Chave geral. Depois de salvar, exporte e publique a atualização para valer nos apps.')}
      ${bloco('cf-ger', 'Gerais', `${ADM.campo('g-nome', 'Nome da plataforma', c.nomePlataforma, { req: 1 })}${ADM.campo('g-cid', 'Cidade', c.cidade)}<label class="f">Logo</label>${ADM.campoImagem('g-logo', c.logo, { max: 512, png: true, prefixo: 'logo', dica: 'Quadrada funciona melhor.' })}<button class="btn mt" id="g-save">Salvar</button>`)}
      ${bloco('cf-rec', 'Recompensa diária', `<label class="switch mt"><input type="checkbox" id="r-ativa" ${rc.ativa ? 'checked' : ''}><span>Recompensa diária ativa</span></label>${ADM.campo('r-qtd', 'Quantidade de Acessos por dia', rc.quantidade, { tipo: 'number', min: 1, step: 1 })}${ADM.campo('r-m1', 'Mensagem de recompensa recebida', rc.msgRecebida)}${ADM.campo('r-m2', 'Mensagem de “já recebeu hoje”', rc.msgJaRecebida, { area: 1 })}<div class="hint">Use {qtd}, {acessos} e {recebidos}. Ex.: “+{qtd} {acessos} {recebidos}!” vira “+1 Acesso recebido!”.</div><button class="btn mt" id="r-save">Salvar</button>`, 'A recompensa é local e automática, uma vez por dia no aparelho. Não há sequência nem perda de saldo. Pode ser burlada alterando data ou armazenamento do navegador.')}
      ${bloco('cf-nf', 'Notas fiscais (QR code)', `<label class="switch mt"><input type="checkbox" id="n-ativa" ${nt.ativa ? 'checked' : ''}><span>Leitura de notas fiscais ativa</span></label><label class="switch mt"><input type="checkbox" id="n-festa" ${nt.festa !== false ? 'checked' : ''}><span>Animação de festa (confete) quando a nota é validada</span></label>${ADM.campo('n-ac', 'Acessos por nota (padrão)', nt.acessosPorNota, { tipo: 'number', min: 0, step: 1, dica: 'Valor fixo por nota, pois o QR code não informa o valor da compra. Cada comércio pode ter um valor próprio. 0 = a nota só conta para o programa do comércio.' })}${ADM.campo('n-ld', 'Limite de notas por dia (por aparelho)', nt.limiteDia, { tipo: 'number', min: 0, step: 1, dica: '0 = sem limite.' })}<label class="switch mt"><input type="checkbox" id="n-mes" ${nt.soMesAtual ? 'checked' : ''}><span>Aceitar só notas emitidas no mês atual</span></label><button class="btn mt" id="n-save">Salvar</button>`, 'Os comércios parceiros e seus programas ficam em <a href="#/comercios">Comércios e notas</a>. A recompensa diária continua funcionando junto: desative-a acima se quiser só notas.')}
      ${bloco('cf-app', 'Aplicativo no celular e avisos em tela', `<label class="switch mt"><input type="checkbox" id="ap-ativo" ${pw.ativo ? 'checked' : ''}><span>Mostrar botão flutuante “Instalar app”</span></label>${ADM.campo('ap-txt', 'Texto do botão', pw.texto, { dica: 'Ex.: Instalar app' })}${ADM.campo('ap-dias', 'Dias sem mostrar depois que o cliente dispensa o botão', pw.diasSemMostrar, { tipo: 'number', min: 0, step: 1 })}<label class="switch mt"><input type="checkbox" id="ap-pop" ${pp.ativo ? 'checked' : ''}><span>Avisos em tela ativos</span></label>${ADM.campo('ap-atr', 'Segundos até o aviso aparecer (0 a 30)', pp.atrasoSeg, { tipo: 'number', min: 0, step: 1 })}<button class="btn mt" id="ap-save">Salvar</button>`, 'O nome e o ícone do app instalado vêm do Nome da plataforma e da Logo, definidos acima. Eles vão no ZIP da próxima atualização exportada. No iPhone não existe instalação por botão: o botão mostra o passo a passo. Os avisos são cadastrados em <a href="#/avisos">Avisos em tela</a>.')}
      ${bloco('cf-wa', 'WhatsApp', `${ADM.campo('w-num', 'Número oficial (com DDD)', c.whatsapp, { ph: '62999999999', inputmode: 'tel' })}${ADM.campo('w-msg', 'Mensagem padrão', c.mensagemPadrao, { area: 1, dica: 'Começa as mensagens de resgate e de contato enviadas pelos apps.' })}<button class="btn mt" id="w-save">Salvar</button>`)}
      ${bloco('cf-cod', 'Códigos de validação', `<div class="stats" style="margin-top:10px"><div class="stat ok"><div class="n">${S.codigosValidacao.filter(k => stCod(k) === 'disp').length}</div><div class="t">Disponíveis</div></div><div class="stat"><div class="n">${S.codigosValidacao.filter(k => stCod(k) === 'uso').length}</div><div class="t">Utilizados</div></div><div class="stat"><div class="n">${S.codigosValidacao.filter(k => stCod(k) === 'des').length}</div><div class="t">Desativados</div></div></div>
        <div class="row wrap mt"><input class="inp grow" id="k-add" placeholder="Novo código (ex.: ABCD-1234)" style="min-width:200px" aria-label="Novo código"><button class="btn soft" id="k-add-b">Adicionar</button></div><div class="hint err hidden" id="k-add-e"></div>
        <div class="row wrap mt"><input class="inp" id="k-n" type="number" min="1" max="500" value="20" style="width:110px" aria-label="Quantidade"><button class="btn soft" id="k-gen">Gerar códigos aleatórios</button></div>
        <label class="f" for="k-imp">Importar lista (um código por linha)</label><textarea class="inp" id="k-imp" rows="3" placeholder="ABCD-1234&#10;EFGH-5678"></textarea><button class="btn soft mt" id="k-imp-b">Importar lista</button>
        <div class="notice warn mt">${AL.ico('alert')}<span>Os códigos vão no catálogo público: o app Acessos sorteia um deles em cada resgate. Quem abrir o arquivo do catálogo consegue ler a lista. Gere uma quantidade suficiente e <b>publique a atualização</b> sempre que adicionar códigos.</span></div>
        <div class="searchbox mt2">${AL.ico('search')}<input class="inp" id="k-q" placeholder="Buscar código" value="${E(ADM.ui.cod.q)}"></div><div class="col mt" id="k-list"></div>`, 'Lista autorizada usada para validar pedidos.')}
      ${bloco('cf-dev', 'Códigos de devolução', `<div class="col mt" id="dv-list"></div>`, 'Gerados ao rejeitar pedidos (seção Resgates).')}
      ${bloco('cf-txt', 'Textos públicos', Object.keys(AL.TEXTOS_ROTULOS).map(k => ADM.campo('t-' + k, AL.TEXTOS_ROTULOS[k], c.textos[k], { area: 1, rows: k === 'comoFunciona' || k === 'regras' || k === 'politicaResgate' ? 6 : 3 })).join('') + `<div class="hint">Linhas começando com “- ” viram lista. Linha em branco separa parágrafos.</div><button class="btn mt" id="t-save">Salvar textos</button><button class="btn ghost mt" id="t-reset">Restaurar textos padrão</button>`, 'Aparecem no menu “Mais” dos apps.')}
      ${bloco('cf-txtnf', 'Textos da tela de notas fiscais', Object.keys(AL.TEXTOS_NOTAS_ROTULOS).map(k => ADM.campo('t-' + k, AL.TEXTOS_NOTAS_ROTULOS[k], c.textos[k], { area: 1, rows: k === 'notasAviso' || k === 'notasMsgSemChave' ? 4 : 2 })).join('') + `<button class="btn mt" id="tn-save">Salvar textos da tela de notas</button><button class="btn ghost mt" id="tn-reset">Restaurar padrão</button>`, 'São os títulos, avisos, regras e mensagens de erro que o cliente vê ao ler uma nota. Campo em branco volta ao texto padrão. Trechos entre chaves, como {limite}, são preenchidos automaticamente.')}
      ${bloco('cf-seg', 'Segurança do painel', `<div class="notice warn mt">${AL.ico('alert')}<span>A senha é só uma barreira visual local. Não protege dados nem código em hospedagem estática. Se esquecer a senha, limpe os dados do site deste painel no navegador (faça backup antes) e defina outra.</span></div>${ADM.campo('s-atual', 'Senha atual', '', { tipo: 'password' })}${ADM.campo('s-nova', 'Nova senha (mínimo 4 caracteres)', '', { tipo: 'password' })}<button class="btn mt" id="s-save">Alterar senha</button>`)}
      <p class="small muted">Publicação e backup: veja <a href="#/publicar">Exportar / Backup</a>.</p>`;
    return {
      html,
      after(b) {
        ADM.ligarImagens(b); const ok = m => { ADM.salvar(); AL.toast(m || 'Salvo', 'ok'); };
        b.querySelector('#fid-save').onclick = () => { c.modoFidelidade = ADM.v(b, 'fid-ativo'); ok(c.modoFidelidade ? 'Modo notas e fidelidade ligado' : 'Modo notas e fidelidade desligado'); ADM.render(); };
        b.querySelector('#g-save').onclick = () => { const n = ADM.v(b, 'g-nome'); if (!ADM.erro(b, 'g-nome', n ? '' : 'Informe o nome.')) return; c.nomePlataforma = n; c.cidade = ADM.v(b, 'g-cid'); c.logo = ADM.valImagem(b, 'g-logo'); ok(); };
        b.querySelector('#ap-save').onclick = () => { const d = ADM.num(ADM.v(b, 'ap-dias')), t = ADM.num(ADM.v(b, 'ap-atr')), tx = ADM.v(b, 'ap-txt'); let k = true; k = ADM.erro(b, 'ap-txt', tx ? '' : 'Informe o texto do botão.') && k; k = ADM.erro(b, 'ap-dias', Number.isInteger(d) && d >= 0 ? '' : 'Informe um número inteiro de 0 ou mais.') && k; k = ADM.erro(b, 'ap-atr', Number.isInteger(t) && t >= 0 && t <= 30 ? '' : 'Informe um número inteiro de 0 a 30.') && k; if (!k) return; pw.ativo = ADM.v(b, 'ap-ativo'); pw.texto = tx; pw.diasSemMostrar = d; pp.ativo = ADM.v(b, 'ap-pop'); pp.atrasoSeg = t; ok('Configurações do app e dos avisos salvas'); };
        b.querySelector('#n-save').onclick = () => { const a = ADM.num(ADM.v(b, 'n-ac')), l = ADM.num(ADM.v(b, 'n-ld')); let k = true; k = ADM.erro(b, 'n-ac', Number.isInteger(a) && a >= 0 ? '' : 'Informe um número inteiro de 0 ou mais.') && k; k = ADM.erro(b, 'n-ld', Number.isInteger(l) && l >= 0 ? '' : 'Informe um número inteiro de 0 ou mais.') && k; if (!k) return; nt.ativa = ADM.v(b, 'n-ativa'); nt.acessosPorNota = a; nt.limiteDia = l; nt.soMesAtual = ADM.v(b, 'n-mes'); nt.festa = ADM.v(b, 'n-festa'); ok('Notas fiscais salvas'); };
        b.querySelector('#r-save').onclick = () => { const q = ADM.num(ADM.v(b, 'r-qtd')); if (!ADM.erro(b, 'r-qtd', Number.isInteger(q) && q >= 1 ? '' : 'Informe um número inteiro de 1 ou mais.')) return; rc.ativa = ADM.v(b, 'r-ativa'); rc.quantidade = q; rc.msgRecebida = ADM.v(b, 'r-m1') || '+{qtd} {acessos} {recebidos}!'; rc.msgJaRecebida = ADM.v(b, 'r-m2') || AL.configPadrao().recompensa.msgJaRecebida; ok(); };
        b.querySelector('#w-save').onclick = () => { const n = ADM.v(b, 'w-num'); const d = n.replace(/\D/g, ''); if (!ADM.erro(b, 'w-num', !n || (d.length >= 10 && d.length <= 13) ? '' : 'Número inválido. Use DDD + número, ex.: 62999999999.')) return; c.whatsapp = d; b.querySelector('#w-num').value = d; c.mensagemPadrao = ADM.v(b, 'w-msg'); ok(); };
        b.querySelector('#t-save').onclick = () => { Object.keys(AL.TEXTOS_ROTULOS).forEach(k => { c.textos[k] = ADM.v(b, 't-' + k); }); ok('Textos salvos'); };
        b.querySelector('#tn-save').onclick = () => { Object.keys(AL.TEXTOS_NOTAS_ROTULOS).forEach(k => { c.textos[k] = ADM.v(b, 't-' + k); }); ok('Textos da tela de notas salvos'); };
        b.querySelector('#tn-reset').onclick = async () => { if (!(await AL.confirm({ titulo: 'Restaurar textos da tela de notas?', ok: 'Restaurar', corpo: '<p>Os textos da tela de notas voltam ao padrão.</p>' }))) return; Object.keys(AL.TEXTOS_NOTAS_ROTULOS).forEach(k => { c.textos[k] = AL.TEXTOS_PADRAO[k]; }); ADM.salvar(); ADM.render(); };
        b.querySelector('#t-reset').onclick = async () => { if (!(await AL.confirm({ titulo: 'Restaurar textos padrão?', ok: 'Restaurar', corpo: '<p>Os textos públicos voltam ao padrão. Suas edições serão perdidas.</p>' }))) return; c.textos = Object.assign({}, AL.TEXTOS_PADRAO); ADM.salvar(); ADM.render(); };
        b.querySelector('#s-save').onclick = async () => { const a = ADM.v(b, 's-atual'), n = ADM.v(b, 's-nova'); if (!(await ADM.conferirSenha(a))) return ADM.erro(b, 's-atual', 'Senha atual incorreta.'); ADM.erro(b, 's-atual', ''); if (!ADM.erro(b, 's-nova', n.length >= 4 ? '' : 'Mínimo de 4 caracteres.')) return; await ADM.definirSenha(n); AL.toast('Senha alterada', 'ok'); b.querySelector('#s-atual').value = ''; b.querySelector('#s-nova').value = ''; };
        /* códigos de validação */
        const normOk = s => /^[A-Z0-9-]{4,24}$/.test(s);
        const existe = s => S.codigosValidacao.some(k => AL.normCodigo(k.codigo) === AL.normCodigo(s));
        b.querySelector('#k-add-b').onclick = () => { const v = b.querySelector('#k-add').value.trim().toUpperCase(); const e = b.querySelector('#k-add-e'); const m = !v ? 'Digite um código.' : !normOk(v) ? 'Use 4 a 24 letras, números ou hífen.' : existe(v) ? 'Esse código já existe.' : ''; e.textContent = m; e.classList.toggle('hidden', !m); if (m) return; S.codigosValidacao.push({ codigo: v, ativo: true }); ok('Código adicionado'); ADM.render(); };
        b.querySelector('#k-gen').onclick = () => { const n = Math.max(1, Math.min(500, parseInt(b.querySelector('#k-n').value, 10) || 0)); let g = 0; while (g < n) { const v = AL.gerarCodigoValidacao(); if (!existe(v)) { S.codigosValidacao.push({ codigo: v, ativo: true }); g++; } } ok(g + ' códigos gerados. Publique a atualização.'); ADM.render(); };
        b.querySelector('#k-imp-b').onclick = () => { const l = b.querySelector('#k-imp').value.split(/[\n,;]+/).map(x => x.trim().toUpperCase()).filter(Boolean); let a = 0, d = 0, i = 0; l.forEach(v => { if (!normOk(v)) i++; else if (existe(v)) d++; else { S.codigosValidacao.push({ codigo: v, ativo: true }); a++; } }); ok(`${a} importados${d ? `, ${d} repetidos ignorados` : ''}${i ? `, ${i} inválidos ignorados` : ''}.`); ADM.render(); };
        const drawK = () => {
          const q = AL.normCodigo(ADM.ui.cod.q); const l = S.codigosValidacao.filter(k => !q || AL.normCodigo(k.codigo).includes(q)); const L = b.querySelector('#k-list');
          L.innerHTML = l.slice(0, 80).map(k => { const s = stCod(k); const u = codUsado(k.codigo); return `<div class="arow slim"><code class="grow">${E(k.codigo)}</code>${s === 'uso' ? `<span class="badge">Utilizado${u ? ' · ' + E(u.id) : ''}</span>` : s === 'des' ? '<span class="badge err">Desativado</span>' : '<span class="badge ok">Disponível</span>'}${s === 'uso' ? '' : `<button class="btn sm ghost" data-kt="${E(k.codigo)}">${k.ativo === false ? 'Ativar' : 'Desativar'}</button>`}</div>`; }).join('') + (l.length > 80 ? `<div class="small muted">Mostrando 80 de ${l.length}. Use a busca.</div>` : '') || '<div class="small muted">Nenhum código cadastrado.</div>';
        };
        b.querySelector('#k-q').addEventListener('input', e => { ADM.ui.cod.q = e.target.value; drawK(); });
        b.addEventListener('click', e => { const t = e.target.closest('[data-kt]'); if (!t) return; const k = S.codigosValidacao.find(x => x.codigo === t.dataset.kt); if (k) { k.ativo = k.ativo === false; ADM.salvar(); ADM.render(); } });
        drawK();
        /* devoluções */
        const dl = []; ADM.R.forEach(r => (r.devolucoes || []).forEach(d => dl.push({ r, d }))); dl.sort((a, c2) => String(c2.d.geradoEm).localeCompare(String(a.d.geradoEm)));
        b.querySelector('#dv-list').innerHTML = dl.length ? dl.map(({ r, d }) => `<div class="arow slim"><div class="grow"><code>${E(d.codigo)}</code><div class="small muted">${E(r.id)} · ${AL.acessosTxt(d.valor)}</div></div>${devBadge(d)}<button class="btn sm ghost" data-ab="${E(r.id)}">Abrir</button></div>`).join('') : '<div class="small muted">Nenhum código de devolução gerado.</div>';
        b.querySelector('#dv-list').addEventListener('click', e => { const a = e.target.closest('[data-ab]'); if (a) ADM.abrirResgate(a.dataset.ab); });
      }
    };
  };

  /* ---------- Exportar / Backup ---------- */
  ADM.V.publicar = function () {
    const S = ADM.S, m = ADM.meta, pend = ADM.pendente();
    const html = `${ADM.pageHead('Exportar atualização e backup')}
      <section class="card glow"><div class="row between wrap"><div><h3>Publicação do catálogo</h3><p class="small muted" style="margin-top:4px">Versão atual: <b>${S.versao || 0}</b> · Última exportação: ${m.ultimaExportacao ? E(AL.fmtDataHora(m.ultimaExportacao)) : 'nunca'}${m.ultimoArquivo ? ' · ' + E(m.ultimoArquivo) : ''}</p></div>${pend ? '<span class="badge warn">Alterações pendentes</span>' : '<span class="badge ok">Sem alterações pendentes</span>'}</div>
        <div class="stats mt"><div class="stat"><div class="n">${S.produtos.length}</div><div class="t">Produtos</div></div><div class="stat"><div class="n">${S.categorias.length}</div><div class="t">Categorias</div></div><div class="stat"><div class="n">${S.ofertas.length}</div><div class="t">Ofertas</div></div><div class="stat"><div class="n">${S.anuncios.length + S.patrocinadores.length}</div><div class="t">Campanhas</div></div><div class="stat"><div class="n">${S.codigosValidacao.length}</div><div class="t">Códigos de validação</div></div></div>
        <button class="btn gold block mt" id="p-exp">${AL.ico('download')} Exportar atualização (ZIP)</button>
        <div class="notice mt">${AL.ico('info')}<span>A exportação gera um ZIP com o catálogo versionado e as imagens. <b>Você publica manualmente no GitHub</b>: a publicação não é automática e os apps só mudam depois disso.</span></div></section>
      <section class="card blk"><h3>Como publicar no GitHub Pages</h3><ol class="small" style="line-height:1.7;padding-left:1.2em;margin:8px 0 0"><li>Toque em <b>Exportar atualização</b> e baixe o ZIP.</li><li>Descompacte o ZIP: ele contém a pasta <code>data</code> (catalogo.json, versao.json e media).</li><li>No GitHub, abra o repositório dos apps, entre na pasta <code>data</code> e use <b>Add file → Upload files</b> com o conteúdo da pasta <code>data</code> do ZIP, substituindo os arquivos.</li><li>Faça o <b>Commit</b> e aguarde 1 a 3 minutos.</li><li>Abra os apps e confira o aviso “Catálogo atualizado”.</li></ol></section>
      <section class="card blk"><h3>Importar catálogo (catalogo.json)</h3><p class="small muted">Carrega um arquivo catalogo.json (por exemplo, o publicado) como rascunho de trabalho, substituindo o conteúdo atual do painel. Os registros de resgates não mudam.</p><label class="btn soft mt">${AL.ico('upload')} Escolher catalogo.json<input type="file" accept=".json,application/json" id="p-imp" class="sr"></label></section>
      <section class="card blk"><h3>Backup administrativo</h3><p class="small muted">Guarda em um arquivo todo o conteúdo do painel: produtos, categorias, anúncios, patrocinadores, ofertas, configurações, códigos, resgates e imagens. É diferente da exportação (que prepara o conteúdo público). A senha do painel não entra no backup.</p>
        <p class="small muted">Último backup: ${m.ultimoBackup ? E(AL.fmtDataHora(m.ultimoBackup)) : 'nunca'}</p><div class="row wrap mt"><button class="btn" id="b-fazer">${AL.ico('download')} Fazer backup</button><label class="btn soft">${AL.ico('upload')} Restaurar backup<input type="file" accept=".json,application/json" id="b-rest" class="sr"></label></div></section>
      <section class="card blk"><h3>Limitações (sem servidor)</h3><ul class="small muted" style="margin:8px 0 0;padding-left:1.2em;line-height:1.6"><li>Saldo, estoque e pedidos não são sincronizados entre aparelhos nem em tempo real.</li><li>Códigos de validação e de devolução não garantem uso único global.</li><li>O painel não altera o saldo de nenhum cliente e não mostra métricas globais.</li><li>O login é apenas uma barreira visual. O catálogo publicado (inclusive itens pausados e a lista de códigos) é público.</li><li>Os dados deste painel ficam neste navegador: faça backup regularmente.</li></ul></section>`;
    return {
      html,
      after(b) {
        b.querySelector('#p-exp').onclick = async () => {
          const btn = b.querySelector('#p-exp'); btn.disabled = true;
          try {
            const r = await ADM.resumoExport(); btn.disabled = false;
            const ok = await AL.confirm({ titulo: 'Exportar atualização?', ouro: true, ok: r.ausentes.length ? 'Exportar mesmo assim' : 'Gerar ZIP',
              corpo: `<dl class="kv"><dt>Nova versão</dt><dd>${r.versaoNova}</dd><dt>Produtos</dt><dd>${S.produtos.length}</dd><dt>Ofertas</dt><dd>${S.ofertas.length}</dd><dt>Campanhas</dt><dd>${S.anuncios.length + S.patrocinadores.length}</dd><dt>Imagens no pacote</dt><dd>${r.refs.length - r.ausentes.length}</dd><dt>Alterações pendentes</dt><dd>${pend ? 'Sim' : 'Não'}</dd></dl>${r.ausentes.length ? `<div class="notice err mt">${AL.ico('alert')}<span><b>${r.ausentes.length} imagem(ns) não encontrada(s)</b> e fora do pacote: ${r.ausentes.slice(0, 5).map(E).join(', ')}${r.ausentes.length > 5 ? '…' : ''}. Esses itens aparecerão sem imagem. Reenvie as imagens antes de exportar, se preferir.</span></div>` : ''}` });
            if (!ok) return;
            btn.disabled = true; const x = await ADM.exportar(); btn.disabled = false;
            if (!x.ok) { AL.alert('Falha na exportação', `<div class="notice err">${AL.ico('alert')}<span>${E(x.erro)}</span></div><p class="small muted mt">Nada foi marcado como exportado. Tente novamente.</p>`); return; }
            await AL.alert('ZIP gerado!', `<p>Arquivo <b>${E(x.nome)}</b> (${Math.round(x.tamanho / 1024)} KB, versão ${x.versao}).</p><p class="small muted">Agora publique: descompacte, envie o conteúdo da pasta <code>data</code> para a pasta <code>data</code> do repositório no GitHub e faça o commit. Os apps só mudam depois disso.</p>`);
            ADM.render();
          } catch (e) { btn.disabled = false; AL.alert('Falha na exportação', `<div class="notice err">${AL.ico('alert')}<span>${E(e.message || String(e))}</span></div>`); }
        };
        b.querySelector('#p-imp').onchange = async ev => {
          const f = ev.target.files[0]; ev.target.value = ''; if (!f) return;
          try {
            if (!(await AL.confirm({ titulo: 'Importar catálogo?', perigo: true, ok: 'Importar e substituir', corpo: `<p>O conteúdo atual do painel (produtos, categorias, ofertas, anúncios, configurações) será <b>substituído</b> por <b>${E(f.name)}</b>.</p><p class="small muted">Faça um backup antes se tiver dúvida.</p>` }))) return;
            await ADM.importarCatalogo(f); AL.toast('Catálogo importado', 'ok'); ADM.render();
          } catch (e) { AL.alert('Não foi possível importar', `<div class="notice err">${AL.ico('alert')}<span>${E(e.message)}</span></div>`); }
        };
        b.querySelector('#b-fazer').onclick = async () => { try { const r = await ADM.fazerBackup(); AL.toast('Backup gerado: ' + r.nome, 'ok', 5000); ADM.render(); } catch (e) { AL.alert('Falha no backup', `<div class="notice err">${AL.ico('alert')}<span>${E(e.message || String(e))}</span></div>`); } };
        b.querySelector('#b-rest').onchange = async ev => {
          const f = ev.target.files[0]; ev.target.value = ''; if (!f) return;
          try {
            const d = await ADM.lerBackup(f);
            if (!(await AL.confirm({ titulo: 'Restaurar backup?', perigo: true, ok: 'Restaurar e substituir', corpo: `<p>Backup de <b>${E(AL.fmtDataHora(d.geradoEm))}</b>: ${d.catalogo.produtos.length} produtos, ${d.catalogo.ofertas ? d.catalogo.ofertas.length : 0} ofertas, ${d.resgates.length} registros de resgate, ${Object.keys(d.midias || {}).length} imagens.</p><p><b>Isso substitui todos os dados administrativos atuais.</b> Não há como desfazer; faça um backup do estado atual antes, se precisar.</p>` }))) return;
            await ADM.restaurarBackup(d); AL.toast('Backup restaurado', 'ok'); ADM.render();
          } catch (e) { AL.alert('Backup inválido', `<div class="notice err">${AL.ico('alert')}<span>${E(e.message)}</span></div><p class="small muted mt">Nada foi alterado.</p>`); }
        };
      }
    };
  };
})();
