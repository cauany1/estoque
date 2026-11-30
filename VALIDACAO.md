# StockPro — validação da revisão final de 27/11/2026

Base: versão final de 26/11 (87 de 95 testes marcados como aprovados pela usuária
na avaliação anterior; leitor de voz e alerta de reabastecimento posteriormente
retirados do escopo). Esta revisão preserva as funcionalidades aprovadas.

## Alterações implementadas
- Login com campos inicialmente vazios pela aplicação, sugestão de e-mail salvo
  após foco/digitação, ícones de mostrar/ocultar senha no login e troca de senha.
  A senha não é salva pelo aplicativo. O navegador pode preencher credenciais
  por vontade própria, mesmo com autocomplete=off. CSS protege o contraste.
- Menu lateral sticky com altura da janela, navegação rolável e rodapé Sair visível.
- Janelas com largura e altura máximas, quebra de textos/IDs e seletores contidos.
- Foco de teclado visível, Enter/Espaço para ações de linhas, foco de retorno em
  diálogos. VLibras preservado; não há leitor de voz próprio no código.
- Somente três categorias de alertas internos e push: mínimo, baixo e zerado.
  Um evento de alerta por operação válida que resulte em condição crítica,
  inclusive uma nova retirada abaixo do mínimo. O histórico operacional e a
  revisão de sincronização permanecem; eventos antigos fora do escopo não
  aparecem na lista, mas não foram apagados. A confirmação de ações continua.
- Datas individuais persistentes, ordenação cronológica decrescente, segundos
  visíveis. Registros de diagnóstico inicial identificados como detecção, não
  como data histórica inventada. As datas disponíveis são preservadas.

## Validações executadas com sucesso
- TypeScript: tsc --noEmit.
- npm run build: cliente, SSR e Nitro.
- Sintaxe dos módulos JavaScript e do script de inicialização.
- npm test no backend, com duas contas e Firestore/FCM simulados: autenticação da
  API, cadastros, duplicidades, estoque inicial zero, edição de mínimo, saída
  insuficiente, transação idempotente, lixeira, histórico, alteração de categoria,
  revisão de sincronização, preferência e leitura individual de alertas; filtro
  de alertas legados, ordem cronológica, preservação de carimbo, envio push
  apenas para a conta destinatária com os três tipos corretos e saldo/mínimo,
  não envio em operação normal, novas retiradas em baixo estoque, reenvio
  idempotente sem duplicidade.
- Integridade do arquivo ZIP e ausência de credenciais privadas.

## Verificação final no notebook da usuária
O navegador de testes automatizados não estava instalado corretamente no ambiente
desta revisão (executável ausente); não foi possível validar visualmente as
novas alterações, Tab/Esc e autofill no Firefox/Chrome. A compilação não garante
a aparência. Confirme apenas as mudanças descritas acima. Firebase real e
entrega FCM real também precisam ser retestados após a alteração. Os testes
integrados utilizam um banco isolado; nenhuma alteração foi feita no banco real.
