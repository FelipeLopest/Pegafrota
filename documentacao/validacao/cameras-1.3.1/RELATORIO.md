# Validação — câmera local 1.3.1

Data desta rodada: 25/11/2026. Base 1.3.0 preservada, sem alteração nas migrations.

## Mudanças

- Quadro JPEG ao vivo no mesmo Wi-Fi/rede local, com IP configurável, chave local independente e linha/área sobrepostas somente quando a revisão coincide com a aplicada no dispositivo.
- Perda de comunicação, quadro atrasado e troca de configuração são sinalizados. Parar, trocar de câmera, sair da tela, ocultar janela ou sair da conta interrompe as requisições da visualização.
- A interface recebe apenas JPEG validado pela ponte Electron, com tamanho/dimensões limitados. Não recebe acesso livre à rede, USB, serial ou webcam.
- Processo principal confirma usuário, empresa, câmera ativa e permissão no Supabase. Revalida em até 30 segundos. Somente endereços IPv4 privados literais, porta/rota fixas, sem redirecionamento, com uma requisição por vez e prazo máximo de leitura.
- Credencial local protegida por safeStorage e separada por usuário/empresa/câmera. Se não houver criptografia, fica só na memória. Não usa a chave CircuitDigest nem envia a sessão Supabase à rede local.
- Firmware oferece somente o JPEG recente autenticado; sem controles de GPIO ou rede. A captura/observação continua independente da visualização. As duas imagens são preferencialmente retidas próximas da linha e enviadas após confirmar o cruzamento.
- Comando `npm.cmd run verificar:firmware` permite comparar a compilação em um PowerShell normal, sem gravar hardware.

## Resultados

- 336 testes dos aplicativos/pacotes, incluindo 34 testes novos do visualizador local: aprovados. Os testes novos verificam destinos recusados, limites de imagem, isolamento, credenciais, permissão, revogação, expiração e cancelamento de quadro em trânsito.
- 44 verificações do caminho legado e 55 de linha/nuvem no PostgreSQL: aprovadas. Sem alteração no banco desta versão.
- 7 testes de recepção, 18 de OCR e 55 verificações de administração de usuários: aprovados.
- 31 cenários operacionais e suítes de auditoria, cadastro e exclusões administrativas: aprovados com as 67 migrations em PostgreSQL descartável.
- 8 jornadas de câmeras no Chrome: aprovadas. O teste usa o visualizador nativo com respostas HTTP simuladas e JPEG fictício; verifica decodificação, sobreposição, sincronização, queda/reconexão, Parar e saída da aba. Não é evidência de imagem recebida de uma ESP32 real.
- 7 jornadas sem câmera: aprovadas, mantendo viagens, abastecimentos, manutenção, Voltar e redirecionamentos antigos.
- 158 combinações de tela/tema/largura nos dois aplicativos: aprovadas, incluindo logins, diálogos e sete modelos de importação.
- Verificações de compilação dos dois aplicativos, sintaxe/imports, contratos, configuração, recursos locais, segredos, fronteiras, Electron e organização: aprovadas.

A inspeção visual trata imagens ocultas sem src como espaços vazios intencionais, e exige carregamento das imagens visíveis. O ícone fictício da captura serve apenas para testar o quadro e a linha. Não representa reconhecimento ou tráfego real.

## Limites

O compilador local voltou a falhar antes de analisar o firmware, com Illegal System DLL Relocation ao iniciar xtensa-esp32-elf-g++. Não houve confirmação de compilação do firmware, execução de testes C++ ou homologação na placa. Não foi identificado um bloqueio do Defender como causa. O comando de compilação para execução no PowerShell normal e o workflow Linux estão documentados; aprovação deles permanece pendente.

Não houve teste do novo instalador em Windows limpo, leitura pela API real, alteração do Supabase de produção, atualização da main/Vercel ou execução remota de Actions nesta sessão. A chave real do CircuitDigest não foi usada nem inserida em arquivos.

O hardware está com o amigo do proprietário. Enquadramento, iluminação, taxa de quadros, latência, movimento, placa legível e estabilidade física precisam ser conferidos por ele. O gatilho é movimento de um objeto pela linha; não é detecção de placa dentro da ESP32. O CircuitDigest faz a leitura posteriormente e os critérios do servidor impedem confirmação automática em casos incertos. Pedestres/sombras ainda podem gerar tentativas e o sistema não garante registrar todas as passagens sem sensores/homologação.


## Retorno do teste no PowerShell normal

O usuário executou `npm.cmd run verificar:firmware` fora da sessão do agente. O compilador iniciou e identificou o uso incorreto de `HTTPD_RESP_USE_STR` em `visualizacao_local.h`. A constante correta, confirmada no cabeçalho do ESP-IDF instalado, é `HTTPD_RESP_USE_STRLEN`; a chamada foi corrigida. A compilação completa ainda precisa ser repetida e aprovada. Esse resultado mostra que o compilador conseguiu iniciar fora da sessão, sem desativar proteções do Windows. Não equivale a homologação física.
