# Relatório de testes — ContaFeita MVP v1 + v1.1

Data: 06/12/2026. Comando: `node --test tests/engine.test.mjs`
( Node v24.22.1, sem dependências).
**Resultado: 27 testes, 27 aprovados, 0 falhas.**

## Novidades da v1.1 (06/12/2026, a pedido do Gregório)

- **Faltas injustificadas no salário líquido** — cada falta desconta 1/30
  do salário e faz perder o DSR da semana (Lei nº 605/1949, art. 6º):
  falta na sexta "pega" o fim de semana (o domingo também é descontado).
  O desconto reduz a remuneração do mês; INSS, IR e FGTS incidem sobre
  a remuneração já descontada. O campo DSR sugere 1 dia por falta
  (até 4 no mês) e pode ser ajustado (mesma semana, feriado no meio).
  Vetores: bruto R$ 5.000, 1 falta + 1 DSR → desconto R$ 333,33,
  base R$ 4.666,67, INSS R$ 454,84, IR R$ 0, líquido R$ 4.211,83;
  bruto R$ 3.000, 1 falta + 1 DSR → líquido R$ 2.572,32. Sem faltas,
  o cálculo é idêntico ao v1 (vetor V1 intacto). Invariante conferido
  em 500 salários aleatórios com faltas.
- **Férias com dias livres** — o seletor (10/15/20/30) virou campo
  numérico de 1 a 30 dias (vale 11, 17, 23…). O motor já aceitava
  qualquer dia; só a interface limitava. Vetor: bruto R$ 4.000,
  11 dias → férias + 1/3 de R$ 1.955,55, líquido R$ 1.803,87.
  O abono pecuniário (venda de 10 dias) agora exige ao menos 20 dias
  de férias, pois a venda é de 1/3 dos 30 dias.

## 1. Vetores oficiais de salário líquido CLT 2026 — todos conferem

| Bruto | INSS | IR | Líquido | Status |
|---|---|---|---|---|
| R$ 5.000,00 | R$ 501,51 | R$ 0,00 | R$ 4.498,49 | ✅ |
| R$ 6.000,00 | R$ 641,51 | R$ 385,10 | R$ 4.973,39 | ✅ |
| R$ 1.621,00 | R$ 121,57 | R$ 0,00 | R$ 1.499,43 | ✅ (ver § 4 sobre o centavo) |

## 2. Fontes oficiais consultadas (acesso em 06/12/2026)

1. **INSS — tabela 2026** — gov.br/inss, "Tabela de contribuição mensal"
   (vigência jan/2026): faixas até R$ 1.621,00 (7,5%); R$ 1.621,01–2.902,84
   (9%); R$ 2.902,85–4.354,27 (12%); R$ 4.354,28–8.475,55 (14%).
   Fonte normativa: **Portaria Interministerial MPS/MF nº 13, de 09/01/2026**.
2. **IR — tabela progressiva mensal 2026** — Receita Federal, "Tributação
   de 2026" (atualizada em 27/04/2026): isento até R$ 2.428,80; 7,5%
   (deduzir R$ 182,16); 15% (R$ 394,16); 22,5% (R$ 675,49); 27,5%
   (R$ 908,73). Desconto simplificado mensal R$ 607,20; dependente
   R$ 189,59.
3. **IR — redutor** — **Lei nº 15.270, de 26/11/2025** (art. 3º-A da Lei
   9.250/1995): até R$ 5.000, redução até R$ 312,89 (imposto zero);
   R$ 5.000,01–7.350,00, redução = R$ 978,62 − 0,133145 × rendimento;
   acima de R$ 7.350, sem redução.
4. **Receita Federal — "Exemplos de Aplicação da Lei 15.270/2025"**
   (gov.br): confirma os dois pontos que decidem o cálculo do IR —
   (a) usa-se a **menor base** entre deduções legais (INSS + dependentes)
   e desconto simplificado; (b) o **redutor usa o salário bruto**
   ("rendimentos tributáveis"), não a base após deduções — Ex. 4:
   salário R$ 6.000, INSS R$ 649,60 → IR 562,63 − 179,75 = **R$ 382,88**;
   Ex. 5: "utiliza-se nessa tabela de redução o valor do salário
   (R$ 7.607,20), e não o da base de cálculo". O teste reproduz o Ex. 4
   da Receita exatamente (R$ 382,88).
   - Observação: o Ex. 4 da Receita usa INSS de R$ 649,60 — valor da
     tabela **2025** para R$ 6.000. Com a tabela 2026 correta
     (INSS R$ 641,51), o mesmo exemplo dá **R$ 385,10**, que é o vetor V2.
5. **DAS MEI 2026** — INSS 5% do salário mínimo (R$ 1.621) = R$ 81,05;
   comércio/indústria R$ 82,05; serviços R$ 86,05; comércio+serviços
   R$ 87,05; teto R$ 81.000/ano. Base: LC nº 123/2006, art. 18-A;
   salário mínimo 2026: Decreto nº 12.797/2025.
