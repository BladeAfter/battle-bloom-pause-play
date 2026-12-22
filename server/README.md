# Ativação no Lovable

O jogo solo não requer cadastro. Abra o projeto conectado ao repositório no Lovable e solicite a aplicação de `server/ascensao-elemental.sql` depois da migração 0004. O arquivo é transacional. Ele mantém os identificadores, níveis, classificações numéricas, implantes, saldo e equipe existentes. Cada planta anterior começa como titular da espécie. Novas cópias ficam na reserva. Somente a titular de uma espécie da equipe é equipada. O servidor também impede a fusão de exemplares que possuem bioimplantes.

O banco substitui a conversão de duplicatas por uma cópia e o bônus de DNA. A garantia antiga de classe após nove resultados não interfere na distribuição fixa. Cópias já convertidas no sistema anterior não são recriadas. Antes da atualização do banco a interface não oferece a nova invocação nem o consumo de plantas.

## Telegram

1. Configure o botão de Mini App do bot para abrir a URL HTTPS raiz do jogo. A página raiz inicializa a Mini App e conecta o jogo ao servidor. O arquivo HTML avulso serve para partidas locais.
2. Quando desejar ativar as contas, informe o ID público numérico do bot em `TELEGRAM_BOT_ID` no ambiente do servidor no Lovable. Mantenha as configurações Supabase existentes, incluindo a chave administrativa exclusiva do servidor. Não é necessário fornecer o token do bot.
3. Publique e abra o jogo pelo Telegram. Verifique o nome no menu, invoque uma planta e reabra o jogo no mesmo bot. O inventário deve persistir. A assinatura de abertura é validada com a chave pública de produção do Telegram.
4. O ID e o nome de usuário ficam nos metadados administrativos do Supabase Auth. A primeira abertura cria uma identidade própria do Telegram. Não existe vinculação automática por nome com contas antigas de e-mail. Sessões web anteriores continuam válidas fora do Telegram. O progresso local solo fica separado.

## Testes

Na raiz, execute `npm test` e `npm run build`. No diretório `.lovable/imports/mutant-garden`, execute `npm test` com Node 24. Para conferir as funções SQL sem conectar ao projeto de produção, instale `@electric-sql/pglite` em um ambiente de teste e execute `node server/ascensao.test.mjs` a partir da raiz.

Para a bancada conectada, aplique `server/hybrid-lab.sql` depois de `server/ascensao-elemental.sql`. Cada par usa duas amostras extraídas das plantas titulares e 3 DNA, uma vez por receita. As plantas originais permanecem disponíveis. Na coleção, equipe a nova forma de Presa como titular. A ascensão de três exemplares é uma operação separada.

## Santuário da Gênese

Aplique `genesis.sql` depois de `ascensao-elemental.sql` no banco do projeto. A função autenticada `genesis` usa o jogador da sessão. A carteira começa zerada. Os sorteios usam os sete patamares com chances de 49,5%, 28%, 12%, 3,5%, 3,5%, 2,5% e 1%. Cada espécie tem peso igual no patamar.

O saldo de AV é de consumo. Não utilize a operação legada de crédito em nanoTON para GRAM. A carteira isolada desabilita essa operação.

## Criações e identidade

No Lovable, aplique `mutants.sql` depois de `hybrid-lab.sql` e `player.sql` depois de `mutants.sql`. A criação exige a função autenticada, que calcula a partir dos genes validados e passa o resultado à operação SQL exclusiva do servidor. Não disponibilize o papel de serviço no navegador. A coleção guarda o genoma e calcula a progressão pela experiência. Uma criação pode ocupar qualquer vaga da equipe sem substituir a planta no inventário. A cada três vitórias verificadas na formação, a criação sobe um nível até o nível 10.

Vitórias anteriores vêm das partidas verificadas. Abates e derrotas contam a partir da instalação do registro de resultados. O ID público é aleatório. O servidor valida a assinatura e o prazo do initData antes de iniciar a sessão Telegram. O nome e a foto recebidos pelo SDK são usados só para apresentação.

## Carteira em ambiente isolado

Use exclusivamente outro projeto de banco, sem jogadores nem ativos reais. Depois de genesis.sql e player.sql, aplique wallet-test.sql. Não ative essa instalação em produção. O código de teste não faz transferências externas. O fluxo inteiro de liquidação é exercitado com eventos de teste em finance.test.mjs. Execute `node server/ascensao.test.mjs` com PGlite instalado. O teste não usa banco remoto.

