/* ContaFeita — Seguro-Desemprego 2026 */
(function () {
  'use strict';
  const CF = window.ContaFeita;
  const UI = window.ContaFeitaUI;
  const $ = (id) => document.getElementById(id);

  const form = $('form');
  const sal1El = $('sal1');
  const sal2El = $('sal2');
  const sal3El = $('sal3');
  const mesesEl = $('meses');
  const solEl = $('solicitacao');
  UI.bindMoneyInput(sal1El);
  UI.bindMoneyInput(sal2El);
  UI.bindMoneyInput(sal3El);

  const CARENCIA = {
    1: 'pelo menos 12 meses de salário nos últimos 18 meses antes da dispensa',
    2: 'pelo menos 9 meses de salário nos últimos 12 meses antes da dispensa',
    3: 'salário em cada um dos 6 meses imediatamente anteriores à dispensa',
  };
  const SOL_NOME = { 1: '1ª solicitação', 2: '2ª solicitação', 3: '3ª solicitação em diante' };

  function faixaTexto(r) {
    if (r.faixa === 1) {
      return `A média de R$ ${UI.num(r.media)} está na 1ª faixa (até R$ 2.222,17): ` +
        `R$ ${UI.num(r.media)} × 0,8 = <span class="v">${UI.brl(r.parcelaTabela)}</span>.`;
    }
    if (r.faixa === 2) {
      return `A média de R$ ${UI.num(r.media)} está na 2ª faixa (R$ 2.222,18 a R$ 3.703,99): ` +
        `R$ 1.777,74 + (R$ ${UI.num(r.media)} − R$ 2.222,17) × 0,5 = R$ 1.777,74 + ` +
        `R$ ${UI.num(CF.trunc2((r.media - CF.SD_FAIXA1_LIMITE) * 0.5))} = ` +
        `<span class="v">${UI.brl(r.parcelaTabela)}</span>.`;
    }
    return `A média de R$ ${UI.num(r.media)} está acima de R$ 3.703,99: a parcela é o teto, ` +
      `<span class="v">${UI.brl(r.parcelaTabela)}</span>, qualquer que seja a média.`;
  }

  function parcelasTexto(r) {
    const m = r.meses;
    if (r.parcelas === 0) {
      const minimo = r.solicitacao === 1 ? 12 : r.solicitacao === 2 ? 9 : 6;
      return `Com ${m} ${m === 1 ? 'mês' : 'meses'} trabalhados, não há direito a parcelas na ` +
        `${SOL_NOME[r.solicitacao].toLowerCase()}: o mínimo é ${minimo} ${minimo === 1 ? 'mês' : 'meses'} ` +
        `nos 36 meses antes da dispensa (Lei nº 7.998/1990, art. 4º, § 2º).`;
    }
    const faixaMeses = m >= 24 ? '24 meses ou mais' : m >= 12 ? '12 a 23 meses'
      : m >= 9 ? '9 a 11 meses' : '6 a 11 meses';
    return `Na ${SOL_NOME[r.solicitacao].toLowerCase()}, ${m} ${m === 1 ? 'mês' : 'meses'} ` +
      `nos 36 meses antes da dispensa (${faixaMeses}) dão <span class="v">${r.parcelas} ` +
      `${r.parcelas === 1 ? 'parcela' : 'parcelas'}</span> (Lei nº 7.998/1990, art. 4º, § 2º).`;
  }

  function memoria(r) {
    const passos = [];
    const salarios = r.salarios.map((v) => `R$ ${UI.num(v)}`).join(' + ');
    passos.push({
      t: `Média dos últimos ${r.nSalarios} ${r.nSalarios === 1 ? 'salário' : 'salários'}`,
      p: r.nSalarios > 1
        ? `(${salarios}) ÷ ${r.nSalarios} = <span class="v">R$ ${UI.num(r.media)}</span>. ` +
          `É a média dos salários brutos dos três meses antes da dispensa (Resolução CODEFAT nº 957/2022, art. 17, § 1º).`
        : `Só um salário informado: a média é o próprio salário, <span class="v">R$ ${UI.num(r.media)}</span>. ` +
          `Quem recebeu só um salário no vínculo usa esse valor (Resolução CODEFAT nº 957/2022, art. 17).`,
    });

    passos.push({ t: 'Valor pela tabela 2026', p: faixaTexto(r) });

    if (r.pisoAplicado) {
      passos.push({
        t: 'Piso — nenhuma parcela abaixo do salário mínimo',
        p: `O valor pela tabela (R$ ${UI.num(r.parcelaTabela)}) ficou abaixo do salário mínimo de 2026, ` +
          `R$ 1.621,00. A parcela sobe para o piso: <span class="v">R$ 1.621,00</span> ` +
          `(Lei nº 7.998/1990, art. 5º, § 2º; Decreto nº 12.797/2025).`,
      });
    }

    passos.push({
      t: 'Valor de cada parcela',
      p: r.pisoAplicado
        ? `Com o piso aplicado, cada parcela é <span class="v">${UI.brl(r.parcela)}</span>.`
        : `Cada parcela é <span class="v">${UI.brl(r.parcela)}</span>.`,
    });

    passos.push({ t: 'Número de parcelas', p: parcelasTexto(r) });

    if (r.temDireito) {
      passos.push({
        t: 'Total a receber',
        p: `${r.parcelas} ${r.parcelas === 1 ? 'parcela' : 'parcelas'} × ${UI.brl(r.parcela)} = ` +
          `<span class="v">${UI.brl(r.total)}</span>, pagas uma por mês.`,
      });
    }

    passos.push({
      t: 'Carência — confira antes de pedir',
      p: `Além do tempo para as parcelas, a lei exige carência: na ${SOL_NOME[r.solicitacao].toLowerCase()}, ` +
        `é preciso ter recebido ${CARENCIA[r.solicitacao]} (Lei nº 7.998/1990, art. 3º). ` +
        `Também é preciso estar desempregado, não receber benefício previdenciário continuado e não ter ` +
        `renda própria suficiente. O MTE confirma o direito na análise do pedido.`,
    });

    passos.push({
      t: 'Prazo para pedir',
      p: `O pedido vai do 7º ao 120º dia contado do dia seguinte à dispensa, pelo aplicativo Carteira de ` +
        `Trabalho Digital, pelo portal gov.br ou numa unidade do Sine ou da Superintendência Regional do ` +
        `Trabalho. A primeira parcela fica disponível 30 dias depois do pedido ` +
        `(Resolução CODEFAT nº 957/2022, arts. 12 e 41).`,
    });

    return passos.map((s) => `<li><span class="t">${s.t}</span><p>${s.p}</p></li>`).join('');
  }

  // Último resultado calculado, para o botão "Compartilhar resultado".
  let lastShare = null;

  function shareText(r, url) {
    if (!r.temDireito) {
      return `Simulei o seguro-desemprego 2026 e, com ${r.meses} meses trabalhados, não há direito a parcelas nesta solicitação. Calcule o seu caso na ContaFeita: ${url}`;
    }
    return `Meu seguro-desemprego 2026: ${r.parcelas} parcelas de ${UI.brl(r.parcela)} (total ${UI.brl(r.total)}). Calcule o seu na ContaFeita: ${url}`;
  }

  function calcular() {
    const s1 = UI.parseBRL(sal1El.value);
    const s2 = sal2El.value.trim() === '' ? NaN : UI.parseBRL(sal2El.value);
    const s3 = sal3El.value.trim() === '' ? NaN : UI.parseBRL(sal3El.value);
    const meses = parseInt(mesesEl.value, 10);
    const sol = parseInt(solEl.value, 10);
    let ok = true;

    if (!isFinite(s1) || s1 <= 0) {
      UI.setError(sal1El, $('err-sal1'), 'Digite o último salário bruto, maior que zero.');
      ok = false;
    } else if (s1 > 1000000) {
      UI.setError(sal1El, $('err-sal1'), 'Valor muito alto para esta calculadora (limite: R$ 1.000.000).');
      ok = false;
    } else UI.setError(sal1El, $('err-sal1'), '');

    if (sal2El.value.trim() !== '' && (!isFinite(s2) || s2 <= 0 || s2 > 1000000)) {
      UI.setError(sal2El, $('err-sal2'), 'Digite um salário válido ou deixe em branco.');
      ok = false;
    } else UI.setError(sal2El, $('err-sal2'), '');

    if (sal3El.value.trim() !== '' && (!isFinite(s3) || s3 <= 0 || s3 > 1000000)) {
      UI.setError(sal3El, $('err-sal3'), 'Digite um salário válido ou deixe em branco.');
      ok = false;
    } else UI.setError(sal3El, $('err-sal3'), '');

    if (!Number.isInteger(meses) || meses < 0 || meses > 36) {
      UI.setError(mesesEl, $('err-meses'), 'Use um número de 0 a 36 meses.');
      ok = false;
    } else UI.setError(mesesEl, $('err-meses'), '');

    if (!ok) return;

    const salarios = [s1, s2, s3].filter((v) => isFinite(v) && v > 0);
    const r = CF.calcSeguroDesemprego({ salarios, meses, solicitacao: sol });

    const hero = $('result-hero');
    if (r.temDireito) {
      hero.classList.remove('negative');
      $('r-label').textContent = 'Valor de cada parcela';
      $('r-parcela').textContent = UI.brl(r.parcela);
      $('r-sub').textContent = `${r.parcelas} parcelas de ${UI.brl(r.parcela)} — total de ${UI.brl(r.total)} a receber, uma parcela por mês.`;
    } else {
      hero.classList.add('negative');
      $('r-label').textContent = 'Resultado';
      $('r-parcela').textContent = 'Sem direito a parcelas';
      $('r-sub').textContent = `Com ${r.meses} ${r.meses === 1 ? 'mês' : 'meses'} trabalhados, não há direito a parcelas na ${SOL_NOME[r.solicitacao].toLowerCase()}. Veja na memória o que falta.`;
    }

    $('t-media-det').textContent = r.nSalarios > 1 ? `(média de ${r.nSalarios} salários)` : '(só um salário informado)';
    $('t-media').textContent = UI.brl(r.media);
    $('t-faixa').textContent = r.faixa === 1 ? '(80% da média)' : r.faixa === 2 ? '(R$ 1.777,74 + 50% do excedente)' : '(teto)';
    $('t-tabela').textContent = UI.brl(r.parcelaTabela);
    $('row-piso').hidden = !r.pisoAplicado;
    if (r.pisoAplicado) $('t-piso').textContent = UI.brl(r.parcela);
    $('t-parcela').textContent = UI.brl(r.parcela);
    $('t-parcelas-det').textContent = `(${SOL_NOME[r.solicitacao].toLowerCase()}, ${r.meses} ${r.meses === 1 ? 'mês' : 'meses'} nos últimos 36)`;
    $('t-parcelas').textContent = r.parcelas === 0 ? 'Sem direito' : `${r.parcelas} ${r.parcelas === 1 ? 'parcela' : 'parcelas'}`;
    $('t-total').textContent = UI.brl(r.total);
    $('memoria').innerHTML = memoria(r);
    $('resultado').classList.add('show');

    const url = UI.buildShareUrl({
      s1: sal1El.value.replace(/\s/g, ''),
      s2: sal2El.value.trim() === '' ? '' : sal2El.value.replace(/\s/g, ''),
      s3: sal3El.value.trim() === '' ? '' : sal3El.value.replace(/\s/g, ''),
      meses: String(meses), sol: String(sol),
    });
    history.replaceState(null, '', url);
    lastShare = { text: shareText(r, url), url };
    $('btn-share').disabled = false;
    $('resultado').scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  form.addEventListener('submit', (e) => { e.preventDefault(); calcular(); });
  $('btn-share').addEventListener('click', (e) => {
    if (!lastShare) return;
    const btn = e.currentTarget;
    if (navigator.share) {
      navigator.share({ title: 'ContaFeita — seguro-desemprego 2026', text: lastShare.text })
        .catch(() => { /* cancelado pelo usuário: não faz nada */ });
    } else {
      UI.copyText(lastShare.text, btn, 'Resultado copiado!');
    }
  });
  $('btn-link').addEventListener('click', (e) => {
    UI.copyText(window.location.href, e.currentTarget);
  });
  $('btn-print').addEventListener('click', () => window.print());

  // Restaura cálculo a partir do link compartilhado.
  const params = UI.readParams();
  UI.fillFromParams(sal1El, 's1', params);
  UI.fillFromParams(sal2El, 's2', params);
  UI.fillFromParams(sal3El, 's3', params);
  UI.fillFromParams(mesesEl, 'meses', params);
  UI.fillFromParams(solEl, 'sol', params);
  if (params.get('s1')) calcular();
})();
