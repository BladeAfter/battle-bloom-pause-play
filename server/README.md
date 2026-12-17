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

Aplique `genesis.sql` depois de `ascensao-elemental.sql` no banco do projeto. A função autenticada `genesis` usa o jogador da sessão. A carteira começa zerada. Os sorteios usam os sete patamares com chances de 55%, 28%, 12%, 3,5%, 1%, 0,45% e 0,05%. Cada espécie tem peso igual no patamar.

O saldo de AV é de consumo. Não utilize a operação legada de crédito em nanoTON para GRAM. A carteira isolada desabilita essa operação.

## Criações e identidade

No Lovable, aplique `mutants.sql` depois de `hybrid-lab.sql` e `player.sql` depois de `mutants.sql`. A criação exige a função autenticada, que calcula a partir dos genes validados e passa o resultado à operação SQL exclusiva do servidor. Não disponibilize o papel de serviço no navegador. A coleção guarda o genoma e calcula a progressão pela experiência. Uma criação pode ocupar qualquer vaga da equipe sem substituir a planta no inventário. A cada três vitórias verificadas na formação, a criação sobe um nível até o nível 10.

Vitórias anteriores vêm das partidas verificadas. Abates e derrotas contam a partir da instalação do registro de resultados. O ID público é aleatório. O servidor valida a assinatura e o prazo do initData antes de iniciar a sessão Telegram. O nome e a foto recebidos pelo SDK são usados só para apresentação.

## Carteira em ambiente isolado

Use exclusivamente outro projeto de banco, sem jogadores nem ativos reais. Depois de genesis.sql e player.sql, aplique wallet-test.sql. Não ative essa instalação em produção. O código de teste não faz transferências externas. O fluxo inteiro de liquidação é exercitado com eventos de teste em finance.test.mjs. Execute `node server/ascensao.test.mjs` com PGlite instalado. O teste não usa banco remoto.

- Configure MUTANT_FINANCE_ENV como isolated-testnet, MUTANT_TON_DOMAIN como o domínio exato do aplicativo e VITE_TON_MANIFEST_URL como a URL HTTPS pública do manifesto oficial da aplicação. O manifesto precisa de url, name e iconUrl. A identidade da sessão precisa ser do Telegram. A reserva exige TON Proof v2 de carteira padrão V4 ou V5R1 na testnet, com assinatura recente vinculada ao jogador, à taxa, à quantidade e ao pedido.
- O orçamento e a reserva começam zerados. A administração ajusta limites e pausa as operações. A primeira missão de campanha permite uma recompensa única de 100 EP de teste quando há reserva e orçamento. Saldo reservado continua na obrigação. Transações em processamento precisam de conciliação, nunca trate um timeout como falha definitiva. Reservas pendentes sem processamento expiram em 15 minutos ao atualizar o extrato.
- Não há monitor de rede, custódia nem assinatura de saques. O papel de serviço é o único autorizado a enviar eventos de processamento e liquidação. As provas de depósito usadas no teste são dados de teste, não constituem validação em rede. Não aponte um webhook externo para a função SQL. Antes de qualquer nova integração, verificar rede, master, casas decimais, carteiras Jetton derivadas, beneficiário, remetente, identificador da ordem, quantidade, sucesso, finalização e unicidade da operação por um indexador independente. A reserva deve ser conciliada com a tesouraria. Não confunda GRAM com TON.
- Compras digitais no Telegram exigem Stars segundo a seção 6.2 de https://telegram.org/tos/bot-developers . Não aceite cripto em troca de AV no aplicativo. Operações reais, gacha pago e prêmios conversíveis pendem de análise jurídica por jurisdição, controles antifraude, validação de contratos e revisão de segurança.

## Referência de tesouraria

Defina MUTANT_HOT_WALLET_REFERENCE no servidor com o endereço público TON em formato amigável. O painel administrativo verifica o formato e o checksum. Essa referência não define a rede, não comprova propriedade e não altera o Jetton Master, os destinatários, os saldos ou as permissões de saque. Não inclua chaves ou frases de recuperação.
