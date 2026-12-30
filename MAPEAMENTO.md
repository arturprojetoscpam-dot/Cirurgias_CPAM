# MAPEAMENTO — Guia de reorganização segura do Cirurgias_CPAM

> **Documento de trabalho e roteiro obrigatório para o assistente.**
> O responsável pelo sistema (Artur) solicitará cada avanço. Executar somente a etapa explicitamente solicitada, atualizar este documento ao concluí-la e parar para apresentar os resultados.

## 1. Objetivo

Mapear e, futuramente, reorganizar gradualmente a arquitetura do Cirurgias_CPAM para reduzir efeitos colaterais entre telas, sem interromper o sistema nem alterar regras clínicas, administrativas ou fluxos já aprovados.

A meta não é apenas mudar nomes ou pastas: é identificar e reduzir dependências indevidas entre CSS, JavaScript, estado global, navegação e componentes compartilhados.

## 2. Regras obrigatórias de execução

1. **Avançar sob comando:** não iniciar a etapa seguinte até Artur pedir expressamente.
2. **Separar análise de implementação:** etapas de mapeamento não autorizam edição de código funcional.
3. **Escopo mínimo:** alterar somente o que estiver autorizado para a etapa atual.
4. **Preservar produção:** não fazer deploy, publicar ou modificar a produção sem autorização explícita.
5. **Branch:** conferir branch, commit e estado remoto antes de qualquer escrita. Respeitar a preferência do responsável pela `main`; se a mudança puder disparar publicação ou houver risco não esclarecido, explicar antes e pedir autorização.
6. **Sem migração tecnológica por iniciativa própria:** não converter o projeto para React, Vite, TypeScript ou outra arquitetura sem decisão explícita.
7. **Não remover arquivos históricos** nem versões de bundles sem comprovar seu uso e obter autorização.
8. **Não alterar banco, migrations, RLS, Edge Functions, integrações VITAI/SISREG ou dados** como parte de uma reorganização de frontend, salvo solicitação específica.
9. **Não presumir dependências:** confirmar referências, ordem de carregamento, chamadas, eventos e pontos de entrada no código.
10. **Dados sensíveis:** nunca copiar dados reais de pacientes para exemplos, documentação, logs ou testes.
11. **Transparência:** distinguir análise estática, teste executado, commit, deploy e validação real no navegador. Nunca declarar uma etapa testada se não foi.
12. **Atualizar este arquivo:** registrar o que foi analisado, evidências, arquivos envolvidos, riscos, decisões, pendências e próximo passo. Não marcar como concluído o que estiver apenas parcialmente inspecionado.

## 3. Estado inicial conhecido

Referência consultada na branch `main` em 2026-12-24:

- Repositório: `arturprojetoscpam-dot/Cirurgias_CPAM`
- Commit-base observado: `c7072e3412b46504624144ada896fea50b6f66ec`
- Arquivo central HTML: `index.html`
- Bundle principal referenciado pelo HTML: `/assets/app-main.20261216.v6.js`
- Há módulos JavaScript/CSS separados na raiz e recursos em `assets/`, `styles/`, `docs/` e `supabase/`.
- O HTML carrega diretamente o CSS compilado do Tailwind e o bundle principal.
- Foram observadas várias versões históricas do bundle principal. Não excluir nem renomear sem rastrear referências e histórico.
- O projeto possui `AGENTS.md`, que deve ser lido e respeitado antes de qualquer intervenção.

**Atenção:** esses dados são um retrato inicial, não um inventário completo. Revalidar branch, commit, árvore e referências antes de cada etapa técnica.

## 4. Etapas do trabalho

### Etapa 0 — Preparação e reconhecimento inicial

**Objetivo:** confirmar repositório, branch, arquivos centrais e regras do projeto.

Checklist:
- [x] Confirmar repositório e branch `main`.
- [x] Consultar o `AGENTS.md`.
- [x] Identificar o HTML de entrada e o bundle principal referenciado.
- [x] Registrar o commit-base observado.
- [ ] Registrar inventário completo e atualizado de arquivos por função.

**Situação:** reconhecimento inicial realizado. Inventário estrutural registrado na seção de execução de 2026-12-24.

### Etapa 1 — Inventário estrutural completo

**Objetivo:** produzir um mapa fiel da estrutura existente, sem editar arquivos funcionais.

Investigar:
- Pastas e arquivos, agrupados por responsabilidade.
- Arquivos efetivamente referenciados pelo `index.html`.
- Scripts, folhas de estilo, HTMLs auxiliares e recursos carregados sob demanda.
- Bundles atuais e históricos, com suas referências.
- Configuração de build, publicação e cache, sem modificá-la.

**Entregável:** árvore comentada do repositório, distinguindo arquivos ativos, históricos, auxiliares e ainda não classificados.

**Situação:** concluída por análise estática em 2026-12-24. Ver registro detalhado ao final deste documento.

### Etapa 2 — Mapa de inicialização, rotas e navegação

**Objetivo:** entender como o sistema inicia e como cada tela é aberta.

Investigar:
- Ponto de entrada e ordem de carregamento dos scripts.
- Inicialização da aplicação e autenticação.
- Mecanismo de rotas e tratamento de URL direta, histórico e retorno.
- Carregamento sob demanda e montagem/desmontagem de telas.
- Eventos globais e dependências da navegação.

**Entregável:** diagrama textual do ciclo de inicialização e tabela de rotas/telas com seus pontos de entrada.

**Situação:** concluída por análise estática em 2026-12-24. Ver registro detalhado ao final deste documento.

### Etapa 3 — Mapa de JavaScript e estado compartilhado

**Objetivo:** identificar acoplamento entre módulos antes de separar qualquer código.

Investigar:
- Funções globais e onde são declaradas/consumidas.
- Variáveis de estado globais e objetos de contexto do paciente/usuário.
- Eventos, callbacks, listeners e temporizadores.
- Dependências entre prontuário e suas abas.
- Chamadas a Supabase, VITAI, SISREG e Edge Functions, apenas para documentar seus pontos de integração.
- Ordem de execução e dependências implícitas.

**Entregável:** matriz módulo → funções/estados que fornece → funções/estados de que depende → risco de separação.

### Etapa 4 — Mapa de CSS e identidade visual

**Objetivo:** localizar regras que podem afetar mais de uma tela.

Investigar:
- Estilos globais e seletores genéricos.
- CSS inline no HTML, arquivos CSS externos e CSS compilado.
- Classes reutilizadas em diferentes módulos.
- Media queries, z-index, overlays, modais, impressão e regras responsivas.
- Tokens institucionais versus ajustes específicos de cada tela.

**Entregável:** inventário de CSS global, compartilhado e isolável, com exemplos de possíveis colisões e prioridade de correção.

### Etapa 5 — Mapa de componentes e contratos compartilhados

**Objetivo:** identificar o que deve continuar compartilhado e o que deve ser independente.

Investigar:
- Cabeçalhos, botões, campos, modais, autocomplete, tabelas e identificação de paciente.
- Diferenças de comportamento entre usos do mesmo componente.
- Contratos de entrada/saída e variantes necessárias.
- Componentes que parecem compartilhados, mas possuem responsabilidades diferentes.

**Entregável:** catálogo de componentes com proposta de manter, criar variante, separar ou investigar mais.

**Situação:** concluída por análise estática em 2026-12-24. Ver registro detalhado na seção 8.5.

### Etapa 6 — Matriz de risco e arquitetura-alvo

**Objetivo:** consolidar os mapas em um plano de reorganização executável.

Classificar cada ação:
- Risco baixo, médio ou alto.
- Arquivos envolvidos.
- Dependências que precisam permanecer.
- Testes necessários.
- Possibilidade de impacto em outras telas.
- Estratégia de reversão.

**Entregável:** arquitetura-alvo e sequência de mudanças pequenas, cada uma com escopo e critérios de aceite. Nenhuma implementação é autorizada automaticamente por esta etapa.

### Etapa 7 — Linha de base de validação

**Objetivo:** definir como comprovar que o comportamento atual foi preservado.

Preparar:
- Lista de rotas e telas críticas.
- Cenários de abertura, atualização, retorno e navegação rápida.
- Cenários de criação, edição, salvamento e reabertura, sem usar dados reais.
- Verificações de permissões e integridade.
- Verificações de impressão/PDF.
- Matriz desktop/mobile e telas vizinhas.
- Testes automatizados possíveis e verificações manuais necessárias.

**Entregável:** checklist de regressão aprovado antes de qualquer refatoração funcional.

### Etapa 8 — Reorganização incremental (somente com autorização específica)

**Objetivo:** executar o plano aprovado em mudanças pequenas e reversíveis.

Regras:
- Uma área ou módulo por vez.
- Primeiro preservar comportamento; não combinar refatoração com mudança de regra ou redesign.
- Fazer diff pequeno e revisar todas as referências.
- Executar verificações de sintaxe, imports, eventos, rotas e testes disponíveis.
- Validar o módulo alterado e pelo menos suas telas vizinhas.
- Parar se aparecer regressão ou incerteza relevante.
- Só criar commit/publicar quando isso estiver explicitamente autorizado.
- Após cada entrega, registrar resultado e aguardar o próximo comando.

## 5. Modelo obrigatório de registro ao concluir cada etapa

Adicionar uma seção datada com:

- **Etapa:**
- **Escopo analisado:**
- **Arquivos e referências consultados:**
- **Descobertas confirmadas:**
- **Hipóteses ainda não confirmadas:**
- **Riscos identificados:**
- **O que não foi feito:**
- **Testes/verificações executados e resultado:**
- **Pendências:**
- **Próxima etapa sugerida:**

## 6. Critérios para avançar

Uma etapa só pode ser marcada como concluída quando:
- O escopo previsto foi coberto ou as limitações foram explicitadas.
- As conclusões estão sustentadas por referências verificáveis no repositório.
- Riscos e dependências relevantes foram registrados.
- O entregável da etapa foi apresentado a Artur.
- Artur solicitou o avanço para a etapa seguinte.

## 7. Próximo passo

**Próxima etapa sugerida: Etapa 7 — Linha de base de validação.**

A Etapa 6 consolidou os riscos, os contratos a preservar e a arquitetura-alvo incremental. A Etapa 7 deverá definir os cenários e critérios de regressão antes de qualquer reorganização funcional. Iniciar somente mediante solicitação expressa de Artur.


---

## 8. Registros de execução

### 8.1. Etapa 1 — Inventário estrutural completo (2026-12-24)

- **Etapa:** 1 — concluída por análise estática.
- **Escopo analisado:** árvore completa da branch `main`, arquivos centrais, configuração de build/publicação/cache, módulos separados, funções Supabase e migrations.
- **Arquivos e referências consultados:** árvore Git recursiva; `index.html`; `assets/app-main.20261216.v6.js`; `AGENTS.md`; `README.md`; `package.json`; `vercel.json`; `tailwind.config.cjs`; workflow `.github/workflows/tailwind-preview.yml`; `integracao-timed-local/README.md`; arquivos de módulos e árvore `supabase/`.
- **Referência Git consultada:** `main`, HEAD `d6ee2268e8c8c8357cd19a792536382be6d53928` antes deste registro documental.
- **Descobertas confirmadas:**
  - Árvore com 126 entradas: 14 diretórios e 112 arquivos.
  - `index.html` com 1.024.147 caracteres; bundle principal `assets/app-main.20261216.v6.js` com 792.787 caracteres.
  - O HTML referencia o bundle v6 e `/assets/tailwind.generated.css`; o CSS Tailwind é gerado no build.
  - Existem sete módulos JavaScript clínicos separados, quatro folhas CSS clínicas carregadas pelo mecanismo de módulos e cinco Edge Functions.
  - A pasta `supabase/migrations/` contém 53 migrations.
  - Foram confirmados dois pares de blobs idênticos: `SUS.png`/`SUSlogo.png` e `assets/app-main.20261216.js`/`assets/app-main.20261216.v2.js`.
  - `vercel.json` define rewrite geral para `index.html`, build por npm e cache imutável explícito para bundles v2 e v3. A entrada HTML atual referencia v6.
- **Hipóteses ainda não confirmadas:** alguns modelos HTML, imagens e bundles históricos podem ser utilizados por fluxos indiretos. Não foram classificados como descartáveis.
- **Riscos identificados:** concentração de HTML/CSS/JS em `index.html`; bundle principal extenso; módulos carregados por mecanismo compartilhado; múltiplas versões históricas e regras de cache não alinhadas nominalmente com o bundle atual.
- **O que não foi feito:** nenhuma alteração em código, configuração, banco, migrations, Edge Functions ou recursos; nenhum arquivo removido ou renomeado; nenhum build, teste de navegador ou deploy.
- **Testes/verificações executados e resultado:** leitura da árvore Git e dos arquivos. Análise estática apenas; não houve execução da aplicação.
- **Pendências:** rastrear referências indiretas e confirmar a utilização real de recursos ainda não classificados nas etapas específicas.
- **Próxima etapa sugerida:** Etapa 2 — mapa de inicialização, rotas e navegação.

### 8.2. Etapa 2 — Mapa de inicialização, rotas e navegação (2026-12-24)

- **Etapa:** 2 — concluída por análise estática.
- **Escopo analisado:** ordem de scripts no HTML, bootstrap do bundle, restauração de sessão, validação de perfil, resolução de rotas, histórico do navegador, navegação entre seções e carregamento de módulos clínicos.
- **Arquivos e referências consultados:** `index.html` (cabeçalho, blocos de scripts e permissões individuais); `assets/app-main.20261216.v6.js` (bootstrap, `ativarSessao`, `mostrarLogin`, `cpamCarregarModulosClinicos`, `definirRota`, `resolverRotaAtual`, `navegarSistema`); `vercel.json`; `AGENTS.md` (carregamento sob demanda e protocolo de rotas).
- **Descobertas confirmadas — ciclo de inicialização:**
  1. O navegador recebe `index.html`; o Vercel reescreve caminhos não atendidos por arquivos para a entrada HTML.
  2. O HTML carrega Tailwind compilado, o cliente Supabase JS externo e, em seguida, os blocos de script na ordem declarada.
  3. O bundle principal v6 é carregado antes de seis blocos inline subsequentes; esses blocos também declaram funções e estado global, inclusive dados da Regulação e permissões individuais.
  4. No evento `DOMContentLoaded`, o bundle registra `onAuthStateChange`, trata eventos de sessão, recuperação de senha e logout, e chama `supabaseClient.auth.getSession()` para restaurar a sessão inicial.
  5. As rotas públicas `/cadastro` e `/cadastro/confirmado` são exibidas antes da conclusão da consulta da sessão. Tokens de definição de senha e recuperação têm tratamento próprio.
  6. Para sessão autenticada, `ativarSessao` consulta `user_profiles`, verifica perfil ativo, carrega acesso Gastro e permissões individuais, prepara o shell e então chama `resolverRotaAtual()`.
  7. Sem sessão válida, o fluxo mostra o login. O callback de autenticação também reage a login, recuperação de senha e logout.
- **Descobertas confirmadas — roteamento e histórico:**
  - `caminhoAtual()` utiliza `location.pathname`; remove a barra final, exceto na raiz.
  - `definirRota()` utiliza `history.pushState` ou `history.replaceState`, mantendo metadados como rota anterior.
  - `resolverRotaAtual()` interpreta a URL e encaminha para `navegarSistema()` ou para fluxos específicos de prontuário, cirurgia, Odontologia, APAC, checklist e Gastro.
  - O evento global `popstate` chama novamente `resolverRotaAtual()`, permitindo tratar Voltar/Avançar do navegador.
  - Não foi encontrado listener `hashchange` no bundle analisado; há apenas tratamento de compatibilidade para um formato legado `#/pacientes/novo`.
  - O `vercel.json` contém rewrite geral para `index.html`, necessário para que rotas internas possam abrir diretamente no servidor.
- **Rotas/telas identificadas — áreas principais:**

| Área | Rotas reconhecidas |
|---|---|
| Autenticação | `/`, `/login`, `/cadastro`, `/cadastro/confirmado` |
| Início | `/inicio` |
| Pesquisa e pacientes | `/pesquisar-paciente`, `/pacientes`, `/pacientes/novo`, `/pacientes/:id`, `/pacientes/:id/editar`, `/pacientes/id/:id`, legado `/prontuariopacientes/:id` |
| Cirurgias e Bloco | `/pacientes-agendados-hoje`, `/mapa-cirurgico`, `/pendencias-bloco`, `/agendamentos-eletivos`, `/cirurgias/:id`, `/cirurgias/:id/editar`, `/cirurgias/:id/finalizacao`, `/cirurgias/:id/confirmacao`, `/cirurgias/:id/checklist` |
| Regulação | `/regular-cirurgia`, `/pacientes-regulados`, `/cirurgias/agendamento/:id`, `/pendenciarespostabloco/:id`, `/pacientes/novo/cirurgia-urgencia`, `/pacientes/id/:id/cirurgias/nova`, `/pacientes/id/:id/cirurgias/nova-urgencia` |
| Biópsias | `/controle-biopsias`, `/cirurgias/:id/laudo-apac` |
| Prontuário clínico | `/pacientes/id/:id/odontologia`, `/pacientes/id/:id/odontologia/imprimir/:registroId`, `/pacientes/id/:id/laudo-apac` |
| Gastroenterologia | `/gastroenterologia`, `/gastroenterologia/pacientes`, `/gastroenterologia/prontuario/:id` |
| Gestão e apoio | `/uti`, `/agenda-procedimentos`, `/cancelamentos`, `/dashboards`, `/auditoria`, `/usuarios`, `/usuarios/novo`, `/vinculos-profissionais`, `/profissionais` |

  **Nota:** a tabela agrupa padrões de rota observados no código; não representa teste funcional de cada URL. Algumas rotas são tratadas por expressões regulares e outras por um mapa de destinos.
- **Descobertas confirmadas — navegação e montagem:**
  - `navegarSistema(destino)` centraliza a troca de seções: oculta um conjunto amplo de seções, revela a seção do destino, aplica verificações de permissão, atualiza o item ativo do menu, fecha a sidebar e restaura ou redefine a rolagem.
  - O mapa `rotasDestino` converte destinos internos em URLs. Acesso Rápido possui caminho próprio: chama a navegação e atualiza o histórico diretamente.
  - A navegação combina controle de rota, visibilidade por classes/estilo inline, permissões e inicialização de dados. Portanto, não é apenas um roteador isolado.
  - A inicialização de algumas telas usa `cpamTelasExecutarUmaVez`, com cache em memória por usuário. Há telas que consultam novamente ao entrar, mesmo quando outras usam inicialização única.
  - O prontuário e as rotas de documentos usam consultas assíncronas; verificadores de rota/request ID são usados em Odontologia e APAC para impedir que uma resposta atrasada renderize conteúdo depois da saída da rota.
- **Carregamento sob demanda confirmado:**
  - `cpamCarregarModulosClinicos()` injeta quatro folhas CSS e carrega sequencialmente sete scripts clínicos, marcando scripts carregados e mantendo uma Promise compartilhada.
  - O caminho observado em `navegarSistema` dispara esse carregamento ao entrar em `controleBiopsias` ou `pendenciasBloco`, se os módulos ainda não estiverem carregados.
  - Rotas específicas de Odontologia, APAC e checklist também garantem a disponibilidade do módulo necessário antes de abrir a funcionalidade.
  - O código documenta a regra de não bloquear login e Acesso Rápido com módulos clínicos.
- **Permissões e segurança de navegação:**
  - O HTML inline define o catálogo `CPAM_MODULOS_PERMISSAO`, funções de capacidade e overrides individuais.
  - O bundle consulta `cpamModuloPorDestino` e `cpamTemModulo` para validar o destino; também há verificações adicionais por função/perfil e acesso Gastro.
  - A visibilidade do menu não é a única barreira: `navegarSistema` e `resolverRotaAtual` também fazem verificações para destinos restritos.
- **Hipóteses ainda não confirmadas:** a análise estática não comprova a experiência de URL direta, retorno/avanço, recarga, navegação rápida nem ausência de flash de seções no navegador. Também não foi percorrido todo o grafo de chamadas dos scripts inline e módulos.
- **Riscos identificados:**
  1. Alto acoplamento entre `resolverRotaAtual`, `navegarSistema`, `definirRota` e manipulação direta de visibilidade das seções.
  2. Dependência de ordem entre bundle principal e scripts inline globais no HTML.
  3. Estado global e cache de inicialização/rolagem por usuário atravessam telas.
  4. Rotas com carregamentos assíncronos exigem invalidação de tarefas quando o usuário navega para outro destino.
  5. Acesso Rápido atualiza histórico por caminho distinto do roteador principal.
  6. Permissões estão divididas entre perfil, capacidades, overrides individuais, acesso Gastro e verificações no roteador.
- **O que não foi feito:** nenhuma alteração funcional, nenhuma alteração de rotas, listeners, permissões ou carregadores; nenhum acesso a dados de pacientes; nenhum teste no navegador, build ou deploy.
- **Testes/verificações executados e resultado:** leitura estática dos arquivos e extração de referências. Não foram executados testes automatizados nem navegação real.
- **Pendências:** aprofundar na Etapa 3 as variáveis globais, contratos de função, estado do prontuário, eventos, listeners, caches e dependências entre scripts inline e módulos.
- **Próxima etapa sugerida:** Etapa 3 — Mapa de JavaScript e estado compartilhado.



## 8.3. Etapa 3 — Mapa de JavaScript e estado compartilhado

**Situação:** análise estática concluída; nenhuma reorganização de código foi realizada.

### Objetivo desta etapa

Esta etapa procura explicar como o JavaScript do Cirurgias_CPAM mantém as informações necessárias para as telas funcionarem em conjunto. Em termos simples: além de saber quais páginas existem, precisamos entender de onde vêm os dados, onde ficam guardados enquanto o usuário navega e quais funções uma tela utiliza para conversar com outra.

O objetivo é reduzir o risco de que uma futura separação ou reorganização de arquivos provoque perda de contexto, carregamento incorreto, acesso indevido ou falha em uma funcionalidade que hoje depende de outra.

### 1. Visão geral: como o JavaScript está organizado

A análise encontrou três camadas que trabalham em conjunto:

1. **Bundle principal — `assets/app-main.20261216.v6.js`:** concentra autenticação, sessão, navegação, roteamento, controle de telas, carregamento de módulos e diversas funcionalidades do sistema.
2. **Scripts inline do `index.html`:** complementam o bundle com declarações globais, permissões e lógica de áreas como Regulação. Isso significa que parte do comportamento do sistema não está em um arquivo JavaScript externo.
3. **Módulos clínicos carregados sob demanda:** sete arquivos JavaScript são carregados pelo mecanismo `cpamCarregarModulosClinicos()`. Eles não são totalmente independentes: reutilizam dados, funções e serviços que já existem na aplicação principal.

**Por que isso importa:** mover uma função para outro arquivo não é uma operação puramente visual. Antes é necessário identificar quem a chama, quais variáveis ela lê ou altera e em que momento essas dependências já estão disponíveis.

### 2. Estado compartilhado: informações que atravessam telas

O projeto mantém variáveis em escopo global e outras em escopos funcionais. Entre os estados identificados no código estão:

| Variável ou grupo | O que representa | Por que deve ser preservado |
|---|---|---|
| `usuarioAtual` | Usuário autenticado na sessão atual. | É utilizado para identificar quem está operando o sistema e para relacionar ações ao usuário. |
| `perfilAtual` | Perfil carregado de `user_profiles`, incluindo função e situação de acesso. | Participa das decisões de acesso e da apresentação de elementos da interface. |
| `todosRegistros` e `registrosFiltrados` | Coleções de registros utilizadas por telas e filtros. | Alterações na forma de carregar ou limpar essas coleções podem afetar listagens e resultados. |
| `pacienteHistoricoAtual` | Contexto do paciente aberto no prontuário/histórico. | Documentos e telas clínicas podem depender de qual paciente está selecionado. |
| `pacienteModalAtual` | Contexto do paciente em fluxos de modal, cadastro ou edição. | Evita misturar o paciente de uma operação com o de outra. |
| `regularPacienteAtual` | Paciente atualmente selecionado na Regulação. | Sustenta a continuidade do preenchimento e da confirmação na área de Regulação. |
| `agendaEletivaRequestToken` | Controle de requisições da agenda eletiva. | Ajuda a distinguir solicitações e evitar que respostas antigas substituam resultados mais recentes. |
| `sisregConsultaController` e estados relacionados | Controle de uma consulta SISREG em andamento e de sua interface. | Permite cancelar a busca ao sair da tela e restaurar os controles correspondentes. |
| `cpamTelasInicializadas`, `cpamScrollTelas` e estados associados | Cache de inicialização e posição de rolagem das telas. | Mantêm o comportamento de retorno às telas e evitam inicializações repetidas em determinados fluxos. |

A tabela apresenta exemplos relevantes identificados, não um inventário exaustivo de todas as variáveis do repositório.

#### Relação entre usuário, perfil e permissões

O fluxo de sessão observado em `ativarSessao(usuario)`:

1. recebe o usuário autenticado pelo Supabase Auth;
2. consulta o registro correspondente em `user_profiles`;
3. verifica se o perfil existe e está ativo;
4. atribui `usuarioAtual` e `perfilAtual`;
5. atualiza o acesso à Gastroenterologia e carrega permissões individuais;
6. prepara a interface e encaminha para a rota solicitada.

O perfil e as permissões não são a mesma coisa: o perfil informa a função geral do usuário, enquanto outras verificações complementam o acesso a módulos e capacidades. Uma futura reorganização deve preservar essa composição, sem substituir as verificações existentes por simples ocultação de botões.

#### Limpeza de estado ao sair da sessão

Foi identificado que o fluxo de retorno ao login limpa dados e controles como usuário, perfil, registros carregados, cache de telas e controle de sessão. Essa limpeza é importante para evitar que informações de uma sessão permaneçam disponíveis visualmente após logout ou troca de usuário.

**Risco:** alterar a limpeza sem conhecer todos os consumidores pode deixar dados antigos na tela ou apagar um contexto ainda necessário em uma navegação válida.

### 3. Dependências entre o bundle principal e os módulos clínicos

O carregador `cpamCarregarModulosClinicos()`, localizado no bundle principal, é responsável por preparar recursos clínicos:

- injeta quatro folhas de estilo;
- carrega sete scripts em sequência;
- registra os scripts carregados em `window.__cpamScriptsClinicos`;
- mantém uma Promise compartilhada para evitar carregamentos concorrentes duplicados;
- verifica ao final se a função de abertura do módulo APAC foi registrada.

Os sete scripts observados são:

| Arquivo | Área | Observação de integração |
|---|---|---|
| `evolucao-medica.js` | Evolução médica | Integra o prontuário e os serviços compartilhados da aplicação. |
| `checklist-cirurgia-segura.js` | Checklist cirúrgico | É aberto por fluxo próprio de cirurgia e depende da infraestrutura de navegação e dados do sistema. |
| `laudo-internacao.js` | Laudo de internação | Utiliza o contexto clínico e os recursos de documento da aplicação. |
| `laudo-apac.js` | Laudo APAC | Relaciona paciente, cirurgia, permissões e fluxo de emissão do documento. |
| `receituario-medico.js` | Receituário | Integra paciente, profissional e recursos compartilhados do sistema. |
| `controle-biopsias.js` | Controle de biópsias | Integra listagens, navegação, permissões e operações no Supabase. |
| `odontologia.js` | Odontologia | Possui comunicação adicional com formulário carregado em iframe. |

A tabela descreve o papel funcional e as relações identificadas na leitura estática; não deve ser interpretada como contrato completo de cada função exportada.

#### Atenção especial à Odontologia

Foi identificado um mecanismo de comunicação entre a aplicação e o formulário de Odontologia por meio de iframe e mensagens `postMessage`. Esse mecanismo é uma dependência de integração própria. Se o módulo, sua rota ou o formulário forem movidos, será necessário preservar a origem autorizada das mensagens, o formato dos dados trocados e o momento em que o contexto do paciente é disponibilizado.

Não foi realizado teste de ponta a ponta dessa comunicação nesta etapa.

### 4. Eventos, navegação e ciclo de vida das telas

O sistema combina eventos do navegador, funções globais e ações de navegação:

- o fluxo de autenticação reage às mudanças de sessão;
- o evento `popstate` solicita nova resolução da rota quando o usuário usa Voltar ou Avançar;
- `definirRota()` atualiza o histórico com `pushState` ou `replaceState`;
- `resolverRotaAtual()` identifica a rota e encaminha para o fluxo adequado;
- `navegarSistema()` troca a seção visível, verifica permissões e inicia ou atualiza os dados da tela.

A navegação, portanto, também controla o ciclo de vida de partes da aplicação. Não basta trocar a URL: algumas telas precisam ser inicializadas, outras precisam atualizar dados, e algumas precisam cancelar operações iniciadas antes da mudança de rota.

### 5. Carregamentos assíncronos, cancelamento e cache

Foram encontrados mecanismos que ajudam a controlar tarefas que não terminam imediatamente:

- **Promise compartilhada no carregador clínico:** evita que várias solicitações simultâneas iniciem carregamentos duplicados dos módulos.
- **Tokens de requisição:** permitem distinguir solicitações, como na agenda eletiva, para reduzir o risco de respostas antigas sobrescreverem resultados recentes.
- **AbortController na consulta SISREG:** o código observado cancela a consulta em andamento ao sair da Regulação e restaura o botão e os campos da busca.
- **Controle de rota/request ID em fluxos específicos:** Odontologia e APAC possuem verificações para impedir que uma resposta atrasada atualize uma tela depois que o usuário já mudou de rota.
- **Cache de inicialização por usuário:** `cpamTelasExecutarUmaVez` e estruturas relacionadas evitam repetir determinadas inicializações. Outras telas foram explicitamente configuradas para consultar novamente ao entrar.

Esses mecanismos têm finalidades diferentes e não devem ser substituídos por uma solução única sem testes. Cancelar uma consulta, ignorar uma resposta antiga e reutilizar uma inicialização já concluída são comportamentos distintos.

### 6. Integrações com Supabase, VITAI e SISREG

#### Supabase

O cliente Supabase é compartilhado pela aplicação. A autenticação e a leitura de perfil participam da entrada no sistema; os módulos e telas também realizam operações de dados conforme suas responsabilidades.

A análise desta etapa identificou referências a tabelas e chamadas no código, mas não pretendeu auditar políticas RLS, estrutura completa do banco ou conteúdo de registros. Esses itens permanecem fora do escopo.

#### VITAI e SISREG

As integrações identificadas utilizam as Edge Functions do projeto, mantendo a comunicação externa mediada pelo backend:

- VITAI: integração associada à Edge Function `vitai-direct`;
- SISREG: integração associada à Edge Function `sisreg-direct`.

Também foram encontrados controles de interface para estados de conexão e para operações em andamento.

**Ponto de atenção sobre verificações automáticas:** a leitura estática identificou verificações de status acionadas em determinados eventos de interface, como a entrada em Regulação para o SISREG e o fluxo de cadastro relacionado ao VITAI. Também existem atualizações de progresso durante uma operação iniciada pelo usuário. Isso deve ser distinguido de polling permanente: a presença de um temporizador de progresso não prova, por si só, que há consultas contínuas ao serviço externo. A frequência e o comportamento real precisam ser confirmados por leitura específica dos trechos de integração e, se autorizado, por testes controlados.

Nenhuma chamada externa foi executada para esta etapa e nenhuma Edge Function foi alterada.

### 7. Riscos consolidados desta etapa

| Risco | Por que merece atenção | Cuidados necessários antes de reorganizar |
|---|---|---|
| Estado global compartilhado | Uma tela pode depender de variável definida ou atualizada em outro ponto. | Mapear leitores, escritores e momento de inicialização de cada estado. |
| Ordem de carregamento | O bundle, os scripts inline e os módulos têm dependências temporais. | Preservar a ordem e validar disponibilidade das funções antes de abrir telas. |
| Contexto do paciente | Prontuário e documentos compartilham a identificação do paciente. | Rastrear a origem do identificador e impedir mistura de contextos. |
| Permissões em camadas | Perfil, capacidades, overrides e acessos específicos participam da autorização. | Não reduzir permissões a controles visuais ou a uma única condição. |
| Respostas assíncronas atrasadas | Uma resposta pode chegar após a navegação para outra tela. | Preservar cancelamento, tokens e validações de rota. |
| Cache por usuário | Cache incorreto pode reaproveitar dados de outra sessão ou impedir atualização necessária. | Validar limpeza no logout, troca de usuário e reentrada na tela. |
| Comunicação por iframe | Odontologia depende de mensagens entre contextos. | Preservar validação de origem, contrato das mensagens e contexto do paciente. |
| Integrações externas | VITAI/SISREG têm regras próprias de acionamento e autenticação. | Não introduzir polling ou chamadas automáticas adicionais; manter as Edge Functions como camada de integração. |

### 8. O que foi feito, o que não foi e limites da conclusão

**Feito nesta etapa:**
- leitura do `AGENTS.md`, do bundle principal, dos scripts clínicos e de trechos relevantes do `index.html`;
- identificação de estados compartilhados, fluxo de sessão, carregador clínico, mecanismos de navegação e exemplos de controle assíncrono;
- registro das relações arquiteturais e dos riscos em linguagem explicativa.

**Não foi feito:**
- nenhuma edição de JavaScript, HTML, CSS ou configuração;
- nenhuma alteração de banco, RLS, migration ou Edge Function;
- nenhuma chamada real ao VITAI ou SISREG;
- nenhuma leitura ou alteração de dados de pacientes;
- nenhum build, teste automatizado ou validação funcional no navegador;
- nenhuma remoção, movimentação ou renomeação de arquivo.

**Limite da análise:** este é um mapa arquitetural estático e orientativo. A lista de estados e dependências é representativa, não um grafo completo de todas as referências do projeto. Para uma futura reorganização, os contratos de cada módulo e os fluxos críticos deverão ser aprofundados antes de qualquer mudança.

### 9. Critério de conclusão e próxima etapa

A Etapa 3 está concluída como mapeamento estático: os principais grupos de estado compartilhado, dependências entre camadas, carregamento clínico, ciclo de vida das telas e riscos de integração foram documentados.

**Próxima etapa sugerida:** Etapa 4 — Mapa de CSS e identidade visual. Nela, o trabalho será identificar folhas de estilo, CSS inline, estilos globais e escopos por tela, registrando sobreposições e riscos de impacto visual. Nenhuma alteração de estilo será feita sem autorização específica.

## 8.4. Etapa 4 — Mapa de CSS e identidade visual

**Objetivo:** identificar onde os estilos da aplicação estão definidos, como são carregados, quais áreas compartilham regras e quais pontos merecem cuidado antes de qualquer reorganização visual.

**Escopo:** análise estática de `index.html`, das folhas CSS dos módulos clínicos, da entrada e configuração do Tailwind, do bundle principal e das configurações de build/deploy. Esta etapa não altera aparência ou comportamento.

### 1. Visão geral da organização dos estilos

A aplicação utiliza três camadas principais de estilos:

1. **CSS incorporado ao `index.html`:** concentra estilos globais e ajustes específicos de diversas telas.
2. **CSS dos módulos clínicos:** folhas separadas para Evolução Médica, Laudo APAC, Laudo de Internação e Odontologia. Elas são adicionadas à página pelo carregador de módulos clínicos, sob demanda.
3. **Tailwind compilado:** a entrada `styles/tailwind.css` contém as diretivas `@tailwind base`, `@tailwind components` e `@tailwind utilities`. A compilação gera `assets/tailwind.generated.css`, referenciado pelo HTML e incluído no processo de build.

Essa separação é importante: o CSS inline atende a muitas telas da aplicação, enquanto os módulos clínicos têm arquivos próprios e o Tailwind fornece a camada de utilitários compilados.

### 2. Dimensão do CSS incorporado ao HTML

Na versão analisada do `index.html`, foram encontrados:

| Indicador | Resultado da leitura estática |
|---|---:|
| Blocos `<style>` | 93 |
| Caracteres de CSS nesses blocos | 624.312 |
| Ocorrências de `!important` | 9.647 |
| Regras `@media` | 282 |
| Atributos HTML `style=` | 24 |

Os números representam ocorrências textuais na versão examinada; não equivalem necessariamente à quantidade de regras únicas ou de problemas.

Os blocos incluem estilos de autenticação e cadastro, cabeçalho, página inicial, agenda, prontuário, cirurgias, regulação e outras telas. Há blocos com identificadores descritivos, mas também blocos sem identificador. Isso torna mais difícil localizar a origem e a finalidade de cada ajuste apenas pela leitura do HTML.

**Interpretação:** o arquivo concentra muitas responsabilidades visuais. Antes de mover ou consolidar regras, será necessário identificar a tela proprietária, a ordem de precedência e os elementos realmente afetados.

### 3. Repetição de seletores e prioridade

Foram encontrados seletores repetidos em blocos diferentes. Exemplos observados:

- `#authScreen .login-form-wrap`: 42 ocorrências;
- `#authScreen.login-screen`: 37 ocorrências;
- `#authScreen .login-brand`: 35 ocorrências;
- `#authScreen .login-card`: 32 ocorrências;
- `#appShell .cpam-date-arrow`: 22 ocorrências;
- `#secInicio .cpam-home-card`: 16 ocorrências.

Também foram contabilizadas 9.647 ocorrências de `!important` nos estilos inline. A presença de `!important` pode ser intencional para preservar ajustes específicos, mas o volume elevado indica que a cascata depende bastante de prioridades explícitas.

