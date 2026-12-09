/* ContaFeita — CLT vs PJ */
(function () {
  'use strict';
  const CF = window.ContaFeita;
  const UI = window.ContaFeitaUI;
  const $ = (id) => document.getElementById(id);

  const form = $('form');
  ['bruto', 'faturamento', 'prolabore', 'contador'].forEach((id) => UI.bindMoneyInput($(id)));

  function regime() {
    return document.querySelector('input[name="regime"]:checked').value;
  }
  function syncRegime() {
    const r = regime();
    $('campo-atividade').hidden = r !== 'mei';
    $('campo-prolabore').hidden = r !== 'simples';
  }
  document.querySelectorAll('input[name="regime"]').forEach((el) => el.addEventListener('change', syncRegime));

  function row(label, value, cls) {
    return `<tr${cls ? ` class="${cls}"` : ''}><td>${label}</td><td class="num">${value}</td></tr>`;
  }

  function calcular() {
    const bruto = UI.parseBRL($('bruto').value);
    const fat = UI.parseBRL($('faturamento').value);
    const cont = UI.parseBRL($('contador').value || '0');
    const pl = UI.parseBRL($('prolabore').value || '0');
    const reg = regime();
    let ok = true;

    if (!isFinite(bruto) || bruto <= 0 || bruto > 1000000) {
      UI.setError($('bruto'), $('err-bruto'), 'Digite um salário bruto CLT válido.');
      ok = false;
    } else UI.setError($('bruto'), $('err-bruto'), '');
    if (!isFinite(fat) || fat <= 0 || fat > 1000000) {
      UI.setError($('faturamento'), $('err-fat'), 'Digite um faturamento PJ válido.');
      ok = false;
    } else UI.setError($('faturamento'), $('err-fat'), '');
    if (!isFinite(cont) || cont < 0 || cont > 100000) {
      UI.setError($('contador'), $('err-cont'), 'Digite um valor válido (0 se não tiver contador).');
      ok = false;
    } else UI.setError($('contador'), $('err-cont'), '');
    if (reg === 'simples' && (!isFinite(pl) || pl < CF.SALARIO_MINIMO)) {
      UI.setError($('prolabore'), $('err-pl'), 'O pró-labore mínimo é 1 salário mínimo (R$ 1.621,00).');
      ok = false;
    } else UI.setError($('prolabore'), $('err-pl'), '');
    if (!ok) return;

    const r = CF.calcCLTvsPJ({
      bruto, faturamento: fat, regime: reg,
      atividadeMEI: $('atividade').value, prolabore: pl, contador: cont,
    });

    const pjMaior = r.diferenca > 0;
    $('r-veredito').textContent = pjMaior
      ? `Como PJ sobram ${UI.brl(r.diferenca)} a mais por mês.`
      : r.diferenca < 0
        ? `Como CLT você fica ${UI.brl(-r.diferenca)} à frente por mês.`
        : 'Empate: CLT e PJ deixam o mesmo valor por mês.';
    $('r-sub').textContent = r.equilibrio !== null
      ? `O PJ empata com o CLT a partir de um faturamento de ${UI.brl(r.equilibrio)} por mês.`
      : 'Não foi possível calcular o ponto de equilíbrio nesta faixa.';

    let html = '';
    html += `<tr class="section"><td colspan="2">Como CLT — R$ ${UI.num(r.bruto)} brutos</td></tr>`;
    html += row('Salário líquido mensal', UI.brl(r.clt.liquido));
    html += row('13º salário por mês (1/12)', '+ ' + UI.brl(r.decimoMensal));
    html += row('Terço de férias por mês (1/36)', '+ ' + UI.brl(r.feriasTercoMensal));
    html += row('FGTS por mês (patrimônio, não entra no bolso)', UI.brl(r.clt.fgts));
    html += row('Total equivalente CLT por mês', UI.brl(r.cltEquivalente), 'total');
    html += `<tr class="section"><td colspan="2">Como PJ — faturamento de ${UI.brl(r.faturamento)}</td></tr>`;
    html += row(r.impostoDetalhe, '− ' + UI.brl(r.imposto));
    if (reg === 'simples') {
      html += row(`Pró-labore bruto (${UI.brl(r.prolabore)})`, '− ' + UI.brl(r.prolabore));
      html += row('INSS do pró-labore (11%)', '− ' + UI.brl(r.inssProlabore));
      html += row('IR do pró-labore', '− ' + UI.brl(r.irProlabore));
      html += row('Pró-labore líquido', UI.brl(r.prolaboreLiquido));
    }
    html += row('Contador', '− ' + UI.brl(r.contador));
    if (reg === 'simples') html += row('Lucro distribuído (isento de IR)', UI.brl(r.lucroDistribuido));
    html += row('Total líquido PJ por mês', UI.brl(r.pjLiquido), 'total');
    html += row(pjMaior ? 'Vantagem do PJ por mês' : 'Vantagem do CLT por mês',
      (pjMaior ? '+ ' : '− ') + UI.brl(Math.abs(r.diferenca)), 'subtotal');
    $('tabela').innerHTML = html;

    const passos = [];
    passos.push({
      t: 'Lado CLT',
      p: `Salário líquido de ${UI.brl(r.clt.liquido)} (bruto ${UI.brl(r.bruto)} − INSS ${UI.brl(r.clt.inss.valor)} − IR ${UI.brl(r.clt.ir.valor)}), ` +
         `mais 13º (${UI.brl(r.decimoMensal)}/mês) e terço de férias (${UI.brl(r.feriasTercoMensal)}/mês): ` +
         `<span class="v">${UI.brl(r.cltEquivalente)} por mês</span>. O FGTS (${UI.brl(r.clt.fgts)}/mês) é patrimônio, não renda — por isso não soma no total.`,
    });
    if (reg === 'mei') {
      passos.push({
        t: 'Lado PJ — MEI',
        p: `DAS fixo de ${UI.brl(r.imposto)} por mês (INSS de 5% do salário mínimo + ${$('atividade').value === 'servicos' ? 'ISS' : $('atividade').value === 'comercio' ? 'ICMS' : 'ICMS + ISS'}), ` +
           `independente do faturamento. Líquido: ${UI.brl(r.faturamento)} − ${UI.brl(r.imposto)} (DAS) − ${UI.brl(r.contador)} (contador) = ` +
           `<span class="v">${UI.brl(r.pjLiquido)}</span>.`,
      });
    } else {
      passos.push({
        t: 'Lado PJ — Simples Nacional',
        p: `Fator R = pró-labore ÷ faturamento = ${UI.pct(r.fatorR)} → ${r.fatorR >= 0.28 ? '≥ 28%, cai no <b>Anexo III (6%)</b>' : '< 28%, cai no <b>Anexo V (15,5%)</b>'}. ` +
           `Imposto: ${UI.brl(r.faturamento)} × ${r.anexo === 'III' ? '6%' : '15,5%'} = ${UI.brl(r.imposto)}. ` +
           `Pró-labore líquido: ${UI.brl(r.prolabore)} − INSS ${UI.brl(r.inssProlabore)} − IR ${UI.brl(r.irProlabore)} = ${UI.brl(r.prolaboreLiquido)}. ` +
           `Lucro distribuído: ${UI.brl(r.lucroDistribuido)}. Total PJ: <span class="v">${UI.brl(r.pjLiquido)}</span>.`,
      });
    }
    if (r.equilibrio !== null) {
      passos.push({
        t: 'Ponto de equilíbrio',
        p: `Com faturamento de <span class="v">${UI.brl(r.equilibrio)}</span> por mês, o líquido PJ iguala o equivalente CLT de ${UI.brl(r.cltEquivalente)}. ` +
           `Abaixo disso o CLT deixa mais; acima, o PJ.`,
      });
    }
    $('memoria').innerHTML = passos.map((s) => `<li><span class="t">${s.t}</span><p>${s.p}</p></li>`).join('');

    let avisos = '';
    if (reg === 'mei' && !r.meiOk) {
      avisos += `<div class="notice"><strong>Atenção: acima do teto do MEI.</strong> O faturamento de ${UI.brl(r.faturamento)} por mês passa de R$ 6.750,00 (R$ 81.000 por ano). Nesse caso o MEI não é permitido — o correto seria o Simples Nacional. Os números acima usam o DAS mesmo assim, apenas para referência.</div>`;
    }
    if (reg === 'simples' && fat * 12 > 180000) {
      avisos += `<div class="notice"><strong>Atenção: acima da 1ª faixa do Simples.</strong> O faturamento anual de ${UI.brl(fat * 12)} passa de R$ 180.000, então a alíquota efetiva sobe nas faixas seguintes. O cálculo acima usa a alíquota da 1ª faixa e subestima o imposto.</div>`;
    }
    $('avisos').innerHTML = avisos;
    $('resultado').classList.add('show');

    const url = UI.buildShareUrl({
      bruto: $('bruto').value.replace(/\s/g, ''), fat: $('faturamento').value.replace(/\s/g, ''),
      regime: reg, atividade: $('atividade').value, pl: $('prolabore').value.replace(/\s/g, ''),
      cont: $('contador').value.replace(/\s/g, ''),
    });
    history.replaceState(null, '', url);
    $('resultado').scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  form.addEventListener('submit', (e) => { e.preventDefault(); calcular(); });
  $('btn-link').addEventListener('click', (e) => UI.copyText(window.location.href, e.currentTarget));
  $('btn-print').addEventListener('click', () => window.print());

  const params = UI.readParams();
  UI.fillFromParams($('bruto'), 'bruto', params);
  UI.fillFromParams($('faturamento'), 'fat', params);
  UI.fillFromParams($('atividade'), 'atividade', params);
  UI.fillFromParams($('prolabore'), 'pl', params);
  UI.fillFromParams($('contador'), 'cont', params);
  const regParam = params.get('regime');
  if (regParam) {
    const radio = document.querySelector(`input[name="regime"][value="${regParam}"]`);
    if (radio) radio.checked = true;
  }
  syncRegime();
  if (params.get('bruto') && params.get('fat')) calcular();
})();
