# Verificação da Surface Web

Use Node.js 24, conforme o CI.

```sh
npm ci
npx playwright install chromium
npm run seo:check
npm run check
```

O Playwright inicia o servidor local na porta 4173. Para revisão manual, use `npm run dev` na árvore de trabalho ou `npm run preview` após o build para servir apenas `dist/`. Reinicie o servidor se editar as rotas.

## Conteúdo

- [PRODUCT.md](../PRODUCT.md) registra o escopo editorial. Confira idade, data de revisão, links e informações de cobertura da Conectei ao revisar o perfil.
- [SEO.md](SEO.md) descreve a geração dos metadados, Markdown e respostas HTTP. Após a edição, rode `npm run seo:generate`.
- As URLs antigas em `/projetos/` retornam 308 para `/#empresas`. O build público não copia o serviço Tor, seus arquivos de implantação ou o antigo catálogo.

## Revisão visual

Com `npm run dev` ativo em outro terminal, use os scripts abaixo. Os artefatos de teste ficam em `.tmp-redesign/`.

- `node tools/visual-review.mjs` captura as duas páginas em cinco tamanhos, com movimento reduzido.
- `node tools/record-tour.mjs` registra o controle de rotação e a rolagem.
- `node tools/record-opening.mjs` atrasa o módulo da cena para testar a abertura em rede lenta.
- `node tools/measure-performance.mjs` mede três execuções locais por perfil em Chromium, incluindo um cenário móvel com CPU e rede limitadas. São medições de laboratório.

Se mudar a geometria ou a identidade, rode `npm run build:scene`, depois `node tools/build-social.mjs` com o servidor de desenvolvimento ativo para atualizar os pôsteres e a imagem de compartilhamento. Revise as imagens antes de incluí-las no commit.