**Risco:** remover um bloco aparentemente antigo ou repetido pode fazer reaparecer uma aparência anterior, alterar o layout em um breakpoint ou afetar uma tela que compartilha o mesmo seletor. A ordem dos blocos no HTML também é parte do comportamento visual atual.

### 4. Responsividade e pontos de quebra

Foram identificadas 282 ocorrências de `@media` nos blocos inline, com condições variadas para largura, altura, impressão e preferências de movimento.

Entre as larguras observadas estão 359/360 px, 380/390 px, 420 px, 480 px, 520 px, 560 px, 600/620/640 px, 650/700 px, 760/767/768 px, 850/851 px, 900 px, 1023/1024 px, 1100 px e 1280 px. Também há condições combinando largura e altura, além de regras para `hover:none`, impressão e movimento reduzido.

Os pontos de quebra diferentes não são automaticamente incorretos: algumas telas podem exigir adaptações específicas. Porém, sem um mapa de quais componentes usam cada faixa, uma consolidação global pode prejudicar o comportamento em celulares pequenos, tablets ou telas intermediárias.

**Cuidado futuro:** validar separadamente as telas críticas em larguras pequenas, intermediárias e desktop. Não substituir todas as media queries por uma escala única sem evidência visual e funcional.

### 5. Folhas de estilo dos módulos clínicos

Foram localizadas quatro folhas CSS externas:

| Arquivo | Tamanho aproximado | Observações |
|---|---:|---|
| `evolucao-medica.css` | 19,1 KB | 172 seletores identificados; possui regras responsivas próprias. |
| `laudo-apac.css` | 6,6 KB | 55 seletores; regras responsivas até 640 px. |
| `laudo-internacao.css` | 5,2 KB | 53 seletores; compartilha nomes de classes com APAC. |
| `odontologia.css` | 5,0 KB | 57 seletores; regras responsivas para 900 px e 600 px. |

O carregador `cpamCarregarModulosClinicos()` declara os quatro arquivos CSS e solicita seu carregamento em conjunto antes de prosseguir com a sequência de scripts clínicos.

#### Sobreposição entre APAC e Internação

A comparação estática encontrou 15 seletores compartilhados entre `laudo-apac.css` e `laudo-internacao.css`, incluindo `.cpam-aih-document`, `.cpam-aih-actions`, `.cpam-aih-toolbar`, `.cpam-aih-form` e estados de status.

Isso não prova que exista conflito visual: os dois documentos podem compartilhar intencionalmente uma estrutura visual. Entretanto, se elementos com essas classes estiverem presentes simultaneamente, as regras podem se influenciar conforme a ordem de carregamento e a especificidade.

**Cuidado futuro:** antes de renomear classes ou separar esses estilos, verificar o HTML produzido por cada módulo e testar ambos os documentos, inclusive quando alternados na mesma sessão.

### 6. Tailwind e geração do arquivo compilado

A entrada `styles/tailwind.css` contém as três diretivas padrão do Tailwind. A configuração `tailwind.config.cjs` define os caminhos examinados para encontrar classes, e o `package.json` contém o comando de compilação usado no build.

O arquivo `assets/tailwind.generated.css` é referenciado pela aplicação, mas não aparece como arquivo versionado na árvore da branch analisada. A leitura indica que ele é gerado durante o processo de build.

**Risco:** uma alteração nos caminhos de conteúdo do Tailwind, na entrada CSS ou no comando de compilação pode remover utilitários necessários do CSS gerado. A verificação adequada deve incluir o build e a conferência do artefato gerado, não apenas a leitura do arquivo-fonte.

### 7. Carregamento e integração com JavaScript

Os módulos clínicos têm seus CSS adicionados dinamicamente pelo carregador compartilhado. O código verifica a presença de links identificados pelo atributo `data-cpam-modulo-style`, aguarda o carregamento dos estilos e possui limite de tempo para falha.

Também foram encontrados fluxos específicos que solicitam novamente a folha `laudo-apac.css` com parâmetros de versão diferentes. Isso merece conferência posterior para entender se são caminhos alternativos intencionais ou se podem resultar em carregamentos redundantes; não foi feita medição de rede nesta etapa.

O ponto essencial é que os estilos não dependem somente do HTML inicial: a navegação e a inicialização dos módulos podem adicionar CSS durante a sessão.

### 8. Identidade visual e diretrizes de preservação

A reorganização futura deve preservar a identidade institucional CPAM já estabelecida no projeto:

- predominância de verde institucional e branco;
- aparência sóbria, sem cores neon;
- contraste e legibilidade nos estados normal, foco, hover, selecionado e desabilitado;
- hierarquia visual consistente entre cabeçalho, conteúdo, cartões, formulários e ações;
- adaptação cuidadosa para celular, tablet e desktop;
- preservação dos estilos específicos de documentos e impressão.

Esta etapa não propõe uma nova identidade visual nem altera decisões de design já aprovadas. O objetivo é mapear a estrutura existente para que futuras correções sejam localizadas e previsíveis.

### 9. Riscos consolidados e cuidados para a próxima fase

| Risco | Por que merece atenção | Cuidado antes de qualquer mudança |
|---|---|---|
| CSS muito concentrado no HTML | Dificulta localizar a origem de uma regra e entender sua abrangência. | Identificar tela proprietária e dependências antes de mover blocos. |
| Seletores repetidos | Regras posteriores podem substituir ou complementar regras anteriores. | Comparar ordem, especificidade e resultado visual antes de remover duplicações. |
| Uso elevado de `!important` | Pode tornar ajustes novos difíceis de aplicar sem novas exceções. | Não retirar prioridades em lote; testar cada componente afetado. |
| Breakpoints variados | Telas diferentes podem depender de faixas específicas. | Validar celular pequeno, intermediário, tablet e desktop. |
| Classes compartilhadas entre APAC e Internação | Um documento pode receber regras destinadas ao outro. | Preservar contratos compartilhados ou criar escopos com testes dos dois módulos. |
| CSS carregado sob demanda | A tela pode depender de uma folha que ainda não foi carregada. | Preservar espera, tratamento de falha e ordem de inicialização. |
| Tailwind gerado no build | Utilitários podem desaparecer se o conteúdo não for detectado. | Validar a compilação e o CSS final após mudanças na configuração. |
| Estilos específicos de impressão | Alterações de tela podem afetar documentos A4. | Testar visualização e impressão dos documentos relevantes. |

### 10. O que foi feito, o que não foi e limites da conclusão

**Feito nesta etapa:**
- leitura estática do HTML e dos 93 blocos de estilo incorporados;
- levantamento dos seletores repetidos, ocorrências de `!important` e regras responsivas;
- leitura das quatro folhas CSS dos módulos clínicos;
- comparação dos seletores compartilhados entre APAC e Internação;
- conferência da entrada/configuração Tailwind e do fluxo de carregamento dos estilos;
- registro dos riscos e dos cuidados para futuras alterações.

**Não foi feito:**
- nenhuma edição de HTML, CSS, JavaScript ou configuração;
- nenhuma remoção, movimentação, renomeação ou consolidação de estilos;
- nenhuma mudança no Tailwind ou no processo de build;
- nenhum build, teste automatizado, medição de rede ou teste visual em navegador;
- nenhuma alteração em banco, RLS, migrations, Edge Functions ou dados;
- nenhum deploy manual.

**Limite da análise:** as contagens são levantamentos estáticos da versão examinada. Elas não demonstram, isoladamente, que seletores repetidos causem defeitos, que módulos tenham conflito em execução ou que uma tela esteja visualmente incorreta. Essas conclusões exigiriam inspeção do DOM renderizado, cascata computada, rede e testes visuais em diferentes tamanhos de tela.

### 11. Critério de conclusão e próxima etapa

A Etapa 4 está concluída como mapeamento estático de CSS e identidade visual: foram identificadas as camadas de estilo, a concentração no HTML, as sobreposições, os breakpoints, os módulos clínicos e o fluxo de geração do Tailwind. Os riscos e os limites da análise foram registrados.

**Próxima etapa sugerida:** Etapa 7 — Linha de base de validação. A Etapa 6 consolidou os riscos e propôs uma sequência segura de mudanças. A próxima etapa deverá definir como verificar a preservação do comportamento antes de qualquer implementação.


### 8.5. Etapa 5 — Mapa de componentes e contratos compartilhados (2026-12-24)

- **Etapa:** 5 — concluída por análise estática.
- **Escopo analisado:** padrões de interface e estruturas HTML produzidas por JavaScript; funções e classes utilizadas por mais de um módulo; contratos de estado, navegação, sessão, notificações, contexto do paciente e comunicação entre documentos e módulos.
- **Arquivos e referências consultados:** `AGENTS.md`; `MAPEAMENTO.md`; `index.html`; `assets/app-main.20261216.v6.js`; `evolucao-medica.js`; `checklist-cirurgia-segura.js`; `laudo-internacao.js`; `laudo-apac.js`; `receituario-medico.js`; `controle-biopsias.js`; `odontologia.js`; folhas CSS clínicas e modelos HTML relacionados a documentos e Odontologia.
- **Referência Git consultada:** branch `main`, HEAD `512677e975a95ba610fdc2fb43d8918a14b474a7` antes deste registro documental.
- **Descobertas confirmadas:**
  1. A interface não está organizada em uma biblioteca única de componentes. Grande parte é construída com HTML/CSS e JavaScript que cria ou atualiza elementos diretamente no DOM.
  2. Existem padrões visuais e estruturais recorrentes — identificação do paciente, cabeçalhos, botões, formulários, listagens, estados vazios/carregando/erro, modais e documentos — mas sem evidência suficiente para afirmar que todos sejam instâncias de um mesmo componente técnico.
  3. APAC e Laudo de Internação compartilham um conjunto relevante de classes CSS com prefixo `.cpam-aih-*`, incluindo estruturas de documento, toolbar, formulário e ações. Isso sustenta a hipótese de uma base visual comum, mas não autoriza fundir os fluxos, modelos ou regras dos documentos.
  4. Evolução Médica e Receituário compartilham alguns padrões de apresentação de prontuário/listagem, incluindo classes como `.cpam-prontuario-page-intro`, `.cpam-prontuario-empty`, `.cpam-evo-list-loading`, `.cpam-evo-list-error` e `.cpam-evo-action-view`. A semelhança visual não comprova identidade de comportamento ou de contrato.
  5. Os módulos clínicos dependem de contratos globais e de contexto, entre eles `supabaseClient`, `usuarioAtual`, `perfilAtual`, `pacienteHistoricoAtual`, `pacienteModalAtual`, funções de navegação, abertura de prontuário e notificações. Esses nomes devem ser rastreados antes de qualquer movimentação ou renomeação.
  6. Odontologia possui um contrato específico entre `odontologia.js` e `ficha-de-avaliacao-odontologica.html`, por iframe e `postMessage`. Foram observados tipos de mensagem `cpam-odontologia-context`, `cpam-odontologia-get-state`, `cpam-odontologia-state`, `cpam-odontologia-ready` e `cpam-odontologia-print-request`. O listener verifica `event.origin) contra `location.origin` e também a janela de origem. Esse protocolo é uma dependência funcional que deve ser preservada.
  7. Os documentos clínicos têm necessidades próprias de conteúdo, salvamento, permissões, histórico e impressão. A padronização visual deve ser separada da unificação de comportamento.
- **Catálogo e proposta de tratamento futuro:**

| Padrão/componente | Evidência observada | Diretriz para arquitetura futura |
|---|---|---|
| Identificação do paciente | Estruturas recorrentes em módulos clínicos. | Manter coerência visual; criar variantes somente após comparar campos e contexto de cada uso. |
| Cabeçalhos de seção/documento | Padrões institucionais recorrentes, com ações específicas. | Compartilhar a linguagem visual, preservando títulos, ações e contratos de cada tela. |
| Botões e ações | Classes e estruturas de ação presentes em diferentes módulos. | Reutilizar padrões de apresentação sem substituir handlers ou permissões locais. |
| Estados de carregamento, erro e vazio | Classes e mensagens recorrentes em listagens. | Candidato a abstração controlada, após verificar acessibilidade, conteúdo e ciclo assíncrono. |
| Formulários | Campos e agrupamentos próprios em cada módulo clínico. | Manter formulários independentes; compartilhar apenas controles comprovadamente equivalentes. |
| Modais | Diferentes fluxos e responsabilidades em módulos diversos. | Não criar modal universal sem mapear foco, fechamento, salvamento, z-index e permissões. |
| Tabelas/listagens | Listas e históricos com dados e ações específicos. | Avaliar estrutura comum por família de listagem, sem forçar uma tabela genérica. |
| Documentos e impressão | APAC, Internação, evolução, receituário e Odontologia. | Preservar templates, campos, regras e impressão específicos; compartilhar somente identidade institucional. |
| Contrato de iframe da Odontologia | Mensagens tipadas e validação de origem/janela. | Tratar como protocolo explícito; não renomear mensagens nem alterar origem sem atualização coordenada dos dois lados. |

- **Hipóteses ainda não confirmadas:**
  - Alguns padrões podem ser unificados tecnicamente, mas a análise estática de nomes/classes não comprova equivalência completa de DOM, acessibilidade, eventos, ciclo de vida ou comportamento.
  - Não foi construído um grafo exaustivo de todas as chamadas entre funções globais e todos os módulos. A matriz desta etapa é orientativa, não um inventário completo de cada referência.
  - Não foi confirmado em execução se estilos compartilhados de APAC/Internação causam interferência quando os documentos são alternados ou abertos na mesma sessão.
- **Riscos identificados:**
  1. Mover ou renomear função global pode interromper chamadas indiretas feitas por HTML inline ou outro módulo.
  2. Substituir handlers locais por um componente genérico pode alterar permissões, validações, persistência ou navegação.
  3. Unificar modais sem respeitar stacking contexts, foco, rolagem e fechamento pode reintroduzir problemas de sobreposição com a topbar.
  4. Unificar identificação do paciente sem variantes pode ocultar campos relevantes ou trocar identificadores entre BE VITAI, prontuário ambulatorial e ID local.
  5. Alterar classes compartilhadas pode afetar mais de um documento ou módulo clínico.
  6. Alterar o protocolo de Odontologia sem sincronizar iframe e página hospedeira pode impedir carregamento, recuperação de estado, salvamento ou impressão.
  7. Padronizar documentos somente pela aparência pode modificar conteúdo clínico ou regras documentais, o que está fora do escopo de uma reorganização visual.
- **Diretrizes preliminares para arquitetura-alvo:**
  - Preservar como contratos compartilhados a sessão, o perfil, as permissões, o cliente Supabase, a navegação e os mecanismos globais de notificação, até que a Etapa 6 defina limites e estratégia.
  - Considerar variantes controladas para identificação do paciente, cabeçalhos e estados de interface, em vez de um componente rígido que tente atender todos os cenários.
  - Manter independentes os fluxos clínicos, modelos de documento, regras de persistência, permissões e ações específicas.
  - Tratar classes genéricas e protocolos entre arquivos como contratos até que todas as referências sejam verificadas.
- **O que não foi feito:**
  - Nenhuma alteração em HTML, CSS, JavaScript, modelos ou configuração.
  - Nenhuma extração, fusão, renomeação ou remoção de componentes/funções/classes.
  - Nenhuma alteração em banco, migrations, RLS, Edge Functions, integrações VITAI/SISREG ou dados.
  - Nenhum build, teste automatizado, teste funcional no navegador, medição de rede ou teste de impressão.
  - Nenhum deploy manual.
- **Testes/verificações executados e resultado:** leitura estática dos arquivos e comparação textual de funções, classes, variáveis globais e mensagens do protocolo Odontologia. Não houve execução da aplicação; portanto, os resultados não comprovam equivalência funcional nem ausência de regressões.
- **Pendências:** a matriz consolidada, os critérios de priorização e a arquitetura-alvo foram registrados na seção 8.6. Permanecem pendentes a linha de base de validação e a confirmação prática dos fluxos no navegador.
- **Próxima etapa sugerida:** Etapa 7 — Linha de base de validação. Iniciar somente mediante autorização expressa de Artur.


### 8.6. Etapa 6 — Matriz de risco e arquitetura-alvo (2026-12-24)

- **Etapa:** 6 — concluída como consolidação arquitetural e planejamento, com base nos levantamentos estáticos das Etapas 1 a 5.
- **Referência Git revalidada antes do registro:** branch `main`, HEAD `756e63790cde0aa06842e4661c935ffab4e6c3d1`.
- **Referências consultadas nesta consolidação:** `AGENTS.md`; `MAPEAMENTO.md`, seções 1 a 8.5; estado da branch `main`; status do deployment associado ao commit-base.
- **Estado de publicação observado:** deployment `dpl_2xSTKr55ErFi4mBFf3pisrqCDqSG`, associado ao commit `756e637`, retornou estado `READY` e alvo `production`. Isso confirma a conclusão do deployment, mas não representa validação funcional em navegador.

#### 1. Matriz consolidada de risco

A classificação é qualitativa e deriva do acoplamento e da criticidade dos fluxos identificados. Não é uma medição estatística de incidentes nem afirma que exista defeito ativo.

| Área/contrato | Probabilidade de regressão ao reorganizar | Impacto potencial | Prioridade | Proteções obrigatórias |
|---|---|---|---|---|
| Sessão, autenticação e permissões | Média | Muito alto: bloquear acesso ou permitir acesso indevido | Crítica | Preservar ciclo de sessão, perfil, capacidades e overrides; testar login, logout, recuperação e perfis autorizados. |
| Identificação/contexto do paciente | Média | Muito alto: associar operação ou documento ao paciente/contexto incorreto | Crítica | Distinguir BE VITAI, prontuário ambulatorial e ID local; validar origem e destino dos identificadores em cada fluxo. |
| Persistência e contratos Supabase | Média | Muito alto: falha ou alteração indevida de registros | Crítica | Não alterar schema, migrations, RLS ou payloads durante refatoração de frontend; testar salvar, reabrir e consultar em ambiente controlado. |
| VITAI/SISREG e Edge Functions | Média | Muito alto: indisponibilidade ou acionamento indevido de integração | Crítica | Manter Edge Functions como fronteira; não adicionar polling; preservar autenticação, parâmetros e acionamento explícito pelo usuário. |
| Navegação, rotas e ordem de carregamento | Alta | Alto: tela incorreta, rota inacessível ou função indisponível | Alta | Preservar URLs, histórico, ordem de scripts, carregamento sob demanda e verificações de permissão. |
| Estado assíncrono, tokens e cache | Média/alta | Alto: resposta atrasada sobrescrever tela ou dados de sessão | Alta | Preservar cancelamentos, request IDs, validações de rota, isolamento por usuário e limpeza no logout. |
| Documentos clínicos e impressão | Média | Alto: perda de conteúdo, salvamento, histórico ou impressão | Alta | Separar padronização visual de regras clínicas; testar pré-visualização, impressão e reabertura dos documentos afetados. |
| CSS global, cascata e Tailwind | Alta | Alto: regressões visuais em telas não relacionadas | Alta | Não remover regras em lote; rastrear ordem/especificidade; validar CSS gerado, breakpoints, estados e impressão. |
| Odontologia e protocolo iframe | Média | Alto: falha de contexto, estado ou impressão | Alta | Atualizar hospedeiro e iframe de forma coordenada; preservar nomes de mensagens, origem e validação da janela. |
| Padrões visuais/componentes recorrentes | Média | Médio/alto: handlers, validações ou acessibilidade alterados | Média-alta | Abstrair somente após provar equivalência; manter variantes e handlers específicos. |
| Bundles e arquivos históricos | Indeterminada sem rastreamento completo | Alto se um recurso ainda for referenciado | Média-alta | Não remover, renomear ou substituir sem rastrear referências diretas/indiretas e plano de reversão. |

#### 2. Arquitetura-alvo por responsabilidade

A proposta é organizar gradualmente as responsabilidades, sem impor uma nova tecnologia nem exigir movimentação imediata de arquivos:

1. **Entrada e navegação:** HTML de entrada, bootstrap, autenticação, resolução de rotas, histórico e montagem das telas.
2. **Contratos e serviços compartilhados:** sessão, perfil, permissões, contexto do paciente, cliente Supabase, notificações e utilitários realmente compartilhados.
3. **Módulos funcionais:** Cirurgias, Regulação, Prontuário, Odontologia, Gastroenterologia, UTI, Biópsias e demais áreas, mantendo regras e ciclo de vida próprios.
4. **Apresentação e documentos:** estilos, padrões visuais, formulários, estados de interface, templates e impressão. Compartilhar apresentação não deve fundir regras clínicas.
5. **Infraestrutura e integrações:** Supabase, Edge Functions, VITAI, SISREG, geração Tailwind, build e publicação Vercel.

Essa divisão é um modelo lógico de responsabilidades, não uma decisão de criar imediatamente diretórios, migrar arquivos ou substituir o bundle atual.

#### 3. Contratos que devem permanecer estáveis

- **Autenticação/permissões:** preservar sessão, perfil, capacidades, overrides e verificações no fluxo de navegação.
- **Contexto do paciente:** não tratar BE VITAI, prontuário ambulatorial e ID local como identificadores intercambiáveis.
- **Navegação:** preservar URLs, acesso direto, histórico, retorno, inicialização e fechamento/abertura das telas.
- **Persistência:** manter tabelas, payloads, regras de salvamento e integridade; alterações de banco ficam fora do escopo desta reorganização.
- **Integrações:** VITAI/SISREG continuam mediadas por Edge Functions e acionadas conforme o fluxo explícito do usuário; não introduzir polling adicional.
- **Odontologia:** manter o contrato `postMessage` entre hospedeiro e iframe, incluindo tipos de mensagem, origem e janela esperada.
- **Documentos:** preservar campos, conteúdo clínico, permissões, salvamento, histórico e impressão específicos de cada documento.
- **Identidade visual:** preservar linguagem CPAM verde/branco, sem neon, contraste, responsividade e padrões institucionais definidos em `AGENTS.md`.

#### 4. Sequência recomendada para futuras mudanças

| Ordem | Ação futura | Risco inicial | Critério de entrada |
|---|---|---|---|
| 1 | Estabelecer linha de base de validação | Baixo | Definir rotas críticas, perfis, fluxos e ambiente de teste sem dados reais. |
| 2 | Isolar padrões visuais pequenos e comprovadamente equivalentes | Médio | Comparar DOM, eventos, acessibilidade e CSS dos usos; testar telas vizinhas. |
| 3 | Organizar CSS por responsabilidade, sem limpeza em lote | Médio/alto | Rastrear seletores, ordem, especificidade e estilos de impressão. |
| 4 | Formalizar contratos dos módulos clínicos | Alto | Mapear chamadas, estados, inicialização e dependências cruzadas. |
| 5 | Reduzir dependências globais de JavaScript gradualmente | Muito alto | Ter testes de sessão, permissões, contexto do paciente, navegação e persistência. |
| 6 | Avaliar separação física de arquivos/módulos | Alto | Demonstrar que a separação mantém carregamento, URLs, contratos e rollback. |

A sequência é conservadora de propósito: primeiro tornar a validação repetível; depois atuar em áreas menores; deixar autenticação, paciente, persistência e integrações para quando houver cobertura suficiente.

#### 5. Plano mínimo de validação, detecção e reversão por mudança

Toda futura alteração deverá ter:
- escopo fechado, arquivos e telas afetados, além do que ficará explicitamente intocado;
- rastreamento de leitores, escritores, chamadores, eventos e seletores compartilhados;
- comparação antes/depois com os mesmos cenários;
- revisão do diff para excluir mudanças incidentais em regras clínicas, permissões e persistência;
- commit pequeno e reversível, com referência clara ao estado anterior;
- validação do módulo modificado e das telas vizinhas;
- interrupção imediata se surgir diferença não explicada.

A ausência de testes automatizados não deve ser interpretada como aprovação: nesses casos, registrar as verificações manuais necessárias e suas limitações.

#### 6. Hipóteses e limitações

- As prioridades são avaliações qualitativas baseadas nos mapas anteriores, não probabilidades calculadas a partir de telemetria.
- A análise não construiu um grafo exaustivo de todas as chamadas globais, seletores e dependências indiretas.
- Não foi medida a frequência de falhas em produção nem executada uma bateria funcional.
- A arquitetura-alvo não define ainda nomes finais de pastas, APIs internas ou a extração concreta de funções/componentes; isso depende da Etapa 7 e de decisões posteriores.
- A conclusão do deployment `READY` não comprova que todas as rotas e fluxos clínicos foram testados no navegador.

#### 7. O que foi feito e o que não foi

**Feito:**
- consolidação qualitativa dos riscos identificados nas Etapas 1 a 5;
- definição de prioridades e proteções para os contratos mais sensíveis;
- proposta de arquitetura lógica por responsabilidade;
- sequência recomendada de mudanças pequenas;
- critérios mínimos de validação, detecção e reversão;
- revalidação do HEAD da `main` e do status do deployment correspondente.

**Não foi feito:**
- nenhuma alteração funcional em HTML, CSS, JavaScript ou configuração;
- nenhuma movimentação, renomeação ou remoção de arquivos;
- nenhuma mudança em banco, migrations, RLS, Edge Functions, VITAI/SISREG ou dados;
- nenhum build, teste automatizado, teste funcional ou validação visual em navegador nesta etapa;
- nenhum deploy manual.

- **Verificações executadas e resultado:** leitura do `AGENTS.md`, conferência do estado da `main`, revisão dos registros das Etapas 1 a 5 e consulta do deployment-base. A análise desta etapa é documental e arquitetural.
- **Pendências:** construir a linha de base de validação, incluindo rotas críticas, perfis, fluxos de paciente, documentos, integrações acionadas manualmente e matriz desktop/mobile.
- **Próxima etapa sugerida:** Etapa 7 — Linha de base de validação. Iniciar somente mediante solicitação expressa de Artur.


### 8.7. Etapa 7 — Linha de base de validação

**Objetivo:** definir uma referência repetível para verificar o funcionamento atual do Cirurgias_CPAM antes de qualquer reorganização de código. Esta etapa estabelece cenários, resultados esperados, prioridades, dependências e critérios de aprovação. Ela não equivale à execução de todos os testes.

#### 1. Estado inicial e evidências consultadas

- Branch consultada: `main`.
- HEAD antes deste registro: `6fc54e78e06665ea902c2880d512795b12883360`.
- Deployment correspondente: `dpl_AxBmKq9RcRywmMHEuC6SkeMuJ2ht`.
- Estado do deployment consultado: `READY`, alvo `production`.
- Arquivo de configuração consultado: `package.json`.
- O `package.json` disponibiliza somente o script `build`, que compila o CSS do Tailwind.
- A árvore versionada consultada contém 126 entradas e não apresenta configuração/estrutura identificável de Playwright, Cypress, Jest ou Vitest.
- O deployment `READY` confirma a conclusão da publicação, mas não comprova o funcionamento de todas as rotas, permissões, integrações ou documentos no navegador.

#### 2. Estratégia de validação

Os cenários devem ser executados em três grupos, mantendo os resultados separados:

1. **Verificações não destrutivas:** abertura de telas, navegação, leitura de conteúdo de teste, responsividade e estados visuais. Não devem criar, editar ou excluir registros.
2. **Verificações funcionais controladas:** cadastro, edição, cancelamento, finalização, salvamento e reabertura, exclusivamente com ambiente e registros de teste autorizados. Não utilizar pacientes reais como massa de teste.
3. **Verificações de integração:** persistência Supabase e fluxos VITAI/SISREG, com credenciais e ambiente controlado. VITAI/SISREG devem ser acionados apenas por ação explícita do usuário; não introduzir polling nem chamadas automáticas.

Cada execução deve receber um dos estados:
- **Não executado:** cenário definido, mas ainda não testado.
- **Aprovado:** resultado observado corresponde ao esperado.
- **Reprovado:** resultado observado diverge do esperado; registrar evidência e impacto.
- **Bloqueado:** depende de credencial, ambiente, dado de teste, serviço externo ou autorização indisponível.

Não marcar como aprovado com base apenas em leitura de código, build concluído ou deployment `READY`.

#### 3. Matriz de cenários e resultados esperados

| Prioridade | Área | Cenário | Resultado esperado | Tipo / dependência |
|---|---|---|---|---|
| Crítica | Autenticação | Login e logout | Sessão inicia e termina corretamente; telas protegidas respeitam o estado da sessão. | Manual; conta de teste |
| Crítica | Permissões | Acesso com administrador, coordenação, cadastro e consulta | Cada perfil visualiza e executa somente ações autorizadas; acesso direto a rota também respeita permissões. | Manual; contas de teste |
| Crítica | Contexto do paciente | Abrir prontuário e alternar pacientes | Nome, BE VITAI, prontuário ambulatorial e ID local permanecem corretamente associados, sem cruzamento de contexto. | Manual; pacientes fictícios/controlados |
| Crítica | Cirurgias | Consultar, cadastrar, editar, cancelar e finalizar | Dados e estados seguem as regras vigentes; uma operação não altera outro procedimento ou paciente. | Funcional; registros de teste |
| Crítica | Persistência | Salvar e reabrir registro | O conteúdo persistido corresponde ao informado; reabertura não duplica nem perde dados. | Funcional; ambiente controlado |
| Alta | Navegação | Abrir rota diretamente, atualizar, voltar e avançar | Rota, seção, sessão e contexto permanecem coerentes; não há tela indevida ou inicialização duplicada. | Manual; conta de teste |
| Alta | Pacientes | Pesquisar e abrir cadastro existente | Resultado correto e identificadores apresentados sem confusão; não criar duplicata ao localizar paciente existente. | Manual/funcional; dados de teste |
| Alta | Regulação | Abrir, pesquisar e salvar fluxo de regulação | Fluxo não depende indevidamente de resposta SISREG; campos e estados permanecem coerentes. | Funcional; dados de teste |
| Alta | VITAI/SISREG | Acionar consulta em cada fluxo previsto | Requisição ocorre somente após ação explícita; retorno, erro, timeout e alternativa SISREG/VITAI são tratados sem sobrescrever contexto incorreto. | Integração; credenciais e ambiente autorizados |
| Alta | Prontuário | Abrir histórico e módulos clínicos | Módulos carregam no contexto correto; falha ou atraso de um módulo não corrompe os demais. | Manual/funcional; conta e dados de teste |
| Alta | Odontologia | Abrir rota, carregar ficha e trocar mensagens com iframe | Contexto é transmitido e recebido pela janela/origem esperadas; estado e solicitação de impressão funcionam. | Manual/funcional; registro de teste |
| Alta | Documentos | Gerar, salvar, reabrir e imprimir documentos | Conteúdo e campos são preservados; impressão segue padrão institucional, A4, sem cortes ou páginas em branco. | Funcional; dados fictícios e pré-visualização |
| Alta | Biópsias/APAC | Conferir laboratório, dados e emissão de laudo | Regras de biópsia e laboratório são preservadas; APAC respeita a existência de biópsia e os dados do procedimento. | Funcional; dados de teste |
| Alta | Checklist | Abrir, preencher, salvar e imprimir checklist | Abertura após confirmação, persistência e impressão funcionam; não surge tela vazia ou estado de carregamento permanente. | Funcional; cirurgia de teste |
| Média-alta | UTI/calendário | Alternar visualizações, incluir e reagendar | Datas, dias, quantidades e ações permanecem corretos em visões mensal e semanal. | Funcional; agenda de teste |
| Média | Gastroenterologia | Abrir módulo e executar consulta autorizada | Rota, permissões, filtros e conteúdo permanecem disponíveis conforme o perfil. | Manual/funcional; conta de teste |
| Média | Responsividade | Conferir telas em desktop, tablet e celular | Sem sobreposição, rolagem horizontal indevida, controles inacessíveis ou texto ilegível. | Manual; tamanhos de viewport |
| Média | Acessibilidade visual | Conferir foco, hover, desabilitado e contraste | Texto e controles permanecem legíveis e operáveis por teclado; cor não é o único indicador de estado. | Manual; desktop e mobile |
| Média | Build | Executar o script de build do projeto | CSS Tailwind é gerado sem erro e o artefato corresponde à configuração atual. | Automatizável; ambiente local controlado |

#### 4. Sequência recomendada para execução

1. Confirmar ambiente, versão e contas de teste; nunca usar dados reais como massa de teste.
2. Executar primeiro as verificações não destrutivas de autenticação, permissões, rotas e responsividade.
3. Com autorização e registros fictícios, executar os fluxos de paciente, cirurgia, regulação, prontuário e documentos.
4. Validar integrações separadamente, sem disparos automáticos e sem repetir chamadas externas desnecessariamente.
5. Registrar evidências mínimas sem expor dados pessoais: rota, perfil de teste, horário, resultado, mensagem de erro e captura sem identificação sensível.
6. Repetir os cenários relevantes após qualquer mudança futura e comparar com esta linha de base.

#### 5. Critérios para considerar a linha de base executada

- Todos os cenários críticos devem ter resultado registrado; nenhum pode ser implicitamente aprovado.
- Falhas devem conter passos de reprodução, resultado esperado, resultado observado e impacto.
- Cenários bloqueados devem indicar a dependência concreta, sem tentar contorná-la com credenciais ou dados reais.
- Os fluxos de maior risco — sessão/permissões, contexto do paciente, persistência, cirurgia/finalização, documentos e integrações — devem ser verificados em ambiente controlado antes de refatorações nessas áreas.
- Uma mudança futura só pode ser considerada validada quando os testes aplicáveis forem repetidos e as telas vizinhas/contratos relacionados forem conferidos.

#### 6. Limites, riscos e itens não executados nesta etapa

- A matriz é um plano de validação, não um relatório de aprovação funcional.
- A ausência de configuração de testes automatizados na árvore consultada não prova que nenhuma verificação externa exista; significa apenas que ela não foi identificada no repositório nesta inspeção.
- Não foi executado build nesta etapa.
- Não foram executados testes no navegador, testes funcionais, testes de impressão ou testes de integração.
- Não foram usadas contas, credenciais ou dados de pacientes.
- Não foram acionadas VITAI, SISREG ou Edge Functions.
- Não houve alteração em HTML, CSS, JavaScript, configuração, banco, migrations, RLS, Edge Functions ou dados.
- Não foram criados testes automatizados nem alterado o pipeline de CI/CD.
- Nenhum deploy manual foi realizado.

#### 7. Registro de conclusão da etapa

**Feito:**
- conferência das instruções do `AGENTS.md`;
- revalidação da branch `main`, do commit-base e do deployment correspondente;
- inspeção do `package.json` e da árvore versionada para identificar os recursos de build/teste presentes;
- definição de estratégia, matriz de cenários, prioridades, resultados esperados e critérios de aprovação.

**Validação manual informada pelo responsável (24/12/2026):**

- O responsável informou que acabou de testar o sistema e que está tudo funcionando bem.
- Resultado registrado: **aprovado em avaliação manual geral, conforme relato do responsável**.
- O relato confirma a avaliação prática geral feita pelo responsável, mas não discrimina cada cenário, perfil, rota, integração ou documento da matriz. Por isso, as linhas individuais da matriz não são marcadas automaticamente como aprovadas.
- Não foram apresentados nesta conversa registros de teste, capturas, passos individuais ou resultados separados por cenário.
- Esta atualização não representa execução de testes automatizados, build adicional ou validação independente pelo agente.

**Limite do registro:** a aprovação geral do responsável é preservada como evidência de validação manual; os cenários sem resultado individual continuam sem classificação detalhada.

**Próxima etapa:** Etapa 8 — iniciar a reorganização gradual, começando pela identificação e delimitação de um primeiro recorte pequeno, isolado e de baixo risco. Nenhuma alteração funcional está autorizada além do escopo que vier a ser definido e verificado nessa etapa.


### 8.8. Etapa 8 — Primeiro recorte de reorganização (CSS da programação da Regulação)

**Data:** 24/12/2026  
**Objetivo:** iniciar a reorganização com uma extração pequena de CSS de escopo local, preservando o HTML visual e a ordem da cascata.

#### 1. Escopo executado

- Extraídos dois blocos de estilo consecutivos que tratavam dos campos/contêineres da programação cirúrgica da Regulação: `#regularDataPrevista`, `#regularObservacao` e `#regularResumoAgendaProcedimento`.
- Criado o arquivo `styles/regulacao-data.css`.
- No `index.html`, os dois blocos inline foram substituídos por uma referência ao novo arquivo CSS, posicionada no mesmo ponto da sequência original, antes dos estilos seguintes da agenda.
- As declarações foram preservadas; não houve consolidação de seletores nem alteração intencional de valores, prioridades ou breakpoints.

#### 2. Justificativa do recorte

- As regras usam identificadores locais da programação da Regulação.
- Os blocos são pequenos e consecutivos, sem regras de autenticação, navegação global, modal, prontuário ou impressão.
- O recorte evita mexer no grande bloco global e nos estilos do login, que têm sobreposições e histórico de ajustes.
- A referência externa foi colocada no lugar dos blocos originais para preservar sua ordem relativa na cascata.

#### 3. Arquivos alterados

- `index.html`: substituição dos dois blocos inline por `<link rel="stylesheet" href="/styles/regulacao-data.css">`.
- `styles/regulacao-data.css`: novo arquivo com as regras extraídas.
- `MAPEAMENTO.md`: registro desta etapa.

#### 4. Verificações realizadas