6. **Simples Nacional** — LC nº 123/2006: Anexo III 6% e Anexo V 15,5%
   (1ª faixa, RBT12 até R$ 180.000); Fator R ≥ 28% → Anexo III.
7. **Rescisão/férias/13º** — CLT arts. 137, 143, 146, 477, 484-A;
   Lei 4.090/1962 (13º); Lei 12.506/2011 (aviso prévio proporcional);
   Lei 8.036/1990 art. 18 (multa de 40% do FGTS); CF art. 7º, XVII
   (terço de férias).

## 3. O que os testes cobrem (além dos vetores)

- INSS no teto: desconto máximo **R$ 988,09** (acima do teto, trava).
- Limites de cada faixa do INSS e do IR; redutor zerando em R$ 5.000
  e sumindo em R$ 7.350; alta renda sem redutor (27,5%).
- Dependentes reduzindo a base do IR.
- **Invariante**: em 1.000 salários aleatórios (R$ 1.210–31.210),
  `líquido = bruto − INSS − IR` fecha ao centavo, sem valores negativos.
- 13º integral e proporcional; férias com e sem abono pecuniário.
- Rescisão sem justa causa (exemplo manual completo), pedido de
  demissão, acordo (multa 20%) e justa causa (sem 13º/férias
  proporcionais, sem aviso, sem saque do FGTS).
- Regra dos 15 dias (fração ≥ 15 dias = 1 mês) para 13º e férias.
- CLT vs PJ: MEI (DAS, teto, ponto de equilíbrio), Simples Anexo III
  vs V pelo Fator R, equilíbrio do Simples.

## 4. Regra de arredondamento — decisão documentada (ponto de atenção)

Cada desconto é **truncado ao centavo** e os totais/líquidos são
calculados a partir dos valores truncados exibidos, para a memória de
cálculo sempre fechar na soma. Motivo: o INSS exato de um salário
mínimo é **R$ 121,575 — meio centavo**. As duas convenções usuais
divergem em R$ 0,01 nesse caso:

- truncar o desconto (R$ 121,57) e subtrair: líquido **R$ 1.499,43** (vetor V3);
- arredondar o desconto (R$ 121,58) e subtrair: líquido R$ 1.499,42.

O vetor V3 exige a primeira; o vetor V2 (R$ 6.000) exige que o líquido
seja calculado a partir dos descontos já arredondados (e não dos
valores exatos, que dariam R$ 4.973,38). A regra adotada satisfaz os
três vetores **e** mantém a conta verificável. O holerite pode diferir
em R$ 0,01 conforme o arredondamento do empregador — isso está avisado
nas páginas e no código (`engine.js`, cabeçalho).

Detalhe relacionado: o INSS é calculado pela **soma progressiva por
faixa**, não pela fórmula "base × alíquota − parcela a deduzir":
os valores oficiais da parcela a deduzir (R$ 24,32 / 111,40 / 198,49)
são arredondados e introduzem até R$ 0,01 de erro — no teto, dariam
R$ 988,08 em vez do máximo oficial de **R$ 988,09**.

## 5. Correções feitas durante os testes (erros encontrados e corrigidos)

1. **Simples Nacional Anexo V**: a 1ª faixa é **15,5%**, não 15% —
   constante corrigida no motor (o teste acusou R$ 1.500 vs R$ 1.550).
2. **Multa do FGTS na rescisão**: a multa (40%/20%) é depositada na
   conta do FGTS e sacada junto com o saldo — não é paga direto pela
   empresa. O teste inicial somava a multa no "total da empresa";
   corrigido (teste e apresentação).
3. **Justa causa**: o motor não zerava 13º/férias proporcionais nem
   bloqueava aviso e saque do FGTS; corrigido e coberto por teste.
4. **Expectativas dos testes**: três valores esperados escritos à mão
   estavam errados (INSS de R$ 3.000, IR de R$ 15.000 e o equivalente
   CLT de R$ 5.000); conferidos contra o cálculo progressivo e
   corrigidos — o motor estava certo nos três.

## 6. Limitações conhecidas (não cobertas pelos testes automatizados)

- **Sem teste em navegador real**: não havia Chromium disponível neste
  ambiente. As páginas foram servidas por HTTP local (todos os 5
  caminhos retornam 200) e passaram por verificação estática de
  arquivos, `id`s e sintaxe JS — mas o clique real no formulário ainda
  precisa de uma conferência manual no navegador antes da divulgação.
- **Férias no mesmo mês do salário**: a calculadora trata as férias
  isoladamente; se houver salário no mesmo mês, o IR é sobre a soma.
  A simplificação está declarada na página.
- **13º com redutor**: a Receita orienta aplicar o redutor também ao
  13º (tributação exclusiva); o motor aplica o redutor sobre o valor
  do 13º, seguindo essa orientação.
- **Simples Nacional**: 1ª faixa apenas; acima de R$ 180.000/ano a
  alíquota efetiva sobe — a página avisa quando o faturamento passa
  desse limite.
- **Salário-família, horas extras, adicionais, pensão alimentícia e
  seguro-desemprego**: fora do escopo do v1; as páginas informam.
