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

**Situação:** reconhecimento inicial realizado; inventário detalhado ainda pendente.

### Etapa 1 — Inventário estrutural completo

**Objetivo:** produzir um mapa fiel da estrutura existente, sem editar arquivos funcionais.

Investigar:
- Pastas e arquivos, agrupados por responsabilidade.
- Arquivos efetivamente referenciados pelo `index.html`.
- Scripts, folhas de estilo, HTMLs auxiliares e recursos carregados sob demanda.
- Bundles atuais e históricos, com suas referências.
- Configuração de build, publicação e cache, sem modificá-la.

**Entregável:** árvore comentada do repositório, distinguindo arquivos ativos, históricos, auxiliares e ainda não classificados.

### Etapa 2 — Mapa de inicialização, rotas e navegação

**Objetivo:** entender como o sistema inicia e como cada tela é aberta.

Investigar:
- Ponto de entrada e ordem de carregamento dos scripts.
- Inicialização da aplicação e autenticação.
- Mecanismo de rotas e tratamento de URL direta, histórico e retorno.
- Carregamento sob demanda e montagem/desmontagem de telas.
- Eventos globais e dependências da navegação.

**Entregável:** diagrama textual do ciclo de inicialização e tabela de rotas/telas com seus pontos de entrada.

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

**Próxima etapa sugerida: Etapa 1 — Inventário estrutural completo.**

Aguardar solicitação de Artur antes de iniciar. Até lá, não realizar alterações no código funcional, configurações, banco de dados ou publicação.
