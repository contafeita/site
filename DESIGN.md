# ContaFeita — DESIGN.md (fase 1: decisões travadas)

Criado em 07/12/2026, a partir da pesquisa em `hidden_files/pesquisa-design-ux.md`.
Fase 1 = só decisões e guia. **Nenhum arquivo visual foi alterado** (`assets/css/style.css`
continua igual) e nada foi publicado. A fase 2 é que aplica estas decisões ao site.

## Decisão central

Um sinal de IA é uma decisão que ninguém tomou. Aqui cada escolha tem motivo e regra.
Nada de gradiente, emoji como ícone, selo, número inventado ou animação decorativa.

## Paleta (mantida — já estava certa)

- Papel `#faf8f2`, tinta `#1b2a21`, tinta suave `#43524a`, mudo `#6b7a70`
- Verde `#0b6b45` (escuro `#085438`, suave `#e7f2ec`) — único acento
- Âmbar suave `#fdf3e3` / tinta âmbar `#7a4d0b` só para avisos; vermelho `#9c2f22` só para erro/negativo
- Linha `#e2ddd0`, linha suave `#efece3`, superfície `#ffffff`
- Regra: base neutra chapada + 1 acento. Zero gradiente em texto ou fundo.

## Tipografia (escolha da fase 1)

- **Títulos e marca: Sora** (geométrica, confiante, boa para fintech e números).
  Alternativas já avaliadas, só trocar se Gregório preferir: Bricolage Grotesque
  (mais caráter) ou Fraunces (serif quente, combina com o papel creme).
- **Corpo: Manrope** (amigável em tamanho grande, arrumada em parágrafo).
- **Valores em dinheiro: figuras tabulares** (`font-variant-numeric: tabular-nums`,
  classe `.num` já existe) — os dígitos não dançam ao calcular.
- Regra: **no máximo 2 famílias** no site inteiro. Sem Inter como fonte única,
  sem pilha de fontes do sistema como decisão final.
- Escala com razão 1,333 a partir de 17px: 17 → 23 → 30 → 40 → 54.
  (Os tamanhos atuais — h1 1.9rem, h2 1.3rem — serão remapeados na fase 2.)

## Espaçamento e forma

- Unidade de 8px. Seções só com 32 / 48 / 64 / 96 / 128px — nada de padding por seção.
- Raios com regra, não o mesmo em tudo: cartão de ferramenta 16px, cartão de
  formulário 12px, resultado em destaque 16px, botões 10px, campos 10px.
- Sombra com regra: só cartões clicáveis (`.tool-card`) têm sombra; cartões de
  formulário e resultado são planos, com borda. Hoje tudo usa o mesmo raio 14px
  e a mesma sombra — é um dos sinais a corrigir na fase 2.

## Ícones

- **Um conjunto só: Lucide** (traço 2px, grade 24px, licença ISC).
- Um peso, uma cor (`--green-dark`) em todo o site. Nada de emoji.
- Só 4–6 ícones com significado real: calculadora, carteira, calendário,
  documento, férias/relógio, rescisão/saída. Baixar os SVGs e embutir
  (site sem dependências externas — não usar CDN de ícone).

## Conteúdo e UX das calculadoras

- Copy específico, com número real e fonte oficial — nada que serviria para
  qualquer produto ("transforme", "supercharge").
- Resultado sempre com nome e unidade (ex.: "Salário líquido: R$ 4.498,49/mês").
- Memória de cálculo ao lado da resposta; nada de cadastro para ver resultado.
- Estados vazios e de erro desenhados (hoje as UIs geradas pulam isso).
- Animação só quando explica algo (ex.: o número contando ao calcular).

## Checklist anti-slop (rodar antes de dizer "pronto")

1. Sem gradiente roxo→azul, sem emoji, sem selo torto.
2. Sem 3 cartões de features idênticos — o conteúdo decide a forma.
3. Sem número inventado (usuários, % de satisfação) — só real e verificável.
4. Sem robô/orbe como ilustração — mostrar o produto real funcionando.
5. Tipografia escolhida, escala respeitada, tabular-nums nos valores.
6. Um conjunto de ícones, um peso, uma cor.

## O que a fase 2 faz (ainda não feito — precisa de decisão)

1. ~~Instalar as fontes (auto-hospedadas, SIL OFL, uso comercial liberado) e
   remapear títulos/corpo/escala no `style.css`.~~ **FEITO em 08/12/2026:**
   Sora + Manrope auto-hospedadas como fontes variáveis
   (`assets/fonts/sora.woff2` 400–800, `manrope.woff2` 200–800, baixadas
   do Google Fonts, licença OFL, R$ 0), `@font-face` com `font-display:
   swap`, títulos/marca/resultados em Sora, corpo em Manrope, escala
   remapeada (h1 2,35rem, número do resultado 3,18rem com fallback
   2,2rem no mobile). Testes do motor 27/27; deploy de produção
   `362ec682` em 08/12, conferido no ar (home, CSS e as duas fontes
   retornam 200). Aplicado a partir da skill `Leonxlnx/taste-skill`
   (anti-slop, MIT) avaliada no estudo do GitHub de 08/12.
2. Hero com mini-calculadora viva (o produto visível acima da dobra) e
   resultado em destaque, em vez de grade de 4 cartões iguais.
3. Um elemento memorável: logo desenhada / marca própria (hoje a marca é só texto).
4. Primeira imagem real do produto em uso (hoje `assets/` só tem CSS e JS).
5. Rodar o detector gratuito (Impeccable `detect` ou Unslop `lint`) no site ao
   vivo e corrigir o que ele apontar. Atenção: a tentativa de rodar o
   Impeccable neste ambiente falhou em 07/12/2026 por não haver Chrome/Chromium
   instalado — não registrar como executado.

## Fontes da pesquisa

- `hidden_files/pesquisa-design-ux.md` (07/12/2026)
- Paleta e valores atuais lidos de `assets/css/style.css`