- Configure MUTANT_FINANCE_ENV como isolated-testnet e MUTANT_TON_DOMAIN com o domínio exato. O aplicativo serve /tonconnect-manifest.json na própria origem HTTPS. VITE_TON_MANIFEST_URL é opcional. A conexão por si só não comprova a titularidade para saques.
- O orçamento e a reserva começam zerados. A administração ajusta limites e pausa as operações. A primeira missão de campanha permite uma recompensa única de 100 EP de teste quando há reserva e orçamento. Saldo reservado continua na obrigação. Transações em processamento precisam de conciliação, nunca trate um timeout como falha definitiva. Reservas pendentes sem processamento expiram em 15 minutos ao atualizar o extrato.
- Somente o serviço concilia pagamentos. Nunca publique um webhook que encaminhe entradas diretamente ao SQL. A reserva de saque exige TON Proof. Não há signatário automático de saques.
- Compras digitais no Telegram exigem Stars segundo a seção 6.2 de https://telegram.org/tos/bot-developers . Não aceite cripto em troca de AV no aplicativo. Operações reais, gacha pago e prêmios conversíveis pendem de análise jurídica por jurisdição, controles antifraude, validação de contratos e revisão de segurança.

## Referência de tesouraria

Configure MUTANT_TESTNET_TREASURY com o endereço de testes ou use a referência pública MUTANT_HOT_WALLET_REFERENCE. O endereço precisa corresponder ao campo treasury em formato bruto na finance_policy. Para a moeda nativa configure master nulo, decimals 9, gram_unit 100000 e gram_av 10000 no banco isolado. O endereço sozinho não ativa transferências. Nunca inclua credenciais de custódia.

## Bloom Alliance e Central de Missões

Os scripts são propostas de instalação para o banco gerenciado, sem migração automática durante o build ou o push. Após o esquema do jogo, player.sql e a verificação das permissões, aplique ambassador.sql e alliance.sql via Lovable. Esses dois módulos não precisam das tabelas financeiras. A conta do bot precisa de TELEGRAM_BOT_ID no servidor. Configure TELEGRAM_BOT_TOKEN em Secrets para getChat e savePreparedInlineMessage. Não use prefixo VITE nessas variáveis.

- O código inicial é lido do start_param assinado apenas na criação de uma conta Telegram. A autenticação conserva o convite inicial em app_metadata caso o banco esteja em manutenção. O cadastro na rede não altera o progresso. Ativo significa entrada ou consulta da rede nos últimos sete dias. O histórico é anônimo.
- Configure o Mini App principal de @mutabloombot no BotFather. Em um ambiente isolado, abra o link de uma conta em outra conta nova. Confira o nível 1, reabra por outro convite e verifique que o vínculo original permanece. Repita até o quarto descendente e confira que só três níveis aparecem. O encaminhamento nativo usa Telegram 8+ e o bot. Clientes antigos podem colocar o link antes do texto na janela de compartilhamento.
- O título de embaixador dura até a próxima verificação, no máximo três minutos na interface. A assinatura de abertura expira em cinco minutos. Reabra o Mini App se necessário. O servidor verifica nome e sobrenome antes de cada resgate, sem armazená-los na missão. A checagem periódica ocorre com a central visível. A troca de dia usa UTC e uma chave única. A recompensa padrão é 2 DNA. Não existe pagamento financeiro pela hashtag.

## Instalação opcional da economia isolada

Use um projeto TESTNET separado, sem ativos reais ou contas de produção. Depois de genesis.sql, player.sql, mutants.sql, ambassador.sql e alliance.sql, aplique wallet-test.sql atualizado, alliance-test.sql e rewards.sql nessa ordem. O último revoga a chamada direta de record_verified_victory. Prepare em conjunto o backend de teste e o banco antes de permitir partidas. Defina MUTANT_FINANCE_ENV=isolated-testnet e MUTANT_REWARDS_ENABLED=true apenas ali. Em uma base vazia, configure a unidade de 100000 nanoGRAM/EP, a taxa de 1000 pontos-base e 10000 AV/GRAM. Não converta ou renomeie saldos TON preexistentes. A troca de unidade recusa operações em andamento e obrigações abertas.

A administração usa o papel admin, com políticas e decisões auditadas. O botão de comissões ainda exige BLOOM_ALLIANCE_APPROVED=true no servidor de testes. Mantenha a política desabilitada e a variável ausente enquanto não houver aprovação. Para suspender, desabilite a política no painel e pare o conciliador. A fila exige análise humana, confirmação positiva de antifraude e cobertura integral. O orçamento máximo inclui valores já distribuídos e reservados. O limite diário por beneficiário está em EP. Não há assinatura de saques, compras cripto ou pagamentos reais pelo cliente.