- Conferido que os dois blocos de origem são consecutivos e antecedem os demais refinamentos do seletor de data da Regulação.
- Conferido que a nova referência aparece uma única vez no ponto da substituição.
- O conteúdo das declarações foi mantido, removendo apenas as tags `<style>` e espaços externos.
- Não foi executado build, teste automatizado, navegador, inspeção de rede ou comparação visual nesta alteração.
- A extração requer confirmação no navegador para validar carregamento do arquivo, cascata final, responsividade e ausência de FOUC.

#### 5. Limites e riscos remanescentes

- Uma folha externa pode apresentar comportamento de carregamento diferente de CSS inline, embora a referência tenha sido colocada na mesma posição do documento.
- A validação estática não comprova que a folha será servida corretamente em produção nem que a cascata computada ficará idêntica em todos os estados.
- Não foram alterados regras de negócio, eventos, HTML dos controles, consultas, permissões, dados ou integrações.
- Se a tela de programação da Regulação apresentar diferença, a reversão é simples: restaurar os dois blocos inline e remover a referência/arquivo novo.

#### 6. Resultado e próxima etapa

**Feito:** primeira extração localizada de CSS, mantendo as declarações originais e a posição da folha na sequência do documento.

**Não feito:** nenhuma mudança em JavaScript, navegação, autenticação, Supabase, VITAI/SISREG, documentos, banco ou dados; nenhum teste funcional ou visual.

**Próxima etapa sugerida:** validar a tela de programação da Regulação em desktop e mobile. Somente após essa confirmação, escolher o próximo recorte. Não avançar para extrações maiores nem para refatoração JavaScript antes dessa validação.


**Validação manual informada após a publicação:**

- Em 24/12/2026, após conferir a tela de programação da Regulação, o responsável informou que o resultado estava perfeito naquele momento.
- Registro classificado como confirmação manual do responsável; não representa teste automatizado nem inspeção independente do agente. Não foram fornecidas evidências ou resultados separados por dispositivo/cenário.


### 8.9. Etapa 8 — Segundo recorte de reorganização (CSS da data no histórico de cirurgias vinculadas)

**Data:** 24/12/2026  
**Objetivo:** continuar a extração gradual com um bloco CSS muito pequeno e restrito à célula de data da tabela de cirurgias vinculadas no histórico do paciente.

#### 1. Escopo executado

- Extraído o bloco identificado como `cpam-cirurgias-vinculadas-title-date-tune`, com duas regras CSS.
- Criado o arquivo `styles/historico-cirurgias-data.css`.
- No `index.html`, o bloco inline foi substituído por uma referência ao novo arquivo, no mesmo ponto do `<head>` e da sequência original de estilos.
- As declarações, seletores, valores, prioridades e ordem interna foram preservados; apenas as tags `<style>` foram substituídas pela referência externa.

#### 2. Justificativa e dependências verificadas

- Os seletores estão limitados a `#secHistoricoCirurgias #gridCirurgias td.cpam-cirurgia-data` e ao elemento `.cpam-desktop-cell` dentro dessa célula.
- A inspeção do bundle principal confirmou que a linha da tabela é montada dinamicamente e contém as classes `cpam-cirurgia-data` e `cpam-desktop-cell`; a extração não modifica essa montagem.
- A inspeção confirmou que o bloco está no `<head>`, imediatamente antes do bloco de CSS mobile do histórico. A referência foi mantida na mesma posição relativa.
- O seletor não altera os demais campos, a consulta do histórico, os eventos da linha ou a navegação para detalhes.

#### 3. Arquivos alterados

- `index.html`: substituição do bloco inline por `<link rel="stylesheet" href="/styles/historico-cirurgias-data.css">`.
- `styles/historico-cirurgias-data.css`: novo arquivo com as duas regras originais.
- `MAPEAMENTO.md`: registro deste recorte e da validação manual informada para o recorte anterior.

#### 4. Verificações estáticas realizadas

- Confirmado que o bloco-alvo corresponde exatamente ao conteúdo inspecionado antes da alteração.
- Confirmado que a referência nova aparece uma única vez e substitui o bloco na mesma posição.
- Confirmado que as duas regras e seus valores foram preservados no novo arquivo.
- Confirmado no bundle principal o uso das classes pela linha dinâmica da tabela.
- Não foi executado build, teste automatizado, inspeção de rede, comparação visual ou teste no navegador nesta alteração.

#### 5. Limites e riscos remanescentes

- A análise estática não comprova a entrega HTTP do novo arquivo nem a equivalência da cascata computada em todos os estados.
- Como no recorte anterior, a extração de CSS inline para folha externa requer conferência visual no navegador, incluindo desktop e mobile.
- Não foram alterados JavaScript, HTML estrutural da tabela, consulta, persistência, permissões, autenticação, contexto do paciente, documentos, banco, migrations, RLS, Edge Functions ou integrações VITAI/SISREG.
- Reversão simples: restaurar o bloco `<style>` original no mesmo ponto e remover a referência e o arquivo novo.

#### 6. Resultado e próxima validação

**Feito:** segundo recorte pequeno de CSS extraído, com escopo restrito à apresentação da data na tabela de cirurgias vinculadas.

**Pendente:** conferir o histórico de cirurgias vinculadas em desktop e mobile, observando a coluna de data e a apresentação dos demais campos. A confirmação do recorte anterior não substitui esta validação.

**Próxima etapa sugerida:** aguardar a validação manual deste recorte antes de escolher outra extração. Não iniciar refatoração JavaScript ou consolidação de estilos compartilhados nesta fase.


**Validação manual informada após a publicação:**

- Em 24/12/2026, após conferir o histórico de cirurgias vinculadas, o responsável informou que o resultado estava perfeito e autorizou a continuidade.
- Registro classificado como confirmação manual do responsável; não representa teste automatizado nem inspeção independente do agente.


### 8.10. Etapa 8 — Terceiro recorte de reorganização (CSS do layout dos filtros da Gastroenterologia)

**Data:** 24/12/2026  
**Objetivo:** extrair um bloco pequeno de apresentação, limitado ao painel principal de filtros da Gastroenterologia.

#### 1. Escopo executado

- Extraído o bloco inline identificado como `gastro-filter-layout-fix`, com três regras principais e duas regras dentro de uma media query.
- Criado o arquivo `styles/gastro-filter-layout.css`.
- No `index.html`, substituído somente o bloco `<style>` pela referência externa, no mesmo ponto da sequência de estilos.
- Preservados seletores, propriedades, valores, prioridades, breakpoint de 640px e ordem das declarações.

#### 2. Justificativa e dependências verificadas

- Todos os seletores estão ancorados em `#appShell #gastroPainelPrincipal`; o escopo não é global.
- A inspeção do bundle principal confirmou que `gastroPainelPrincipal` participa do fluxo de exibição/carregamento da Gastroenterologia.
- As classes de layout são aplicadas na estrutura de filtros presente no HTML; não foi necessário alterar JavaScript nem a montagem dos filtros.
- A folha permanece na posição original relativa aos estilos seguintes, preservando a ordem da cascata.

#### 3. Arquivos alterados

- `index.html`: referência a `/styles/gastro-filter-layout.css` no lugar do bloco inline.
- `styles/gastro-filter-layout.css`: novo arquivo com as regras originais.
- `MAPEAMENTO.md`: registro deste recorte e da validação manual informada para o recorte anterior.

#### 4. Verificações estáticas realizadas

- Confirmado que o bloco no repositório corresponde ao conteúdo inspecionado antes da alteração.
- Confirmado que a referência aparece uma única vez e ocupa a posição do bloco original.
- Confirmado que as regras e a media query foram preservadas.
- Confirmado que os seletores estão limitados ao painel principal da Gastroenterologia.
- Não foi executado build, teste automatizado, inspeção de rede, comparação visual ou teste no navegador nesta alteração.

#### 5. Limites e riscos remanescentes

- A análise estática não comprova a entrega HTTP da folha externa nem a equivalência da cascata computada em todos os estados da tela.
- A extração precisa de conferência visual no painel da Gastroenterologia em desktop e mobile, especialmente a disposição dos filtros antes e depois do breakpoint de 640px.
- Não foram alterados scripts, regras de atendimento, dados, consultas, persistência, permissões, banco, migrations, RLS, Edge Functions ou integrações.
- Reversão: restaurar o bloco inline original no mesmo ponto e remover a referência e o arquivo criado.

#### 6. Resultado e próxima validação

**Feito:** terceiro recorte pequeno de CSS extraído, restrito à apresentação dos filtros da Gastroenterologia.

**Pendente:** conferir a tela de Gastroenterologia em desktop e mobile, incluindo a organização dos filtros e os campos complementares. A validação dos recortes anteriores não substitui esta conferência.

**Próxima etapa sugerida:** aguardar a validação manual deste recorte antes de escolher outra extração.


**Validação manual informada após a publicação:**

- Em 25/12/2026, após conferir a tela de Gastroenterologia, o responsável informou que a alteração estava funcionando e autorizou a continuidade.
- Registro classificado como confirmação manual do responsável; não representa teste automatizado nem inspeção independente do agente.


### 8.11. Etapa 8 — Quarto recorte de reorganização (tipografia dos cards de Pacientes Regulados)

**Data:** 25/12/2026  
**Objetivo:** retirar do HTML um bloco CSS pequeno e localizado que controla exclusivamente a apresentação do nome do paciente nos cards de Pacientes Regulados.

#### 1. Escopo executado

- Extraído o bloco inline identificado como `regulados-card-tipografia`.
- Criado o arquivo `styles/regulados-card-tipografia.css`.
- No `index.html`, substituído apenas o bloco inline por uma referência ao novo arquivo, no mesmo ponto da sequência de estilos.
- Preservados seletores, propriedades, valores, prioridades, breakpoints de 640px e regras de impressão.

#### 2. Justificativa e dependências verificadas

- Os seletores estão limitados ao componente `.regulados-card .regulados-nome-paciente`; não há seletores de elemento genéricos nem regras globais de layout.
- O próprio comentário do bloco identifica os cards como conteúdo montado dinamicamente; a extração não altera sua montagem nem o conteúdo exibido.
- O bloco contém regras de tipografia e quebra de linha, ajuste mobile e tamanho/cor na impressão. Todas foram mantidas literalmente.
- O bloco estava no documento principal; a referência externa ocupa a mesma posição relativa aos estilos seguintes para preservar a ordem da cascata.

#### 3. Arquivos alterados

- `index.html`: substituição do bloco inline pela referência `/styles/regulados-card-tipografia.css`.
- `styles/regulados-card-tipografia.css`: novo arquivo com as regras originais.
- `MAPEAMENTO.md`: registro deste recorte e da validação manual informada para o recorte anterior.

#### 4. Verificações estáticas realizadas

- Confirmado que o bloco de origem aparece uma única vez no `index.html`.
- Confirmado que a referência nova aparece uma única vez e ocupa a posição do bloco original.
- Confirmado que as regras de desktop, mobile e impressão foram preservadas sem alteração de declarações.
- Confirmado que a classe do componente está presente na estrutura de apresentação dos Pacientes Regulados; não foi alterado o código que monta os cards.
- Não foi executado build, teste automatizado, inspeção de rede, comparação visual ou teste no navegador nesta alteração.

#### 5. Limites e riscos remanescentes

- A análise estática não comprova a entrega HTTP da folha externa nem a equivalência da cascata computada em todos os estados.
- A tela de Pacientes Regulados deve ser conferida em desktop e mobile; se houver impressão dessa tela, conferir também a regra de impressão preservada.
- Não foram alterados JavaScript, dados, consultas, persistência, permissões, autenticação, navegação, banco, migrations, RLS, Edge Functions ou integrações.
- Reversão simples: restaurar o bloco inline original no mesmo ponto e remover a referência e o arquivo novo.

#### 6. Resultado e próxima validação

**Feito:** quarto recorte pequeno de CSS extraído, restrito à tipografia do nome nos cards de Pacientes Regulados.

**Pendente:** confirmação manual da tela em desktop e mobile e, quando aplicável, da apresentação impressa. Não iniciar outro recorte antes dessa conferência.

**Próxima etapa sugerida:** aguardar a validação manual deste recorte antes de escolher outra extração. Permanecer em CSS local e não avançar para refatoração JavaScript ou consolidação de estilos compartilhados sem nova análise e autorização.


**Validação manual informada após a publicação:**

- Em 25/12/2026, o responsável confirmou que os cards de Pacientes Regulados estavam perfeitos após conferir a alteração publicada.
- Registro de validação manual geral do recorte; não representa teste automatizado ou inspeção independente do agente.


### 8.12. Etapa 8 — Quinto recorte de reorganização (dimensões responsivas da logo do cabeçalho)

**Data:** 25/12/2026  
**Objetivo:** retirar do HTML um bloco CSS pequeno e estritamente limitado ao dimensionamento da logo no cabeçalho principal.

#### 1. Escopo executado

- Extraído o bloco inline identificado como `cpam-header-logo-size-improvement`.
- Criado `styles/header-logo-size.css`.
- Substituído apenas o bloco inline pela referência externa no mesmo ponto da sequência de estilos.
- Preservados seletor, propriedades, valores, prioridades e breakpoints de 850px e 390px.

#### 2. Justificativa e dependências verificadas

- O seletor está ancorado em `#appShell>header.cpam-main-header .header-brand-logo`; não altera imagens fora do cabeçalho principal.
- O bloco modifica somente apresentação da logo: exibição, dimensões máximas, altura e ajuste da imagem com `object-fit:contain`.
- As dimensões desktop, mobile e telas estreitas foram mantidas sem alteração.
- Não há seletores de navegação, botões, conteúdo, permissões ou estado funcional.
- A referência externa ocupa a posição do bloco original, preservando a ordem relativa da cascata.

#### 3. Arquivos alterados

- `index.html`: referência a `/styles/header-logo-size.css` no lugar do bloco inline.
- `styles/header-logo-size.css`: novo arquivo com as regras originais.
- `MAPEAMENTO.md`: registro deste recorte e da validação manual informada para o recorte anterior.

#### 4. Verificações estáticas realizadas

- Confirmado que o bloco de origem aparece uma única vez no HTML.
- Confirmado que a referência nova aparece uma única vez e na posição do bloco original.
- Confirmado que as regras e os breakpoints de 850px e 390px foram preservados.
- Confirmado que o seletor está restrito à logo do cabeçalho principal.
- Não foi executado build, teste automatizado, inspeção de rede, comparação visual ou teste no navegador nesta alteração.

#### 5. Limites e riscos remanescentes

- A análise estática não comprova entrega HTTP da folha nem equivalência visual em todos os dispositivos.
- Conferir o cabeçalho em desktop, mobile e tela estreita para confirmar que a logo não desloca os demais elementos.
- Não foram alterados JavaScript, navegação, autenticação, permissões, dados, banco, migrations, RLS, Edge Functions ou integrações.
- Reversão: restaurar o bloco inline original e remover a referência e o arquivo criado.

#### 6. Resultado e próxima validação

**Feito:** quinto recorte de CSS extraído, limitado às dimensões responsivas da logo do cabeçalho.

**Pendente:** validação manual do cabeçalho em desktop, mobile e tela estreita. Não iniciar outro recorte antes dessa conferência.

**Próxima etapa sugerida:** aguardar confirmação manual. Continuar com extrações CSS locais; qualquer mudança de JavaScript, navegação ou contratos compartilhados exige análise e autorização específicas.


### 8.13. Etapa 8 — Sexto recorte de reorganização (animação direcional da agenda eletiva)

**Data:** 25/12/2026  
**Objetivo:** retirar do HTML um bloco de CSS de animação, limitado à transição direcional dos dias na agenda de cirurgias eletivas.

#### 1. Escopo executado

- Registrada a validação manual positiva do quinto recorte: em 25/12/2026, o responsável informou que a logo do cabeçalho estava perfeita após conferir desktop, mobile e tela estreita.
- Extraído o bloco inline identificado como `agenda-days-directional-transition`.
- Criado o arquivo `styles/agenda-days-transition.css`.
- No `index.html`, substituído somente o bloco inline pela referência externa, no mesmo ponto da sequência de estilos.
- Preservadas as duas animações direcionais, duração de 0,32s, curva de aceleração, seletores, classes, propriedades e regra de respeito a `prefers-reduced-motion: reduce`.

#### 2. Justificativa e dependências verificadas

- Os seletores de aplicação estão limitados a `#appShell #agendaSemanaCards`; as animações não são aplicadas globalmente a outros calendários ou módulos.
- A inspeção do bundle principal confirmou que a função `atualizarSemanaAgendaEletiva()` adiciona e remove as classes `agenda-days-enter-next` e `agenda-days-enter-prev` no elemento `agendaSemanaCards` quando o período muda.
- O CSS contém apenas definição e aplicação de animações; nenhum código JavaScript, cálculo de datas, filtro, consulta, montagem de dias ou estado da agenda foi alterado.
- A referência externa ocupa a posição do bloco original, preservando a ordem relativa da cascata.

#### 3. Arquivos alterados

- `index.html`: substituição do bloco inline pela referência `/styles/agenda-days-transition.css`.
- `styles/agenda-days-transition.css`: novo arquivo com as regras originais.
- `MAPEAMENTO.md`: registro deste recorte e da validação manual informada para o recorte anterior.

#### 4. Verificações estáticas realizadas

- Confirmado que o bloco original aparece uma única vez no HTML e foi substituído na mesma posição.
- Confirmado que a nova referência aparece uma única vez.
- Confirmado que as regras, duração, direção, curva de animação e preferência por movimento reduzido foram preservadas.
- Confirmado no bundle que as classes são aplicadas à agenda eletiva durante a mudança de período.
- Não foi executado build, teste automatizado, inspeção de rede, comparação visual ou teste no navegador pelo agente.

#### 5. Limites e riscos remanescentes

- A análise estática não comprova a entrega HTTP do arquivo CSS nem a equivalência visual em todos os navegadores.
- A extração de CSS inline para arquivo externo deve ser conferida na agenda eletiva, especialmente ao avançar e retroceder períodos, e com a configuração de movimento reduzido do dispositivo.
- Não foram alterados JavaScript, navegação, datas, consultas, persistência, permissões, autenticação, dados, banco, migrations, RLS, Edge Functions ou integrações VITAI/SISREG.
- Reversão simples: restaurar o bloco inline original no mesmo ponto e remover a referência e o arquivo novo.

#### 6. Resultado e próxima validação

**Feito:** sexto recorte de CSS extraído, restrito à animação direcional da agenda de cirurgias eletivas.

**Pendente:** conferir a agenda eletiva ao navegar para períodos seguintes e anteriores, em desktop e mobile. Se possível, verificar também que a animação é desativada quando o dispositivo solicita movimento reduzido.

**Próxima etapa sugerida:** aguardar a validação manual deste recorte antes de escolher outra extração. Permanecer em CSS local; mudanças em JavaScript, navegação ou contratos compartilhados exigem análise e autorização específicas.


### 8.14. Etapa 8 — Sétimo recorte de reorganização (contraste do resumo de agenda eletiva em dispositivos móveis)

**Data:** 26/12/2026  
**Objetivo:** retirar do HTML um bloco de CSS restrito à apresentação do resumo de agenda eletiva na tabela de pacientes agendados para hoje, em telas de até 767px.

#### 1. Escopo executado

- Registrada a validação manual positiva do sexto recorte: em 26/12/2026, o responsável confirmou que a navegação da agenda eletiva e as animações de avanço e retorno funcionam corretamente.
- Extraído o bloco inline identificado como `cpam-eletivos-mobile-contrast`.
- Criado o arquivo `styles/eletivos-mobile-contrast.css`.
- No `index.html`, substituído somente o bloco inline pela referência externa, no mesmo ponto da sequência de estilos.
- Preservados o breakpoint de 767px, os seletores, a visibilidade, o layout flexível, as cores, bordas e regras de preenchimento de cor do texto e ícones.

#### 2. Justificativa e dependências verificadas

- Os seletores estão limitados à seção `#secPacientesAgendadosHoje`, à tabela `#pacientesHojeTabela` e ao resumo `.cpam-agenda-eletiva-resumo`.
- O bloco não utiliza seletores globais nem altera outros módulos ou tabelas.
- A regra foi mantida integralmente, sem mudar declarações, prioridades, breakpoint ou ordem.
- Nenhuma consulta, montagem de dados, evento ou regra de agendamento foi modificada.

#### 3. Arquivos alterados

- `index.html`: substituição do bloco inline pela referência `/styles/eletivos-mobile-contrast.css`.
- `styles/eletivos-mobile-contrast.css`: novo arquivo com as regras originais.
- `MAPEAMENTO.md`: registro deste recorte e da validação manual informada para o recorte anterior.

#### 4. Verificações estáticas realizadas

- Confirmado que o bloco de origem aparece uma única vez no HTML.
- Confirmado que a referência externa aparece uma única vez e ocupa a posição do bloco original.
- Confirmado que o arquivo novo preserva as regras, o breakpoint e os seletores originais.
- Confirmado que o seletor está restrito à apresentação mobile do resumo de agenda eletiva em Pacientes Agendados Hoje.
- Não foi executado build, teste automatizado, inspeção de rede, comparação visual ou teste no navegador pelo agente.

#### 5. Limites e riscos remanescentes

- A análise estática não comprova a entrega HTTP da folha nem a equivalência visual em todos os dispositivos.
- Como o bloco controla também visibilidade e modo de exibição, além das cores, conferir a linha/resumo de agenda eletiva na tela Pacientes Agendados Hoje em largura mobile.
- Não foram alterados JavaScript, consultas, dados, agendamentos, navegação, persistência, permissões, autenticação, banco, migrations, RLS, Edge Functions ou integrações VITAI/SISREG.
- Reversão simples: restaurar o bloco inline original no mesmo ponto e remover a referência e o arquivo novo.

#### 6. Resultado e próxima validação

**Feito:** sétimo recorte de CSS extraído, restrito ao resumo de agenda eletiva em Pacientes Agendados Hoje na largura mobile.

**Pendente:** conferir a tela Pacientes Agendados Hoje em celular, verificando se o resumo continua visível, legível e alinhado, sem alterar a apresentação desktop.

**Próxima etapa sugerida:** aguardar a validação manual deste recorte antes de escolher outra extração. Permanecer em CSS local; mudanças em JavaScript, navegação ou contratos compartilhados exigem análise e autorização específicas.


### 8.15. Etapa 8 — Oitavo recorte de reorganização (estilos do formulário de recuperação de senha)

**Data:** 26/12/2026  
**Objetivo:** retirar do HTML um pequeno bloco CSS dedicado exclusivamente à apresentação do formulário de recuperação de senha.

#### 1. Escopo executado

- Registrada a validação manual positiva do sétimo recorte: em 26/12/2026, o responsável confirmou que o resumo da agenda eletiva na tela Pacientes Agendados Hoje permaneceu perfeito em celular.
- Extraído o bloco inline identificado como `cpam-password-recovery-style`.
- Criado o arquivo `styles/password-recovery.css`.
- No `index.html`, substituído somente o bloco inline pela referência externa, na mesma posição da sequência de estilos.
- Preservadas integralmente as três regras CSS, sem alteração de seletores, propriedades, valores, prioridades ou ordem.

#### 2. Justificativa e dependências verificadas

- Os seletores estão limitados a `#authScreen #authRecuperarSenha` e aos elementos internos do formulário de recuperação de senha.
- As regras ajustam somente a margem superior do formulário, a margem do link de retorno ao login e a opacidade/cursor do botão de envio quando desabilitado.
- A estrutura HTML confirma que `#authRecuperarSenha` é um painel próprio, separado dos painéis de cadastro, login e criação de nova senha.
- Não foram alterados o evento `enviarRecuperacaoSenha(event)`, a função `mostrarLogin()`, campos, validações, autenticação ou o fluxo de envio de e-mail.

#### 3. Arquivos alterados

- `index.html`: substituição do bloco inline pela referência `/styles/password-recovery.css`.
- `styles/password-recovery.css`: novo arquivo com as três regras originais.
- `MAPEAMENTO.md`: registro deste recorte e da validação manual informada para o recorte anterior.

#### 4. Verificações estáticas realizadas

- Confirmado que o bloco original aparece uma única vez no HTML.
- Confirmado que a referência externa aparece uma única vez e substitui o bloco na mesma posição.
- Confirmado que o arquivo novo contém as três regras originais sem mudanças nas declarações.
- Confirmado que os seletores permanecem restritos ao painel de recuperação de senha.
- Não foi executado build, teste automatizado, inspeção de rede, comparação visual ou teste no navegador pelo agente.

#### 5. Limites e riscos remanescentes

- A análise estática não comprova a entrega HTTP da folha nem a equivalência visual em todos os navegadores.
- A tela de recuperação de senha deve ser conferida visualmente, incluindo espaçamento, retorno ao login e estado desabilitado do botão durante o envio.
- Não foram alterados JavaScript, autenticação, envio de e-mail, dados, navegação, permissões, banco, migrations, RLS, Edge Functions ou integrações VITAI/SISREG.
- Reversão simples: restaurar o bloco inline original no mesmo ponto e remover a referência e o arquivo novo.

#### 6. Resultado e próxima validação

**Feito:** oitavo recorte de CSS extraído, limitado ao formulário de recuperação de senha.

**Pendente:** validação manual da tela de recuperação de senha em desktop e celular. Conferir o espaçamento do formulário, o link “Voltar para o login” e o comportamento visual do botão enquanto estiver desabilitado durante o envio.

**Próxima etapa sugerida:** aguardar a validação manual deste recorte antes de escolher outra extração. Permanecer em CSS local; mudanças em JavaScript, navegação ou contratos compartilhados exigem análise e autorização específicas.


### 8.16. Etapa 8 — Nono recorte de reorganização (degradê institucional do login desktop)

**Data:** 26/12/2026  
**Objetivo:** retirar do HTML um bloco CSS de apresentação restrito ao painel de identificação do login em telas desktop.

#### 1. Escopo executado

- Registrada a validação manual positiva do oitavo recorte: em 26/12/2026, o responsável confirmou que a tela de recuperação de senha, o espaçamento, o retorno ao login e o estado visual do botão estavam perfeitos.
- Extraído o bloco inline identificado como `cpam-login-desktop-green-gradient-20261221`.
- Criado o arquivo `styles/login-desktop-gradient.css`.
- No `index.html`, substituído somente o bloco inline pela referência externa, no mesmo ponto da sequência de estilos.
- Preservados o comentário, a media query de 851px, o seletor, o degradê, a prioridade `!important` e a declaração original.

#### 2. Justificativa e dependências verificadas

- A regra está restrita a `#authScreen .login-brand` e só se aplica a partir de 851px.
- O elemento corresponde ao painel verde de identificação institucional no layout desktop do login.
- A estrutura HTML mantém esse painel separado de `.login-panel`, onde ficam os formulários.
- A regra não altera dimensões, posicionamento, conteúdo, campos, botões, autenticação, cadastro ou recuperação de senha.
- A referência externa ocupa a posição original do bloco, preservando a ordem relativa da cascata.

#### 3. Arquivos alterados

- `index.html`: substituição do bloco inline pela referência `/styles/login-desktop-gradient.css`.
- `styles/login-desktop-gradient.css`: novo arquivo com a regra original.
- `MAPEAMENTO.md`: registro deste recorte e da validação manual informada para o recorte anterior.

#### 4. Verificações estáticas realizadas

- Confirmado que o bloco original aparece uma única vez no HTML.
- Confirmado que a referência externa aparece uma única vez e substitui o bloco na mesma posição.
- Confirmado que o novo arquivo preserva o comentário, a media query, o seletor e a declaração do degradê.
- Confirmado que o degradê original aparece uma única vez no HTML antes da extração e que o seletor está limitado ao painel de login desktop.
- Não foi executado build, teste automatizado, inspeção de rede, comparação visual ou teste no navegador pelo agente.

#### 5. Limites e riscos remanescentes

- A análise estática não comprova a entrega HTTP da folha nem a equivalência visual em todos os navegadores.
- Conferir o painel verde do login em desktop, especialmente a continuidade do degradê e a separação visual em relação ao painel branco.
- Em telas de até 850px, a regra não deve se aplicar, conforme a media query original.
- Não foram alterados JavaScript, autenticação, cadastro, recuperação de senha, navegação, permissões, dados, banco, migrations, RLS, Edge Functions ou integrações VITAI/SISREG.
- Reversão simples: restaurar o bloco inline original no mesmo ponto e remover a referência e o arquivo novo.

#### 6. Resultado e próxima validação

**Feito:** nono recorte de CSS extraído, limitado ao degradê do painel verde do login desktop.

**Pendente:** validação manual do login em desktop, verificando o degradê e a separação do painel branco; conferir também que a apresentação mobile permaneceu inalterada.

**Próxima etapa sugerida:** aguardar a validação manual deste recorte antes de escolher outra extração. Permanecer em CSS local; mudanças em JavaScript, navegação ou contratos compartilhados exigem análise e autorização específicas.


### 8.17. Etapa 8 — Décimo recorte de reorganização (espaçamento da marca no login mobile)

**Data:** 26/12/2026  
**Objetivo:** retirar do HTML um bloco CSS pequeno, limitado ao espaçamento entre a logo e o título institucional do cartão de identificação do login em telas de até 850px.

#### 1. Validação do recorte anterior

- Registrada a confirmação manual positiva do nono recorte: em 26/12/2026, o responsável confirmou que o degradê do painel verde do login desktop, a separação do painel branco e a apresentação mobile permaneceram corretos.
- O deployment correspondente ao commit `44e467c740a91c1a2a0452076d0f02801f6a2d21` foi consultado na Vercel e estava **READY**, com alvo de produção.

#### 2. Escopo executado

- Extraído o bloco inline identificado como `cpam-login-mobile-title-breathing-room-20261221`.
- Criado o arquivo `styles/login-mobile-title-spacing.css`.
- No `index.html`, substituído somente o bloco inline pela referência `/styles/login-mobile-title-spacing.css`, na mesma posição da sequência de estilos.
- Preservados integralmente o comentário, a media query de 850px, os seletores, as propriedades, os valores, as prioridades `!important` e a ordem das declarações.

#### 3. Justificativa e dependências verificadas

- Os seletores estão limitados a `#authScreen .login-mobile-brand-card` e aos elementos internos `.login-mobile-institution` e `.login-card-logo`.
- A regra é aplicada somente até 850px; não altera o painel de identificação desktop.
- O bloco ajusta exclusivamente `margin-top`, `padding-top`, `position`, `top` e `margin-bottom` desses elementos.
- Não modifica a estrutura HTML, dimensões gerais dos painéis, campos, botões, cadastro, recuperação de senha ou autenticação.
- A referência externa ocupa a posição original do bloco, preservando a ordem relativa da cascata.

#### 4. Arquivos alterados

- `index.html`: substituição do bloco inline pela referência `/styles/login-mobile-title-spacing.css`.
- `styles/login-mobile-title-spacing.css`: novo arquivo com as regras originais.
- `MAPEAMENTO.md`: registro deste recorte e da validação manual informada para o recorte anterior.

#### 5. Verificações estáticas realizadas

- Confirmado que o bloco de origem foi localizado uma única vez.
- Confirmado que o conteúdo extraído corresponde integralmente ao CSS original inspecionado.
- Confirmado que a referência externa aparece uma única vez e substitui o bloco na mesma posição.
- Confirmado que o arquivo novo preserva o breakpoint, os seletores, as declarações e os valores.
- Não foi executado build, teste automatizado, inspeção de rede, comparação visual ou teste no navegador pelo agente.

#### 6. Limites e riscos remanescentes

- A análise estática não comprova a entrega HTTP da folha nem a equivalência visual em todos os navegadores.
- Conferir o cartão institucional do login em celular e em largura próxima ao limite de 850px, observando o respiro entre logo e título.
- Em desktop acima de 850px, esta regra não deve se aplicar, conforme a media query original.
- Não foram alterados JavaScript, autenticação, cadastro, recuperação de senha, navegação, permissões, dados, banco, migrations, RLS, Edge Functions ou integrações VITAI/SISREG.
- Reversão simples: restaurar o bloco inline original no mesmo ponto e remover a referência e o arquivo novo.

#### 7. Resultado e próxima validação

**Feito:** décimo recorte de CSS extraído, restrito ao espaçamento da marca no cartão de login mobile.

**Validação manual do responsável:** em 26/12/2026, o responsável confirmou: “Tudo perfeito como deve ser”. A confirmação aprova visualmente o recorte em sua validação manual. Não foram fornecidos resultados separados por largura/dispositivo, portanto o registro não afirma medições específicas além da avaliação geral positiva.

**Pendente:** nenhuma pendência visual foi relatada para este recorte. Permanecem os limites de que não houve teste automatizado ou validação independente pelo agente.

**Próxima etapa sugerida:** selecionar outro recorte CSS local de baixo risco, após autorização do responsável. Mudanças em JavaScript, navegação ou contratos compartilhados continuam fora do escopo sem análise e autorização específicas.


### 8.18. Etapa 8 — Décimo primeiro recorte de reorganização (pesos tipográficos da identificação do login desktop)

**Data:** 27/12/2026  
**Objetivo:** retirar do HTML um bloco CSS de apresentação restrito aos pesos tipográficos e à permanência em uma linha do título e da identificação institucional no painel desktop do login.

#### 1. Validação do recorte anterior

- Registrada a validação manual positiva do décimo recorte: em 26/12/2026, o responsável confirmou: “Tudo perfeito como deve ser”.
- O deployment automático do registro documental anterior, associado ao commit `af428c04fe7f474c65d08e591ca43b5b9f9ceadf`, foi consultado novamente e confirmado como **READY**, com alvo de produção.
- A branch `main` foi conferida antes da alteração e estava no commit `af428c04fe7f474c65d08e591ca43b5b9f9ceadf`.

#### 2. Escopo executado

- Extraído o bloco inline identificado como `cpam-login-restore-stronger-brand-weights-20261221`.
- Criado o arquivo `styles/login-desktop-brand-weights.css` com o conteúdo interno original do bloco, sem reescrever as regras.
- No `index.html`, substituído somente o bloco inline pela referência `<link rel="stylesheet" href="/styles/login-desktop-brand-weights.css">`, na mesma posição da sequência de estilos.
- Preservados o breakpoint de 851px, os seletores, as declarações, os valores, as prioridades `!important` e a ordem das regras.

#### 3. Justificativa e dependências verificadas

- As regras estão limitadas a `#authScreen .login-brand .login-desktop-identity` e aos elementos internos `h1` e `.login-institution).
- O bloco atua somente a partir de 851px, portanto não se aplica ao layout mobile.
- As propriedades tratadas são `font-weight` e `white-space`; não há alteração de dimensões, posicionamento, estrutura, campos ou comportamento dos formulários.
- Os blocos de estilo desktop que vêm depois no HTML foram mantidos intactos. A nova referência ocupa exatamente a posição do bloco original, preservando a cascata.
- O arquivo CSS novo não existia na branch antes desta alteração.

#### 4. Arquivos alterados

- `index.html`: substituição do bloco inline pela referência externa no mesmo ponto.
- `styles/login-desktop-brand-weights.css`: novo arquivo com o conteúdo CSS original.
- `MAPEAMENTO.md`: registro deste recorte, da validação anterior e dos limites de verificação.

#### 5. Verificações estáticas realizadas

- Confirmado que o bloco de origem aparece uma única vez no HTML.
- Confirmado que o CSS extraído foi copiado integralmente para o arquivo novo.
- Confirmado que a referência externa substitui o bloco na mesma posição.
- Confirmado que o breakpoint, os seletores, as propriedades, os valores e as prioridades permanecem idênticos.
- Confirmado que não foi necessário alterar JavaScript ou qualquer arquivo de regra funcional.
- Não foi executado build, teste automatizado, inspeção de rede, comparação visual ou teste no navegador pelo agente.

#### 6. Limites, riscos e reversão

- A análise estática não comprova a entrega HTTP da nova folha nem a equivalência visual em todos os navegadores.
- A validação manual deverá conferir a identificação institucional do login em desktop, especialmente o peso do título e do texto institucional e a permanência do título em uma linha.
- O layout mobile não deve ser afetado, pois a regra original exige largura mínima de 851px.
- Não foram alterados JavaScript, autenticação, cadastro, recuperação de senha, navegação, permissões, dados, banco, migrations, RLS, Edge Functions ou integrações VITAI/SISREG.
- Reversão: restaurar o bloco inline original no mesmo ponto do HTML e remover a referência e o arquivo CSS novo.

#### 7. Resultado e próxima validação

**Feito:** décimo primeiro recorte de CSS extraído, limitado à tipografia da identificação institucional no login desktop.

**Concluído:** deployment automático READY e validação manual positiva em 26/12/2026. O responsável confirmou que o login desktop e o mobile permaneceram corretos, sem relatar problemas.

**Validação manual do responsável — recorte 8.18:** em 26/12/2026, após testar a publicação, o responsável confirmou: “Sim estamos indo bem deu tudo certo Pode prosseguir”. A confirmação é registrada como aprovação manual positiva do recorte de tipografia da identificação institucional no login desktop. Não foram relatados problemas. Não se atribuem testes automatizados ou medições específicas que não foram informados.


**Próxima etapa sugerida:** aguardar a confirmação manual deste recorte antes de selecionar outro trecho. Permanecer em extrações CSS locais; alterações em JavaScript, navegação ou contratos compartilhados continuam fora do escopo sem análise e autorização específicas.


### 8.19. Etapa 8 — Décimo segundo recorte de reorganização (layout da equipe cirúrgica)

**Data:** 26/12/2026  
**Objetivo:** retirar do HTML um bloco CSS restrito à organização em grade dos campos de equipe cirúrgica no formulário/modal de cirurgia.

#### 1. Validação do recorte anterior

- O responsável testou a publicação do recorte 8.18 e confirmou: “Sim estamos indo bem deu tudo certo Pode prosseguir”.
- A aprovação manual foi registrada na própria seção 8.18.
- O deployment do recorte 8.18, commit `8f7337d82ee050be053464ce88d93275dc1a8c22`, foi consultado e confirmado como **READY**, com alvo de produção.
- A branch `main` foi conferida antes da alteração e estava no commit `8f7337d82ee050be053464ce88d93275dc1a8c22`.

#### 2. Escopo executado

- Extraído o bloco inline identificado como `cpam-cir-team-layout`.
- Criado `styles/cir-team-layout.css` com o conteúdo interno original do bloco, sem reescrever as regras.
- No `index.html`, substituído somente o bloco inline pela referência `<link rel="stylesheet" href="/styles/cir-team-layout.css">`, na mesma posição.
- Preservados seletores, propriedades, valores, ordem, breakpoint de 700px e comportamento responsivo definido pelo CSS original.

#### 3. Justificativa e dependências verificadas

- Todos os seletores estão ancorados em `#formModalCirurgia`, limitando a aplicação ao formulário/modal de cirurgia.
- As classes `.cpam-cir-team-grid`, `.cpam-cir-team-row`, `.cpam-cir-team-professional`, `.cpam-cir-team-support` e `.cpam-cir-team-anesthesia` foram verificadas no HTML.
- O bloco aparece uma única vez e não foram encontrados blocos CSS posteriores que repitam esses seletores.
- A folha trata somente de layout CSS: grades, espaçamento, alinhamento e largura mínima. Nenhum campo, rótulo, evento ou regra de gravação foi alterado.
- O arquivo de destino foi consultado e não foi encontrado na branch antes desta alteração.

