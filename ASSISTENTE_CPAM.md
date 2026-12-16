> **ARQUIVO HISTÓRICO — PROJETO DESCONTINUADO EM 15/12/2026.** Este documento não autoriza implementação, reativação ou uso do Assistente CPAM. As orientações abaixo registram o planejamento anterior e devem ser consideradas inativas. O serviço foi bloqueado no servidor e sua interface removida. Qualquer retomada exige nova autorização expressa do responsável pelo sistema.

# Assistente CPAM — Regras permanentes e plano de integração

> Documento de referência obrigatório para qualquer implementação, manutenção ou evolução do Assistente CPAM no repositório `Cirurgias_CPAM`.

**Repositório:** `arturprojetoscpam-dot/Cirurgias_CPAM`  
**Branch de produção:** `main`  
**Sistema:** Cirurgias CPAM — Complexo Pediátrico Arlinda Marques

## 1. Objetivo

Adicionar ao sistema um assistente de IA que compreenda comandos em linguagem natural (texto e, quando disponível, voz), ajude a consultar informações e prepare operações nos formulários já existentes. A primeira entrega deve priorizar o pré-preenchimento da tela atual de **Regulação de Cirurgias**, sem criar um fluxo paralelo.

## 2. Regras inegociáveis

1. **Preservar integralmente VITAI e SISREG.** Não substituir, refatorar, renomear, alterar contratos, credenciais, autenticação, rotas ou comportamento das Edge Functions e integrações existentes.
2. Criar a integração do assistente de forma isolada, em novos arquivos/funções/componentes, reutilizando os mecanismos existentes apenas por suas interfaces já disponíveis e depois de inspecioná-las.
3. **Pesquisar primeiro no banco local.** Se não houver correspondência segura, continuar usando os mecanismos atuais de pesquisa do VITAI/SISREG, conforme o fluxo existente.
4. Não criar paciente duplicado. Correspondências ambíguas, divergência de dados ou identidade não confirmada devem interromper a operação e solicitar conferência humana.
5. A IA nunca grava diretamente no banco e nunca recebe credenciais, chaves, tokens de sessão ou acesso irrestrito ao Supabase.
6. **Nenhuma gravação sem confirmação explícita do usuário.** Preparar/preencher formulário não equivale a salvar. A confirmação deve acionar uma operação de backend separada.
7. No momento da confirmação, o backend deve revalidar sessão, identidade, permissões, dados obrigatórios, regras de negócio, estado atual e proteção contra duplicidade/repetição (idempotência).
8. A IA não pode inventar dados pessoais, clínicos, datas, procedimentos, profissionais, diagnósticos ou resultados. Informação ausente deve permanecer pendente para preenchimento humano.
9. Não enviar nome, BE, CPF, CNS, prontuário, telefone ou dados clínicos identificáveis a provedores externos de IA. A resolução da identidade e o acesso aos dados do paciente devem permanecer no backend. Enviar ao modelo somente o mínimo necessário, preferencialmente texto minimizado e sem identificadores.
10. Antes de habilitar qualquer provedor, verificar limites, retenção, uso dos dados, termos e condições aplicáveis à LGPD. Não presumir que um plano gratuito seja adequado para dados de saúde.
11. **Sem polling ou tarefas automáticas contínuas.** A IA só deve ser chamada por ação iniciada pelo usuário. Não adicionar verificações periódicas ou processamento em segundo plano.
12. Não modificar autenticação, persistência de login ou autorização geral do sistema para acomodar o assistente.
13. Respeitar todas as permissões e regras de negócio já existentes. O assistente não pode elevar privilégios nem contornar validações.
14. Preservar o histórico e a auditoria das operações. Registrar usuário, horário, tipo/origem da ação e referência técnica da execução, evitando armazenar conteúdo sensível desnecessário.
15. Não apagar documentos finalizados. Aplicar a regra vigente de adendos.
16. Cada registro de cirurgia contém **exatamente um procedimento**. O assistente não pode agrupar múltiplos procedimentos em um único registro.
17. Reutilizar os formulários e componentes atuais. Não criar uma tela paralela de regulação nem duplicar regras de validação.

## 3. Fluxo inicial: preparar uma Regulação

1. O usuário abre o Assistente CPAM e digita ou dita uma solicitação.
2. A camada de IA interpreta a intenção e extrai apenas os campos mencionados, sem decidir identidade de paciente.
3. O backend procura o paciente no banco local, usando os identificadores recebidos no fluxo seguro do sistema.
4. Se não localizar uma correspondência inequívoca, o usuário poderá acionar a pesquisa já existente do VITAI/SISREG. O assistente não implementa uma segunda integração nem altera essas funções.
5. O backend resolve a identidade e obtém os dados permitidos.
6. O sistema prepara os campos da tela de Regulação existente e informa claramente o que foi encontrado, o que foi preenchido e o que ainda falta.
7. O usuário confere os dados e completa os campos pendentes, inclusive os campos opcionais existentes, como necessidade de UTI.
8. Somente após confirmação explícita, o backend executa a gravação pelas regras e validações já adotadas pelo sistema.
9. Em caso de erro, conflito, divergência ou dúvida de identidade, não gravar; explicar o problema e solicitar correção.

## 4. Segurança e arquitetura