- reward_income recebe apenas receitas líquidas já realizadas e conciliadas por um operador autorizado, com referência externa única e valor em nanoGRAM. Não existe importação automática de receita por depósito. O importador deve garantir a origem, a disponibilidade efetiva do caixa e a unicidade entre provedores. A divisão inicial é 50/20/20/10. O fundo é contabilizado dentro da reserva de cobertura, sem somá-lo duas vezes. O marketing fica separado. Os limites começam zerados.
- O servidor fixa o chefe, os pesos e os orçamentos na abertura de cada dia UTC. A categoria de chefões é subdividida entre Alfas e chefe mundial. O evento diário exige vitória com três elementos e base intacta. As cotas são proporcionais aos pontos, com arredondamento para baixo e teto agregado por jogador. Sobras ficam no fundo. O fechamento usa a primeira consulta ou partida do dia seguinte, ou a execução agendada de reward_close. A pausa interrompe novas emissões, sem reduzir créditos já efetuados.
- A referência de 80 dias é uma métrica privada calculada pelo consumo conciliado. Não é uma regra de crédito. Execute node server/simulate.mjs para os 80 cenários de estresse. Com as premissas ilustrativas incluídas, nenhum deles sustenta a meta agregada de 80 dias. Recalibre com dados reais antes de qualquer lançamento.
- Agende node server/testnet-reconcile.mjs no servidor de testes com SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, MUTANT_FINANCE_ENV e a tesouraria acima. TESTNET_TONCENTER_KEY é opcional. MUTANT_TESTNET_MASTER é exclusivo do caminho legado de Jettons. O leitor confere a referência MB vinculada à ordem, os endereços, o valor e a inclusão na rede. Monitore ordens antigas que saiam da janela das últimas 100 transações.
- A conciliação associa AV efetivamente consumido em invocações a lotes de depósito confirmados, em ordem cronológica. Cada par compra/lote é único. O crédito usa o saldo de EP e o histórico da Wallet, com registro próprio de comissão. Não ofereça pagamentos por convite ou depósito. Antes de habilitar testes com terceiros, revise as regras do Telegram, controles de múltiplas contas, automação, despesas e fontes de receita, reconciliação, contratos e regras jurídicas locais.

Testes locais sem rede financeira usam node server/ascensao.test.mjs com PGlite, node --test server/testnet-reconcile.test.mjs e npm test. Não substituem testes com dois clientes reais do Telegram e contratos oficiais de teste.

## Your First Guardians

Aplique server/starters.sql via Lovable depois de ascensao-elemental.sql, hybrid-lab.sql e mutants.sql. A mudança só atinge novos cadastros depois da instalação. O script substitui a função usada pelo gatilho de criação de perfil. Não há rotina de reposição, distribuição por login ou atualização de contas antigas. Nenhum saldo financeiro é criado. O perfil, a formação e os dois registros Starter são criados na transação do cadastro. Cada exemplar começa em genetic_stage 0, exibido como nível 1. As espécies são 0 (Ember) e 5 (Lotus).

A autenticação do Mini App continua validando initData no servidor antes de criar o usuário. O registro privado usa o ID do Telegram dos metadados protegidos da autenticação, nunca o ID informado por formulário. O cadastro por e-mail existente também recebe apenas a dupla, sem direito a pagamentos de Telegram. A unicidade é por conta e ID do Telegram, não por pessoa física. A prática local sem login não concede inventário persistente de servidor.

O indicador welcome_pending é consumido por welcome_guardians ao iniciar a aventura. A formação admite duas a seis espécies distintas disponíveis. Nas três primeiras fases das contas novas, o mesmo simulador no servidor e no cliente aplica ondas introdutórias. Chefões mundiais mantêm suas regras. Evolução e equipamento não consomem os guardiões. A coleção bloqueia o uso dos exemplares iniciais como material enquanto só houver duas espécies e protege os titulares em uso. As receitas atuais do laboratório extraem amostras, não removem plantas, e não há receita Ember + Lotus.

A suíte node server/ascensao.test.mjs reinstala o script, compara uma conta existente antes e depois, verifica a unicidade, as restrições e o bloqueio de invocações antigas. Execute também npm test no projeto e em .lovable/imports/mutant-garden.

## Natal em Flor · TESTNET

Aplique server/christmas-test.sql após wallet-test.sql. A coleção consulta os recibos confirmados da moeda nativa entre 1º de dezembro de 2026 e 1º de janeiro de 2027, UTC, com fim exclusivo. Cada meta de 2, 3, 5, 7 e 10 unidades libera uma flor na galeria de Eventos. Preserve o histórico após o encerramento. Os itens são cosméticos e não alteram a formação ou a economia.