#### 4. Arquivos alterados

- `index.html`: substituição do bloco inline pela referência externa na mesma posição.
- `styles/cir-team-layout.css`: novo arquivo com o CSS original.
- `MAPEAMENTO.md`: registro do recorte 8.19 e da aprovação manual do recorte 8.18.

#### 5. Verificações estáticas realizadas

- Confirmado que o bloco de origem aparece uma única vez.
- Confirmado que o CSS extraído corresponde integralmente ao conteúdo original.
- Confirmado que a referência externa substitui o bloco na mesma posição.
- Confirmado que os seletores permanecem restritos ao `#formModalCirurgia`.
- Confirmado que não houve alterações em JavaScript, estrutura do formulário, campos ou persistência.
- Não foi executado build, teste automatizado, comparação visual, inspeção de rede ou teste no navegador pelo agente.

#### 6. Limites, riscos e reversão

- A análise estática não comprova a entrega HTTP da nova folha nem a equivalência visual em todos os navegadores.
- A validação manual deverá abrir o formulário/modal de cirurgia e conferir a disposição dos campos da equipe em desktop e em largura móvel, especialmente a passagem para uma coluna no breakpoint de 700px.
- Não foram alterados eventos, validações, gravação de cirurgia, autenticação, navegação, permissões, dados, banco, migrations, RLS, Edge Functions ou integrações VITAI/SISREG.
- Reversão: restaurar o bloco inline original na posição anterior e remover a referência e o arquivo CSS novo.

#### 7. Resultado e próxima validação

**Feito:** décimo segundo recorte de CSS extraído, limitado ao layout da equipe cirúrgica dentro de `#formModalCirurgia`.

**Pendente:** deployment automático deste commit e validação manual do modal em desktop e mobile.

**Próxima etapa sugerida:** aguardar a confirmação manual deste recorte antes de escolher outro trecho. Permanecer em extrações CSS locais; mudanças em JavaScript, navegação ou contratos compartilhados continuam fora do escopo sem análise e autorização específicas.


### 8.20. Etapa 8 — Décimo terceiro recorte de reorganização (estado visual de sucesso dos botões)

**Data:** 26/12/2026  
**Objetivo:** retirar do HTML uma regra CSS de um único seletor, responsável pela aparência temporária de sucesso dos botões dentro da aplicação.

#### 1. Validação do recorte anterior

- Em 26/12/2026, o responsável confirmou: “Tudo perfeito Pode prosseguir”. A confirmação registra a aprovação manual positiva do recorte 8.19 (layout da equipe cirúrgica).
- O deployment do recorte 8.19, commit `9b344be72f626cf29bb0256bf0cb9d4360e48aaa`, foi consultado na Vercel e confirmado como **READY**, com alvo de produção.
- A branch `main` foi conferida antes da alteração e estava no commit `9b344be72f626cf29bb0256bf0cb9d4360e48aaa`.

#### 2. Escopo executado

- Extraída a regra CSS que seleciona `#appShell button.cpam-botao-sucesso`.
- Criado o arquivo `styles/button-success-feedback.css` com o conteúdo original da regra, sem reescrever propriedades ou valores.
- No `index.html`, substituído somente o bloco `<style>` correspondente pela referência `<link rel="stylesheet" href="/styles/button-success-feedback.css">`, na mesma posição da sequência de estilos.
- Preservados seletor, declarações, valores, prioridade `!important` e ordem relativa da cascata.

#### 3. Justificativa e dependências verificadas

- O seletor está limitado aos botões dentro de `#appShell` que recebem a classe `.cpam-botao-sucesso`.
- A classe é aplicada e removida pelo código JavaScript existente para representar o estado temporário de sucesso; esse código não foi alterado.
- A regra aparece uma única vez no CSS inline do `index.html`; não foi identificada outra regra CSS com o mesmo seletor no documento.
- O bloco não contém media query nem regras adicionais, e não modifica dimensões, estrutura, eventos ou persistência dos botões.
- A nova referência ocupa exatamente a posição do bloco original, preservando a ordem da cascata.

#### 4. Arquivos alterados

- `index.html`: substituição do bloco inline pela referência externa na mesma posição.
- `styles/button-success-feedback.css`: novo arquivo com a regra original.
- `MAPEAMENTO.md`: registro deste recorte e da aprovação manual do recorte 8.19.

#### 5. Verificações estáticas realizadas

- Confirmado que o bloco original aparece exatamente uma vez no HTML.
- Confirmado que o seletor aparece uma única vez na regra CSS inline e que a classe é acionada pelo JavaScript existente.
- Confirmado que o arquivo de destino ainda não existia na branch antes da alteração.
- Confirmado que a referência externa substitui o bloco na mesma posição.
- Confirmado que o CSS extraído preserva integralmente o seletor, as propriedades, os valores e as prioridades.
- Não foi executado build, teste automatizado, inspeção de rede, comparação visual ou teste no navegador pelo agente.

#### 6. Limites, riscos e reversão

- A análise estática não comprova a entrega HTTP da nova folha nem a equivalência visual em todos os navegadores.
- A validação manual deverá acionar uma ação que apresente o estado de sucesso de um botão e conferir se a aparência temporária continua correta; depois, confirmar que o botão retorna ao estado original.
- Como a classe pode ser usada em diferentes ações dentro do aplicativo, conferir pelo menos um fluxo em que o estado de sucesso seja exibido, sem necessidade de testar ou alterar dados reais.
- Não foram alterados JavaScript, autenticação, navegação, permissões, dados, banco, migrations, RLS, Edge Functions ou integrações VITAI/SISREG.
- Reversão: restaurar o bloco `<style>` original no mesmo ponto do HTML e remover a referência e o arquivo CSS novo.

#### 7. Resultado e próxima validação

**Feito:** décimo terceiro recorte de CSS extraído, limitado à aparência temporária de sucesso dos botões dentro de `#appShell`.

**Validação manual aprovada:** em 26/12/2026, o responsável confirmou: “Tá ok Podemos prosseguir”. O deployment `dpl_HjrimZYz7h7EHzfw2eHWv8VEJpCV`, do commit `f4f2f444142a8332c9045687bf85ded93623b7bb`, foi confirmado como **READY** em produção.

**Próxima etapa sugerida:** aguardar a confirmação manual deste recorte antes de selecionar outro trecho. Permanecer em extrações CSS locais; mudanças em JavaScript, navegação ou contratos compartilhados continuam fora do escopo sem análise e autorização específicas.


### 8.21. Etapa 8 — Décimo quarto recorte de reorganização (camada das notificações globais)

**Data:** 26/12/2026  
**Objetivo:** retirar do HTML o bloco CSS responsável por manter as notificações globais acima do cabeçalho e dos elementos com posicionamento fixo, preservando sua apresentação em desktop e dispositivos móveis.

#### 1. Validação do recorte anterior

- Em 26/12/2026, o responsável confirmou: “Tá ok Podemos prosseguir”, aprovando manualmente o recorte 8.20 (estado visual de sucesso dos botões).
- O deployment do commit `f4f2f444142a8332c9045687bf85ded93623b7bb` foi consultado na Vercel e confirmado como **READY**, com alvo de produção.
- A branch `main` foi conferida antes da alteração e estava no commit `f4f2f444142a8332c9045687bf85ded93623b7bb`.

#### 2. Escopo executado

- Extraído o bloco identificado como `cpam-toast-overlay-priority`.
- Criado `styles/toast-overlay-priority.css` com o conteúdo CSS original, sem reescrever seletores, propriedades, valores ou prioridades.
- No `index.html`, substituído somente o bloco `<style>` pela referência `<link rel="stylesheet" href="/styles/toast-overlay-priority.css">`, na mesma posição.
- Preservados o posicionamento fixo, o nível de empilhamento, o isolamento, o tratamento de eventos de ponteiro e o breakpoint mobile de 640px.

#### 3. Justificativa e dependências verificadas

- O bloco contém somente regras para `body #toastContainer` e seus elementos filhos.
- O identificador `toastContainer` aparece uma única vez na marcação HTML; não foram encontrados outros blocos posteriores que redefinam as regras específicas extraídas.
- A folha é dedicada à camada visual das notificações; nenhum evento, mensagem, temporizador ou lógica JavaScript foi alterado.
- A referência externa ocupa exatamente a posição do bloco original, preservando a ordem da cascata.
- O arquivo de destino não existia na branch antes da alteração.

#### 4. Arquivos alterados

- `index.html`: substituição do bloco inline pela referência externa na mesma posição.
- `styles/toast-overlay-priority.css`: novo arquivo com o CSS original.
- `MAPEAMENTO.md`: aprovação manual do recorte 8.20 e documentação deste recorte.

#### 5. Verificações estáticas realizadas

- Confirmado que o bloco de origem aparece exatamente uma vez.
- Confirmado que o conteúdo CSS extraído corresponde integralmente ao bloco original.
- Confirmado que a referência externa substitui o bloco na mesma posição.
- Confirmado que o destino não existia antes da alteração.
- Confirmado que não houve alteração em JavaScript, estrutura do contêiner, mensagens ou funcionamento das notificações.
- Não foi executado build, teste automatizado, inspeção de rede, comparação visual ou teste no navegador pelo agente.

#### 6. Limites, riscos e reversão

- A análise estática não comprova a entrega HTTP da nova folha nem a equivalência visual em todos os navegadores.
- A validação manual deverá conferir se as notificações continuam visíveis acima do cabeçalho e dos elementos fixos, em desktop e mobile.
- Não foram alterados autenticação, navegação, permissões, dados, banco, migrations, RLS, Edge Functions ou integrações VITAI/SISREG.
- Reversão: restaurar o bloco `<style>` original na posição anterior e remover a referência e o arquivo CSS novo.

#### 7. Resultado e próxima validação

**Feito:** décimo quarto recorte de CSS extraído, limitado à camada visual e ao posicionamento das notificações globais.

**Validação manual aprovada:** em 26/12/2026, o responsável confirmou: “Tá perfeito pode prosseguir”. O deployment `dpl_J1XFh85qKgxvTFqTjr9U29MiWw3L`, do commit `6767e66187513eeb6c980a1a95355a1921e9bc3e`, foi confirmado como **READY** em produção.

**Próxima etapa sugerida:** aguardar a confirmação manual deste recorte antes de selecionar outro trecho. Permanecer em extrações CSS locais; mudanças em JavaScript, navegação ou contratos compartilhados continuam fora do escopo sem análise e autorização específicas.


### 8.22. Etapa 8 — Décimo quinto recorte de reorganização (avisos e limites da programação cirúrgica)

**Data:** 26/12/2026  
**Objetivo:** separar do HTML as regras visuais dos avisos de profissional obrigatório e dos limites do resumo da programação cirúrgica, mantendo o escopo restrito à Regulação.

#### 1. Validação do recorte anterior

- Em 26/12/2026, o responsável confirmou: “Tá perfeito pode prosseguir”, aprovando manualmente o recorte 8.21 (posicionamento das notificações globais).
- O deployment do commit `6767e66187513eeb6c980a1a95355a1921e9bc3e` foi consultado na Vercel e confirmado como **READY**, com alvo de produção.
- A branch `main` foi conferida antes da alteração e estava no commit `6767e66187513eeb6c980a1a95355a1921e9bc3e`.

#### 2. Escopo executado

- Extraído o bloco identificado como `cpam-agenda-inline-warning-and-limits`.
- Criado `styles/regular-agenda-warnings.css` com o conteúdo CSS original, sem reescrever seletores, propriedades, valores ou prioridades.
- No `index.html`, substituído somente o bloco `<style>` pela referência `<link rel="stylesheet" href="/styles/regular-agenda-warnings.css">`, na mesma posição.
- Preservados os estilos do aviso de profissional obrigatório, dos campos em estado de atenção e das notas de limite do resumo da agenda.

#### 3. Justificativa e dependências verificadas

- Todos os seletores estão limitados ao `#appShell` e aos elementos da programação cirúrgica.
- As classes `cpam-inline-doctor-warning`, `cpam-doctor-required`, `cpam-summary-limit-note` e `cpam-summary-limits-wrap` já existem no HTML ou são utilizadas pelo código atual.
- Não foram encontrados blocos CSS posteriores que repitam os seletores específicos extraídos.
- A referência externa ocupa exatamente a posição do bloco original, preservando a ordem da cascata.
- O arquivo de destino não existia na branch antes da alteração.
- O JavaScript que aplica estados, valida profissionais e apresenta os limites não foi alterado.

#### 4. Arquivos alterados

- `index.html`: substituição do bloco inline pela referência externa na mesma posição.
- `styles/regular-agenda-warnings.css`: novo arquivo com o CSS original.
- `MAPEAMENTO.md`: aprovação manual do recorte 8.21 e documentação deste recorte.

#### 5. Verificações estáticas realizadas

- Confirmado que o bloco de origem aparece exatamente uma vez.
- Confirmado que o conteúdo CSS extraído corresponde integralmente ao bloco original.
- Confirmado que a referência externa substitui o bloco na mesma posição.
- Confirmado que os seletores específicos não aparecem novamente em regras CSS posteriores.
- Confirmado que as classes funcionais permanecem referenciadas no HTML e no código existente.
- Não foi executado build, teste automatizado, inspeção de rede, comparação visual ou teste no navegador pelo agente.

#### 6. Limites, riscos e reversão

- A análise estática não comprova a entrega HTTP da nova folha nem a equivalência visual em todos os navegadores.
- A validação manual deverá conferir o aviso de profissional obrigatório, o destaque do campo e a nota de limite do resumo da programação, sem alterar registros reais.
- Não foram alterados JavaScript, autenticação, navegação, permissões, dados, banco, migrations, RLS, Edge Functions ou integrações VITAI/SISREG.
- Reversão: restaurar o bloco `<style>` original no mesmo ponto do HTML e remover a referência e o arquivo CSS novo.

#### 7. Resultado e próxima validação

**Feito:** décimo quinto recorte de CSS extraído, restrito aos avisos e limites da programação cirúrgica.

**Validação manual aprovada:** em 26/12/2026, o responsável confirmou: “Tá perfeito Pode prosseguir”. A confirmação aprova o recorte 8.22 após validação em desktop e mobile. O deployment automático foi confirmado como READY em produção.

**Próxima etapa sugerida:** prosseguir para o recorte 8.23, mantendo a revisão geral prevista após o recorte 8.25.


### 8.23. Etapa 8 — Décimo sexto recorte de reorganização (indicadores resumidos da agenda eletiva)

**Data:** 26/12/2026  
**Objetivo:** retirar do HTML o bloco CSS responsável pela apresentação dos quatro indicadores resumidos da agenda eletiva, preservando a disposição desktop e a adaptação para dispositivos móveis.

#### 1. Validação do recorte anterior

- Em 26/12/2026, o responsável confirmou: “Tá perfeito Pode prosseguir”, aprovando manualmente o recorte 8.22 (avisos e limites da programação cirúrgica).
- O deployment do commit `2f6ec131b3778e1439644b105e141057e8792b98` foi consultado na Vercel e confirmado como **READY**, com alvo de produção.
- A branch `main` foi conferida antes da alteração e estava no commit `2f6ec131b3778e1439644b105e141057e8792b98`.

#### 2. Escopo executado

- Extraído o bloco identificado como `agenda-resumo-indicadores-solid`.
- Criado `styles/agenda-summary-indicators.css` com o conteúdo CSS interno original, sem reescrever seletores, propriedades, valores, comentários ou prioridades.
- No `index.html`, substituído somente o bloco `<style>` pela referência `<link rel="stylesheet" href="/styles/agenda-summary-indicators.css">`, na mesma posição.
- Preservadas a grade de quatro colunas no desktop, a grade de duas colunas em telas de até 640px, as dimensões, cores, tipografia e os filetes laterais dos quatro indicadores.

#### 3. Justificativa e dependências verificadas

- Todos os seletores estão ancorados em `#appShell #agendaResumoIndicadores`, limitando a regra ao contêiner específico dos indicadores da agenda.
- O identificador `agendaResumoIndicadores` aparece uma única vez na marcação HTML.
- Os seletores específicos do bloco não são repetidos em regras CSS anteriores ou posteriores; não foi identificado sobrescrita posterior para esses indicadores.
- A marcação e o conteúdo dos indicadores continuam sendo produzidos pelo código existente. Nenhum cálculo, dado, evento, rótulo ou regra de negócio foi alterado.
- O arquivo de destino não existia na branch antes da alteração.

#### 4. Arquivos alterados

- `index.html`: substituição do bloco inline pela referência externa na mesma posição.
- `styles/agenda-summary-indicators.css`: novo arquivo com o CSS original.
- `MAPEAMENTO.md`: registro da aprovação manual do recorte 8.22 e documentação deste recorte.

#### 5. Verificações estáticas realizadas

- Confirmado que o bloco de origem aparece exatamente uma vez e contém 2.079 caracteres.
- Confirmado que o conteúdo extraído corresponde integralmente ao CSS interno original.
- Confirmado que a referência externa substitui o bloco na mesma posição do documento.
- Confirmado que o identificador do contêiner aparece uma única vez na marcação e que os seletores específicos não se repetem em outros blocos CSS.
- Confirmado que o destino não existia antes da alteração.
- Nenhum arquivo JavaScript, estrutura HTML dos indicadores, consulta ou regra funcional foi alterado.
- Não foi executado build, teste automatizado, inspeção de rede, comparação visual ou teste no navegador pelo agente.

#### 6. Limites, riscos e reversão

- A análise estática não comprova a entrega HTTP da nova folha nem a equivalência visual em todos os navegadores.
- A validação manual deverá conferir os quatro indicadores da agenda eletiva em desktop e mobile, verificando a grade, os filetes coloridos, a legibilidade dos rótulos e dos números e a ausência de rolagem horizontal.
- Não foram alterados JavaScript, autenticação, navegação, permissões, dados, banco, migrations, RLS, Edge Functions ou integrações VITAI/SISREG.
- Reversão: restaurar o bloco `<style>` original no mesmo ponto do HTML e remover a referência e o arquivo CSS novo.

#### 7. Resultado e próxima validação

**Feito:** décimo sexto recorte de CSS extraído, limitado à apresentação dos indicadores resumidos da agenda eletiva.

**Validação manual aprovada:** em 26/12/2026, o responsável confirmou: “Tá perfeito Pode prosseguir”, aprovando o recorte 8.23 (indicadores resumidos da agenda eletiva) após validação manual. O deployment do commit `a39c6db0d318104703f7a624dc600ed4ac5dda52` foi confirmado como **READY**, com alias de produção.

**Próxima etapa sugerida:** prosseguir para o recorte 8.24, mantendo a revisão geral prevista após o recorte 8.25.


### 8.24. Etapa 8 — Décimo sétimo recorte de reorganização (cartões de seleção de dia da agenda)

**Data:** 26/12/2026  
**Objetivo:** retirar do HTML um bloco CSS pequeno e isolado que define dimensões, hover, seleção, foco e ajuste mobile dos cartões de seleção de dia da agenda cirúrgica, sem alterar a interação ou os dados.

#### 1. Validação do recorte anterior

- Em 26/12/2026, o responsável confirmou: “Tá perfeito Pode prosseguir”, aprovando manualmente o recorte 8.23 (indicadores resumidos da agenda eletiva).
- O deployment do commit `a39c6db0d318104703f7a624dc600ed4ac5dda52` foi consultado na Vercel e confirmado como **READY**, com alias de produção.
- A branch `main` foi conferida antes da alteração e estava no commit `a39c6db0d318104703f7a624dc600ed4ac5dda52`.

#### 2. Escopo executado

- Extraído o bloco identificado como `agenda-dia-cards-contrast`.
- Criado `styles/agenda-day-card-contrast.css` com o conteúdo CSS interno original, preservando comentários, seletores, propriedades, valores, prioridades e media query.
- No `index.html`, substituído somente o bloco `<style>` pela referência `<link rel="stylesheet" href="/styles/agenda-day-card-contrast.css">`, na mesma posição.
- Preservados o tamanho mínimo dos cartões, o arredondamento, os estados hover/selecionado/foco e os ajustes para telas de até 480px.

#### 3. Justificativa e dependências verificadas

- Todos os seletores são limitados a `#appShell .agenda-dia-card` e seus descendentes/estados.
- Os seletores extraídos não aparecem em regras CSS anteriores ou posteriores no HTML, portanto não foi identificada sobrescrita em outra posição da cascata.
- O CSS contém apenas apresentação; a classe de seleção e os eventos permanecem sob controle do código existente.
- O arquivo de destino não existia na branch antes da alteração.

#### 4. Arquivos alterados

- `index.html`: substituição do bloco inline pela referência externa na mesma posição.
- `styles/agenda-day-card-contrast.css`: novo arquivo com o CSS original.
- `MAPEAMENTO.md`: aprovação manual do recorte 8.23 e documentação deste recorte.

#### 5. Verificações estáticas realizadas

- Confirmado que o bloco de origem aparece exatamente uma vez e contém 885 caracteres.
- Confirmado que o conteúdo extraído corresponde integralmente ao CSS interno original.
- Confirmado que a referência externa substitui o bloco na mesma posição do documento.
- Confirmado que os seletores específicos não se repetem antes ou depois do bloco.
- Confirmado que o destino não existia na branch.
- Nenhum arquivo JavaScript, marcação funcional, evento, dado, cálculo, consulta ou regra de negócio foi alterado.
- Não foi executado build, teste automatizado, inspeção de rede, comparação visual ou teste no navegador pelo agente.

#### 6. Limites, riscos e reversão

- A análise estática não comprova a entrega HTTP da folha nem a equivalência visual em todos os navegadores.
- A validação manual deverá conferir a seleção de dias, hover, foco por teclado e dimensões dos cartões em desktop e celular (incluindo telas estreitas), sem modificar registros reais.
- Não foram alterados JavaScript, autenticação, navegação, permissões, dados, banco, migrations, RLS, Edge Functions ou integrações VITAI/SISREG.
- Reversão: restaurar o bloco `<style>` original no mesmo ponto do HTML e remover a referência e o arquivo CSS novo.

#### 7. Resultado e próxima validação

**Feito:** décimo sétimo recorte de CSS extraído, restrito aos cartões de seleção de dia da agenda.

**Pendente:** deployment automático deste commit e validação manual em desktop e mobile.

**Próxima etapa sugerida:** aguardar a confirmação manual deste recorte antes de selecionar outro trecho. A revisão geral prevista após o recorte 8.25 continua mantida.

**Validação manual aprovada:** em 26/12/2026, o responsável confirmou: “Tá perfeito pode prosseguir”, aprovando o recorte 8.24 após testar os cartões de seleção de dia na tela Regulação de Cirurgias, agenda eletiva. Foram conferidos aparência/dimensões, estado selecionado, hover no desktop, foco por teclado e comportamento mobile. O deployment `dpl_3aHNJF8K4Q1SPA8Udow1yykRTHVn`, do commit `7a294dbb4dc98dd0d61ee11b90ff25916574196b`, foi consultado na Vercel e confirmado como **READY** em produção.


### 8.25. Etapa 8 — Décimo oitavo recorte de reorganização (camadas e posicionamento da lista de procedimentos)

**Data:** 26/12/2026  
**Objetivo:** retirar do HTML o bloco CSS que controla a camada de exibição da lista suspensa de procedimentos na Regulação de Cirurgias, preservando o posicionamento sobre a agenda, a rolagem interna e os estados de ocultação.

#### 1. Validação do recorte anterior

- Em 26/12/2026, o responsável confirmou: “Tá perfeito pode prosseguir”, aprovando manualmente o recorte 8.24 (cartões de seleção de dia da agenda) após teste na tela Regulação de Cirurgias, agenda eletiva, em desktop e mobile.
- O deployment `dpl_3aHNJF8K4Q1SPA8Udow1yykRTHVn`, do commit `7a294dbb4dc98dd0d61ee11b90ff25916574196b`, foi consultado na Vercel e confirmado como **READY**, com alias de produção.
- A branch `main` foi conferida antes da alteração e estava no commit `7a294dbb4dc98dd0d61ee11b90ff25916574196b`.

#### 2. Escopo executado

- Extraído o bloco identificado como `cpam-regular-procedure-dropdown-layer-20261222`.
- Criado `styles/regular-procedure-dropdown-layer.css` com o conteúdo CSS interno original, sem reescrever comentários, seletores, propriedades, valores ou prioridades.
- No `index.html`, substituído somente o bloco `<style>` pela referência `<link rel="stylesheet" href="/styles/regular-procedure-dropdown-layer.css">`, na mesma posição.
- Preservados os níveis de empilhamento, o isolamento do contêiner, o posicionamento absoluto da lista, o limite e a rolagem interna, o fundo opaco, a sombra e os estados `hidden`/ `.hidden`.

#### 3. Justificativa e dependências verificadas

- Os seletores estão escopados a `#appShell #secRegularCirurgia` e aos elementos específicos da seção de solicitação de procedimentos.
- Os seletores específicos não aparecem em outros blocos CSS do HTML; suas ocorrências restantes correspondem à marcação da própria seção.
- A marcação contém uma única seção `.cpam-regular-procedure-section`, um campo `.cpam-regular-procedure-field` e o elemento `#regularResultadosProcedimento`.
- O JavaScript que popula, abre e fecha a lista não foi alterado; as classes e o atributo de ocultação continuam sob controle do código existente.
- O arquivo de destino não existia na branch antes da alteração.

#### 4. Arquivos alterados

- `index.html`: substituição do bloco inline pela referência externa na mesma posição.
- `styles/regular-procedure-dropdown-layer.css`: novo arquivo com o CSS original.
- `MAPEAMENTO.md`: registro da aprovação manual do recorte 8.24 e documentação deste recorte.

#### 5. Verificações estáticas realizadas

- Confirmado que o bloco de origem aparece exatamente uma vez e contém 1133 caracteres.
- Confirmado que o conteúdo extraído corresponde integralmente ao CSS interno original.
- Confirmado que a referência externa substitui o bloco na mesma posição do documento.
- Confirmado que os seletores específicos não se repetem em outros blocos CSS e que os elementos correspondentes permanecem na marcação.
- Confirmado que o arquivo de destino não existia antes da alteração.
- Nenhum arquivo JavaScript, evento, dado, cálculo, consulta, regra de negócio ou integração foi alterado.
- Não foi executado build, teste automatizado, inspeção de rede, comparação visual ou teste no navegador pelo agente.

#### 6. Limites, riscos e reversão

- A análise estática não comprova a entrega HTTP da nova folha nem a equivalência visual em todos os navegadores.
- A validação manual deverá conferir a abertura da lista de procedimentos na Regulação, se ela aparece acima da programação/agenda sem ser cortada, se a rolagem interna funciona quando há muitos resultados e se a lista fecha/oculta corretamente. Não é necessário salvar registros reais.
- Não foram alterados JavaScript, autenticação, navegação, permissões, dados, banco, migrations, RLS, Edge Functions ou integrações VITAI/SISREG.
- Reversão: restaurar o bloco `<style>` original no mesmo ponto do HTML e remover a referência e o arquivo CSS novo.

#### 7. Resultado e próxima validação

**Feito:** décimo oitavo recorte CSS documentado, restrito à camada visual da lista suspensa de procedimentos da Regulação.

**Pendente:** deployment automático deste commit e validação manual em desktop e mobile.

**Próxima etapa:** após a validação do recorte 8.25, realizar a revisão geral da Etapa 8 e decidir com o responsável se há necessidade de novos recortes ou se a etapa pode ser encerrada.

### 8.26. Revisão geral da Etapa 8 e correção do contraste dos itens de autocomplete

**Data:** 26/12/2026  
**Status da revisão:** meta inicial de recortes CSS concluída; recortes anteriores aprovados manualmente pelo responsável. O recorte 8.25 foi publicado em produção e aprovado pelo responsável.

#### 1. Resultado da revisão geral

- Os recortes desta etapa mantiveram a estratégia de extração gradual: conteúdo CSS original transferido para arquivo externo e referência inserida no ponto correspondente do HTML.
- A documentação registra os arquivos, o escopo, a preservação da ordem e os limites de validação de cada recorte.
- Não foram identificadas, nesta revisão documental, alterações intencionais de JavaScript funcional, regras clínicas, permissões, integrações ou estrutura do banco de dados nos recortes CSS.
- As validações manuais relatadas pelo responsável foram registradas; não se afirma execução de testes automatizados de navegador ou testes visuais pelo agente.
- A meta inicial de recortes foi concluída. A revisão também identificou um problema visual transversal já solicitado anteriormente: contraste insuficiente nos estados hover/foco/seleção de opções de autocomplete.

#### 2. Diagnóstico do problema de contraste

- A solicitação anterior abrangia as listas de autocomplete, incluindo Diagnóstico/CID-10, e pedia que código, descrição e identificadores de categoria/subcategoria permanecessem legíveis quando a opção estivesse ativa.
- A leitura do código atual mostrou que os itens ainda eram construídos com classes como `hover:bg-emerald-50`, enquanto seus descendentes mantinham cores explícitas como `text-slate-700`, `text-slate-500`, `text-slate-400` e `text-emerald-800`.
- No autocomplete CID-10, por exemplo, código, descrição e categoria/subcategoria recebem cores diferentes diretamente nos elementos internos. O estado hover do botão muda o fundo, mas não redefine de forma centralizada a cor dos descendentes.
- A correção anterior não estava efetivamente presente no código atual da branch `main`: os construtores continuavam contendo as classes de hover verde-claro e texto cinza. Portanto, não era apenas um problema de empilhamento de camadas (`z-index`); era uma combinação de classes de cor concorrentes e ausência de regra compartilhada com especificidade suficiente.

#### 3. Correção aplicada

- Criado `styles/autocomplete-option-contrast.css`.
- O novo arquivo centraliza os estados `:hover`, `:focus-visible`, `.active`, `[aria-selected="true"]`, `[data-highlighted="true"]` e `[data-state="active"]` nas opções de autocomplete identificadas.
- Nos estados ativos, o fundo passa a verde escuro institucional (`#14532d`) e o texto de todos os descendentes passa explicitamente a branco (`#ffffff`), incluindo código, descrição e rótulos de categoria/subcategoria. O foco por teclado recebe contorno verde-claro visível.
- A regra foi limitada aos contêineres de resultados/autocomplete identificados no HTML e no JavaScript; não altera botões comuns, linhas de tabelas, menus genéricos ou estados inativos.
- A folha foi adicionada depois das demais folhas de estilo do cabeçalho, para reduzir o risco de ser sobrescrita pela ordem da cascata. Os seletores incluem o escopo do aplicativo, identificadores dos contêineres e `!important` apenas nas propriedades de contraste dos estados ativos.
- Nenhum JavaScript foi modificado; a pesquisa, seleção, preenchimento dos campos e fechamento das listas permanecem com os mesmos handlers.

#### 4. Arquivos alterados

- `index.html`: inclusão da referência à nova folha de estilos no cabeçalho, após a folha da lista de procedimentos da Regulação.
- `styles/autocomplete-option-contrast.css`: novo arquivo de regras compartilhadas para contraste dos itens ativos.
- `MAPEAMENTO.md`: registro da revisão geral e do diagnóstico/correção.

#### 5. Verificações estáticas e limites

- Confirmado que as classes de origem do problema ainda estavam presentes nos construtores CID-10 e em outros resultados de pesquisa do bundle principal.
- Confirmado que a folha nova não existia na branch antes da alteração.
- Confirmado que os seletores cobrem os painéis de resultados CID-10, profissionais, procedimentos e listas de pacientes/UTI identificados no HTML e no JavaScript.
- Confirmado que a nova referência foi inserida uma única vez no cabeçalho, após as demais folhas externas existentes.
- Nenhum teste automatizado, build, teste real de interação ou medição de contraste por navegador foi executado pelo agente. A verificação final depende do teste visual do responsável após o deployment.

#### 6. Validação manual solicitada

Na tela de prontuário/cirurgia, testar o autocomplete **Diagnóstico/CID-10** e conferir o item sob o mouse: fundo verde escuro, código branco, descrição branca e rótulo Categoria/Subcategoria branco e legível. Repetir em um autocomplete de procedimento ou profissional e navegar por teclado para conferir o foco. As opções não selecionadas devem manter sua aparência normal.

**Não é necessário salvar ou alterar dados de pacientes para testar.**

#### 7. Próxima etapa

Aguardar o deployment automático e a validação manual da correção de contraste. Após a aprovação, a revisão geral da Etapa 8 estará concluída; novos recortes ou melhorias deverão ser planejados como uma etapa separada, com escopo e autorização próprios.


#### 8. Validação manual final e encerramento da Etapa 8

- **Data:** 26/12/2026 (data local informada na conversa).
- **Aprovação do responsável:** após testar a correção de contraste publicada, o responsável confirmou: “Tá perfeito agora”.
- **Resultado informado:** correção aprovada; não foram solicitados ajustes adicionais.
- **Deployment validado:** `dpl_Ah4CTsANzXNTR42L29HzuKDAx1ex`, commit `4aa922cb98780b4b4d6f817bbf0eea5e31aa377c`, branch `main`, produção, estado **READY**.
- **Encerramento:** revisão geral da Etapa 8 concluída, incluindo os recortes incrementais documentados e a correção transversal de contraste dos autocompletes. A validação visual final foi realizada pelo responsável no sistema publicado; não se atribui ao agente teste de navegador que não executou.
- **Próximo passo:** nenhuma nova alteração iniciada. Melhorias ou reorganizações futuras deverão ser tratadas como nova etapa, com escopo e autorização próprios.


## Etapa 9 — Aperfeiçoamento do módulo de Odontologia

### 9.1. Integração da tela ao conteúdo principal e revisão visual/impressão

**Data:** 26/12/2026  
**Escopo autorizado:** corrigir a posição do módulo Odontologia em relação ao menu, harmonizar cabeçalho e área do título com a identidade CPAM, revisar a apresentação da ficha e a impressão A4, e incorporar a marca Odontologia à folha impressa.

#### 1. Diagnóstico

- A função `montarPagina()` criava `#secOdontologia` como filho direto de `#appShell`.
- A estrutura do sistema coloca o menu lateral e a área principal dentro de um contêiner flexível. Ao anexar a seção fora desse contêiner, o módulo era renderizado depois da área que contém o menu, aparentando ficar abaixo do menu.
- A ficha incorporada ainda mantinha seu próprio CSS dentro de um bloco `<style>` no HTML, dificultando a manutenção isolada.
- O cabeçalho da impressão continha as marcas CPAM e SESPB, mas não incluía a logo específica de Odontologia.

#### 2. Alterações planejadas/executadas

- Reposicionar `#secOdontologia` dentro do elemento `main` do `#appShell`, ao lado do menu lateral, mantendo a rota própria existente.
- Manter a tela de impressão em uma camada de tela cheia anexada ao `document.body`, separada do fluxo normal do menu.
- Harmonizar o cabeçalho do módulo com o padrão de seções CPAM: identificação contextual, título, subtítulo, ações discretas e responsividade.
- Extrair o CSS original da ficha para `odontologia-form.css`, preservando as regras existentes e acrescentando ajustes localizados para o modo incorporado e para a impressão.
- Incluir `ODONTO.webp` junto ao título do documento impresso, preservando as marcas institucionais CPAM e SESPB.
- Aguardar o carregamento das imagens da folha antes de abrir a caixa de impressão.
- Atualizar os identificadores de cache dos arquivos do módulo para garantir que o navegador carregue as versões novas.

#### 3. Preservação funcional

