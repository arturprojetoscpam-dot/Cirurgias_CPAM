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

**Próxima etapa sugerida: Etapa 3 — Mapa de JavaScript e estado compartilhado.**

Aguardar solicitação de Artur antes de iniciar. Até lá, não realizar alterações no código funcional, configurações, banco de dados ou publicação.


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
