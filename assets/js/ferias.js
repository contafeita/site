/* ContaFeita — Férias + 13º */
(function () {
  'use strict';
  const CF = window.ContaFeita;
  const UI = window.ContaFeitaUI;
  const $ = (id) => document.getElementById(id);

  const form = $('form');
  UI.bindMoneyInput($('bruto'));

  function row(label, value, cls) {
    return `<tr${cls ? ` class="${cls}"` : ''}><td>${label}</td><td class="num">${value}</td></tr>`;
  }

  function calcular() {
    const bruto = UI.parseBRL($('bruto').value);
    const meses = parseInt($('meses').value, 10);
    const dias = parseInt($('dias').value, 10);
    const abono = $('abono').checked;
    let ok = true;

    if (!isFinite(bruto) || bruto <= 0 || bruto > 1000000) {
      UI.setError($('bruto'), $('err-bruto'), 'Digite um salário bruto válido.');
      ok = false;
    } else UI.setError($('bruto'), $('err-bruto'), '');
    if (!Number.isInteger(meses) || meses < 1 || meses > 12) {
      UI.setError($('meses'), $('err-meses'), 'Use um número de 1 a 12 meses.');
      ok = false;
    } else UI.setError($('meses'), $('err-meses'), '');
    if (!Number.isInteger(dias) || dias < 1 || dias > 30) {
      UI.setError($('dias'), $('err-dias'), 'Use um número de 1 a 30 dias.');
      ok = false;
    } else if (abono && dias < 20) {
      // Vender 10 dias é 1/3 dos 30 dias de férias: só cabe se restarem
      // ao menos 20 dias para gozar.
      UI.setError($('dias'), $('err-dias'), 'Para vender 10 dias, tire ao menos 20 dias de férias.');
      ok = false;
    } else UI.setError($('dias'), $('err-dias'), '');
    if (!ok) return;

    const f = CF.calcFerias(bruto, dias, abono);
    const d = CF.calcDecimoTerceiro(bruto, meses);
    const total = CF.trunc2(f.liquidoTotal + d.liquido);
    const fgtsTotal = CF.trunc2(f.fgts + d.fgts);

    $('r-total').textContent = UI.brl(total);
    $('r-sub').textContent = `Férias líquidas de ${UI.brl(f.liquidoTotal)} + 13º líquido de ${UI.brl(d.liquido)}. FGTS sobre os dois: ${UI.brl(fgtsTotal)} (patrimônio, não entra no bolso).`;

    let hf = '';
    hf += row(`Férias (${f.dias} dias)`, UI.brl(f.feriasBase));
    hf += row('Terço constitucional (1/3)', '+ ' + UI.brl(f.terco));
    hf += row('Férias brutas', UI.brl(f.valorFerias), 'subtotal');
    hf += row('INSS', '− ' + UI.brl(f.inss.valor));
    hf += row('Imposto de Renda', '− ' + UI.brl(f.ir.valor));
    hf += row('Férias líquidas', UI.brl(f.liquidoFerias), 'total');
    if (abono) hf += row('Abono pecuniário — venda de 10 dias (sem desconto)', UI.brl(f.valorAbono));
    hf += row('FGTS sobre as férias (8%)', UI.brl(f.fgts));
    $('tabela-ferias').innerHTML = hf;

    let hd = '';
    hd += row(`13º bruto (${d.meses} mese${d.meses === 1 ? '' : 's'})`, UI.brl(d.valor));
    hd += row('INSS', '− ' + UI.brl(d.inss.valor));
    hd += row('Imposto de Renda (tributação exclusiva)', '− ' + UI.brl(d.ir.valor));
    hd += row('13º líquido', UI.brl(d.liquido), 'total');
    hd += row('FGTS sobre o 13º (8%)', UI.brl(d.fgts));
    $('tabela-13').innerHTML = hd;

    const passos = [];
    passos.push({
      t: 'Férias brutas',
      p: `Salário de ${UI.brl(bruto)} por ${f.dias} dias = ${UI.brl(f.feriasBase)}, mais o terço constitucional de ${UI.brl(f.terco)}: <span class="v">${UI.brl(f.valorFerias)}</span>.`,
    });
    passos.push({
      t: 'Descontos das férias',
      p: `INSS progressivo de ${UI.brl(f.inss.valor)}; base do IR de ${UI.brl(f.ir.base)} (menor entre deduções legais e desconto simplificado), IR pela tabela de ${UI.brl(f.ir.irTabela)} menos redutor de ${UI.brl(f.ir.redutor)} = ${UI.brl(f.ir.valor)}. Líquido das férias: <span class="v">${UI.brl(f.liquidoFerias)}</span>.`,
    });
    if (abono) {
      passos.push({
        t: 'Abono pecuniário',
        p: `Venda de 10 dias: 1/3 do salário = <span class="v">${UI.brl(f.valorAbono)}</span>, sem INSS e sem IR (verba indenizatória).`,
      });
    }
    passos.push({
      t: '13º salário',
      p: `${d.meses} meses trabalhados no ano: ${UI.brl(bruto)} ÷ 12 × ${d.meses} = ${UI.brl(d.valor)}. INSS de ${UI.brl(d.inss.valor)}; IR em tributação exclusiva de ${UI.brl(d.ir.valor)} (base ${UI.brl(d.ir.base)}, redutor ${UI.brl(d.ir.redutor)}). Líquido do 13º: <span class="v">${UI.brl(d.liquido)}</span>.`,
    });
    passos.push({
      t: 'Total',
      p: `Férias líquidas (${UI.brl(f.liquidoTotal)}) + 13º líquido (${UI.brl(d.liquido)}) = <span class="v">${UI.brl(total)}</span>.`,
    });
    $('memoria').innerHTML = passos.map((s) => `<li><span class="t">${s.t}</span><p>${s.p}</p></li>`).join('');

    $('resultado').classList.add('show');
    const url = UI.buildShareUrl({
      bruto: $('bruto').value.replace(/\s/g, ''), meses: String(meses),
      dias: String(dias), abono: abono ? '1' : '0',
    });
    history.replaceState(null, '', url);
    $('resultado').scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  form.addEventListener('submit', (e) => { e.preventDefault(); calcular(); });
  $('btn-link').addEventListener('click', (e) => UI.copyText(window.location.href, e.currentTarget));
  $('btn-print').addEventListener('click', () => window.print());

  const params = UI.readParams();
  UI.fillFromParams($('bruto'), 'bruto', params);
  UI.fillFromParams($('meses'), 'meses', params);
  UI.fillFromParams($('dias'), 'dias', params);
  UI.fillFromParams($('abono'), 'abono', params);
  if (params.get('bruto')) calcular();
})();
