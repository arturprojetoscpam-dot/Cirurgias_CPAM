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

