/* admin-atl.js — atalhos da tela inicial, convite "Indicar um amigo" e botão Instalar app da aba Mais */
(function () {
  'use strict';
  const AL = window.AL, ADM = window.ADM, E = AL.esc;

  const guardar = l => { ADM.S.config.atalhos = l.map(a => ({ id: a.id, nome: a.nome, icone: a.icone, link: a.link || '', ativo: a.ativo !== false, destaque: !!a.destaque })); ADM.salvar(); };
  const padraoTxt = id => ({ loja: 'abre a Loja', contato: 'abre o WhatsApp cadastrado em Configurações', indicar: 'abre a tela “Indicar um amigo”', notas: 'abre a tela de notas fiscais' }[id] || '');

  ADM.V.atalhos = function () {
    const S = ADM.S, cv = S.config.convite, pw = S.config.pwa, l = AL.atalhos.lista();
    const html = `${ADM.pageHead('Atalhos e convite', `<button class="btn" id="at-novo">${AL.ico('plus')} Novo atalho</button>`)}
      <section class="card blk"><h3>Atalhos da tela inicial</h3>
        <p class="small muted">Aparecem abaixo do carrossel “Em alta”. Mude nome, ícone e link de cada um, troque a ordem, esconda ou crie atalhos novos. O atalho marcado como destaque ocupa a linha inteira em laranja.</p>
        <div class="col mt" id="at-list">${l.map((a, k) => `<div class="arow"><div class="thumb sm" style="display:grid;place-items:center;background:#fff3e6;color:var(--pri)">${AL.ico(a.icone || 'link')}</div>
          <div class="grow"><b>${E(a.nome)}</b> ${a.ativo === false ? '<span class="badge warn">Escondido</span>' : '<span class="badge ok">Visível</span>'} ${a.destaque ? '<span class="badge gold">Destaque</span>' : ''}${a.padrao ? '' : ' <span class="badge info">Criado por você</span>'}
            <div class="small muted">${a.link ? E(a.link) : 'Link padrão: ' + E(padraoTxt(a.id))}</div></div>
          <div class="acts-r"><button class="btn sm ghost" data-a="up" data-id="${E(a.id)}" aria-label="Mover para cima" ${k === 0 ? 'disabled' : ''}>${AL.ico('up')}</button><button class="btn sm ghost" data-a="dn" data-id="${E(a.id)}" aria-label="Mover para baixo" ${k === l.length - 1 ? 'disabled' : ''}>${AL.ico('down')}</button><button class="btn sm" data-a="ed" data-id="${E(a.id)}">${AL.ico('edit')} Editar</button>${a.padrao ? '' : `<button class="btn sm ghost" data-a="rm" data-id="${E(a.id)}" aria-label="Excluir">${AL.ico('trash')}</button>`}</div></div>`).join('')}</div>
        <button class="btn ghost mt" id="at-reset">Restaurar atalhos padrão</button></section>

      <section class="card blk mt2"><h3>Convite “Indicar um amigo”</h3>
        <label class="switch mt"><input type="checkbox" id="cv-ativo" ${cv.ativo !== false ? 'checked' : ''}><span>Ativar a tela de convite e a tela de boas-vindas</span></label>
        ${ADM.campo('cv-tit', 'Título da tela', cv.titulo, { req: 1 })}${ADM.campo('cv-txt', 'Texto explicativo', cv.texto, { area: 1 })}
        ${ADM.campo('cv-msg', 'Mensagem ao compartilhar', cv.mensagem, { area: 1, dica: 'Use {nome} para o nome da plataforma e {link} para o endereço do app.' })}
        ${ADM.campo('cv-link', 'Link do app (opcional)', cv.link, { ph: 'https://seu-usuario.github.io/seu-site/acessos/', dica: 'Vazio = o app usa o endereço em que ele está publicado. Preencha só se quiser outro endereço.' })}
        <h4 class="mt">Tela cheia de boas-vindas (para quem abre o QR code)</h4>
        ${ADM.campo('cv-bt', 'Título', cv.boasTitulo, { req: 1 })}${ADM.campo('cv-bx', 'Texto', cv.boasTexto, { area: 1 })}
        <div class="row" style="gap:12px"><div class="grow">${ADM.campo('cv-bb', 'Botão de instalar', cv.boasBotao, { req: 1 })}</div><div class="grow">${ADM.campo('cv-bc', 'Botão de continuar', cv.boasContinuar, { req: 1 })}</div></div>
        <div class="acts"><button class="btn soft" id="cv-prev">${AL.ico('eye')} Pré-visualizar boas-vindas</button><button class="btn" id="cv-save">Salvar convite</button></div></section>

      <section class="card blk mt2"><h3>Botão fixo “Instalar app” na aba Mais</h3>
        <p class="small muted">Este botão não some. Quem desinstalou o app sem querer encontra o caminho para instalar de novo.</p>
        <label class="switch mt"><input type="checkbox" id="mi-ativo" ${pw.maisAtivo !== false ? 'checked' : ''}><span>Mostrar o botão na aba Mais</span></label>
        ${ADM.campo('mi-tit', 'Título do botão', pw.maisTitulo, { req: 1 })}${ADM.campo('mi-txt', 'Texto de apoio', pw.maisTexto, { area: 1 })}
        <button class="btn mt" id="mi-save">Salvar botão</button></section>`;
    return { html, after(b) {
      b.querySelector('#at-novo').onclick = () => ADM.formAtalho();
      b.querySelector('#at-reset').onclick = async () => { if (!(await AL.confirm({ titulo: 'Restaurar atalhos padrão?', ok: 'Restaurar', corpo: '<p>Os atalhos voltam aos nomes, ícones e links originais. Os que você criou serão excluídos.</p>' }))) return; S.config.atalhos = []; ADM.salvar(); AL.toast('Atalhos restaurados', 'ok'); ADM.render(); };
      b.querySelector('#at-list').addEventListener('click', async e => {
        const t = e.target.closest('[data-a]'); if (!t || t.disabled) return; const ls = AL.atalhos.lista(), a = ls.find(x => x.id === t.dataset.id); if (!a) return; const k = ls.indexOf(a);
        if (t.dataset.a === 'ed') return ADM.formAtalho(a.id);
        if (t.dataset.a === 'up' || t.dataset.a === 'dn') { const n = k + (t.dataset.a === 'up' ? -1 : 1); if (n < 0 || n >= ls.length) return; ls.splice(k, 1); ls.splice(n, 0, a); guardar(ls); return ADM.render(); }
        if (t.dataset.a === 'rm') { if (!(await AL.confirm({ titulo: 'Excluir atalho?', perigo: true, ok: 'Excluir', corpo: `<p>Excluir o atalho <b>${E(a.nome)}</b>?</p>` }))) return; ls.splice(k, 1); guardar(ls); AL.toast('Excluído', 'ok'); ADM.render(); }
      });
      const lerCv = () => ({ ativo: ADM.v(b, 'cv-ativo'), titulo: ADM.v(b, 'cv-tit'), texto: ADM.v(b, 'cv-txt'), mensagem: ADM.v(b, 'cv-msg'), link: ADM.v(b, 'cv-link'), boasTitulo: ADM.v(b, 'cv-bt'), boasTexto: ADM.v(b, 'cv-bx'), boasBotao: ADM.v(b, 'cv-bb'), boasContinuar: ADM.v(b, 'cv-bc') });
      b.querySelector('#cv-prev').onclick = () => { const antes = S.config.convite; S.config.convite = Object.assign({}, antes, lerCv()); try { AL.convite.bemVindo(true); } finally { S.config.convite = antes; } };
      b.querySelector('#cv-save').onclick = () => {
        const d = lerCv(); let ok = true;
        ok = ADM.erro(b, 'cv-tit', d.titulo ? '' : 'Informe o título.') && ok; ok = ADM.erro(b, 'cv-bt', d.boasTitulo ? '' : 'Informe o título.') && ok;
        ok = ADM.erro(b, 'cv-bb', d.boasBotao ? '' : 'Informe o texto do botão.') && ok; ok = ADM.erro(b, 'cv-bc', d.boasContinuar ? '' : 'Informe o texto do botão.') && ok;
        ok = ADM.erro(b, 'cv-link', !d.link || /^https?:\/\/\S+$/i.test(d.link) ? '' : 'Use um endereço completo, começando com https://') && ok;
        ok = ADM.erro(b, 'cv-msg', /\{link\}/.test(d.mensagem) ? '' : 'Inclua {link} na mensagem para o amigo receber o endereço.') && ok;
        if (!ok) return; Object.assign(S.config.convite, d); ADM.salvar(); AL.toast('Convite salvo', 'ok'); ADM.render();
      };
      b.querySelector('#mi-save').onclick = () => {
        const t = ADM.v(b, 'mi-tit'); if (!ADM.erro(b, 'mi-tit', t ? '' : 'Informe o título do botão.')) return;
        Object.assign(S.config.pwa, { maisAtivo: ADM.v(b, 'mi-ativo'), maisTitulo: t, maisTexto: ADM.v(b, 'mi-txt') }); ADM.salvar(); AL.toast('Botão salvo', 'ok'); ADM.render();
      };
    } };
  };

  ADM.formAtalho = function (id) {
    const ls = AL.atalhos.lista(), a = id ? ls.find(x => x.id === id) : null;
    AL.sheet({
      titulo: a ? 'Editar atalho' : 'Novo atalho', largo: true, fixo: true, semFoco: true,
      html: `<div>${ADM.campo('at-nome', 'Nome do atalho', a && a.nome, { req: 1, ph: 'Ex.: Cardápio' })}
        <label class="f">Ícone</label><div class="icpick" id="at-ics">${AL.atalhos.ICONES.map(n => `<label title="${n}"><input type="radio" name="at-ic" value="${n}" ${(a ? a.icone : 'link') === n ? 'checked' : ''}><span>${AL.ico(n)}</span></label>`).join('')}</div>
        ${ADM.campo('at-link', a && a.padrao ? 'Link (opcional)' : 'Link', a && a.link, { req: a && a.padrao ? 0 : 1, ph: 'https://...  ou  #/ofertas', dica: a && a.padrao ? `Vazio = link padrão (${padraoTxt(a.id)}). Aceita endereço https://, telefone tel:, ou uma tela do app como #/ofertas.` : 'Endereço https://, telefone (tel:+5562999999999) ou uma tela do app (#/ofertas, #/carteira, #/notas, #/mais).' })}
        <label class="switch mt"><input type="checkbox" id="at-ativo" ${!a || a.ativo !== false ? 'checked' : ''}><span>Mostrar este atalho na tela inicial</span></label>
        <label class="switch mt"><input type="checkbox" id="at-dest" ${a && a.destaque ? 'checked' : ''}><span>Destaque (linha inteira, em laranja)</span></label>
        <div class="acts"><button class="btn ghost" id="at-cancel">Cancelar</button><button class="btn" id="at-save">Salvar atalho</button></div></div>`,
      onMount(el, close) {
        el.querySelector('#at-cancel').onclick = () => close(null);
        el.querySelector('#at-save').onclick = () => {
          const nome = ADM.v(el, 'at-nome'), link = ADM.v(el, 'at-link'), ic = (el.querySelector('input[name=at-ic]:checked') || {}).value || 'link'; let ok = true;
          ok = ADM.erro(el, 'at-nome', nome ? '' : 'Informe o nome do atalho.') && ok;
          const valido = /^(https?:\/\/\S+|tel:\S+|mailto:\S+|sms:\S+|#\/\S*|\.\.\/\S*)$/i.test(link);
          ok = ADM.erro(el, 'at-link', (!link && a && a.padrao) || valido ? '' : (link ? 'Link inválido. Use https://..., tel:..., ou #/tela.' : 'Informe o link do atalho.')) && ok;
          if (!ok) return;
          const dados = { nome, icone: ic, link, ativo: ADM.v(el, 'at-ativo'), destaque: ADM.v(el, 'at-dest') };
          if (a) Object.assign(ls.find(x => x.id === a.id), dados); else ls.push(Object.assign({ id: AL.rid('at') }, dados));
          guardar(ls); close(true); AL.toast('Atalho salvo', 'ok'); ADM.render();
        };
      }
    });
  };
})();