- Não alterar os campos, opções, seções clínicas, escala de higiene oral, cálculos, resumo, histórico, tabela Supabase ou regras de salvamento.
- Preservar os contratos de comunicação entre a página principal e o iframe: `cpam-odontologia-context`, `cpam-odontologia-get-state`, `cpam-odontologia-state`, `cpam-odontologia-ready` e `cpam-odontologia-print-request`, incluindo a validação de origem e janela de origem.
- Manter as rotas `/pacientes/id/{ID}/odontologia` e `/pacientes/id/{ID}/odontologia/imprimir/{ID_DA_AVALIACAO}`.
- Nenhuma migration, tabela, política RLS, Edge Function, integração VITAI/SISREG ou dado de paciente foi alterado.

#### 4. Arquivos envolvidos

- `odontologia.js`: posicionamento do contêiner e cache da ficha incorporada/impressa.
- `odontologia.css`: refinamento visual localizado da tela hospedeira.
- `ficha-de-avaliacao-odontologica.html`: referência externa ao CSS, marca odontológica na impressão e sincronização do carregamento das imagens.
- `odontologia-form.css`: novo arquivo com o CSS que antes estava embutido na ficha, acrescido de ajustes específicos para incorporação e impressão.
- `assets/app-main.20261216.v6.js`: atualização dos identificadores de cache do módulo.
- `index.html`: atualização do identificador de cache do aplicativo principal.
- `MAPEAMENTO.md`: registro desta etapa.

#### 5. Verificações e validação

- Verificar estaticamente que o CSS original da ficha foi transferido integralmente para o arquivo externo antes dos ajustes adicionais.
- Conferir que os contratos `postMessage`, os nomes das rotas e as funções de salvar/carregar permanecem presentes.
- A compilação/publicação da Vercel será acompanhada separadamente; ela não substitui a validação manual.
- Após publicação, testar a posição do módulo ao lado do menu em desktop e celular, o cabeçalho e as ações, abrir uma avaliação existente sem salvar alterações, criar uma nova avaliação de teste sem dados reais, salvar somente se o responsável desejar, e conferir a impressão A4 com as três marcas e assinaturas.
- Não afirmar teste de navegador pelo agente se ele não tiver sido executado.

#### 6. Riscos e reversão

- A alteração do ponto de montagem é localizada, mas afeta a disposição da tela dentro do layout principal; validar desktop e mobile.
- A extração do CSS deve manter a ordem original das regras; a nova referência é inserida no mesmo ponto do documento.
- Reversão: restaurar os arquivos anteriores e a referência original do CSS inline, preservando a versão anterior do módulo e seus identificadores de cache.


#### 9.2. Ajuste de sintaxe no gerador da folha HTML independente

- Durante a checagem sintática posterior ao primeiro deployment, foi identificado que o trecho que monta o HTML baixável da impressão continha escape duplicado de aspas, causando erro de sintaxe no script inline da ficha.
- O trecho foi corrigido para usar strings JavaScript delimitadas por aspas simples, mantendo as aspas duplas dos atributos HTML sem escape.
- A checagem sintática do script inline será repetida antes de considerar esta correção pronta.
- O ajuste não altera os dados, os campos, o salvamento ou o protocolo de comunicação do módulo.


#### 9.3. Verificação final e publicação

- A checagem sintática foi repetida após o ajuste 9.2: `odontologia.js`, `assets/app-main.20261216.v6.js` e o script inline da ficha foram compilados para verificação sintática, todos sem erro.
- Os arquivos CSS do módulo e da ficha apresentaram contagem equilibrada de blocos; a referência externa do CSS da ficha, o ponto de montagem dentro do `main` e a presença da logo `ODONTO.webp` no documento impresso foram confirmados estaticamente.
- Os cinco tipos de mensagem `postMessage` e as rotas existentes foram conferidos e preservados.
- O primeiro deployment foi seguido por uma verificação sintática adicional que encontrou e corrigiu o escape duplicado no gerador de HTML independente. A correção foi publicada em novo commit antes da solicitação de teste manual.
- **Deployment final:** `dpl_C4JYQNV53ZinG5pvv6cpzJhxiUQr`, commit `56210349aa1229b70ffd44f36f0702e07f989335`, produção, estado **READY**, com alias `https://cirurgiascpam.vercel.app`.
- O build da Vercel concluiu a geração Tailwind e registrou `Build Completed in /vercel/output [4s]`.
- **Pendente:** validação manual do responsável em desktop e celular, especialmente posicionamento junto ao menu e impressão A4. Não foi executado teste de interação em navegador pelo agente.


#### 9.4. Reorganização do cabeçalho da impressão odontológica

- **Data:** 26/12/2026.
- **Solicitação:** ampliar a logo horizontal de Odontologia e posicioná-la à direita, deixando o título da ficha alinhado à esquerda.
- **Alteração:** ajuste localizado em `odontologia-form.css`. O título e os dados do paciente ficam no bloco flexível à esquerda; a imagem `ODONTO.webp` fica à direita, com largura proporcional ao cabeçalho, limite de tamanho e altura automática.
- **Proporção da marca:** removida a moldura quadrada e o tamanho fixo de 48/54 px que reduziam visualmente a logo. A imagem usa `object-fit: contain`, `height: auto` e limites de largura/altura, preservando sua proporção horizontal sem distorção ou corte.
- **Responsividade:** mantida a composição horizontal em telas estreitas, com redução proporcional da largura máxima da logo.
- **Preservação:** nenhuma alteração no HTML gerador da ficha, nos campos clínicos, dados do paciente, escala, cálculos, histórico, salvamento, contratos de comunicação, rotas ou cabeçalho institucional CPAM/SESPB.
- **Verificação prevista:** conferir a sintaxe/estrutura do CSS, confirmar que os seletores alterados estão limitados ao cabeçalho da ficha e acompanhar o deployment. A pré-visualização e a impressão física/PDF devem ser validadas manualmente pelo responsável em A4.
- **Risco e reversão:** baixo e restrito ao CSS do cabeçalho impresso; reverter o bloco desta subseção restaura a composição anterior sem afetar o funcionamento do módulo.


#### 9.5. Marca Odontologia no cabeçalho institucional da impressão

- **Data:** 26/12/2026.
- **Solicitação:** substituir a logo CPAM do cabeçalho institucional pela logo horizontal de Odontologia.
- **Alteração:** no cabeçalho superior da folha A4, a imagem `ODONTO.webp` passa a ocupar o espaço anteriormente usado por `logo-cpam.png`, à esquerda do nome institucional; a marca SESPB permanece à direita.
- **Composição:** removida a repetição da logo Odontologia que aparecia ao lado do título da ficha. O título e a identificação do paciente permanecem alinhados à esquerda logo abaixo do cabeçalho institucional.
- **Proporção:** ampliado discretamente o espaço da logo no cabeçalho para acomodar o formato horizontal, mantendo `object-fit: contain` e sem distorção.
- **Preservação:** nome do Complexo Pediátrico Arlinda Marques, identificação CPAM · Bloco Cirúrgico, marca SESPB, conteúdo clínico, dados, salvamento, histórico, rotas e comunicação do iframe permanecem inalterados.
- **Verificação:** alteração limitada ao HTML gerador da folha e aos estilos específicos de impressão; revisar estrutura do script e CSS e acompanhar o deployment. A pré-visualização final A4 deverá ser conferida manualmente.
- **Reversão:** restaurar a referência da imagem CPAM e a imagem junto ao título, além do bloco CSS anterior, sem impacto nos dados ou na lógica clínica.


#### 9.6. Proporção das marcas e aproximação da identificação institucional

- **Data:** 26/12/2026.
- **Solicitação:** aumentar visualmente as duas logos, aproximar o texto institucional da marca Odontologia e deslocar a identificação para a esquerda, sem aumentar a altura do cabeçalho.
- **Alteração:** ajuste restrito ao CSS de impressão. A logo Odontologia recebe ampliação proporcional de 1,28× e a marca SESPB de 1,18×, com origem de transformação voltada para as bordas externas para aproveitar o espaço livre sem deformar as imagens.
- **Alinhamento:** o intervalo entre os elementos é reduzido e a largura reservada à coluna esquerda é ajustada, aproximando a identificação institucional da logo Odontologia.
- **Altura:** mantida a altura fixa de 58px das áreas de logo e sem aumento do padding vertical do card; o cabeçalho não ganha altura.
- **Preservação:** mantidos o formato A4, o conteúdo da ficha, o título, os dados do paciente, as assinaturas, as imagens originais e suas proporções. Nenhum campo, regra clínica, salvamento, histórico, rota ou integração foi alterado.
- **Verificação:** conferir sintaxe e equilíbrio das regras CSS, confirmar que os seletores estão limitados à impressão e acompanhar o deployment. A conferência visual final da pré-visualização A4 permanece manual.
- **Reversão:** remover o bloco de ajuste 9.6 para restaurar as dimensões e o espaçamento anteriores.

#### 9.7. Deslocamento horizontal da logo Odontologia

- **Data:** 27/12/2026.
- **Solicitação:** deslocar discretamente a logo Odontologia mais para a esquerda no cabeçalho da impressão.
- **Alteração:** aplicado deslocamento horizontal de 8px para a esquerda somente na imagem da primeira coluna do cabeçalho, mantendo a ampliação proporcional já definida.
- **Preservação:** não altera a largura das colunas, a altura do cabeçalho, o texto institucional, a logo SESPB, o conteúdo A4 ou qualquer comportamento funcional.
- **Verificação:** alteração limitada ao seletor da logo Odontologia em `@media print`; conferência visual final permanece manual.
- **Reversão:** remover `translateX(-8px)` da transformação da primeira logo.


## 10. Organização estrutural dos estilos

### 10.1. Extração do ajuste mobile do cabeçalho de Pesquisa de Pacientes

- **Objetivo:** continuar a organização do CSS incorporado ao `index.html` somente quando o bloco tiver escopo claro e puder ser extraído sem alterar seu comportamento.
- **Diagnóstico:** identificado o bloco `style#cpam-mobile-pesquisa-fixes`, com 1.518 caracteres, aplicado exclusivamente dentro de `@media(max-width:640px)` e limitado aos elementos de `#secPacientes`.
- **Alteração:** conteúdo CSS transferido integralmente para `styles/pacientes-mobile-header.css`; o bloco inline foi substituído por uma referência externa no mesmo ponto do documento, preservando a ordem da cascata em relação às regras anteriores e posteriores.
- **Preservação:** seletores, declarações, valores, prioridades `!important`, breakpoint, estrutura HTML, IDs, scripts, eventos, filtros, pesquisa e comportamento desktop permanecem inalterados. Nenhuma regra de negócio, banco, autenticação, integração ou dado foi tocado.
- **Verificação estática:** conferir igualdade byte a byte entre o conteúdo CSS original e o novo arquivo, presença de uma única referência externa no ponto original, ausência de duplicação do ID antigo, equilíbrio de chaves e escopo exclusivo de `#secPacientes` em largura de até 640px.
- **Validação pendente:** após o deployment READY, testar Pesquisa de Pacientes em celular (cabeçalho, botões, campos e alinhamento) e em desktop (garantir que não houve mudança visual).
- **Risco e reversão:** baixo, limitado à transferência de um bloco de CSS. Para reverter, recolocar o conteúdo do arquivo no elemento `style#cpam-mobile-pesquisa-fixes` na posição original e remover a referência externa.


### 10.2. Extração dos estilos mobile da Gestão de Usuários

- **Diagnóstico:** identificado o bloco `style#cpam-user-management-mobile`, com regras específicas para a tabela de usuários em dispositivos móveis e ajustes de alinhamento da tabela em desktop.
- **Alteração:** transferido integralmente para `styles/user-management-mobile.css`; a referência externa ocupa exatamente a posição original do bloco inline.
- **Preservação:** seletores, declarações, valores, breakpoints de 767px e 768px, ordem, prioridades e estrutura da tabela permanecem idênticos. Nenhum fluxo de cadastro, aprovação, permissões, autenticação ou persistência foi alterado.
- **Verificação estática:** conteúdo CSS comparado integralmente, link único no ponto original, remoção do bloco inline, chaves balanceadas e escopo limitado a `#secAdmin`.
- **Validação manual:** após deployment READY, testar a Gestão de Usuários em celular (cards, campos, ações e rolagem) e desktop (tabela e alinhamento).
- **Risco e reversão:** baixo, restrito à movimentação do CSS. Para reverter, restaurar o conteúdo no `style#cpam-user-management-mobile` e retirar o link externo.



### 10.3. Extração dos estilos visuais e paginação do Controle de Biópsias

- **Diagnóstico:** identificado o bloco `style#cpam-biopsias-visual-pagination`, com regras exclusivas da seção `#secControleBiopsias`. O conjunto reúne a apresentação dos indicadores de situação, seus estados de seleção, rótulos, campo de busca, filtro e controles de paginação.
- **Alteração:** conteúdo CSS transferido integralmente para `styles/biopsias-visual-pagination.css`; a referência externa foi colocada exatamente na posição original do bloco inline.
- **Preservação:** seletores, declarações, valores, variáveis locais, cores, sombras, transições, breakpoints e ordem da cascata foram mantidos. Nenhum HTML, JavaScript, filtro, status de biópsia, navegação de páginas, dado clínico, tabela, permissão ou integração foi alterado.
- **Verificação estática:** comparar o conteúdo extraído byte a byte com o bloco original; confirmar remoção do ID inline, uma única referência ao novo arquivo no mesmo ponto, escopo limitado a `#secControleBiopsias` e chaves balanceadas.
- **Validação manual:** após o deployment READY, conferir Controle de Biópsias em desktop e celular: indicadores e seleção por status, busca, filtro, paginação e comportamento responsivo. Não é necessário modificar registros para testar.
- **Risco e reversão:** baixo, restrito à transferência de CSS. Para reverter, recolocar o conteúdo do arquivo em `style#cpam-biopsias-visual-pagination` na posição original e remover a referência externa.



### 10.4. Extração do cabeçalho de Detalhes da Cirurgia

- **Diagnóstico:** identificado o bloco `style#cpam-detalhes-header-fix`, com regras de apresentação do cabeçalho da tela de Detalhes da Cirurgia, todas limitadas a `#secDetalhesCirurgia`.
- **Alteração:** CSS transferido integralmente para `styles/detalhes-cirurgia-header.css`; link inserido no mesmo ponto do bloco original.
- **Preservação:** mantidos seletores, declarações, valores, breakpoints, prioridades e ordem. Nenhum componente, dado, navegação, regra cirúrgica ou comportamento foi alterado.
- **Verificação estática:** comparar CSS byte a byte, confirmar que todos os seletores permanecem dentro de `#secDetalhesCirurgia`, link único no local original, ausência do bloco inline e chaves balanceadas.
- **Validação manual:** após deployment READY, conferir a tela de Detalhes da Cirurgia em desktop e celular: título, subtítulo, alinhamento, espaçamento e adaptação da largura. Não é necessário editar ou salvar uma cirurgia.
- **Risco e reversão:** baixo, limitado à transferência do CSS. Para reverter, recolocar o conteúdo em `style#cpam-detalhes-header-fix` na posição original e remover o link externo.


### 10.5. Extração do layout responsivo do formulário de cirurgia

- **Diagnóstico:** identificado o bloco `style#cpam-cir-procedure-layout`, com 1.552 caracteres, dedicado à grade dos campos do formulário `#formModalCirurgia`. O CSS define a distribuição em 12 colunas no desktop, duas colunas em tablets e uma coluna em celulares, além de foco visível, rótulos e área de OPME.
- **Alteração:** conteúdo CSS transferido integralmente para `styles/cirurgia-procedure-form-layout.css`; a referência externa substitui o bloco inline exatamente na posição original.
- **Preservação:** seletores, declarações, valores, prioridades, breakpoints (701px, 700px e 1023px) e ordem da cascata mantidos byte a byte. Nenhum campo, validação, evento, regra cirúrgica, salvamento, modal, dado ou integração foi alterado.
- **Verificação estática:** comparar o arquivo extraído com o CSS original byte a byte; confirmar remoção do ID inline, link único no mesmo ponto, seletores limitados a `#formModalCirurgia` e chaves balanceadas.
- **Validação manual:** após deployment READY, conferir o formulário de cirurgia em desktop, tablet e celular, especialmente grade dos campos, área de OPME e foco por teclado. Não é necessário salvar alterações para testar o layout.
- **Risco e reversão:** baixo, restrito à transferência de CSS. Para reverter, recolocar o conteúdo em `style#cpam-cir-procedure-layout` na posição original e remover o link externo.


### 10.6. Acesso rápido adaptado a celulares em modo “site para computador”

- **Diagnóstico:** a captura enviada mostra o Android exibindo o sistema em modo desktop. Nesse modo, o navegador mantém um viewport de layout largo e as media queries convencionais por largura deixam de reconhecer o celular; por isso os cards continuam em duas colunas e com altura de desktop.
- **Alteração:** criado `styles/home-touch-layout.css`, carregado ao final do documento para prevalecer sobre os ajustes anteriores. A regra usa `(hover: none) and (pointer: coarse)`, característica de interação tátil, sem depender apenas da largura declarada pelo navegador.
- **Escopo:** somente a tela inicial `#secInicio` e seus cards. Em dispositivos táteis, os cards passam a uma coluna, com altura pelo conteúdo, espaçamento compacto e tipografia adequada. O ajuste de altura reduz um pouco o espaçamento superior em telas baixas.
- **Preservação:** não altera rotas, ações, permissões, conteúdo dos cards, lógica dos módulos ou telas internas. Em computadores com mouse/trackpad, a regra não se aplica e o grid desktop permanece como está.
- **Verificação estática:** link único ao final do HTML; seletores restritos à home; regras dentro de media queries de interação tátil; chaves balanceadas.
- **Validação manual:** após deployment READY, abrir a página inicial no Android com “Site para computador” ativado e conferir uma coluna, cards compactos e rolagem vertical; depois conferir no computador convencional que a grade desktop continua igual.
- **Risco e reversão:** baixo e restrito ao layout da home. Para reverter, remover o link e o arquivo `styles/home-touch-layout.css`.


### 10.7. Extração dos refinamentos finais da agenda de cirurgia

- **Diagnóstico:** identificado o bloco `style#cpam-regular-final-refinements`, com 1.670 caracteres. Reúne ajustes tipográficos e de contraste para a data semanal, disponibilidade e resumo/lista de pacientes da agenda de cirurgia.
- **Alteração:** CSS transferido integralmente para `styles/regular-surgery-final-refinements.css`; referência externa inserida exatamente no lugar do bloco inline.
- **Preservação:** seletores, declarações, valores, prioridades e breakpoint de 640px mantidos byte a byte e na mesma posição da cascata. O escopo permanece sob `#appShell` e classes/IDs da agenda. Nenhuma lógica, dado, agendamento ou regra operacional foi alterada.
- **Verificação estática:** conteúdo comparado byte a byte; ID inline removido; um único link no local original; chaves balanceadas; seletores limitados aos componentes da agenda.
- **Validação manual:** após deployment READY, conferir a agenda de cirurgia, principalmente rótulo da semana, disponibilidade, cabeçalho/contador de pacientes e tabela em desktop e celular.
- **Risco e reversão:** baixo, restrito à transferência de CSS. Para reverter, recolocar o conteúdo em `style#cpam-regular-final-refinements` na posição original e remover o link e o arquivo externo.


### 10.8. Extração do cabeçalho e resumo por profissional da agenda

- **Diagnóstico:** bloco `style#cpam-patients-heading-doctor-two-lines`, com 2.738 caracteres, dedicado ao cabeçalho da lista de pacientes e às linhas de resumo por profissional dentro de `#regularResumoAgendaConteudo`.
- **Alteração:** conteúdo transferido integralmente para `styles/regular-surgery-doctor-summary.css`; link inserido na posição exata do bloco original.
- **Preservação:** seletores, declarações, valores, prioridades e breakpoint de 640px preservados byte a byte e na mesma ordem da cascata. Nenhuma regra de agendamento, distribuição, dados, filtro ou interação foi alterada.
- **Verificação estática:** CSS idêntico ao original; ID inline removido; link único; seletores limitados ao resumo da agenda; chaves balanceadas.
- **Validação manual:** após deployment READY, conferir o cabeçalho/contador de pacientes, identificação dos profissionais e metadados do resumo, em desktop e celular.
- **Risco e reversão:** baixo, restrito à transferência do CSS. Para reverter, recolocar o conteúdo no bloco original e remover o link e arquivo externo.


### 10.9. Extração dos cartões de capacidade e avisos da agenda

- **Diagnóstico:** bloco `style#cpam-regular-warning-summary-cards`, com 3.935 caracteres. Reúne a apresentação do aviso de erro de médico e os cartões de capacidade/limites no resumo da agenda, além de regras visuais do cabeçalho do resumo.
- **Alteração:** conteúdo transferido integralmente para `styles/regular-surgery-capacity-summary.css`; link externo inserido na posição original.
- **Preservação:** seletores, declarações, valores, prioridades, gradientes, estados de limite excedido/lotado/desabilitado e breakpoints de 900px e 640px preservados byte a byte. Nenhuma lógica de capacidade, validação, agenda ou aviso foi alterada.
- **Verificação estática:** comparação byte a byte; ID inline removido; link único no mesmo ponto; seletores limitados ao resumo da agenda; chaves balanceadas.
- **Validação manual:** após deployment READY, conferir aviso de erro do médico, cartões de capacidade em situação normal/limite (sem alterar dados reais) e adaptação em desktop e celular.
- **Risco e reversão:** baixo, restrito à transferência do CSS. Para reverter, recolocar o conteúdo no bloco original e remover o link e arquivo externo.


### 10.6.1. Correção da publicação do layout tátil do Acesso Rápido

- **Diagnóstico:** a auditoria da árvore de arquivos da branch `main` identificou que `index.html` mantinha o link para `/styles/home-touch-layout.css`, mas o arquivo não existia na árvore publicada. Por isso o navegador ignorava o ajuste específico para celulares em modo “Site para computador” e aplicava as regras de grade de desktop.
- **Correção:** criado o arquivo ausente `styles/home-touch-layout.css`, mantendo o link existente no fim do documento. O CSS usa `(hover: none) and (pointer: coarse)` e limita seus efeitos à seção `#secInicio`.
- **Resultado esperado:** em dispositivos táteis, inclusive com viewport largo forçado pelo modo desktop, Acesso Rápido fica em uma coluna, com cards de altura natural, ícones compactos e descrições sem esticar os cards. Computadores com mouse/trackpad mantêm o grid desktop.
- **Preservação:** nenhuma regra, conteúdo, rota, ação, permissão ou lógica de módulo foi modificada. Não foram alterados os demais estilos da home nem qualquer tela interna.
- **Verificação estática:** arquivo presente na árvore Git; link existente aponta para o arquivo criado; seletores limitados a `#appShell #secInicio`; regras exclusivamente na media query de interação tátil; chaves balanceadas.
- **Validação manual:** após deployment READY, testar no Android com “Site para computador” ativado e também em computador convencional para confirmar uma coluna compacta no primeiro e a grade desktop no segundo.
- **Risco e reversão:** baixo, restrito ao CSS da home. Para reverter, remover o arquivo criado; o link pode ser removido junto caso o ajuste seja abandonado.


### 10.10. Extração do ajuste mobile do cabeçalho e acesso rápido

- **Diagnóstico:** bloco `style#cpam-mobile-quick-access-fix`, com 1.905 caracteres, responsável pelo alinhamento do cabeçalho principal em telas estreitas, botão de retorno ao Acesso Rápido e botão de perfil.
- **Alteração:** conteúdo transferido integralmente para `styles/mobile-header-quick-access.css`; link inserido exatamente na posição original.
- **Preservação:** media query de 767px, seletores, propriedades, valores, prioridades e ordem da cascata preservados byte a byte. Nenhum evento, navegação, perfil ou comportamento funcional foi alterado.
- **Verificação estática:** comparação byte a byte; ID inline removido; link único; seletores limitados ao cabeçalho principal; chaves balanceadas.
- **Validação manual:** após deployment READY, conferir cabeçalho no celular: marca, botão de acesso rápido e perfil; confirmar que desktop permanece inalterado.
- **Risco e reversão:** baixo, restrito à transferência de CSS. Para reverter, recolocar o bloco original no mesmo local e remover o link e arquivo externo.


### 10.11. Extração do layout de informações do Controle de Biópsias

- **Diagnóstico:** identificado o bloco `style#cpam-biopsias-grade-tres-colunas` (3287 caracteres), responsável pelo campo de busca, rótulo do filtro, grade de informações e faixa de ações da seção `#secControleBiopsias`.
- **Alteração:** conteúdo transferido integralmente para `styles/biopsias-info-layout.css`; o link externo substitui o bloco inline na posição original.
- **Preservação:** CSS mantido byte a byte, incluindo seletores, declarações, prioridades, dimensões e breakpoints de 760px e 480px. Nenhuma lógica de busca, filtro, status, paginação, ação, registro ou dado foi alterada.
- **Verificação estática:** escopo restrito a `#secControleBiopsias`; chaves balanceadas; arquivo de layout tátil do Acesso Rápido confirmado presente e inalterado.
- **Validação manual após publicação:** conferir em desktop e celular a busca, filtro, distribuição das informações, faixa de ações e rolagem horizontal quando necessária. Não é necessário editar nem salvar registros.
- **Risco e reversão:** baixo, restrito à transferência do CSS. Reversão: recolocar o conteúdo no bloco inline original e remover o link e o arquivo externo.



### 10.12. Extração do padrão visual do campo de busca do Controle de Biópsias

- **Diagnóstico:** identificado o bloco `style#cpam-biopsias-busca-padrao-pesquisa` (2004 caracteres), responsável por alinhar o campo de busca ao padrão já aprovado em Pesquisa de Pacientes, com wrapper sem borda e o próprio input como caixa visual.
- **Alteração:** CSS transferido integralmente para `styles/biopsias-search-input-pattern.css`; a referência externa substitui o bloco inline exatamente na posição original.
- **Preservação:** seletores, declarações, valores, dimensões, ícone, espaçamentos, estados e prioridades mantidos byte a byte. Todos os seletores continuam contendo o escopo `#secControleBiopsias`. Nenhuma lógica de busca, filtro, status, paginação, ação, registro ou dado foi alterada.
- **Verificação estática:** comparação do conteúdo extraído, remoção do ID inline, link único no ponto original, escopo da seção, chaves balanceadas e presença do arquivo `styles/home-touch-layout.css` do Acesso Rápido.
- **Validação manual após publicação:** conferir o campo de busca em desktop e celular, incluindo ícone, alinhamento, altura, foco e digitação; confirmar que as demais áreas da seção e o Acesso Rápido permanecem inalterados.
- **Risco e reversão:** baixo, restrito à transferência do CSS. Reversão: recolocar o conteúdo no bloco inline original e remover o link e o arquivo externo.


### 10.13. Extração do padrão visual da busca do Histórico de Cirurgias

- **Diagnóstico:** identificado o bloco `style#cpam-historico-busca-padrao-pesquisa` (1551 caracteres), responsável pela caixa de pesquisa, ícone, espaçamento do texto, placeholder e estado de foco no Histórico de Cirurgias.
- **Alteração:** CSS transferido integralmente para `styles/historico-search-input-pattern.css`; o link externo substitui o bloco inline exatamente na posição original, preservando a ordem da cascata.
- **Preservação:** regras, seletores, declarações, valores, prioridades e dimensões mantidos byte a byte. O seletor `#txtBusca` foi mantido sem alteração, pois o HTML contém uma única ocorrência desse ID. Nenhuma lógica de pesquisa, filtro, navegação, histórico ou dado foi alterada.
- **Verificação estática:** tamanho e conteúdo do bloco conferidos; ID único; chaves balanceadas; link único no ponto original; arquivo `styles/home-touch-layout.css` do Acesso Rápido presente e inalterado. `AGENTS.md` consultado.
- **Validação manual após publicação:** conferir a busca do Histórico de Cirurgias em desktop e celular: posição do ícone, recuo do texto, altura, placeholder, foco e digitação. Confirmar que a busca do Controle de Biópsias e o Acesso Rápido continuam normais.
- **Risco e reversão:** baixo, restrito à transferência de CSS. Reversão: recolocar o bloco original no mesmo ponto e remover o link e o arquivo externo.


### 10.14. Extração dos ajustes de rolagem compacta da autenticação

- **Diagnóstico:** identificado o bloco `style#cpam-auth-compact-scroll-fix` (4.977 caracteres), dedicado aos ajustes de dimensões, posicionamento e rolagem da tela de autenticação.
- **Alteração:** CSS transferido integralmente para `styles/auth-compact-scroll-fix.css`; o link externo substitui o bloco inline exatamente na posição original, preservando a ordem da cascata.
- **Preservação:** seletores, declarações, valores, prioridades, breakpoints e regras de rolagem foram mantidos byte a byte. Os seletores permanecem limitados à autenticação (`#authScreen` e condições de presença da própria tela). Nenhum formulário, rota, campo, validação, evento, autenticação ou fluxo de cadastro foi alterado.
- **Verificação estática:** CSS extraído sem alterações; chaves balanceadas; seletores conferidos; ID inline removido; link único na posição original; arquivo `styles/home-touch-layout.css` e sua referência confirmados presentes.
- **Validação manual após publicação:** conferir login e solicitação de acesso em desktop e celular, especialmente rolagem até todos os campos e botões, proporção do painel, ausência de cortes e manutenção do layout já aprovado.
- **Risco e reversão:** baixo, restrito à transferência de CSS. Para reverter, recolocar o conteúdo em `style#cpam-auth-compact-scroll-fix` no mesmo ponto e remover o link e o arquivo externo.


### 10.15. Extração da base visual da agenda da Regulação

- **Diagnóstico:** identificado o bloco de CSS mobile-first da agenda da Regulação (6.648 caracteres), com regras de grade semanal, navegação de datas, atalhos e resumo dos profissionais.
- **Alteração:** conteúdo transferido integralmente para `styles/regulation-agenda-base.css`; o link externo substitui o bloco inline exatamente na posição original, preservando a ordem da cascata.
- **Preservação:** todas as regras, seletores, declarações, valores, prioridades e breakpoints foram mantidos byte a byte. Os 49 seletores de regras permanecem limitados ao contêiner `#appShell`. Os refinamentos posteriores do seletor de data permanecem nos seus locais originais e não foram combinados nem reordenados.
- **Escopo funcional:** nenhuma regra de negócio, navegação, cálculo de agenda, seleção de datas, capacidade, profissional, paciente, evento ou dado foi alterada.
- **Verificação estática:** CSS com 6.648 caracteres; 49 seletores conferidos; nenhum seletor fora de `#appShell`; chaves balanceadas; bloco inline substituído por um único link no mesmo ponto; presença do CSS tátil do Acesso Rápido confirmada.
- **Validação manual após publicação:** conferir a agenda da Regulação em desktop e celular: semana, data selecionada, botões anterior/próximo, atalhos de data, resumo dos profissionais e adaptação em telas estreitas. Confirmar que a agenda continua navegável e que o Acesso Rápido mantém o layout aprovado.
- **Risco e reversão:** baixo, restrito à transferência do CSS. Reversão: recolocar o bloco original no mesmo ponto e remover o link e o arquivo externo.


### 10.16. Extração do resumo visual da agenda de cirurgia

- **Status funcional:** área legada descontinuada pelo responsável pelo projeto; não está mais em uso. Não deve receber novas melhorias nem ser considerada tela ativa para validação.
- **Diagnóstico:** identificado o bloco `style#cpam-medical-agenda-summary-modern`, com 9.158 caracteres, responsável pela apresentação do resumo da agenda: identificação do procedimento, estado de carregamento, profissionais, limites/capacidade, avisos, estatísticas e tabela de pacientes.
- **Alteração:** CSS transferido integralmente para `styles/regular-surgery-summary-modern.css`; a referência externa substitui o bloco inline exatamente na posição original.
- **Preservação:** regras, seletores, declarações, valores, prioridades, estados visuais e breakpoint de 640px mantidos byte a byte. Os seletores permanecem limitados aos componentes do resumo da agenda dentro de `#appShell`; refinamentos posteriores em blocos separados permanecem em seus locais e ordem originais.
- **Escopo funcional:** nenhuma lógica de agenda, capacidade, seleção de procedimento, profissional, paciente, status, evento, navegação ou dado foi alterada.
- **Verificação estática:** CSS copiado sem alterações; escopo conferido; chaves balanceadas; bloco inline substituído por um único link na posição original. O arquivo `styles/home-touch-layout.css` e sua referência foram preservados.
- **Validação manual:** não realizar validação funcional dessa visualização descontinuada. A extração CSS é apenas uma reorganização técnica de código legado; não representa reativação nem confirmação de uso.
- **Risco e reversão:** baixo, restrito à transferência do CSS. Para reverter, recolocar o conteúdo no bloco `style#cpam-medical-agenda-summary-modern` na posição original e remover o link e o arquivo externo.

### 10.17. Extração dos ajustes de encaixe do login mobile

- **Diagnóstico:** identificado o bloco `style#cpam-login-mobile-fit`, com 4.822 caracteres, dedicado ao encaixe responsivo da autenticação em telas de até 850 px.
- **Alteração:** regras transferidas integralmente para `styles/login-mobile-fit.css`; o bloco inline foi substituído por um link externo exatamente na posição original.
- **Preservação:** seletores, declarações, valores, prioridades, media queries, estados e ordem da cascata mantidos byte a byte. Todos os seletores permanecem restritos a `#authScreen`.
- **Escopo funcional:** nenhuma lógica de login, cadastro, autenticação, permissões, sessão, eventos, navegação ou integração foi alterada. Os refinamentos de autenticação que aparecem em outros blocos continuam separados e na ordem original.
- **Verificação estática:** conteúdo CSS comparado byte a byte com o bloco original; chaves balanceadas; escopo conferido; link inserido no mesmo ponto. O arquivo e a referência `styles/home-touch-layout.css` foram preservados.
- **Validação manual após publicação:** conferir login em celular (título, logomarca, campos, botão entrar, opções, recuperação e cadastro) e confirmar que a versão desktop e o fluxo de cadastro permanecem como antes.
- **Risco e reversão:** baixo, limitado à transferência de CSS. Para reverter, recolocar o conteúdo no bloco `style#cpam-login-mobile-fit` na posição original e remover o link e o arquivo externo.

### 10.18. Extração do modal de confirmação de cadastro recebido

- **Diagnóstico:** identificado um bloco inline independente, com 1.063 caracteres, responsável exclusivamente pela apresentação do modal `#cpamCadastroConcluido`: camada de fundo, estado aberto, caixa de diálogo, área de dados, ação principal e adaptação para telas de até 480px.
- **Alteração:** CSS transferido integralmente para `styles/cadastro-success-modal.css`; o bloco inline foi substituído por um único link externo exatamente na posição original.
- **Preservação:** seletores, declarações, valores, prioridades, dimensões, efeitos, breakpoint e ordem da cascata mantidos byte a byte. Todos os seletores permanecem limitados a `#cpamCadastroConcluido`.
- **Escopo funcional:** nenhuma etapa de cadastro, envio de solicitação, aprovação administrativa, autenticação, evento, navegação, dado ou integração foi alterada. O modal continua sendo apenas a apresentação do estado de sucesso já controlado pela lógica existente.
- **Verificação estática:** CSS copiado com 1.063 caracteres; grupos de seletores conferidos e restritos ao modal; chaves balanceadas; bloco inline substituído por um link único no mesmo ponto; arquivo externo inexistente antes da extração.
- **Validação manual após publicação:** conferir a mensagem de sucesso, a caixa de informações e o botão de retorno em desktop e celular. Se for necessário acionar o fluxo, usar somente uma solicitação de teste em condições seguras, sem aprovar nem criar usuário real para validar o CSS.
- **Risco e reversão:** baixo, restrito à transferência de CSS. Para reverter, recolocar o conteúdo no bloco inline original e remover o link e o arquivo externo.

### 10.19. Extração dos atalhos de navegação por data da agenda

- **Diagnóstico:** identificado o bloco `style#cpam-date-row2-final`, com 1.367 caracteres, responsável pelo alinhamento da linha de atalhos de data, pelas dimensões e cores dos botões de voltar/avançar e pelo ajuste responsivo em telas de até 640px.
- **Alteração:** regras transferidas integralmente para `styles/agenda-date-shortcuts.css`; o bloco inline foi substituído por um link externo exatamente na posição original.
- **Preservação:** seletores, declarações, valores, prioridades, dimensões, cores, sombras, breakpoint e ordem da cascata mantidos byte a byte. Todos os seletores permanecem limitados a `#appShell .cpam-date-*`.
- **Escopo funcional:** nenhuma função JavaScript, evento de clique, navegação, data selecionada, regra de programação, integração ou dado foi alterado. A extração não reativa nem modifica a antiga tela de resumo visual da agenda, que permanece descontinuada.
- **Verificação estática:** CSS copiado com 1.367 caracteres; seis grupos de seletores conferidos e limitados aos atalhos de data; chaves balanceadas; link único inserido na posição original; arquivo externo inexistente antes da alteração. A referência e o arquivo `styles/home-touch-layout.css` foram preservados.
- **Validação manual após publicação:** conferir os atalhos de voltar/avançar data, dimensões, alinhamento, cores e estado visual em desktop e celular; confirmar que a seleção de datas e os demais controles da agenda continuam funcionando.
- **Risco e reversão:** baixo, restrito à transferência de CSS. Para reverter, recolocar o conteúdo no bloco `style#cpam-date-row2-final` na posição original e remover o link e o arquivo externo.


