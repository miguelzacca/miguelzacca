# Portfólio de Miguel Zacca

A identidade e os componentes estão em [DESIGN.md](../DESIGN.md). A página principal apresenta Miguel como empresário de 20 anos. O contato direto fica disponível desde a abertura. A seção de empresas começa pela Conectei, com telas de demonstração e link para a documentação pública. A Volts Lab aparece pela marca. O guia público de acesso via Tor encerra a leitura.

## Movimento

- A introdução do nome e da escultura acontece sobre o HTML legível. A rolagem é nativa.
- A escultura usa um único canvas WebGL2 e 116 lâminas de geometria instanciada. A abertura aceita arraste horizontal, teclado pelo controle de rotação e retorno à posição inicial. O gesto vertical permanece com o navegador.
- Em Sobre, as mesmas lâminas formam o Z. As posições do modelo acompanham o avanço ou o retorno da rolagem. As telas da Conectei e a tipografia usam timelines de CSS com alternativa estática.
- Os arquivos WebP são renderizações da geometria de `scene.js`. Mantêm a composição quando WebGL ou JavaScript estão indisponíveis, e quando o usuário pede movimento reduzido ou economia de dados.
- A página de links prioriza mensagens e e-mail, depois empresas, canais e leitura. Toda a navegação funciona sem JavaScript.
