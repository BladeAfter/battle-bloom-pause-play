# Muta Bloom · 0.3

Abra Mutant-Garden-03.html no navegador com WebGL 2. O HTML contém o jogo solo inteiro. Em celulares, prefira a horizontal. O progresso de treino fica no armazenamento do navegador quando permitido. Abrir de outro endereço pode iniciar um novo perfil.

## Como jogar

Escolha Defender. Arraste uma semente para plantar ou use dois toques. Selecione Brasa e plante à esquerda na fileira central. A seta vermelha à direita antecipa a próxima entrada, e o painel identifica o tipo de infectado que está chegando. Distribua atacantes, plante Lótus para obter energia e coloque Raiz à frente. Cada infectado que passa custa uma vida. O último, Paciente Zero, derruba o núcleo inteiro. Pulso atinge uma fileira e recarrega em 35 segundos. Retirar devolve um quarto do custo.

O laboratório permite tocar numa espécie selecionada para removê-la e tocar em outra para ocupar a vaga. Após duas vitórias, pesquise Vapor ou Plasma. Os cruzamentos são receitas instantâneas de 3 DNA. A estufa acumula um DNA por hora até oito. A Lua é mais produtiva na segunda missão.

## Desenvolvimento

Node 24. Execute npm ci, npm run build, npm test e npm start. Acesse http://127.0.0.1:8080 em duas abas e selecione Amigos e Dupla aleatória em ambas. Execute node duo.ts em outro terminal com o servidor local sem outros jogadores para verificar sincronização. A fila forma pares por chegada. Os dois usam a mesma energia, equipe e recargas. A desconexão encerra a sala. A simulação roda no servidor a 20 Hz. Sem BOT_TOKEN o servidor é de teste local, com convidados temporários. Não o exponha publicamente.

Para validar em homologação, configure BOT_TOKEN, DATABASE_URL para PostgreSQL com permissão de criar a tabela harvest e ORIGIN com a origem HTTPS exata sem barra final. Use proxy reverso HTTPS com suporte a WebSocket na raiz para o serviço local e configure essa URL no BotFather. O servidor injeta o SDK, verifica a assinatura e a idade dos dados do Telegram na entrada da dupla e registra vitórias cooperativas em uma instrução SQL. Não inclua segredos no HTML. O modo solo é independente, sem valor competitivo.

## Limites desta edição

Três missões com variações ambientais no mesmo tabuleiro. Nove tipos de adversário com chefe simples, incluindo Blindado, Escudo e Policial. O escudo absorve dano até quebrar; a blindagem reduz o dano enquanto estiver ativa; o policial avança mais rápido e golpeia com mais força. Modelagem procedural, animação por componentes, efeitos sonoros sintetizados. Sem GLB, rig esquelético, base navegável, evolução em três estágios, campanha completa, torneios, PvP, alianças, pagamentos, painel administrativo, reconexão ou economia persistida no servidor. A qualidade ajusta resolução e limite de quadros. Faltam validação em celulares, testes de carga, Telegram e PostgreSQL reais. Não usar em produção com recompensas de valor.

## Arte e controles da versão 0.2

O jardim é um cenário 2D ilustrado com modelos 3D animados em Three.js, sombras de contato estilizadas e retratos renderizados a partir das plantas. As três fases usam a mesma ilustração com tratamentos de cor diferentes. Os arquivos WebP são incorporados ao HTML durante a compilação. O Pulso atravessa a fileira escolhida. Em modo retrato, o painel superior antecipa a próxima entrada.

## Central da versão 0.3

Batalhar abre a fase selecionada. Toque no perfil para salvar um apelido e acompanhar vitórias solo a partir desta versão. A Estufa indica a quantidade pronta para coleta. O progresso pertence à conta no Lovable Cloud. A chave local antiga mg1 é apagada por decisão do proprietário; demonstrações sem conta não geram recompensas.

Em Amigos, compartilhe seu código MG de seis espécies. Salve o apelido e o código recebido para montar a equipe de um amigo no seu dispositivo. Essa agenda é salva na conta e os códigos não validam identidade. Híbridos exigem pesquisa própria.

Para partidas com convite, use o servidor deste projeto. Em Amigos, crie uma sala privada e envie o código de oito caracteres. O segundo jogador abre Amigos no mesmo servidor e digita o código em Entrar. O código deixa de valer quando a dupla se forma ou o anfitrião desconecta. Qualquer pessoa com o código pode ocupar a vaga. O botão Dupla aleatória usa uma fila independente. Execute node rooms.ts com o servidor de teste local ativo e sem jogadores para testar o isolamento.

A central usa uma ilustração original com partículas de pólen. A batalha preserva modelos 3D sobre um cenário ilustrado.
