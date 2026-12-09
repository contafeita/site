# ContaFeita

Calculadoras trabalhistas e financeiras 2026 — salário líquido CLT, CLT vs PJ, rescisão, férias e 13º, salário mínimo e seguro-desemprego.

Site no ar: https://contafeita.pages.dev

Sem login, sem cadastro: o cálculo acontece 100% no navegador do usuário. Os valores digitados não saem do navegador nem são armazenados.

## Calculadoras (uma página cada)

| Página | O que faz |
|---|---|
| `/` | Home — apresentação e links para as calculadoras |
| `/salario-liquido/` | Salário Líquido CLT 2026: INSS progressivo, IR com o redutor da Lei 15.270/2025, FGTS |
| `/clt-vs-pj/` | CLT vs PJ: compara o equivalente CLT (líquido + 13º + férias + FGTS) com MEI ou Simples Nacional, com ponto de equilíbrio |
| `/rescisao/` | Rescisão: saldo de salário, aviso prévio, 13º e férias proporcionais, multa do FGTS, por motivo de saída |
| `/ferias-13/` | Férias (com terço e abono pecuniário) + 13º |
| `/salario-minimo/` | Salário mínimo 2026 (R$ 1.621,00): quanto cai na conta, com INSS e IR |
| `/seguro-desemprego/` | Seguro-desemprego: parcelas e valores por faixa salarial e tempo de trabalho |

Diferencial: **memória de cálculo passo a passo** em cada resultado, com a fonte oficial citada — e link para copiar/compartilhar o cálculo (parâmetros na URL, sem guardar nada em servidor).

## Fontes oficiais

- **Portaria MPS/MF nº 13/2026** — tabela do INSS 2026
- **Lei nº 15.270/2025** — IR com redutor (isenção até R$ 5.000/mês)
- **Lei nº 7.998/1990** e **Resolução CODEFAT nº 957/2022** — seguro-desemprego
- Salário mínimo nacional 2026: **R$ 1.621,00**, em vigor desde 1º de janeiro de 2026

## Stack

- HTML + CSS + JavaScript puros. Zero dependências, zero build.
- `assets/js/engine.js` — motor de cálculo (tabelas 2026). Funciona no navegador e no Node (para os testes).
- `assets/js/common.js` — formatação pt-BR, links compartilháveis, impressão.
- `assets/js/<calculadora>.js` — interface de cada calculadora.
- `assets/fonts/` — fontes locais (Sora e Manrope, em woff2).
- `_headers` — cabeçalhos de segurança para o Cloudflare Pages (CSP restritiva, sem cookies).
- Medição anônima de uso: Microsoft Clarity e Cloudflare Web Analytics (sem cookies de rastreio; os valores digitados nunca são gravados).

## Rodar localmente

```bash
python3 -m http.server 8000
# abrir http://localhost:8000/
```

Qualquer servidor estático serve. Também é possível abrir os arquivos direto do disco (os scripts usam `<script>` clássicos, não módulos).

## Testes

```bash
node --test tests/engine.test.mjs
```

35 testes, incluindo os vetores oficiais de salário líquido e o invariante "líquido = bruto − INSS − IR" em 1.000 salários aleatórios. Ver o relatório completo em [`TESTES.md`](TESTES.md).

## Publicar (Cloudflare Pages — plano gratuito, sem gasto)

1. Este repositório é a fonte do site. O deploy é feito a partir dele no Cloudflare Pages.
2. Framework preset: **None**. Build command: vazio. Output directory: a raiz do repositório (onde está o `index.html`).
3. Pronto: o `_headers` já é aplicado automaticamente pelo Pages.
4. Domínio próprio (`.com.br`) só após validação e com autorização expressa.

## Atualizar as tabelas (quando mudar o ano ou a lei)

Todas as constantes estão no topo de `assets/js/engine.js` (INSS, IR, redutor, dependentes, desconto simplificado, DAS MEI, Simples, salário mínimo, seguro-desemprego). Depois de alterar:

1. Rodar os testes e ajustar os vetores em `tests/engine.test.mjs`.
2. Atualizar as tabelas exibidas nas páginas e as fontes citadas.
3. Registrar a mudança em `TESTES.md`.

## Privacidade e LGPD

- Nenhum dado pessoal é coletado, enviado ou armazenado. Não há backend, banco de dados ou cookies.
- Os valores digitados ficam só no navegador; o "copiar link" coloca os valores na URL, por escolha explícita do usuário.
- Aviso de "estimativa, não aconselhamento jurídico/contábil" em todas as páginas.

## O que ficou fora (de propósito)

- Login, cenários guardados, histórico e laudo em PDF — são o Pro (R$ 19–29/mês), só se houver uso repetido comprovado.
- Horas extras, adicionais e pensão alimentícia — fora do escopo atual; avisos nas páginas explicam.
- Domínio próprio — pendente de decisão/validação.