## Atualização de instalações existentes

Com Ascensão Elemental já instalada, execute `node server/shop-alliance-update.mjs` na raiz e aplique o SQL resultante no Lovable Cloud. Ele conserva as regras de formação e as probabilidades atuais, desativa a antiga RPC da incubadora e restringe elemental_action a selecionar, bloquear, desbloquear e fundir exemplares. Também instala ou atualiza a Bloom Alliance, inclusive a leitura do código sem estatísticas. A invocação da loja continua em genesis.sql. Sem a atualização da base remota, clientes antigos ainda podem acessar funções anteriores.

### Reinício dos rankings

As migrações 0014 e 0015 do Lovable fornecem os rankings filtrados de Exploração e Campanha. Confirme essas migrações antes de publicar o jogo. Para habilitar a verificação adicional pelo login assinado e a classificação da pesquisa de Colônias, aplique `server/rankings.sql` em uma transação no Lovable Cloud antes da nova versão de `server/exploration.sql`. Esta última também aplica a elegibilidade à busca de adversário. Preserve as migrações existentes.

A data de corte `rankingSince` da migração 0014 tem prioridade. Se estiver ausente, usa-se a primeira abertura assinada pelo Telegram após a publicação, gravada nos metadados administrativos. Só contam resultados registrados a partir dessa data. Contas sem verificação, bots identificados e administradores ficam de fora. Execute `node server/rankings.test.mjs` para conferir o reinício, os limites de acesso e a preservação das contas. Reaplicar o SQL não reinicia a disputa outra vez.

A campanha usa vitórias confirmadas. A Torre usa o melhor andar da semana e as Incursões usam o dano do dia. A Arena recalcula a classificação pelas lutas da temporada após o corte, preservando a pontuação interna para pareamento. A pesquisa das Colônias conta contribuições novas e mantém o diretório para ingresso. A posição no chefe mundial de teste usa apenas partidas concluídas depois do corte. Preserve os registros de partidas, recompensas, inventários, saldos e progresso.

### Missão da comunidade

No Telegram, confira se @mutabloombot é administrador de @mutabloomchat. No Lovable, confira a conexão do Telegram com esse bot. Falta de configuração, recusa da API e ausência de permissão administrativa têm diagnósticos separados no servidor. O jogo não credita a missão enquanto a participação do jogador não for confirmada.

### Chances da loja e rankings

Em instalações com Gênese já instalada, gere o SQL com `node server/shop-rankings-update.mjs` e aplique no Lovable Cloud antes de publicar a interface. O script atualiza as funções de invocação e ranking em uma transação. Atualiza o ranking do chefe mundial apenas se o módulo já estiver instalado. A loja lê os pesos do servidor em centésimos de ponto percentual e mantém as chances anteriores para servidores antigos.

### Check-in diário

Aplique a versão atual de `server/exploration.sql` em uma transação no Lovable Cloud antes de publicar o cliente. A função usa o histórico de check-ins em `bloom_log` e a data UTC do servidor. Preserve essas entradas ao arquivar dados. Cada sete resgates dão 8 XP de Exploração, 100 biomoedas, 1 DNA e um selo visual. Os recursos são registrados em economy_ledger na mesma transação do resgate. Faltas não zeram o ciclo. Não há crédito na carteira.

### Incursões por rodadas

Aplique `server/exploration.sql` no Lovable Cloud em uma transação antes de distribuir o novo cliente. Os clientes antigos que usam `raid` precisam recarregar. O novo cliente só habilita a entrada quando a resposta inclui `raid.battle`. Mantenha as permissões de execução restritas ao servidor.

O servidor cria o identificador em `raid_begin` e salva a equipe no histórico. A primeira rodada confirmada cria uma única entrada `raid` para a tentativa. As demais atualizam a contribuição e creditam apenas a diferença de XP. Os registros `raid_turn` deduplicam requisições. O cliente fornece o identificador, a rodada esperada e a posição da habilidade, com zero para o ataque básico. A última luta do dia pode ser retomada ou consultada por `read` até a troca do chefe à meia-noite UTC. Nunca limpe esses registros durante o evento.

Execute `node server/exploration.test.mjs` em ambiente local para verificar a reaplicação do SQL, as tentativas, a recuperação e o último golpe de duas contas.

## Primeira defesa e Jornada do Guardião