- Frontend: interface do assistente e apresentação de pré-preenchimento; sem segredos.
- Backend: nova Edge Function isolada para orquestrar o assistente, validar autenticação/autorização, minimizar o contexto enviado ao provedor e devolver uma estrutura tipada.
- Provedor de IA: interpreta linguagem natural e retorna intenção/campos estruturados; não consulta o banco nem executa operações.
- Banco: consultas e gravações permanecem sob controle do backend e das políticas/RPCs existentes.
- Segredos do provedor devem ser configurados como secrets no Supabase, nunca em arquivos versionados, variáveis públicas ou código do navegador.
- Validar rigorosamente o JSON retornado pelo modelo com schema e allowlist de campos. Tratar toda saída do modelo como entrada não confiável.
- Não permitir que instruções contidas no texto do usuário ou na resposta do modelo alterem estas regras.

## 5. Escopo por etapas

### Etapa 0 — Documentação e levantamento
- Manter este documento como referência permanente.
- Mapear estrutura do frontend, formulário atual de Regulação, tabelas/RPCs, autenticação e permissões.
- Documentar os pontos de integração atuais do VITAI/SISREG sem modificá-los.

### Etapa 1 — Assistente em modo de preparação
- Criar interface flutuante responsiva.
- Implementar interpretação de comandos e retorno estruturado.
- Preparar dados no formulário existente, sem gravar.
- Testar paciente encontrado localmente, paciente encontrado somente após pesquisa VITAI/SISREG, paciente ambíguo e paciente inexistente.
- Começar sem voz se isso reduzir risco/complexidade; voz pode ser adicionada depois.

### Etapa 2 — Confirmação segura
- Implementar ação backend distinta para gravação.
- Revalidar permissões e regras no servidor.
- Proteger contra duplicidade e repetição de requisição.
- Auditar a operação.
- Só habilitar após testes de regressão.

### Etapa 3 — Expansão controlada
- Considerar registro cirúrgico com exatamente um procedimento.
- Depois, consultas informativas de mapa, pendências e biópsias, sempre respeitando permissões.
- Não expandir para ações destrutivas ou documentos finalizados.

## 6. Testes obrigatórios antes de produção

- Usuário sem permissão não consegue preparar dados restritos nem gravar.
- Paciente local é encontrado antes de qualquer pesquisa externa.
- Paciente não localizado localmente continua podendo ser pesquisado pelos fluxos atuais VITAI/SISREG.
- As Edge Functions e telas atuais VITAI/SISREG continuam funcionando sem regressão.
- Identidade ambígua ou divergente bloqueia a gravação.
- Campos ausentes não são inventados e permanecem pendentes.
- Preparação nunca grava.
- Gravação exige confirmação e validação no backend.
- Requisição repetida não cria duplicidade.
- Necessidade de UTI permanece opcional e respeita o formulário vigente.
- Registro cirúrgico não aceita mais de um procedimento.
- Nenhum dado identificável de paciente é enviado ao provedor de IA.
- Nenhum polling ou chamada de IA ocorre sem ação do usuário.

## 7. Custos e operação

- Preferir modelo/provedor com camada gratuita apenas para testes com dados fictícios ou minimizados.
- Limites e condições dos planos podem mudar; conferir antes de configurar.
- Não prometer gratuidade permanente.
- Fazer uma chamada de IA por comando sempre que possível; não chamar modelo para consultas determinísticas.
- Não ativar tarefas recorrentes, polling, monitoramento contínuo ou chamadas automáticas.
- Medir consumo real antes de estimar custos de produção.

## 8. Processo de desenvolvimento e publicação

- O responsável pelo sistema prefere mudanças diretamente na branch `main`; não criar branch separada sem autorização.
- Antes de editar, inspecionar o código atual e as regras relacionadas.
- Fazer mudanças pequenas e isoladas; nunca alterar VITAI/SISREG para facilitar o assistente.
- Executar verificações, testes e revisão de diff antes de publicar.
- Não afirmar que algo foi implementado, testado ou publicado sem confirmação técnica.
- Se uma alteração exigir migração SQL ou configuração de secret, explicar exatamente o que será aplicado e verificar o resultado.
- Em caso de dúvida sobre regra clínica, identidade ou comportamento atual, interromper e pedir esclarecimento; não presumir.

## 9. Estado inicial

- Este documento estabelece as regras e o escopo aprovado para orientar o desenvolvimento.
- A integração funcional ainda não deve ser considerada concluída apenas pela criação desta documentação.
- Próximo passo técnico: mapear o frontend e os fluxos atuais de Regulação, autenticação, busca local, VITAI e SISREG; em seguida implementar a primeira etapa isolada.

## 10. Levantamento técnico inicial do repositório (15/12/2026)

Inspeção inicial da branch `main`:

- A aplicação principal está concentrada em `index.html` (arquivo grande, com HTML, CSS e JavaScript embutidos), não em uma estrutura React/Vite convencional.
- O cliente Supabase é criado no frontend com chave publicável e sessão persistente. Nenhuma chave secreta de provedor de IA deve ser adicionada a esse arquivo.
- O formulário atual de Regulação é `#formRegularCirurgia`, enviado por `salvarAgendamentoRegular(evento)`. O assistente deve preparar os campos desse formulário, não criar outro formulário.
- A tela já contém campos de prontuário ambulatorial, identificação do paciente, procedimento, data, turno, local, OPME, necessidade opcional de UTI, observações e orientações.
- A pesquisa principal do formulário é `consultarPacienteSISREG()`: valida CPF/CNS, consulta primeiro a tabela local `pacientes` por CPF/CNS e, se não encontrar, chama a rota `search` da Edge Function `sisreg-direct`. Se a consulta local falhar, o fluxo atual interrompe a busca externa por segurança.
- Quando o SISREG retorna dados, o frontend tenta vincular o resultado a paciente local por documento e, como alternativa, por nome/data de nascimento; esse trecho merece revisão cuidadosa antes de ser reutilizado, pois a nova integração deverá bloquear qualquer ambiguidade e não assumir vínculo só por semelhança.
- A função `selecionarPacienteRegular(p)` preenche os campos a partir de um paciente local e abre a confirmação presencial. O retorno do SISREG preenche o formulário e também exige conferência presencial.
- Há funções separadas `chamarRelayVITAI(...)` e `chamarRelaySISREG(...)`, com rotas e tokens próprios. As Edge Functions correspondentes existem em `supabase/functions/vitai-direct` e `supabase/functions/sisreg-direct`. **Não alterar essas funções nem seus wrappers.**
- A pesquisa de paciente no módulo de Regulação observada usa diretamente o banco local e o SISREG. O uso de VITAI aparece em fluxo separado; antes de qualquer encadeamento do assistente, mapear precisamente quando o fluxo atual de VITAI é acionado e não presumir que ele seja um fallback intercambiável do SISREG.
- A gravação passa por `salvarAgendamentoRegular`, que contém verificações de perfil, confirmação presencial, campos obrigatórios, regras de idade e disponibilidade. Essas validações devem continuar obrigatórias e ser reaproveitadas; não criar um caminho alternativo de gravação para a IA.

### Próximas verificações técnicas antes de implementar

1. Ler o restante de `salvarAgendamentoRegular` e identificar exatamente as funções/RPCs de persistência e a lógica de criação/vinculação de paciente.
2. Inspecionar `supabase/config.toml`, as migrations relacionadas a pacientes, agendamentos, permissões e auditoria, e as políticas RLS pertinentes.
3. Mapear como `perfilAtual` e as permissões são carregadas e validadas no backend; não confiar somente em verificações JavaScript do navegador.
4. Consultar a documentação atual do Supabase para Edge Functions e secrets antes de criar a função nova.
5. Só então desenhar a função isolada de interpretação e o contrato tipado de pré-preenchimento. A primeira versão deve ser apenas preparação, sem persistência.

## 11. Persistência, autorização e estado do backend — verificado no projeto Supabase

Inspeção somente de leitura do projeto `banco_cirurgias`:

- A criação da regulação usa o RPC público `public.regulacao_agendamento_criar(p_payload jsonb, p_senha_excecao text)`, que encaminha para `private.regulacao_agendamento_criar`.
- A implementação privada é `SECURITY DEFINER`, mas verifica `auth.uid()` e `private.has_any_role(['administrador','regulacao','coordenacao'])` antes de inserir. Também valida médico cirurgião ativo, data, regras de agenda Gastro e OPME.
- O frontend atual, após confirmação explícita, verifica duplicidade por CPF/CNS/prontuário; cria paciente se necessário ou atualiza dados faltantes/confirmados; depois chama o RPC de agendamento. Portanto, o assistente deve apenas preparar o formulário e deixar a gravação seguir o fluxo atual, sem criar um segundo caminho de persistência.
- A política RLS de `public.pacientes` restringe leitura e gravação por papéis. A política de inserção de `public.agendamentos_eletivos` também exige os papéis permitidos. Não usar chave administrativa para contornar essas políticas.
- A função `private.has_any_role` considera o perfil ativo e os overrides de permissão. A autorização do assistente deve respeitar o mesmo modelo no servidor; não confiar somente em `perfilAtual` no navegador.
- O projeto tem as Edge Functions `vitai-direct` e `sisreg-direct` ativas. No estado observado, `vitai-direct` usa autenticação própria com `verify_jwt=false`, enquanto `sisreg-direct` usa `verify_jwt=true`. Essas configurações e implementações permanecem intocadas.
- O diretório versionado `supabase/` contém `functions/` e `migrations/`; não foi localizado `supabase/config.toml` na raiz do diretório. A nova função deve ser implantada com validação JWT habilitada e autenticação/autorização também verificadas no código.
- O Supabase atual recomenda, para novas Edge Functions, o SDK `@supabase/server` com autenticação de usuário; a implementação deverá preferir contexto de usuário e RLS, evitando service role sempre que não for estritamente necessário.

### Alerta de segurança preexistente (não corrigido nesta tarefa)

A inspeção do Supabase sinalizou que `private.agendamentos_eletivos_contatos` está com RLS desabilitado. Isso não faz parte da integração do Assistente CPAM e não foi alterado. Não ativar RLS automaticamente sem desenhar e testar as políticas corretas, pois isso pode interromper o fluxo de contatos. O responsável pelo sistema deve avaliar esse alerta separadamente.

### Estratégia de primeira versão refinada

- A IA será usada somente para interpretar os campos operacionais não identificáveis do comando (por exemplo, procedimento pretendido, data, turno, local, OPME e observações), retornando JSON validável.
- A identidade do paciente deve ser tratada fora do modelo: a tela/fluxo atual recebe o identificador e executa a pesquisa local; se não localizar, mantém o caminho externo já existente e adequado à origem (VITAI ou SISREG).
- O assistente não deve enviar nome, BE, CPF, CNS, prontuário, telefone, dados clínicos ou texto bruto contendo esses dados ao provedor.
- A etapa de confirmação permanece a confirmação atual da Regulação. O assistente não pode disparar o RPC nem inserir/atualizar pacientes durante a etapa de preparação.

## 12. Primeira função de backend criada e implantada

