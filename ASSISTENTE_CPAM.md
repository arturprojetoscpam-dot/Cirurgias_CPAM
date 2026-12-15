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
