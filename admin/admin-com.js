/* admin-com.js — comércios parceiros (CNPJ) e programa de fidelidade por comércio */
(function () {
  'use strict';
  const AL = window.AL, ADM = window.ADM, E = AL.esc;

  /* prêmios do programa (aceita o formato antigo, de um prêmio só) */
  ADM.premiosDe = c => { const g = c && c.programa; if (!g) return []; if (Array.isArray(g.premios) && g.premios.length) return g.premios; return g.produto ? [{ id: 'p1', produto: g.produto, descricao: g.descricao, imagem: g.imagem, notasNecessarias: g.notasNecessarias, validade: g.validade, condicoes: g.condicoes }] : []; };

  function resumoPrograma(c) {
    const g = c.programa; if (!g || !g.ativo) return '<span class="badge">Sem programa</span>';
    const l = ADM.premiosDe(c);
    if (l.length > 1) return `<span class="badge gold">Programa: ${l.length} prêmios</span>` + l.map(p => `<span class="badge">${E(p.produto || '—')} · ${AL.int(p.notasNecessarias)} ${Number(p.notasNecessarias) === 1 ? 'nota' : 'notas'}</span>`).join('');
    const p = l[0] || {}, venc = p.validade && AL.diasAte(p.validade) < 0;
    return `<span class="badge ${venc ? 'err' : 'gold'}">Programa: ${E(p.produto || '—')} · ${AL.int(p.notasNecessarias)} ${Number(p.notasNecessarias) === 1 ? 'nota' : 'notas'}${venc ? ' · vencido' : ''}</span>`;
  }

  ADM.V.comercios = function () {
    const S = ADM.S, nt = S.config.notas;
    const l = S.comercios;
    const html = `${ADM.pageHead('Comércios e notas', `<button class="btn" id="n-com">${AL.ico('plus')} Novo comércio</button>`)}
      <div class="notice">${AL.ico('info')}<span>Só notas fiscais de comércios cadastrados aqui (pelo CNPJ) valem no app Acessos. Cada nota vale <b>${AL.int(nt.acessosPorNota)} ${AL.plural(nt.acessosPorNota, 'Acesso', 'Acessos')}</b> por padrão${nt.ativa ? '' : ' (a leitura de notas está <b>desativada</b>)'}. Ajuste em <a href="#/config">Configurações</a>.</span></div>
      <div class="col mt" id="com-list">${l.length ? l.map(c => `<div class="arow"><div class="thumb sm">${c.logo ? `<img src="${E(AL.mediaUrl(c.logo))}" alt="">` : AL.ico('store2')}</div>
        <div class="grow"><b>${E(c.nome)}</b> ${c.ativo === false ? '<span class="badge warn">Inativo</span>' : '<span class="badge ok">Ativo</span>'}<div class="small muted">CNPJ ${E(AL.cnpjFmt(c.cnpj))}${c.endereco ? ' · ' + E(c.endereco) : ''}</div>
        <div class="row wrap" style="gap:6px;margin-top:6px"><span class="badge">+${AL.int(AL.notas.acessosDe(c))} ${AL.plural(AL.notas.acessosDe(c), 'Acesso', 'Acessos')} por nota</span>${resumoPrograma(c)}</div></div>
        <div class="acts-r"><button class="btn sm soft" data-a="ed" data-id="${E(c.id)}">${AL.ico('edit')} Editar</button><button class="btn sm ghost" data-a="rm" data-id="${E(c.id)}">${AL.ico('trash')} Excluir</button></div></div>`).join('') : `<div class="notice warn">${AL.ico('alert')}<span>Nenhum comércio parceiro cadastrado. Sem parceiros, nenhuma nota fiscal será aceita.</span></div>`}</div>
      <div class="notice mt2">${AL.ico('alert')}<span>Limites desta versão sem servidor: o app não confere a nota na Receita, não sabe o valor da compra e só impede a repetição da mesma nota no mesmo aparelho. O prêmio é entregue pelo comércio, que confere a tela do cupom.</span></div>`;
    return {
      html,
      after(b) {
        b.querySelector('#n-com').onclick = () => ADM.formComercio();
        b.querySelector('#com-list').addEventListener('click', async e => {
          const t = e.target.closest('[data-a]'); if (!t) return; const c = l.find(x => x.id === t.dataset.id); if (!c) return;
          if (t.dataset.a === 'ed') return ADM.formComercio(c.id);
          if (!(await AL.confirm({ titulo: 'Excluir comércio?', perigo: true, ok: 'Excluir', corpo: `<p>Excluir <b>${E(c.nome)}</b> e o programa de fidelidade dele? Notas desse comércio deixam de valer depois da próxima publicação.</p>` }))) return;
          l.splice(l.indexOf(c), 1); ADM.salvar(); AL.toast('Excluído', 'ok'); ADM.render();
        });
      }
    };
  };

  ADM.formComercio = function (id) {
    const S = ADM.S, c = id ? S.comercios.find(x => x.id === id) : null, g = (c && c.programa) || {};
    AL.sheet({
      titulo: c ? 'Editar comércio' : 'Novo comércio', largo: true, fixo: true, semFoco: true,
      html: `<div>${ADM.campo('c-nome', 'Nome do comércio', c && c.nome, { req: 1 })}
        ${ADM.campo('c-cnpj', 'CNPJ', c ? AL.cnpjFmt(c.cnpj) : '', { req: 1, ph: '00.000.000/0000-00', dica: 'É o CNPJ que aparece na nota fiscal. Só notas com este CNPJ valem para este comércio.' })}
        ${ADM.campo('c-end', 'Endereço (opcional)', c && c.endereco)}
        <label class="f">Logo (opcional)</label>${ADM.campoImagem('c-logo', c && c.logo, { max: 512, prefixo: 'com', dica: 'Aparece na lista de parceiros.' })}
        ${ADM.campo('c-ac', 'Acessos por nota deste comércio (opcional)', c && c.acessosPorNota != null ? c.acessosPorNota : '', { tipo: 'number', min: 0, step: 1, dica: `Vazio = usa o padrão (${AL.int(S.config.notas.acessosPorNota)}). 0 = a nota só conta para o programa.` })}
        <label class="switch mt"><input type="checkbox" id="c-ativo" ${!c || c.ativo !== false ? 'checked' : ''}><span>Comércio ativo</span></label>
        <section class="card mt2" style="background:var(--bg2)"><h3>Programa de fidelidade (opcional)</h3><p class="small muted">O cliente junta notas fiscais <b>só deste comércio</b> e troca por um prêmio, no balcão. Você pode cadastrar <b>quantos prêmios quiser</b>: ao ler cada nota, o cliente escolhe para qual prêmio os pontos vão.</p>
        <label class="switch mt"><input type="checkbox" id="g-ativo" ${g.ativo ? 'checked' : ''}><span>Programa ativo</span></label>
        <div id="g-box"><div id="g-lista"></div><button type="button" class="btn soft block mt" id="g-add">${AL.ico('plus')} Adicionar outro prêmio</button></div></section>
        <div class="acts"><button class="btn ghost" id="c-cancel">Cancelar</button><button class="btn" id="c-save">Salvar comércio</button></div></div>`,
      onMount(el, close) {
        let prem = ADM.premiosDe(c).map(x => Object.assign({}, x)); if (!prem.length) prem = [{ id: 'p1' }];
        const sfx = k => k ? String(k) : '';
        const colher = () => prem.map((x, k) => ({ id: x.id, produto: ADM.v(el, 'g-prod' + sfx(k)), descricao: ADM.v(el, 'g-desc' + sfx(k)), imagem: ADM.valImagem(el, 'g-img' + sfx(k)), notasNecessarias: ADM.num(ADM.v(el, 'g-n' + sfx(k)), ''), validade: ADM.v(el, 'g-val' + sfx(k)), condicoes: ADM.v(el, 'g-cond' + sfx(k)) }));
        const lista = el.querySelector('#g-lista');
        const desenhar = () => {
          lista.innerHTML = prem.map((x, k) => { const q = sfx(k); return `<div class="card mt" data-pr="${k}"><div class="row between"><h4 style="margin:0">Prêmio ${k + 1}</h4>${prem.length > 1 ? `<button type="button" class="btn sm ghost" data-rmp="${k}">${AL.ico('trash')} Remover</button>` : ''}</div>
            ${ADM.campo('g-prod' + q, 'Produto do prêmio', x.produto, { ph: 'Ex.: 1 pão de queijo', req: 1 })}${ADM.campo('g-desc' + q, 'Descrição (opcional)', x.descricao, { area: 1 })}
            <label class="f">Imagem do prêmio (opcional)</label>${ADM.campoImagem('g-img' + q, x.imagem, { max: 900, prefixo: 'prem' })}
            ${ADM.campo('g-n' + q, 'Notas necessárias', x.notasNecessarias, { tipo: 'number', min: 1, step: 1, req: 1, dica: 'Quantas notas deste comércio completam o cartão deste prêmio.' })}
            ${ADM.campo('g-val' + q, 'Válido até (opcional)', x.validade, { tipo: 'date' })}${ADM.campo('g-cond' + q, 'Condições (opcional)', x.condicoes, { area: 1, ph: 'Ex.: uma troca por dia; não cumulativo com outras promoções.' })}</div>`; }).join('');
          ADM.ligarImagens(lista);
        };
        ADM.ligarImagens(el);
        desenhar();
        el.querySelector('#g-add').onclick = () => { prem = colher(); prem.push({ id: AL.rid('pr') }); desenhar(); const u = lista.lastElementChild; if (u && u.scrollIntoView) u.scrollIntoView({ block: 'center' }); };
        lista.addEventListener('click', e => { const b = e.target.closest('[data-rmp]'); if (!b) return; prem = colher(); prem.splice(Number(b.dataset.rmp), 1); desenhar(); });
        const ativo = el.querySelector('#g-ativo'), box = el.querySelector('#g-box'); const reflete = () => box.classList.toggle('hidden', !ativo.checked); ativo.onchange = reflete; reflete();
        el.querySelector('#c-cancel').onclick = () => close(null);
        el.querySelector('#c-cnpj').addEventListener('input', e => { const d = AL.cnpjLimpo(e.target.value).slice(0, 14); e.target.value = d.length === 14 ? AL.cnpjFmt(d) : d; });
        el.querySelector('#c-save').onclick = () => {
          let ok = true; const nome = ADM.v(el, 'c-nome'), cnpj = AL.cnpjLimpo(ADM.v(el, 'c-cnpj'));
          ok = ADM.erro(el, 'c-nome', nome ? '' : 'Informe o nome.') && ok;
          const dup = S.comercios.some(x => x !== c && AL.cnpjLimpo(x.cnpj) === cnpj);
          ok = ADM.erro(el, 'c-cnpj', !cnpj ? 'Informe o CNPJ.' : !AL.cnpjOk(cnpj) ? 'CNPJ inválido. Confira os 14 números.' : dup ? 'Já existe um comércio com este CNPJ.' : '') && ok;
          const acRaw = ADM.v(el, 'c-ac'); let ac = null;
          if (acRaw !== '') { ac = ADM.num(acRaw); ok = ADM.erro(el, 'c-ac', Number.isInteger(ac) && ac >= 0 ? '' : 'Informe um número inteiro de 0 ou mais (ou deixe vazio).') && ok; } else ADM.erro(el, 'c-ac', '');
          const pa = ADM.v(el, 'g-ativo'); const lp = colher(); let prog = { ativo: !!pa, premios: lp };
          lp.forEach((x, k) => {
            const q = sfx(k);
            if (pa) {
              ok = ADM.erro(el, 'g-prod' + q, x.produto ? '' : 'Informe o produto do prêmio.') && ok;
              ok = ADM.erro(el, 'g-n' + q, Number.isInteger(x.notasNecessarias) && x.notasNecessarias >= 1 ? '' : 'Informe um número inteiro de 1 ou mais.') && ok;
            } else { ADM.erro(el, 'g-prod' + q, ''); ADM.erro(el, 'g-n' + q, ''); }
          });
          if (!ok) return;
          const o = c || { id: AL.rid('com') };
          Object.assign(o, { nome, cnpj, endereco: ADM.v(el, 'c-end'), logo: ADM.valImagem(el, 'c-logo'), acessosPorNota: ac, ativo: ADM.v(el, 'c-ativo'), programa: prog });
          if (!c) S.comercios.push(o);
          ADM.salvar(); close(true); AL.toast('Comércio salvo', 'ok'); ADM.render();
        };
      }
    });
  };
})();
