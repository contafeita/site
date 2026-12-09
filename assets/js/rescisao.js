/* ContaFeita — Rescisão */
(function () {
  'use strict';
  const CF = window.ContaFeita;
  const UI = window.ContaFeitaUI;
  const $ = (id) => document.getElementById(id);

  const form = $('form');
  UI.bindMoneyInput($('bruto'));
  UI.bindMoneyInput($('fgts'));

  const MOTIVOS = {
    'sem-justa-causa': 'Dispensa sem justa causa',
    'pedido': 'Pedido de demissão',
    'acordo': 'Acordo (art. 484-A)',
    'justa-causa': 'Justa causa',
  };

  function motivo() {
    return document.querySelector('input[name="motivo"]:checked').value;
  }
  function syncMotivo() {
    const m = motivo();
    const semAviso = m === 'pedido' || m === 'justa-causa';
    $('campo-aviso').style.opacity = semAviso ? '0.55' : '1';
    document.querySelectorAll('input[name="aviso"]').forEach((el) => { el.disabled = semAviso; });
    if (semAviso) {
      document.querySelector('input[name="aviso"][value="dispensado"]').checked = true;
      $('aviso-nota').textContent = m === 'pedido'
        ? 'No pedido de demissão, o aviso é devido pelo trabalhador (trabalhado ou descontado). Não há aviso indenizado a receber.'
        : 'Na justa causa não há aviso prévio.';
    } else {
      $('aviso-nota').textContent = '30 dias + 3 dias por ano completo de casa, até 90 dias (Lei nº 12.506/2011).';
    }
  }
  document.querySelectorAll('input[name="motivo"]').forEach((el) => el.addEventListener('change', syncMotivo));

  function row(label, value, cls) {
    return `<tr${cls ? ` class="${cls}"` : ''}><td>${label}</td><td class="num">${value}</td></tr>`;
  }

  function calcular() {
    const bruto = UI.parseBRL($('bruto').value);
    const dias = parseInt($('dias').value, 10);
    const adm = $('admissao').value;
    const des = $('desligamento').value;
    const fgts = UI.parseBRL($('fgts').value || '0');
    const feriasVenc = parseInt($('ferias-vencidas').value, 10) || 0;
    let ok = true;

    if (!isFinite(bruto) || bruto <= 0 || bruto > 1000000) {
      UI.setError($('bruto'), $('err-bruto'), 'Digite um salário bruto válido.');
      ok = false;
    } else UI.setError($('bruto'), $('err-bruto'), '');
    if (!Number.isInteger(dias) || dias < 0 || dias > 31) {
      UI.setError($('dias'), $('err-dias'), 'Use um número de 0 a 31 dias.');
      ok = false;
    } else UI.setError($('dias'), $('err-dias'), '');
    if (!adm) { UI.setError($('admissao'), $('err-adm'), 'Informe a data de admissão.'); ok = false; }
    else UI.setError($('admissao'), $('err-adm'), '');
    if (!des) { UI.setError($('desligamento'), $('err-des'), 'Informe a data de desligamento.'); ok = false; }
    else if (adm && des < adm) { UI.setError($('desligamento'), $('err-des'), 'O desligamento não pode ser anterior à admissão.'); ok = false; }
    else UI.setError($('desligamento'), $('err-des'), '');
    if (!isFinite(fgts) || fgts < 0 || fgts > 10000000) {
      UI.setError($('fgts'), $('err-fgts'), 'Digite um saldo de FGTS válido (0 se não souber — o valor pode ser conferido depois).');
      ok = false;
    } else UI.setError($('fgts'), $('err-fgts'), '');
    if (!ok) return;

    const aviso = document.querySelector('input[name="aviso"]:checked').value;
    const r = CF.calcRescisao({
      bruto, admissao: adm, desligamento: des, motivo: motivo(), aviso,
      diasTrabalhados: dias, saldoFgts: fgts,
      feriasVencidas: feriasVenc, feriasVencidasDobro: $('ferias-dobro').checked,
    });

    $('r-rotulo').textContent = r.saqueFgtsPermitido ? 'Total a receber (empresa + FGTS)' : 'Total a receber da empresa';
    $('r-total').textContent = UI.brl(r.totalGeral);
    $('r-sub').textContent = r.saqueFgtsPermitido
      ? `Desse total, ${UI.brl(r.totalEmpresa)} são pagos pela empresa e ${UI.brl(r.fgtsSaque)} vêm do FGTS.`
      : `O saldo do FGTS (${UI.brl(r.fgtsSaque)}) fica retido nesta modalidade de saída.`;

    let html = '';
    html += row('Saldo de salário (' + r.diasTrabalhados + ' dias)', UI.brl(r.saldoSalario));
    if (r.avisoPrevio > 0) html += row(`Aviso prévio indenizado (${r.diasAviso} dias)`, UI.brl(r.avisoPrevio));
    if (r.decimo > 0) html += row(`13º proporcional (${r.meses13} meses)`, UI.brl(r.decimo));
    if (r.feriasProp > 0) html += row(`Férias proporcionais (${r.mesesFerias} meses)`, UI.brl(r.feriasProp));
    if (r.tercoFeriasProp > 0) html += row('Terço constitucional das férias proporcionais', UI.brl(r.tercoFeriasProp));
    if (r.feriasVencTotal > 0) html += row(`Férias vencidas (${r.feriasVencidas} período${r.feriasVencidas === 1 ? '' : 's'}) + 1/3`, UI.brl(r.feriasVencTotal));
    html += row('INSS (saldo de salário + 13º)', '− ' + UI.brl(r.inssTotal));
    html += row('Imposto de Renda (saldo + 13º exclusivo)', '− ' + UI.brl(r.irTotal));
    html += row('Total pago pela empresa', UI.brl(r.totalEmpresa), 'total');
    html += `<tr class="section"><td colspan="2">FGTS</td></tr>`;
    html += row('Saldo do FGTS', UI.brl(r.saldoFgts));
    if (r.multaFgts > 0) html += row(`Multa de ${(r.percMulta * 100).toFixed(0)}% sobre o FGTS`, UI.brl(r.multaFgts));
    html += row(r.saqueFgtsPermitido ? 'FGTS disponível para saque' : 'FGTS retido (sem saque nesta modalidade)', UI.brl(r.fgtsSaque), 'subtotal');
    html += row('Total geral a receber', UI.brl(r.totalGeral), 'total');
    $('tabela').innerHTML = html;

    const passos = [];
    passos.push({
      t: 'Saldo de salário',
      p: `R$ ${UI.num(r.bruto)} ÷ 30 dias × ${r.diasTrabalhados} dias trabalhados no mês = <span class="v">${UI.brl(r.saldoSalario)}</span>.`,
    });
    if (r.avisoPrevio > 0) {
      passos.push({
        t: 'Aviso prévio indenizado',
        p: `${r.diasAviso} dias (30 + 3 por ano completo de casa, até 90): R$ ${UI.num(r.bruto)} ÷ 30 × ${r.diasAviso} = <span class="v">${UI.brl(r.avisoPrevio)}</span>. Não sofre INSS nem IR.`,
      });
    }
    if (r.decimo > 0) {
      passos.push({
        t: '13º proporcional',
        p: `${r.meses13} meses no ano (fração de 15 dias ou mais conta como mês): R$ ${UI.num(r.bruto)} ÷ 12 × ${r.meses13} = <span class="v">${UI.brl(r.decimo)}</span>.`,
      });
    }
    if (r.feriasProp > 0) {
      passos.push({
        t: 'Férias proporcionais + 1/3',
        p: `${r.mesesFerias} meses do período aquisitivo atual: R$ ${UI.num(r.bruto)} ÷ 12 × ${r.mesesFerias} = ${UI.brl(r.feriasProp)}, mais o terço constitucional de ${UI.brl(r.tercoFeriasProp)}: <span class="v">${UI.brl(CF.trunc2(r.feriasProp + r.tercoFeriasProp))}</span>. Não sofrem INSS nem IR.`,
      });
    }
    if (r.feriasVencTotal > 0) {
      passos.push({
        t: 'Férias vencidas',
        p: `${r.feriasVencidas} período${r.feriasVencidas === 1 ? '' : 's'} de R$ ${UI.num(r.bruto)} + 1/3 = <span class="v">${UI.brl(r.feriasVencTotal)}</span>${$('ferias-dobro').checked ? ' (em dobro, por não terem sido gozadas no prazo).' : '.'}`,
      });
    }
    if (r.multaFgts > 0) {
      passos.push({
        t: 'Multa do FGTS',
        p: `${(r.percMulta * 100).toFixed(0)}% do saldo de ${UI.brl(r.saldoFgts)} = <span class="v">${UI.brl(r.multaFgts)}</span>. A multa é depositada na conta do FGTS e sacada junto com o saldo.`,
      });
    }
    passos.push({
      t: 'Descontos',
      p: `INSS de ${UI.brl(r.inssSaldo.valor)} sobre o saldo de salário e ${UI.brl(r.inss13.valor)} sobre o 13º; IR de ${UI.brl(r.irSaldo.valor)} sobre o saldo e ${UI.brl(r.ir13.valor)} sobre o 13º (tributação exclusiva). Total de descontos: <span class="v">${UI.brl(CF.trunc2(r.inssTotal + r.irTotal))}</span>.`,
    });
    passos.push({
      t: 'Total',
      p: `Verbas de ${UI.brl(r.verbasBrutas)} − descontos de ${UI.brl(CF.trunc2(r.inssTotal + r.irTotal))} = <span class="v">${UI.brl(r.totalEmpresa)}</span> pagos pela empresa` +
         (r.saqueFgtsPermitido ? `, mais ${UI.brl(r.fgtsSaque)} do FGTS: <span class="v">${UI.brl(r.totalGeral)}</span>.` : '.'),
    });
    $('memoria').innerHTML = passos.map((s) => `<li><span class="t">${s.t}</span><p>${s.p}</p></li>`).join('');

    let avisos = '';
    if (motivo() === 'pedido') {
      avisos += `<div class="notice"><strong>Pedido de demissão.</strong> Não há multa do FGTS nem saque do saldo, e o seguro-desemprego não é devido. Se você trabalhou o aviso, esses dias já vêm no salário normal do mês.</div>`;
    }
    if (motivo() === 'justa-causa') {
      avisos += `<div class="notice"><strong>Justa causa.</strong> O trabalhador perde o 13º e as férias proporcionais, o aviso prévio, a multa do FGTS e o saque do saldo. Restam o saldo de salário e as férias vencidas, se houver.</div>`;
    }
    $('avisos').innerHTML = avisos;
    $('resultado').classList.add('show');

    const url = UI.buildShareUrl({
      bruto: $('bruto').value.replace(/\s/g, ''), dias: String(dias),
      adm, des, motivo: motivo(), aviso, fgts: $('fgts').value.replace(/\s/g, ''),
      fv: String(feriasVenc), dobro: $('ferias-dobro').checked ? '1' : '0',
    });
    history.replaceState(null, '', url);
    $('resultado').scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  form.addEventListener('submit', (e) => { e.preventDefault(); calcular(); });
  $('btn-link').addEventListener('click', (e) => UI.copyText(window.location.href, e.currentTarget));
  $('btn-print').addEventListener('click', () => window.print());

  const params = UI.readParams();
  UI.fillFromParams($('bruto'), 'bruto', params);
  UI.fillFromParams($('dias'), 'dias', params);
  UI.fillFromParams($('admissao'), 'adm', params);
  UI.fillFromParams($('desligamento'), 'des', params);
  UI.fillFromParams($('fgts'), 'fgts', params);
  UI.fillFromParams($('ferias-vencidas'), 'fv', params);
  UI.fillFromParams($('ferias-dobro'), 'dobro', params);
  const mParam = params.get('motivo');
  if (mParam) {
    const radio = document.querySelector(`input[name="motivo"][value="${mParam}"]`);
    if (radio) radio.checked = true;
  }
  const aParam = params.get('aviso');
  if (aParam) {
    const radio = document.querySelector(`input[name="aviso"][value="${aParam}"]`);
    if (radio) radio.checked = true;
  }
  syncMotivo();
  if (params.get('bruto') && params.get('adm') && params.get('des')) calcular();
})();
