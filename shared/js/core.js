/* ==========================================================
   core.js — núcleo compartilhado (Acessos · Loja · Admin)
   Utilidades, armazenamento local, catálogo versionado,
   regras de ofertas/anúncios, destinos, códigos de devolução,
   componentes de UI (toast, folha/diálogo, animação de moeda).
   ========================================================== */
(function () {
  'use strict';
  const AL = (window.AL = {});

  /* ---------------- utilidades ---------------- */
  AL.$ = (s, r = document) => r.querySelector(s);
  AL.$$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  AL.esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  AL.norm = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
  AL.normCodigo = s => String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  AL.int = n => new Intl.NumberFormat('pt-BR').format(Number(n) || 0);
  AL.brl = n => (n === null || n === undefined || n === '' || isNaN(Number(n))) ? '' : new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(Number(n));
  AL.hoje = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
  AL.fmtData = s => s ? String(s).slice(0, 10).split('-').reverse().join('/') : '';
  AL.fmtDataHora = iso => { if (!iso) return ''; const d = new Date(iso); return isNaN(d) ? '' : d.toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' }); };
  AL.rid = (p = 'id') => p + '_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  AL.diasAte = s => { if (!s) return null; const a = new Date(AL.hoje() + 'T00:00:00'), b = new Date(s + 'T00:00:00'); return Math.round((b - a) / 86400000); };
  AL.plural = (n, s, p) => (Number(n) === 1 ? s : p);
  AL.acessosTxt = n => AL.int(n) + ' ' + AL.plural(n, 'Acesso', 'Acessos');
  AL.clone = o => JSON.parse(JSON.stringify(o));
  AL.stable = o => JSON.stringify(o, (k, v) => (v && typeof v === 'object' && !Array.isArray(v)) ? Object.keys(v).sort().reduce((a, x) => (a[x] = v[x], a), {}) : v);

  const SVG_PH = "data:image/svg+xml;utf8," + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" fill="none" stroke="#a99dc6" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><rect x="6" y="9" width="36" height="30" rx="4"/><circle cx="17" cy="20" r="3.5"/><path d="M6 34l10-9 8 7 6-5 12 10"/></svg>');
  AL.PH = SVG_PH;
  document.addEventListener('error', e => {
    const t = e.target;
    if (t && t.tagName === 'IMG' && !t.dataset.fb) { t.dataset.fb = '1'; t.src = SVG_PH; t.classList.add('noimg'); }
  }, true);

  /* ---------------- ícones ---------------- */
  const IC = {
    home: '<path d="M3 11l9-8 9 8"/><path d="M5 10v10h14V10"/>',
    tag: '<path d="M20.6 13.4l-7.2 7.2a2 2 0 0 1-2.8 0L3 13V3h10l7.6 7.6a2 2 0 0 1 0 2.8z"/><circle cx="7.5" cy="7.5" r="1.2"/>',
    gift: '<rect x="3" y="8" width="18" height="4" rx="1"/><path d="M12 8v13M5 12v8a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-8"/><path d="M7.5 8a2.5 2.5 0 1 1 0-5C10 3 12 8 12 8s2-5 4.5-5a2.5 2.5 0 1 1 0 5"/>',
    wallet: '<path d="M3 7a2 2 0 0 1 2-2h13v4"/><path d="M3 7v11a2 2 0 0 0 2 2h15a1 1 0 0 0 1-1v-9a1 1 0 0 0-1-1H5a2 2 0 0 1-2-2z"/><circle cx="16.5" cy="14" r="1.2"/>',
    dots: '<circle cx="5" cy="12" r="1.3"/><circle cx="12" cy="12" r="1.3"/><circle cx="19" cy="12" r="1.3"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="M21 21l-4.3-4.3"/>',
    x: '<path d="M18 6L6 18M6 6l12 12"/>',
    check: '<path d="M20 6L9 17l-5-5"/>',
    copy: '<rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V6a2 2 0 0 1 2-2h9"/>',
    wa: '<path d="M21 11.5a8.5 8.5 0 0 1-12.5 7.5L3 20.5l1.6-5A8.5 8.5 0 1 1 21 11.5z"/><path d="M9 9c.4 2.3 2.4 4.3 5 5l1.2-1.2-1.6-.9-.8.7a3 3 0 0 1-1.6-1.6l.7-.8-.9-1.6z"/>',
    ext: '<path d="M14 4h6v6M20 4l-9 9"/><path d="M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/>',
    back: '<path d="M15 18l-6-6 6-6"/>',
    next: '<path d="M9 18l6-6-6-6"/>',
    play: '<path d="M8 5v14l11-7z"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/>',
    alert: '<path d="M10.3 3.9L2.4 18a2 2 0 0 0 1.7 3h15.8a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z"/><path d="M12 9v4M12 17h.01"/>',
    store: '<path d="M4 9l1.5-5h13L20 9"/><path d="M4 9a2.5 2.5 0 0 0 5 0 2.5 2.5 0 0 0 5 0 2.5 2.5 0 0 0 5 0"/><path d="M5 12v8h14v-8"/>',
    book: '<path d="M4 4h6a3 3 0 0 1 3 3v13a2 2 0 0 0-2-2H4z"/><path d="M20 4h-6a3 3 0 0 0-3 3v13a2 2 0 0 1 2-2h7z"/>',
    shield: '<path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/>',
    help: '<circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.7.4-1 .9-1 1.7M12 17h.01"/>',
    trash: '<path d="M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14"/>',
    edit: '<path d="M4 20h4L19 9l-4-4L4 16z"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    grip: '<circle cx="9" cy="6" r="1.3"/><circle cx="15" cy="6" r="1.3"/><circle cx="9" cy="12" r="1.3"/><circle cx="15" cy="12" r="1.3"/><circle cx="9" cy="18" r="1.3"/><circle cx="15" cy="18" r="1.3"/>',
    menu: '<path d="M4 6h16M4 12h16M4 18h16"/>',
    bell: '<path d="M6 9a6 6 0 0 1 12 0c0 6 2 7 2 7H4s2-1 2-7"/><path d="M10 20a2 2 0 0 0 4 0"/>',
    barcode: '<path d="M4 5v14M7 5v14M11 5v14M14 5v14M17 5v14M20 5v14"/>',
    share: '<circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="M8.6 10.5l6.8-4M8.6 13.5l6.8 4"/>',
    users: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0"/><path d="M17 4.6a3.5 3.5 0 0 1 0 6.8M18.5 14.2A6.5 6.5 0 0 1 21.5 20"/>',
    star: '<path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z"/>',
    heart: '<path d="M12 20s-7.5-4.6-9.2-9.3A4.8 4.8 0 0 1 12 6.8a4.8 4.8 0 0 1 9.2 3.9C19.5 15.4 12 20 12 20z"/>',
    phone: '<path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2z"/>',
    pin: '<path d="M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.800 12 21 12 21z"/><circle cx="12" cy="9.500" r="2.500"/>',
    link: '<path d="M10 14a4.500 4.500 0 0 0 6.400 0l3-3a4.500 4.500 0 0 0-6.400-6.400l-1 1"/><path d="M14 10a4.500 4.500 0 0 0-6.400 0l-3 3a4.500 4.500 0 0 0 6.400 6.400l1-1"/>',
    mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 7l9 6.500L21 7"/>',
    send: '<path d="M21 3L10 14"/><path d="M21 3l-7 18-4-7-7-4z"/>',
    cart: '<circle cx="9" cy="20" r="1.500"/><circle cx="18" cy="20" r="1.500"/><path d="M3 4h2.500l2.200 11h11l2-8H6.500"/>',
    percent: '<path d="M19 5L5 19"/><circle cx="7" cy="7" r="2.500"/><circle cx="17" cy="17" r="2.500"/>',
    camera: '<path d="M4 8a2 2 0 0 1 2-2h2l1.500-2h5L16 6h2a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2z"/><circle cx="12" cy="13" r="3.500"/>',
    smile: '<circle cx="12" cy="12" r="9"/><path d="M8 14a4.500 4.500 0 0 0 8 0M9 9.500h.01M15 9.500h.01"/>',
    scan: '<path d="M4 8V5a1 1 0 0 1 1-1h3M16 4h3a1 1 0 0 1 1 1v3M20 16v3a1 1 0 0 1-1 1h-3M8 20H5a1 1 0 0 1-1-1v-3"/><path d="M7 12h10"/>',
    store2: '<path d="M4 9l1.5-5h13L20 9"/><path d="M5 9v11h14V9"/><path d="M9 20v-6h6v6"/>',
    lock: '<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
    download: '<path d="M12 4v11M7 11l5 5 5-5M5 20h14"/>',
    upload: '<path d="M12 16V5M7 9l5-5 5 5M5 20h14"/>',
    image: '<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="2"/><path d="M3 17l5-4 4 3 3-2 6 4"/>',
    up: '<path d="M6 15l6-6 6 6"/>',
    down: '<path d="M6 9l6 6 6-6"/>',
    eye: '<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
    pause: '<path d="M8 5v14M16 5v14"/>',
    dash: '<rect x="3" y="3" width="7" height="9" rx="1"/><rect x="14" y="3" width="7" height="5" rx="1"/><rect x="14" y="12" width="7" height="9" rx="1"/><rect x="3" y="16" width="7" height="5" rx="1"/>',
    megaphone: '<path d="M3 11v3a1 1 0 0 0 1 1h3l8 4V6L7 10H4a1 1 0 0 0-1 1z"/><path d="M18 9a4 4 0 0 1 0 6"/>',
    cog: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
    pkg: '<path d="M21 8l-9-5-9 5v8l9 5 9-5z"/><path d="M3 8l9 5 9-5M12 13v8"/>'
  };
  AL.ico = (n, cls = '') => `<svg class="ic ${cls}" viewBox="0 0 24 24" aria-hidden="true">${IC[n] || ''}</svg>`;
  AL.icoFill = n => AL.ico(n, 'fill');
  AL.coinMini = () => '<span class="coin-mini" aria-hidden="true"></span>';

  /* ---------------- armazenamento local seguro ---------------- */
  const mem = {};
  AL.store = {
    get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return k in mem ? mem[k] : d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { mem[k] = v; return false; } },
    del(k) { try { localStorage.removeItem(k); } catch (e) {} delete mem[k]; }
  };

  /* ---------------- estado do usuário (público) ---------------- */
  const UKEY = 'acessos.usuario.v1';
  AL.user = {
    get() {
      const u = AL.store.get(UKEY, null) || {};
      return Object.assign({ saldo: 0, ultimaRecompensa: null, pedidos: [], validacoesUsadas: [], devolucoesUsadas: [] }, u);
    },
    save(u) { AL.store.set(UKEY, u); window.dispatchEvent(new CustomEvent('al:user')); }
  };
  AL.refreshSaldo = () => { const s = AL.user.get().saldo; AL.$$('[data-saldo]').forEach(e => { e.textContent = AL.int(s); }); };
  window.addEventListener('storage', e => { if (e.key === UKEY) AL.refreshSaldo(); });

  /* ---------------- catálogo ---------------- */
  AL.TEXTOS_PADRAO = {
    comoFunciona: 'Acessos são a moeda de recompensa da plataforma.\n\n- Abra o app todos os dias e receba Acessos automaticamente.\n- Acumule Acessos na sua Carteira.\n- Escolha um produto na Loja e copie o código dele.\n- Em Resgatar, informe o código, confira os dados e confirme.\n- Envie o pedido pelo WhatsApp para combinar a entrega ou a retirada.',
    regras: '- A recompensa diária é recebida uma vez por dia.\n- Não há perda de saldo por ausência.\n- O resgate só é concluído depois da confirmação do atendimento pelo WhatsApp.\n- A disponibilidade dos produtos pode mudar sem aviso.\n- Ofertas comerciais são de responsabilidade de cada anunciante e não consomem Acessos.',
    acessos: 'Os Acessos são uma moeda interna de recompensa. Não têm valor em dinheiro, não podem ser transferidos e só podem ser usados em resgates de produtos e benefícios disponíveis na Loja.',
    armazenamentoLocal: 'Seu saldo fica guardado apenas neste aparelho e neste navegador. Ele pode ser perdido ao apagar os dados do navegador ou ao trocar de aparelho, e não é sincronizado entre dispositivos.',
    politicaResgate: '- O saldo só é descontado depois que você confirma o resgate.\n- O pedido é confirmado manualmente pelo atendimento, via WhatsApp.\n- Se o pedido for recusado, você recebe um código de devolução pelo WhatsApp e pode resgatá-lo na Carteira para recuperar seus Acessos.\n- A entrega ou a retirada é combinada pelo WhatsApp.',
    contato: 'Dúvidas? Fale com a gente pelo WhatsApp.',
    sobre: 'Plataforma de recompensas e descoberta de produtos e ofertas locais.',
    notasTitulo: 'Notas fiscais',
    notasSub: 'Leia o QR code da nota de uma compra em um comércio parceiro.',
    notasRegras: 'Cada nota vale uma única vez neste aparelho{mes}{limite}. Não é preciso informar nenhum dado pessoal.',
    notasAviso: 'O QR code da nota não informa o valor da compra, por isso cada nota vale um número fixo de Acessos. A nota não é conferida na Receita: as regras e o controle de repetição valem só neste aparelho. Seus dados ficam guardados apenas neste navegador.',
    notasDesativada: 'A leitura de notas fiscais está desativada no momento.',
    notasMsgOk: 'Nota de {comercio} validada!',
    notasAvisoFid: 'A nota não é conferida na Receita: as regras e o controle de repetição valem só neste aparelho. Seus dados ficam guardados apenas neste navegador.',
    notasMsgSemChave: 'Não encontrei a chave de acesso de uma nota fiscal neste QR code. Se o QR for de outro tipo, digite os 44 números da chave que aparecem na nota.',
    notasMsgChaveInvalida: 'A chave de acesso é inválida. Confira os 44 números e tente de novo.',
    notasMsgModelo: 'Este documento não é uma nota fiscal de venda (NF-e ou NFC-e).',
    notasMsgNaoParceiro: 'Esta nota é de um comércio que ainda não é parceiro da plataforma. Só notas de comércios parceiros valem.',
    notasMsgMes: 'Só valem notas emitidas no mês atual.',
    notasMsgRepetida: 'Esta nota já foi lida neste aparelho.',
    notasMsgLimite: 'Limite de {limite} {notas} por dia atingido. Volte amanhã.'
  };
  AL.TEXTOS_NOTAS_ROTULOS = {
    notasTitulo: 'Título da tela', notasSub: 'Frase abaixo do título', notasRegras: 'Regras (use {mes} e {limite} para completar automaticamente)',
    notasAviso: 'Aviso no fim da tela', notasDesativada: 'Aviso quando a leitura está desativada', notasMsgOk: 'Mensagem de nota validada (use {comercio})',
    notasMsgSemChave: 'Erro: QR sem chave de nota', notasMsgChaveInvalida: 'Erro: chave inválida', notasMsgModelo: 'Erro: documento que não é nota de venda',
    notasMsgNaoParceiro: 'Erro: comércio não parceiro', notasMsgMes: 'Erro: nota de outro mês', notasMsgRepetida: 'Erro: nota repetida', notasMsgLimite: 'Erro: limite diário (use {limite} e {notas})'
  };
  AL.tpl = (t, m) => String(t == null ? '' : t).replace(/\{(\w+)\}/g, (x, k) => (k in m ? m[k] : x));
  AL.texto = k => { const t = (AL.cfg().textos || {})[k]; return (t == null || String(t).trim() === '') ? (AL.TEXTOS_PADRAO[k] || '') : t; };
  AL.TEXTOS_ROTULOS = {
    comoFunciona: 'Como funciona', regras: 'Regras e condições', acessos: 'O que são Acessos',
    armazenamentoLocal: 'Aviso sobre armazenamento local', politicaResgate: 'Política de resgate', contato: 'Contato', sobre: 'Sobre'
  };
  AL.configPadrao = () => ({
    nomePlataforma: 'Acessos', cidade: 'Campos Belos, GO', logo: '', whatsapp: '',
    mensagemPadrao: 'Olá! Vim pela plataforma de Acessos.',
    recompensa: { ativa: true, quantidade: 1, msgRecebida: '+{qtd} {acessos} {recebidos}!', msgJaRecebida: 'Você já recebeu seu Acesso de hoje! Seu saldo está guardado. Volte amanhã para receber mais {qtd} {acessos}.' },
    notas: { ativa: true, acessosPorNota: 1, limiteDia: 5, soMesAtual: true },
    pwa: { ativo: true, texto: 'Instalar app', diasSemMostrar: 7, arquivos: false, maisAtivo: true, maisTitulo: 'Instalar app', maisTexto: 'Tenha o app na tela inicial do celular, com ícone, como um aplicativo de verdade.' },
    modoFidelidade: false,
    atalhos: [],
    convite: { ativo: true, titulo: 'Indicar um amigo', texto: 'Peça para seu amigo apontar a câmera do celular para este QR code. O app abre no telefone dele e ele já pode instalar.', mensagem: 'Conheça o app {nome}! Abra este link e instale no seu celular: {link}', link: '', boasTitulo: 'Você foi convidado!', boasTexto: 'Instale o app para acompanhar ofertas, ganhar Acessos e resgatar produtos.', boasBotao: 'Instalar app', boasContinuar: 'Continuar no navegador' },
    popups: { ativo: true, atrasoSeg: 2 },
    stories: { ativo: true, nome: 'Em alta', imagem: '', duracaoPadrao: 5 },
    textos: Object.assign({}, AL.TEXTOS_PADRAO),
    segredoCodigos: ''
  });
  AL.catalogoVazio = () => ({
    versao: 0, atualizadoEm: null, config: AL.configPadrao(), categorias: [], produtos: [], ofertas: [], anuncios: [], patrocinadores: [], comercios: [], popups: [], stories: [],
    codigosValidacao: [], codigosDevolucaoCancelados: [], contadorProdutos: 0
  });
  AL.normalizarCatalogo = function (c) {
    const base = AL.catalogoVazio();
    c = c && typeof c === 'object' ? c : {};
    const out = Object.assign(base, c);
    ['categorias', 'produtos', 'ofertas', 'anuncios', 'patrocinadores', 'comercios', 'popups', 'stories', 'codigosValidacao', 'codigosDevolucaoCancelados'].forEach(k => { if (!Array.isArray(out[k])) out[k] = []; });
    const d = AL.configPadrao(); const cf = Object.assign({}, d, c.config || {});
    cf.recompensa = Object.assign({}, d.recompensa, (c.config || {}).recompensa || {});
    cf.textos = Object.assign({}, d.textos, (c.config || {}).textos || {});
    cf.notas = Object.assign({}, d.notas, (c.config || {}).notas || {});
    cf.pwa = Object.assign({}, d.pwa, (c.config || {}).pwa || {});
    cf.popups = Object.assign({}, d.popups, (c.config || {}).popups || {});
    out.popups = out.popups.filter(x => x && typeof x === 'object');
    cf.stories = Object.assign({}, d.stories, (c.config || {}).stories || {});
    cf.convite = Object.assign({}, d.convite, (c.config || {}).convite || {});
    cf.atalhos = Array.isArray((c.config || {}).atalhos) ? c.config.atalhos.filter(x => x && typeof x === 'object' && x.id) : [];
    out.stories = out.stories.filter(x => x && typeof x === 'object');
    out.comercios = out.comercios.filter(x => x && typeof x === 'object').map(x => Object.assign({}, x, { cnpj: String(x.cnpj || '').replace(/\D/g, '') }));
    out.config = cf;
    let mx = Number(out.contadorProdutos) || 0;
    out.produtos.forEach(p => { const n = parseInt(String(p.codigo || '').replace(/\D/g, ''), 10); if (n > mx) mx = n; });
    out.contadorProdutos = mx;
    return out;
  };
  AL.cat = AL.normalizarCatalogo(null);
  AL.catInfo = { origem: 'nenhum', erro: null };
  AL.mediaResolver = null;
  AL.mediaUrl = p => {
    if (!p) return '';
    if (AL.mediaResolver) return AL.mediaResolver(p);
    return '../data/' + p + '?v=' + (AL.cat.versao || 0);
  };
  AL.cfg = () => AL.cat.config;
  /* "Modo notas e fidelidade": esconde Loja, Acessos, saldo, recompensa diária e resgates */
  AL.modoFid = () => !!(AL.cat && AL.cat.config && AL.cat.config.modoFidelidade);

  AL.carregarCatalogo = async function () {
    const CK = 'acessos.catalogo.cache.v1';
    const cache = AL.store.get(CK, null);
    const usar = (c, origem) => { AL.cat = AL.normalizarCatalogo(c); AL.catInfo = { origem, erro: null }; return { ok: true, origem }; };
    let ver = null;
    try { const r = await fetch('../data/versao.json?_=' + Date.now(), { cache: 'no-store' }); if (!r.ok) throw new Error('v' + r.status); ver = await r.json(); } catch (e) { ver = null; }
    if (ver && cache && cache.catalogo && cache.versao === ver.versao) return usar(cache.catalogo, 'cache-atual');
    const tentar = async url => { const r = await fetch(url, { cache: 'no-store' }); if (!r.ok) throw new Error('c' + r.status); return r.json(); };
    try {
      const c = await tentar(ver ? '../data/catalogo.json?v=' + ver.versao : '../data/catalogo.json?_=' + Date.now());
      AL.store.set(CK, { versao: (ver && ver.versao) || c.versao || 0, catalogo: c });
      return usar(c, 'rede');
    } catch (e) {
      if (cache && cache.catalogo) return usar(cache.catalogo, 'cache-antigo');
      AL.catInfo = { origem: 'nenhum', erro: String(e && e.message || e) };
      return { ok: false, origem: 'nenhum' };
    }
  };

  /* ---------------- regras de conteúdo ---------------- */
  AL.statusEfetivo = it => {
    const st = it.status; const h = AL.hoje();
    if (st === 'ativa') { if (it.fim && h > it.fim) return 'encerrada'; if (it.inicio && h < it.inicio) return 'agendada'; return 'ativa'; }
    return st || 'rascunho';
  };
  AL.produtoPorCodigo = cod => { const n = AL.normCodigo(cod); if (!n) return null; return AL.cat.produtos.find(p => AL.normCodigo(p.codigo) === n) || null; };
  AL.produtoPorId = id => AL.cat.produtos.find(p => p.id === id) || null;
  AL.produtoDisponivel = p => !!p && p.status === 'ativo' && Number(p.estoque) > 0;
  AL.produtosPublicos = () => AL.cat.produtos.filter(p => p.status === 'ativo');
  /* Produtos podem ser vendidos em ACESSOS (padrão) ou em REAIS (moeda:'reais', preço em precoReais). Compra em reais é combinada pelo WhatsApp e não usa saldo. */
  AL.ehReais = p => !!p && p.moeda === 'reais';
  AL.msgCompraReais = p => `${AL.cfg().mensagemPadrao || 'Olá!'}\n\n*Compra em dinheiro (R$)*\nProduto: ${p.nome}\nCódigo do produto: ${p.codigo}\nValor: ${AL.brl(p.precoReais)}\n\nQuero comprar este produto. Como combinamos o pagamento e a entrega ou retirada?`;
  AL.waCompraLink = p => AL.waLink(AL.cfg().whatsapp, AL.msgCompraReais(p));
  AL.categoriasAtivas = () => AL.cat.categorias.filter(c => c.ativa !== false);
  AL.categoriaNome = id => { const c = AL.cat.categorias.find(x => x.id === id); return c ? c.nome : ''; };
  AL.validadeTxt = o => {
    if (o.inicio && o.fim) return 'Válido de ' + AL.fmtData(o.inicio) + ' a ' + AL.fmtData(o.fim);
    if (o.fim) return 'Válido até ' + AL.fmtData(o.fim);
    if (o.inicio) return 'A partir de ' + AL.fmtData(o.inicio);
    return '';
  };
  /* Visão unificada de uma oferta (comercial ou resgate). Retorna null se não deve aparecer. */
  AL.ofertaView = function (o) {
    if (o.tipo === 'resgate') {
      if (AL.modoFid()) return null;
      const p = AL.produtoPorId(o.produtoId);
      if (!p || p.status !== 'ativo' || AL.ehReais(p)) return null;
      return { o, tipo: 'resgate', id: o.id, titulo: o.titulo || p.nome, empresa: p.estabelecimento, imagem: p.imagem, descricao: o.descricao || p.descricao, produto: p,
        precoAcessos: p.precoAcessos, codigo: p.codigo, categoriaId: p.categoriaId, indisponivel: Number(p.estoque) <= 0, condicoes: o.condicoes || '', inicio: o.inicio, fim: o.fim };
    }
    if (o.tipo === 'desconto') {
      return { o, tipo: 'desconto', id: o.id, titulo: o.titulo, empresa: o.empresa, imagem: o.imagem, descricao: o.descricao, precoOriginal: o.precoOriginal, precoDesconto: o.precoDesconto,
        pct: AL.descPct(o.precoOriginal, o.precoDesconto), limiteUnidades: o.limiteUnidades || '', dias: o.dias || [], horaIni: o.horaIni || '', horaFim: o.horaFim || '', limiteUso: o.limiteUso || 'ilimitado',
        endereco: o.endereco || '', categoriaId: o.categoriaId, condicoes: o.condicoes, inicio: o.inicio, fim: o.fim, destino: o.destino, indisponivel: false };
    }
    return { o, tipo: 'comercial', id: o.id, titulo: o.titulo, empresa: o.empresa, imagem: o.imagem, descricao: o.descricao, precoPromo: o.precoPromo, precoOriginal: o.precoOriginal,
      categoriaId: o.categoriaId, condicoes: o.condicoes, inicio: o.inicio, fim: o.fim, destino: o.destino, indisponivel: false };
  };
  /* ---- Desconto no balcão (oferta tipo 'desconto'): o cliente mostra o cupom ao vivo no estabelecimento. Sem Acessos; limite de uso é local (por aparelho). ---- */
  AL.descPct = (orig, desc) => { orig = Number(orig); desc = Number(desc); return orig > 0 && desc >= 0 && desc < orig ? Math.round((1 - desc / orig) * 100) : 0; };
  const DIAS = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
  AL.descDiasTxt = dias => {
    const d = [...new Set((dias || []).map(Number))].filter(n => n >= 0 && n <= 6).sort((a, b) => a - b);
    if (!d.length || d.length === 7) return '';
    const gr = []; d.forEach(n => { const g = gr[gr.length - 1]; if (g && g[g.length - 1] === n - 1) g.push(n); else gr.push([n]); });
    return gr.map(g => g.length >= 3 ? DIAS[g[0]] + ' a ' + DIAS[g[g.length - 1]] : g.map(n => DIAS[n]).join(', ')).join(', ');
  };
  AL.descQuandoTxt = v => [AL.descDiasTxt(v.dias), v.horaIni && v.horaFim ? `das ${v.horaIni} às ${v.horaFim}` : ''].filter(Boolean).join(', ');
  const h2m = h => { const [a, b] = String(h || '0:0').split(':'); return (parseInt(a, 10) || 0) * 60 + (parseInt(b, 10) || 0); };
  AL.descAgora = (v, agora) => {
    agora = agora || new Date(); const dias = (v.dias || []).map(Number), motivo = 'Este desconto vale ' + AL.descQuandoTxt(v) + '.';
    if (dias.length && dias.length < 7 && !dias.includes(agora.getDay())) return { ok: false, motivo };
    if (v.horaIni && v.horaFim) { const m = agora.getHours() * 60 + agora.getMinutes(), a = h2m(v.horaIni), b = h2m(v.horaFim); if (!(a <= b ? m >= a && m <= b : m >= a || m <= b)) return { ok: false, motivo }; }
    return { ok: true };
  };
  const DK = 'acessos.descontos.v1';
  AL.descUso = {
    get: id => (AL.store.get(DK, null) || {})[id] || { total: 0, ultimoDia: '' },
    registrar(id) { const m = AL.store.get(DK, null) || {}; const u = m[id] || { total: 0, ultimoDia: '' }; m[id] = { total: u.total + 1, ultimoDia: AL.hoje() }; AL.store.set(DK, m); },
    pode(v) { const u = AL.descUso.get(v.id); if (v.limiteUso === 'dia' && u.ultimoDia === AL.hoje()) return { ok: false, motivo: 'Você já usou este desconto hoje. Volte amanhã.' }; if (v.limiteUso === 'unico' && u.total >= 1) return { ok: false, motivo: 'Você já usou este desconto.' }; return { ok: true }; }
  };
  AL.descDisponivel = v => { const a = AL.descAgora(v); return a.ok ? AL.descUso.pode(v) : a; };
  AL.ofertasPublicas = () => AL.cat.ofertas.filter(o => AL.statusEfetivo(o) === 'ativa').map(AL.ofertaView).filter(Boolean);
  AL.ofertasDestaque = app => AL.cat.ofertas.filter(o => AL.statusEfetivo(o) === 'ativa' && o.destaque && (app === 'acessos' ? o.destaque.acessosHome : o.destaque.lojaHome)).map(AL.ofertaView).filter(Boolean);

  /* ---------------- destinos (links) ---------------- */
  /* aceita só http(s) com domínio de verdade (ex.: youtube.com); "texto-solto" não é link */
  AL.safeUrl = u => {
    u = String(u || '').trim(); if (!u || /\s/.test(u)) return '';
    if (!/^[a-z][a-z0-9+.-]*:/i.test(u)) u = 'https://' + u;
    if (!/^https?:\/\//i.test(u)) return '';
    try { const h = new URL(u).hostname; if (!h || (h.indexOf('.') < 0 && h !== 'localhost')) return ''; } catch (e) { return ''; }
    return u;
  };
  /* número do WhatsApp: precisa ter DDD (10 ou 11 dígitos) ou já vir com o código do país (12 a 15 dígitos) */
  AL.waNumber = raw => { let d = String(raw || '').replace(/\D/g, ''); if (!d) return ''; if (d.length >= 10 && d.length <= 11) d = '55' + d; return (d.length >= 12 && d.length <= 15) ? d : ''; };
  AL.waLink = (num, texto) => { const n = AL.waNumber(num); if (!n) return ''; return 'https://wa.me/' + n + (texto ? '?text=' + encodeURIComponent(texto) : ''); };
  AL.dest = {
    TIPOS: { whatsapp: 'WhatsApp', instagram: 'Instagram', website: 'Website', maps: 'Google Maps', video: 'Vídeo', oferta: 'Página interna de oferta', nenhum: 'Sem link (apenas exibição)' },
    resolve(d) {
      if (!d || !d.tipo || d.tipo === 'nenhum') return null;
      const v = String(d.valor || '').trim();
      switch (d.tipo) {
        case 'whatsapp': { const h = AL.waLink(v, d.mensagem); return h ? { href: h, ext: true } : null; }
        case 'instagram': { if (!v) return null; if (/^https?:\/\//i.test(v) || /instagram\.com/i.test(v)) { const u = AL.safeUrl(v); return u ? { href: u, ext: true } : null; } return { href: 'https://instagram.com/' + encodeURIComponent(v.replace(/^@/, '')), ext: true }; }
        case 'website': case 'video': { const u = AL.safeUrl(v); return u ? { href: u, ext: true } : null; }
        case 'maps': { if (!v) return null; if (/^https?:\/\//i.test(v)) { const u = AL.safeUrl(v); return u ? { href: u, ext: true } : null; } return { href: 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(v), ext: true }; }
        case 'oferta': return v ? { href: '#/oferta/' + encodeURIComponent(v), ext: false } : null;
      }
      return null;
    },
    attrs(r) { return r ? ` href="${AL.esc(r.href)}"` + (r.ext ? ' target="_blank" rel="noopener noreferrer"' : '') : ''; }
  };

  /* ---------------- códigos: validação e devolução ---------------- */
  function cyrb53(str, seed = 0) {
    let h1 = 0xdeadbeef ^ seed, h2 = 0x41c6ce57 ^ seed;
    for (let i = 0, ch; i < str.length; i++) { ch = str.charCodeAt(i); h1 = Math.imul(h1 ^ ch, 2654435761); h2 = Math.imul(h2 ^ ch, 1597334677); }
    h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
    h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
    return 4294967296 * (2097151 & h2) + (h1 >>> 0);
  }
  AL.hash53 = cyrb53;
  const ALF = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  AL.randStr = n => { const a = new Uint32Array(n); (window.crypto || {}).getRandomValues ? crypto.getRandomValues(a) : a.forEach((_, i) => { a[i] = Math.floor(Math.random() * 4e9); }); return Array.from(a, x => ALF[x % ALF.length]).join(''); };
  AL.gerarCodigoValidacao = () => { const s = AL.randStr(8); return s.slice(0, 4) + '-' + s.slice(4); };
  AL.novoSegredo = () => AL.randStr(24);
  AL.pedidoId = n => 'PED-' + String(n).padStart(6, '0');
  const chk = (seg, corpo) => cyrb53(seg + '|' + corpo).toString(36).toUpperCase().padStart(4, '0').slice(-4);
  AL.devol = {
    gerar(segredo, valor, pedidoNum, serial) {
      const V = Math.max(0, Math.min(46655, Math.floor(valor))).toString(36).toUpperCase().padStart(3, '0');
      const O = Math.max(0, Math.min(1679615, Math.floor(pedidoNum))).toString(36).toUpperCase().padStart(4, '0');
      const S = Math.max(0, Math.min(35, Math.floor(serial || 0))).toString(36).toUpperCase();
      const C = chk(segredo, V + O + S);
      return `DEV-${V}-${O}${S}-${C}`;
    },
    validar(segredo, texto) {
      const n = AL.normCodigo(texto);
      const m = /^DEV([0-9A-Z]{3})([0-9A-Z]{4})([0-9A-Z])([0-9A-Z]{4})$/.exec(n);
      if (!m) return { ok: false };
      if (chk(segredo, m[1] + m[2] + m[3]) !== m[4]) return { ok: false };
      const valor = parseInt(m[1], 36), pedidoNum = parseInt(m[2], 36);
      if (!(valor > 0)) return { ok: false };
      return { ok: true, valor, pedidoNum, pedido: AL.pedidoId(pedidoNum), norm: n, codigo: `DEV-${m[1]}-${m[2]}${m[3]}-${m[4]}` };
    }
  };

  /* ---------------- anúncios e patrocinadores ---------------- */
  const FKEY = 'acessos.freq.v1', LKEY = 'acessos.lastad.v1';
  const visto = new Set();
  const PESO = { baixa: 1, normal: 2, alta: 4 };
  const freqHoje = () => { let f = AL.store.get(FKEY, null); const h = AL.hoje(); if (!f || f.d !== h) f = { d: h, c: {} }; return f; };
  AL.POSICOES = { A2: 'Acessos · Home (secundário)', A3: 'Acessos · Carteira', A4: 'Acessos · Tela de resgate', L2: 'Loja · Catálogo (entre produtos)', L3: 'Loja · Destaques/ofertas', L4: 'Loja · Detalhes do produto' };
  AL.ads = {
    ok(a) {
      if (AL.statusEfetivo(a) !== 'ativa') return false;
      const lim = Number(a.frequencia) || 0; if (!lim) return true;
      if (visto.has(a.id)) return true;
      return (freqHoje().c[a.id] || 0) < lim;
    },
    eligible(pos) { return AL.cat.anuncios.filter(a => (a.posicoes || []).includes(pos) && AL.ads.ok(a)); },
    pick(pos, n = 1) {
      let c = AL.ads.eligible(pos); const last = (AL.store.get(LKEY, {}) || {})[pos]; const out = [];
      while (out.length < n && c.length) {
        let pool = c;
        if (out.length === 0 && c.length > 1 && last) pool = c.filter(a => a.id !== last);
        const tot = pool.reduce((s, a) => s + (PESO[a.prioridade] || 2), 0); let r = Math.random() * tot, x = pool[0];
        for (const a of pool) { r -= (PESO[a.prioridade] || 2); if (r <= 0) { x = a; break; } }
        out.push(x); c = c.filter(a => a !== x);
      }
      if (out[0]) { const l = AL.store.get(LKEY, {}) || {}; l[pos] = out[0].id; AL.store.set(LKEY, l); }
      return out;
    },
    count(id) { if (visto.has(id)) return; visto.add(id); const f = freqHoje(); f.c[id] = (f.c[id] || 0) + 1; AL.store.set(FKEY, f); },
    sponsor(home) {
      const l = AL.cat.patrocinadores.filter(s => (s.homes || []).includes(home) && AL.statusEfetivo(s) === 'ativa');
      l.sort((a, b) => String(a.inicio || '').localeCompare(String(b.inicio || '')));
      return l[0] || null;
    }
  };
  const ytThumb = u => { const m = /(?:youtu\.be\/|v=|embed\/|shorts\/)([\w-]{11})/.exec(u || ''); return m ? 'https://img.youtube.com/vi/' + m[1] + '/hqdefault.jpg' : ''; };
  function wrapAd(cls, inner, d, preview, extra = '') {
    if (d && !preview) return `<a class="${cls}"${AL.dest.attrs(d)}${extra}>${inner}</a>`;
    return `<div class="${cls}"${extra}>${inner}</div>`;
  }
  AL.adHtml = function (a, opt = {}) {
    const preview = !!opt.preview;
    if (!preview) AL.ads.count(a.id);
    const d = AL.dest.resolve(a.destino && a.destino.tipo ? a.destino : (a.formato === 'video' && a.videoUrl ? { tipo: 'video', valor: a.videoUrl } : null));
    const E = AL.esc, lab = '<span class="lab">Patrocinado</span>';
    const cta = d && a.cta ? `<span class="cta">${E(a.cta)}</span>` : (d ? '<span class="cta">Saiba mais</span>' : '');
    if (a.formato === 'banner') {
      const inner = `${lab}<div class="im"><img src="${E(AL.mediaUrl(a.imagem) || AL.PH)}" alt="${E(a.titulo || a.empresa || 'Anúncio')}" loading="lazy" decoding="async"></div>` +
        ((a.titulo || a.empresa) ? `<div class="cap"><div class="grow"><div class="co">${E(a.empresa)}</div><div class="ti">${E(a.titulo)}</div></div>${cta}</div>` : '');
      return wrapAd('ad banner', inner, d, preview);
    }
    if (a.formato === 'video') {
      const th = AL.mediaUrl(a.imagem) || ytThumb(a.videoUrl) || AL.PH;
      const inner = `${lab}<div class="im"><img src="${E(th)}" alt="" loading="lazy" decoding="async"><div class="play"><span>${AL.icoFill('play')}</span></div></div>` +
        `<div class="cap"><div class="co">${E(a.empresa)}</div><div class="ti">${E(a.titulo)}</div>${a.descricao ? `<div class="ds">${E(a.descricao)}</div>` : ''}<span class="cta">${E(a.cta || 'Assistir')}</span></div>`;
      return wrapAd('ad video', inner, d, preview);
    }
    const inner = `${lab}<div class="im"><img src="${E(AL.mediaUrl(a.imagem) || AL.PH)}" alt="" loading="lazy" decoding="async"></div>` +
      `<div class="tx"><div class="co">${E(a.empresa)}</div><div class="ti">${E(a.titulo)}</div>${a.descricao ? `<div class="ds">${E(a.descricao)}</div>` : ''}${cta}</div>`;
    return wrapAd('ad card', inner, d, preview);
  };
  AL.sponsorHtml = function (s, opt = {}) {
    if (!s) return '';
    const E = AL.esc, d = AL.dest.resolve(s.destino);
    const img = AL.mediaUrl(s.imagem) || AL.PH;
    const midia = s.imagemTipo === 'banner'
      ? `<div class="sbn"><img src="${E(img)}" alt="" loading="lazy" decoding="async"></div><div><div class="sn">${E(s.empresa)}</div><div class="stx">${E(s.texto)}</div>`
      : `<div class="sb"><div class="sim"><img src="${E(img)}" alt="" loading="lazy" decoding="async"></div><div class="grow"><div class="sn">${E(s.empresa)}</div><div class="stx">${E(s.texto)}</div>`;
    const cta = d ? `<span class="scta">${E(s.cta || 'Saiba mais')}</span>` : '';
    const fim = s.imagemTipo === 'banner' ? '</div>' : '</div></div>';
    const inner = `<div class="sl">${AL.ico('shield')} Patrocinador principal</div>${midia}${cta}${fim}`;
    return wrapAd('sponsor', inner, d, !!opt.preview);
  };
  AL.slot = (pos, n = 1) => AL.ads.pick(pos, n).map(a => `<div class="adslot" data-pos="${pos}">${AL.adHtml(a)}</div>`).join('');
  /* bloco pronto: sorteia uma única vez e só gera a seção se houver anúncio elegível */
  AL.slotBlock = (pos, n = 1) => { const h = AL.slot(pos, n); return h ? `<section class="blk">${h}</section>` : ''; };

  /* ---------------- texto longo ---------------- */
  AL.prose = function (t) {
    const lines = String(t || '').split('\n'); let h = '', ul = false, p = [];
    const flush = () => { if (p.length) { h += '<p>' + p.join('<br>') + '</p>'; p = []; } };
    lines.forEach(l => {
      const s = l.trim();
      if (/^[-•]\s+/.test(s)) { flush(); if (!ul) { h += '<ul>'; ul = true; } h += '<li>' + AL.esc(s.replace(/^[-•]\s+/, '')) + '</li>'; }
      else { if (ul) { h += '</ul>'; ul = false; } if (!s) flush(); else if (/^#\s+/.test(s)) { flush(); h += '<h3>' + AL.esc(s.replace(/^#\s+/, '')) + '</h3>'; } else p.push(AL.esc(s)); }
    });
    flush(); if (ul) h += '</ul>'; return h;
  };

  /* ---------------- UI: toast, folha, confirmação ---------------- */
  AL.toast = function (msg, tipo = '', ms = 3200) {
    let c = AL.$('.toasts'); if (!c) { c = document.createElement('div'); c.className = 'toasts'; c.setAttribute('role', 'status'); c.setAttribute('aria-live', 'polite'); document.body.appendChild(c); }
    const t = document.createElement('div'); t.className = 'toast ' + tipo; t.textContent = msg; c.appendChild(t);
    setTimeout(() => t.remove(), ms);
  };
  AL.sheet = function (opt) {
    const ov = document.createElement('div'); ov.className = 'ov';
    ov.innerHTML = `<div class="sheet ${opt.largo ? 'wide' : ''}" role="dialog" aria-modal="true" aria-label="${AL.esc(opt.titulo || 'Janela')}">${opt.titulo ? `<h2>${AL.esc(opt.titulo)}</h2>` : ''}<div class="sbody">${opt.html || ''}</div></div>`;
    document.body.appendChild(ov);
    const prev = document.activeElement; let fechado = false;
    const kd = e => { if (e.key === 'Escape' && !opt.fixo) close(null); };
    function close(v) { if (fechado) return; fechado = true; ov.remove(); document.removeEventListener('keydown', kd); if (prev && prev.focus) try { prev.focus(); } catch (e) {} if (opt.onClose) opt.onClose(v); }
    ov.addEventListener('mousedown', e => { if (e.target === ov && !opt.fixo) close(null); });
    document.addEventListener('keydown', kd);
    const el = ov.querySelector('.sheet');
    const f = el.querySelector('[autofocus],input:not([type=hidden]):not([type=file]),textarea,select,button'); if (f && !opt.semFoco) f.focus();
    if (opt.onMount) opt.onMount(el, close);
    return { el, close };
  };
  AL.confirm = o => new Promise(res => {
    AL.sheet({
      titulo: o.titulo, fixo: !!o.fixo,
      html: `<div class="prose">${o.corpo || ''}</div><div class="acts"><button class="btn ghost" data-v="0">${AL.esc(o.cancel || 'Cancelar')}</button><button class="btn ${o.perigo ? 'danger' : (o.ouro ? 'gold' : '')}" data-v="1">${AL.esc(o.ok || 'Confirmar')}</button></div>`,
      onMount(el, close) { el.addEventListener('click', e => { const b = e.target.closest('[data-v]'); if (b) close(b.dataset.v === '1'); }); },
      onClose: v => res(!!v)
    });
  });
  AL.alert = (titulo, corpo, ok = 'Entendi') => new Promise(res => {
    AL.sheet({ titulo, html: `<div class="prose">${corpo}</div><div class="acts"><button class="btn" data-v="1">${AL.esc(ok)}</button></div>`,
      onMount(el, close) { el.addEventListener('click', e => { if (e.target.closest('[data-v]')) close(true); }); }, onClose: () => res(true) });
  });
  AL.copy = async function (txt, msg = 'Copiado!') {
    try { await navigator.clipboard.writeText(txt); }
    catch (e) { const ta = document.createElement('textarea'); ta.value = txt; ta.style.position = 'fixed'; ta.style.opacity = '0'; document.body.appendChild(ta); ta.select(); try { document.execCommand('copy'); } catch (x) {} ta.remove(); }
    AL.toast(msg, 'ok');
  };
  document.addEventListener('click', e => { const b = e.target.closest('[data-copy]'); if (b) { e.preventDefault(); AL.copy(b.dataset.copy, b.dataset.msg || 'Código copiado!'); } });

  /* ---------------- animações ---------------- */
  AL.reduzMovimento = () => window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  AL.countUp = function (el, de, para, ms = 900) {
    if (!el) return; if (AL.reduzMovimento() || de === para) { el.textContent = AL.int(para); return; }
    const t0 = performance.now();
    (function f(t) { const k = Math.min(1, (t - t0) / ms); const e = 1 - Math.pow(1 - k, 3); el.textContent = AL.int(Math.round(de + (para - de) * e)); if (k < 1) requestAnimationFrame(f); })(t0);
  };
  AL.flyCoin = function (alvo, modo) {
    return new Promise(res => {
      if (AL.reduzMovimento() || !alvo || !alvo.animate) { res(); return; }
      const c = document.createElement('div'); c.className = 'coin fly-coin'; if (modo === 'devolver') c.style.top = '72%'; document.body.appendChild(c);
      const r = alvo.getBoundingClientRect(), cr = c.getBoundingClientRect();
      const tx = (r.left + r.width / 2) - (cr.left + cr.width / 2), ty = (r.top + r.height / 2) - (cr.top + cr.height / 2);
      const a1 = c.animate([{ transform: 'scale(.2) rotateY(0deg)', opacity: 0 }, { transform: 'scale(1.3) rotateY(540deg)', opacity: 1, offset: .7 }, { transform: 'scale(1) rotateY(720deg)', opacity: 1 }], { duration: modo === 'devolver' ? 500 : 950, easing: 'ease-out', fill: 'forwards' });
      a1.onfinish = () => {
        const a2 = c.animate([{ transform: 'translate(0,0) scale(1)', opacity: 1 }, { transform: `translate(${tx}px,${ty}px) scale(.25)`, opacity: .9 }], { duration: 700, easing: 'cubic-bezier(.5,0,.3,1)', fill: 'forwards' });
        a2.onfinish = () => { c.remove(); try { alvo.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.1)' }, { transform: 'scale(1)' }], 380); } catch (e) {} res(); };
      };
    });
  };

  /* ---------------- rotas e navegação pública ---------------- */
  AL.parseHash = function () {
    const h = location.hash.replace(/^#\/?/, ''); const [p, qs] = h.split('?');
    const seg = (p || '').split('/').filter(Boolean).map(s => { try { return decodeURIComponent(s); } catch (e) { return s; } });
    const query = {}; new URLSearchParams(qs || '').forEach((v, k) => { query[k] = v; });
    return { seg, query };
  };
  AL.navHtml = function (app, ativo) {
    const esc = app === 'loja' ? '../acessos/#/notas' : '#/notas';
    const it = (k, href, ic, t) => `<a href="${href}" class="${ativo === k ? 'on' : ''}" ${ativo === k ? 'aria-current="page"' : ''}>${AL.ico(ic)}<span class="t">${t}</span></a>`;
    return `<nav class="bnav" aria-label="Navegação principal"><div class="in">` +
      it('inicio', '#/', 'home', 'Início') + it('ofertas', '#/ofertas', 'tag', 'Ofertas') +
      `<a href="${esc}" class="center ${ativo === 'notas' ? 'on' : ''}" aria-label="Escanear nota fiscal"><span class="orb">${AL.ico('scan')}</span><span class="t">Escanear nota</span></a>` +
      (AL.modoFid() ? it('carteira', '#/carteira', 'gift', 'Meus prêmios') : it('carteira', '#/carteira', 'wallet', 'Carteira')) + it('mais', '#/mais', 'dots', 'Mais') + `</div></nav>`;
  };
  AL.topbarHtml = function (opt = {}) {
    const c = AL.cfg();
    const logo = c.logo ? `<img src="${AL.esc(AL.mediaUrl(c.logo))}" alt="">` : `<div class="logo-dot">${AL.esc((c.nomePlataforma || 'A').charAt(0).toUpperCase())}</div>`;
    const back = opt.voltar ? `<a class="iconbtn" href="${AL.esc(opt.voltar)}" aria-label="Voltar">${AL.ico('back')}</a>` : '';
    const brand = opt.titulo ? `<div class="grow"><div class="t1">${AL.esc(opt.titulo)}</div><div class="t2">${AL.esc(opt.sub || c.nomePlataforma)}</div></div>`
      : `<div class="brand">${logo}<div style="min-width:0"><div class="t1">${AL.esc(opt.nome || c.nomePlataforma)}</div><div class="t2">${AL.esc(c.cidade)}</div></div></div>`;
    const pill = opt.semSaldo || AL.modoFid() ? '' : `<a class="pill-saldo" data-saldo-target href="${opt.saldoHref || '#/carteira'}" aria-label="Seu saldo">${AL.coinMini()}<span data-saldo>${AL.int(AL.user.get().saldo)}</span></a>`;
    return `<header class="topbar">${back}${brand}${pill}</header>`;
  };
  AL.estadoHtml = (ic, titulo, txt, extra = '') => `<div class="state"><div class="big">${ic}</div><h3>${AL.esc(titulo)}</h3><p>${txt}</p>${extra}</div>`;
  AL.carregandoHtml = () => '<div class="shell noNav"><div class="skel" style="margin-top:20px;min-height:120px"></div><div class="skel" style="margin-top:14px"></div><div class="skel" style="margin-top:14px"></div></div>';
})();
