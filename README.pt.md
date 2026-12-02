[English](README.md) · [Español](README.es.md) · **Português**

# Meu Portfólio: dashboard local para a Bitget

[![Me pague um café no cafecito.app](https://cdn.cafecito.app/imgs/buttons/button_5.svg)](https://cafecito.app/juanig88)

Se este repositório te ajudou, você pode me pagar um café em [cafecito.app/juanig88](https://cafecito.app/juanig88). Isso me ajuda muito a continuar pesquisando e compartilhando o que aprendo.

App web que roda **só no seu computador** e mostra seus investimentos na Bitget (**Conta Unificada / UTA**) usando a **API oficial somente leitura**. Ele não opera, não movimenta fundos e não envia seus dados para nenhum servidor além da Bitget.

## O que faz

- **Dashboard spot:** uma linha por ativo com data da 1ª e da última compra, quantidade, preço atual, valor e lucro em % e em USD. O custo é calculado por **média ponderada** e por **FIFO** (você pode ver um, o outro ou os dois). A seta ▸ abre cada compra e venda.
- **Acompanhamento de compra / venda:** quanto o preço se moveu desde sua última compra e sua última venda. Serve para operar ativos voláteis: vender quando sobe, recomprar quando cai e ver se cada operação valeu a pena.
- **Ordens abertas:** suas compras e vendas pendentes (limite, TP/SL, trigger) com o preço-alvo, quanto falta para o preço atual chegar lá e quanto você ganharia se ela for executada. Inclui também um **histórico** de ordens executadas e canceladas.
- **Futuros** (USDT-M, USDC-M, Coin-M) e **Earn** (flexível e prazo fixo).
- **Recuperação:** se você perdeu dinheiro em outro lugar (outra corretora, uma operação ruim), acompanhe quanto já recuperou com lucros realizados e juros, quanto dinheiro novo aporta por mês e uma projeção.
- **Workspace:** janelas arrastáveis e redimensionáveis com gráficos do TradingView e um link para abrir cada par na Bitget.
- **Ações tokenizadas Reality** (rIONQ, rNVDA…), **compra rápida** e **IPO Prime**.
- **Histórico local** em SQLite: a API da Bitget só retorna 90 dias, então o app guarda suas operações para você não perdê-las.
- **Idiomas:** espanhol, inglês e português, no menu 🌐 no canto superior direito.

---

## Guia de instalação

### 1. Instalar o Node.js

Você precisa do **Node.js 22.13 ou superior**. Baixe a versão LTS em <https://nodejs.org> e instale com as opções padrão.

Para conferir, abra um terminal (PowerShell no Windows) e execute:

```powershell
node -v
```

Deve aparecer `v22.13.0` ou uma versão maior.

### 2. Obter o projeto

Copie a pasta do projeto para o seu computador (ou clone o repositório com git) e abra um terminal dentro dela.

### 3. Criar uma API key somente leitura na Bitget

1. Entre na Bitget e vá em **Perfil → Gerenciamento de API** (API Management).
2. Crie uma nova API key do tipo **chave gerada pelo sistema** (HMAC).
3. **Passphrase:** escolha uma senha para a key e **anote-a**. A Bitget não a mostra de novo, e se você perdê-la terá que criar outra key.
4. **Permissões:** marque **somente leitura**. O app precisa ler:
   - Conta unificada (*UTA mgt. – read*): saldos e movimentações.
   - Trading unificado (*UTA trade – read*): histórico de ordens e posições.
   - Earn (leitura): produtos de poupança.
   **Não** ative as permissões de Trade (operar) nem Withdraw (sacar).
5. **IP (opcional, recomendado):** restrinja a key ao IP público da sua casa.
6. Ao confirmar, a Bitget mostra a **API Key** e a **Secret Key**. A Secret aparece **uma única vez**: copie-a nesse momento.

> Nunca compartilhe essas chaves nem as cole em chats, e-mails ou capturas de tela.

### 4. Configurar o arquivo `.env`

Na pasta do projeto, copie `.env.example` para um arquivo chamado `.env`:

```powershell
Copy-Item .env.example .env
```

Abra o `.env` em um editor de texto e preencha:

| Variável | Obrigatória | Descrição |
|---|---|---|
| `BITGET_API_KEY` | Sim | Sua API Key da Bitget |
| `BITGET_API_SECRET` | Sim | Sua Secret Key da Bitget |
| `BITGET_API_PASSPHRASE` | Sim | A passphrase que você escolheu ao criar a key |
| `PORT` | Não (3001) | Porta local do backend |
| `SYNC_INTERVAL_MINUTES` | Não (10) | De quantos em quantos minutos sincronizar mesmo sem o app aberto no navegador |
| `DUST_USD` | Não (1) | Se o que sobrou de um ativo vale menos que isso em USD, a posição conta como encerrada (restos que a Bitget não deixa vender) |

O `.env` está no `.gitignore`, então o git nunca o envia.

### 5. Instalar as dependências

```powershell
npm install
```

### 6. Verificar a conexão

```powershell
node --import tsx server/src/check.ts
```

Deve aparecer uma lista de ✓. Se aparecer um ✗, a mensagem diz o que falta: credenciais, permissões ou IP não autorizado.

### 7. Iniciar o app

```powershell
node scripts/dev.mjs
```

Abra **<http://127.0.0.1:5173>** no navegador. Para parar o app, pressione `Ctrl + C` no terminal.

> `npm run dev` e `npm run check` fazem o mesmo. Se ao executá-los nada aparecer, use os comandos com `node` acima (veja *Solução de problemas*).

---

## Uso

### Dashboard

- **Cartões de resumo:** patrimônio total, valor no spot e lucros realizados e não realizados.
- **Tabela Spot:**
  - O seletor **Média ponderada / FIFO / Ambos** muda o método de custo.
  - **Mostrar encerradas** inclui os ativos que você já vendeu.
  - A seta ▸ abre o detalhe de cada operação: preço, custo com taxa, quanto resta dessa compra (FIFO) e o lucro.
  - As colunas **Vs. op. anterior** e **Preço desde então** mostram quanto cada venda rendeu em relação à compra anterior, quanto mais barato você recomprou e como o preço se moveu depois.
- **Ordens abertas:** ordenadas da mais próxima de ser executada à mais distante. **Todas / Compras / Vendas** filtra a lista. **Abertas / Histórico** alterna para suas ordens executadas e canceladas.
- **Acompanhamento de compra / venda:** depois de uma venda, se o preço **cai** aparece em verde (você vendeu caro); se **sobe**, em vermelho.
- Os ícones de cada linha abrem o gráfico no workspace, o adicionam sem trocar de aba ou abrem o par na Bitget.

### Workspace

- Adicione gráficos digitando um par (por exemplo `ETHUSDT`) e escolhendo Spot ou Perpétuo, ou com os botões de **Meus ativos**.
- Arraste cada janela pela barra superior e redimensione pelo canto. O layout fica salvo no navegador.
- **Organizar** coloca tudo em grade.
- As ações Reality são exibidas com a ação subjacente (por exemplo `IONQ`), porque o TradingView não lista os pares Reality da Bitget.

### Recuperação

- Na primeira vez, informe os dados da conta onde você perdeu: total depositado, total sacado e o saldo restante. Perda = depositado − sacado − saldo restante. Também sua meta de aporte mensal.
- Esses dados ficam só no banco local (`data/`, fora do git). **Editar** os altera.

### Sincronização

- Ao iniciar, e sempre que o dashboard atualiza (se passou mais de 1 minuto), o backend baixa as operações novas.
- O botão **Sincronizar** força o download na hora.
- Tudo fica salvo em `data/portfolio.db`. **Não apague esse arquivo**: ele guarda o histórico que a Bitget deixa de retornar depois de 90 dias. Para fazer backup, copie-o.
- **Abra o app pelo menos uma vez a cada ~89 dias.** Cada sincronização continua de onde a anterior parou, então o histórico se acumula sem lacunas. Se passar mais tempo, as operações que já saíram da janela de 90 dias da Bitget não podem mais ser baixadas pela API (ainda dá para exportá-las em CSV pelo site da Bitget).

### Idioma

Use o menu 🌐 no canto superior direito: **ES / EN / PT**. A escolha fica salva no navegador.

---

## Guia de indicadores: como ler cada dado

### Cores

| Cor | Em geral | Exceção |
|---|---|---|
| 🟢 Verde | Lucro ou movimento a favor | Em "Desde a venda", verde significa que o preço **caiu** depois que você vendeu: você vendeu caro |
| 🔴 Vermelho | Prejuízo ou movimento contra | Em "Desde a venda", vermelho significa que o preço **subiu** depois que você vendeu: você vendeu cedo demais |
| 🟡 Âmbar | Aviso: algo não fecha totalmente (saldo sem histórico, conversão aproximada, erro de sincronização) | — |
| Cinza | Sem dados ou valor zero | — |

### Cartões de resumo

| Cartão | O que significa |
|---|---|
| **Patrimônio total** | Tudo o que você tem na Bitget, em USD: conta de trading (UTA) + conta Funding + Earn |
| **Ativos no spot** | Valor atual dos seus ativos que não são stablecoins. Embaixo, quanto você tem em stablecoins (USDT, USDC…) |
| **P&L não realizado spot** | Quanto você ganharia ou perderia se vendesse **agora** tudo o que tem. Muda com o preço |
| **P&L realizado spot** | O que você já ganhou ou perdeu com vendas feitas. Fica fixo |
| **Futuros / Earn** | Em cima, o lucro não realizado das suas posições de futuros abertas. Embaixo, o valor no Earn e os juros recebidos |

Os cartões de P&L usam o método escolhido (média ponderada ou FIFO). Com **Ambos**, o valor FIFO aparece embaixo.

Ao lado de cada valor você vê o **%**, e embaixo a **base** sobre a qual é calculado (ex.: "% sobre US$ 1.000,00: o que você pagou pelo que tem hoje"). Não realizado = lucro ÷ custo do que você ainda tem; realizado = lucro ÷ custo do que você vendeu; futuros = lucro ÷ margem da posição. O mesmo % realizado aparece por ativo no detalhe spot e no acompanhamento de compra / venda.

### Tabela Spot (uma linha por ativo)

| Coluna | O que significa |
|---|---|
| **Ativo** | A moeda ou ação. A etiqueta **Ação** marca as ações tokenizadas Reality. Embaixo, a variação do preço nas últimas 24 h |
| **1ª compra / Últ. compra** | Data e hora da sua primeira e da sua última compra desse ativo |
| **Quantidade** | O que você tem hoje em todas as suas contas. Se aparecer um aviso âmbar, passe o mouse para ver o detalhe |
| **Preço atual** | Último preço de mercado em USD |
| **Valor** | Quantidade × preço atual |
| **Preço médio** | Seu custo por unidade pelo método de média ponderada, com taxas |
| **P&L (média)** | Lucro não realizado em USD e em % com esse custo |
| **Preço FIFO / P&L (FIFO)** | O mesmo, mas com o custo das compras que você ainda não vendeu segundo o FIFO |
| **Ações** | Abrir o gráfico no workspace, adicioná-lo sem trocar de aba ou abrir o par na Bitget |

**Avisos âmbar em "Quantidade":**
- **"X sem custo":** você tem mais do que o seu histórico de compras explica (depósitos, compras anteriores ao app etc.). O lucro é calculado só sobre a parte com custo conhecido.
- **"hist: X":** segundo o seu histórico, você deveria ter mais do que tem (por um saque, uma transferência ou uma taxa cobrada à parte).
- **"Funding / Earn / Trading":** o saldo está dividido entre várias contas.

**Média ponderada e FIFO:** só dão resultados diferentes quando você comprou o mesmo ativo várias vezes a preços diferentes e vendeu uma parte. A média ponderada usa o custo médio de todas as suas compras. O FIFO considera que você vende primeiro o que comprou primeiro.

### Detalhe das operações (seta ▸)

No topo aparecem o **Realizado** (pelos dois métodos) e o **Custo em aberto**, que é quanto você pagou pelo que ainda tem.

| Coluna | O que significa |
|---|---|
| **Data / Tipo** | Quando foi e se foi compra ou venda |
| **Par / origem** | O par operado e de onde veio: **Spot** (livro de ordens), **Compra rápida** (pelo Funding) ou **IPO Prime** |
| **Quantidade** | Unidades compradas (líquidas de taxa) ou vendidas |
| **Preço exec.** | Preço de execução na moeda de cotação |
| **Custo/unid. USD** | Quanto custou (ou quanto você recebeu por) cada unidade, com taxa. ≈ indica conversão aproximada para USD |
| **Total USD / Taxa** | Valor total da operação e a taxa paga |
| **Vs. op. anterior** | Numa **venda**, quanto mais caro você vendeu em relação à sua compra anterior: positivo é bom. Numa **compra**, quanto mais barato você recomprou em relação à sua venda anterior: negativo é bom |
| **Preço desde então** | Quanto o preço se moveu desde essa operação até agora |
| **Restante (FIFO)** | Quanto dessa compra ainda está com você (0 se já vendeu) |
| **Lucro** | Numa compra com saldo restante, o lucro não realizado. Numa venda, o lucro realizado (FIFO; passe o mouse para ver a média ponderada) |

### Acompanhamento de compra / venda

Pensado para operar em ciclos: comprar, vender numa alta, recomprar numa queda.

| Coluna | O que significa |
|---|---|
| **Última compra** | Preço e data da sua compra mais recente. Em negrito se foi sua última operação |
| **Desde a compra** | Quanto o preço subiu (verde) ou caiu (vermelho) desde essa compra |
| **Última venda** | Preço e data da sua venda mais recente |
| **Desde a venda** | Quanto o preço se moveu desde que você vendeu. **Verde = caiu** (boa venda, possível recompra mais barata). **Vermelho = subiu** |
| **Leitura** | Resumo conforme sua última operação: "Caiu X% desde sua venda", "Alta de X% desde sua compra" etc. |
| **Realizado** | Lucro total já realizado com esse ativo (FIFO) |

**Exemplo de leitura:** você compra A a 100 e vende a 110. A coluna "Vs. op. anterior" da venda mostra **+10%** (você ganhou 10% nesse ciclo). Se depois A cai para 90, "Desde a venda" mostra **−18,18%** em verde: está 18% mais barato do que quando você vendeu. Se você recompra a 90, essa compra mostra **−18,18%** em "Vs. op. anterior": você voltou a entrar 18% mais barato que a sua venda.

O app não faz recomendações: ele mostra os números para você decidir.

### Ordens abertas

Suas ordens pendentes, primeiro as mais próximas de serem executadas. Inclui ordens limite, take profit / stop loss e ordens trigger (spot e futuros).

| Coluna | O que significa |
|---|---|
| **Ordem** | Ativo, lado (**Compra** / **Venda**), tipo de ordem e par |
| **Preço-alvo** | Preço limite da ordem (ou preço de disparo em TP/SL/trigger) |
| **Preço atual** | Último preço negociado do par |
| **Falta** | Quanto o preço precisa se mover para chegar ao alvo: **↗ +12%** = precisa subir 12%, **↘ −5%** = precisa cair 5%. **Alcançado** = o preço já tocou o alvo |
| **Progresso** | Quanto o preço já percorreu da referência até o alvo. 0% = na referência, 100% = no alvo. Em vermelho = foi para o lado contrário |
| **Referência** | Venda: seu **custo médio**. Compra: o preço da sua **última venda** (ou o custo médio se você nunca vendeu). Futuros: preço de **entrada** da posição |
| **Alvo vs. ref.** | Venda: lucro % se for executada (verde = acima do seu custo). Compra: quanto mais barato que sua última venda (verde = mais barato) |
| **Lucro no alvo** | Só vendas spot: lucro estimado em USD vs. custo médio se for executada (sem taxas) |
| **Quantidade** | Tamanho da ordem; "Cobre X%" = que parte da sua posição a venda fecharia |
| **Valor no alvo** | Quantidade × preço-alvo |

**Exemplo:** você comprou A a 100 e colocou uma venda a 120. Com o preço em 110, "Falta" mostra **+9,09%**, "Progresso" **50%** (de 100 a 120), "Alvo vs. ref." **+20%** e "Lucro no alvo" os USD que você ganharia.

### Histórico de ordens

No painel de ordens, escolha **Histórico** para ver as ordens encerradas, a mais recente primeiro. Serve para recuperar os dados de uma ordem cancelada sem querer. Você pode filtrar por **Canceladas / Executadas** e por **Compras / Vendas**.

| Coluna | O que significa |
|---|---|
| **Status** | **Executada**, **Cancelada** (nada foi executado) ou **Parcial e cancelada**. O filtro **Canceladas** inclui as parciais |
| **Preço da ordem** | O preço que você definiu. Vazio nas ordens a mercado |
| **Preço executado** | Preço médio de execução, se algo foi executado |
| **Quantidade** | Tamanho da ordem |
| **Distância hoje** | Quanto o preço atual teria que se mover para chegar ao preço dessa ordem |
| **Criada / Encerrada** | Quando você criou a ordem e quando ela foi executada ou cancelada |

- As ordens são salvas no banco local a cada sincronização, então uma ordem recém-cancelada pode levar um ou dois minutos para aparecer (ou clique em **Sincronizar**).
- A primeira sincronização pede até 89 dias. O painel mostra as últimas 300 ordens; o banco guarda todas.
- Não inclui ordens TP/SL, trigger e outras ordens de estratégia canceladas, nem operações de compra rápida e IPO Prime, que não são ordens do livro.

### Futuros

| Coluna | O que significa |
|---|---|
| **Contrato** | Par, direção (Long = aposta na alta, Short = na queda), alavancagem e modo de margem (cruzada ou isolada) |
| **Abertura** | Quando a posição foi aberta |
| **Tamanho** | Tamanho da posição na moeda base |
| **Preço de entrada / Preço de marcação** | Seu preço médio de entrada e o preço de referência que a Bitget usa para calcular o P&L e a liquidação |
| **Liquidação** | Preço em que a Bitget fecharia a posição por falta de margem. Quanto mais perto do preço de marcação, maior o risco |
| **Margem** | Garantia alocada à posição |
| **P&L não realizado** | Lucro ou prejuízo atual da posição, em valor e em % (a taxa de lucro informada pela Bitget) |

No detalhe (▸) aparecem o P&L já realizado da posição, o funding acumulado (pagamentos periódicos entre longs e shorts) e cada execução.

### Earn

| Coluna | O que significa |
|---|---|
| **Tipo** | Flexível (você pode resgatar quando quiser) ou prazo fixo |
| **Quantidade / Valor** | Quanto você tem depositado e o valor em USD |
| **APY atual** | Rendimento anual estimado |
| **Juros de ontem / Juros totais** | O que você ganhou ontem e desde que aplicou |

---

### Aba Recuperação

| Contador | O que significa |
|---|---|
| **Recuperado: lucros realizados + não realizados** | O número grande é o total: realizado + não realizado. A barra o divide em duas cores: **verde = realizado** (lucro spot já garantido vendendo, FIFO com taxas, + PnL de futuros fechados menos taxas + juros do Earn; fica fixo) e **amarelo = não realizado**. Passe o mouse em cada cor (ou na legenda) para vê-la separadamente. O dinheiro que você deposita não conta como "recuperado". **Falta recuperar** usa o total; entre parênteses, o que faltaria contando só o que você vendeu |
| **Falta recuperar** | Perda − recuperado |
| **Não realizado (se vendesse hoje)** | Lucro do que você ainda tem (spot FIFO + futuros abertos). Muda com o preço e pode ficar negativo. Só fica garantido quando você vende. Quando realizado + não realizado alcança a perda, o cartão avisa que vendendo tudo hoje você a recuperaria por completo |
| **Carteira vs. o que você perdeu** (informativo) | Valor atual da carteira contra a perda, contando o dinheiro que você vai depositando. Embaixo: aportes líquidos (depósitos − saques na Bitget) e ganho total (carteira − aportes, realizado e não realizado) |
| **Aportes por mês** | Depósitos e saques na Bitget de cada mês, contra sua meta mensal (✓ = cumprida). Não conta transferências entre suas próprias contas da Bitget |
| **Projeção** | Meses até que (a) os lucros cubram a perda e (b) a carteira valha o que você perdeu, supondo que você aporta sua meta mensal e que a carteira rende todo mês o % que você digita. É uma conta, não uma previsão: os rendimentos reais variam e podem ser negativos |
| **Evolução** | Gráfico dia a dia de aportes líquidos, valor da carteira e recuperado, com a perda como linha tracejada. **Ver como tabela** mostra os mesmos valores |
| **Lucro não realizado** (gráfico) | Lucro não realizado dia a dia. Pode ficar abaixo de zero |
| **Lucro consolidado** (gráfico) | Consolidado vs. realizado, dia a dia: a distância entre as duas linhas é o lucro não realizado |

**Exemplo:** você perdeu 1.000 (depositou 1.500, sacou 450 e restaram 50). Depois ganha 30 vendendo com lucro: "Recuperado" mostra 30 de 1.000 (3%) e faltam 970. Se você também depositar 200, "Carteira vs. o que você perdeu" sobe 200, mas "Recuperado" continua em 30.

- Aportes e recuperado são montados com todo o histórico local. A Bitget não informa o valor histórico da carteira, então a linha da carteira começa no primeiro dia em que esta versão do app roda e soma uma foto por dia. O mesmo vale para as linhas de não realizado e consolidado.
- Os juros do Earn entram no último dia do gráfico, porque a Bitget os informa como total acumulado e não por pagamento.

## Como os números são calculados

- As compras vêm de duas fontes:
  - Os **fills do livro de ordens spot**.
  - As **movimentações da conta Funding** (compra rápida, convert, ações Reality e IPO Prime). Cada uma é pareada com seu pagamento em stablecoin.
- As execuções de uma mesma ordem contam como uma única compra, pelo preço médio.
- **Taxas:** se cobradas na moeda comprada, reduzem a quantidade recebida. Se cobradas em outra moeda (USDT, BGB), somam ao custo.
- USDT, USDC e outras stablecoins valem 1 USD. Em pares cotados em outra moeda (por exemplo ETH/BTC), a conversão usa o preço atual e é marcada com ≈.
- **Média ponderada:** as vendas não mudam o custo unitário do restante.
- **FIFO:** cada venda consome primeiro as compras mais antigas.
- Se você tem mais saldo do que o histórico explica (depósitos, compras com mais de 90 dias etc.), o excedente aparece como "sem custo" e o lucro é calculado só sobre o que está registrado.

---

## Solução de problemas

| Problema | Solução |
|---|---|
| `npm run …` não mostra nada e termina | Falta a variável de ambiente `ComSpec` no seu terminal. Use `node scripts/dev.mjs` e `node --import tsx server/src/check.ts`, ou abra uma nova janela do PowerShell. |
| "Faltam variáveis no arquivo .env" | Confira se o `.env` existe na pasta raiz e se as três variáveis `BITGET_…` estão preenchidas. |
| ✗ na verificação com erro de assinatura ou de key | Confira se key, secret e passphrase são da mesma API key e não têm espaços. Se você restringiu por IP, verifique se o seu IP público não mudou. |
| ✗ com erro de permissões | A key precisa de leitura da conta unificada, do trading unificado e do Earn. |
| Uma compra nova não aparece | Espere 1 minuto ou clique em **Sincronizar**. |
| Um ativo vendido continua aparecendo em carteira | Provavelmente sobrou um resto mínimo. Ajuste `DUST_USD` no `.env` e reinicie o app. |
| O gráfico não carrega | O TradingView precisa de internet. Alguns símbolos pouco comuns não existem no TradingView. |

---

## Segurança

- O backend escuta apenas em `127.0.0.1`: outros computadores da sua rede não conseguem acessá-lo.
- Use sempre uma API key **somente leitura** e, se puder, restrita por IP.
- Suas chaves ficam apenas no `.env`, que o git não envia.

## Estrutura do projeto

```
server/   Backend (Fastify + TypeScript): cliente assinado da API v3 da Bitget, sincronização com SQLite e cálculos
web/      Frontend (React + Vite + Tailwind): dashboard, workspace e traduções (web/src/i18n.tsx)
scripts/  dev.mjs, que inicia backend e frontend juntos
data/     Banco SQLite local (não vai para o git)
```

Para adicionar ou corrigir textos, edite os dicionários em `web/src/i18n.tsx`. O espanhol é a referência, e o inglês e o português precisam ter exatamente as mesmas chaves (o TypeScript verifica isso).
