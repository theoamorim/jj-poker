# JJ — App de acerto de poker da rapaziada (Design)

Data: 2026-12-02
Status: aprovado

## 1. Intenção e porquê

O grupo joga poker toda semana e sempre tem problema com os pagamentos depois. O JJ (nome em referência ao Valete) anota tudo durante a noite — buy-ins, rebuys, fichas finais, dealer e as mãos de showdown — e, no fim, mostra o saldo de cada um e **quem paga quem**, com o menor número de transferências. Guarda o histórico de todas as noites e mostra estatísticas por jogador.

Sucesso = no fim da noite ninguém precisa fazer conta: o acerto sai pronto, é mandado no grupo do WhatsApp e cada pagamento é marcado como feito.

## 2. Objetivos

- Lançar buy-in e rebuy por jogador durante a mesa.
- Registrar as fichas finais (em R$) de cada jogador e do dealer, com conferência do total.
- Sessão separada de showdown, com várias mãos por noite.
- Calcular saldo líquido (poker + showdown) e gerar a lista "quem paga quem" minimizada.
- Compartilhar o acerto como texto (WhatsApp) com as chaves Pix.
- Marcar transferências como pagas; ver pendências de noites anteriores.
- Histórico de noites e estatísticas por jogador.
- Funcionar offline, instalável na tela inicial (iPhone e Android).

## 3. Não-objetivos

- Multiusuário, login, servidor ou sincronização em tempo real. **Uma pessoa só (o lançador) opera o app**, num único celular.
- Processar pagamento (não integra com banco/Pix; só exibe a chave e o texto).
- Controlar mãos de poker, blinds, timer de torneio.
- Rake, taxa da casa ou qualquer cobrança além das gorjetas do dealer.

## 4. Anti-objetivos (seria fracasso mesmo funcionando)

- Conta errada ou que não fecha em zero.
- Perder o histórico (por isso backup é obrigatório).
- Ser lento ou trabalhoso de usar com a mesa rolando (muitos toques para lançar um rebuy).

## 5. Restrições

- Um aparelho só; dados locais no navegador (IndexedDB).
- Sem custo: hospedagem estática gratuita.
- Valores em reais, com centavos. Fichas são sempre digitadas já convertidas em R$.
- Idioma: português (Brasil).

## 6. Abordagens consideradas

| Abordagem | Prós | Contras |
|---|---|---|
| **PWA (app web instalável)** — escolhida | Grátis, sem loja, iPhone e Android, offline, instalação na tela inicial | Dados presos ao navegador do aparelho (mitigado com backup) |
| App nativo (React Native) | Cara de app de loja | Publicação em loja / US$ 99/ano Apple; exagero para um aparelho |
| Planilha (Google Sheets) | Mais rápido de montar | Ruim de usar na mesa; showdown desajeitado |

Escolha do usuário: **PWA**.

## 7. Modelo de domínio

### Jogador (cadastro fixo)
- nome (único), chave Pix (opcional), ativo/arquivado.
- Jogador arquivado some das listas de seleção mas permanece no histórico e nas estatísticas.

### Noite
- data, status: `em andamento` → `encerrada`.
- participantes da mesa de poker (subconjunto dos jogadores).
- dealer (opcional; um jogador do cadastro; **não** faz buy-in; não pode estar na mesa de poker como jogador na mesma noite).
- entradas: lista de lançamentos `{jogador, tipo: buy-in | rebuy, valor, hora}`. Valor padrão do buy-in e do rebuy configurável por noite (pré-preenchido com o da noite anterior), editável por lançamento.
- fichas finais: valor em R$ para cada jogador da mesa e para o dealer.
- mãos de showdown (ver abaixo).
- transferências geradas no encerramento, cada uma com flag `pago`.

### Mão de showdown
- vencedor (um jogador), perdedores com o valor que cada um perdeu.
- Vencedor recebe a soma das perdas.
- Participantes do showdown podem ser qualquer jogador do cadastro, inclusive o dealer e quem não jogou o poker naquela noite.

## 8. Regras de cálculo

Por pessoa na noite:

- **Investido no poker** = soma de buy-ins + rebuys.
- **Resultado poker** = fichas finais − investido. (Dealer: investido = 0, resultado = fichas finais = gorjetas.)
- **Resultado showdown** = soma ganha como vencedor − soma perdida como perdedor.
- **Saldo da noite** = resultado poker + resultado showdown. Positivo = recebe; negativo = paga.

**Ninguém paga nada durante a noite** (decidido pelo usuário): todo buy-in e rebuy vira dívida acertada só no fim. Não há banca nem flag de "pago na mesa".

