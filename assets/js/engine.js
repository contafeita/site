/**
 * ContaFeita — motor de cálculo (tabelas 2026)
 * ============================================================
 * Tabelas verificadas contra fontes oficiais em 06/12/2026:
 *  - INSS: Portaria Interministerial MPS/MF nº 13, de 09/01/2026
 *    (gov.br/inss — tabela de contribuição mensal, vigência jan/2026)
 *  - IR: Lei nº 15.270/2025 (redutor mensal) + tabela progressiva
 *    mensal da Receita Federal ("Tributação de 2026", atualizada
 *    em 27/04/2026) + exemplos oficiais de aplicação da lei.
 *  - Desconto simplificado mensal: R$ 607,20 (25% de R$ 2.428,80).
 *  - Dedução por dependente: R$ 189,59/mês.
 *  - Salário mínimo 2026: R$ 1.621,00 (Decreto nº 12.797/2025).
 *  - DAS MEI 2026: R$ 82,05 (comércio), R$ 86,05 (serviços),
 *    R$ 87,05 (comércio+serviços); teto MEI R$ 81.000/ano.
 *  - Simples Nacional: LC nº 123/2006, Anexos III (6%) e V (15,5%),
 *    1ª faixa (RBT12 até R$ 180.000); Fator R (art. 18, § 5º-C).
 *  - Faltas injustificadas: desconto do dia (salário ÷ 30) + perda do
 *    DSR da semana — Lei nº 605/1949, art. 6º. O desconto reduz a
 *    remuneração do mês; INSS, IR e FGTS incidem sobre a remuneração
 *    já descontada.
 *  - Seguro-desemprego 2026 (verificado em 09/12/2026):
 *    tabela do MTE, "Governo do Brasil reajusta valores do
 *    Seguro-Desemprego" (gov.br/secom, 12/01/2026), vigência
 *    11/01/2026, reajuste pelo INPC (3,90%): média até R$ 2.222,17
 *    (× 0,8); R$ 2.222,18–R$ 3.703,99 (R$ 1.777,74 + 50% do que
 *    exceder R$ 2.222,17); acima, teto R$ 2.518,65. Piso = salário
 *    mínimo (R$ 1.621,00, Decreto nº 12.797/2025).
 *    Parcelas e carência: Lei nº 7.998/1990, arts. 3º e 4º (redação
 *    da Lei nº 13.134/2015). Base: média dos 3 últimos salários —
 *    Resolução CODEFAT nº 957/2022, art. 17, § 1º.
 *    Arredondamento: a lei (art. 4º, § 4º) prevê arredondar a
 *    parcela para o real inteiro seguinte, mas a tabela oficial do
 *    MTE publica os valores com centavos (teto R$ 2.518,65) e é
 *    ela que esta calculadora segue, truncando ao centavo como o
 *    resto do motor. A diferença máxima é de R$ 1,00 por parcela;
 *    o valor exato é confirmado pelo MTE na análise do pedido.
 *
 * REGRA DE ARREDONDAMENTO (documentada, ver TESTES.md):
 *  Cada desconto é TRUNCADO ao centavo (sem arredondar para cima) e
 *  os totais/líquidos são calculados a partir dos valores truncados
 *  exibidos, de modo que a memória de cálculo sempre fecha na soma.
 *  Motivo: o INSS exato de um salário mínimo é R$ 121,575 — meio
 *  centavo. Truncar cada desconto e somar os valores exibidos
 *  reproduz os três vetores oficiais de teste e mantém a conta
 *  verificável. O holerite pode diferir em R$ 0,01 conforme o
 *  arredondamento adotado pelo empregador.
 *
 *  Este arquivo funciona no navegador (global `ContaFeita`) e no
 *  Node (module.exports) para os testes automatizados.
 */