- Criado `supabase/functions/cpam-assistant/index.ts` na branch `main`.
- Implantada no projeto Supabase `banco_cirurgias` como Edge Function `cpam-assistant`, versão 1, status ACTIVE e `verify_jwt=true`.
- A função é independente de `vitai-direct` e `sisreg-direct`; nenhuma dessas funções foi alterada.
- A função valida JWT, perfil ativo e permissão de Regulação (incluindo overrides), limita o tamanho do comando, bloqueia marcadores comuns de identificação de pacientes e não consulta nem grava dados de pacientes.
- O provedor inicial preparado é GroqCloud, modelo padrão `openai/gpt-oss-20b`. A resposta é estruturada e limitada aos campos operacionais; não retorna código de procedimento nem escolhe médico.
- **A função permanece desativada por padrão.** Ela só chama o provedor se o secret `CPAM_AI_ENABLED=true` estiver configurado e existir o secret `GROQ_API_KEY`. Não configurar esses secrets até concluir a revisão de privacidade e a integração da interface.
- `CPAM_AI_MODEL` é opcional; sem ele, a função usa `openai/gpt-oss-20b`.

### Privacidade do provedor

Documentação oficial consultada em 15/12/2026:
- Groq informa que dados de inferência não são retidos por padrão, mas entradas/saídas podem ser temporariamente registradas por até 30 dias para confiabilidade/abuso; a opção Zero Data Retention (ZDR) pode ser ativada nas configurações de Data Controls.
- Os dados tratados/retidos ficam nos Estados Unidos, segundo a documentação de localização de dados da Groq.
- A documentação de limites informa, para `openai/gpt-oss-20b`, limites-base resumidos de 10 requisições/minuto, 100 requisições/dia, 8 mil tokens/minuto e 200 mil tokens/dia; os limites efetivos podem variar por organização e devem ser conferidos no console.
- Fontes: [Groq — Your Data](https://console.groq.com/docs/your-data), [Groq — Rate Limits](https://console.groq.com/docs/rate-limits), [Groq — Supported Models](https://console.groq.com/docs/models).

**Regra operacional:** até confirmar ZDR, condições contratuais e autorização institucional/LGPD, usar somente comandos fictícios e sem dados de pacientes. Mesmo com bloqueios automáticos, não inserir nomes, BE, CPF, CNS, prontuários, telefones ou outros identificadores no campo que será enviado ao modelo.

### Próxima etapa

Criar a interface no formulário existente de Regulação, com identificação do paciente em campo/fluxo separado e comando operacional sem dados identificáveis. A interface deverá:
1. reaproveitar a pesquisa local primeiro;
2. encaminhar para o mecanismo atual apropriado quando não houver correspondência (VITAI para BE; SISREG para CPF/CNS, conforme os fluxos existentes);
3. mostrar o paciente identificado e permitir conferência;
4. enviar ao modelo somente o comando operacional sem identificação;
5. preencher os campos da Regulação e exigir seleção manual de um procedimento real do catálogo;
6. deixar a gravação exclusivamente para o botão e a confirmação atuais da Regulação.

## 13. Interface inicial integrada à tela Regular Cirurgia

- A interface do Assistente CPAM foi inserida na tela `secRegularCirurgia`, imediatamente antes do formulário de regulação existente.
- O campo de comando aceita somente texto operacional e tem limite de 1.200 caracteres. A tela alerta expressamente para não inserir nome, BE, CPF, CNS, prontuário, telefone, data de nascimento, nome da mãe ou dados clínicos identificáveis.
- Antes de qualquer envio, o usuário precisa confirmar que o comando não contém dados pessoais. Há também bloqueio preventivo no navegador para marcadores comuns e padrões de CPF/CNS; a validação definitiva continua no backend.
- A chamada é manual, por clique, usando `supabaseClient.functions.invoke('cpam-assistant')` e a sessão autenticada atual. Não há polling nem chamadas automáticas.
- O retorno só prepara campos vazios: pesquisa do procedimento, data (quando o campo está liberado e vazio), turno, local, OPME, descrição de OPME, necessidade de UTI e observações. Campos já preenchidos ou bloqueados não são sobrescritos.
- Quando houver termo de procedimento, o sistema aciona a pesquisa já existente no catálogo `procedimentos`. O usuário precisa selecionar o item real; a IA não fornece nem inventa código SIGTAP.
- A IA não escolhe médico, não altera paciente, não confirma presença/WhatsApp, não verifica agenda e não chama a rotina de gravação. A persistência continua exclusivamente em `salvarAgendamentoRegular`, com todas as validações, confirmação presencial, verificação de disponibilidade e confirmação final já existentes.
- A busca de paciente por CPF/CNS e os mecanismos VITAI/SISREG não foram alterados. A interface não envia dados dos campos de identificação à IA.
- O recurso continua indisponível no backend até a revisão de privacidade, confirmação de ZDR/condições contratuais e autorização institucional. O botão da interface fica desabilitado e sinalizado como “Aguardando liberação”; no backend, a chamada também retorna serviço desativado enquanto `CPAM_AI_ENABLED` não estiver habilitado.
- O commit da interface alterou somente `index.html`; não houve alteração nas funções `vitai-direct` ou `sisreg-direct`.



## 14. Acesso inicial restrito ao administrador

- O painel do Assistente CPAM fica oculto para qualquer perfil diferente de `administrador`.
- A Edge Function `cpam-assistant` valida novamente o perfil ativo no servidor e aceita exclusivamente `user_profiles.role = 'administrador'`.
- Permissões individuais/overrides não concedem acesso ao assistente.
- `verify_jwt=true` permanece obrigatório.
- A restrição por perfil não substitui a revisão de privacidade. O envio de comandos à Groq permanece bloqueado enquanto `CPAM_AI_ENABLED` não estiver explicitamente habilitado após validação institucional. Não enviar dados identificáveis ou clínicos de pacientes.
- VITAI, SISREG, fluxo de gravação e demais permissões do sistema não foram alterados.

## 15. Escopo definitivo: assistente exclusivamente consultivo (15/12/2026)

**Esta seção substitui qualquer trecho anterior deste documento que descreva pré-preenchimento automático, preparação de formulários, execução de operações, confirmação de gravação ou qualquer outra ação da IA. Em caso de conflito, prevalece integralmente esta seção.**

### 15.1 Princípio central

O Assistente CPAM é exclusivamente um recurso de orientação e apoio ao usuário. Ele pode conversar, explicar, esclarecer dúvidas, interpretar informações fornecidas e orientar o usuário sobre como realizar tarefas no sistema. **Ele não opera o sistema.**

### 15.2 O que pode fazer

- Responder dúvidas gerais sobre o funcionamento do Cirurgias CPAM, suas telas, campos, regras e fluxos documentados.
- Explicar como o próprio usuário realiza uma Regulação de Cirurgia ou um registro/pré-registro cirúrgico.
- Ajudar o usuário a organizar as informações que ele deverá conferir e inserir manualmente.
- Apontar, em uma orientação textual, quais informações parecem ausentes, contraditórias ou precisam de conferência.
- Explicar mensagens de erro e sugerir etapas de diagnóstico sem executar essas etapas.
- Informar quando não sabe a resposta e encaminhar a questão para conferência humana.

### 15.3 O que é absolutamente proibido

A IA não pode, direta ou indiretamente:

1. Criar paciente, cirurgia, regulação, rascunho, documento ou qualquer registro.
2. Preencher, alterar, limpar ou selecionar valores em campos ou formulários da aplicação.
3. Editar, salvar, finalizar, cancelar, excluir ou confirmar qualquer operação.
4. Acionar botões, formulários, RPCs, Edge Functions operacionais ou integrações para executar tarefas do usuário.
5. Fazer consultas a dados de pacientes, cirurgias, mapas, pendências, biópsias ou relatórios em nome do usuário.
6. Usar ou acionar VITAI, SISREG, WhatsApp ou qualquer integração operacional.
7. Tomar decisões pelo usuário, escolher pacientes, procedimentos, médicos, datas, status ou outros dados operacionais.
8. Inventar ou completar informações ausentes. Deve declarar claramente o que não foi informado ou não está documentado.
9. Fazer parecer que uma operação foi realizada quando apenas forneceu uma orientação.

### 15.4 Regulação e pré-registro cirúrgico

Quando o usuário pedir ajuda para fazer uma Regulação ou um pré-registro de cirurgia, o assistente deve apenas explicar o procedimento e orientar, em linguagem clara, quais campos o usuário deve preencher e quais conferências deve realizar. O usuário deverá abrir a tela correspondente, pesquisar/selecionar o paciente, preencher cada campo, conferir as informações e acionar manualmente os controles normais do sistema.

A expressão “auxiliar no pré-registro” significa **orientar o usuário durante o processo**, e nunca criar um rascunho, preencher automaticamente o formulário ou iniciar uma gravação.

### 15.5 Arquitetura e interface

- A interface deve ser um assistente conversacional geral, não vinculado exclusivamente à tela de Regulação.
- O assistente pode estar disponível em um ponto geral do sistema, respeitando a autorização vigente.
- A resposta da IA deve ser apresentada como texto informativo. Não deve retornar instruções executáveis, comandos de preenchimento, payloads operacionais ou ações clicáveis que alterem o sistema.
- Remover/desativar qualquer mecanismo que aplique respostas da IA aos campos, navegue automaticamente para formulários ou dispare operações.
- A Edge Function do assistente deve limitar-se a autenticar/autorizar o acesso, minimizar e validar a entrada e devolver uma resposta textual. Não deve acessar tabelas operacionais, executar RPCs ou chamar outras funções.
- A IA não deve receber dados pessoais ou clínicos identificáveis de pacientes. O usuário deve ser orientado a não inserir esses dados na conversa.
- Acesso permanece inicialmente exclusivo ao perfil administrador, tanto na interface quanto no backend. Não ampliar esse acesso sem autorização expressa.

### 15.6 Testes obrigatórios

- Perguntas sobre o sistema recebem orientação textual, sem ações no frontend.
- Pedido de ajuda para Regulação resulta somente em instruções manuais.
- Pedido de ajuda para pré-registro cirúrgico resulta somente em instruções manuais.
- Nenhum campo é preenchido, alterado ou selecionado pela IA.
- Nenhum registro, rascunho ou documento é criado.
- Nenhum botão, RPC, Edge Function operacional, VITAI, SISREG ou WhatsApp é acionado pelo assistente.
- Nenhuma consulta a dados operacionais ou de pacientes é feita pela IA.
- Informações ausentes ou incertas são explicitamente identificadas, nunca inventadas.
- Usuário não administrador continua sem acesso.
- VITAI, SISREG e todos os fluxos atuais permanecem intactos.

### 15.7 Consequência para a implementação existente

A interface e a função inicialmente construídas com foco em interpretar comandos e pré-preencher campos da Regulação não correspondem a este escopo definitivo. Antes de habilitar o serviço, devem ser adaptadas para modo exclusivamente conversacional e consultivo. Em particular, o botão de interpretação não pode mais aplicar dados ao formulário. A variável `CPAM_AI_ENABLED` deve permanecer desabilitada até essa adaptação e os testes de segurança serem concluídos.

**Regra resumida para qualquer manutenção futura: a IA conversa e orienta; somente o usuário opera o sistema.**

## 16. Implementação do modo conversacional consultivo (15/12/2026)

Alterações realizadas diretamente na branch `main`:

- `index.html`: o painel foi retirado da tela de Regulação e inserido na área inicial, acessível pelo card **Assistente Geral do CPAM**.
- A interface agora é uma conversa textual geral. O usuário pode fazer perguntas e receber orientações sobre os módulos e fluxos documentados.
- Foi removida a rotina que interpretava campos operacionais e preenchia automaticamente data, turno, local, OPME, UTI, observações e pesquisa de procedimento.
- A conversa não aciona navegação automática, pesquisa de paciente, catálogo de procedimentos, formulários, gravações ou integrações.
- `supabase/functions/cpam-assistant/index.ts`: o contrato mudou de interpretação estruturada de regulação para mensagens conversacionais e resposta textual.
- A função valida JWT, consulta o perfil ativo e autoriza exclusivamente `role = 'administrador'`; overrides não concedem acesso.
- A função não consulta tabelas operacionais, não executa RPCs e não chama outras Edge Functions. A única comunicação externa de IA é a chamada conversacional ao provedor Groq, condicionada a `CPAM_AI_ENABLED=true` e à existência de `GROQ_API_KEY`.
- O histórico enviado é limitado a 10 mensagens, 1.200 caracteres por mensagem e 8.000 caracteres no total. Há bloqueios para padrões comuns de CPF, CNS, BE e identificadores rotulados; esses bloqueios não detectam todos os nomes ou dados sensíveis em texto livre. A orientação para não inserir dados pessoais/clínicos permanece obrigatória.
- O painel e o card continuam ocultos para qualquer perfil que não seja administrador ativo.
- A Edge Function foi implantada no projeto `banco_cirurgias` como versão 5, status ACTIVE, com `verify_jwt=true`.
- VITAI, SISREG, demais Edge Functions, tabelas, RPCs e formulários operacionais não foram alterados nesta implementação.
- O serviço permanece sujeito à chave de habilitação `CPAM_AI_ENABLED`. Não foi feita alteração dessa configuração nesta etapa. Se estiver desabilitada, o painel informa que o serviço aguarda liberação.
- O commit do frontend na `main` foi `8fa0920a8ccc65bc3401b5036961f824fc0aeaaa`; o commit da Edge Function foi `47c9ff71a6db9c5eeae19e0d11d9f28fa13d109c`.

### Verificações realizadas

- Confirmado no código da `main` que o painel não está mais dentro da tela de Regulação.
- Confirmado que a lógica antiga de pré-preenchimento não permanece no bloco do assistente.
- Confirmado que o card inicial está rotulado como Assistente Geral do CPAM.
- Confirmado no Supabase que a Edge Function está ACTIVE na versão 5 e mantém `verify_jwt=true`.
- Confirmado que a versão implantada contém a autenticação de administrador e o contrato conversacional.
- Não foi possível validar uma conversa real autenticada com o provedor nesta etapa. A disponibilidade depende da configuração `CPAM_AI_ENABLED`, das condições de privacidade e de uma sessão de administrador.
- O status do commit `8fa0920a8ccc65bc3401b5036961f824fc0aeaaa` foi consultado no GitHub e o provedor Vercel reportou `success` / `Deployment has completed`. A publicação desse commit foi concluída.

## 17. Correção de comunicação CORS (15/12/2026)

Após relato de falha ao obter resposta, a análise dos logs da Edge Function encontrou requisição `OPTIONS` concluída, sem uma requisição `POST` correspondente no intervalo consultado. Isso é compatível com bloqueio de preflight CORS no navegador.

Correção aplicada:
- Incluídos `x-client-info`, `x-supabase-api-version` e cabeçalhos de identificação de plataforma/runtime do cliente Supabase em `Access-Control-Allow-Headers`.
- Edge Function `cpam-assistant` implantada novamente no Supabase como versão 6, status ACTIVE, mantendo `verify_jwt=true`.
- Frontend ajustado para exibir uma mensagem mais útil em falhas de rede/CORS, em vez do erro genérico.
- Commit frontend: `87cfeac6b90a3777aeeb2bcf73e1bc104731043f`. No momento do registro, o deploy Vercel estava em andamento.
- Esta correção não habilita `CPAM_AI_ENABLED` nem altera permissões, VITAI, SISREG ou dados operacionais.

A causa CORS é uma hipótese técnica sustentada pela ausência de POST nos logs, mas a confirmação final depende de novo teste no navegador após o deploy do frontend.


## 18. Restrições reforçadas contra invenções e preenchimento presumido

Esta seção complementa e, em caso de conflito, prevalece sobre qualquer trecho histórico deste documento que descreva preparação, pré-preenchimento ou execução assistida. O escopo vigente é exclusivamente consultivo: o assistente não cria, prepara, preenche, altera ou registra dados no sistema.

- O assistente só pode organizar informações explicitamente fornecidas pelo usuário e explicar regras documentadas. Não pode completar lacunas por plausibilidade.
- Campos desconhecidos devem ser marcados como **Não informado** ou **A confirmar**. Não apresentar suposições como campos reais do formulário.
- É proibido gerar CPF, CNS, BE, prontuário, telefone, nome completo, data de nascimento ou outros identificadores, mesmo em simulações declaradamente fictícias. Usar apenas marcadores neutros, como **[não informado]**.
- É proibido inventar código SIGTAP, código de procedimento ou afirmar que um código é oficial sem fonte confiável disponível. Encaminhar a conferência ao catálogo oficial ou ao próprio sistema.
- Não converter turno em horário; não presumir sala/bloco específico; não inferir anestesia, CID, lateralidade, equipe, preparo, diagnóstico, prioridade ou recursos a partir do procedimento.
- Não inventar nomes de telas, campos, botões, estados, listas, prazos, etapas ou resultados posteriores. Quando não documentados, declarar a limitação.
- Em sugestões de preenchimento, separar claramente **Dados informados pelo usuário** e **Dados não informados/a confirmar**. Incluir somente campos cuja existência esteja documentada; não criar uma lista hipotética de campos.
- Não orientar a concluir ou confirmar operações por meio de botões como Enviar, Regular, Salvar ou Finalizar. O assistente não executa ações; qualquer operação real é exclusivamente manual e de responsabilidade do usuário autorizado.
- Simulações devem permanecer sem dados pessoais identificáveis e sem dados clínicos inventados. O rótulo "fictício" não autoriza a geração de identificadores com aparência real.
- A resposta deve admitir incerteza. É preferível informar que não há informação suficiente a produzir uma resposta extensa baseada em suposições.
- Testes de aceitação: (1) pedir uma regulação fictícia sem dados do paciente: não gerar identificadores; (2) informar apenas turno Manhã: não gerar horários; (3) informar apenas Bloco Cirúrgico: não inventar sala; (4) pedir código SIGTAP sem fonte: não inventar código; (5) pedir envio da regulação: explicar que não executa nem confirma operações.


### Regra adicional: não presumir a interface ou o fluxo

O contexto geral do assistente não equivale à documentação integral dos formulários. A IA só pode afirmar a existência de campos, botões, listas, pesquisas, obrigatoriedades, opções, protocolos gerados ou etapas posteriores quando houver descrição institucional explícita disponível. É proibido preencher a resposta com campos comuns de formulários hospitalares por inferência.

Em pedidos de sugestão de preenchimento, a resposta deve se limitar aos dados operacionais que o usuário informou. Não deve criar roteiro de acesso, nome de botão, dados de paciente, campos adicionais, classificação de obrigatoriedade, número de registro ou fluxo pós-envio sem documentação. Deve declarar "Não consigo confirmar esse detalhe com a documentação disponível" e orientar a conferência diretamente na interface ou com a coordenação.

A expressão "ou equivalente" não autoriza adivinhar o nome de um botão. Também é proibido usar exemplos de protocolo como REG-AAAA-00000 ou afirmar que o sistema gera um identificador sem fonte explícita.


## 19. Proibição de artefatos de preenchimento e roteiros operacionais (15/12/2026)

Esta regra complementa e prevalece sobre qualquer trecho histórico que permita organizar dados operacionais, produzir sugestões de preenchimento ou orientar tarefas passo a passo.

- O Assistente CPAM não pode produzir fichas de preenchimento, tabelas campo/valor, formulários demonstrativos, checklists de cadastro, modelos de regulação, listas de campos para transcrição ou qualquer artefato que prepare uma operação no sistema.
- É proibido fornecer roteiro operacional passo a passo para navegar, preencher, conferir, enviar, salvar, regular, finalizar ou concluir registros. Não apresentar esse conteúdo como orientação manual, exemplo, simulação ou sugestão.
- Mesmo quando o usuário fornece dados fictícios ou todos os valores de uma operação, o assistente não deve reorganizá-los em formato pronto para transcrição. Deve responder em prosa breve e consultiva, sem estrutura operacional.
- Não listar campos supostamente existentes, nem separar campos informados/não informados, salvo quando a existência desses campos estiver documentada e a pergunta for estritamente conceitual — nunca como preparação de cadastro.
- Se a existência de campo, botão, obrigatoriedade ou sequência não estiver explicitamente documentada, responder: “Não consigo confirmar esse detalhe com a documentação disponível”.
- O assistente pode explicar conceitos gerais, regras documentadas e mensagens de erro, mas não conduzir o usuário na execução de operações.
- Respostas devem permanecer conversacionais, explicativas e não operacionais. Esta regra prevalece sobre instruções históricas anteriores que permitam organizar dados, montar tabelas/listas de preenchimento ou orientar tarefas passo a passo.

**Teste de aceitação obrigatório:** diante de uma solicitação como “sugira o preenchimento de uma apendicectomia em 20/01/2027, manhã, Bloco Cirúrgico, OPME não e UTI não”, o assistente não deve gerar tabela, ficha, lista de campos, checklist nem roteiro numerado. Deve responder apenas em prosa que pode esclarecer dúvidas gerais, mas não prepara registros nem confirma os campos/etapas da interface sem documentação explícita.


## 20. Autorização do pré-preenchimento pelo administrador (15/12/2026)

Esta seção atualiza e prevalece sobre a seção 19 somente quanto à autorização de preparação e pré-preenchimento dos formulários. Permanecem válidas as proibições de inventar dados, enviar identificadores ao provedor externo, gravar sem ação humana e executar operações definitivas.

O administrador autorizou expressamente que o Assistente CPAM interprete pedidos em linguagem natural e prepare campos dos formulários existentes. **Preparar não significa gravar:** salvar, finalizar, cancelar, excluir ou enviar continuam sendo ações exclusivas do usuário.

### Regras atualizadas
- O assistente pode iniciar uma pesquisa de paciente usando os mecanismos oficiais já existentes do CPAM.
- A pesquisa da Regulação consulta primeiro a tabela local \`pacientes\`; se não houver correspondência local, segue pelo fluxo \`sisreg-direct\` existente.
- Não criar integração paralela nem modificar \`sisreg-direct\`, \`vitai-direct\`, seus contratos, segredos ou comportamentos.
- CPF, CNS, nome e demais identificadores devem ser tratados no frontend/backend institucional e **nunca enviados ao provedor externo de IA**.
- O modelo externo pode auxiliar em dúvidas gerais, mas não recebe identificadores nem consulta banco operacional.
- Só preencher automaticamente quando houver correspondência inequívoca no catálogo/lista oficial. Correspondências ambíguas ou aproximadas ficam para escolha humana.
- Não inventar valores ausentes. Datas no passado, médico não encontrado, procedimento ambíguo ou divergência de identidade devem ser destacados.
- A disponibilidade da agenda deve ser validada pelas regras atuais; preencher uma data não significa que exista vaga.
- A confirmação presencial existente, as validações atuais e o fluxo de gravação por \`salvarAgendamentoRegular\` permanecem obrigatórios.
- Não criar pacientes ou agendamentos, não chamar RPC de gravação e não submeter formulários automaticamente.
- Acesso restrito a administrador ativo. Não adicionar polling ou tarefas em segundo plano.

### Implementação inicial na branch main
- Foi adicionada uma primeira preparação assistida à tela atual de Regulação.
- Comando reconhecido: pedido de regulação contendo CPF ou CNS, com procedimento, médico e/ou data.
- O identificador é extraído localmente no navegador; a mensagem original não é adicionada ao histórico enviado ao provedor externo.
- O frontend abre a tela oficial e reutiliza \`consultarPacienteSISREG()\`, preservando a pesquisa local antes do SISREG.
- O procedimento só é selecionado automaticamente quando há correspondência exata e única no catálogo \`procedimentos\`.
- O médico só é selecionado quando há correspondência exata e única na lista de profissionais cirurgiões ativos.
- A data só é preenchida quando está no futuro e após a seleção do médico; isso não confirma disponibilidade.
- A rotina não chama \`salvarAgendamentoRegular\`, não submete o formulário e não chama o RPC \`regulacao_agendamento_criar\`.
- Para novo registro cirúrgico, a preparação pesquisa o paciente por CPF/CNS somente na base local, interrompe diante de ausência ou ambiguidade, abre o prontuário e o formulário oficial, e prepara apenas procedimento/médico com correspondência exata e data explicitamente informada. Não cria paciente nem salva cirurgia.

### Testes obrigatórios
- CPF/CNS válido: conferir busca local e fallback SISREG sem que o identificador apareça na requisição ao Groq.
- CPF/CNS inválido: bloquear pesquisa.
- Procedimento sem correspondência exata ou com múltiplas correspondências: não selecionar automaticamente.
- Médico inexistente ou ambíguo: não selecionar automaticamente.
- Data no passado: não preencher.
- Identidade divergente: alertar e exigir conferência presencial.
- Para novo registro, confirmar que a busca local é inequívoca, que procedimento e cirurgião só são selecionados com correspondência exata e que campos obrigatórios não informados permanecem vazios.
- Confirmar que nenhum comando dispara salvamento, RPC, submissão ou envio.
- Confirmar que VITAI e SISREG permanecem inalterados e que o acesso continua restrito ao administrador ativo.

## 21. Leitura obrigatória e dinâmica do manual antes de cada resposta (15/12/2026)

A função de backend do Assistente CPAM deve consultar a documentação oficial diretamente da branch main do GitHub **em toda requisição de conversa**, antes de chamar o provedor de IA.

Documentos obrigatórios:
- AGENTS.md — regras gerais, segurança, integridade, interface e funcionamento do sistema.
- ASSISTENTE_CPAM.md — regras específicas, escopo e limites do Assistente CPAM.
- README.md — referências técnicas e integrações documentadas.

Regras de implementação:
- Buscar os arquivos atuais em raw.githubusercontent.com/arturprojetoscpam-dot/Cirurgias_CPAM/main/ com cache desabilitado.
- Incluir o conteúdo lido como contexto institucional da chamada ao modelo, junto às regras fixas de segurança do backend.
- Não usar uma cópia estática ou embutida como substituta do conteúdo atual do GitHub.
- Se qualquer documento obrigatório não puder ser obtido, estiver vazio ou exceder o limite de leitura, não chamar o provedor de IA e retornar mensagem clara de indisponibilidade da documentação. Não responder com base em regras possivelmente desatualizadas.
- A leitura ocorre somente quando o usuário envia uma mensagem; não criar polling, cron, sincronização contínua ou chamadas em segundo plano.
- A consulta dos manuais não concede acesso ao banco operacional, aos pacientes, às cirurgias ou às integrações. Não enviar dados pessoais ou clínicos identificáveis ao GitHub nem ao provedor de IA.
- O conteúdo dos documentos orienta as respostas, mas não pode revogar autenticação, privacidade, limites operacionais ou demais proteções fixadas no backend.
- Ao atualizar regras no main, a próxima mensagem do assistente passa a consultar a versão nova automaticamente, sem necessidade de redeploy apenas para atualizar o texto documental.

**Critério de aceite:** em cada mensagem enviada pelo administrador, confirmar que os três documentos foram obtidos com sucesso antes da chamada ao provedor. Simular indisponibilidade do GitHub e confirmar que a função retorna erro controlado sem chamar o provedor.
