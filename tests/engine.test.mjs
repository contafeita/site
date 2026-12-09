/**
 * ContaFeita — testes do motor de cálculo (Node, sem dependências).
 * Rodar:  node --test tests/engine.test.mjs
 * Os vetores V1–V3 são os valores de referência da decisão de produto,
 * conferidos contra as fontes oficiais (ver TESTES.md).
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const CF = require('../assets/js/engine.js');
const eq = (a, b, msg) => assert.equal(a, b, `${msg || ''} esperado ${b}, obtido ${a}`);

// ---------- Vetores oficiais: salário líquido CLT 2026 ----------
test('V1 — bruto R$ 5.000 → INSS 501,51; IR 0; líquido 4.498,49', () => {
  const r = CF.calcSalarioLiquido(5000, 0);
  eq(r.inss.valor, 501.51, 'INSS');
  eq(r.ir.valor, 0, 'IR');
  eq(r.liquido, 4498.49, 'líquido');
  eq(r.ir.usarSimplificado, true, 'usa desconto simplificado (607,20 > INSS 501,51)');
  eq(r.ir.base, 4392.8, 'base IR');
  eq(r.ir.irTabela, 312.89, 'IR pela tabela antes do redutor');
  eq(r.ir.redutor, 312.89, 'redutor zera o imposto');
});

test('V2 — bruto R$ 6.000 → INSS 641,51; IR 385,10; líquido 4.973,39', () => {
  const r = CF.calcSalarioLiquido(6000, 0);
  eq(r.inss.valor, 641.51, 'INSS');
  eq(r.ir.valor, 385.1, 'IR');
  eq(r.liquido, 4973.39, 'líquido');
  eq(r.ir.usarSimplificado, false, 'usa deduções legais (INSS 641,51 > 607,20)');
  eq(r.ir.base, 5358.49, 'base IR');
  eq(r.ir.irTabela, 564.85, 'IR pela tabela');
  eq(r.ir.redutor, 179.75, 'redutor = 978,62 − 0,133145 × 6.000 (Receita, Ex. 4)');
  // Conferência com o exemplo oficial da Receita (que usa INSS 649,60, valor
  // da tabela 2025 no exemplo deles): 562,63 − 179,75 = 382,88.
  const receitaEx4 = CF.calcIR(6000, 649.6, 0);
  eq(receitaEx4.irTabela, 562.63, 'IR tabela c/ INSS do ex. da Receita');
  eq(receitaEx4.valor, 382.88, 'IR final do Ex. 4 da Receita Federal');
});

test('V3 — bruto R$ 1.621 (salário mínimo) → líquido 1.499,43', () => {
  const r = CF.calcSalarioLiquido(1621, 0);
  eq(r.inss.valor, 121.57, 'INSS truncado ao centavo (exato 121,575)');
  eq(r.ir.valor, 0, 'IR');
  eq(r.liquido, 1499.43, 'líquido');
});

// ---------- INSS: limites e teto ----------
test('INSS — teto: desconto máximo R$ 988,09', () => {
  eq(CF.calcINSS(8475.55).valor, 988.09, 'teto exato');
  eq(CF.calcINSS(20000).valor, 988.09, 'acima do teto');
  eq(CF.calcINSS(20000).tetoAtingido, true, 'flag de teto');
});

test('INSS — limites das faixas (parcela a deduzir)', () => {
  eq(CF.calcINSS(1621).valor, 121.57, 'limite faixa 1');
  eq(CF.calcINSS(2902.84).valor, 236.94, 'limite faixa 2: 2902,84×9% − 24,32');
  eq(CF.calcINSS(4354.27).valor, 411.11, 'limite faixa 3: 4354,27×12% − 111,40');
  eq(CF.calcINSS(3000).valor, 248.59, 'meio da faixa 3 (progressivo exato)');
});

// ---------- IR: redutor, limites ----------
test('IR — redutor zera até R$ 5.000 e some em R$ 7.350', () => {
  eq(CF.calcSalarioLiquido(5000, 0).ir.valor, 0, 'R$ 5.000 isento');
  const r7350 = CF.calcSalarioLiquido(7350, 0);
  eq(r7350.ir.redutor, 0, 'redutor zero em 7.350 (978,62 − 0,133145×7.350 ≈ 0)');
  const r7351 = CF.calcSalarioLiquido(7351, 0);
  eq(r7351.ir.redutor, 0, 'sem redutor acima de 7.350');
  const r5001 = CF.calcSalarioLiquido(5001, 0);
  assert.ok(r5001.ir.redutor > 0 && r5001.ir.redutor < 312.89, 'redutor parcial logo acima de 5.000');
});

test('IR — sem imposto abaixo da faixa isenta; dependentes reduzem a base', () => {
  eq(CF.calcSalarioLiquido(2000, 0).ir.valor, 0, 'base abaixo de 2.428,80');
  const sem = CF.calcSalarioLiquido(4000, 0);
  const com = CF.calcSalarioLiquido(4000, 2);
  assert.ok(com.ir.base < sem.ir.base, 'dependentes reduzem a base');
  eq(com.ir.base, 3252.23, 'base com 2 dependentes (4.000 − 368,59 − 379,18)');
});

test('IR — alta renda: sem redutor, alíquota 27,5%', () => {
  const r = CF.calcSalarioLiquido(15000, 0);
  eq(r.inss.valor, 988.09, 'INSS no teto');
  eq(r.ir.redutor, 0, 'sem redutor');
  eq(r.ir.aliquota, 0.275, 'alíquota marginal 27,5%');
  eq(r.ir.valor, 2944.54, 'IR: base 14.011,91 × 27,5% − 908,73');
  eq(r.liquido, 11067.37, 'líquido reconcilia');
});

// ---------- Invariante: a memória sempre fecha ----------
test('Invariante — líquido = bruto − INSS − IR em 1.000 salários', () => {
  for (let i = 0; i < 1000; i++) {
    const bruto = 1210 + Math.random() * 30000;
    const r = CF.calcSalarioLiquido(bruto, Math.floor(Math.random() * 4));
    const soma = Math.round((r.inss.valor + r.ir.valor + r.liquido) * 100);
    const esperado = Math.round(r.bruto * 100);
    assert.equal(soma, esperado, `bruto ${bruto.toFixed(2)}: ${r.inss.valor}+${r.ir.valor}+${r.liquido} ≠ ${r.bruto}`);
    assert.ok(r.liquido >= 0, 'líquido nunca negativo');
    assert.ok(r.ir.valor >= 0 && r.inss.valor >= 0, 'descontos nunca negativos');
  }
});

// ---------- 13º ----------
test('13º — bruto R$ 6.000, 12 meses: líquido igual ao salário do mês', () => {
  const d = CF.calcDecimoTerceiro(6000, 12);
  eq(d.valor, 6000, '13º integral');
  eq(d.inss.valor, 641.51, 'INSS do 13º');
  eq(d.ir.valor, 385.1, 'IR exclusivo do 13º (mesma conta do salário)');
  eq(d.liquido, 4973.39, 'líquido do 13º');
  eq(d.fgts, 480, 'FGTS 8% do 13º');
});

test('13º — proporcional: 6 meses de R$ 3.000', () => {
  const d = CF.calcDecimoTerceiro(3000, 6);
  eq(d.valor, 1500, '13º proporcional');
  eq(d.inss.valor, 112.5, 'INSS 7,5% de 1.500');
  eq(d.ir.valor, 0, 'IR zero (base abaixo da isenção)');
  eq(d.liquido, 1387.5, 'líquido');
});

// ---------- Férias ----------
test('Férias — bruto R$ 4.000, 30 dias, sem abono', () => {
  const f = CF.calcFerias(4000, 30, false);
  eq(f.valorFerias, 5333.33, 'férias + 1/3');
  eq(f.terco, 1333.33, 'terço constitucional');
  eq(f.inss.valor, 548.18, 'INSS sobre as férias');
  eq(f.ir.valor, 122.44, 'IR sobre as férias (c/ redutor)');
  eq(f.liquidoTotal, 4662.71, 'líquido das férias');
  eq(f.fgts, 426.66, 'FGTS 8%');
});

test('Férias — abono pecuniário não sofre INSS/IR', () => {
  const f = CF.calcFerias(3000, 30, true);
  eq(f.valorAbono, 1000, 'abono = 1/3 do salário');
  eq(f.liquidoTotal, f.liquidoFerias + 1000, 'abono entra integral');
});

// ---------- Rescisão ----------
test('Rescisão — sem justa causa, exemplo manual', () => {
  const r = CF.calcRescisao({
    bruto: 3000, admissao: '2025-03-10', desligamento: '2026-06-20',
    motivo: 'sem-justa-causa', aviso: 'indenizado',
    diasTrabalhados: 20, saldoFgts: 5000, feriasVencidas: 0,
  });
  eq(r.meses13, 6, '13º: jan–jun (20 dias em jun ≥ 15)');
  eq(r.mesesFerias, 3, 'férias prop.: 3 meses + 10 dias (< 15)');
  eq(r.diasAviso, 33, 'aviso: 30 + 3 dias (1 ano completo)');
  eq(r.saldoSalario, 2000, 'saldo de salário');
  eq(r.avisoPrevio, 3300, 'aviso prévio indenizado');
  eq(r.decimo, 1500, '13º proporcional');
  eq(r.feriasProp, 750, 'férias proporcionais');
  eq(r.tercoFeriasProp, 250, '1/3 das férias proporcionais');
  eq(r.multaFgts, 2000, 'multa 40% do FGTS');
  eq(r.inssTotal, 268.18, 'INSS: 155,68 (saldo) + 112,50 (13º)');
  eq(r.irTotal, 0, 'IR zero');
  eq(r.totalEmpresa, 7531.82, 'total pago pela empresa (verbas − tributos; a multa vai para o FGTS)');
  eq(r.fgtsSaque, 7000, 'FGTS disponível: saldo + multa');
  eq(r.totalGeral, 14531.82, 'total geral');
});

test('Rescisão — pedido de demissão: sem multa, sem aviso indenizado', () => {
  const r = CF.calcRescisao({
    bruto: 3000, admissao: '2025-03-10', desligamento: '2026-06-20',
    motivo: 'pedido', aviso: 'dispensado',
    diasTrabalhados: 20, saldoFgts: 5000, feriasVencidas: 0,
  });
  eq(r.multaFgts, 0, 'sem multa no pedido de demissão');
  eq(r.avisoPrevio, 0, 'sem aviso indenizado');
  eq(r.fgtsSaque, 5000, 'FGTS fica retido (sem saque no pedido, salvo outras hipóteses)');
});

test('Rescisão — acordo: multa de 20%', () => {
  const r = CF.calcRescisao({
    bruto: 3000, admissao: '2025-03-10', desligamento: '2026-06-20',
    motivo: 'acordo', aviso: 'indenizado',
    diasTrabalhados: 20, saldoFgts: 5000, feriasVencidas: 0,
  });
  eq(r.multaFgts, 1000, 'multa 20% no acordo (art. 484-A CLT)');
});

test('Rescisão — justa causa: sem 13º/férias proporcionais, sem aviso, sem saque do FGTS', () => {
  const r = CF.calcRescisao({
    bruto: 3000, admissao: '2025-03-10', desligamento: '2026-06-20',
    motivo: 'justa-causa', aviso: 'indenizado',
    diasTrabalhados: 20, saldoFgts: 5000, feriasVencidas: 0,
  });
  eq(r.decimo, 0, 'sem 13º proporcional na justa causa');
  eq(r.feriasProp, 0, 'sem férias proporcionais na justa causa');
  eq(r.avisoPrevio, 0, 'sem aviso prévio na justa causa');
  eq(r.multaFgts, 0, 'sem multa na justa causa');
  eq(r.saqueFgtsPermitido, false, 'FGTS retido na justa causa');
  eq(r.totalEmpresa, 2000 - 155.68, 'só o saldo de salário, menos o INSS');
  eq(r.totalGeral, 2000 - 155.68, 'total geral sem FGTS');
});

test('mesesProporcionais — fração de 15 dias conta; 14 não conta', () => {
  eq(CF.mesesProporcionais('2026-01-01', '2026-06-15'), 6, '15 dias fecha o mês');
  eq(CF.mesesProporcionais('2026-01-01', '2026-06-14'), 5, '14 dias não fecha');
  eq(CF.mesesProporcionais('2026-01-01', '2026-01-31'), 1, 'mês cheio');
});

// ---------- CLT vs PJ ----------
test('CLT vs PJ — MEI serviços: faturamento R$ 6.000 vs CLT R$ 5.000', () => {
  const r = CF.calcCLTvsPJ({
    bruto: 5000, faturamento: 6000, regime: 'mei',
    atividadeMEI: 'servicos', contador: 0,
  });
  eq(r.clt.liquido, 4498.49, 'CLT líquido');
  eq(r.cltEquivalente, 5054.03, 'CLT equivalente mensal (4.498,49 + 416,66 + 138,88, truncados ao centavo)');
  eq(r.clt.fgts, 400, 'FGTS mensal');
  eq(r.imposto, 86.05, 'DAS MEI serviços 2026');
  eq(r.pjLiquido, 5913.95, 'PJ líquido = 6.000 − 86,05');
  eq(r.diferenca, 859.92, 'PJ acima do CLT equivalente');
  eq(r.equilibrio, 5140.08, 'ponto de equilíbrio MEI (5.054,03 + 86,05)');
  eq(r.meiOk, true, 'dentro do teto MEI');
});

test('CLT vs PJ — MEI acima do teto sinaliza indisponibilidade', () => {
  const r = CF.calcCLTvsPJ({
    bruto: 5000, faturamento: 8000, regime: 'mei',
    atividadeMEI: 'servicos', contador: 0,
  });
  eq(r.meiOk, false, 'R$ 8.000/mês > R$ 6.750 (R$ 81.000/ano)');
});

test('CLT vs PJ — Simples Anexo III vs V pelo Fator R', () => {
  const iii = CF.calcCLTvsPJ({
    bruto: 5000, faturamento: 10000, regime: 'simples',
    prolabore: 3000, contador: 300,
  });
  eq(iii.anexo, 'III', 'pró-labore 30% do faturamento → Fator R ≥ 28%');
  eq(iii.imposto, 600, 'Anexo III 6% de 10.000');
  const v = CF.calcCLTvsPJ({
    bruto: 5000, faturamento: 10000, regime: 'simples',
    prolabore: 1621, contador: 300,
  });
  eq(v.anexo, 'V', 'pró-labore 16% do faturamento → Fator R < 28%');
  eq(v.imposto, 1550, 'Anexo V 15,5% de 10.000');
  assert.ok(iii.pjLiquido > v.pjLiquido, 'Anexo III deixa mais líquido que o V');
});

// ---------- Faltas injustificadas (novidade v1.1) ----------
test('Faltas — bruto R$ 5.000, 1 falta + 1 DSR: desconto R$ 333,33 e INSS/IR sobre a base', () => {
  const r = CF.calcSalarioLiquido(5000, 0, { dias: 1, dsr: 1 });
  eq(r.faltas.valorDia, 166.66, 'valor do dia = 5.000 ÷ 30, truncado');
  eq(r.faltas.descontoTotal, 333.33, 'desconto = 2 × 166,666…');
  eq(r.baseRemuneracao, 4666.67, 'remuneração do mês = 5.000 − 333,33');
  eq(r.inss.valor, 454.84, 'INSS sobre 4.666,67 (progressivo)');
  eq(r.ir.valor, 0, 'IR zero: redutor cobre o IR da tabela (237,89)');
  eq(r.liquido, 4211.83, 'líquido = 4.666,67 − 454,84');
  eq(r.fgts, 373.33, 'FGTS 8% da remuneração do mês');
});

test('Faltas — falta na sexta "pega" o fim de semana: bruto R$ 3.000, 1 falta + 1 DSR', () => {
  const r = CF.calcSalarioLiquido(3000, 0, { dias: 1, dsr: 1 });
  eq(r.faltas.descontoTotal, 200, '1 dia (100) + 1 DSR (100)');
  eq(r.baseRemuneracao, 2800, 'remuneração do mês');
  eq(r.inss.valor, 227.68, 'INSS sobre 2.800 (121,575 + 106,11)');
  eq(r.ir.valor, 0, 'IR zero (base simplificada abaixo da isenção)');
  eq(r.liquido, 2572.32, 'líquido');
});

test('Faltas — sem faltas, o cálculo não muda (compatibilidade com v1)', () => {
  const r = CF.calcSalarioLiquido(5000, 0);
  eq(r.faltas.descontoTotal, 0, 'sem desconto');
  eq(r.baseRemuneracao, 5000, 'base = bruto');
  eq(r.liquido, 4498.49, 'vetor V1 intacto');
});

test('Invariante — líquido = base − INSS − IR com faltas aleatórias', () => {
  for (let i = 0; i < 500; i++) {
    const bruto = 1621 + Math.random() * 15000;
    const dias = Math.floor(Math.random() * 6);
    const dsr = Math.floor(Math.random() * 5);
    const r = CF.calcSalarioLiquido(bruto, Math.floor(Math.random() * 3), { dias, dsr });
    const soma = Math.round((r.inss.valor + r.ir.valor + r.liquido) * 100);
    const esperado = Math.round(r.baseRemuneracao * 100);
    assert.equal(soma, esperado, `bruto ${bruto.toFixed(2)} faltas ${dias}+${dsr}`);
    assert.ok(r.liquido >= 0, 'líquido nunca negativo');
    assert.ok(r.baseRemuneracao >= 0, 'base nunca negativa');
  }
});

// ---------- Férias — dias livres (novidade v1.1) ----------
test('Férias — 11 dias (não era possível no seletor): bruto R$ 4.000', () => {
  const f = CF.calcFerias(4000, 11, false);
  eq(f.dias, 11, 'dias livres aceitos');
  eq(f.feriasBase, 1466.66, 'férias base = 4.000 × 11 ÷ 30');
  eq(f.terco, 488.88, 'terço constitucional');
  eq(f.valorFerias, 1955.55, 'férias + 1/3');
  eq(f.inss.valor, 151.68, 'INSS sobre as férias');
  eq(f.ir.valor, 0, 'IR zero (base abaixo da isenção)');
  eq(f.liquidoFerias, 1803.87, 'líquido das férias');
  eq(f.fgts, 156.44, 'FGTS 8%');
});

test('CLT vs PJ — equilíbrio Simples existe e reconcilia', () => {
  const r = CF.calcCLTvsPJ({
    bruto: 8000, faturamento: 12000, regime: 'simples',
    prolabore: 3000, contador: 300,
  });
  assert.ok(r.equilibrio !== null && r.equilibrio > 0, 'há ponto de equilíbrio');
});

// ---------- Seguro-desemprego 2026 ----------
// Tabela do MTE, vigência 11/01/2026 (gov.br/secom): até R$ 2.222,17
// × 0,8; R$ 2.222,18–R$ 3.703,99 → R$ 1.777,74 + 50% do excedente;
// acima → teto R$ 2.518,65; piso = salário mínimo R$ 1.621,00.
// Parcelas: Lei nº 7.998/1990, art. 4º, § 2º.
test('Seguro-desemprego — média R$ 2.500, 1ª vez, 18 meses: 4 × R$ 1.916,65', () => {
  const r = CF.calcSeguroDesemprego({ salarios: [2500, 2500, 2500], meses: 18, solicitacao: 1 });
  eq(r.media, 2500, 'média dos 3 salários');
  eq(r.faixa, 2, 'faixa intermediária');
  eq(r.parcelaTabela, 1916.65, '(2.500 − 2.222,17) × 50% + 1.777,74, truncado ao centavo');
  eq(r.parcela, 1916.65, 'sem piso nem teto');
  eq(r.parcelas, 4, '1ª solicitação, 12–23 meses → 4 parcelas');
  eq(r.total, 7666.6, 'total = 4 × 1.916,65');
});

test('Seguro-desemprego — média baixa: piso do salário mínimo', () => {
  const r = CF.calcSeguroDesemprego({ salarios: [1800, 1800, 1800], meses: 12, solicitacao: 1 });
  eq(r.parcelaTabela, 1440, '80% de 1.800');
  eq(r.pisoAplicado, true, 'abaixo do mínimo');
  eq(r.parcela, 1621, 'piso = salário mínimo 2026');
  eq(r.parcelas, 4, '12 meses na 1ª → 4 parcelas');
  eq(r.total, 6484, 'total = 4 × 1.621');
});

test('Seguro-desemprego — média alta: teto', () => {
  const r = CF.calcSeguroDesemprego({ salarios: [5000, 5000, 5000], meses: 30, solicitacao: 1 });
  eq(r.faixa, 3, 'acima de R$ 3.703,99');
  eq(r.parcela, 2518.65, 'teto 2026');
  eq(r.parcelas, 5, '≥ 24 meses → 5 parcelas');
  eq(r.total, 12593.25, 'total = 5 × 2.518,65');
});

test('Seguro-desemprego — limites das faixas', () => {
  eq(CF.calcSeguroDesemprego({ salarios: [2222.17], meses: 24, solicitacao: 1 }).parcela, 1777.73, '80% de 2.222,17 = 1.777,736 → 1.777,73');
  eq(CF.calcSeguroDesemprego({ salarios: [2222.18], meses: 24, solicitacao: 1 }).parcela, 1777.74, 'início da faixa 2: 1.777,74 + 0,005');
  eq(CF.calcSeguroDesemprego({ salarios: [3703.99], meses: 24, solicitacao: 1 }).parcela, 2518.65, 'fim da faixa 2 chega ao teto: 1.777,74 + 740,91');
  eq(CF.calcSeguroDesemprego({ salarios: [3704], meses: 24, solicitacao: 1 }).parcela, 2518.65, 'acima do limite, teto');
});

test('Seguro-desemprego — número de parcelas por solicitação e meses', () => {
  const p = (m, s) => CF.calcParcelasSeguroDesemprego(m, s);
  eq(p(11, 1), 0, '1ª, 11 meses: sem direito');
  eq(p(12, 1), 4, '1ª, 12 meses: 4');
  eq(p(23, 1), 4, '1ª, 23 meses: 4');
  eq(p(24, 1), 5, '1ª, 24 meses: 5');
  eq(p(8, 2), 0, '2ª, 8 meses: sem direito');
  eq(p(9, 2), 3, '2ª, 9 meses: 3');
  eq(p(11, 2), 3, '2ª, 11 meses: 3');
  eq(p(12, 2), 4, '2ª, 12 meses: 4');
  eq(p(24, 2), 5, '2ª, 24 meses: 5');
  eq(p(5, 3), 0, '3ª+, 5 meses: sem direito');
  eq(p(6, 3), 3, '3ª+, 6 meses: 3');
  eq(p(11, 3), 3, '3ª+, 11 meses: 3');
  eq(p(12, 3), 4, '3ª+, 12 meses: 4');
  eq(p(24, 3), 5, '3ª+, 24 meses: 5');
  eq(p(36, 1), 5, 'limite de 36 meses');
  eq(p(40, 1), 5, 'acima de 36, limitado a 36');
});

test('Seguro-desemprego — média de 2 salários e de 1 salário', () => {
  const dois = CF.calcSeguroDesemprego({ salarios: [3000, 2400], meses: 24, solicitacao: 1 });
  eq(dois.nSalarios, 2, 'dois salários informados');
  eq(dois.media, 2700, 'média dos dois');
  eq(dois.parcela, 2016.65, '1.777,74 + (477,83 × 50%)');
  const um = CF.calcSeguroDesemprego({ salarios: [1621], meses: 24, solicitacao: 1 });
  eq(um.nSalarios, 1, 'um salário informado');
  eq(um.media, 1621, 'a média é o próprio salário');
  eq(um.parcela, 1621, '80% de 1.621 = 1.296,80 → piso');
});

test('Seguro-desemprego — sem direito: 0 parcelas e total zero', () => {
  const r = CF.calcSeguroDesemprego({ salarios: [3000, 3000, 3000], meses: 8, solicitacao: 1 });
  eq(r.parcelas, 0, '1ª solicitação com 8 meses');
  eq(r.temDireito, false, 'sem direito');
  eq(r.total, 0, 'total zero');
  eq(r.parcela, 2166.65, 'o valor da parcela é calculado mesmo sem direito (1.777,74 + 388,915)');
});

test('Seguro-desemprego — invariante: total = parcela × parcelas, parcela no intervalo', () => {
  for (let i = 0; i < 500; i++) {
    const salarios = [1621 + Math.random() * 8000, 1621 + Math.random() * 8000, 1621 + Math.random() * 8000];
    const r = CF.calcSeguroDesemprego({
      salarios,
      meses: Math.floor(Math.random() * 37),
      solicitacao: 1 + Math.floor(Math.random() * 3),
    });
    assert.equal(r.total, CF.trunc2(r.parcela * r.parcelas), 'total reconcilia');
    assert.ok(r.parcela >= 1621 && r.parcela <= 2518.65, `parcela ${r.parcela} dentro de [1.621, 2.518,65]`);
    assert.ok(r.parcelas >= 0 && r.parcelas <= 5, 'parcelas entre 0 e 5');
  }
});