A primeira defesa usa as mesmas regras determinísticas no iframe e no servidor. O caminho curto exige uma conta da jornada inicial, a primeira fase ainda não vencida e a dupla de espécies 0 e 5. A primeira vitória curta tem uma referência por jogador. Uma segunda entrega da mesma partida não gera crédito. A modalidade competitiva do ambiente de testes continua usando o ingresso e as regras de pontuação originais.

### Ativação no Lovable Cloud

1. Confira os pré-requisitos de produção em `starters.sql`, `exploration.sql` e `flower-mining.sql`. Peça ao Lovable para aplicar uma vez `server/journey.sql` e `server/retention-metrics.sql` no projeto correto. Os dois arquivos são fontes para o Lovable. As funções novas são exclusivas do papel de serviço e usam o ID autenticado no servidor.
2. Publique o servidor e o cliente da mesma revisão. Antes da instalação da função da jornada, apenas a companhia sem valor financeiro pode ser revelada, usando a primeira vitória validada e o metadado protegido `bloom_scout`. A instalação preserva as revelações anteriores. A confirmação da vitória e a liberação da fase 2 independem das métricas, dos lembretes e da jornada.
3. Para habilitar avisos, configure no Lovable o conector Telegram do bot do Muta Bloom e um segredo aleatório `BLOOM_REMINDER_KEY` exclusivo do agendador. São necessários `LOVABLE_API_KEY` e `TELEGRAM_API_KEY` no servidor. Agende a cada cinco minutos um POST HTTPS para `/internal/guardian-reminders` com o cabeçalho `Authorization: Bearer <BLOOM_REMINDER_KEY>`. Guarde a chave no cofre do agendador. O agendamento é opcional. Sem ele, mantenha a chave ausente.
4. Teste primeiro com uma conta de homologação e consentimento explícito. A função reserva até dez avisos por lote, exclui contas ativas nos últimos cinco minutos e só considera sementes maduras ainda fechadas ou viagens encerradas e pendentes de coleta. Cada conta tem limite de uma tentativa de envio por 24 horas, mesmo após falha do conector. Desative o agendamento para interromper envios.

### Regras da jornada

O relógio parte da primeira vitória confirmada da fase 1. A semente abre após quatro horas. A companhia indica a próxima fileira, sem alterar o inventário ou a produção de EP. Um novo objetivo fica disponível a cada 24 horas, até o sétimo dia. O jogador pode cumprir atividades antecipadamente e resgatar objetivos anteriores sem reiniciar a sequência.

O prêmio inicial evolui uma única Brasa ou Lótus original do nível 1 ao 2. O servidor exige uma planta titular livre e impede que uma segunda solicitação evolua a outra. Se as duas iniciais já não estiverem no nível de entrada, o prêmio alternativo é 2 DNA. Os demais prêmios são 2 DNA, um fragmento de Brasa, 20 Bioenergia, moldura, 2 DNA e flor cosmética. Os seis resgates anteriores são obrigatórios para a flor. A função não cria depósitos, planos de EP ou créditos de carteira.

### Medição

Na área `/admin`, abra **Retorno dos jogadores** e toque em **Consultar retenção**. O servidor confere a função de administrador em cada consulta e entrega apenas números agregados. Se a função da nova jornada ainda não estiver instalada, o painel mostra D1 e D7 da visão `bloom_retention`. O grupo nesse histórico reúne as primeiras sessões registradas em uma mesma data UTC. As parcelas de sessões curtas e longas são somadas antes da divisão. Esse grupo tem definição diferente do grupo de cadastros do relatório novo. Compare datas dentro da mesma fonte.

Com acesso de serviço, consulte `select * from public.guardian_retention(current_date-29)` e considere as datas a partir da ativação dos sinais. Cada linha agrupa novas contas de Telegram por dia UTC de criação. A entrada é o primeiro perfil autenticado. Aberturas abandonadas antes da autenticação ficam fora dessa contagem. Carregamento, início da defesa, primeira planta e entrada na fase 2 são sinais de interface enviados em lotes, sujeitos a perdas de conexão. A mediana de carregamento usa o tempo até a primeira tela visível, limitado a dez minutos. O servidor contabiliza a primeira vitória em até 24 horas pela tabela de partidas verificadas e só conta entrada na segunda fase com vitória confirmada.

Os percentuais D1, D3 e D7 usam contas com sessão visível no respectivo dia UTC divididas pelo total de entradas do grupo. Um dia que ainda não terminou aparece como nulo. Compare grupos anteriores e posteriores em períodos completos. Os sinais não servem para definir prêmios, ranking ou saldo.

Para validar sem acesso à produção, execute `node server/journey.test.mjs` com PGlite e `node_modules/.bin/vitest run`. A suíte usa um conector simulado e não envia mensagens reais.
