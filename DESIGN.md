---
name: Miguel Zacca
description: Perfil de Miguel Zacca e diretório de links com tipografia ampla e escultura cinética laranja.
colors:
  paper: "#f8f8f5"
  ink: "#191916"
  accent: "#ff471c"
  gray: "#525250"
  line: "#cfceca"
  white: "#ffffff"
  ink-hover: "#393932"
  focus: "#b43512"
  about: "#ecece7"
  archive: "#eeeee9"
typography:
  display:
    fontFamily: "Inter Tight, sans-serif"
    fontSize: "clamp(6rem, min(12.1vw, 20svh), 14rem)"
    fontWeight: 560
    lineHeight: 0.88
    letterSpacing: "-0.04em"
  headline:
    fontFamily: "Inter Tight, sans-serif"
    fontSize: "clamp(3.4rem, 8.4vw, 10.2rem)"
    fontWeight: 550
    lineHeight: 0.98
    letterSpacing: "-0.04em"
  title:
    fontFamily: "Inter Tight, sans-serif"
    fontSize: "clamp(1.65rem, 3.1vw, 3.8rem)"
    fontWeight: 550
    lineHeight: 1
    letterSpacing: "-0.04em"
  body:
    fontFamily: "Inter Tight, sans-serif"
    fontSize: "clamp(1.125rem, 1.45vw, 1.45rem)"
    fontWeight: 400
    lineHeight: 1.48
  label:
    fontFamily: "Inter Tight, sans-serif"
    fontSize: "1rem"
    fontWeight: 520
rounded:
  pill: "5rem"
  circle: "50%"
  screens: "1rem"
  featured: "12px"
  dialog: "1.35rem"
spacing:
  gutter: "clamp(1.35rem, 5.5vw, 7.5rem)"
  padding: "clamp(4.5rem, 9vw, 11rem)"
  nav: "clamp(5rem, 7vw, 7rem)"
components:
  main-nav:
    textColor: "{colors.ink}"
    typography: "{typography.label}"
  pill:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.white}"
    typography: "{typography.label}"
    rounded: "{rounded.pill}"
    padding: "0.8em 1.42em"
  pill-hover:
    backgroundColor: "{colors.ink-hover}"
  line-link:
    textColor: "{colors.ink}"
    typography: "{typography.label}"
  explore-icon:
    backgroundColor: "{colors.accent}"
    textColor: "{colors.ink}"
    rounded: "{rounded.circle}"
    size: "3.15rem"
  spin:
    width: "10.6rem"
    height: "44px"
  reset:
    rounded: "{rounded.circle}"
    textColor: "{colors.ink}"
  link-item:
    textColor: "{colors.ink}"
    padding: "1rem 0"
  featured:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.paper}"
    rounded: "{rounded.featured}"
    padding: "1rem 1.4rem"
---

# Design System: Miguel Zacca

## Overview

**Creative North Star: "Capa em movimento"**

O nome de Miguel ocupa duas linhas, com um ponto laranja junto ao sobrenome. Na página inicial, um anel de 116 lâminas acompanha a apresentação do empresário. As mesmas lâminas formam um Z na biografia.

Em `/links/`, o nome e uma imagem do anel identificam o perfil. Os contatos aparecem primeiro, seguidos pelas empresas, pelos canais e pelas leituras.

**Key Characteristics**

- Monograma MZ no topo e pontuação laranja nos títulos principais.
- Tipografia compacta nos títulos e entrelinhas abertas nos parágrafos.
- Empresas e contatos em linhas separadas por filetes.

## Colors

### Primary

O laranja marca a pontuação, a seção atual, a seta de exploração e o controle de rotação. O contorno de foco usa um tom mais escuro.

### Neutral

O fundo lembra papel claro. Títulos e ações usam tinta quase preta, com cinza nos parágrafos. Faixas ligeiramente mais escuras distinguem a biografia e o guia do arquivo. Com contraste aumentado, o texto cinza e os filetes assumem a cor da tinta.

## Typography

A Inter Tight variável é local. Na página inicial, o nome, os títulos de seção e os nomes de empresas compartilham o mesmo espaçamento entre letras. Até 50rem, o nome usa `clamp(5.6rem, 25.3vw, 9rem)` na capa e `clamp(3rem, 12.3vw, 4.65rem)` em `/links/`. O endereço do arquivo usa fonte monoespaçada e pode quebrar em qualquer posição.

## Layout

Até 50rem, a apresentação precede o anel e a biografia precede o Z. O diretório ocupa uma coluna de até 36rem. Em telas maiores, a capa divide o espaço entre texto e escultura (46% e 54%). A largura máxima é de 100rem na página inicial e 78rem no diretório. Até 65rem, a descrição de cada link passa para baixo do nome.

## Elevation & Depth

As listas são planas. A escultura projeta uma sombra elíptica difusa. As telas da Conectei se sobrepõem em perspectiva. O menu móvel e o guia em diálogo usam sombra e escurecem o fundo.

## Shapes

Setas de traço fino acompanham as ações. O botão principal tem extremidades arredondadas. Os controles de exploração e reinício são circulares. No diretório, o destaque do WhatsApp é um retângulo de cantos suaves.

## Components

- **Navegação.** O cabeçalho da página inicial acompanha a rolagem. Um ponto indica a seção atual. No celular, o menu abre em diálogo quando disponível.
- **Ações.** A ação principal recebe fundo escuro e a secundária leva sublinhado. Ao passar o ponteiro, as setas diagonais avançam e a seta da capa desce.
- **Escultura.** Arrastar ou mover o controle gira o anel entre −180° e 180°. O botão circular volta a zero. Sem JavaScript, sem WebGL ou com movimento reduzido, as duas formas permanecem visíveis como imagens.
- **Diretório.** Cada linha é um link com nome, descrição e seta. O WhatsApp usa apenas o nome e a seta laranja.

## Do's and Don'ts

### Do:

- **Do** manter o contorno de foco de 3px com afastamento de 4px.
- **Do** preservar a navegação em linha quando o menu móvel estiver indisponível.

### Don't:

- **Don't** aplicar sombras às linhas de empresas e contatos.
- **Don't** exibir controles de giro quando a escultura estiver estática.