### 10.20. Extração do ajuste de rolagem da tela de criação de usuário

- **Diagnóstico:** identificado o bloco `style#cpam-new-user-page-scroll`, dedicado exclusivamente a liberar a rolagem vertical da tela `#secAdminCriarUsuario` quando ela está visível.
- **Alteração:** regras transferidas integralmente para `styles/new-user-page-scroll.css`; o bloco inline foi substituído por um link externo exatamente na posição original.
- **Preservação:** seletores, declarações, valores, prioridades e ordem mantidos sem alteração. O escopo permanece condicionado à presença de `#secAdminCriarUsuario:not(.hidden)`; não foram ampliadas as regras para outras telas.
- **Escopo funcional:** nenhuma lógica de criação de usuário, formulário, validação, permissão, autenticação, evento, navegação ou dado foi alterada.
- **Verificação estática:** conteúdo extraído comparado exatamente ao bloco original; seletores conferidos; bloco inline removido; link único inserido no mesmo ponto; presença de `styles/home-touch-layout.css` preservada.
- **Validação manual após publicação:** abrir a tela de criação de usuário e conferir rolagem vertical até o fim do formulário em desktop e celular; confirmar que a Gestão de Usuários e as demais telas continuam com a rolagem normal.
- **Risco e reversão:** baixo, restrito à transferência do CSS. Para reverter, recolocar o conteúdo no bloco `style#cpam-new-user-page-scroll` na posição original e remover o link e o arquivo externo.


### 10.21. Extração do agrupamento de rótulos e campos do cadastro

- **Diagnóstico:** identificado o bloco `style#cpam-cadastro-label-input-gap-exato-20261222`, dedicado ao espaçamento entre rótulos, controles e textos auxiliares do formulário de solicitação de acesso.
- **Alteração:** CSS transferido integralmente para `styles/cadastro-label-input-spacing.css`; o bloco inline foi substituído por um link externo exatamente na posição original.
- **Preservação:** seletores, declarações, valores, prioridades, dimensões, alturas de 44px, espaçamentos de 4px/16px, cores, tipografia, breakpoint de 760px e ordem da cascata mantidos byte a byte. Todos os seletores permanecem limitados a `#authScreen.is-cadastro-rota`.
- **Escopo funcional:** nenhuma lógica de cadastro, validação, envio de solicitação, aprovação, autenticação, evento, navegação, permissão ou dado foi alterada.
- **Verificação estática:** CSS extraído sem reformatar; seletores e escopo conferidos; bloco inline removido; link único inserido no ponto original; arquivo `styles/home-touch-layout.css` e sua referência preservados.
- **Validação manual após publicação:** conferir em desktop e celular o alinhamento entre rótulos, campos e ajudas; altura dos controles; campo de outra função; indicador de senha; rolagem e acesso aos botões. Confirmar que o login normal permanece inalterado.
- **Risco e reversão:** baixo, restrito à transferência do CSS. Para reverter, recolocar o conteúdo no bloco `style#cpam-cadastro-label-input-gap-exato-20261222` na posição original e remover o link e o arquivo externo.

### 10.22. Contraste da logo do WhatsApp no painel de avisos da Regulação

- **Diagnóstico:** no modal “Avisos no WhatsApp”, o botão verde “Contatar pelo WhatsApp” utilizava a classe `text-[#128C4A]` no ícone Font Awesome, deixando a logo verde sobre o fundo verde do próprio botão.
- **Alteração:** somente a cor do ícone dentro do botão identificado por `data-painel-whatsapp` foi alterada para `text-white`.
- **Preservação:** fundo verde, texto, dimensões, bordas, estados, ícone, rótulos, botões “Registrar envio” e “Fechar”, além de todos os eventos e fluxos de contato, permanecem inalterados. O botão “Avisos no WhatsApp” do cabeçalho e outros ícones do sistema não foram modificados.
- **Verificação estática:** alteração localizada no ícone do botão correto; nenhuma ocorrência de JavaScript, integração, registro de envio, navegação ou regra clínica foi alterada.
- **Validação manual após publicação:** abrir Regulação → Pacientes Regulados → Avisos no WhatsApp e conferir a logo branca sobre o botão verde, tanto no estado “Contatar pelo WhatsApp” quanto no estado de reenvio.
- **Risco e reversão:** mínimo, restrito à cor do ícone. Para reverter, restaurar `text-[#128C4A]` somente nesse ícone.

## 11. Plano contínuo de organização e evolução da arquitetura (2026-12-27)

Esta seção transforma o mapeamento anterior em uma fila permanente de melhorias. Ela deve ser consultada sempre que Artur solicitar continuidade da reorganização. A fila é um plano de trabalho, não autorização automática para alterar código.

### 11.1. Retrato técnico confirmado na `main`

- **Referência:** branch `main`, HEAD `feb56b57d8bf1be86aa5729a8d8f67063ccded71` (2026-12-27).
- `index.html`: aproximadamente 951 mil caracteres e 12.141 linhas na leitura realizada.
- CSS incorporado ao HTML: 54 blocos `<style>`, total aproximado de 550,9 mil caracteres; 44 blocos possuem `id` e 10 não possuem identificador.
- JavaScript incorporado ao HTML: 7 blocos inline, total aproximado de 228,1 mil caracteres. Dois blocos concentram aproximadamente 122,3 mil e 91,4 mil caracteres. Os blocos maiores estão relacionados à agenda/programação e aos pacientes regulados; a separação exige rastrear funções globais e consumidores.
- Folhas de estilo: 40 arquivos na pasta `styles/` e 43 referências CSS no HTML, incluindo duas referências à mesma folha externa do Font Awesome. A duplicidade deve ser investigada antes de qualquer remoção, pois uma das referências usa carregamento diferido para mídia de impressão.
- JavaScript principal: `assets/app-main.20261216.v6.js`, aproximadamente 796 KB, é a versão referenciada pelo HTML. Existem seis arquivos `app-main` versionados no repositório; as versões não referenciadas diretamente não devem ser consideradas descartáveis sem rastrear cache, deploys e referências indiretas.
- Já existem módulos JavaScript e CSS independentes para áreas clínicas, além do mecanismo `cpamCarregarModulosClinicos()` para carregamento sob demanda. Esse padrão deve ser aproveitado, sem presumir que todos os módulos tenham o mesmo ciclo de vida.
- O `package.json` define o build do Tailwind, mas não contém scripts próprios de teste, lint ou verificação estática.
- A árvore contém 53 migrations SQL e cinco diretórios de Edge Functions. Esses recursos são contratos importantes do sistema; a reorganização de frontend não deve modificá-los.

**Limite da leitura:** os números são contagens estáticas do conteúdo e da árvore Git. Não comprovam, por si só, defeitos de execução, lentidão percebida, conflitos visuais ou arquivos sem uso.

### 11.2. Oportunidades identificadas e fila priorizada

| Prioridade | Frente de melhoria | Evidência/justificativa | Caminho seguro | Risco inicial |
|---|---|---|---|---|
| 1 | Inventário dos estilos ainda incorporados ao `index.html` | 54 blocos de estilo; 10 sem `id`; há blocos extensos e regras de diferentes telas no mesmo arquivo. | Mapear bloco → tela/componente → seletores → dependências → ordem da cascata; depois extrair somente blocos pequenos, isolados e aprovados, um por vez. | Baixo por recorte; médio se houver sobreposição. |
| 2 | Separação dos grandes blocos inline de JavaScript | Dois blocos concentram cerca de 213,7 mil caracteres e contêm responsabilidades de áreas importantes. | Primeiro inventariar funções, variáveis, eventos, chamadas e consumidores; depois separar responsabilidades preservando nomes globais e ordem de execução. | Alto. |
| 3 | Contratos de estado e funções globais | Módulos dependem de sessão, perfil, permissões, contexto do paciente, navegação e notificações. | Criar matriz fornecedor/consumidor e documentar interfaces; reduzir dependências somente quando houver testes e compatibilidade demonstrada. | Alto. |
| 4 | Rotas, navegação e permissões | A navegação coordena URL, visibilidade, inicialização de dados e validações de acesso. | Consolidar a matriz rota → seção → permissão → inicialização → retorno do navegador; não alterar o roteador antes de cobrir os cenários críticos. | Alto/crítico. |
| 5 | Carregamento sob demanda dos módulos | Já existe carregador clínico com CSS, scripts e Promise compartilhada; novas telas podem aumentar o carregamento inicial. | Mapear quais telas precisam de cada módulo e quando; preservar falhas, concorrência e contratos do carregador. | Médio/alto. |
| 6 | Componentes e padrões compartilhados | Há padrões recorrentes de cabeçalhos, identificação de paciente, modais, campos, estados e listagens, mas nem todos têm contratos equivalentes. | Criar catálogo de padrões e variantes; abstrair somente componentes comprovadamente equivalentes, sem unificar regras clínicas ou handlers locais. | Médio/alto. |
| 7 | Dependências e referências duplicadas | Font Awesome aparece duas vezes no HTML; há vários bundles históricos e recursos gráficos com nomes semelhantes. | Rastrear referências HTML/JS/CSS, cache e uso indireto. Só propor consolidação após comprovação; nenhuma exclusão automática. | Médio. |
| 8 | Verificações automatizadas e linha de base | O build Tailwind existe, mas `package.json` não define comandos próprios de teste/lint. | Avaliar verificações de sintaxe, referências de arquivos, duplicidade de IDs, imports e build; introduzir automação somente sem alterar o deploy atual e após aprovação. | Médio. |
| 9 | Organização da documentação técnica | `AGENTS.md` e `MAPEAMENTO.md` são extensos e acumulam regras, contexto histórico e registros. | Manter `AGENTS.md` como regras duradouras e acionáveis; manter `MAPEAMENTO.md` como inventário, decisões, histórico e fila. Avaliar divisão de documentos somente se a navegação continuar clara e sem perder regras. | Baixo para análise; médio para mover conteúdo. |
| 10 | Inventário dos contratos de backend | Há 53 migrations e cinco Edge Functions, além de integrações e RPCs que sustentam fluxos críticos. | Manter um mapa de responsabilidade, consumidores e dependências apenas para consulta; qualquer mudança em SQL, RLS, RPC ou Edge Function exige tarefa e autorização próprias. | Crítico para implementação. |

### 11.3. Sequência sugerida de trabalho

**Fase A — Organização visual de baixo risco**
1. Continuar o inventário dos blocos CSS restantes, identificando os proprietários e a ordem de cascata.
2. Escolher recortes isolados e de baixo risco, extraindo um por vez para `styles/` e registrando cada um.
3. Revisar os estilos compartilhados de APAC/Internação, login, prontuário e telas responsivas sem consolidar regras por semelhança superficial.

**Fase B — Organização do JavaScript**
4. Mapear detalhadamente os dois maiores blocos inline e classificar suas funções por responsabilidade.
5. Registrar contratos globais e dependências antes de qualquer extração.
6. Separar uma responsabilidade por vez em arquivos próprios, mantendo a API global necessária e a ordem de carregamento.

**Fase C — Navegação e componentes**
7. Atualizar a matriz de rotas, permissões, inicialização e carregamento sob demanda.
8. Catalogar componentes compartilhados e suas variantes; só então propor abstrações pequenas.

**Fase D — Qualidade e manutenção**
9. Auditar referências duplicadas, bundles históricos, imagens e folhas de estilo; apresentar propostas sem excluir arquivos automaticamente.
10. Avaliar verificações automatizadas e organizar a documentação de referência.
11. Manter inventário de migrations, RPCs e Edge Functions como contratos protegidos, sem incluí-los em refatorações de frontend.

### 11.4. Regras de execução desta fila

- Executar somente a próxima etapa solicitada expressamente por Artur.
- Em cada etapa, explicar o que será feito, por que foi escolhido, quais arquivos podem ser afetados e como será validado.
- Revalidar `AGENTS.md`, `MAPEAMENTO.md`, `main`, HEAD e referências atuais antes de qualquer edição.
- Fazer uma alteração por vez, com diff pequeno, reversível e sem combinar organização com redesign ou mudança funcional.
- Não remover versões históricas, recursos duplicados ou código legado apenas por parecerem antigos; mapear dependências e solicitar autorização.
- Preservar o arquivo `styles/home-touch-layout.css` e sua referência no HTML, pois ele corrige o Acesso Rápido no navegador Android em modo “site para computador”.
- Preservar a descontinuação da antiga tela de resumo visual da agenda (`cpam-medical-agenda-summary-modern` e identificadores associados); não reativar nem remover seu código sem autorização.
- Não tocar em banco, migrations, RLS, RPCs, Edge Functions, VITAI/SISREG ou dados durante recortes de CSS/JavaScript de frontend, salvo pedido específico.
- Após cada publicação, aguardar a validação manual do responsável antes de avançar.

### 11.5. Próximo passo recomendado

**Próxima atividade: Etapa 11.1 — inventário dos blocos CSS ainda incorporados ao `index.html`, sem alterar código.** O objetivo será montar uma tabela com identificador, tamanho, tela proprietária, seletores, breakpoints, dependências e posição na cascata, para escolher o próximo recorte seguro.

Antes de retomar extrações CSS, respeitar também a validação manual pendente das alterações recentes já publicadas. A atividade 11.1 é somente de análise e documentação; não autoriza movimentar estilos nem iniciar uma nova extração.

## 12. Gestão de UTI — calendário mensal em tela integral (2026-12-27)

### Objetivo
Permitir que a visão mensal da Gestão de UTI apresente o mês inteiro dentro da área útil da tela no desktop, sem exigir rolagem vertical da página para enxergar as semanas.

### Diagnóstico confirmado
- A seção ativa é `#secUTI`, no `index.html`.
- A visão mensal já é a visão inicial definida em `assets/app-main.20261216.v6.js` (`utiVisao='mensal'`); não foi necessário alterar essa regra.
- O calendário possuía altura mínima fixa de 132 px por dia, além de um painel sem distribuição flexível de altura. Em meses com seis semanas, a grade ultrapassava a área visível.
- Os estilos da UTI estavam divididos entre o primeiro bloco `<style>` do `index.html` e um bloco de regras adicionais no final do arquivo.

### Alterações realizadas
- Extraídos os estilos específicos da Gestão de UTI para `styles/gestao-uti-calendar.css`, incluindo estilos de calendário, indicadores, drawer, responsividade, impressão, animação e ajustes complementares.
- Adicionada a referência da nova folha de estilo no `index.html`, após o CSS compilado do Tailwind.
- Aplicada a classe estrutural `uti-calendar-panel` somente ao painel que contém o calendário.
- No desktop (a partir de 1024 px), a área principal passa a usar a altura disponível abaixo da topbar; a seção UTI é organizada em coluna e o painel do calendário recebe o espaço restante.
- As linhas da grade mensal distribuem a altura disponível; na visão semanal, a única linha ocupa o painel inteiro.
- As listas de pacientes podem rolar dentro do próprio dia quando houver muitos registros, preservando a visualização geral do mês.
- Em telas menores, foram preservadas as regras responsivas existentes; não foi aplicada a composição de tela integral do desktop.
- Não houve alteração no JavaScript, nas consultas, permissões, RPCs, banco de dados ou regras de agendamento.

### Arquivos envolvidos
- `styles/gestao-uti-calendar.css` — novo arquivo com os estilos específicos da UTI.
- `index.html` — referência do CSS, classe estrutural do painel e remoção dos blocos de CSS da UTI que foram extraídos.
- `AGENTS.md` — nova regra permanente para organização de telas e funcionalidades futuras.

### Validação necessária
- Abrir Gestão de UTI em computador e conferir um mês com cinco semanas e outro com seis.
- Confirmar que cabeçalho, indicadores, dias da semana e todas as semanas aparecem simultaneamente, sem rolagem vertical da página.
- Conferir nomes, contadores, clique no paciente, abertura do dia, inclusão de avulso e rolagem interna quando houver muitos pacientes em um dia.
- Alternar para a visão semanal e voltar à mensal.
- Conferir a adaptação mobile e a impressão.
- Aguardar validação manual antes de iniciar qualquer outra etapa.


### 13. Gestão de UTI — compactação dos indicadores e alinhamento do resumo (2026-12-27)

- Reduzido o espaçamento entre os cards de indicadores e a altura interna de cada card, mantendo a proporção horizontal já definida.
- Diminuídos os números e textos do painel de indicadores; o nome do próximo paciente passa a ocupar menos espaço, com truncamento preservado.
- Centralizado o resumo de cirurgias e pacientes avulsos diretamente abaixo do título do mês.
- Centralizado o conjunto do seletor de mês e resumo dentro da coluna esquerda do cabeçalho do calendário.
- Alteração restrita ao CSS específico da Gestão de UTI. Sem mudança em HTML, JavaScript, dados, consultas, permissões ou regras de agendamento.
- Validar em desktop e mobile: leitura dos quatro indicadores, nome do próximo paciente, centralização do resumo mensal, alternância semanal/mensal e aproveitamento vertical do calendário.


## 14. Pacientes Regulados — hierarquia visual das ações (2026-12-27)

### Objetivo
Reduzir a quantidade de botões simultaneamente destacados nos cards, principalmente no celular, sem remover ações nem alterar as regras operacionais da Regulação.

### Diagnóstico e decisão confirmada
- A tela é #secPacientesRegulados, no index.html; a renderização dos cards ocorre em reguladosRenderizar().
- Os botões eram montados como uma sequência de ações visíveis no rodapé do card. O aviso de WhatsApp também repetia ações já existentes no rodapé.
- A condição escolhida pelo responsável para definir a ação principal é exatamente reguladosContatoPendente(r): data entre hoje e cinco dias, procedimento não cancelado nem realizado e ausência de contato confirmado em window.reguladosContatosWhatsApp.
- Após o contato ser confirmado, a ação principal volta a ser **Acompanhar**; **Reenviar WhatsApp** permanece no menu quando o aviso de 0 a 5 dias continua aplicável.
- O contador do cabeçalho e a definição de pendência continuam utilizando reguladosContatoPendente(r).

### Alterações realizadas
- Cabeçalho: **Regular novo procedimento** passou a ser a ação primária institucional; **Avisos no WhatsApp** ficou secundária e mantém o contador de pendências; **Atualizar** passou a ser um controle compacto com title e aria-label.
- Cards: passaram a exibir somente uma ação principal e o controle **Mais ações**. A ação principal é **Contatar pelo WhatsApp** quando reguladosContatoPendente(r) é verdadeiro; nos demais casos é **Acompanhar**. Quando o WhatsApp ocupa a posição principal, **Acompanhar** continua disponível no menu.
- O menu preserva as ações existentes e seus atributos data-regulados-*: Resumo completo, WhatsApp/Reenviar WhatsApp, Registrar contato realizado, Aviso do Procedimento, Imprimir agendamento, Orientações da Ortopedia, Orientações para o Procedimento e Reagendar procedimento.
- As condições de Gastro, Ortopedia, impressão e reagendamento continuam as mesmas. A elegibilidade de reagendamento permanece determinada por reguladosPodeEditar(r); nenhum handler foi substituído.
- O bloco de aviso do card permanece informativo, mas seus botões foram transferidos para a ação principal ou para **Mais ações**, evitando duplicidade.
- O menu usa o elemento nativo details/summary; Escape fecha o menu e devolve o foco ao controle **Mais ações**. Os itens têm área de toque mínima de 44 px e foco visível.
- Indicadores e aviso de WhatsApp ficaram visualmente mais compactos, sem retirar números, textos ou filtros.
- Os estilos foram isolados em styles/pacientes-regulados-actions.css, carregados pelo index.html e limitados a #secPacientesRegulados.

### Arquivos envolvidos
- index.html — hierarquia do cabeçalho, composição dos cards e menu acessível; preservados os handlers e parâmetros existentes.
- styles/pacientes-regulados-actions.css — novo arquivo de estilos locais para cabeçalho, indicadores, aviso, ações e responsividade.
- MAPEAMENTO.md — este registro.

### Integridade funcional
- Não foram alterados consultas, RPCs, banco de dados, migrations, permissões, regras de status, validação de telefone, registro de contato, abertura do WhatsApp ou fluxo de reagendamento.
- Os botões movidos mantêm os atributos de ação que já eram consumidos por reguladosRenderizar(); a alteração reorganiza sua apresentação e não substitui os handlers.
- A tela e os botões continuam submetidos às permissões existentes do módulo Regulação.

### Validação
- Análise estática dos blocos de renderização, condições de exibição e listeners existentes após a edição.
- package.json oferece somente o script npm run build (Tailwind); não há scripts próprios de lint ou testes automatizados.
- **Validação visual pendente:** conferir larguras de 360 px e 390 px e desktop, abrir/fechar o menu com toque e teclado, testar Escape e retorno do foco, e percorrer ações de WhatsApp, confirmação, impressão e reagendamento com dados fictícios.
- Não considerar a validação visual concluída até a conferência manual da tela no navegador.


### Ajuste visual posterior — identidade SISREG dos botões do cabeçalho
- O botão **Regular novo procedimento** recuperou a aparência de botão SISREG: verde escuro, contorno verde escuro, faixa/sombra inferior amarela e sombra de profundidade.
- Ao pressionar, o botão desloca-se para baixo e reduz a sombra, simulando a sensação física de pressionar um botão. A regra respeita preferência por movimento reduzido.
- **Avisos no WhatsApp** recuperou o tratamento secundário anterior: fundo branco, contorno discreto, ícone verde e contador neutro.
- Alteração somente em CSS local; estrutura, handlers, contagem e ações permaneceram intactos.


### Refinamento visual — botão Avisos no WhatsApp
- Corrigido o tratamento do botão **Avisos no WhatsApp** no cabeçalho de Pacientes Regulados: fundo branco, contorno escuro e sombra inferior preta, recuperando o aspecto visual solicitado.
- Acrescentada a mesma resposta tátil do botão SISREG: ao pressionar, o controle desloca-se levemente para baixo e a sombra diminui, simulando o acionamento físico.
- Hover discreto; a animação respeita `prefers-reduced-motion`.
- Alteração restrita a `styles/pacientes-regulados-actions.css`. Nenhuma estrutura, contador, condição, handler ou fluxo de WhatsApp foi alterado.
- Validação estática: regras limitadas a `#secPacientesRegulados .regulados-header-whatsapp`; validação visual em desktop e celular permanece manual após o deploy.


### Ajuste fino — sombras dos botões do cabeçalho (2026-12-27)
- **Regular novo procedimento:** mantém fundo verde SISREG e contorno verde; a sombra inferior foi reduzida para uma linha amarela fina de 2 px. Ao pressionar, o botão desce 2 px e a sombra desaparece, mantendo o efeito tátil sem volume exagerado.
- **Avisos no WhatsApp:** permanece com fundo branco e recebe sombra inferior preta fina de 2 px, com o mesmo comportamento de pressionar.
- O botão de WhatsApp permanece branco também no hover; ícone verde e contador neutro são preservados.
- Alteração somente nas regras CSS locais dos dois controles. Sem alterações em estrutura, contagem, handlers, permissões ou fluxos.
- Respeitada a preferência por movimento reduzido. Validação visual manual permanece pendente após o deploy.


### Correção de carregamento — invalidação do cache dos botões do cabeçalho (2026-12-27)
- A inspeção confirmou que o HTML dos botões possui as classes esperadas e que as regras CSS locais estavam presentes na versão publicada.
- O endereço do stylesheet, porém, mantinha o mesmo parâmetro de versão usado antes dos últimos ajustes. Para evitar que navegador/CDN reutilize uma cópia antiga, o parâmetro foi atualizado para `v=20261227-actions-shadow-fix-2` no `index.html`.
- Nenhum estilo, estrutura, handler ou regra funcional foi alterado nesta correção; ela força o carregamento do arquivo CSS já atualizado.
- A versão anterior do deploy estava READY, mas isso não garantia que clientes estivessem baixando o CSS novo por causa do cache. A validação visual final ainda depende de conferir a tela após este novo deploy.


### Padronização compartilhada — botões do cabeçalho de Pacientes Regulados (2026-12-27)
- Os controles **Regular novo procedimento** e **Avisos no WhatsApp** agora compartilham a classe-base local `.regulados-header-button`, com variantes apenas de cor/sombra.
- Geometria comum: altura mínima de 44 px, padding horizontal de 16 px, fonte 12 px/750, ícone com 14 px e intervalo de 8 px, borda de 1 px, raio de 10 px e sombra inferior de 3 px.
- Variantes: primário verde com texto/ícone branco, borda verde-escura e sombra amarela; WhatsApp branco com texto/ícone verde, borda e sombra verdes. O contador usa fundo `#EAF2E3` e texto `#176B43`.
- Hover, active (deslocamento de 2 px e sombra `0 1px 0`), foco visível, disabled e movimento reduzido usam regras compartilhadas.
- O grupo de ações pode quebrar linha em telas estreitas; os dois botões mantêm suas dimensões e não comprimem o texto. O botão Atualizar mantém seu comportamento próprio.
- Escopo restrito ao HTML do cabeçalho da tela e a `styles/pacientes-regulados-actions.css`; handlers, textos, ícones, contador, permissões e regras de negócio não foram alterados. O parâmetro de versão do CSS foi atualizado para evitar cache antigo.
- Verificação estática de breakpoints: a 360 px e 390 px o contêiner usa flex-wrap e os botões mantêm largura intrínseca, podendo ocupar linhas separadas; a partir de 640 px o grupo alinha à direita em desktop. A conferência visual real em navegador nesses três tamanhos ainda depende de execução manual.


### Ajuste fino — dimensões iguais dos botões do cabeçalho (2026-12-27)
- Os botões **Regular novo procedimento** e **Avisos no WhatsApp** passam a dividir igualmente a largura disponível em telas acima de 420 px, usando crescimento flexível com base zero; o tamanho deixa de depender do comprimento dos textos ou do contador.
- Em telas de até 420 px, o grupo passa a empilhar os dois botões, ambos com largura total e altura mínima de 44 px. Assim, os layouts de 360 px e 390 px não comprimem os textos.
- Os dois controles compartilham padding de 10 px vertical e 12 px horizontal, fonte 12 px/750, raio de 10 px e borda preta de 1 px com `box-sizing:border-box`.
- O contador mantém caixa fixa de 20 × 20 px e fica centralizado com ícone e texto; não participa do cálculo de largura ou altura do botão.
- Cores e sombras inferiores foram preservadas: primário verde com sombra amarela; WhatsApp branco com sombra verde. O estado pressionado continua usando a mesma geometria compartilhada.
- Alteração limitada a `styles/pacientes-regulados-actions.css` e ao parâmetro de cache da referência no `index.html`. Não foram alterados textos, ícones, handlers, contador funcional, permissões ou regras da tela.
- Validação estática dos breakpoints: em 360 px e 390 px a regra empilha os botões e fixa ambos em 100% da largura do grupo; acima de 420 px ambos recebem `flex:1 1 0` e ocupam colunas de mesma largura. A validação visual real em navegador nesses tamanhos continua dependendo de conferência manual.


### Correção — altura igual, largura natural e contorno preto na sombra (2026-12-27)
- Correção da interpretação anterior: os botões **Regular novo procedimento** e **Avisos no WhatsApp** compartilham a mesma altura exata de 44 px, mas **não** recebem largura igual nem largura fixa. Cada um volta a ocupar somente a largura necessária ao seu conteúdo, preservando o comportamento visual anterior.
- Mantidos o padding horizontal comum de 16 px, padding vertical de 10 px, fonte 12 px/750, raio de 10 px e alinhamento central dos elementos.
- Aplicado contorno preto de 1 px na borda de cada botão e também no perímetro da sombra inferior. A sombra interna mantém a cor de cada variante: amarela `#F2C94C` no botão verde e verde `#176B43` no botão branco.
- Ícone, texto e contador ficam centralizados no botão; o contador permanece no fluxo natural do conteúdo, sem alterar a altura comum de 44 px.
- Removida a regra anterior que forçava larguras iguais, colunas flexíveis e empilhamento com largura total. O grupo volta a permitir quebra natural de linha, sem largura fixa dos botões.
- Alterações somente em `styles/pacientes-regulados-actions.css`, na versão de cache do CSS em `index.html` e neste registro. Nenhum texto, handler, contador funcional, permissão ou regra operacional foi alterado.
- Validação estática: ambos os botões têm `height:44px`, `min-height:44px`, `flex:0 0 auto` e `width:auto`; a largura é intrínseca e o contorno preto aparece também como camada externa da sombra. A conferência visual em navegador permanece necessária.


### 8.10. Adaptação mobile da Gestão de UTI — calendário mensal (2026-12-27)

- **Etapa:** ajuste responsivo pontual, autorizado por Artur; sem refatoração ampla.
- **Escopo analisado:** cabeçalho, indicadores, controles do calendário, renderização das células, estilos mobile e modo semanal/desktop.
- **Arquivos e referências consultados:** `AGENTS.md`; `index.html` (seção `#secUTI`); `styles/gestao-uti-calendar.css`; `assets/app-main.20261216.v6.js`; `package.json`.
- **Descobertas confirmadas:**
  - Os indicadores existentes são: total de registros UTI carregados (cirurgias + avulsos), total no mês selecionado, total de avulsos e próximo registro futuro.
  - A leitura atual da agenda regulada mantém o limite existente de 2.000 registros; a adaptação não altera consulta, filtros, RPCs, permissões ou regras de situação.
  - O calendário gera quatro, cinco ou seis semanas conforme o mês; o dimensionamento mobile usa a quantidade já calculada pelo renderizador.
  - Os nomes são botões individuais que abrem o paciente/cirurgia; o botão de dia abre a programação do dia. O controle de inclusão permanece com o handler original.
- **Decisões de layout previstas/implementadas:**
  - Cabeçalho compacto, descrição escondida apenas no mobile e resumo que espelha os valores já exibidos nos indicadores existentes.
  - Cards KPI ocultos somente no mobile, sem apagar seus elementos nem seus dados.
  - Controles em linha compacta; Atualizar e Imprimir permanecem com seus handlers, apresentando somente ícones no mobile e rótulos acessíveis.
  - Calendário usa altura flexível com `dvh` e distribui igualmente as semanas.
  - No mobile, exibe até dois nomes por dia, abrevia o sobrenome para inicial e oferece `+N` para abrir a programação completa daquele dia. Desktop conserva a quantidade e os nomes anteriores.
  - Mantidos contador, destaque de hoje, dias externos, fins de semana, cores de carga e distinção dos pacientes avulsos.
- **Riscos identificados:** a altura efetivamente disponível varia com a barra do navegador e a topbar; a validação visual em aparelhos reais é necessária para confirmar a legibilidade em seis semanas.
- **Ajuste de preservação desktop:** o agrupador das ações do cabeçalho usa `display:contents` fora do breakpoint mobile, mantendo os botões como itens diretos do cabeçalho no desktop; a regra desnecessária que ocultava outras seções foi removida.
- **O que não foi feito:** nenhuma alteração em API, banco, RPC, Edge Function, permissão, handler de negócio, navegação, regra clínica ou impressão; nenhuma alteração deliberada no layout desktop.
- **Testes/verificações:** análise estática dos trechos e dos contratos existentes. O projeto declara somente o script `npm run build` (Tailwind); não há scripts de lint/teste. A execução do build e a validação visual em 360×740, 390×844, 412×915, modo semanal e desktop ainda precisam ser confirmadas no ambiente de execução.
- **Pendências:** validar visualmente os três tamanhos mobile, modo semanal, desktop, interação `+N`, inclusão diária, Atualizar e Imprimir; executar `npm run build` no ambiente do projeto.
- **Próximo passo:** revisar a prévia/deploy e registrar os resultados reais antes de marcar como validado.


### 8.11. Correção de bugs visuais mobile — Gestão de UTI (2026-12-27)

- **Escopo:** correção incremental dos problemas relatados após a adaptação mobile; sem redesenho da tela.
- **Arquivo visual:** `styles/gestao-uti-calendar.css` recebe overrides exclusivamente dentro de `#appShell #secUTI` e do breakpoint mobile.
- **Cabeçalho:** ações agora ficam lado a lado, com o botão Atualizar alinhado à ação principal; resumo do próximo paciente pode quebrar linha e não recebe reticências forçadas.
- **Toolbar:** período/Hoje/Imprimir formam a primeira linha; alternância Semanal/Mensal e resumo mensal formam a segunda. Os itens flexíveis recebem `min-width:0`; mês e ano não são truncados intencionalmente.
- **Células:** semanas continuam divididas igualmente; células e linhas internas usam `min-height:0`, `box-sizing:border-box` e alturas de conteúdo explícitas. Chips passam a ter altura suficiente e alinhamento vertical central.
- **Lista de pacientes:** até dois botões de paciente são exibidos e o botão `+N` permanece visível quando necessário; o seletor anterior que ocultava o terceiro filho também ocultava o `+N`, por isso a regra foi limitada aos botões de paciente.
- **Inclusão diária:** botão `+` fica ancorado visualmente no canto inferior direito, com espaço reservado após a lista, sem sobrepor os nomes.
- **Rodapé:** margem e padding inferior foram ampliados de forma compacta, respeitando `safe-area-inset-bottom`.
- **Cache:** parâmetro do CSS atualizado em `index.html`.
- **Preservação:** nenhuma mudança em dados, consultas, APIs, banco, regras, handlers, permissões, botões funcionais ou estrutura desktop. Não houve alteração de JavaScript.
- **Validação pendente:** sem browser visual disponível nesta execução; conferir 360×740, 390×844, 412×915, modos mensal/semanal, desktop e interações com dados fictícios. O único script declarado no projeto é `npm run build`; não há scripts de lint ou testes automatizados.


### 8.12. Alinhamento do resumo mensal sob o título — Gestão de UTI (2026-12-27)

- O texto de contagem mensal (cirurgias e avulsos) foi movido para dentro do mesmo contêiner do título do mês, ficando imediatamente abaixo dele e centralizado no mesmo eixo.
- O ajuste vale para desktop e mobile; no mobile, o resumo deixa de ocupar a coluna ao lado dos botões Semanal/Mensal e passa a acompanhar diretamente o nome do mês.
- O seletor de mês, as setas, o botão Hoje, os modos Semanal/Mensal e Imprimir mantêm seus elementos e handlers. Nenhuma lógica de contagem, consulta, dado, permissão ou regra de agendamento foi alterada.
- Arquivos: `index.html` (posicionamento do elemento existente e atualização do cache CSS), `styles/gestao-uti-calendar.css` (alinhamento local) e `MAPEAMENTO.md` (registro).
- Validação visual em navegador e nos tamanhos mobile permanece pendente; não foi possível executar inspeção visual nesta alteração.


### 8.13. Reorganização hierárquica do cabeçalho mobile — Gestão de UTI (2026-12-27)

- O cabeçalho mobile passa a ter quatro níveis visuais: (1) ícone + identificação institucional à esquerda e ações Adicionar paciente/Atualizar à direita; (2) título Gestão de UTI em linha própria; (3) indicadores resumidos Programados, Neste mês e Avulsos; (4) Próximo paciente com data e nome em linha separada.
- O ícone CPAM permanece visível também em telas estreitas; tamanhos e espaçamentos são reduzidos progressivamente até 380px para acomodar as ações sem empilhar os botões.
- A reorganização usa CSS restrito ao cabeçalho da Gestão de UTI em breakpoints mobile. O HTML semântico, IDs, controles, handlers, dados, contagens, permissões e regras de agendamento permanecem os mesmos. Nenhuma alteração em JavaScript, banco, RPC ou integração.
- Desktop permanece fora do novo bloco de estilos.
- Cache CSS atualizado em index.html; alteração registrada neste mapeamento.
- Validação visual real em 360px, 390px e 412px ainda precisa ser feita no navegador; não há inspeção visual automatizada disponível nesta execução.


### 8.14. Correção da posição do título e alinhamento dos controles mobile — Gestão de UTI (2026-12-27)

- Correção da interpretação anterior: **Gestão de UTI** permanece na coluna de identificação, imediatamente abaixo de “CPAM · BLOCO CIRÚRGICO”; não ocupa uma linha de largura total nem é empurrado para baixo.
- O ícone CPAM permanece à esquerda, alinhado verticalmente ao conjunto da identificação. Os botões **Adicionar paciente** e **Atualizar** ficam na primeira linha, à direita.
- As duas linhas de resumo (programados/neste mês/avulsos e próximo paciente) ficam alinhadas à esquerda, abaixo do título e dentro da coluna de identificação.
- Os controles **Semanal** e **Mensal** ficam alinhados à extrema direita da barra do calendário. O resumo “cirurgia(s) · avulso(s)” permanece dentro do card/seletor do mês, centralizado imediatamente abaixo do nome do mês.
- Alteração limitada a CSS mobile em `styles/gestao-uti-calendar.css`; HTML estrutural, JavaScript, handlers, contagens, dados, permissões, consultas e regras de agendamento permanecem inalterados. Desktop não recebe o novo override.
- Cache CSS atualizado em `index.html` para evitar reaproveitamento da versão anterior.
- Validação estática do posicionamento e dos seletores; conferência visual real em aparelho/navegador ainda necessária nos tamanhos 360px, 390px e 412px, nos modos semanal/mensal.


### 8.15. Reestruturação precisa do layout mobile — Gestão de UTI (2026-12-28)

