/* ContaFeita — Salário Líquido CLT 2026 */
(function () {
  'use strict';
  const CF = window.ContaFeita;
  const UI = window.ContaFeitaUI;
  const $ = (id) => document.getElementById(id);

  const form = $('form');
  const brutoEl = $('bruto');
  const depEl = $('dependentes');
  const faltasEl = $('faltas');
  const dsrEl = $('dsr');
  UI.bindMoneyInput(brutoEl);

  // Sugestão de DSR: 1 dia por falta (até 4 no mês), enquanto o usuário
  // não editar o campo manualmente — faltas na mesma semana perdem um
  // único DSR, e falta em véspera de feriado pode perder o feriado junto.
  let dsrTouched = false;
  dsrEl.addEventListener('input', () => { dsrTouched = true; });
  faltasEl.addEventListener('input', () => {
    if (!dsrTouched) {
      const n = parseInt(faltasEl.value, 10);
      dsrEl.value = isFinite(n) ? Math.max(0, Math.min(n, 4)) : 0;
    }
  });

  function memoria(r) {
    const inss = r.inss, ir = r.ir;
    const base = r.baseRemuneracao;
    const f = r.faltas;
    const fatias = inss.fatias.map((f2) =>
      `R$ ${UI.num(f2.base)} a ${UI.pct(f2.aliquota)}`).join(' + ');
    const passos = [];

    if (f.descontoTotal > 0) {
      passos.push({
        t: 'Faltas injustificadas — o dia e o DSR',
        p: `${f.dias} falta${f.dias === 1 ? '' : 's'} × R$ ${UI.num(f.valorDia)} (salário ÷ 30) = ${UI.brl(CF.trunc2(f.valorDia * f.dias))}` +
           (f.dsr > 0 ? `; ${f.dsr} DSR${f.dsr === 1 ? '' : 's'} perdido${f.dsr === 1 ? '' : 's'} × R$ ${UI.num(f.valorDia)} = ${UI.brl(CF.trunc2(f.valorDia * f.dsr))}` : '') +
           `. Desconto total: <span class="v">${UI.brl(f.descontoTotal)}</span>. A remuneração do mês cai para ` +
           `<span class="v">R$ ${UI.num(base)}</span>, e é sobre ela — não sobre o bruto cheio — que incidem INSS, IR e FGTS. ` +
           `Falta injustificada perde o descanso semanal daquela semana (Lei nº 605/1949, art. 6º): falta na sexta desconta o domingo junto.`,
      });
    }

    passos.push({
      t: 'INSS — desconto progressivo',
      p: `Sobre ${f.descontoTotal > 0 ? 'a remuneração do mês' : 'o salário'} de R$ ${UI.num(base)}${inss.tetoAtingido ? ` (limitado ao teto de R$ ${UI.num(CF.INSS_TETO)})` : ''}, ` +
         `aplicam-se as alíquotas por faixa: ${fatias}. Total: <span class="v">${UI.brl(inss.valor)}</span>.`,
    });

    const dedLegal = `R$ ${UI.num(base - inss.valor)} (remuneração − INSS) − R$ ${UI.num(r.dependentes * CF.DEDUCAO_DEPENDENTE)} ` +
      `(${r.dependentes} dependente${r.dependentes === 1 ? '' : 's'} × R$ 189,59) = R$ ${UI.num(ir.baseLegal)}`;
    passos.push({
      t: 'Base do Imposto de Renda — a menor dedução vence',
      p: `Deduções legais: ${dedLegal}. Desconto simplificado: R$ ${UI.num(base)} − R$ 607,20 = ` +
         `R$ ${UI.num(ir.baseSimplificada)}. Usa-se ${ir.usarSimplificado ? 'o <b>desconto simplificado</b>' : 'as <b>deduções legais</b>'}, ` +
         `porque deixa a base menor: <span class="v">R$ ${UI.num(ir.base)}</span>.`,
    });

    passos.push({
      t: 'IR pela tabela progressiva',
      p: ir.aliquota === 0
        ? `Base de R$ ${UI.num(ir.base)} está na faixa isenta (até R$ 2.428,80). IR pela tabela: <span class="v">R$ 0,00</span>.`
        : `R$ ${UI.num(ir.base)} × ${(ir.aliquota * 100).toFixed(1).replace('.', ',')}% − R$ ${UI.num(ir.parcelaDeduzir)} ` +
          `(parcela a deduzir) = <span class="v">${UI.brl(ir.irTabela)}</span>.`,
    });

    passos.push({
      t: 'Redutor — Lei nº 15.270/2025',
      p: ir.redutor > 0
        ? `Rendimento mensal de R$ ${UI.num(base)}: ${ir.faixaRedutor.toLowerCase()}. Redução de <span class="v">${UI.brl(ir.redutor)}</span>.`
        : `Rendimento mensal de R$ ${UI.num(base)}: sem redução (acima de R$ 7.350).`,
    });

    passos.push({
      t: 'Imposto de Renda a descontar',
      p: `${UI.brl(ir.irTabela)} − ${UI.brl(ir.redutor)} (redutor) = <span class="v">${UI.brl(ir.valor)}</span>.`,
    });

    passos.push({
      t: 'Salário líquido',
      p: `R$ ${UI.num(base)} − ${UI.brl(inss.valor)} (INSS) − ${UI.brl(ir.valor)} (IR) = <span class="v">${UI.brl(r.liquido)}</span>.`,
    });

    passos.push({
      t: 'FGTS — não desconta do salário',
      p: `A empresa deposita 8% da remuneração do mês (R$ ${UI.num(base)} × 8% = <span class="v">${UI.brl(r.fgts)}</span>) na sua conta do FGTS. É um direito seu, não um desconto.`,
    });

    return passos.map((s) => `<li><span class="t">${s.t}</span><p>${s.p}</p></li>`).join('');
  }

  // Último resultado calculado, para o botão "Compartilhar resultado".
  let lastShare = null;
  // Último resultado calculado (objeto do motor), para a imagem do resultado.
  let lastResult = null;

  function shareText(r, url) {
    const faltas = r.faltas.descontoTotal > 0
      ? ` (com ${r.faltas.dias} falta${r.faltas.dias === 1 ? '' : 's'})`
      : '';
    return `Meu salário líquido${faltas}: bruto ${UI.brl(r.bruto)} → líquido ${UI.brl(r.liquido)} (INSS ${UI.brl(r.inss.valor)}, IR ${UI.brl(r.ir.valor)}). Calcule o seu na ContaFeita: ${url}`;
  }

  function calcular() {
    const bruto = UI.parseBRL(brutoEl.value);
    const dep = parseInt(depEl.value, 10);
    const faltas = parseInt(faltasEl.value, 10);
    const dsr = parseInt(dsrEl.value, 10);
    let ok = true;

    if (!isFinite(bruto) || bruto <= 0) {
      UI.setError(brutoEl, $('err-bruto'), 'Digite um salário bruto válido, maior que zero.');
      ok = false;
    } else if (bruto > 1000000) {
      UI.setError(brutoEl, $('err-bruto'), 'Valor muito alto para esta calculadora (limite: R$ 1.000.000).');
      ok = false;
    } else UI.setError(brutoEl, $('err-bruto'), '');

    if (!Number.isInteger(dep) || dep < 0 || dep > 20) {
      UI.setError(depEl, $('err-dep'), 'Use um número de 0 a 20 dependentes.');
      ok = false;
    } else UI.setError(depEl, $('err-dep'), '');

    if (!Number.isInteger(faltas) || faltas < 0 || faltas > 30) {
      UI.setError(faltasEl, $('err-faltas'), 'Use um número de 0 a 30 dias de falta.');
      ok = false;
    } else UI.setError(faltasEl, $('err-faltas'), '');

    if (!Number.isInteger(dsr) || dsr < 0 || dsr > 5) {
      UI.setError(dsrEl, $('err-dsr'), 'Use um número de 0 a 5 DSRs perdidos.');
      ok = false;
    } else UI.setError(dsrEl, $('err-dsr'), '');

    if (!ok) return;

    const r = CF.calcSalarioLiquido(bruto, dep, { dias: faltas, dsr });
    $('r-liquido').textContent = UI.brl(r.liquido);
    $('r-sub').textContent = r.faltas.descontoTotal > 0
      ? `De R$ ${UI.num(r.bruto)} brutos, R$ ${UI.num(r.faltas.descontoTotal)} saem por faltas e R$ ${UI.num(r.inss.valor + r.ir.valor)} vão para INSS e IR.`
      : `De R$ ${UI.num(r.bruto)} brutos, R$ ${UI.num(r.inss.valor + r.ir.valor)} vão para INSS e IR (${UI.pct((r.inss.valor + r.ir.valor) / r.bruto)} do bruto).`;
    $('t-bruto').textContent = UI.brl(r.bruto);
    $('row-faltas').hidden = r.faltas.descontoTotal <= 0;
    $('row-base').hidden = r.faltas.descontoTotal <= 0;
    if (r.faltas.descontoTotal > 0) {
      $('t-faltas-det').textContent = `(${r.faltas.dias} dia${r.faltas.dias === 1 ? '' : 's'} + ${r.faltas.dsr} DSR${r.faltas.dsr === 1 ? '' : 's'})`;
      $('t-faltas').textContent = '− ' + UI.brl(r.faltas.descontoTotal);
      $('t-base').textContent = UI.brl(r.baseRemuneracao);
    }
    $('t-inss-aliq').textContent = `(alíquota marginal ${(r.inss.aliquotaMarginal * 100).toFixed(1).replace('.', ',')}%)`;
    $('t-inss').textContent = '− ' + UI.brl(r.inss.valor);
    $('t-ir-aliq').textContent = r.ir.aliquota === 0 ? '(isento)' : `(alíquota ${(r.ir.aliquota * 100).toFixed(1).replace('.', ',')}%)`;
    $('t-ir').textContent = '− ' + UI.brl(r.ir.valor);
    $('t-liquido').textContent = UI.brl(r.liquido);
    $('t-fgts').textContent = UI.brl(r.fgts);
    $('t-provisao').textContent = UI.brl(CF.trunc2(r.bruto / 12 + r.bruto / 36));
    $('memoria').innerHTML = memoria(r);
    $('resultado').classList.add('show');

    const url = UI.buildShareUrl({
      bruto: brutoEl.value.replace(/\s/g, ''), dep: String(dep),
      faltas: faltas > 0 ? String(faltas) : '', dsr: dsr > 0 ? String(dsr) : '',
    });
    history.replaceState(null, '', url);
    lastShare = { text: shareText(r, url), url };
    lastResult = r;
    $('btn-share').disabled = false;
    $('btn-imagem').disabled = false;
    $('resultado').scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  form.addEventListener('submit', (e) => { e.preventDefault(); calcular(); });
  $('btn-share').addEventListener('click', (e) => {
    if (!lastShare) return;
    const btn = e.currentTarget;
    // No celular, abre o compartilhamento nativo (WhatsApp, etc.); sem
    // ele, copia o texto pronto para colar onde o usuário quiser.
    if (navigator.share) {
      navigator.share({ title: 'ContaFeita — salário líquido', text: lastShare.text })
        .catch(() => { /* cancelado pelo usuário: não faz nada */ });
    } else {
      UI.copyText(lastShare.text, btn, 'Resultado copiado!');
    }
  });

  /* Imagem do resultado — botão "Baixar imagem do resultado".
     Desenha um card em <canvas> 2D (sem dependências) com os valores do
     cálculo atual (lastResult) e baixa como PNG. Em navegadores com
     Web Share nível 2, abre a tela de compartilhar com o arquivo;
     sem suporte (ou se o compartilhamento falhar), o download é o
     caminho garantido. Cancelar o compartilhamento não força download. */
  const IMG_W = 1080;
  const IMG_H = 1350;
  const IMG_M = 72; // margem lateral
  const IMG_C = {
    paper: '#faf8f2', ink: '#1b2a21', inkSoft: '#43524a', muted: '#6b7a70',
    green: '#0b6b45', greenDark: '#0f3d2e', line: '#e2ddd0', yellow: '#f2c94c',
  };
  const IMG_FONT = 'Sora, Manrope, sans-serif';

  // Reduz o tamanho até o texto caber na largura máxima (nunca abaixo de 20px).
  function imgFitFont(ctx, text, weight, size, maxWidth) {
    let s = size;
    ctx.font = weight + ' ' + s + 'px ' + IMG_FONT;
    while (s > 20 && ctx.measureText(text).width > maxWidth) {
      s -= 4;
      ctx.font = weight + ' ' + s + 'px ' + IMG_FONT;
    }
    return s;
  }

  async function desenharImagem(r) {
    // Espera as fontes da identidade carregarem; se falhar, o desenho
    // continua com as fontes de fallback do sistema.
    try {
      await document.fonts.ready;
      await Promise.all([
        document.fonts.load('800 116px Sora'),
        document.fonts.load('700 64px Sora'),
        document.fonts.load('600 46px Sora'),
        document.fonts.load('400 40px Manrope'),
        document.fonts.load('600 32px Manrope'),
      ]);
    } catch (e) { /* fontes de fallback */ }

    const canvas = document.createElement('canvas');
    canvas.width = IMG_W;
    canvas.height = IMG_H;
    const ctx = canvas.getContext('2d');
    const maxW = IMG_W - IMG_M * 2;

    // Fundo creme.
    ctx.fillStyle = IMG_C.paper;
    ctx.fillRect(0, 0, IMG_W, IMG_H);

    // Faixa verde-escura da marca, com filete amarelo embaixo.
    ctx.fillStyle = IMG_C.greenDark;
    ctx.fillRect(0, 0, IMG_W, 268);
    ctx.fillStyle = IMG_C.yellow;
    ctx.fillRect(0, 268, IMG_W, 8);

    // Marca: "Conta" em creme + "Feita" em amarelo.
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.font = '800 64px ' + IMG_FONT;
    const contaW = ctx.measureText('Conta').width;
    ctx.fillStyle = IMG_C.paper;
    ctx.fillText('Conta', IMG_M, 108);
    ctx.fillStyle = IMG_C.yellow;
    ctx.fillText('Feita', IMG_M + contaW, 108);

    // Título do card.
    ctx.fillStyle = '#ffffff';
    ctx.font = '600 46px ' + IMG_FONT;
    ctx.fillText('Meu salário líquido — 2026', IMG_M, 196);

    // Linhas do resumo, com os valores do cálculo atual.
    let y = 364;
    const rowH = 92;
    const linha = (rotulo, valor) => {
      ctx.textAlign = 'left';
      ctx.font = '400 40px Manrope, sans-serif';
      ctx.fillStyle = IMG_C.inkSoft;
      ctx.fillText(rotulo, IMG_M, y);
      ctx.textAlign = 'right';
      ctx.font = '600 44px ' + IMG_FONT;
      ctx.fillStyle = IMG_C.ink;
      ctx.fillText(valor, IMG_W - IMG_M, y);
      ctx.textAlign = 'left';
      y += rowH;
    };
    linha('Salário bruto', UI.brl(r.bruto));
    if (r.faltas.descontoTotal > 0) {
      linha('Faltas injustificadas', '− ' + UI.brl(r.faltas.descontoTotal));
    }
    linha('INSS', '− ' + UI.brl(r.inss.valor));
    linha('Imposto de Renda', '− ' + UI.brl(r.ir.valor));

    // Divisória.
    y -= 24;
    ctx.strokeStyle = IMG_C.line;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(IMG_M, y);
    ctx.lineTo(IMG_W - IMG_M, y);
    ctx.stroke();
    y += 76;

    // Salário líquido em destaque.
    ctx.font = '700 34px ' + IMG_FONT;
    ctx.fillStyle = IMG_C.greenDark;
    ctx.letterSpacing = '3px';
    ctx.fillText('SALÁRIO LÍQUIDO', IMG_M, y);
    ctx.letterSpacing = '0px';
    y += 128;
    imgFitFont(ctx, UI.brl(r.liquido), 800, 116, maxW);
    ctx.fillStyle = IMG_C.green;
    ctx.fillText(UI.brl(r.liquido), IMG_M, y);
    y += 96;

    // FGTS (não desconta do salário).
    ctx.textAlign = 'left';
    ctx.font = '400 38px Manrope, sans-serif';
    ctx.fillStyle = IMG_C.inkSoft;
    ctx.fillText('FGTS (8% — pago pela empresa)', IMG_M, y);
    ctx.textAlign = 'right';
    ctx.font = '600 42px ' + IMG_FONT;
    ctx.fillStyle = IMG_C.ink;
    ctx.fillText(UI.brl(r.fgts), IMG_W - IMG_M, y);
    ctx.textAlign = 'left';
    y += 64;
    ctx.font = '400 32px Manrope, sans-serif';
    ctx.fillStyle = IMG_C.muted;
    ctx.fillText('O FGTS não desconta do salário.', IMG_M, y);

    // Rodapé: origem + data do cálculo.
    const fy = IMG_H - 120;
    ctx.strokeStyle = IMG_C.line;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(IMG_M, fy - 44);
    ctx.lineTo(IMG_W - IMG_M, fy - 44);
    ctx.stroke();
    ctx.font = '600 32px Manrope, sans-serif';
    ctx.fillStyle = IMG_C.greenDark;
    ctx.fillText('Calculado em contafeita.pages.dev', IMG_M, fy);
    const data = new Intl.DateTimeFormat('pt-BR', {
      day: '2-digit', month: 'long', year: 'numeric',
    }).format(new Date());
    ctx.font = '400 32px Manrope, sans-serif';
    ctx.fillStyle = IMG_C.muted;
    ctx.fillText(data, IMG_M, fy + 48);

    return canvas;
  }

  function canvasParaBlob(canvas) {
    return new Promise((resolve, reject) => {
      canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('canvas.toBlob vazio'))), 'image/png');
    });
  }

  function baixarBlob(blob, nome) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = nome;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  // 'shared' | 'cancelled' | 'fallback'
  async function tentarCompartilhar(file) {
    if (!navigator.canShare || !navigator.canShare({ files: [file] })) return 'fallback';
    try {
      await navigator.share({
        files: [file],
        title: 'ContaFeita — salário líquido',
        text: 'Meu salário líquido — 2026, calculado na ContaFeita.',
      });
      return 'shared';
    } catch (err) {
      return err && err.name === 'AbortError' ? 'cancelled' : 'fallback';
    }
  }

  $('btn-imagem').addEventListener('click', async (e) => {
    if (!lastResult) return;
    const btn = e.currentTarget;
    const original = btn.textContent;
    btn.disabled = true;
    btn.textContent = 'Gerando imagem…';
    try {
      const canvas = await desenharImagem(lastResult);
      const blob = await canvasParaBlob(canvas);
      let compartilhado = 'fallback';
      try {
        const file = new File([blob], 'conta-feita-salario-liquido.png', { type: 'image/png' });
        compartilhado = await tentarCompartilhar(file);
      } catch (err) { /* File indisponível: segue para o download */ }
      if (compartilhado === 'shared') {
        btn.textContent = 'Imagem compartilhada!';
      } else if (compartilhado === 'cancelled') {
        btn.textContent = original;
        btn.disabled = false;
        return;
      } else {
        baixarBlob(blob, 'conta-feita-salario-liquido.png');
        btn.textContent = 'Imagem baixada!';
      }
    } catch (err) {
      btn.textContent = 'Não foi possível gerar a imagem';
    } finally {
      setTimeout(() => { btn.textContent = original; btn.disabled = false; }, 2200);
    }
  });
  $('btn-link').addEventListener('click', (e) => {
    UI.copyText(window.location.href, e.currentTarget);
  });
  $('btn-print').addEventListener('click', () => window.print());

  // Restaura cálculo a partir do link compartilhado.
  const params = UI.readParams();
  UI.fillFromParams(brutoEl, 'bruto', params);
  UI.fillFromParams(depEl, 'dep', params);
  UI.fillFromParams(faltasEl, 'faltas', params);
  UI.fillFromParams(dsrEl, 'dsr', params);
  if (params.get('faltas') || params.get('dsr')) dsrTouched = true;
  if (params.get('bruto')) calcular();
})();
