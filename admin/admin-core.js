/* ==========================================================
   admin-core.js — estado local do Admin, mídias (IndexedDB),
   imagens, exportação de atualização (ZIP) e backup.
   O login é apenas uma barreira visual local (não é segurança).
   ========================================================== */
(function () {
  'use strict';
  const AL = window.AL, E = AL.esc;
  const ADM = (window.ADM = { S: null, R: [], meta: {}, midiaCache: {}, LIMITE_BAIXO: 3, V: {} });
  const K = { cat: 'admin.catalogo.v1', res: 'admin.resgates.v1', meta: 'admin.meta.v1', senha: 'admin.senha.v1' };

  /* ---------- IndexedDB (mídias) ---------- */
  let db = null;
  function abrirDB() {
    return new Promise((ok, no) => {
      if (!window.indexedDB) return no(new Error('IndexedDB indisponível'));
      /* abre a versão atual; se o armazenamento "midias" faltar por qualquer motivo, sobe a versão e recria */
      const abre = v => {
        let r; try { r = v ? indexedDB.open('acessos-admin', v) : indexedDB.open('acessos-admin'); } catch (e) { return no(e); }
        r.onupgradeneeded = () => { if (!r.result.objectStoreNames.contains('midias')) r.result.createObjectStore('midias'); };
        r.onsuccess = () => {
          const d = r.result;
          if (!d.objectStoreNames.contains('midias')) { const nv = d.version + 1; d.close(); abre(nv); return; }
          db = d; ok(db);
        };
        r.onerror = () => no(r.error);
        r.onblocked = () => no(new Error('IndexedDB bloqueado por outra aba do painel'));
      };
      abre(0);
    });
  }
  const tx = (modo, fn) => new Promise((ok, no) => { const t = db.transaction('midias', modo); const s = t.objectStore('midias'); const r = fn(s); t.oncomplete = () => ok(r && r.result); t.onerror = () => no(t.error); t.onabort = () => no(t.error); });
  ADM.midia = {
    salvar: async (p, blob) => { await tx('readwrite', s => s.put(blob, p)); ADM.midiaCache[p] = URL.createObjectURL(blob); },
    obter: p => tx('readonly', s => s.get(p)),
    chaves: () => tx('readonly', s => s.getAllKeys()),
    limpar: async () => { await tx('readwrite', s => s.clear()); Object.values(ADM.midiaCache).forEach(u => URL.revokeObjectURL(u)); ADM.midiaCache = {}; }
  };
  /* um registro de imagem inválido/corrompido é ignorado: não pode desligar todo o armazenamento de imagens */
  async function carregarCacheMidias() {
    const ks = await ADM.midia.chaves();
    for (const k of ks) {
      try {
        const b = await ADM.midia.obter(k);
        if (b instanceof Blob) ADM.midiaCache[k] = URL.createObjectURL(b);
        else { ADM.midiaInvalidas = (ADM.midiaInvalidas || []).concat(k); }
      } catch (e) { ADM.midiaInvalidas = (ADM.midiaInvalidas || []).concat(k); }
    }
  }

  /* ---------- estado ---------- */
  const conteudoHash = S => {
    const c = Object.assign({}, S); delete c.versao; delete c.atualizadoEm;
    return ALZip.crc32(new TextEncoder().encode(AL.stable(c))).toString(36);
  };
  ADM.hashAtual = () => conteudoHash(ADM.S);
  ADM.pendente = () => ADM.meta.hashExportado !== ADM.hashAtual();
  ADM.salvar = () => {
    AL.store.set(K.cat, ADM.S); AL.store.set(K.res, ADM.R); AL.store.set(K.meta, ADM.meta);
    const b = AL.$('#pend-badge'); if (b) b.classList.toggle('hidden', !ADM.pendente());
  };
  ADM.definirCatalogo = c => { ADM.S = AL.normalizarCatalogo(c); AL.cat = ADM.S; };
  ADM.init = async function () {
    try { await abrirDB(); await carregarCacheMidias(); ADM.semIDB = false; } catch (e) { ADM.semIDB = true; }
    AL.mediaResolver = p => ADM.midiaCache[p] || ('../data/' + p + '?v=' + ((ADM.S && ADM.S.versao) || 0));
    ADM.R = AL.store.get(K.res, []) || [];
    ADM.meta = AL.store.get(K.meta, {}) || {};
    const salvo = AL.store.get(K.cat, null);
    if (salvo) { ADM.definirCatalogo(salvo); }
    else {
      let pub = null;
      try { const r = await fetch('../data/catalogo.json?_=' + Date.now(), { cache: 'no-store' }); if (r.ok) pub = await r.json(); } catch (e) {}
      ADM.definirCatalogo(pub || AL.catalogoVazio());
      ADM.meta.hashExportado = pub ? ADM.hashAtual() : null;
      ADM.meta.segredoExportado = pub ? ADM.S.config.segredoCodigos : null;
      ADM.meta.origem = pub ? 'publicado' : 'novo';
    }
    if (!ADM.S.config.segredoCodigos) ADM.S.config.segredoCodigos = AL.novoSegredo();
    ADM.salvar();
  };

  /* ---------- senha (barreira visual local) ---------- */
  ADM.hashSenha = async s => {
    const salt = 'acessos-admin-v1|' + s;
    try { if (crypto && crypto.subtle) { const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(salt)); return 's:' + Array.from(new Uint8Array(b), x => x.toString(16).padStart(2, '0')).join(''); } } catch (e) {}
    return 'f:' + AL.hash53(salt).toString(36);
  };
  /* Senha padrão pré-configurada (hash). Continua sendo apenas uma barreira visual local. Se o proprietário trocar a senha em Configurações, vale a nova. */
  ADM.SENHA_PADRAO = ['s:da2e183e585f2054629446c381562ddf01dbea3e05aca32beb29600292d22a21', 'f:2680tgcpujw'];
  ADM.temSenha = () => true;
  ADM.definirSenha = async s => AL.store.set(K.senha, await ADM.hashSenha(s));
  ADM.conferirSenha = async s => { const h = await ADM.hashSenha(s), salva = AL.store.get(K.senha, null); return salva ? salva === h : ADM.SENHA_PADRAO.includes(h); };
  ADM.logado = () => { try { return sessionStorage.getItem('admin.sessao') === '1'; } catch (e) { return false; } };
  ADM.entrar = () => { try { sessionStorage.setItem('admin.sessao', '1'); } catch (e) {} };
  ADM.sair = () => { try { sessionStorage.removeItem('admin.sessao'); } catch (e) {} };

  /* ---------- imagens ---------- */
  ADM.processarImagem = function (file, { max = 1200, png = false, prefixo = 'img' } = {}) {
    return new Promise((ok, no) => {
      if (!file || !/^image\//.test(file.type)) return no(new Error('Escolha um arquivo de imagem.'));
      const url = URL.createObjectURL(file), img = new Image();
      img.onload = () => {
        let w = img.naturalWidth || img.width || 800, h = img.naturalHeight || img.height || 800;
        const k = Math.min(1, max / Math.max(w, h)); w = Math.max(1, Math.round(w * k)); h = Math.max(1, Math.round(h * k));
        const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d');
        if (!png) { g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, h); }
        g.drawImage(img, 0, 0, w, h); URL.revokeObjectURL(url);
        c.toBlob(b => {
          if (!b) return no(new Error('Não foi possível processar a imagem.'));
          ok({ blob: b, path: `media/${prefixo}-${Date.now().toString(36)}${AL.randStr(3).toLowerCase()}.${png ? 'png' : 'jpg'}` });
        }, png ? 'image/png' : 'image/jpeg', 0.82);
      };
      img.onerror = () => { URL.revokeObjectURL(url); no(new Error('Não foi possível ler esta imagem.')); };
      img.src = url;
    });
  };
  /* campo de imagem reutilizável: <div class="imgfield" data-val="path"> */
  ADM.campoImagem = (id, valor, o = {}) => `<div class="imgfield" id="${id}" data-val="${E(valor || '')}" data-max="${o.max || 1200}" data-png="${o.png ? 1 : 0}" data-pre="${E(o.prefixo || 'img')}">
    <div class="imgprev">${valor ? `<img src="${E(AL.mediaUrl(valor))}" alt="">` : '<span class="muted small">Sem imagem</span>'}</div>
    <div class="col" style="gap:6px"><label class="btn sm soft">${AL.ico('image')} <span>${valor ? 'Trocar imagem' : 'Escolher / tirar foto'}</span><input type="file" accept="image/*" class="sr"></label>
    <button type="button" class="btn sm ghost ${valor ? '' : 'hidden'}" data-rm>Remover</button><span class="hint">${E(o.dica || 'A imagem é reduzida e comprimida automaticamente.')}</span></div></div>`;
  ADM.ligarImagens = function (root) {
    AL.$$('.imgfield', root).forEach(f => {
      const prev = f.querySelector('.imgprev'), inp = f.querySelector('input[type=file]'), rm = f.querySelector('[data-rm]'), lab = f.querySelector('label span');
      const set = v => {
        f.dataset.val = v || '';
        prev.innerHTML = v ? `<img src="${E(AL.mediaUrl(v))}" alt="">` : '<span class="muted small">Sem imagem</span>';
        rm.classList.toggle('hidden', !v); lab.textContent = v ? 'Trocar imagem' : 'Escolher / tirar foto';
      };
      inp.addEventListener('change', async () => {
        const file = inp.files[0]; if (!file) return;
        try {
          if (ADM.semIDB) throw new Error('Este navegador não permite guardar imagens do Admin (IndexedDB indisponível).');
          const r = await ADM.processarImagem(file, { max: +f.dataset.max, png: f.dataset.png === '1', prefixo: f.dataset.pre });
          await ADM.midia.salvar(r.path, r.blob); set(r.path); AL.toast('Imagem otimizada e adicionada', 'ok');
        } catch (e) { AL.toast(e.message || 'Falha ao processar a imagem', 'err'); }
        inp.value = '';
      });
      rm.addEventListener('click', () => set(''));
    });
  };
  ADM.valImagem = (root, id) => { const f = AL.$('#' + id, root); return f ? f.dataset.val : ''; };

  /* ---------- mídias referenciadas ---------- */
  ADM.midiasReferenciadas = function () {
    const S = ADM.S, s = new Set();
    const add = p => { if (p) s.add(p); };
    add(S.config.logo); S.categorias.forEach(c => add(c.imagem)); S.produtos.forEach(p => add(p.imagem));
    S.ofertas.forEach(o => add(o.imagem)); S.anuncios.forEach(a => add(a.imagem)); S.patrocinadores.forEach(p => add(p.imagem));
    (S.popups || []).forEach(x => add(x.imagem));
    (S.stories || []).forEach(x => add(x.imagem)); add((S.config.stories || {}).imagem);
    (S.comercios || []).forEach(c => { add(c.logo); if (c.programa) { add(c.programa.imagem); (c.programa.premios || []).forEach(x => add(x && x.imagem)); } });
    return Array.from(s);
  };
  async function blobMidia(p) {
    if (ADM.midiaCache[p] && !ADM.semIDB) { const b = await ADM.midia.obter(p); if (b instanceof Blob) return b; }
    try { const r = await fetch('../data/' + p + '?_=' + Date.now(), { cache: 'no-store' }); if (r.ok) return await r.blob(); } catch (e) {}
    return null;
  }

  /* ---------- exportar atualização ---------- */
  ADM.resumoExport = async function () {
    const S = ADM.S, refs = ADM.midiasReferenciadas(), ausentes = [];
    for (const p of refs) { if (!(await blobMidia(p))) ausentes.push(p); }
    return { refs, ausentes, versaoNova: (S.versao || 0) + 1 };
  };
  const LEIA_ME = v => `ATUALIZAÇÃO DO CATÁLOGO — versão ${v}\n\nComo publicar (GitHub Pages):\n1. Descompacte este arquivo ZIP no seu computador (ele contém a pasta "data").\n2. No GitHub, abra o repositório onde os apps estão publicados.\n3. Entre na pasta "data" do repositório e envie (Upload files) o conteúdo da pasta "data" deste ZIP:\n   catalogo.json, versao.json e a pasta media. Substitua os arquivos existentes.\n   (Dica: se a pasta "media" antiga tiver imagens que não são mais usadas, pode apagá-las depois.)\n4. Confirme (Commit changes) e aguarde 1 a 3 minutos o GitHub Pages publicar.\n5. Abra os apps (Acessos e Loja) e confira se o aviso "Catálogo atualizado" aparece.\n\nObservação: a publicação NÃO é automática. Os apps só mudam depois que você enviar estes arquivos ao GitHub.\n`;
  ADM.exportar = async function () {
    const S = ADM.S, vAnterior = S.versao, atAnterior = S.atualizadoEm;
    try {
      const refs = ADM.midiasReferenciadas(); const arquivos = [];
      for (const p of refs) { const b = await blobMidia(p); if (b) arquivos.push({ nome: 'data/' + p, dados: b }); }
      const extra = await ADM.arquivosApp(blobMidia); for (const x of extra) arquivos.push(x);
      S.versao = (vAnterior || 0) + 1; S.atualizadoEm = new Date().toISOString();
      const publicar = Object.assign({}, S, { config: Object.assign({}, S.config, { pwa: Object.assign({}, S.config.pwa, { arquivos: true }) }) });
      const json = JSON.stringify(publicar, null, 1);
      arquivos.unshift({ nome: 'LEIA-ME.txt', dados: LEIA_ME(S.versao) });
      arquivos.unshift({ nome: 'data/versao.json', dados: JSON.stringify({ versao: S.versao, atualizadoEm: S.atualizadoEm }) });
      arquivos.unshift({ nome: 'data/catalogo.json', dados: json });
      const blob = await ALZip.criar(arquivos);
      const d = new Date(), p2 = n => String(n).padStart(2, '0');
      const nome = `acessos-atualizacao-v${S.versao}-${d.getFullYear()}${p2(d.getMonth() + 1)}${p2(d.getDate())}-${p2(d.getHours())}${p2(d.getMinutes())}.zip`;
      const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = nome; document.body.appendChild(a); a.click();
      setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 4000);
      ADM.meta.hashExportado = ADM.hashAtual(); ADM.meta.segredoExportado = S.config.segredoCodigos; ADM.meta.ultimaExportacao = S.atualizadoEm; ADM.meta.ultimaVersao = S.versao; ADM.meta.ultimoArquivo = nome;
      ADM.salvar();
      return { ok: true, nome, versao: S.versao, qtdMidias: arquivos.length - 3 - 5, tamanho: blob.size };
    } catch (e) {
      S.versao = vAnterior; S.atualizadoEm = atAnterior; ADM.salvar();
      return { ok: false, erro: e.message || String(e) };
    }
  };

  /* ---------- backup administrativo ---------- */
  const b64 = blob => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(',')[1] || ''); r.onerror = () => no(r.error); r.readAsDataURL(blob); });
  const deB64 = (s, tipo) => { const bin = atob(s), u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return new Blob([u], { type: tipo || 'image/jpeg' }); };
  ADM.fazerBackup = async function () {
    const midias = {};
    if (!ADM.semIDB) { for (const k of await ADM.midia.chaves()) { const b = await ADM.midia.obter(k); if (b instanceof Blob) midias[k] = { tipo: b.type, dados: await b64(b) }; } }
    const dados = { tipo: 'acessos-backup-admin', formato: 1, geradoEm: new Date().toISOString(), catalogo: ADM.S, resgates: ADM.R, meta: { ultimaExportacao: ADM.meta.ultimaExportacao || null, ultimaVersao: ADM.meta.ultimaVersao || null }, midias };
    const blob = new Blob([JSON.stringify(dados)], { type: 'application/json' });
    const d = new Date(), p2 = n => String(n).padStart(2, '0');
    const nome = `acessos-backup-admin-${d.getFullYear()}${p2(d.getMonth() + 1)}${p2(d.getDate())}-${p2(d.getHours())}${p2(d.getMinutes())}.json`;
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = nome; document.body.appendChild(a); a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 4000);
    ADM.meta.ultimoBackup = new Date().toISOString(); ADM.salvar();
    return { nome, midias: Object.keys(midias).length, tamanho: blob.size };
  };
  ADM.lerBackup = async function (file) {
    let d; try { d = JSON.parse(await file.text()); } catch (e) { throw new Error('O arquivo não é um backup válido (não foi possível ler o conteúdo).'); }
    if (!d || d.tipo !== 'acessos-backup-admin') throw new Error('Este arquivo não é um backup do Admin do Acessos.');
    if (!d.catalogo || typeof d.catalogo !== 'object' || !Array.isArray(d.catalogo.produtos) || !Array.isArray(d.catalogo.categorias)) throw new Error('O backup está incompleto ou corrompido (catálogo ausente).');
    if (!Array.isArray(d.resgates)) throw new Error('O backup está incompleto ou corrompido (registros de resgates ausentes).');
    if (d.midias && typeof d.midias !== 'object') throw new Error('O backup está corrompido (mídias).');
    return d;
  };
  ADM.restaurarBackup = async function (d) {
    const contador = Math.max(Number(ADM.S.contadorProdutos) || 0, Number(d.catalogo.contadorProdutos) || 0);
    if (!ADM.semIDB) {
      await ADM.midia.limpar();
      for (const [k, v] of Object.entries(d.midias || {})) await ADM.midia.salvar(k, deB64(v.dados, v.tipo));
    }
    ADM.definirCatalogo(d.catalogo); ADM.S.contadorProdutos = Math.max(ADM.S.contadorProdutos, contador);
    if (!ADM.S.config.segredoCodigos) ADM.S.config.segredoCodigos = AL.novoSegredo();
    ADM.R = d.resgates; ADM.meta.ultimaExportacao = (d.meta && d.meta.ultimaExportacao) || ADM.meta.ultimaExportacao;
    ADM.salvar();
  };
  ADM.importarCatalogo = async function (file) {
    let c; try { c = JSON.parse(await file.text()); } catch (e) { throw new Error('Não foi possível ler o arquivo JSON.'); }
    if (!c || !Array.isArray(c.produtos) || !Array.isArray(c.categorias)) throw new Error('Este arquivo não parece ser um catálogo do Acessos (catalogo.json).');
    const contador = Math.max(Number(ADM.S.contadorProdutos) || 0, Number(c.contadorProdutos) || 0);
    ADM.definirCatalogo(c); ADM.S.contadorProdutos = Math.max(ADM.S.contadorProdutos, contador);
    if (!ADM.S.config.segredoCodigos) ADM.S.config.segredoCodigos = AL.novoSegredo();
    ADM.salvar();
  };

  /* ---------- helpers ---------- */
  ADM.num = (v, def = NaN) => { const n = Number(String(v).replace(',', '.')); return isNaN(n) ? def : n; };
  ADM.ESTADO_ROTULO = { rascunho: 'Rascunho', agendada: 'Agendada', ativa: 'Ativa', pausada: 'Pausada', encerrada: 'Encerrada' };
  ADM.estadoBadge = it => { const s = AL.statusEfetivo(it); const cls = { ativa: 'ok', agendada: 'warn', pausada: 'warn', encerrada: 'err', rascunho: 'mut' }[s] || 'mut'; return `<span class="badge ${cls}">${ADM.ESTADO_ROTULO[s] || s}</span>`; };
  ADM.opts = (lista, atual) => lista.map(([v, t]) => `<option value="${E(v)}" ${String(v) === String(atual) ? 'selected' : ''}>${E(t)}</option>`).join('');
  ADM.campo = (id, rotulo, valor, o = {}) => `<label class="f" for="${id}">${E(rotulo)}${o.req ? ' <span class="req">*</span>' : ''}</label>` +
    (o.area ? `<textarea class="inp" id="${id}" rows="${o.rows || 3}" placeholder="${E(o.ph || '')}">${E(valor || '')}</textarea>` : `<input class="inp" id="${id}" type="${o.tipo || 'text'}" value="${E(valor == null ? '' : valor)}" placeholder="${E(o.ph || '')}" ${o.min != null ? `min="${o.min}"` : ''} ${o.max != null ? `max="${o.max}"` : ''} ${o.step ? `step="${o.step}"` : ''} ${o.inputmode ? `inputmode="${o.inputmode}"` : ''} autocomplete="off">`) +
    (o.dica ? `<div class="hint">${E(o.dica)}</div>` : '') + `<div class="hint err hidden" id="${id}-e"></div>`;
  ADM.erro = (root, id, msg) => { const e = AL.$('#' + id + '-e', root), i = AL.$('#' + id, root); if (e) { e.textContent = msg || ''; e.classList.toggle('hidden', !msg); } if (i) i.classList.toggle('bad', !!msg); return !msg; };
  ADM.v = (root, id) => { const e = AL.$('#' + id, root); return e ? (e.type === 'checkbox' ? e.checked : e.value.trim()) : ''; };
  ADM.checks = (nome, lista, marcados) => lista.map(([v, t]) => `<label class="switch small" style="margin:4px 14px 4px 0"><input type="checkbox" name="${nome}" value="${E(v)}" ${(marcados || []).includes(v) ? 'checked' : ''}><span>${E(t)}</span></label>`).join('');
  ADM.marcados = (root, nome) => AL.$$(`input[name="${nome}"]:checked`, root).map(i => i.value);
  /* campos de destino (tipo + valor) */
  ADM.destinoCampos = (prefixo, d, permitidos) => {
    d = d || { tipo: 'nenhum' };
    const tipos = Object.entries(AL.dest.TIPOS).filter(([k]) => !permitidos || permitidos.includes(k));
    return `<label class="f" for="${prefixo}-tipo">Destino do clique</label><select class="inp" id="${prefixo}-tipo">${ADM.opts(tipos.map(([k, t]) => [k, (permitidos && k === 'oferta') ? 'Página de detalhes desta oferta (interna)' : t]), d.tipo || 'nenhum')}</select>
      <div id="${prefixo}-valor-box"></div><div id="${prefixo}-cta-box"></div>`;
  };
  ADM.ligarDestino = (root, prefixo, d, opt) => {
    d = d || {}; opt = opt || {}; const tipo = AL.$('#' + prefixo + '-tipo', root), box = AL.$('#' + prefixo + '-valor-box', root), cta = AL.$('#' + prefixo + '-cta-box', root);
    const desenhar = () => {
      const t = tipo.value; const v = d.tipo === t ? d.valor : '';
      const ph = { whatsapp: 'Número com DDD, ex.: 62999999999', instagram: '@perfil ou link do Instagram', website: 'https://...', maps: 'Link do Google Maps ou endereço', video: 'https://youtube.com/...' }[t] || '';
      if (t === 'nenhum') box.innerHTML = '';
      else if (t === 'oferta' && opt.selfId) box.innerHTML = '<div class="hint">Abre a página de detalhes desta oferta dentro do app.</div>';
      else if (t === 'oferta') box.innerHTML = `<label class="f" for="${prefixo}-valor">Oferta de destino <span class="req">*</span></label><select class="inp" id="${prefixo}-valor"><option value="">Selecione…</option>${ADM.opts(ADM.S.ofertas.map(o => [o.id, (o.tipo === 'resgate' ? '[Resgate] ' : '[Comercial] ') + (o.titulo || (AL.produtoPorId(o.produtoId) || {}).nome || '(sem título)')]), v)}</select><div class="hint err hidden" id="${prefixo}-valor-e"></div>`;
      else box.innerHTML = `<label class="f" for="${prefixo}-valor">${t === 'maps' ? 'Link ou endereço' : 'Link / contato'} <span class="req">*</span></label><input class="inp" id="${prefixo}-valor" value="${E(v || '')}" placeholder="${E(ph)}" autocomplete="off"><div class="hint err hidden" id="${prefixo}-valor-e"></div>` + (t === 'whatsapp' ? `<label class="f" for="${prefixo}-msg">Mensagem inicial (opcional)</label><input class="inp" id="${prefixo}-msg" value="${E(d.tipo === t ? d.mensagem || '' : '')}">` : '');
      cta.innerHTML = t === 'nenhum' ? '' : `<label class="f" for="${prefixo}-texto">Texto do botão (CTA)</label><input class="inp" id="${prefixo}-texto" value="${E(d.texto || '')}" placeholder="Ex.: Ver oferta, Falar no WhatsApp">`;
    };
    tipo.addEventListener('change', desenhar); desenhar();
  };
  ADM.lerDestino = (root, prefixo, opt) => {
    opt = opt || {};
    const t = AL.$('#' + prefixo + '-tipo', root).value; if (t === 'nenhum') return { destino: { tipo: 'nenhum' }, ok: true };
    if (t === 'oferta' && opt.selfId) return { destino: { tipo: 'oferta', valor: opt.selfId, texto: ADM.v(root, prefixo + '-texto') }, ok: true };
    const valor = ADM.v(root, prefixo + '-valor'); const d = { tipo: t, valor, texto: ADM.v(root, prefixo + '-texto') };
    if (t === 'whatsapp') d.mensagem = ADM.v(root, prefixo + '-msg');
    let ok = true;
    if (!valor) ok = ADM.erro(root, prefixo + '-valor', 'Informe o destino.');
    else if (!AL.dest.resolve(d)) ok = ADM.erro(root, prefixo + '-valor', t === 'whatsapp' ? 'Número de WhatsApp inválido.' : 'Link inválido. Use um endereço http(s).');
    else ADM.erro(root, prefixo + '-valor', '');
    return { destino: d, ok };
  };
})();
