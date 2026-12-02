# JJ ♠

App offline (PWA) para fechar as contas das noites de poker em casa: buy-ins, rebuys, showdowns, conferência de fichas e acerto com o mínimo de transferências. Tudo fica no aparelho; não há servidor, login nem sincronização.

App: https://theoamorim.github.io/jj-poker/

## Instalar

**iPhone:** abra o link no Safari → Compartilhar → Adicionar à Tela de Início.

**Android:** abra o link no Chrome → menu (⋮) → Instalar app.

Depois de aberto uma vez, funciona sem internet.

## Backup

Os dados ficam só neste aparelho (armazenamento do navegador). Limpar dados do site ou trocar de celular apaga tudo.

- Ajustes → **Exportar backup** gera `jj-backup-AAAA-MM-DD.json`. Guarde o arquivo fora do celular (e-mail, Drive, WhatsApp).
- Ajustes → **Importar backup** restaura um arquivo e **substitui todos os dados atuais**.
- A tela inicial avisa quando o último backup tem mais de 14 dias.

## Desenvolvimento

```sh
npm install
npm run dev      # servidor local
npm test         # testes (Vitest)
npm run build    # tsc + build de produção em dist/
npm run e2e      # teste ponta a ponta (Playwright; faz build e sobe o preview)
```

Publicação: push em `main` roda `.github/workflows/deploy.yml` (testes, build e GitHub Pages). Ative em Settings → Pages → Source: GitHub Actions.

Os ícones em `public/` são gerados por `node scripts/gen-icons.mjs`.