(function (root, factory) {
  const api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.ContaFeita = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  // ---------- constantes 2026 ----------
  const SALARIO_MINIMO = 1621.0;
  const INSS_TETO = 8475.55;
  const INSS_FAIXAS = [
    { limite: 1621.0, aliquota: 0.075 },
    { limite: 2902.84, aliquota: 0.09 },
    { limite: 4354.27, aliquota: 0.12 },
    { limite: 8475.55, aliquota: 0.14 },
  ];
  // Parcela a deduzir do INSS (equivalente matemático do progressivo)
  const INSS_DEDUZIR = [
    { limite: 1621.0, aliquota: 0.075, deduzir: 0 },
    { limite: 2902.84, aliquota: 0.09, deduzir: 24.32 },
    { limite: 4354.27, aliquota: 0.12, deduzir: 111.4 },
    { limite: 8475.55, aliquota: 0.14, deduzir: 198.49 },
  ];
  const IR_FAIXAS = [
    { limite: 2428.8, aliquota: 0, deduzir: 0 },
    { limite: 2826.65, aliquota: 0.075, deduzir: 182.16 },
    { limite: 3751.05, aliquota: 0.15, deduzir: 394.16 },
    { limite: 4664.68, aliquota: 0.225, deduzir: 675.49 },
    { limite: Infinity, aliquota: 0.275, deduzir: 908.73 },
  ];
  const DESCONTO_SIMPLIFICADO = 607.2;
  const DEDUCAO_DEPENDENTE = 189.59;
  const FGTS_ALIQUOTA = 0.08;
  const REDUTOR_MAX = 312.89;
  const REDUTOR_BASE = 978.62;
  const REDUTOR_COEF = 0.133145;
  const REDUTOR_LIMITE = 7350.0;
  const ISENCAO_LIMITE = 5000.0;

  // ---------- utilidades ----------
  /** Trunca ao centavo (valores positivos). eps protege contra erro de float. */
  function trunc2(x) {
    if (!isFinite(x)) return 0;
    return Math.floor(x * 100 + 1e-6) / 100;
  }
  function round2(x) {
    return Math.round((x + 1e-9) * 100) / 100;
  }
  function clamp(x, min, max) {
    return Math.min(max, Math.max(min, x));
  }

  // ---------- INSS ----------
  function faixaINSS(base) {
    for (const f of INSS_DEDUZIR) if (base <= f.limite) return f;
    return INSS_DEDUZIR[INSS_DEDUZIR.length - 1];
  }
  /** Fatias do salário em cada faixa (valores exatos, em R$). */
  function fatiasINSS(salario) {
    const base = Math.min(salario, INSS_TETO);
    const fatias = [];
    let anterior = 0;
    for (const f of INSS_FAIXAS) {
      const teto = Math.min(base, f.limite);
      const valor = Math.max(0, teto - anterior);
      if (valor > 0) fatias.push({ ate: f.limite, aliquota: f.aliquota, base: trunc2(valor) });
      anterior = f.limite;
      if (base <= f.limite) break;
    }
    return fatias;
  }
  function calcINSS(salario) {
    // Soma progressiva por faixa (valores exatos). NÃO usar a parcela a
    // deduzir para o cálculo: os valores oficiais dela (24,32 / 111,40 /
    // 198,49) são arredondados e introduzem até R$ 0,01 de erro — ex.:
    // no teto, a parcela daria R$ 988,08, mas o progressivo exato é
    // R$ 988,0914 → R$ 988,09, o desconto máximo oficial.
    const base = Math.min(Math.max(0, salario), INSS_TETO);
    let exato = 0;
    let anterior = 0;
    for (const f of INSS_FAIXAS) {
      const teto = Math.min(base, f.limite);
      exato += Math.max(0, teto - anterior) * f.aliquota;
      anterior = f.limite;
      if (base <= f.limite) break;
    }
    const f = faixaINSS(base);
    return {
      base,
      aliquotaMarginal: f.aliquota,
      parcelaDeduzir: f.deduzir,
      exato,
      valor: trunc2(exato),
      tetoAtingido: salario > INSS_TETO,
      fatias: fatiasINSS(salario),
    };
  }

  // ---------- IR (tabela progressiva + redutor Lei 15.270/2025) ----------
  function faixaIR(base) {
    for (const f of IR_FAIXAS) if (base <= f.limite) return f;
    return IR_FAIXAS[IR_FAIXAS.length - 1];
  }
  /**
   * Calcula o IRRF mensal.
   * @param {number} rendimento - rendimento tributável mensal (salário bruto
   *   no caso CLT; para o redutor a Receita usa o SALÁRIO, não a base —
   *   ver Exemplos de Aplicação da Lei 15.270/2025, Ex. 4 e 5).
   * @param {number} inss - INSS do mês (dedução legal).
   * @param {number} dependentes - nº de dependentes (R$ 189,59 cada).
   */
  function calcIR(rendimento, inss, dependentes) {
    const dep = Math.max(0, Math.floor(dependentes || 0));
    const baseLegal = Math.max(0, rendimento - (inss || 0) - dep * DEDUCAO_DEPENDENTE);
    const baseSimplificada = Math.max(0, rendimento - DESCONTO_SIMPLIFICADO);
    const usarSimplificado = baseSimplificada < baseLegal;
    const base = usarSimplificado ? baseSimplificada : baseLegal;
    const f = faixaIR(base);
    const irTabelaExato = Math.max(0, base * f.aliquota - f.deduzir);
    const irTabela = trunc2(irTabelaExato);

    // Redutor (Lei 15.270/2025, art. 3º-A da Lei 9.250/1995).
    let redutor = 0;
    let faixaRedutor = 'sem redução';
    if (rendimento <= ISENCAO_LIMITE) {
      redutor = Math.min(irTabela, REDUTOR_MAX);
      faixaRedutor = 'até R$ 5.000 — redução até R$ 312,89 (imposto zero)';
    } else if (rendimento <= REDUTOR_LIMITE) {
      redutor = trunc2(REDUTOR_BASE - REDUTOR_COEF * rendimento);
      redutor = Math.min(redutor, irTabela);
      faixaRedutor = 'R$ 5.000,01 a R$ 7.350 — redução decrescente';
    }
    const ir = trunc2(Math.max(0, irTabela - redutor));
    return {
      rendimento,
      baseLegal: trunc2(baseLegal),
      baseSimplificada: trunc2(baseSimplificada),
      usarSimplificado,
      base: trunc2(base),
      aliquota: f.aliquota,
      parcelaDeduzir: f.deduzir,
      irTabela,
      redutor,
      faixaRedutor,
      valor: ir,
    };
  }

  // ---------- Faltas injustificadas ----------
  /**
   * Falta injustificada: desconta o dia (salário ÷ 30) e faz perder o
   * descanso semanal remunerado (DSR) daquela semana — Lei nº 605/1949,
   * art. 6º. É por isso que uma falta na sexta-feira "pega" o fim de
   * semana: o domingo (DSR) também é descontado. Falta em véspera de
   * feriado pode perder o feriado junto — entra no campo de DSRs.
   * O desconto reduz a remuneração do mês, e é sobre ela que incidem
   * INSS, IR e FGTS. `dias` = nº de faltas; `dsr` = nº de DSRs perdidos
   * (1 por semana com falta; no mês, em geral até 4).
   */
  function calcFaltas(bruto, dias, dsr) {
    const d = clamp(Math.floor(dias || 0), 0, 30);
    const s = clamp(Math.floor(dsr || 0), 0, 5);
    const baseBruto = Math.max(0, bruto);
    const valorDiaExato = baseBruto / 30;
    const descontoTotal = trunc2(Math.min(baseBruto, valorDiaExato * (d + s)));
    const base = trunc2(baseBruto - descontoTotal);
    return { dias: d, dsr: s, valorDia: trunc2(valorDiaExato), descontoTotal, base };
  }

  // ---------- Salário líquido CLT ----------
  function calcSalarioLiquido(bruto, dependentes, faltas) {
    const f = calcFaltas(bruto, faltas && faltas.dias, faltas && faltas.dsr);
    const base = f.base;
    const inss = calcINSS(base);
    const ir = calcIR(base, inss.valor, dependentes);
    const fgts = trunc2(base * FGTS_ALIQUOTA);
    const liquido = trunc2(base - inss.valor - ir.valor);
    return {
      bruto: trunc2(bruto), dependentes: Math.max(0, Math.floor(dependentes || 0)),
      faltas: f, baseRemuneracao: base, inss, ir, fgts, liquido,
    };
  }

  // ---------- 13º salário ----------
  /**
   * 13º: INSS calculado sobre o 13º isoladamente; IR em tributação
   * exclusiva na fonte, também com desconto simplificado opcional e
   * com o redutor da Lei 15.270/2025 aplicado sobre o valor do 13º
   * (orientação da Receita Federal).
   */
  function calcDecimoTerceiro(bruto, meses) {
    const m = clamp(Math.floor(meses || 0), 0, 12);
    const valor = trunc2((bruto * m) / 12);
    const inss = calcINSS(valor);
    const ir = calcIR(valor, inss.valor, 0);
    const fgts = trunc2(valor * FGTS_ALIQUOTA);
    const liquido = trunc2(valor - inss.valor - ir.valor);
    return { bruto: trunc2(bruto), meses: m, valor, inss, ir, fgts, liquido };
  }

  // ---------- Férias ----------
  /**
   * Férias gozadas de `dias` (padrão 30) + 1/3 constitucional.
   * Abono pecuniário (venda de 10 dias) é indenizatório: não sofre
   * INSS nem IR — entra líquido. Simplificação declarada: o cálculo
   * considera o mês só com as férias (sem somar outro salário).
   */
  function calcFerias(bruto, dias, comAbono) {
    const d = clamp(Math.floor(dias || 30), 1, 30);
    const abono = !!comAbono;
    const feriasBase = (bruto * d) / 30;
    const terco = feriasBase / 3;
    const valorFerias = trunc2(feriasBase + terco);
    const valorAbono = abono ? trunc2(bruto / 3) : 0;
    const inss = calcINSS(valorFerias);
    const ir = calcIR(valorFerias, inss.valor, 0);
    const fgts = trunc2((valorFerias + valorAbono) * FGTS_ALIQUOTA);
    const liquidoFerias = trunc2(valorFerias - inss.valor - ir.valor);
    const liquidoTotal = trunc2(liquidoFerias + valorAbono);
    return {
      bruto: trunc2(bruto), dias: d, comAbono: abono,
      feriasBase: trunc2(feriasBase), terco: trunc2(terco),
      valorFerias, valorAbono, inss, ir, fgts, liquidoFerias, liquidoTotal,
    };
  }

  // ---------- Rescisão ----------
  /** Meses cheios entre duas datas; fração >= 15 dias conta como 1 mês. */
  function mesesProporcionais(admissao, desligamento) {
    const a = new Date(admissao + 'T00:00:00');
    const b = new Date(desligamento + 'T00:00:00');
    if (isNaN(a) || isNaN(b) || b < a) return 0;
    let meses = (b.getFullYear() - a.getFullYear()) * 12 + (b.getMonth() - a.getMonth());
    let diaAjustado = a.getDate();
    if (b.getDate() < a.getDate()) meses -= 1;
    const ultimoDiaMes = new Date(b.getFullYear(), b.getMonth() + 1, 0).getDate();
    const diaFim = Math.min(a.getDate(), ultimoDiaMes);
    const inicioFracao = new Date(b.getFullYear(), b.getMonth(), diaFim);
    const diasFracao = Math.round((b - inicioFracao) / 86400000) + 1;
    if (diasFracao >= 15) meses += 1;
    return Math.max(0, meses);
  }
  function anosCompletos(admissao, desligamento) {
    const a = new Date(admissao + 'T00:00:00');
    const b = new Date(desligamento + 'T00:00:00');
    if (isNaN(a) || isNaN(b) || b < a) return 0;
    let anos = b.getFullYear() - a.getFullYear();
    if (b.getMonth() < a.getMonth() || (b.getMonth() === a.getMonth() && b.getDate() < a.getDate())) anos -= 1;
    return Math.max(0, anos);
  }
  /**
   * Rescisão. Motivos: 'sem-justa-causa' | 'pedido' | 'acordo' | 'justa-causa'.
   * Aviso: 'indenizado' | 'trabalhado' | 'dispensado' (sem aviso).
   * Tributação aplicada (regras consolidadas): INSS/IR incidem sobre
   * saldo de salário; 13º proporcional tem INSS próprio e IR exclusivo;
   * aviso prévio indenizado, férias (vencidas/proporcionais + 1/3) e
   * multa do FGTS são indenizatórios (sem INSS/IR).
   */
  function calcRescisao(o) {
    const bruto = o.bruto;
    const motivo = o.motivo || 'sem-justa-causa';
    const aviso = o.aviso || 'indenizado';
    const diasTrabalhados = clamp(Math.floor(o.diasTrabalhados || 0), 0, 31);
    const saldoFgts = Math.max(0, o.saldoFgts || 0);
    const feriasVencidas = Math.max(0, Math.floor(o.feriasVencidas || 0)); // nº de períodos vencidos não gozados
    const feriasVencidasDobro = !!o.feriasVencidasDobro;

    const adm = o.admissao, des = o.desligamento;
    // 13º proporcional: meses trabalhados no ano do desligamento
    const anoDes = new Date(des + 'T00:00:00').getFullYear();
    const meses13ano = mesesProporcionais(anoDes + '-01-01', des);
    // Férias proporcionais: meses desde o início do período aquisitivo atual
    const a = new Date(adm + 'T00:00:00');
    const b = new Date(des + 'T00:00:00');
    let iniAq = new Date(a.getFullYear() + Math.floor((b - a) / 31557600000), a.getMonth(), a.getDate());
    if (iniAq > b) iniAq = new Date(iniAq.getFullYear() - 1, iniAq.getMonth(), iniAq.getDate());
    const mesesFerias = mesesProporcionais(iniAq.toISOString().slice(0, 10), des);

    const saldoSalario = trunc2((bruto / 30) * diasTrabalhados);

    let diasAviso = 0;
    // Aviso indenizado só existe na dispensa sem justa causa e no acordo.
    // No pedido de demissão quem deve o aviso é o trabalhador; na justa
    // causa não há aviso.
    if (aviso === 'indenizado' && (motivo === 'sem-justa-causa' || motivo === 'acordo')) {
      diasAviso = Math.min(90, 30 + 3 * anosCompletos(adm, des));
    }
    const avisoPrevio = trunc2((bruto / 30) * diasAviso);

    const decimoBruto = motivo === 'justa-causa' ? 0 : trunc2((bruto / 12) * meses13ano);
    const decimo = decimoBruto;
    const feriasProp = motivo === 'justa-causa' ? 0 : trunc2((bruto / 12) * mesesFerias);
    const tercoFeriasProp = motivo === 'justa-causa' ? 0 : trunc2(feriasProp / 3);
    const feriasVencValor = trunc2(bruto * feriasVencidas);
    const tercoFeriasVenc = trunc2(feriasVencValor / 3);
    const multVenc = feriasVencidasDobro && feriasVencidas > 0 ? 2 : 1;
    const feriasVencTotal = trunc2((feriasVencValor + tercoFeriasVenc) * multVenc);

    let percMulta = 0;
    if (motivo === 'sem-justa-causa') percMulta = 0.4;
    else if (motivo === 'acordo') percMulta = 0.2;
    const multaFgts = trunc2(saldoFgts * percMulta);
    // Saque do FGTS só é liberado na dispensa sem justa causa e no acordo.
    // No pedido de demissão e na justa causa o saldo fica retido (salvo as
    // hipóteses legais de saque, como aposentadoria ou compra da casa própria).
    const saqueFgtsPermitido = motivo === 'sem-justa-causa' || motivo === 'acordo';
    const fgtsSaque = trunc2(saldoFgts + multaFgts);

    // Tributos
    const inssSaldo = calcINSS(saldoSalario);
    const inss13 = calcINSS(decimo);
    const irSaldo = calcIR(saldoSalario, inssSaldo.valor, 0);
    const ir13 = calcIR(decimo, inss13.valor, 0);
    const inssTotal = trunc2(inssSaldo.valor + inss13.valor);
    const irTotal = trunc2(irSaldo.valor + ir13.valor);

    const verbasBrutas = trunc2(saldoSalario + avisoPrevio + decimo + feriasProp + tercoFeriasProp + feriasVencTotal);
    const totalEmpresa = trunc2(verbasBrutas - inssTotal - irTotal);
    const totalGeral = trunc2(totalEmpresa + (saqueFgtsPermitido ? fgtsSaque : 0));

    return {
      bruto: trunc2(bruto), motivo, aviso, diasTrabalhados,
      meses13: meses13ano, mesesFerias, diasAviso,
      saldoSalario, avisoPrevio, decimo, feriasProp, tercoFeriasProp,
      feriasVencidas, feriasVencTotal, multaFgts, percMulta,
      inssSaldo, inss13, irSaldo, ir13, inssTotal, irTotal,
      verbasBrutas, totalEmpresa, saldoFgts: trunc2(saldoFgts),
      fgtsSaque, saqueFgtsPermitido, totalGeral,
    };
  }

  // ---------- CLT vs PJ ----------
  const DAS_MEI = { comercio: 82.05, servicos: 86.05, ambos: 87.05 };
  const MEI_TETO_MENSAL = 6750.0; // R$ 81.000/ano
  const SIMPLES_ANEXO_III = 0.06;
  const SIMPLES_ANEXO_V = 0.155;

  function calcCLTvsPJ(o) {
    const bruto = o.bruto;
    const faturamento = o.faturamento;
    const regime = o.regime || 'mei'; // 'mei' | 'simples'
    const atividadeMEI = o.atividadeMEI || 'servicos';
    const prolabore = regime === 'simples' ? Math.max(SALARIO_MINIMO, o.prolabore || SALARIO_MINIMO) : 0;
    const contador = Math.max(0, o.contador || 0);

    // Lado CLT
    const clt = calcSalarioLiquido(bruto, 0);
    const decimoMensal = trunc2(bruto / 12);
    const feriasTercoMensal = trunc2(bruto / 36);
    const cltEquivalente = trunc2(clt.liquido + decimoMensal + feriasTercoMensal);
    const cltAnual = trunc2(cltEquivalente * 12);

    // Lado PJ
    let imposto = 0, impostoDetalhe = '', anexo = null, fatorR = null, meiOk = true;
    if (regime === 'mei') {
      imposto = DAS_MEI[atividadeMEI] || DAS_MEI.servicos;
      impostoDetalhe = 'DAS MEI (' + atividadeMEI + ')';
      meiOk = faturamento <= MEI_TETO_MENSAL;
    } else {
      fatorR = prolabore / Math.max(1, faturamento);
      anexo = fatorR >= 0.28 ? 'III' : 'V';
      const aliquota = anexo === 'III' ? SIMPLES_ANEXO_III : SIMPLES_ANEXO_V;
      imposto = trunc2(faturamento * aliquota);
      impostoDetalhe = 'Simples Nacional — Anexo ' + anexo + ' (' + (aliquota * 100).toFixed(1).replace('.', ',') + '% sobre o faturamento, 1ª faixa)';
    }
    let pjLiquido, prolaboreLiquido = 0, lucroDistribuido = 0, inssProlabore = 0, irProlabore = 0;
    if (regime === 'mei') {
      pjLiquido = trunc2(faturamento - imposto - contador);
      lucroDistribuido = pjLiquido;
    } else {
      inssProlabore = trunc2(prolabore * 0.11);
      const irPl = calcIR(prolabore, inssProlabore, 0);
      irProlabore = irPl.valor;
      prolaboreLiquido = trunc2(prolabore - inssProlabore - irProlabore);
      const custoTotal = trunc2(imposto + contador + prolabore + inssProlabore);
      lucroDistribuido = trunc2(faturamento - custoTotal);
      pjLiquido = trunc2(prolaboreLiquido + lucroDistribuido);
    }
    const diferenca = trunc2(pjLiquido - cltEquivalente);

    // Ponto de equilíbrio: faturamento PJ cujo líquido iguala o CLT.
    // Busca por bissecção com aritmética exata (sem truncar no meio);
    // só o resultado final é truncado ao centavo.
    function pjLiquidoEm(fat) {
      if (regime === 'mei') return fat - (DAS_MEI[atividadeMEI] || DAS_MEI.servicos) - contador;
      const fR = prolabore / Math.max(1, fat);
      const al = fR >= 0.28 ? SIMPLES_ANEXO_III : SIMPLES_ANEXO_V;
      return prolaboreLiquido + (fat - (fat * al + contador + prolabore + inssProlabore));
    }
    let equilibrio = null;
    if (pjLiquidoEm(100) < cltEquivalente && pjLiquidoEm(200000) > cltEquivalente) {
      let lo = 100, hi = 200000;
      for (let i = 0; i < 60; i++) {
        const mid = (lo + hi) / 2;
        if (pjLiquidoEm(mid) < cltEquivalente) lo = mid; else hi = mid;
      }
      equilibrio = trunc2((lo + hi) / 2);
    }

    return {
      bruto: trunc2(bruto), faturamento: trunc2(faturamento), regime, contador: trunc2(contador),
      clt, decimoMensal, feriasTercoMensal, cltEquivalente, cltAnual,
      imposto, impostoDetalhe, anexo, fatorR, meiOk,
      prolabore: trunc2(prolabore), inssProlabore, irProlabore, prolaboreLiquido,
      lucroDistribuido, pjLiquido, diferenca, equilibrio,
    };
  }

  // ---------- Seguro-desemprego 2026 ----------
  const SD_FAIXA1_LIMITE = 2222.17;
  const SD_FAIXA2_LIMITE = 3703.99;
  const SD_FAIXA2_BASE = 1777.74;
  const SD_TETO = 2518.65;

  /**
   * Número de parcelas (Lei nº 7.998/1990, art. 4º, § 2º), pelo tempo
   * de serviço nos 36 meses anteriores à dispensa:
   *  - 1ª solicitação: 12–23 meses → 4; ≥ 24 → 5; < 12 → sem direito.
   *  - 2ª solicitação: 9–11 → 3; 12–23 → 4; ≥ 24 → 5; < 9 → sem direito.
   *  - 3ª em diante: 6–11 → 3; 12–23 → 4; ≥ 24 → 5; < 6 → sem direito.
   * `solicitacao`: 1, 2 ou 3 (3 = terceira em diante). Retorna 0 quando
   * não há direito a parcelas.
   */
  function calcParcelasSeguroDesemprego(meses, solicitacao) {
    const m = clamp(Math.floor(meses || 0), 0, 36);
    const s = solicitacao === 2 ? 2 : solicitacao === 3 ? 3 : 1;
    if (m >= 24) return 5;
    if (m >= 12) return 4;
    if (s === 2 && m >= 9) return 3;
    if (s === 3 && m >= 6) return 3;
    return 0;
  }

  /**
   * Seguro-desemprego. `o.salarios` = até 3 últimos salários brutos
   * (o mais recente primeiro); salários vazios/zero são ignorados e a
   * média é feita sobre os informados — quem recebeu só 2 ou 1 salário
   * no vínculo tem a média desses (Resolução CODEFAT 957/2022, art. 17
   * e página do MTE). `o.meses` = meses trabalhados nos últimos 36.
   * `o.solicitacao` = 1, 2 ou 3 (3 = terceira em diante).
   * A parcela nunca fica abaixo do salário mínimo nem acima do teto.
   */
  function calcSeguroDesemprego(o) {
    const salarios = (o.salarios || [])
      .map((v) => Math.max(0, v || 0))
      .filter((v) => v > 0)
      .slice(0, 3);
    const n = salarios.length;
    const soma = salarios.reduce((a, b) => a + b, 0);
    const mediaExata = n > 0 ? soma / n : 0;
    const media = trunc2(mediaExata);
    let faixa, parcelaTabela;
    if (media <= SD_FAIXA1_LIMITE) {
      faixa = 1;
      parcelaTabela = trunc2(media * 0.8);
    } else if (media <= SD_FAIXA2_LIMITE) {
      faixa = 2;
      parcelaTabela = trunc2(SD_FAIXA2_BASE + (media - SD_FAIXA1_LIMITE) * 0.5);
    } else {
      faixa = 3;
      parcelaTabela = SD_TETO;
    }
    const pisoAplicado = parcelaTabela < SALARIO_MINIMO;
    const parcela = Math.max(parcelaTabela, SALARIO_MINIMO);
    const meses = clamp(Math.floor(o.meses || 0), 0, 36);
    const solicitacao = o.solicitacao === 2 ? 2 : o.solicitacao === 3 ? 3 : 1;
    const parcelas = calcParcelasSeguroDesemprego(meses, solicitacao);
    const temDireito = n > 0 && parcelas > 0;
    const total = trunc2(parcela * parcelas);
    return {
      salarios, nSalarios: n, soma: trunc2(soma), mediaExata, media,
      faixa, parcelaTabela, pisoAplicado, parcela,
      meses, solicitacao, parcelas, temDireito, total,
    };
  }

  return {
    SALARIO_MINIMO, INSS_TETO, INSS_FAIXAS, IR_FAIXAS,
    DESCONTO_SIMPLIFICADO, DEDUCAO_DEPENDENTE, FGTS_ALIQUOTA,
    DAS_MEI, MEI_TETO_MENSAL,
    SD_FAIXA1_LIMITE, SD_FAIXA2_LIMITE, SD_FAIXA2_BASE, SD_TETO,
    trunc2, round2,
    calcINSS, calcIR, calcFaltas, calcSalarioLiquido, calcDecimoTerceiro,
    calcFerias, calcRescisao, calcCLTvsPJ,
    calcParcelasSeguroDesemprego, calcSeguroDesemprego,
    mesesProporcionais, anosCompletos,
  };
});
