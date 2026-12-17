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

Apenas o serviço de liquidação pode chamar `credit_amber` após verificar beneficiário, valor e confirmação do pagamento. Use o identificador único do recibo e o valor em nanoTON. Não aceite comprovantes enviados pelo cliente como confirmação. O projeto não inclui checkout nem verificação de pagamentos. A prévia solo não movimenta saldo nem inventário.
