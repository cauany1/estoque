# StockPro — revisão final de 27/11/2026

Sistema web de controle de estoque. Frontend React, TypeScript, Vite e TanStack Start;
API Node.js/Express, autenticação Firebase Authentication, Firestore e Firebase Cloud Messaging.
Perfil único: Administrador, com contas independentes.

## Iniciar
Leia COMO-INICIAR.txt. Em Ubuntu, use `bash INICIAR-STOCKPRO.sh` na pasta stockpro-tcc.
O script reaproveita as configurações locais da versão anterior e não consulta nem
exibe suas credenciais. Não altere o código, não crie outro projeto Firebase.
Se utilizar dois terminais, instale as dependências uma vez com `npm ci` em cada
pasta e execute `npm run dev` no backend e no frontend.

## Alterações desta versão
- Produtos iniciam com estoque zero; saldo só muda com movimentações. Código novo numérico
  de seis dígitos, reservado em transação. Códigos legados são mantidos.
- Nome normalizado + fornecedor impedem duplicados; fornecedores diferentes são permitidos.
  Exclusão de produto exige saldo zero; estoque mínimo editável, inclusive zero.
- Produtos e fornecedores ordenados alfabeticamente; telefone com DDD de 10 ou 11 dígitos.
- Categorias editáveis; migração automática EPI/EPIs, preservação de vínculos e bloqueio de
  exclusão com produtos, inclusive na Lixeira. Filtros usam categorias dos produtos ativos.
- Entradas/saídas em transação com chave de idempotência. Data, horário de registro,
  usuário autenticado, produto, código, fornecedor e unidade em cada movimento.
- Histórico preservado ao excluir; registros antigos sem informações recuperáveis
  são identificados como não registrados, sem inventar movimentações.
- Alertas internos e push exclusivamente para estoque no mínimo, abaixo do mínimo ou
  zerado. Um aviso por operação relevante que resulte em saldo crítico, mesmo que já
  estivesse abaixo do mínimo. Cadastro com saldo zero ou edição que cause mudança de
  nível crítico pode gerar um alerta de estoque, nunca uma notificação administrativa.
  Entradas/saídas em situação normal, reabastecimento, edição de categorias e operações
  administrativas não geram notificações; seus eventos continuam disponíveis ao sistema
  para sincronização. Os alertas antigos fora dos três tipos são ocultados, não apagados.
- Alertas persistentes, carimbo individual imutável, ordenação decrescente, horário com
  segundos, lidos por usuário e pausa sem ocultar histórico. Os alertas de diagnóstico
  inicial mostram "Identificado em" e indicam que a data original não é conhecida.
- Verde normal, amarelo mínimo, laranja abaixo do mínimo, vermelho zerado.
- Push FCM com SDK no service worker e callback em primeiro plano, preferências por navegador,
  avisos de outras contas. Não há alertas de estoque por e-mail. Recuperação de senha usa
  Firebase Authentication, separadamente.
- Sincronização automática: consulta leve de revisão a cada 5 segundos com página visível,
  atualização completa quando há evento ou a cada minuto, e após ações/retorno de foco/push.
- Lixeira de 30 dias com restauração, proteção de saldo/vínculos e limpeza transacional
  na inicialização e a cada hora de funcionamento do backend.
- Calendários com digitação DD/MM/AAAA, Hoje, Limpar, Cancelar e Confirmar.
  Períodos validados. Relatórios PDF da aba selecionada e CSV; consumo estimado
  de 30 dias, prazo de reposição e margem de segurança de 20%, sem aplicação automática.
- Modo claro/escuro, fonte ampliável, alto contraste, VLibras, navegação por teclado,
  foco visível, links para pular conteúdo, descrições de ações. Leitor embutido de voz
  retirado conforme decisão. Leitores assistivos externos continuam compatíveis por HTML/ARIA,
  mas a validação com Orca deve ocorrer no computador de apresentação.
- Login Firebase, lembrar-me opcional, sugestão explícita de e-mail salvo somente após
  foco/digitação, nenhum armazenamento de senha pela aplicação, ícones de mostrar/ocultar
  senha e contraste de autofill. O gerenciador de senhas do navegador pode ignorar
  autocomplete=off; é independente da aplicação. Troca de senha real, nome da conta
  atualizado no Firebase, e-mail somente leitura, logout e proteção da API por ID token.
- Menu lateral fixo com rodapé visível, navegação e foco melhorados, janelas e seletores
  limitados ao viewport, textos longos quebrados, retorno de foco ao fechar diálogos.

## Retenção da Lixeira
A exclusão é feita pelo serviço de limpeza, não por TTL direto do Firestore.
O servidor migra o antigo campo expiraEm para prazoLixeira, preservando o prazo.
Se existir uma regra antiga de TTL para expiraEm nas coleções produtos/fornecedores,
desative-a no console do Firestore para evitar exclusões concorrentes fora do serviço.
Quando o servidor estiver desligado, a limpeza não roda; ela ocorrerá na próxima
inicialização. Para retenção contínua em produção, agende externamente
`node scripts/limpar-lixeira.js` no diretório backend, utilizando as credenciais locais.
Itens legados protegidos não são apagados; podem ser restaurados, mesmo após o prazo.

## Segurança
Nenhum segredo neste ZIP. Reutilize as contas autorizadas e as credenciais locais.
Não compartilhe serviceAccountKey.json, .env ou .env.local. Revogue a chave antiga caso tenha
sido compartilhada. Para fechar o acesso a terceiros antes de publicar, configure
STOCKPRO_ADMIN_EMAILS no backend/.env com os e-mails dos administradores separados por
vírgulas. Sem essa variável todas as contas Firebase autenticadas do projeto são tratadas
como administradoras (ambiente de teste privado). Não habilite cadastro público.
CORS permite localhost/127.0.0.1:8080 por padrão; para hospedar, defina STOCKPRO_ORIGENS.
O SDK Admin tem privilégios de servidor; regras do Firestore devem negar acesso direto
a coleções administrativas e dados privados. Não publique o projeto com regras abertas.

## Validação final
Executado nesta revisão: instalação com npm ci, compilação da produção, verificação TypeScript,
sintaxe do backend e cenário integrado HTTP com banco em memória (sem dados reais).
O teste integrado cobre login/token inválido, duplicidade, saldo inicial, edição de mínimo,
movimentação idempotente, bloqueio de saída, notificação com leitura individual,
preferência de recebimento, renomear categoria, lixeira e histórico após exclusão.
Para repetir, em backend: `npm test`; no frontend: `npm run build` e `npx tsc --noEmit`.

Ainda teste no seu ambiente Firebase:
1. Entre em duas contas distintas em Chrome e Firefox. Ative push em Configurações nos dois.
2. Registre entrada/saída normal e depois uma saída crítica em um navegador. O outro
   deve atualizar em poucos segundos mesmo sem push. Somente a operação crítica deve gerar
   um aviso; confira os três estados e o horário individual. Verifique a entrega com
   foco e com a aba fechada (depende do navegador, permissões e FCM).
3. Desative push e os alertas internos separadamente. O histórico anterior deve permanecer;
   operações durante a pausa não devem entrar no histórico daquela conta.
4. Faça um produto de teste: cadastrar, editar mínimo, entrada, bloquear exclusão, saída
   até zero, lixeira, restaurar, mover novamente e apagar. O histórico continua.
5. Confira PDF (Salvar como PDF na impressão), calendário, tema escuro/claro, alto contraste,
   fontes e teclado/Orca. Não é necessário modificar código para realizar esses testes.