**Cada noite fecha sozinha** (chamada do Claude): as transferências são calculadas só com os saldos daquela noite. Dívidas antigas não pagas aparecem nas pendências, mas não entram no cálculo da noite seguinte.

**Conferência de fichas:** soma das fichas finais (jogadores + dealer) deve ser igual à soma de todos os buy-ins + rebuys. Se não bater, o app mostra a diferença e **não deixa encerrar** até corrigir. Por construção, o showdown sempre fecha em zero, então a soma dos saldos é zero.

**Quem paga quem:** algoritmo guloso — ordenar devedores e credores por valor; o maior devedor paga ao maior credor o mínimo entre os dois; repetir. Gera no máximo (n − 1) transferências. Trabalha em centavos (inteiros) para evitar erro de arredondamento.

## 9. Telas e fluxo

1. **Início** — botão "Nova noite"; noite em andamento (se houver); pendências de pagamento de noites anteriores; atalhos para Histórico, Estatísticas, Jogadores.
2. **Nova noite** — escolher participantes (checklist dos jogadores ativos, com "+ novo jogador" inline), dealer (opcional), valores padrão de buy-in/rebuy. Buy-in inicial de cada participante já é lançado ao criar.
3. **Mesa (noite em andamento)** — lista de jogadores com total investido; botão grande de **+ Rebuy** por jogador (1 toque, valor padrão; toque longo ou ícone para valor diferente); adicionar jogador atrasado; desfazer último lançamento; editar/excluir lançamentos.
4. **Fichas finais** — campo de valor por jogador e para o dealer; barra de conferência mostrando total esperado × total lançado × diferença.
5. **Showdown** (aba da noite, acessível a qualquer momento antes de encerrar) — lista das mãos; "Nova mão": escolher vencedor, escolher perdedores e valor de cada um (atalho "mesmo valor para todos"); editar/excluir mão.
6. **Acerto** — saldo por pessoa (poker, showdown, total) e lista de transferências "Fulano → Ciclano R$ X" com a chave Pix do recebedor e botão copiar chave. Botão **Compartilhar** (Web Share API; fallback copiar texto) gera texto pronto para WhatsApp. Botão **Encerrar noite**.
7. **Pagamentos** — marcar cada transferência como paga (também acessível pelo histórico e pelas pendências no início).
8. **Histórico** — lista de noites (data, nº jogadores, total na mesa, pendências); abrir mostra o acerto completo. Noite encerrada pode ser reaberta para correção (recalcula as transferências; flags de pago são zeradas com aviso).
9. **Estatísticas** — ranking sobre todo o histórico (noites encerradas):
   - Quem mais colocou dinheiro na mesa (soma de buy-ins + rebuys)
   - Quem mais tirou da mesa (maior resultado acumulado no poker; mostrar também o pior)
   - Quem mais ganhou no showdown / quem mais perdeu no showdown (resultado líquido acumulado)
   - Mais presenças no poker (noites como jogador da mesa)
   - Quem mais faturou como dealer
   - Tela por jogador: todos esses números + saldo geral acumulado + nº de noites como dealer.
10. **Jogadores** — cadastrar, editar nome/Pix, arquivar.
11. **Ajustes** — exportar backup (arquivo JSON), importar backup (substitui tudo, com confirmação), lembrete de backup se o último tiver mais de 14 dias.

## 10. Exemplo de texto compartilhado

```
JJ ♠ Poker 02/12
Saldo:
+R$ 180,00 Pedro
+R$ 40,00 João (dealer)
-R$ 70,00 Lucas
-R$ 150,00 Rafa

Acerto:
Rafa → Pedro R$ 150,00 (Pix: pedro@email)
Lucas → Pedro R$ 30,00 (Pix: pedro@email)
Lucas → João R$ 40,00 (Pix: 21999990000)
```

## 11. Decisões técnicas (chamadas do Claude)

- PWA estática: HTML + CSS + JavaScript, com manifest e service worker para offline e instalação. Stack sugerida: Vite + TypeScript, sem framework pesado (ou Preact, a critério do builder).
- Persistência: IndexedDB (via wrapper simples). Backup em JSON versionado (`schemaVersion`).
- Lógica de cálculo isolada em módulo puro com testes unitários (saldo, conferência, algoritmo de transferências, estatísticas).
- Visual: tema escuro "mesa de poker", botões grandes, uso com uma mão.
- Hospedagem: GitHub Pages ou similar gratuito. **Código no repositório público `theoamorim/jj-poker`**, publicado no GitHub Pages (decidido pelo usuário).

## 12. Deixado para o builder

- Estrutura de pastas, bibliotecas exatas, design visual detalhado e ícone.
- Formato de datas/moeda (pt-BR, `Intl.NumberFormat`).
- Detalhes de UX como confirmações e animações.