- Cabeçalho: margem superior da tela reduzida para compensar o padding global do conteúdo e aproximar o card da topbar; padding superior interno reduzido. Ícone, identificação contextual e título ficam à esquerda; Adicionar paciente e Atualizar ficam à direita, alinhados ao topo. O título não é centralizado verticalmente em relação à altura total do card.
- Informativos: bloco de indicadores movido para um elemento irmão das ações dentro do cabeçalho. Em mobile ocupa toda a largura interna, alinhado à esquerda; o próximo paciente começa em linha separada e pode quebrar o nome sem reticências.
- Calendário: no mobile, utiMesResumo é posicionado visualmente fora do card do mês, imediatamente abaixo e alinhado à esquerda; o card mostra somente setas e mês/ano. Hoje, Semanal, Mensal e Imprimir (ícone) ficam na mesma faixa do seletor. No desktop, o resumo permanece no interior do seletor como antes, preservando a composição anterior. O calendário começa logo depois do resumo no mobile.
- Escopo: index.html (reposicionamento de elementos existentes e versão de cache) e styles/gestao-uti-calendar.css (overrides exclusivos #appShell #secUTI em breakpoints mobile). Nenhum ID foi duplicado ou removido; não houve alteração de JavaScript, handlers, permissões, dados, consultas ou regras.
- Preservação do calendário: foram mantidas/restauradas as regras mobile anteriores das células, chips de pacientes, botão +, contagem de excedentes e área de rolagem; a alteração nova de toolbar não substitui esses estilos. Nenhum listener ou ação foi alterado. Tamanhos dos textos dos controles revistos para melhorar a leitura em 360px. Cache da folha de estilos atualizado para a versão v5 no index.html.
- Validação executada em Chromium com fixture isolada e dados inteiramente fictícios: viewports de 360px, 390px e 412px; modos Semanal e Mensal; conferência visual/geométrica do cabeçalho, textos informativos, mês/ano, Hoje, alternância, Imprimir e resumo mensal. O card do cabeçalho ficou a 8px da topbar; o mês não sofreu corte; o resumo mensal ficou visualmente abaixo do seletor; os controles permaneceram na mesma faixa; o calendário iniciou 4px após o resumo. document.documentElement.scrollWidth permaneceu igual à largura da viewport nos três tamanhos (sem rolagem horizontal). Nome fictício longo foi exibido sem reticências e quebrou em duas linhas quando necessário. Também foi conferido o posicionamento desktop do resumo dentro do seletor, preservando a estrutura anterior. A fixture incluiu a grade de dias com paciente fictício e botão + para verificar que as células e ações continuam dimensionadas dentro da largura disponível. A fixture não executa a lógica real de agendamento nem substitui teste funcional da aplicação autenticada. A fixture incluiu também os estilos inline de maior prioridade presentes no index.html para validar a cascata real; os overrides mobile prevaleceram sem cortes. Build npm run build executado com sucesso após os últimos ajustes de CSS e HTML. package.json declara apenas build; não há scripts de lint ou testes automatizados.


### 8.16. Ajuste fino mobile — título e controles do calendário da Gestão de UTI (2026-12-28)

- Aproximada a identificação “CPAM · BLOCO CIRÚRGICO” do título “Gestão de UTI”, removendo margem vertical desnecessária e ajustando somente line-height para 1.05. Tamanho da fonte e posição dos botões de ação permanecem inalterados.
- Padronizada a faixa de controles do calendário em mobile com a variável `--altura-controle-calendario: 44px`. Card do mês, Hoje, seletor Semanal/Mensal e Imprimir usam `box-sizing: border-box`, altura/min-height/max-height de 44px e alinhamento por `align-items: stretch`.
- O seletor mensal usa grade interna de três colunas (36px / flexível / 36px); setas ficam nas laterais e mês/ano é centralizado horizontal e verticalmente. O resumo mensal continua abaixo do card, alinhado à esquerda.
- Sem alteração de HTML estrutural, JavaScript, handlers, consultas, dados, permissões, regras de negócio ou outros módulos. CSS restrito a `#appShell #secUTI` em breakpoints mobile.
- Atualizada a versão de cache da folha de estilos para `v6`.
- Validação prevista: Chromium com fixture de dados fictícios nos viewports 360px, 390px e 412px; medir alturas computadas e coordenadas verticais dos cinco alvos (card do mês, Hoje, Semanal, Mensal e Imprimir), conferir ausência de overflow horizontal e proximidade dos textos do cabeçalho. Build `npm run build` após os ajustes.


- Validação concluída em Chromium com fixture de conteúdo fictício nos três tamanhos solicitados. As alturas computadas do card do mês, Hoje, Semanal, Mensal e Imprimir foram exatamente 44px em todos os viewports; os cinco controles compartilharam o mesmo `getBoundingClientRect().top`. A largura total do documento permaneceu igual à viewport (360, 390 e 412px), sem overflow horizontal.
- Distância geométrica entre o fim de “CPAM · BLOCO CIRÚRGICO” e o início de “Gestão de UTI”: aproximadamente 1,7px em 360px e 1,6px em 390px/412px, mantendo fonte e posição dos botões de ação.
- `npm run build` concluído com sucesso; permanece apenas o aviso não bloqueante de base Browserslist desatualizada. A fixture verifica layout/CSS e não substitui teste funcional da aplicação autenticada.


### 8.17. Ajuste de agrupamento e espaçamento do formulário de registro de cirurgia (2026-12-28)

- **Escopo:** somente o formulário `#formModalCirurgia`, na tela `#secCadastroCirurgia`.
- **Estrutura visual:** o formulário permanece em um único card com as três seções existentes. As seções 2 e 3 passam a iniciar com divisória superior e respiro de 30px antes do título; a primeira seção permanece sem separador adicional.
- **Título e campos:** intervalo após a divisória/título até o primeiro grupo de campos fica na faixa de 14–16px.
- **Campos:** labels recebem 6px até o próprio controle; grids do formulário mantêm 16px entre linhas/campos. Textos auxiliares permanecem próximos do campo correspondente.
- **Arquivos:** novo `styles/cirurgia-form-spacing.css`, carregado por `index.html`; atualização deste registro.
- **Preservação:** nenhum campo, texto, ordem, validação, handler, regra de negócio ou funcionalidade foi alterado. CSS limitado ao formulário de registro de cirurgia.
- **Validação pendente nesta alteração:** inspeção visual desktop/mobile das transições entre as três seções com dados fictícios e build disponível.


- **Validação concluída:** fixture baseada no HTML real do formulário, com identificação e valores inteiramente fictícios, executada em Chromium em desktop (1440px) e mobile (390px).
- Nas duas larguras, as transições das seções 1→2 e 2→3 mediram 30px; o intervalo título→primeiro grupo de campos mediu 16px; os pares label→campo medidos mediram 6px.
- `npm run build` concluído com sucesso. Aviso Browserslist sobre `caniuse-lite` desatualizado não bloqueou a compilação.
- **Observação fora do escopo:** a fixture ainda registra `scrollWidth=452px` no viewport de 390px, tanto com quanto sem a nova folha de espaçamento. A origem é o campo CRM na grade da equipe cirúrgica, cuja largura excede a coluna em mobile; como é um problema de largura/layout preexistente e não faz parte desta solicitação de espaçamento, não foi alterado.
- Nenhum dado real foi usado; o teste é visual/estrutural e não executa salvamento nem regras de negócio.


## 2026-12-28 — Aumento da separação visual entre seções do formulário cirúrgico
- Após confirmação de que os títulos das seções 2 e 3 ainda pareciam próximos do conteúdo anterior, ampliado o espaço vertical antes de cada seção de 30 px para 44 px.
- Adicionado 10 px de respiro interno após a divisória superior, antes do título, para que o início do novo grupo fique visualmente separado do card anterior.
- Mantidos o intervalo entre título e campos (14 px definidos na folha), os espaços entre campos, labels, textos auxiliares, conteúdo, ordem, validações, handlers e regras de negócio.
- Escopo exclusivo de `styles/cirurgia-form-spacing.css`; nenhuma alteração no HTML, JavaScript, dados, permissões ou outros módulos.


## 2026-12-28 — Separação superior de todos os grupos do registro/edição de cirurgia
- A revisão do fluxo confirmou que registro e edição reutilizam o mesmo formulário `#formModalCirurgia`; portanto, uma única folha escopada atende aos dois caminhos.
- A primeira seção (“1. Dados do Procedimento”) agora recebe 44 px de afastamento do cartão de confirmação de segurança do paciente.
- As seções seguintes (“2. Equipe Cirúrgica” e “3. Parâmetros e Indicadores Clínicos”) mantêm 44 px de afastamento do conteúdo anterior e passam a ter 16 px de respiro interno após a divisória antes do título.
- Preservado o espaçamento entre título e campos, entre campos, labels e controles. Nenhum conteúdo, campo, ordem, validação, evento, dado ou regra de negócio foi alterado.
- Arquivos: `styles/cirurgia-form-spacing.css`, `index.html` (versão de cache) e este mapeamento.


## 2026-12-28 — Correção da hierarquia vertical dos títulos do registro cirúrgico
- Ajuste após feedback: o título estava visualmente próximo do conteúdo anterior e distante dos campos que introduz.
- Aumentada a distância superior dos grupos para 52 px.
- Removida a margem inferior adicional do cabeçalho da seção; padding inferior reduzido para 4 px e intervalo explícito entre título e conteúdo definido em 8 px. Isso evita a soma de margens com a classe Tailwind `space-y-4` presente no HTML.
- Aplicado ao formulário único usado tanto em novo registro quanto em edição.
- Mantidos campos, textos, sequência, validações, handlers e regras de negócio.


## 2026-12-27 — Correção do agrupamento visual das seções do formulário cirúrgico

- Causa visual identificada: os três cabeçalhos mantinham a classe border-b, colocando a divisória abaixo do título e entre o título e seus próprios campos. As regras anteriores também tinham valores progressivamente aumentados, sem comprovação na tela real; a fixture isolada não era suficiente para encerrar a correção.
- Padrão aplicado às três seções: 32px de afastamento antes de cada seção; divisória superior com 1px e 12px de respiro interno; título sem borda inferior; 12px entre título e primeiro grupo de campos.
- Campos: 16px entre linhas/grupos, 6px entre label e controle e 5px antes de textos auxiliares.
- Escopo: #secCadastroCirurgia #formModalCirurgia; o formulário é compartilhado pelos fluxos de registro e edição. Nenhum campo, texto, ordem, validação, handler, regra de negócio ou funcionalidade foi alterado.
- Arquivos: index.html (somente classes dos três títulos e versão de cache), styles/cirurgia-form-spacing.css e este mapeamento. O AGENTS.md foi consultado; suas regras existentes de escopo, investigação e validação foram mantidas sem alteração.
- Validação pendente: build e inspeção visual em desktop/mobile com dados fictícios, incluindo as três transições. A fixture anterior não será tratada como validação da tela real.


- **Refino de medição:** a distância de 32px foi definida como espaço efetivo entre o conteúdo anterior e o topo do título, e não apenas a margem da caixa da seção. Com 1px de divisória e 12px de padding interno, a margem externa fica em 18px, totalizando 31px até o título.


- **Ajuste final da transição inicial:** o cartão de confirmação já possuía margem inferior própria de 24px, que prevalecia sobre a margem da primeira seção. A margem inferior do cartão foi alinhada a 18px, para que a distância efetiva entre seu conteúdo e o primeiro título também fique em aproximadamente 31px, igual às transições entre as seções 1→2 e 2→3.


- **Validação executada após a correção:** fixture com dados fictícios no Chromium, em 1440px (desktop) e 390px (mobile). As três transições — cartão de segurança→seção 1, seção 1→2 e seção 2→3 — mediram 31px até o título; título→primeiro grupo de campos mediu 12px; label→controle mediu 6px. Divisória superior calculada em 1px e borda inferior do cabeçalho em 0px. Build Tailwind concluído.
- A fixture mobile continua indicando scrollWidth de 452px para viewport de 390px, igual ao comportamento anterior e associado à largura preexistente do campo CRM da equipe; não foi alterado por estar fora do escopo.
- O projeto não declara scripts de lint ou testes automatizados; o único script disponível é build.
- **Publicação:** os commits estão na branch main, mas a Vercel recusou uma nova criação de deployment por limite diário da API (100 deployments/dia). A implantação READY consultada ainda aponta para um commit anterior; portanto, esta correção ainda não está confirmada em produção. Requer nova tentativa de deploy após a janela de limite.


## 2026-12-28 — Correção da visibilidade dos pacientes no calendário mensal desktop

- **Causa:** o layout de altura integral do desktop definia cinco linhas minmax(0,1fr), altura 100%, min-height:0 e overflow:hidden nas células. A lista de pacientes era flexível com rolagem interna, ficando comprimida e escondendo os nomes. O CSS fixava cinco semanas mesmo quando o mês tinha seis.
- **Visão mensal desktop:** semanas agora usam linhas naturais minmax(104px, auto); células e listas não cortam os chips; o calendário possui rolagem vertical própria, mantendo a barra de controles e o rodapé informativo visíveis. Até dois nomes ficam expostos por célula e o botão +N ver todos abre a lista completa do dia.
- **Dados e impressão:** todos os chips permanecem no DOM; a contagem do topo continua derivada do total de registros daquele dia. A impressão remove o limite visual de dois e expõe todos os nomes, sem imprimir o botão de excedentes.
- **Escopo:** somente visão mensal em desktop (>=1024px) e impressão da visão mensal. A visão semanal e os estilos mobile não foram redesenhados. Não foram alterados dados, permissões ou regras de negócio.
- **Arquivos:** styles/gestao-uti-calendar.css, assets/app-main.20261216.v6.js, index.html (cache CSS) e este mapeamento. AGENTS.md foi consultado e suas regras de isolamento e validação foram seguidas.
- **Validação:** build e testes visuais com fixture fictícia em Chromium desktop concluídos; detalhes e medidas estão registrados nos itens seguintes.


- **Validação concluída com fixture fictícia:** build Tailwind aprovado. Chromium desktop 1440×900 confirmou 6 linhas naturais (104–120px), rolagem vertical interna (547px disponíveis / 704px de conteúdo) e rodapé informativo visível. Nos dias 21, 22, 23, 24, 25, 28, 29 e 30, os contadores 4, 3, 5, 4, 3, 6, 4 e 5 corresponderam exatamente ao número de chips mantidos no DOM; dois nomes ficaram visíveis e o excedente foi apresentado como +N ver todos.
- **Impressão:** emulação print no Chromium confirmou que todos os chips de cada dia ficam visíveis e sem overflow; foi definida página nomeada A4 paisagem, aplicada exclusivamente quando a Gestão de UTI está sendo impressa. A inspeção foi feita por emulação de mídia de impressão; a prévia física da impressora não foi executada.
- **Interação +N:** o botão existente continua chamando utiAbrirDia(data), que abre o painel de programação completa daquele dia; nenhuma nova regra de negócio ou consulta foi introduzida.

- **Publicação:** deployment de produção READY no commit `44b019c37f48b4c01f5b76f136c7ae9f9b7adc43`; CSS novo servido com HTTP 200 e bundle JavaScript confirmado no deployment.


## 2026-12-28 — Isolamento e layout de rolagem da Gestão de UTI

- Causa da exibição indevida em desktop: a regra `#appShell #secUTI` aplicava `display:flex!important` mesmo com a classe `hidden`; agora exige `#secUTI:not(.hidden)`, respeitando a navegação entre telas.
- Classes auxiliares `.uti-mobile-summary`, `.uti-header-actions` e `.uti-more-mobile` foram limitadas à raiz `#appShell #secUTI`.
- Removidos limites de altura/overflow que criavam rolagem vertical dentro do calendário; a página passa a rolar integralmente em desktop e mobile, com altura natural para as semanas.
- `utiMesResumo` foi movido para fora do seletor, mantendo o mesmo ID para preservar atualização dinâmica. O card contém apenas o mês/ano; o resumo aparece logo abaixo como texto simples.
- Indicadores desktop compactados com menor padding, altura mínima de 56px, tipografia e espaçamento menores. Valores e conteúdo permanecem inalterados.
- Nenhuma regra de negócio, consulta, permissão ou dado foi alterado.
- `npm run build` e `git diff --check` aprovados. Chromium em fixture isolada: desktop 1440×850 e mobile 390×500. A seção UTI começa oculta, abre quando ativada e volta a ficar oculta ao navegar; a rolagem vertical fica no documento, sem scroll vertical interno no calendário. Em desktop, os KPIs ficaram com 56px de altura mínima. A fixture não substitui teste autenticado com dados reais.


## 2026-12-28 — Reorganização em linhas dos Dados do Procedimento (registro, edição e resposta do Bloco)

- Causa identificada: o HTML usava classes proprietárias `cpam-cir-procedure-grid` e `cpam-cir-span-*`, mas a folha de estilo referenciada no `index.html` (`styles/cirurgia-procedure-form-layout.css`) não existia na branch `main`. Sem as regras de grade, os campos eram renderizados empilhados.
- Reorganizado o HTML do grupo para refletir a sequência pedida: BE VITAI em linha própria; data, início, fim e turno na mesma linha; local, caráter e status na linha seguinte; especialidade e OPME; procedimento e código; diagnóstico/CID em largura total.
- Criada a folha `styles/cirurgia-procedure-form-layout.css`, com grade de 12 colunas e seletores limitados a `#secCadastroCirurgia #formModalCirurgia`. Em telas estreitas, os campos retornam a uma coluna para preservar legibilidade e evitar controles comprimidos.
- O formulário é compartilhado pelos fluxos de registro, edição e resposta do Bloco; a mudança visual atende aos três sem duplicar markup.
- Preservados IDs, labels, opções, obrigatoriedade, handlers, autocomplete, catálogo de procedimentos/CID, OPME condicional, dados e regras de negócio. Nenhuma alteração em JavaScript, banco, RPC, permissões ou integrações.
- Validação pendente: build e inspeção visual em desktop/tablet/mobile com dados fictícios; confirmar a ordem e as larguras computadas antes de publicar.

- **Validação de layout concluída:** Chromium com fixture isolada e dados fictícios em 1440px, 1024px, 700px e 390px. Em desktop/tablet (1440 e 1024), os quatro campos da primeira linha compartilharam a mesma coordenada vertical; local/caráter/status formaram a segunda linha; especialidade/OPME, procedimento/código e CID ocuparam as linhas seguintes. Em 700px e 390px, os grupos foram empilhados em uma coluna, sem overflow horizontal. Durante a validação foi corrigida a especificidade do seletor mobile para que a regra de uma coluna prevaleça sobre as classes de span desktop.
- Build Tailwind executado com sucesso após a primeira versão da alteração; será repetido após o último ajuste de especificidade. A fixture verifica geometria e CSS, não executa salvamento nem substitui teste funcional autenticado.

- **Validação final após o ajuste mobile:** `npm run build` e `git diff --check` concluídos com sucesso no commit atual. Chromium confirmou as linhas horizontais em 1440px e 1024px, uma coluna em 700px e 390px e ausência de overflow horizontal em todos os quatro tamanhos. O aviso Browserslist sobre `caniuse-lite` desatualizado é não bloqueante.


## 2026-12-28 — Aproximação dos rótulos aos campos no registro/edição de cirurgia

- **Solicitação:** reduzir o espaço visual entre cada título/rótulo e sua respectiva caixa de entrada, conforme imagem enviada pelo usuário.
- **Causa identificada:** a variável `--cir-form-label-input-gap` em `styles/cirurgia-form-spacing.css` estava definida em 6px tanto na regra principal quanto no breakpoint mobile. Esse valor controlava diretamente a margem inferior de `.label-cirurgia`.
- **Alteração:** reduzida a distância de 6px para 3px nos dois pontos (desktop e mobile). A mudança é exclusivamente visual e limitada a `#secCadastroCirurgia #formModalCirurgia`, formulário compartilhado por registro e edição.
- **Arquivos alterados:** `styles/cirurgia-form-spacing.css` e `index.html` (somente versão de cache da folha, de `sections-v7` para `label-gap-v8`). Este registro documenta a decisão.
- **Preservação:** mantidos os 16px entre campos/linhas, os intervalos entre seções e títulos, a estrutura de grade, tamanhos dos controles, textos, IDs, validações, handlers, dados e regras de negócio. Nenhum CSS global ou outro módulo foi alterado.
- **Validação:** conferida a alteração no CSS e a referência versionada no HTML. Não foi executado build nem inspeção visual autenticada nesta alteração; a conferência final em celular e desktop permanece pendente. Não declarar o ajuste visual como validado em produção até verificar o deployment e a tela real.


## 2026-12-28 — Odontologia: lista inicial, fluxo de avaliação e identificação impressa

### Objetivo
Transformar a Odontologia em uma área de prontuário com entrada organizada, seguindo a linguagem visual da Evolução Médica, sem acoplar os módulos.

### Comportamento implementado
- Ao abrir a rota de Odontologia do paciente, a primeira tela passa a ser uma tabela das avaliações já registradas para o paciente atual.
- A tabela apresenta data da avaliação, profissional responsável, situação (rascunho/finalizada), última atualização e ações para abrir ou imprimir.
- A ficha deixa de ser aberta automaticamente. O usuário escolhe Nova avaliação ou abre um registro existente.
- Na área da ficha, uma barra de ações mantém Salvar rascunho, Imprimir e Cancelar disponíveis. Em celular, os botões reorganizam-se em grade.
- Salvar rascunho persiste state e otherState na tabela existente cpam_avaliacoes_odontologicas, com status='rascunho'; o registro pode ser reaberto posteriormente.
- Imprimir um rascunho salva o estado atual antes de abrir a rota de impressão. A impressão de registro finalizado permanece disponível sem liberar edição.
- Cancelar pede confirmação e retorna à tabela, descartando somente as alterações que ainda não foram salvas.

### Hierarquia visual e impressão
- O cartão de identificação do paciente foi aproximado do padrão da Evolução Médica: filete verde discreto, nome em destaque e metadados em cartões compactos.
- Na impressão, o título Ficha de Avaliação Odontológica aparece primeiro; abaixo, um cartão destaca o nome do paciente e apresenta prontuário, data da avaliação e horário em campos próprios.
- Mantidos o cabeçalho institucional, logos, conteúdo clínico, escala, campos, assinatura e configuração A4.

### Arquivos alterados
- odontologia.js: lista inicial, navegação entre lista/ficha, abertura e impressão de registros, salvar rascunho e cancelar.
- odontologia.css: tabela, estados vazios, toolbar de ações, identificação do paciente e responsividade.
- ficha-de-avaliacao-odontologica.html: estrutura semântica da identificação na impressão.
- odontologia-form.css: apresentação compacta e destacada dos dados do paciente na impressão; atualização da versão do CSS.
- assets/app-main.20261216.v6.js: versões de cache dos recursos CSS/JS da Odontologia.
- index.html: invalidação do cache do carregador clínico.
- AGENTS.md: regras permanentes para preservar o fluxo, dados, permissões e protocolo.

### Preservação e limites
- A listagem é intencionalmente restrita ao paciente cujo prontuário está aberto; não é uma pesquisa global de avaliações de todos os pacientes.
- Não foi criada tabela nem migração nova. Mantidos o schema, a RLS e a política de atualização somente de rascunhos.
- Preservado o protocolo postMessage entre o módulo hospedeiro e o iframe, incluindo tipos de mensagem, validação de origem e janela.
- Não alterados campos clínicos, critérios da escala, rotas de impressão ou outras telas.

### Validação
- Verificação sintática concluída para odontologia.js, assets/app-main.20261216.v6.js e o script inline de ficha-de-avaliacao-odontologica.html.
- Conferidas as referências de cache do carregador, CSS, JS e ficha incorporada.
- Testes visuais e funcionais autenticados no navegador (lista real, salvamento, reabertura, impressão e celular/desktop) ainda precisam ser realizados após o deployment. Não considerar a alteração validada em produção antes dessa conferência.


## 2026-12-28 — Odontologia: profissional responsável, permissões e idade histórica
### Regras funcionais
- Adicionado o perfil de acesso Odontologista ao cadastro administrativo de usuários e à identificação visual do perfil.
- Apenas Administrador e Odontologista podem criar avaliações e editar rascunhos. Os perfis de leitura continuam podendo consultar o histórico e imprimir registros já salvos.
- O controle é duplo: interface e políticas RLS no Supabase. INSERT e UPDATE de avaliações exigem administrador/odontologista; SELECT inclui odontologista e os perfis de leitura já existentes.
- O responsável é escolhido em lista vinculada a public.profissionais, somente registros ativos com CBO 223288. Nome digitado manualmente não é aceito.
- Quando user_profiles.profissional_id estiver associado ao usuário odontologista, o campo é pré-selecionado automaticamente. Administrador pode escolher outro cirurgião-dentista ativo.
- Trigger no banco valida o profissional indicado em dados.state.profissional_id e grava o nome e registro profissional oficiais, evitando depender apenas do navegador.
### Idade
- A idade exibida na ficha passa a ser calculada na data da avaliação, não na data atual.
- Cálculo em anos completos a partir de pacientes.data_nascimento e state.data, com ajuste pelo aniversário no ano da avaliação.
- O campo fica somente leitura e é atualizado quando a data da avaliação é alterada.
- A idade aparece no cartão de identificação da impressão junto ao nome, prontuário, data e horário.
### Impressão sem duplicidade
- O cartão de identificação permanece como fonte única dos dados cadastrais do paciente.
- Os campos Paciente, Prontuário, Idade, Data, Hora e Profissional foram excluídos da tabela repetida da seção Identificação. O profissional continua identificado no bloco de assinatura.
### Arquivos e serviços alterados
- odontologia.js: autorização efetiva do perfil, carregamento do catálogo de dentistas, pré-seleção pelo vínculo profissional, validação de seleção e impressão de rascunhos existentes em modo de consulta.
- ficha-de-avaliacao-odontologica.html: seletor oficial de dentista, cálculo da idade na data do atendimento e remoção dos campos duplicados no corpo impresso.
- odontologia-form.css: estilo do seletor de profissional.
- assets/app-main.20261216.v6.js e index.html: carregamento do vínculo profissional, rótulo do perfil e invalidação de cache.
- index.html: opção Odontologista no cadastro administrativo.
- supabase/functions/cpam-admin-create-user/index.ts: whitelist do novo perfil; função Edge cpam-admin-create-user publicada com sucesso (versão 7).
- supabase/migrations/20261228170000_restrict_odontology_authorship_and_professional_catalog.sql: políticas e trigger de validação.
- supabase/migrations/20261228171000_use_invoker_for_odontology_professional_validation.sql: função de validação com SECURITY INVOKER.
- supabase/migrations/20261228172000_allow_odontologist_to_read_odontology_records.sql: leitura do histórico pelo perfil odontologista.
### Verificações realizadas
- Migrações aplicadas no projeto Supabase banco_cirurgias.
- Confirmados 2 profissionais ativos com CBO 223288 no catálogo atual.
- Conferidas as políticas RLS: INSERT/UPDATE restritos a administrador/odontologista; SELECT inclui odontologista e perfis de leitura existentes.
- Trigger validado como SECURITY INVOKER (prosecdef=false).
- Verificação sintática JavaScript concluída para odontologia.js, carregador principal e script inline da ficha.
- Deployment de produção Vercel confirmado como READY (main, commit 7a71988). Edge Function cpam-admin-create-user confirmada ACTIVE, versão 7. Migrações aplicadas e políticas RLS consultadas no banco.
- Teste funcional visual autenticado de lista, seleção automática/manual do profissional, idade na data e impressão ainda depende da conferência no navegador.


## 2026-12-28 — Logo do compartilhamento e identidade da topbar

- **Solicitação:** usar a imagem `LOGO-CIRURGIA-CPAM.webp` na prévia dos links compartilhados (WhatsApp/Open Graph) e exibir a marca Cirurgias CPAM na topbar com as letras brancas originais.
- **Compartilhamento:** atualizados `og:image`, `og:image:type`, `og:image:alt` e `twitter:image` no `index.html` para apontar ao arquivo WebP existente na raiz do projeto. Título e descrição do compartilhamento foram preservados.
- **Topbar:** o `src` de `.header-brand-logo` passa a usar `/LOGO-CIRURGIA-CPAM.webp`. Foi adicionada uma regra CSS estritamente limitada à imagem da topbar para remover o filtro de inversão anterior, preservar as cores/letras brancas do próprio arquivo e ajustar dimensões em desktop e mobile.
- **Preservação:** favicon, logos de impressão, tela de login, menu lateral, navegação, demais módulos e regras de negócio não foram alterados.
- **Arquivos alterados:** `index.html` e este `MAPEAMENTO.md`. Nenhuma regra permanente nova foi adicionada ao `AGENTS.md`.
- **Validação:** confirmado no GitHub que `LOGO-CIRURGIA-CPAM.webp` existe na raiz e contém a marca horizontal com letras brancas. Alteração registrada diretamente na branch `main`. Build e inspeção visual autenticada ainda não foram executados nesta etapa; confirmar o deployment READY e conferir topbar em desktop/mobile. O WhatsApp pode manter a miniatura antiga em cache por algum tempo, mesmo após a publicação.


## 2026-12-28 — Restauração da logo original da topbar

- **Solicitação:** a nova marca horizontal não ficou adequada na topbar; restaurar exatamente a imagem anterior.
- **Topbar:** restaurado o arquivo `/logo-cpam.png` e removido o CSS específico criado para a tentativa anterior. Assim, voltam a valer os estilos e dimensões originais já existentes no projeto.
- **Compartilhamento:** mantidos os metadados Open Graph com `LOGO-CIRURGIA-CPAM.webp`; a alteração da prévia de WhatsApp não foi desfeita.
- **Escopo:** nenhuma alteração no menu, login, impressão ou módulos.
- **Arquivo alterado nesta correção:** `index.html`. Commit direto na branch `main`; aguardar o deployment de produção ficar READY e conferir visualmente a topbar.



## 2026-12-28 — Gestão de UTI: correção da visão semanal e semana iniciada no domingo

- **Problema relatado:** na visão Semanal, os pacientes agendados não estavam aparecendo de forma confiável; o usuário também solicitou domingo como primeiro dia e sábado como último.
- **Ordem dos dias:** calendário mensal e semanal passam a usar DOM, SEG, TER, QUA, QUI, SEX, SÁB. O cálculo do início das semanas usa o índice nativo de domingo do JavaScript, sem deslocamento para segunda-feira.
- **Navegação semanal:** o índice da semana é calculado e validado como inteiro ao ir para Hoje e ao avançar/voltar semanas. A seleção da semana seguinte/anterior procura a data-alvo na nova grade e usa divisão inteira, evitando índices fracionários ou inválidos que poderiam selecionar uma semana vazia.
- **Dados:** cada cartão continua filtrando os registros pela data ISO exata; não foram alterados consultas, dados, permissões, regras de reagendamento, inclusão de pacientes ou drag-and-drop.
- **Arquivos:** `assets/app-main.20261216.v6.js` (cálculo e navegação), `index.html` (invalidação do cache do JS) e este mapeamento.
- **Validação pendente:** conferir no navegador autenticado a visão semanal em desktop e celular, navegação entre semanas, pacientes em domingo e sábado e a alternância mensal/semanal. Não declarar teste visual concluído apenas pelo commit.


## 2026-12-28 — Gestão de UTI: semana por intervalo próprio e movimentação somente para datas futuras

- **Correção da visão semanal:** a tentativa anterior ainda dependia do índice de uma semana dentro da grade mensal. A visão semanal passa a montar diretamente sete datas consecutivas a partir do domingo de referência, sem depender da posição da semana dentro do mês. Isso evita perder dias ao atravessar a virada do mês e mantém DOM–SÁB.
- **Navegação:** o domingo de início é mantido como referência ISO; avançar/voltar soma ou subtrai sete dias. O título mostra o intervalo completo e os sete cartões são renderizados independentemente do mês exibido.
- **Arrastar e soltar:** tanto cirurgias quanto pacientes avulsos aceitam nova data somente posterior à data local de hoje. É permitido mover para uma data anterior à atualmente programada, desde que continue sendo futura. Hoje e datas passadas são bloqueadas no drop, no campo de confirmação e na RPC de pacientes avulsos.
- **Banco:** criada e aplicada a migração `20261228190000_uti_mover_avulso_somente_data_futura.sql`, que altera a validação da RPC `uti_mover_paciente_avulso` para rejeitar `p_nova_data <= hoje`. A RPC de cirurgia já possuía essa regra e foi preservada.
- **Preservação:** não foram alterados dados existentes, consultas de carregamento, permissões, histórico de movimentações, vínculo com o Bloco, nem a trava que impede reagendar cirurgia após resposta do Bloco. A inclusão inicial de paciente avulso continua aceitando hoje; a regra estrita aplica-se à movimentação por arraste.
- **Arquivos:** `assets/app-main.20261216.v6.js`, `index.html`, nova migração SQL, `AGENTS.md` e este mapeamento.
- **Validação:** migração aplicada com sucesso no projeto Supabase `banco_cirurgias`. A validação final da renderização semanal e do fluxo de arraste depende do deployment READY e de teste autenticado em desktop e celular; não declarar a visão semanal visualmente resolvida antes dessa conferência.


## 2026-12-28 — Gestão de UTI: altura da grade semanal

- **Evidência visual:** após a primeira correção, a captura de produção mostrava os sete cabeçalhos (DOM a SÁB), mas nenhuma célula/data/paciente abaixo deles.
- **Causa encontrada no CSS:** o calendário herdava o dimensionamento flexível da grade mensal em tela cheia. A visão semanal reduz a grade a uma única linha, mas essa linha não tinha altura mínima própria; o cálculo flexível podia colapsar a área de dias, deixando visíveis apenas os cabeçalhos.
- **Correção isolada:** para `.uti-week-view`, a área dos dias agora usa uma linha explícita com altura mínima de 180px e cartões com a mesma altura mínima. A regra é limitada à visão semanal; a grade mensal não foi modificada.
- **Cache:** versão do CSS atualizada no `index.html`.
- **Preservação:** mantidos os sete dias, a montagem de datas ISO, os filtros de pacientes, drag-and-drop, regras de datas futuras e estilos da visão mensal.
- **Validação:** aguardar deployment READY e conferir visualmente os sete cartões e pacientes em desktop e celular.


## 2026-12-28 — Regulação de Cirurgias: visualização experimental em tabela compacta

- **Objetivo:** oferecer uma alternativa de leitura mais densa à lista de Pacientes Regulados, sem remover nem substituir os cards atuais.
- **Seletor:** incluídos os controles Cards (padrão) e Tabela compacta · teste no cabeçalho da tela. A escolha é apenas de apresentação e não altera filtros nem dados.
- **Colunas:** número, paciente/prontuário, procedimento, médico, data/turno/local, situação, ações e WhatsApp individual.
- **Ações preservadas:** a tabela reutiliza os mesmos handlers existentes para acompanhamento/timeline, resumo completo, WhatsApp, confirmação de contato, impressão de avisos/orientações e reagendamento quando elegível. A lista continua usando os mesmos registros, filtros, ordenação e paginação.
- **Responsividade:** tabela com largura mínima e rolagem horizontal no celular para não ocultar colunas ou ações.
- **Isolamento:** estilos novos limitados a `#secPacientesRegulados` em `styles/regulados-compact-table.css`; renderizador alternativo e seletor ficam no bloco `cpam-pacientes-regulados` de `index.html`. Nenhuma regra de negócio, RPC, banco, permissão ou outro módulo foi alterado.
- **Arquivos:** `index.html`, `styles/regulados-compact-table.css` e este mapeamento.
- **Validação:** confirmar após deployment READY em desktop e celular: alternância Cards/Tabela, filtros, paginação, ações, WhatsApp, impressão e reagendamento. O padrão inicial continua sendo Cards até avaliação do usuário.


## 2026-12-28 — Refinamento experimental da Regulação compacta e mensagem de WhatsApp

- **Escopo:** ajustes de usabilidade na visualização experimental da lista de Pacientes Regulados e configuração da mensagem de contato.
- **Arquivos:** `index.html`, `styles/regulados-compact-table.css`.
- **WhatsApp:** atalho movido para junto da identificação do paciente, evitando rolagem horizontal até a última coluna.
- **Menu Ações:** painel passa a ser exibido em camada flutuante fora do contêiner com rolagem horizontal, evitando corte/ocultação inclusive quando há somente um resultado.
- **Cards:** redução de espaçamentos e alturas, mantendo a hierarquia de informações inspirada nos cards de Controle de Biópsias.
- **Mensagem:** editor antes de abrir a conversa; permite ajustar cada envio e salvar um modelo padrão neste navegador. Variáveis disponíveis: `{{nome}}`, `{{data}}`, `{{procedimento}}`, `{{turno}}`, `{{local}}` e `{{medico}}`.
- **Limites:** o modelo padrão é armazenado no navegador/dispositivo atual (localStorage), não sincronizado entre usuários ou dispositivos. Não houve alteração no banco, nas permissões ou nos registros de contato.
- **Validação:** alterações estáticas e revisão dos pontos de integração; teste autenticado de interface e abertura real do WhatsApp ainda pendentes.


## 2026-12-28 — Regulação compacta: identificação ambulatorial, menu alinhado e acessibilidade

- **Prontuário:** a identificação da tabela explicita `Prontuário ambulatorial`, usando o campo oficial já carregado `pacientes.numero_cadastro_ambulatorio`. Nenhum identificador foi inventado nem foi alterado o contrato de consulta.
- **Ações:** o painel continua fora do contêiner de rolagem para não ser cortado, mas agora ancora sua borda esquerda ao botão da linha, ajusta a posição conforme o espaço disponível e fecha ao clicar fora, rolar ou redimensionar. Escape fecha o menu e devolve o foco ao acionador.
- **Acessibilidade:** região rolável com nome e instruções, foco por teclado, foco visível, caption da tabela, cabeçalhos com `scope=col`, expansão do menu anunciada por `aria-expanded` e rótulos acessíveis nos botões.
- **Responsividade:** rolagem horizontal por toque e teclado, larguras ajustadas para telas estreitas e menu com limites de viewport. Nenhuma coluna ou ação é removida.
- **Escopo:** somente a visualização compacta da Regulação; filtros, paginação, dados, permissões e ações de negócio preservados.
- **Arquivos:** `index.html`, `styles/regulados-compact-table.css` e este mapeamento.
- **Validação pendente:** teste autenticado em desktop/mobile, zoom 200%, navegação por Tab/Shift+Tab, Escape, leitor de tela e menu com um único resultado. Não declarar acessibilidade certificada sem esses testes.


## Regulação de Cirurgias — agrupamento da coluna de agendamento (28/12/2026)
- Na tabela compacta experimental, data, turno e procedimento passam a ocupar uma única coluna, com a data em destaque e turno/procedimento na linha secundária.
- O local permanece como informação complementar na mesma célula, em uma terceira linha discreta.
- A coluna independente de procedimento e a coluna independente de data/turno/local foram removidas; médico, paciente/prontuário, situação, WhatsApp e ações permanecem separados.
- Arquivos: `index.html` (renderização/cabeçalho) e `styles/regulados-compact-table.css` (estilo local da nova célula).
- Escopo: somente a visualização compacta; sem alteração de dados, regras de negócio, permissões ou ações.
- Validação visual em desktop/mobile pendente após publicação.


## Regulação de Cirurgias — densidade da tabela compacta para desktop (28/12/2026)
- A tabela passa a ocupar 100% da largura disponível em desktop, com layout fixo e larguras proporcionais por coluna; removida a largura mínima forçada de 1.120 px nesse contexto.
- Reduzidos padding das células, altura visual das linhas, tamanho dos cabeçalhos e espaçamentos internos.
- Nome do paciente pode ocupar até duas linhas; prontuário, agendamento e médico podem quebrar linha sem aumentar a largura da tabela.
- Situação e botão Ações tiveram dimensões ajustadas para a grade compacta.
- Em telas estreitas (até 760 px), permanece a rolagem horizontal e a largura mínima para preservar legibilidade e acesso a todas as ações.
- Somente CSS da tabela compacta foi alterado; dados, colunas, filtros, paginação e handlers permanecem iguais.
- Arquivo alterado: `styles/regulados-compact-table.css`; validação visual em resoluções reais permanece pendente após deploy.


## Regulação de Cirurgias — retorno ao layout anterior e redução proporcional (28/12/2026)
- Revertida a tentativa de reorganizar a tabela em duas colunas; restaurado o formato anterior de seis colunas, com médico, situação e ações separados.
- O ajuste atual é exclusivamente de densidade visual: redução proporcional de larguras, fontes, padding, botões e espaçamentos para aproximar a ocupação da tabela à largura disponível em desktop.
- Em telas estreitas, a rolagem horizontal permanece para não comprimir os campos a ponto de prejudicar a leitura.
- Sem alteração de dados, consultas, filtros, paginação, permissões ou handlers.
- Validação visual em produção ainda depende do deployment READY e da conferência do usuário.


## Ajuste do editor de WhatsApp da Regulação — três modelos alternados (28/12/2026)

- **Arquivo funcional:** `index.html`, função `reguladosWhatsAppAbrirEditor` e helpers de composição da mensagem.
- **Interface:** removidas as duas observações auxiliares sob telefone e mensagem (aviso de atualização do telefone e explicação das variáveis). Permanecem os campos, o seletor de modelo, o editor e os botões Cancelar/Abrir WhatsApp.
- **Mensagens:** criados três textos distintos com preenchimento automático dos dados já disponíveis. O seletor permite escolher manualmente; por padrão, a seleção avança em rotação a cada envio concluído, com índice salvo no navegador atual.
- **Preservação:** validação do telefone, atualização do telefone no cadastro quando alterado, registro de tentativa, abertura do WhatsApp, edição manual do texto e configuração personalizada existente foram mantidos. Não houve alteração no banco, nas permissões ou nas regras de contato.
- **Limites:** variar o texto pode reduzir repetição, mas não garante evitar bloqueios ou restrições do WhatsApp; devem ser respeitados consentimento, volume e políticas da plataforma.
- **Verificação:** revisão estática das substituições e dos pontos de integração. Teste autenticado no navegador e envio real ainda pendentes.


## UI/UX da tabela de Procedimentos Regulados — filtros e hierarquia visual (28/12/2026)

- **Estrutura preservada:** seis colunas independentes (Nº, Paciente/prontuário, Data/turno/procedimento, Médico, Situação e Ações). Nenhuma reorganização em duas colunas.
- **Barra de filtros:** a busca existente foi mantida e a barra recebeu filtros adicionais por turno e local, ao lado do filtro de situação. Os filtros são combináveis e atuam sobre os registros exibidos nas visualizações da lista.
- **Paciente:** prontuário apresentado de forma curta como `Pront.: número`; ausência identificada como `Sem prontuário`. Atalho do WhatsApp continua junto ao nome e com dimensão quadrada.
- **Agendamento:** data em destaque, turno em badge discreto, procedimento na linha seguinte e local em texto secundário.
- **Médico:** nome em uma linha com reticências e tooltip nativo com o nome completo.
- **Situação:** badge com ponto colorido; aguardando em âmbar, respondida pelo Bloco em azul, realizada em verde e cancelada em vermelho.
- **Tabela:** número centralizado, hover suave, cabeçalho sticky dentro da área rolável e ações com aparência mais leve.
- **Arquivos:** `index.html` (renderização e filtros) e `styles/regulados-compact-table.css` (estilos escopados).
- **Preservação funcional:** sem alterações em banco, consultas, permissões, regras de negócio, ações de linha, impressão, WhatsApp ou paginação.
- **Validação pendente:** conferir filtros combinados com dados reais, menu Ações, rolagem/cabeçalho sticky e dimensões em desktop e celular após deployment READY.


## Regulação de Cirurgias — tabela inspirada na Gastro (28/12/2026)
- A visualização compacta passa a seguir a hierarquia de seis colunas da especificação visual baseada na Gastro: Nº; Paciente/Dados; Procedimento/Médico; Data provável/Turno/Horário; Situação; Ações.
- Em Paciente/Dados, o número é identificado explicitamente como **Pront. ambulatorial**, utilizando o campo já consultado `pacientes.numero_cadastro_ambulatorio`; não houve alteração de banco ou de contrato de consulta.
- Em Procedimento/Médico, o procedimento fica em destaque e o profissional/CRM aparece como linha secundária.
- Em Data provável/Turno/Horário, a data já armazenada em `agendamentos_eletivos.data_prevista` é rotulada como data provável; turno, horário de atendimento (quando preenchido) e local permanecem visíveis na mesma célula. Quando não houver horário, a tabela informa “Horário não informado”.
- Situação, menu de ações, atalho de WhatsApp, filtros, paginação, regras de negócio e dados persistidos permanecem preservados.
- Arquivos: `index.html` (ordem/cabeçalho e conteúdo das células) e `styles/regulados-compact-table.css` (estilo local e proporções das colunas).
- Validação visual autenticada em desktop e celular permanece pendente após deployment READY; confirmar especialmente o conteúdo de `data_prevista` como data provável na operação.


## Regulação — hierarquia da tabela e cabeçalho desktop (29/12/2026)
- Reordenadas as colunas para colocar **Data provável / turno / horário antes de Procedimento / médico**, mantendo as seis colunas e todas as ações.
- A coluna do procedimento foi reduzida em proporção e a tipografia do procedimento/médico secundarizada; nome do paciente ganhou destaque maior.
- CPF e data de nascimento passaram a ser renderizados na célula Paciente/Dados. Os dois campos já eram carregados pela consulta de pacientes; a ausência era apenas de apresentação no HTML da tabela.
- A área de rolagem da tabela mantém overflow horizontal habilitado e barra inferior estilizada/visível, inclusive no desktop quando a largura mínima da tabela exceder o espaço disponível.
- Cabeçalho da seção: ações reorganizadas em grade de duas colunas no desktop, com alturas, larguras, bordas e alinhamentos uniformes; no mobile, os botões continuam quebrando linha sem sobreposição.
- Alterações limitadas a `index.html` e `styles/regulados-compact-table.css`; nenhuma consulta, tabela do banco, regra de negócio, ação ou permissão foi modificada.
- Validação visual em desktop e celular ainda precisa ser feita após o deployment.


## Pacientes Regulados — cabeçalho compacto e tabela alinhada à Gastro (29/12/2026)
- O cabeçalho foi consolidado em um único card compacto: identificação CPAM e título na mesma hierarquia, descrição curta e controles alinhados em uma faixa de ações com menor altura.
- A alternância Cards/Tabela permanece disponível; o rótulo experimental foi removido sem alterar o identificador ou o handler.
- A configuração de Mensagem WhatsApp foi movida para um botão utilitário somente com ícone e rótulo acessível, preservando a função reguladosConfigurarMensagemWhatsApp().
- A tabela compacta reproduz a estrutura visual da tabela de pesquisa da Gastro: cabeçalho cinza-claro, tipografia pequena, linhas com divisórias finas, fundo branco, proporções definidas por coluna e alinhamento das ações à direita.
- A coluna de ações mantém um atalho principal (WhatsApp quando há contato pendente; acompanhamento nos demais casos) e o menu de ações adicionais com reticências; todos os handlers de negócio existentes foram mantidos.
- A rolagem horizontal e vertical fica contida no próprio quadro da tabela, com altura máxima e cabeçalho fixo. Em telas estreitas, a tabela mantém largura mínima para preservar leitura e acesso a todas as colunas.
- Escopo: apresentação de Pacientes Regulados. Sem alteração de consultas, banco, filtros, contadores, regras de reagendamento, permissões, avisos ou fluxos de impressão/WhatsApp.
- Arquivos: index.html, styles/regulados-compact-table.css, styles/pacientes-regulados-actions.css e este mapeamento.
- Validação estática de handlers/identificadores concluída; validação visual e funcional autenticada em desktop/mobile permanece pendente até conferência no navegador. Nenhum deploy foi realizado.


## Pacientes Regulados — retorno definitivo à visualização em cards (29/12/2026)
- A visualização oficial da tela permanece **somente em cards**. O seletor Cards/Tabela compacta foi retirado da interface para não oferecer alternância ao usuário.
- A implementação da tabela compacta e seus estilos permanecem no código como referência técnica/histórica, mas não são exibidos nem selecionáveis na operação. Não apagar essa implementação sem nova autorização.
- Cabeçalho reorganizado conforme hierarquia solicitada: identificação “CPAM · REGULAÇÃO” na primeira linha; título “Pacientes Regulados” em segunda linha, maior e em negrito; descrição curta em terceira linha.
- Ações do cabeçalho distribuídas em duas fileiras à direita: primeira com “Regular novo procedimento” e “Avisos no WhatsApp” (incluindo contador); segunda com “Atualizar” e “Configurar WhatsApp”. Os botões usam rótulos visíveis, área de interação mínima de 42 px, foco de teclado evidente, contraste reforçado e estados de interação sem sombra pesada.
- Painel de filtros mantido integralmente: pesquisa textual, situação do procedimento, turno e local. Reduzido o padding vertical dos campos e removidas sombras do painel e dos controles.
- Indicadores de total, aguardando resposta e respondidas mantidos com seus filtros rápidos, porém menores, mais simples e sem sombra.
- Escopo: apresentação da tela Pacientes Regulados. Sem alteração em dados, consultas, filtros, contadores, permissões, ações dos cards, regras de negócio, integração WhatsApp ou paginação.
- Arquivos: index.html, styles/pacientes-regulados-actions.css e MAPEAMENTO.md. styles/regulados-compact-table.css e a função de renderização da tabela foram preservadas sem opção visível.
- Validação estática e conferência visual autenticada em desktop/celular devem ser realizadas na prévia da Vercel antes de qualquer publicação em produção.


## Pacientes Regulados — uniformização visual dos quatro filtros (29/12/2026)
- Os quatro controles — pesquisa textual, situação do procedimento, turno e local — passam a compartilhar a mesma geometria de caixa: altura de 44 px, borda cinza discreta, cantos arredondados, fundo branco e tipografia uniforme.
- Os três seletores mantêm suas opções e comportamento, com indicador de abertura discreto; visualmente ficam alinhados à caixa de pesquisa textual.
- Removidas sombras dos quatro campos em repouso, hover e foco. O foco por teclado permanece perceptível por contorno verde suave, sem sombra.
- Escopo restrito aos quatro controles dentro de `#secPacientesRegulados .regulados-filter-panel`; IDs, eventos, opções, filtros, lógica e dados permanecem inalterados.
- Arquivos: `styles/pacientes-regulados-actions.css` e este mapeamento.
- Validação estática do CSS e conferência visual no preview da Vercel ainda pendentes.


## Pacientes Regulados — cabeçalho compacto e acesso aos avisos (29/12/2026)
- Cabeçalho reduzido em altura e reorganizado para exibir as ações operacionais em uma única fileira em telas largas: “Regular novo procedimento” como ação primária verde, “Avisos no WhatsApp” como botão branco com contorno preto e ícone verde à esquerda, e “Atualizar” como ação utilitária discreta.
- “Configurar WhatsApp” saiu da fileira de ações e foi reposicionado como ícone de engrenagem junto à identificação “CPAM · REGULAÇÃO”. O botão continua chamando o handler existente `reguladosConfigurarMensagemWhatsApp()`.
- Adicionada ao cabeçalho a imagem institucional existente `/LOGO-CIRURGIA-CPAM.webp`, com proporção preservada via `object-fit: contain`.
- O painel de avisos mantém as faixas de prazo, identificação do paciente, procedimento/data, situação de contato, ações “Contatar pelo WhatsApp” e “Registrar envio”. O botão “Fechar” foi alinhado à esquerda no rodapé do modal.
- Em telas estreitas, a fileira pode quebrar linha para evitar corte ou rolagem horizontal; no desktop, permanece em uma única linha.
- Escopo restrito ao cabeçalho e alinhamento do rodapé do painel de avisos. Handlers, badge, consultas, filtros, regras de prazo, registro de contato e integração WhatsApp foram preservados.
- Arquivos: `index.html`, `styles/pacientes-regulados-actions.css` e `MAPEAMENTO.md`.
- Validação estática concluída; conferência visual desktop/mobile na prévia da Vercel ainda pendente. Nenhuma alteração foi feita na branch `main` ou no ambiente de produção.


## Pacientes Regulados — ações e configuração no modal de avisos (29/12/2026)
- A configuração da mensagem WhatsApp foi retirada do cabeçalho da página. O acesso à configuração agora aparece como botão de engrenagem no canto superior direito do modal “Avisos no WhatsApp” e mantém o handler existente `reguladosConfigurarMensagemWhatsApp()`.
- O cabeçalho foi organizado em duas áreas de largura equivalente no desktop: à esquerda, logo institucional ampliada proporcionalmente e três linhas de texto (“CPAM · REGULAÇÃO”, “Pacientes Regulados” e a descrição); à direita, os botões “Regular Paciente” e “Avisos no WhatsApp” na mesma linha, com “Atualizar” menor abaixo, alinhado à direita.
- “Regular Paciente” mantém a navegação original para `regularCirurgia`, recebe fundo verde escuro e barra inferior amarela, com resposta visual de pressão no estado ativo. “Avisos no WhatsApp” mantém a abertura original do painel, com fundo branco e barra inferior verde.
- O botão “Fechar” do modal permanece no rodapé à esquerda e passa a usar fundo vermelho. O fechamento por clique no fundo do modal e os handlers de contato permanecem preservados.
- Em telas estreitas, o cabeçalho passa a uma coluna e os dois botões principais continuam lado a lado quando houver espaço, sem alterar o conteúdo abaixo do cabeçalho.
- Escopo: cabeçalho, acesso à configuração e rodapé do modal de avisos. Nenhuma consulta, tabela, filtro, contador, regra de prazo, permissão, dado ou fluxo de registro de contato foi alterado.
- Arquivos: `index.html`, `styles/pacientes-regulados-actions.css` e `MAPEAMENTO.md`.
- Validação estática: substituições limitadas a um bloco único do cabeçalho, ao cabeçalho/rodapé do modal e à ligação do novo botão de configuração; validação visual autenticada em desktop e celular ainda pendente na prévia da Vercel. Nenhuma alteração em `main` ou produção.


## Pacientes Regulados — ícone azul e alinhamento final das ações do cabeçalho (29/12/2026)
- A imagem institucional foi substituída somente no cabeçalho de Pacientes Regulados por um ícone quadrado azul, com símbolo branco de lista/encaminhamento; o ícone fica à esquerda do texto e centralizado verticalmente.
- No desktop, o cabeçalho mantém duas metades equivalentes: identificação à esquerda e ações na metade direita. O grupo de ações agora fica encostado à direita da sua área, sem esticar os dois botões por toda a largura.
- “Regular Paciente” permanece verde institucional com faixa inferior amarela e estado pressionado; “Avisos no WhatsApp” permanece branco, com texto/ícone verde e faixa inferior verde. “Atualizar” continua menor e alinhado à direita abaixo.
- Em telas estreitas, o cabeçalho passa a uma coluna, reduz o ícone proporcionalmente e permite quebra controlada dos botões.
- A correção foi concentrada no HTML do cabeçalho e no bloco final de CSS específico de `#secPacientesRegulados`. Os handlers `navegarSistema('regularCirurgia')`, `reguladosAbrirPainelContatos()` e `reguladosCarregar()` foram preservados.
- Atualizada a versão de cache da folha de estilo para garantir que o navegador solicite o CSS corrigido.
- Nenhuma alteração em dados, consultas, filtros, permissões, cards, tabela, modal ou regras de negócio.
- **Validação estática:** estrutura, classes, handlers e escopo dos seletores conferidos. **Validação visual autenticada desktop/mobile:** pendente de conferência na prévia da Vercel. Nenhuma alteração em `main` ou produção.


## Pacientes Regulados — correção de quebra e hierarquia das ações do cabeçalho (29/12/2026)
- Corrigido o conflito entre regras responsivas antigas e o cabeçalho atual: as regras anteriores permitiam que os botões crescessem, quebrassem linha e compartilhassem espaço com a ação secundária.
- Desktop: “Regular Paciente” e “Avisos no WhatsApp” agora formam uma grade compacta de duas colunas, sem quebra de linha, alinhada à direita da metade de ações. “Atualizar” ocupa uma linha separada abaixo, também alinhada à direita.
- Mobile: os dois botões principais ficam em duas colunas iguais quando há largura suficiente; em telas muito estreitas (até 380 px), empilham-se para preservar legibilidade e evitar corte. “Atualizar” permanece abaixo.
- Reforçados os estilos explícitos de fundo, texto, borda, faixa inferior, dimensões e peso tipográfico para que regras responsivas antigas não descaracterizem os botões.
- O contador de avisos permanece dentro do botão WhatsApp, em linha com o texto.
- Escopo limitado ao CSS do cabeçalho e à versão de cache do CSS no HTML. Handlers, consultas, filtros, cards, modal, permissões e regras de negócio não foram alterados.
- Validação estática das regras e dos seletores concluída; conferência visual autenticada em desktop/mobile ainda depende da prévia READY.

## Pacientes Regulados — remoção do conflito entre CSS da tabela e cabeçalho (29/12/2026)
- Causa identificada: `styles/regulados-compact-table.css` era carregado depois de `styles/pacientes-regulados-actions.css` e continha regras antigas para `#secPacientesRegulados>header`, incluindo `display:grid!important`, largura/flex próprios, cores e dimensões de botões, além de regras mobile que voltavam a permitir quebra e expansão.
- Essas regras tinham especificidade superior à folha do cabeçalho e algumas usavam `!important`, anulando a composição visual aprovada mesmo após a correção no CSS específico.
- Removido exclusivamente o bloco legado de cabeçalho do arquivo da tabela. A folha `pacientes-regulados-actions.css` permanece como proprietária dos estilos do cabeçalho; estilos de tabela foram preservados.
- Nenhuma alteração em HTML funcional, handlers, consultas, filtros, dados, permissões, cards ou integração WhatsApp.
- Validação estática pendente após commit: confirmar que o bloco conflitante não existe mais e que as regras de tabela continuam presentes. Validação visual autenticada desktop/mobile ainda depende de conferência na prévia READY.

## Pacientes Regulados — contorno dos botões e rodapé do modal WhatsApp (29/12/2026)
- Adicionado contorno preto nas laterais e na borda superior dos botões principais “Regular Paciente” e “Avisos no WhatsApp”, preservando as bordas inferiores de destaque (amarela e verde), dimensões, cores, alinhamento e estados.
- No modal “Avisos no WhatsApp”, o controle de configuração foi retirado do cabeçalho e reposicionado no canto inferior esquerdo do rodapé, com ícone de engrenagem e texto “Configurações das mensagens”. O botão “Fechar” permanece no canto inferior direito.
- Mantidos os seletores de eventos `data-painel-configurar` e `data-painel-fechar`, bem como as funções existentes. Nenhuma regra de mensagens, envio, registro de contato ou atualização foi alterada.
- Validação estática: conferir unicidade dos controles, preservação dos listeners e escopo do CSS. Validação visual desktop/mobile pendente na prévia.


## Pacientes Regulados — tipografia dos pacientes e compactação do painel de filtros (29/12/2026)
- O nome do paciente nos cards passa a usar fonte de 20 px no desktop, 2 px abaixo do título da página (22 px); em telas estreitas, usa 17 px, 2 px abaixo do título responsivo (19 px).
- O rótulo do campo de busca foi simplificado para “Pesquisar paciente ou procedimento”, sem alterar o ID, o evento `oninput`, o tipo de busca ou os dados pesquisados.
- A grade de filtros alinha os quatro controles pela base (`align-items: end`), reduz o espaçamento entre rótulos e campos e mantém pesquisa/selects com altura idêntica de 44 px.
- O painel principal recebeu padding interno menor; os três indicadores foram reduzidos em altura, padding, ícone e número, e o espaço vertical entre filtros e indicadores foi diminuído.
- Cores, bordas, estados de foco, opções, handlers, filtros rápidos, contadores e regras de negócio foram preservados.
- Arquivos: `index.html`, `styles/pacientes-regulados-actions.css` e este mapeamento.
- Validação estática após atualização: conferir a presença única do novo rótulo, a versão de cache, o escopo de todos os seletores e a preservação dos handlers. Validação visual desktop/mobile permanece pendente na prévia da Vercel; nenhuma alteração em `main` ou produção.


## Pacientes Regulados — fonte do botão Regular Paciente (29/12/2026)
- Corrigida a tipografia especificamente do botão `Regular Paciente`, não dos nomes dos pacientes nos cards.
- Texto do botão em 20 px no desktop (2 px abaixo do título de 22 px) e 17 px em telas de até 420 px (2 px abaixo do título responsivo de 19 px).
- Mantidas altura, cores, contorno, ícone, ação de navegação e demais botões. Cache do CSS atualizado no HTML.
- Validação visual ainda depende da conferência na prévia; produção e `main` não foram alteradas.


## Pacientes Regulados — correção da hierarquia tipográfica (29/12/2026)
- Corrigido o ajuste anterior: o nome do paciente nos cards agora fica maior, com 22 px no desktop e 19 px em telas de até 420 px.
- O texto do botão Regular Paciente passa a 9 px no desktop e 8 px no mobile, exatamente 2 px abaixo dos tamanhos-base definidos para os botões (11 px e 10 px).
- A alteração tipográfica do botão não modifica altura, padding, contorno, ícone, cores ou ação. O tamanho do nome é aplicado somente ao seletor do nome do paciente nos cards.
- Mantidos os ajustes compactos dos filtros e indicadores e os demais estilos/funcionalidades.
- Cache do CSS atualizado no HTML para evitar uso da versão anterior.
- Validação realizada por inspeção estática dos seletores e dos tamanhos definidos. Validação visual desktop/mobile permanece pendente na prévia; main e produção não foram alteradas.


## Pacientes Regulados — tamanhos tipográficos desktop (29/12/2026)
- Atendido novo ajuste: nome do paciente nos cards em 25 px no desktop.
- Texto do botão “Regular Paciente” em 15 px no desktop.
- No mobile foram preservados os tamanhos responsivos já definidos: nome em 19 px e botão em 8 px.
- Nenhuma dimensão, padding, cor, borda, ícone ou ação do botão foi alterada.
- Cache do CSS atualizado no HTML. Alteração restrita à folha de estilos da tela e ao registro neste mapeamento.
- Validação estática dos seletores e valores realizada; conferência visual depende da prévia Vercel. Sem alterações em main ou produção.


## Pacientes Regulados — nome dos pacientes e botão Avisos no WhatsApp (29/12/2026)
- Nome dos pacientes nos cards: 22 px no desktop, igual ao título “Pacientes Regulados”; 19 px em telas de até 760 px, acompanhando a escala mobile do título.
- Botão “Avisos no WhatsApp”: 15 px no desktop e 12 px em telas de até 760 px. O contador numérico mantém seu tamanho próprio e não herda a fonte do texto do botão.
- A auditoria identificou regras anteriores com prioridade elevada para a tipografia geral dos botões (11 px desktop / 10 px mobile) e uma regra anterior do nome do paciente em 25 px desktop / 19 px mobile. Foram acrescentadas regras específicas ao final da folha da tela para prevalecerem sobre os estilos anteriores, sem alterar geometria, handlers, filtros ou dados.
- Confirmado que os cards usam a estrutura `.regulados-card` e que o nome é renderizado com `.regulados-nome-paciente`; o seletor corresponde ao HTML atual.
- Cache da folha de estilo atualizado. Validação estática concluída; validação visual autenticada desktop/mobile permanece pendente na prévia. Nenhuma alteração em `main` ou produção.

## Pacientes Regulados — correção definitiva da fonte dos nomes e logo no topbar (29/12/2026)
- A auditoria encontrou uma segunda folha de estilos, `styles/regulados-card-tipografia.css`, carregada depois de `pacientes-regulados-actions.css`. Ela aplicava uma regra própria com `font-size: clamp(...)` e `!important` aos nomes dos pacientes. O ajuste anterior estava no arquivo que não é o proprietário final dessa tipografia; por isso a aparência não acompanhou a alteração esperada.
- A regra definitiva foi aplicada no arquivo de tipografia dos cards, com seletor limitado ao DOM real `#secPacientesRegulados #reguladosLista .regulados-card button.regulados-nome-paciente`: 22 px no desktop e 19 px até 640 px.
- O topbar passa a utilizar o arquivo oficial existente `/LOGO-CIRURGIA-CPAM.webp`, em vez de `/logo-cpam.png`. A proporção é preservada com `object-fit: contain`, sem filtro que altere as cores da marca; largura máxima responsiva.
- Nenhuma regra de negócio, conteúdo dos cards, navegação, permissões, handlers ou dados foi alterada.
- Validação estática: confirmado que o asset WebP existe na branch, que o seletor corresponde ao botão de nome gerado dentro de `#reguladosLista`, que a regra fica no CSS carregado por último entre as folhas específicas de tipografia e que o HTML aponta para o asset oficial. Conferência visual ainda depende da prévia da Vercel.


## Topbar — logo branco no padrão anterior (29/12/2026)
- Ajustado o filtro da imagem oficial `/LOGO-CIRURGIA-CPAM.webp` para branco monocromático com `brightness(0) invert(1)`, recuperando a aparência branca da logo anterior.
- Mantidas a imagem selecionada, proporção, dimensões responsivas, posicionamento e `object-fit: contain`. Nenhuma outra área ou funcionalidade foi alterada.
- Alteração limitada ao estilo do logo no topbar; main e produção não foram alteradas.


## Topbar — substituição pela imagem oficial branca (29/12/2026)
- Substituído o arquivo do topbar por `/LOGO-CIRURGIA-CPAM-branco.webp`, conforme solicitado. O asset foi copiado da branch `main` para a branch de teste, pois ainda não existia nesta última.
- A imagem já é branca e monocromática; o filtro foi removido (`filter:none`) para preservar o arquivo original sem distorcer contornos ou detalhes.
- Mantidas as dimensões responsivas, proporção, alinhamento e `object-fit: contain` estabelecidos para reproduzir a apresentação da logo anterior.
- Nenhuma funcionalidade, navegação, regra de negócio ou outra área visual foi alterada. Alteração limitada à branch de teste; produção/main não foram modificadas.


## Topbar — aumento da logo branca (29/12/2026)
- Aumentada a logo branca do topbar sem alterar o arquivo de imagem nem a estrutura do cabeçalho.
- Dimensões máximas: desktop 48 px de altura / 190 px de largura; telas até 640 px: 40 px / 135 px; telas até 390 px: 36 px / 105 px.
- Preservados `object-fit: contain`, alinhamento à esquerda e proporção original. Removido o filtro redundante para exibir diretamente o asset branco oficial.
- Alteração restrita ao seletor da logo no topbar; botões, busca, navegação, altura do cabeçalho e regras de negócio não foram modificados. Main e produção permanecem intactas.
- Validação estática: o bloco de estilo específico foi atualizado. Conferência visual depende da prévia da Vercel.

## 2026-12-30 — Migração controlada de logotipos PNG/WebP para SVG

- **Solicitação:** atualizar as referências dos logotipos após a substituição dos arquivos rasterizados pelos novos arquivos SVG na raiz do repositório.
- **Arquivos oficiais confirmados:** `LOGO-CPAM.svg`, `logo-cpam-peb.svg`, `ORTOPEDIA-LOGO.svg` e `LOGO-CIRURGIA-CPAM.SVG`. Também foi aproveitado o arquivo vetorial já existente `cirurgiaologo.svg` para a orientação de Cirurgia Geral.
- **Referências atualizadas:** `index.html`, bundle ativo `assets/app-main.20261216.v6.js`, `receituario-medico.js`, `evolucao-medica.js` e `checklist-cirurgia-segura.js`. As referências institucionais antigas `logo-cpam.png`, `logo-cpam-peb.png`, `ORTOPEDIA-LOGO.png`, `cirurgiaologo.png` e `LOGO-CIRURGIA-CPAM-branco.webp` foram direcionadas aos respectivos arquivos SVG existentes.
- **Topbar:** a marca passou a apontar para `/LOGO-CIRURGIA-CPAM.SVG`; foi preservado o filtro CSS já existente que apresenta a marca em branco. Nenhuma regra CSS, dimensão ou posicionamento foi alterado.
- **Metadados:** a imagem Open Graph e a imagem do Twitter foram atualizadas para o novo SVG; o tipo Open Graph passou para `image/svg+xml`.
- **Documentação:** `AGENTS.md` e `README.md` passaram a indicar `LOGO-CPAM.svg` como arquivo institucional principal.
- **Validação:** referências antigas foram verificadas como ausentes nos sete arquivos atualizados. O deployment de produção da Vercel para o commit `7799e70` foi concluído com status **READY**. A conferência visual de topbar, carregamento, orientações de Ortopedia/Cirurgia Geral e documentos impressos em desktop e mobile ainda depende de teste no navegador. A compatibilidade da prévia SVG em plataformas externas de compartilhamento também não foi validada.


## 2026-12-30 — Logo Cirurgias CPAM em branco
- **Correção:** a arte vetorial `LOGO-CIRURGIA-CPAM.SVG` ainda continha preenchimentos verde escuro (`#014A25`) e verde claro (`#7EB31F`), por isso o filtro branco anterior não estava presente no cabeçalho ativo.
- Os 33 preenchimentos da própria arte foram alterados para branco (`#FFFFFF`), preservando caminhos, viewBox, proporções e dimensões. O cabeçalho continua usando o mesmo arquivo e as mesmas regras de tamanho/alinhamento; nenhum CSS ou funcionalidade foi alterado.
- A logo é usada no cabeçalho principal. A correção foi limitada ao SVG dedicado ao “Cirurgias CPAM”.
- **Commit:** `0912572`. A validação visual final deve ser feita após o deployment, com atualização forçada do navegador.


## 2026-12-30 — Correção das logos do cabeçalho e autenticação
- **Cabeçalho Cirurgias CPAM:** mantido o asset `/LOGO-CIRURGIA-CPAM.SVG`; reforçada a conversão monocromática branca com regra CSS final, específica de `#appShell>header.cpam-main-header .header-brand-logo`. A arte vetorial original permanece intacta; o filtro atua na renderização da imagem.
- **Tela de login:** as duas ocorrências do logotipo horizontal (desktop e card mobile) passaram de `/logo-cpam-w.webp` para `/LOGO-CPAM.svg`. Aplicado filtro branco apenas nos elementos de marca sobre fundo verde da autenticação.
- Não foram alteradas dimensões, posicionamento, estrutura do cabeçalho, formulários, navegação ou regras de negócio. O logotipo vertical separado da área de autenticação foi preservado.
- **Commit de código:** `2e3f470`. Validar visualmente em desktop e mobile após o deployment, com atualização forçada do navegador.


### 8.8. Correção transversal — isolamento de visibilidade na navegação (30/12/2026)

**Problema observado:** ao sair de uma tela, seu conteúdo podia continuar visível junto da tela de destino. A navegação central aplicava apenas a classe `hidden`, mas rotas clínicas específicas (notadamente a rota própria do Laudo APAC) também aplicavam `display:block!important` inline. A classe, sozinha, não prevalecia sobre esse estilo inline.

**Alteração aplicada em `assets/app-main.20261216.v6.js`:**
- Na navegação central, todas as seções raiz são ocultadas com `hidden` e `display:none!important`.
- Ao ativar o destino, a seção recebe a remoção de `hidden` e a limpeza da propriedade inline `display`, permitindo que o estilo normal do módulo seja aplicado.
- Os loops de ocultação usados nas rotas clínicas diretas também foram alinhados ao mesmo comportamento, evitando que uma rota especial deixe seções anteriores visíveis.
- Nenhum conteúdo clínico, formulário, dado persistido, permissão, URL ou regra de negócio foi alterado intencionalmente.

**Commits de código:** `e4a203cb5a11475d9da24a8c80f134b39a4f600b` e `1de09ef2d4bd2730accae70d21d386f4bf349e17`.
**Verificação executada:** o bundle completo passou pela validação de sintaxe JavaScript após cada alteração. Ainda é necessária validação funcional no navegador, em especial navegação APAC → Pesquisa de Pacientes, APAC → outros módulos e troca entre módulos comuns, além de retorno pelo histórico.


## 2026-12-30 — Restauração da visibilidade do prontuário e do cadastro de paciente
- **Sintoma:** após a navegação central passar a aplicar `display:none!important` nas seções raiz, as telas de Prontuário e Novo Paciente podiam permanecer ocultas ao serem abertas.
- **Causa:** alguns fluxos ativavam a seção removendo somente a classe `hidden`, sem limpar a propriedade inline `display:none!important` deixada pela navegação anterior.
- **Correção em `assets/app-main.20261216.v6.js`:** antes de abrir Novo Paciente, remover `hidden` e limpar `display` de `secCadastroPaciente`, tanto pela navegação do menu quanto pela rota direta/legada. Antes de restaurar um prontuário, fazer o mesmo em `secHistoricoCirurgias`; na edição, restaurar `secCadastroPaciente`.
- **Preservação:** nenhuma consulta, formulário, campo, dado, permissão ou regra de negócio foi alterada. A mudança atua somente na visibilidade da seção de destino.
- **Validação pendente:** após o deployment, testar Novo Paciente pelo menu e pela URL `/pacientes/novo`; abrir prontuário a partir da Pesquisa de Pacientes; atualizar diretamente uma rota `/pacientes/id/:id`; alternar entre prontuário, Novo Paciente e Pesquisa; testar Voltar/Avançar do navegador.
- **Commit de código:** `15ad82959a21639aa25e4640c0b2955945b5d722`.


## 2026-12-30 — Correção complementar: reabertura sem F5
- **Causa confirmada do Novo Paciente:** a navegação usava `cpamTelasExecutarUmaVez('novoPaciente', ...)`. Esse cache guardava a Promise concluída e, nos cliques seguintes, não executava novamente `abrirCadastroPaciente()`; por isso atualizar a página parecia resolver.
- **Correção:** remover o cache de inicialização única desse fluxo. Cada entrada em Novo Paciente executa a abertura do formulário novamente. A inicialização/consulta de dados não é alterada.
- **Causa complementar do prontuário:** o fluxo comum de abertura removia a classe `hidden`, mas podia manter um `display:none!important` inline aplicado por navegação anterior.
- **Correção:** limpar a propriedade inline `display` na própria função de abertura do cadastro e do prontuário, tanto antes da preparação quanto ao exibir o prontuário carregado. Assim a correção vale para menu, links internos e rotas, não apenas para F5.
- **Commit:** `ea362848692f0b7b14f22c8bde84b5bded2e6c4b`.
- **Validação:** deployment de produção e teste funcional de reentrada sem atualizar a página.
