# Instruções para agentes de IA — Cirurgias_CPAM

Este arquivo contém regras obrigatórias para qualquer agente de IA ou pessoa que faça alterações neste repositório. Leia-o antes de analisar, editar ou publicar código.

## 1. Princípio central

**Primeiro preservar, depois melhorar.**

O sistema é utilizado em um contexto hospitalar e contém dados e fluxos operacionais importantes. Uma alteração só é boa se resolver o pedido sem comprometer o que já funciona.

- Faça somente o que foi solicitado.
- Não aproveite uma tarefa para refatorar, reorganizar ou redesenhar outras áreas.
- Não substitua arquivos inteiros quando uma alteração pequena e localizada for suficiente.
- Não remova funcionalidades, campos, validações, histórico ou dados sem autorização expressa.
- Se houver dúvida sobre uma regra de negócio, pare e pergunte em vez de presumir.

## 2. Antes de alterar o projeto

1. Consulte este arquivo e o contexto da funcionalidade solicitada.
2. Confira a versão atual do arquivo e o estado da branch antes de editar.
3. Identifique os arquivos, funções, componentes e integrações que realmente serão afetados.
4. Entenda as dependências e os fluxos relacionados antes de modificar qualquer trecho.
5. Informe ao solicitante o que pretende alterar, os riscos relevantes e como a mudança será verificada, especialmente quando houver risco para dados, autenticação ou funcionamento geral.

Não trabalhe sobre uma cópia antiga do código nem presuma que o conteúdo de uma conversa anterior ainda corresponde à versão atual do repositório.

### 2.1. Organização obrigatória de novas telas e funcionalidades

- Antes de criar uma tela ou funcionalidade, identificar seu escopo, seus componentes e os arquivos proprietários.
- Manter o CSS específico da tela em arquivo próprio dentro de `styles/`, com nome descritivo (por exemplo, `styles/gestao-uti-calendar.css`); evitar acumular regras locais em blocos genéricos do `index.html`.
- Carregar a folha de estilo no ponto central de entrada, respeitando a ordem da cascata e sem duplicar regras já existentes.
- Escopar seletores pelo identificador ou classe raiz da tela. Não usar seletores globais para corrigir problemas locais.
- Manter a lógica JavaScript, o CSS e a estrutura HTML com responsabilidades claras; não misturar reorganização visual com alteração de regras de negócio.
- Antes de extrair CSS, mapear todas as regras da tela, inclusive blocos adicionados em pontos diferentes do arquivo, breakpoints, impressão, animações e estados.
- Preservar os comportamentos desktop e mobile existentes; testar ambos, além de navegação, permissões, modais e impressão quando forem afetados.
- Registrar no `MAPEAMENTO.md` os arquivos envolvidos, dependências, decisões, riscos e validações pendentes.
- Fazer uma extração por vez, com diff pequeno e reversível. Não remover arquivos históricos ou código sem comprovar que não possuem consumidores.

## 3. Regras de layout e identidade visual

## 3.0. Regra obrigatória de contraste e legibilidade da interface

Esta regra vale para todas as telas, módulos, cards, cabeçalhos, tabelas, botões, menus, avisos, modais e componentes do sistema, tanto em desktop quanto em dispositivos móveis.

- **Todo texto deve apresentar contraste suficiente em relação ao fundo real sobre o qual é renderizado.** Nunca usar texto branco ou muito claro sobre fundo branco/claro, nem texto escuro sobre fundo escuro.
- Para texto comum, buscar contraste mínimo de **4,5:1**; para texto grande (a partir de aproximadamente 18 pt regular ou 14 pt em negrito), mínimo de **3:1**, seguindo WCAG.
- Em cards e cabeçalhos, conferir separadamente título, subtítulo, contadores, rótulos, ícones informativos e estados. Não presumir que a cor herdada do contêiner será legível em todos os elementos.
- Quando um bloco tiver fundo institucional escuro, definir explicitamente texto claro de alto contraste; quando tiver fundo branco ou claro, usar texto escuro. Se classes utilitárias dinâmicas não forem incluídas no CSS compilado, usar uma classe CSS já existente ou estilo explícito e verificável, sem depender de uma classe que não foi gerada.
- Não corrigir contraste alterando apenas a cor do fundo ou apenas a cor da fonte sem conferir o par final efetivamente renderizado.
- Não usar cor como único meio de comunicar situação, alerta ou ação; preservar rótulos/ícones/texto compreensíveis.
- Verificar estados normais, hover, foco, desabilitado e responsividade. Conferir especialmente textos pequenos e secundários, que costumam perder legibilidade.
- Antes de concluir uma alteração visual, revisar os pares texto/fundo dos elementos modificados e confirmar que nenhum texto ficou invisível ou com contraste insuficiente.


A interface deve manter a identidade visual já adotada pelo Cirurgias_CPAM.

- Preserve cores, tipografia, espaçamentos, ícones, bordas, sombras, componentes e padrões de navegação existentes, salvo quando o solicitante pedir uma mudança.
- Não crie uma identidade visual paralela para uma tela isolada.
- Preserve a hierarquia visual e a linguagem dos componentes já existentes.
- Botões, campos, tabelas, cards, modais, menus e cabeçalhos devem manter consistência com o restante do sistema.
- Toda alteração visual deve ser responsiva e considerar telas grandes, tablets e celulares.
- Não altere o comportamento de componentes compartilhados para resolver um problema local sem avaliar o impacto nas demais telas.
- Evite CSS global quando uma classe ou regra limitada ao componente/tela resolver o problema.
- Não duplique estilos nem crie regras conflitantes. Verifique os estilos existentes antes de acrescentar novos.
- Em grades responsivas, respeite a quantidade de colunas e os pontos de quebra pedidos pelo solicitante; não altere a estrutura funcional dos cards.
- Preserve acessibilidade básica: rótulos claros, foco visível, controles utilizáveis por teclado e contraste adequado.

### 3.1 Cabeçalho de seção — padrão visual aprovado

Use como referência visual o cabeçalho da seção **Ambulatório de Gastroenterologia** e replique esse padrão nas demais seções quando houver solicitação de padronização. O cabeçalho da **Programação cirúrgica** foi ajustado e aprovado seguindo exatamente esta linguagem visual.

Estrutura e aparência:
- Um contêiner próprio, branco, com bordas arredondadas, contorno cinza/verde muito suave e sombra discreta. Deve ficar visualmente separado da barra superior global do sistema.
- Na área principal à esquerda, um ícone dentro de um quadrado arredondado verde-claro, com borda suave e ícone verde institucional.
- Ao lado do ícone, organizar em coluna: primeiro uma identificação contextual curta, em caixa alta, fonte pequena, negrito e espaçamento entre letras (ex.: `CPAM · BLOCO CIRÚRGICO` ou `CPAM · ASSISTÊNCIA ESPECIALIZADA`); abaixo, o título da seção em destaque, negrito e cor escura; em seguida, um subtítulo menor em cinza, com descrição objetiva da finalidade da seção.
- Na área direita, manter as ações existentes em uma linha compacta e alinhada à direita em telas maiores. A ação principal pode usar fundo escuro/institucional; ações secundárias, como **Atualizar**, devem usar fundo branco ou claro, borda discreta e ícone.
- Em telas estreitas, permitir que o cabeçalho se reorganize em coluna e que os botões quebrem linha sem causar rolagem horizontal ou sobreposição.

Regras de preservação:
- O cabeçalho de seção não substitui nem altera a barra superior global, a identificação do usuário ou a navegação.
- Preserve os textos funcionais, os eventos `onclick`, as permissões e o comportamento de todos os botões existentes. Não invente ações novas apenas para preencher o layout.
- Aplique a mudança somente ao cabeçalho solicitado. Preserve integralmente os componentes abaixo dele — cards de resumo, indicadores, calendário, filtros, listas, pendências, programação do dia e demais conteúdos — salvo pedido explícito em contrário.
- Use o padrão aprovado como referência de composição e identidade, adaptando apenas o texto contextual, o título, o subtítulo, o ícone e as ações que já pertencem à seção.
- Mantenha espaçamentos, tipografia, cores e comportamento responsivo coerentes com os componentes já existentes no sistema. Evite criar um segundo padrão visual para cabeçalhos equivalentes.

### 3.2. Regra obrigatória para criação e alteração de modais

Antes de criar, editar ou reposicionar qualquer modal, o agente deve ler e aplicar estas regras. Elas valem para todos os módulos, inclusive modais já existentes que estejam sendo corrigidos.

- **O modal deve ficar acima de toda a interface**, especialmente da topbar/cabeçalho global, menu lateral, barras fixas e elementos com `position: sticky` ou `fixed`.
- Não confiar apenas em um `z-index` alto quando o modal estiver dentro de um ancestral que crie contexto de empilhamento (`stacking context`). Sempre avaliar os ancestrais: `transform`, `filter`, `opacity`, `isolation`, `contain`, posicionamento e demais propriedades que possam criar contexto próprio.
- Quando necessário, renderizar/mover o elemento raiz do modal diretamente para `document.body` (portal), preservando seus identificadores, eventos, conteúdo e comportamento.
- Usar camada de sobreposição (`overlay`) cobrindo toda a viewport, com `position: fixed` e limites em todos os lados; o modal deve ter camada superior à topbar e aos demais elementos da aplicação.
- Garantir que o conteúdo permaneça dentro da altura útil da viewport, com rolagem interna quando necessário (`max-height` com unidades de viewport dinâmicas, como `dvh`, e `overflow-y: auto`).
- Em desktop, tablet e celular, o modal deve permanecer centralizado ou adequadamente alinhado, sem ficar encoberto pelo cabeçalho, sem cortes e sem causar rolagem horizontal.
- Ao abrir, conferir foco e acessibilidade: `role="dialog"`, `aria-modal="true"`, título associado, foco inicial adequado e controles utilizáveis por teclado.
- Ao fechar, ocultar o modal sem remover dados ou alterar o fluxo, salvo quando isso fizer parte explícita da regra funcional solicitada.
- Antes de concluir, verificar o `z-index`, a posição real no DOM, os contextos de empilhamento dos ancestrais e o comportamento em telas estreitas. Não considerar resolvido apenas porque o valor de `z-index` é numericamente alto.

**Checklist obrigatório antes de entregar qualquer modal:** (1) topbar não sobrepõe; (2) menu lateral e elementos fixos não sobrepõem; (3) overlay cobre a viewport; (4) conteúdo rola dentro do modal; (5) modal funciona em desktop e mobile; (6) foco e fechamento continuam funcionais.

## 4. PADRÃO OBRIGATÓRIO DE DOCUMENTOS IMPRESSOS

Estas regras se aplicam a todo relatório, ficha, comprovante, agendamento, formulário, laudo, descrição, evolução ou qualquer documento gerado pelo sistema para impressão ou exportação em formato de página.

A identidade visual institucional descrita nesta seção é obrigatória e deve ser aplicada sempre que um agente criar, alterar ou reorganizar um documento impresso. O conteúdo e a estrutura clínica/administrativa específica continuam sendo definidos pela finalidade de cada documento.

### 4.1. Princípio de padronização

- Todos os documentos devem compartilhar a mesma identidade institucional.
- Não criar um cabeçalho diferente para cada módulo ou tipo de documento.
- A padronização visual não autoriza alterar conteúdo clínico, administrativo, campos obrigatórios, regras de negócio ou significado dos dados.
- Reutilizar componentes, estilos e recursos existentes sempre que possível.
- Antes de criar um novo modelo, verificar se já existe um componente ou template de impressão que possa ser reaproveitado.
- Não redesenhar documentos que não fazem parte do pedido.

### 4.2. Cabeçalho institucional obrigatório

O cabeçalho institucional deve ficar dentro de um único card próprio, preferencialmente branco, com bordas arredondadas, contorno discreto e acabamento limpo.

A identificação textual deve ser exatamente:

**COMPLEXO PEDIÁTRICO ARLINDA MARQUES**

**CPAM · BLOCO CIRÚRGICO**

Regras obrigatórias:
- Usar sempre “COMPLEXO PEDIÁTRICO ARLINDA MARQUES” como identificação institucional principal.
- Usar sempre “Bloco Cirúrgico | CPAM” como identificação do setor.
- Não usar “ORIENTAÇÕES”, “ORIENTAÇÕES PARA A CIRURGIA” ou “Cirurgia Geral | Complexo Pediátrico Arlinda Marques” como identificação institucional.
- Não variar esses dois textos entre documentos.
- Manter as logomarcas oficiais dentro do card, quando previstas no modelo institucional: logo CPAM à esquerda e logo SESPB à direita.
- Usar os arquivos oficiais existentes `LOGO-CPAM.svg` e `SESPB.png`, respeitando seus caminhos reais no projeto.
- Não substituir as marcas por imagens encontradas na internet, imagens aproximadas ou versões redesenhadas.
- Preservar integralmente proporção, nitidez e transparência das imagens; usar dimensões proporcionais e `object-fit: contain`.
- Manter a composição horizontal: logo CPAM à esquerda, identificação institucional imediatamente à direita e logo SESPB à direita.
- Alinhar à esquerda os dois textos institucionais; nunca centralizá-los.
- Usar exatamente “CPAM · BLOCO CIRÚRGICO” em negrito como identificação do setor.
- Utilizar o verde institucional como detalhe visual, por exemplo em uma linha superior ou divisória discreta.
- Não colocar o título específico do documento dentro deste card.

### 4.3. Título do documento — sempre abaixo do cabeçalho

Imediatamente abaixo do card institucional deve aparecer o título específico do documento, em uma área separada do cabeçalho.

Exemplos:
- DESCRIÇÃO CIRÚRGICA
- EVOLUÇÃO MÉDICA
- ATESTADO MÉDICO
- AVISO DE CIRURGIA
- RELATÓRIO MÉDICO
- LAUDO MÉDICO

Regras obrigatórias:
- O título deve ficar fora do card institucional, logo abaixo dele.
- Alinhar o título à esquerda.
- Utilizar fonte em negrito, com destaque visual claro e tamanho proporcional à importância do documento.
- Não centralizar o título principal.
- Não misturar o nome do hospital, o nome do setor e o título do documento na mesma linha.
- O texto do título deve refletir o tipo real do documento.
- Subtítulos ou descrições complementares são permitidos abaixo do título, também alinhados à esquerda e com hierarquia tipográfica inferior.

### 4.4. Estrutura dos cards e conteúdo

Usar cards independentes para agrupar informações relacionadas sempre que isso melhorar a leitura.

Características:
- Fundo branco ou tonalidade muito clara.
- Bordas discretas e cantos arredondados.
- Títulos de seção em verde escuro.
- Divisórias finas e discretas.
- Espaçamento interno consistente.
- Hierarquia clara entre título, subtítulo, rótulos e conteúdo.

Regras:
- Não transformar cada campo em um card isolado.
- Agrupar informações relacionadas e evitar excesso de caixas.
- Priorizar economia de espaço sem sacrificar legibilidade.
- Usar listas numeradas quando houver sequência de orientações ou etapas; não impor listas a documentos narrativos ou clínicos.
- Preservar a estrutura própria de cada documento. Uma Descrição Cirúrgica, por exemplo, deve manter sua organização clínica e não deve ser forçada a imitar uma folha de orientações.
- Usar cores de alerta apenas quando houver advertência real e relevante.

### 4.5. Paleta de cores de referência

Utilizar a seguinte paleta como referência visual, mantendo coerência com os recursos já existentes no sistema:

- Verde escuro: `#176B43` — títulos, destaques e elementos institucionais.
- Verde claro: `#EAF2E3` — fundos suaves e informações de apoio.
- Branco: `#FFFFFF` — fundo principal dos cards.
- Cinza claro: `#E5E7EB` — bordas e divisórias.
- Vermelho: `#B83D42` — alertas e advertências relevantes.
- Vermelho claro: `#FCEEEE` — fundo de alertas.

As cores são referências aproximadas extraídas do documento institucional de orientação analisado; não representam um manual oficial de marca. Evitar cores vibrantes, neon, gradientes excessivos ou sombras pesadas.

### 4.6. Tipografia

- Utilizar tipografia legível e consistente, preferencialmente a já adotada pelo projeto; alternativas incluem Inter, Segoe UI ou Arial.
- Nome institucional: destaque e negrito.
- Identificação do setor: tamanho menor, subordinado ao nome institucional.
- Título do documento: destaque e negrito.
- Títulos de seção: negrito, preferencialmente em verde escuro.
- Conteúdo: tamanho confortável para leitura impressa.
- Informações secundárias: podem usar fonte menor, desde que permaneçam legíveis.
- Não reduzir excessivamente a fonte para fazer o conteúdo caber em uma página.

### 4.6.1. Cor das fontes para impressão — regra geral

- **Todo o texto comum do conteúdo dos relatórios e documentos impressos deve ser preto (`#000000`)**, para garantir contraste e facilitar a leitura e a impressão, especialmente em impressoras monocromáticas.
- Esta regra vale para textos corridos, descrições, orientações, dados de pacientes, rótulos de campos, datas, identificadores, observações e demais informações de conteúdo.
- **Exceções:** elementos que fazem parte do cabeçalho institucional, cards e títulos podem preservar as cores e os destaques visuais já definidos para a identidade do documento.
- A exceção não autoriza colorir indiscriminadamente o texto comum do relatório: fora desses elementos de cabeçalho, cards e títulos, usar preto.
- Cores funcionais de alerta podem ser mantidas quando forem realmente necessárias para comunicar risco ou advertência, desde que a informação continue claramente legível também em impressão monocromática.
- Não usar cinzas claros ou tons suaves para textos comuns, pois podem perder contraste na impressão.
- Ao criar ou alterar CSS de impressão, conferir especificamente as regras `color` e garantir que estilos herdados, variáveis ou seletores mais específicos não deixem o texto comum em cinza ou em cores de baixa legibilidade.

### 4.6.2. Espaço mínimo para assinaturas

- Todo relatório ou documento impresso que contenha campo ou linha de assinatura deve reservar espaço físico suficiente para a assinatura manual.
- Como referência mínima, reservar **2,0 cm de altura livre** para cada assinatura, medidos entre a linha de assinatura e qualquer texto, borda ou elemento imediatamente abaixo. Quando o tipo de assinatura ou o documento exigir mais espaço, ampliar essa área.
- A linha deve ter largura adequada ao nome/cargo do assinante e não pode ficar encostada em textos, rodapés, bordas ou outros campos.
- Quando houver mais de uma assinatura, reservar o espaço individualmente para cada uma, mantendo alinhamento e espaçamento consistentes.
- Identificação do profissional, nome, cargo, CRM/registro e data devem ficar posicionados de modo que não ocupem nem reduzam a área livre destinada à assinatura.
- Não reduzir essa área para fazer o relatório caber em uma página; se necessário, permitir que o documento utilize página adicional.
- Conferir na pré-visualização e na impressão que a área reservada permaneça livre, sem cortes ou sobreposição.

### 4.7. Formato de página e impressão

- **A4 é o formato padrão obrigatório** para documentos impressos.
- Configurar o formato por CSS de impressão, preferencialmente com `@page { size: A4; }`.
- Respeitar margens adequadas e a área imprimível.
- Evitar cortes, sobreposições, conteúdo fora da página, páginas em branco e quebras em locais inadequados.
- Se um documento precisar excepcionalmente de outro formato ou orientação, isso deve ser solicitado ou aprovado pelo responsável pelo sistema.
- Não imprimir menus, botões de ação, controles de navegação ou elementos exclusivos da interface.
- Garantir que nomes, datas, identificadores e informações clínicas/administrativas não sejam truncados.
- Não inventar nem omitir dados para preencher espaços.
- Verificar a visualização e a impressão real, incluindo imagens, margens, cabeçalho e quebras de página.

### 4.8. Paginação e documentos com várias páginas

- Quando houver mais de uma página, utilizar paginação no formato “Página X de Y”.
- Manter a identidade institucional nas páginas seguintes, repetindo o cabeçalho ou uma identificação institucional compacta conforme a necessidade e a limitação técnica.
- Evitar que títulos de seção fiquem isolados no final de uma página.
- Evitar dividir cards ou blocos de informação de maneira que prejudique a leitura.
- Não esconder conteúdo para reduzir o número de páginas.
- Não sacrificar legibilidade para forçar o documento a caber em uma única página.

### 4.9. Estrutura conceitual do cabeçalho

Usar a estrutura abaixo como referência conceitual. Adaptar nomes de classes e caminhos à implementação real do projeto:

```html
<header class="print-document-header">
  <div class="print-institution-card">
    <img src="LOGO-CPAM.svg" alt="Logo CPAM"
         class="print-logo print-logo-cpam" />

    <div class="print-institution-name">
      <div>COMPLEXO PEDIÁTRICO ARLINDA MARQUES</div>
      <div>Bloco Cirúrgico | CPAM</div>
    </div>

    <img src="SESPB.png" alt="Logo Secretaria de Estado da Saúde da Paraíba"
         class="print-logo print-logo-sespb" />
  </div>
</header>

<section class="print-document-heading">
  <h1>{{TITULO_DO_DOCUMENTO}}</h1>
  <p>{{SUBTITULO_OPCIONAL}}</p>
</section>
```

O título deve permanecer fora e abaixo do card institucional. Não inverter essa ordem.

### 4.10. Verificação obrigatória antes de concluir

Para toda criação ou alteração de documento impresso:
1. Confirmar o texto institucional exato: “COMPLEXO PEDIÁTRICO ARLINDA MARQUES”.
2. Confirmar o texto do setor exato: “Bloco Cirúrgico | CPAM”.
3. Confirmar que ambos estão dentro do card institucional.
4. Confirmar que o título específico está fora do card e imediatamente abaixo dele.
5. Confirmar alinhamento à esquerda do título.
6. Conferir logomarcas oficiais, proporções e caminhos.
7. Conferir cores, tipografia, espaçamentos, margens e tamanho de página.
8. Conferir pré-visualização, quebras de página, paginação e legibilidade em A4.
9. Confirmar que os dados, campos, conteúdo clínico e regras funcionais originais foram preservados.
10. Revisar o diff para garantir que somente o escopo solicitado foi alterado.

Se não for possível visualizar ou testar a impressão, declarar explicitamente essa limitação. Nunca afirmar que a impressão foi validada sem executar a verificação.
 
## 5. Segurança e dados

- Nunca exponha chaves, tokens, senhas, cookies, segredos ou credenciais em código público, logs, documentação ou mensagens.
- Não coloque credenciais reais em arquivos do repositório.
- Não enfraqueça autenticação, autorização ou políticas de Row Level Security (RLS).
- Não altere tabelas, colunas, funções, triggers, políticas RLS, dados existentes ou migrations sem autorização explícita.
- Não execute operações destrutivas, importações, exclusões em massa ou redefinições de dados sem aprovação expressa e plano de reversão.
- Preserve o isolamento de dados por usuário/perfil e as permissões já implementadas.
- Trate dados de pacientes como informações sensíveis: use apenas o mínimo necessário e não os reproduza em exemplos, logs ou testes públicos.
- Não altere integrações com Supabase, VITAI ou outros serviços externos fora do escopo solicitado.
- Nunca grave automaticamente dados retornados por uma integração sem respeitar as confirmações e regras do fluxo existente.

## 6. Regras de negócio e integridade funcional

### 6.1. Regulação de Cirurgias — orientações, OPME, local e turno

Estas regras são obrigatórias para a criação e edição de registros na Regulação de Cirurgias e para a transmissão das informações ao Bloco Cirúrgico.

**Orientações do procedimento**
- As orientações devem ser consultadas e carregadas dinamicamente do banco de dados conforme o procedimento selecionado.
- Exemplo: ao selecionar Endoscopia, buscar no banco a orientação cadastrada para Endoscopia.
- Não escrever orientações fixas no formulário nem reutilizar orientação de outro procedimento.
- Se não houver orientação cadastrada para o procedimento, informar claramente que não existe orientação cadastrada; nunca inventar ou presumir um texto.

**OPME — resposta obrigatória**
- O usuário deve responder obrigatoriamente se a cirurgia terá OPME: **Sim** ou **Não**.
- Não permitir salvar o registro enquanto essa pergunta não tiver sido respondida.
- Quando a resposta for **Sim**, exibir um campo de descrição dos materiais necessários, seguindo o padrão visual do campo de Observações.
- Com OPME = **Sim**, a descrição dos materiais também é obrigatória; não permitir salvar uma resposta afirmativa sem especificação.
- Quando a resposta for **Não**, ocultar o campo de descrição e registrar explicitamente que a cirurgia não terá OPME.
- Ao alterar de **Sim** para **Não**, não manter uma descrição antiga como se ainda fosse válida; garantir que o dado persistido represente a resposta atual.

**Local da cirurgia — opcional**
- A Regulação pode informar o local onde a cirurgia será realizada, quando souber.
- O preenchimento não é obrigatório e a ausência do local não pode bloquear o salvamento.
- Não presumir nem preencher automaticamente um local sem informação confirmada.

**Turno — opcional**
- A Regulação pode informar o turno da cirurgia, quando souber.
- O preenchimento não é obrigatório e a ausência do turno não pode bloquear o salvamento.
- Não presumir nem preencher automaticamente um turno sem informação confirmada.

**Integração com o Bloco Cirúrgico**
- As orientações vinculadas ao procedimento, a resposta sobre OPME, a descrição dos materiais (quando aplicável), o local e o turno devem acompanhar o registro e ficar disponíveis para consulta pelo Bloco Cirúrgico.
- Preservar essas informações durante visualização, edição, programação e impressão, nos locais em que forem pertinentes.
- Não transformar os campos opcionais de local e turno em obrigatórios em etapas posteriores sem autorização expressa.
- Validar tanto a interface quanto as regras de gravação no banco; validação apenas visual não é suficiente para garantir a integridade dos dados.


- Não presuma regras clínicas, administrativas ou de regulação.
- Preserve o histórico de pacientes e ocorrências cirúrgicas.
- Não confunda dados do paciente com dados específicos de cada cirurgia ou agendamento.
- Preserve validações, permissões por perfil, estados, cancelamentos, auditoria e rastreabilidade.
- Não altere quem pode criar, confirmar, remarcar, cancelar ou editar um agendamento sem autorização expressa.
- Antes de mudar consultas ou gravações no banco, entenda os relacionamentos e o impacto sobre registros existentes.
- Em caso de conflito entre uma melhoria visual e o fluxo operacional, preserve o fluxo operacional.


### 6.2. Classificação dos procedimentos cirúrgicos e obrigatoriedade da regulação

O Cirurgias_CPAM deve utilizar **somente três modalidades de procedimento**: **Eletiva**, **Urgência** e **Emergência**. A modalidade identifica a natureza/prioridade do procedimento, e não a origem ou a situação de internação do paciente. Não criar categorias adicionais como “internado”, “hospitalar”, “SISREG” ou equivalentes para substituir essas três modalidades.

- **Eletiva:** todo procedimento classificado como eletivo deve obrigatoriamente passar pelo fluxo de **Regulação de Cirurgias** antes de seguir para a programação/realização. Não permitir que um procedimento eletivo seja tratado como cadastro direto, fora da regulação. A demanda pode ter origem no próprio hospital, ambulatório ou outra unidade; essa origem não elimina a obrigatoriedade da regulação.
- **Urgência:** pode ser cadastrada diretamente no fluxo do hospital, sem exigir passagem pela Regulação de Cirurgias eletivas.
- **Emergência:** pode ser cadastrada diretamente no fluxo do hospital, sem exigir passagem pela Regulação de Cirurgias eletivas.

A condição de paciente internado, proveniente do ambulatório ou admitido pela emergência **não determina, por si só, a modalidade**. Um paciente internado pode ter procedimento eletivo, de urgência ou de emergência; se o procedimento for eletivo, a regulação continua obrigatória.

As três modalidades devem integrar a mesma gestão do Bloco Cirúrgico e o prontuário único do paciente. A ausência de vínculo com SISREG/regulação não pode ser usada como motivo para rejeitar ou classificar incorretamente procedimentos de urgência e emergência. Da mesma forma, a origem hospitalar de uma demanda não autoriza dispensar a regulação de um procedimento eletivo.

Toda tela, formulário, validação, relatório, consulta e alteração futura que envolva classificação ou fluxo cirúrgico deve respeitar esta regra. Não alterar fluxos existentes automaticamente apenas por incluir esta orientação documental; mudanças funcionais exigem solicitação e análise próprias.

## 7. Cuidados especiais com arquivos e alterações de código

- Faça mudanças pequenas, isoladas e fáceis de revisar.
- Em arquivos grandes, especialmente no `index.html`, nunca faça substituições textuais amplas ou baseadas em trechos genéricos.
- Localize uma âncora única, confira o contexto antes e depois da alteração e confirme que o trecho correto foi modificado.
- Tenha cuidado especial com strings de HTML, templates de impressão, crases, aspas, chaves, tags `<script>` e blocos de CSS/JavaScript.
- Não insira CSS dentro de strings HTML/JavaScript ou templates de impressão por engano.
- Preserve a estrutura e a ordem de carregamento dos scripts.
- Não introduza frameworks, bibliotecas, dependências ou ferramentas de build sem necessidade e autorização.
- Não presuma que o projeto usa npm, Vite ou outro processo de build: confira os arquivos e a configuração atuais antes de escolher como testar.
- Não altere arquivos de configuração de deploy ou rotas sem necessidade comprovada.

## 7.1. Regra obrigatória de organização para novas telas, módulos e funcionalidades

Esta regra vale sempre que uma tela, módulo, fluxo ou funcionalidade for criado ou ampliado. A organização deve ser planejada desde o primeiro commit, seguindo a arquitetura existente e evitando aumentar o acoplamento do `index.html`.

### Antes de implementar
- Identificar a tela/módulo responsável, o ponto de entrada, a rota, as permissões, os dados utilizados e as dependências compartilhadas.
- Procurar componentes, funções, estilos e fluxos existentes que possam ser reutilizados. Reutilizar somente quando os contratos e comportamentos forem realmente equivalentes; não forçar uma abstração genérica.
- Definir o limite do módulo e registrar quais interfaces ele oferece e quais serviços globais consome (sessão, usuário, permissões, paciente atual, navegação, notificações e cliente Supabase, quando aplicável).
- Informar os arquivos que serão criados/alterados e como a funcionalidade será validada antes de iniciar mudanças de maior risco.

### Organização obrigatória dos arquivos
- **HTML/estrutura:** manter a tela integrada ao shell e ao mecanismo de navegação já existentes. No `index.html`, adicionar somente a estrutura indispensável quando esse for o padrão atual; não concentrar ali grandes blocos de lógica ou estilos novos.
- **CSS:** colocar estilos próprios em arquivo separado dentro de `styles/`, com nome descritivo por módulo e responsabilidade. Escopar seletores à raiz identificável da tela/componente. Não criar regras globais para resolver problemas locais. Manter a ordem de cascata e o mecanismo de carregamento já adotados.
- **JavaScript:** funcionalidades com lógica própria relevante devem ficar em módulo/arquivo JavaScript separado, seguindo o padrão de carregamento já utilizado pelo projeto. Evitar novos blocos inline extensos no `index.html`. Se uma função global for necessária para compatibilidade com HTML ou módulos existentes, manter uma interface pequena, com nome prefixado `cpam` ou do módulo, e documentar seus consumidores.
- **Recursos:** manter imagens, modelos e arquivos auxiliares em locais coerentes com os recursos equivalentes já existentes. Não criar duplicatas de logos, bibliotecas ou modelos sem necessidade comprovada.
- **Configuração e dependências:** não introduzir framework, biblioteca, ferramenta de build ou nova convenção de pastas por iniciativa própria. Se uma nova estrutura for necessária, mapear o impacto e obter aprovação antes.

### Limites e contratos
- Uma tela deve ser dona de seus estilos e estado local. Compartilhar estado ou CSS somente quando houver necessidade funcional comprovada e contrato explícito.
- Não criar ou ampliar variáveis globais genéricas. Quando o compartilhamento for inevitável, usar namespace claro, documentar quem fornece/consome e preservar compatibilidade.
- Rotas, permissões, inicialização de dados e carregamento sob demanda devem permanecer explícitos. Ocultar um item de menu não substitui a validação de acesso no fluxo de navegação e no backend.
- Preservar contratos existentes de eventos, `postMessage`, funções chamadas por HTML, payloads, RPCs, Edge Functions e integração com VITAI/SISREG. Não renomear nem alterar contratos sem rastrear todos os consumidores.
- Separar organização técnica de mudança funcional: não alterar regras clínicas, administrativas, validações, persistência ou permissões como efeito colateral de uma extração.
- Não mover, renomear ou excluir arquivos históricos, bundles, rotas, tabelas ou migrations sem inventário de referências, avaliação de impacto e autorização expressa.

### Documentação e validação
- Atualizar `MAPEAMENTO.md` ao criar uma tela ou funcionalidade relevante, registrando objetivo, rota/ponto de entrada, arquivos proprietários, dependências, contratos, permissões, carregamento, testes e riscos.
- Atualizar `AGENTS.md` somente quando surgir uma regra duradoura e reutilizável; não transformar o arquivo de regras em diário de implementação. O histórico e a fila de melhorias pertencem ao `MAPEAMENTO.md`.
- Antes de concluir, verificar carregamento direto da rota, navegação interna, Voltar/Avançar e atualização da página; permissões por perfil; estados de carregamento/erro/vazio; contexto do paciente; salvamento e reabertura quando aplicável; telas vizinhas; desktop e mobile; impressão quando aplicável.
- Verificar sintaxe, referências, ordem de carregamento e testes/build disponíveis. Distinguir claramente análise estática, testes executados e validação manual do responsável.
- Entregar uma tela/módulo por vez, com diff pequeno e reversível. Após publicar, aguardar validação manual antes de iniciar a próxima reorganização.

**Regra de decisão:** toda funcionalidade nova deve nascer organizada e isolada dentro dos limites possíveis da arquitetura atual. Melhorias estruturais em áreas antigas devem ocorrer de forma incremental, com mapeamento e autorização próprios; esta regra não autoriza uma migração tecnológica nem uma refatoração geral.

## 8. Testes e critérios para considerar uma alteração concluída

Um commit realizado com sucesso não comprova que o sistema está funcionando.

Antes de considerar uma alteração concluída:
1. Revise o diff e confirme que somente os arquivos esperados foram alterados.
2. Verifique sintaxe e estrutura dos trechos modificados.
3. Confira se o sistema abre e inicializa sem erros fatais.
4. Verifique o fluxo principal afetado e ao menos os caminhos adjacentes com risco de regressão.
5. Para mudanças de layout, confira telas grandes e pequenas.
6. Para documentos, confira a pré-visualização e a impressão em A4, incluindo cabeçalho, imagens e quebras de página.
7. Para mudanças de banco ou integração, verifique os fluxos de leitura e gravação autorizados sem expor dados sensíveis.
8. Confira o resultado do deploy quando houver publicação.

Se não houver ambiente ou ferramenta para executar um teste, informe claramente o que foi e o que não foi verificado. Nunca diga que testou algo que não executou.

**Não publique em produção uma alteração de alto risco sem validação suficiente e sem comunicar a limitação ao responsável.** Se a validação não for possível, explique o risco e solicite orientação antes de prosseguir.

## 9. Commits, publicação e recuperação

- Use mensagens de commit claras e relacionadas ao escopo real.
- Não misture correções independentes no mesmo commit sem necessidade.
- Confira a branch e o commit de destino antes de publicar.
- Após o commit, confira o estado do deploy e diferencie commit aceito, build concluído e aplicação efetivamente validada.
- Não declare que a publicação está funcionando apenas porque o GitHub recebeu o commit.
- Se uma alteração causar falha, priorize restaurar a última versão comprovadamente funcional antes de tentar novas melhorias.
- Ao reverter, preserve alterações válidas de outras funcionalidades e explique exatamente o que foi restaurado.

## 10. Comunicação com o responsável pelo sistema

Ao apresentar uma alteração, informe de forma objetiva:
- O que foi alterado.
- Quais arquivos foram modificados.
- O que permaneceu intocado.
- Quais testes foram executados e seus resultados.
- O que não foi possível testar.
- O commit e o estado do deploy, quando aplicável.

Não esconda erros, limitações ou incertezas. Se o pedido puder afetar dados, segurança, autenticação, impressão institucional ou disponibilidade do sistema, esclareça o risco antes de agir.

---

## 11. Solicitação e controle de biópsias

Estas regras se aplicam à resposta de cirurgia, à solicitação de material para anatomopatológico e ao acompanhamento operacional da biópsia.

### Solicitação na resposta da cirurgia
- Na resposta/registro da cirurgia, perguntar se houve retirada de peça para biópsia.
- Quando a resposta for **Sim**, exigir a descrição livre da peça retirada e a seleção do laboratório de destino.
- Laboratórios permitidos:
  - **CEDC - CENTRO ESPECIALIZADO DE DIAGNÓSTICO DO CÂNCER**
  - **CEDAPP - Laboratório CEDAPP**
  - **Particular** — exigir o nome completo do laboratório em campo próprio e salvar em `cpam_biopsias.laboratorio_nome`. No Controle de Biópsias, identificar esse destino em azul.
- Para laboratório Particular, manter o registro do envio e as pendências documentais, mas não presumir recebimento pelo SAME nem habilitar automaticamente uma etapa de entrega CEDAPP; qualquer fluxo de recebimento específico depende de definição do responsável.
- A solicitação deve ficar vinculada ao UUID da cirurgia e ao paciente de origem. Manter um registro por cirurgia; se houver mais de uma peça/material, descrever todas no campo de texto livre, preservando a informação completa.
- Não criar solicitação quando a resposta for Não ou não informada.
- Uma solicitação já existente não pode ser apagada ao editar a cirurgia. Depois do envio, a peça e o laboratório ficam bloqueados para edição.
- Preservar os campos antigos de biópsia existentes em `public.cirurgias`; não sobrescrever nem migrar automaticamente os dados legados sem autorização e mapeamento confirmado.

### Controle e etapas
- Manter um registro próprio em `public.cpam_biopsias`, separado dos campos históricos da tabela de cirurgias.
- Registrar automaticamente a etapa **Solicitado pelo Bloco**, com data/hora e usuário responsável, no momento em que a solicitação é criada.
- A equipe do Bloco registra a etapa **Enviado para o laboratório**, também com data/hora e usuário responsável.
- Para o laboratório **CEDC**, a etapa final é **Entregue pelo SAME**. Somente usuários com a permissão individual SAME podem confirmar essa entrega. O SAME pode registrar a entrega mesmo quando o envio ao laboratório não tiver sido lançado pelo Bloco; nesse caso, o sistema deve preservar a ausência do registro de envio e sinalizar essa ocorrência no histórico.
- Para o laboratório **CEDAPP**, a etapa final é **Entregue pelo Bloco**. O Bloco registra a entrega depois do envio.
- Para o laboratório **CEDAPP**, o Bloco só pode registrar a entrega depois do envio. O SAME nunca confirma entregas do CEDAPP.
- Preservar o histórico das etapas e seus responsáveis. Não excluir solicitações concluídas.

### Pendências de documentos
- O Bloco pode marcar uma solicitação com **Pendência documental**, informando obrigatoriamente qual documento está faltando.
- A pendência deve aparecer na área **Pendências de documentos** dentro de **Pendências (Bloco)** e também no **Controle de Biópsias**.
- O Bloco pode regularizar/encerrar a pendência; registrar data/hora e usuário da regularização, preservando a descrição anterior para histórico.
- Pendência documental é independente das etapas de envio e entrega; não alterar automaticamente o status de envio ou entrega por causa dela.

### Permissões e segurança
- O acesso ao Controle de Biópsias é controlado pelo módulo individual `menu:biopsias`.
- O acesso de SAME é liberado pelo administrador por meio da capacidade individual `role:same` e do módulo `menu:biopsias`. Não adicionar o perfil SAME ao conjunto de perfis-base nem alterar a restrição de valores de `user_profiles.role`.
- O SAME pode consultar o controle e confirmar exclusivamente a entrega de biópsias CEDC ainda não recebidas, independentemente de existir lançamento prévio do envio. A permissão deve existir no banco, além da interface; a falta do lançamento de envio não pode bloquear uma entrega real.
- Bloco, Coordenação e Administração podem atualizar as etapas operacionais conforme as regras acima.
- O histórico do Controle de Biópsias deve oferecer ao Bloco uma ação explícita **Editar biópsia**. Antes do envio, o Bloco pode corrigir a peça retirada e o laboratório; depois do envio, esses dois campos permanecem bloqueados para preservar a rastreabilidade.
- O Bloco pode registrar e atualizar uma **Observação do Bloco** livre no histórico, inclusive depois do envio, sem alterar as etapas já concluídas.
- Para biópsias CEDC, a ação do SAME deve ser identificável como **Recebimento do SAME**. O formulário exige data/hora do recebimento e documento comprobatório (PDF, DOC ou DOCX, até 15 MB); o responsável é identificado automaticamente pela conta autenticada. A observação do SAME é opcional.
- O documento comprobatório do SAME deve ficar em bucket privado do Supabase Storage. Somente usuários autorizados do SAME podem anexá-lo e confirmar o recebimento; Bloco, Coordenação e Administração autorizados podem consultar/abrir o documento. Não criar links públicos.
- O banco deve preservar `entregue_same_em`, `entregue_same_por` e `entregue_same_por_nome`, além do caminho privado do documento e da observação do SAME. O SAME não pode alterar dados da solicitação, peça, laboratório, envio ou observação do Bloco.
- Manter RLS ativo, sem política de exclusão para solicitações de biópsia.
- Não criar consultas automáticas recorrentes ou polling para atualizar o controle. A atualização ocorre ao abrir a tela ou por ação explícita do usuário.

### Documentos de orientação na tela Cirurgias do Dia
- A ação **Orientações da biópsia**, no menu Opções de cada cirurgia registrada diretamente, deve consultar a solicitação vinculada ao UUID da cirurgia em `public.cpam_biopsias`. Não usar apenas o indicador visual da lista como prova da existência da solicitação.
- Se não existir solicitação vinculada, fechar a janela de preparação e informar claramente que a cirurgia não possui biópsia registrada; não deixar uma página em branco nem apresentar erro genérico.
- Para laboratório **CEDC**, abrir `/orientacoes-biopsia-cedc.html`; para **CEDAPP**, abrir `/orientacoes-biopsia-cedapp.html`. Preservar os modelos e o fluxo de preenchimento existentes.
- Para laboratório **PARTICULAR**, gerar comprovante próprio com logotipo do CPAM e somente os dados necessários: paciente, prontuário quando disponível, data do procedimento, peça retirada e nome do laboratório em destaque, acompanhado da identificação **(PARTICULAR)**. Não reutilizar o texto de orientação do CEDC ou CEDAPP.
- A janela de impressão deve mostrar estado de preparação enquanto os dados são consultados. Em falhas de consulta ou dados obrigatórios ausentes, fechar a janela e apresentar mensagem objetiva no sistema.
- Na lista de Cirurgias do Dia, o acionador **Opções** deve usar ícone vertical de reticências, manter os mesmos itens, permissões e ações existentes e funcionar em desktop e dispositivos móveis.

### Validação obrigatória do fluxo de biópsias
1. Registrar uma cirurgia com biópsia e confirmar que peça, laboratório, paciente e cirurgia aparecem vinculados no Controle de Biópsias.
2. Confirmar que a solicitação registra data/hora e responsável automaticamente.
3. Registrar o envio pelo Bloco e confirmar data/hora e responsável.
4. Para CEDC, confirmar que somente o SAME autorizado consegue registrar a entrega; o Bloco não deve concluir essa etapa.
5. Para CEDAPP, confirmar que somente o Bloco consegue registrar a entrega; o SAME não deve concluir essa etapa.
6. Confirmar que não é possível entregar antes do envio nem alterar peça/laboratório depois do envio.
7. Marcar uma pendência documental, verificar sua aparição em Pendências (Bloco) e no Controle de Biópsias, e depois regularizá-la sem apagar o histórico.
8. Confirmar que o SAME não consegue alterar solicitação, peça, laboratório, envio ou pendências documentais.
9. Confirmar que não existe exclusão de solicitações concluídas nem polling automático.
10. Confirmar que o Bloco consegue editar a peça e o laboratório somente antes do envio e registrar observação livre em qualquer etapa.
11. Confirmar que o SAME consegue registrar o recebimento CEDC mesmo sem lançamento prévio do envio, com data/hora, responsável autenticado e documento obrigatório em armazenamento privado; o histórico deve sinalizar a ausência do registro de envio sem inventar essa etapa. Bloco e Coordenação conseguem consultar o documento, mas não alterar a confirmação do SAME.

## Regra obrigatória para datas de nascimento e datas civis

Esta regra vale para todo o sistema, em qualquer módulo, tela, relatório, impressão, integração ou rotina que leia, grave, exiba, filtre ou calcule informações a partir de datas de nascimento ou outras datas civis.

- **Nunca interpretar uma data no formato brasileiro `DD/MM/AAAA` diretamente com `new Date(texto)` ou `Date.parse(texto)`.** O comportamento varia entre navegadores e pode inverter dia/mês ou produzir uma data inválida, especialmente quando o dia é maior que 12.
- Identificar explicitamente o formato recebido antes de converter. Para `DD/MM/AAAA`, separar dia, mês e ano; para `AAAA-MM-DD`, separar ano, mês e dia. Não depender da interpretação automática do navegador.
- Validar a data após a conversão: dia, mês e ano resultantes devem corresponder exatamente aos componentes recebidos. Rejeitar datas impossíveis, como 31/02, sem substituí-las silenciosamente por outra data.
- Evitar deslocamentos de um dia causados por fuso horário. Para datas sem horário (como nascimento), tratar o valor como data civil, não como instante UTC. Ao criar objetos Date para formatação/cálculo local, usar uma estratégia que preserve o dia (por exemplo, horário local ao meio-dia) e conferir o resultado.
- Usar a mesma função de interpretação validada para formatação, cálculo de idade, ordenação e filtros relacionados; não manter parsers diferentes para a mesma informação em módulos distintos.
- Calcular idade a partir dos componentes válidos da data de nascimento e da data de referência local, considerando se o aniversário já ocorreu no ano de referência.
- Não sobrescrever nem limpar uma data válida no banco apenas porque a interface não conseguiu interpretá-la. Antes de corrigir qualquer dado, distinguir falha de exibição/conversão de ausência real no banco.
- Ao migrar ou normalizar datas existentes, preservar o valor original, verificar amostras com dias acima de 12 e conferir que a data exibida continua igual à data cadastrada. Não executar atualização em massa sem validação e autorização.
- Testar obrigatoriamente datas brasileiras com dia acima de 12, datas ambíguas com dia até 12, anos bissextos, virada de mês/ano e datas inválidas. Conferir tanto a data exibida quanto a idade calculada.

## Regra de ouro

**Preservar o que funciona, alterar somente o necessário e validar antes de publicar.**

## 8. Orientações de preparo e dados da Regulação

- As orientações de preparo devem ser mantidas no cadastro central do Supabase, na tabela `public.orientacoes_preparo_procedimentos`, vinculadas ao código do procedimento do catálogo `public.procedimentos`.
- Ao selecionar um procedimento na tela **Regular Cirurgia**, o sistema deve consultar o cadastro e carregar automaticamente o texto ativo correspondente.
- Nunca reutilizar o preparo de outro procedimento. Se não houver orientação cadastrada, informar claramente que não existe preparo cadastrado e deixar o campo sem texto automático.
- Somente perfis **Administrador** e **Coordenação** podem criar ou atualizar orientações. Os demais perfis autenticados podem consultar as orientações para a Regulação.
- O texto carregado no agendamento deve ser salvo como cópia daquele atendimento em `agendamentos_eletivos.orientacoes_preparo`, preservando o conteúdo encaminhado ao Bloco mesmo que o cadastro central seja atualizado posteriormente.
- A pergunta **OPME necessária?** é obrigatória na Regulação e deve aceitar somente **Sim** ou **Não**. Quando a resposta for **Sim**, a descrição dos materiais/equipamentos é obrigatória. Quando for **Não**, a descrição deve ficar vazia e ser gravada como `NULL`.
- A validação de OPME deve existir tanto na interface quanto na função de banco `public.regulacao_agendamento_criar` / `private.regulacao_agendamento_criar`; não confiar somente na validação do navegador.
- **Turno** e **local da cirurgia** são opcionais na Regulação. Não preencher valores presumidos nem impedir o salvamento quando estiverem vazios. A programação específica da equipe Gastro continua respeitando a agenda configurada para o profissional.
- O Bloco Cirúrgico deve receber e visualizar as orientações, a resposta de OPME e sua descrição, além do turno e local quando definidos. Não remover esses campos das consultas, telas, histórico ou impressões relacionadas ao agendamento.

## 4.11. Laudos clínicos baseados em formulário oficial/original (AIH, APAC e documentos equivalentes)

Estas regras são obrigatórias para qualquer laudo cujo modelo oficial, formulário de origem ou arquivo HTML/PDF tenha sido fornecido pelo responsável pelo sistema.

### Fidelidade absoluta ao modelo
- Quando o responsável confirmar expressamente que o formulário fornecido possui somente uma página, ajustar a paginação para `pg. 1/1`; não solicitar nem presumir uma segunda página. Para o Laudo APAC deste projeto, foi confirmado que o formulário tem uma página e que a imagem do cabeçalho é `suscruz.png`.
- O arquivo original fornecido é a fonte visual e estrutural de verdade. A tela de preenchimento deve reproduzir o formulário original, permitindo digitação diretamente nos campos correspondentes.
- A impressão/PDF deve reproduzir o mesmo formulário original, com a mesma geometria, proporções, cabeçalho oficial, logomarcas, cores, bordas, tipografia, rótulos, numeração, campos, opções, caixas de seleção, pentes de dígitos e paginação.
- Não redesenhar, simplificar, modernizar, substituir ou adaptar o formulário para o padrão de cabeçalho institucional CPAM quando isso descaracterizar o modelo oficial. A regra de fidelidade ao formulário original prevalece para esses documentos específicos.
- Não trocar logomarcas, títulos, identificação SUS, nomes oficiais ou conteúdo fixo que faça parte do formulário de origem.
- Isolar o CSS original do restante da aplicação para evitar conflitos, sem alterar a aparência interna do formulário.
- Preservar todas as páginas e a paginação existentes no arquivo de origem. Não presumir que um modelo com indicação “pg. 1/2” está completo se o arquivo recebido não contiver a segunda página; nesse caso, registrar a limitação e solicitar a página ausente antes de afirmar que o documento está completo.
- O formulário precisa funcionar na tela e na impressão. Eventos, caixas de seleção, campos de dígitos, valores preenchidos, áreas de texto e demais controles devem continuar funcionais após carregamento, salvamento, reabertura e impressão.

### Preenchimento e dados do paciente
- Preencher automaticamente somente os campos para os quais exista dado confiável no cadastro do paciente ou em fonte explicitamente autorizada.
- Não inferir raça/cor, etnia, responsável, telefones de terceiros, códigos IBGE, UF, dados clínicos, CID, procedimento, quantidades, profissionais, autorização ou qualquer outro dado ausente.
- Separar os dados permanentes do paciente dos dados próprios de cada solicitação/procedimento.
- Manter os campos fixos institucionais apenas quando seus valores tiverem sido confirmados pelo responsável pelo sistema.
- Não preencher automaticamente campos clínicos ou de autorização com exemplos, valores fictícios ou conteúdo demonstrativo do modelo original.

### Ciclo de vida do documento
- A criação inicia um documento em estado **rascunho**.
- O usuário com permissão de edição pode abrir, preencher, salvar e reabrir um rascunho.
- Ao salvar um rascunho, persistir os dados, retornar automaticamente à listagem de rascunhos e documentos finalizados e apresentar um modal institucional de confirmação. Não deixar o usuário no formulário após o salvamento.
- A exclusão é permitida somente para documentos em estado **rascunho**, mediante modal explícito de confirmação.
- A ação de excluir rascunho deve estar visível somente nos itens em rascunho e para perfis com permissão de edição.
- Documentos finalizados são imutáveis: não podem ser editados, sobrescritos, rebaixados para rascunho ou excluídos, nem pela interface nem por chamadas diretas ao banco.
- Qualquer correção posterior à finalização deve ser registrada como **adendo**, preservando integralmente o documento original e mantendo autoria e data/hora do adendo.
- A interface deve exibir claramente o estado RASCUNHO ou FINALIZADO e preservar a listagem/histórico por paciente.

### Segurança, autorização e auditoria
- A regra não pode existir apenas no frontend. Aplicar e testar permissões, RLS e, quando necessário, restrições no banco que impeçam exclusão/alteração indevida de documentos finalizados.
- Restringir leitura e escrita aos pacientes e perfis autorizados conforme o modelo de permissões já adotado no módulo.
- Nunca confiar somente no identificador enviado pelo navegador; validar paciente, estado do documento e permissão no banco em cada operação.
- Registrar autor da criação, última atualização, finalização e adendos, com datas/horários.
- Não reutilizar o registro de AIH para armazenar APAC nem misturar os históricos. Cada tipo de documento deve manter identificação e persistência próprias, salvo decisão explícita em contrário.

### Modais e retorno à listagem
- Usar modal institucional do sistema, e não alertas nativos do navegador, para confirmar salvamento, finalização e exclusão.
- Após salvar rascunho, atualizar a listagem e exibir a confirmação de sucesso.
- Antes de excluir rascunho, solicitar confirmação explícita; após a exclusão, atualizar a listagem e confirmar o resultado.
- Erros de persistência devem ser apresentados sem apagar o conteúdo que o usuário ainda não conseguiu salvar.

### Verificação obrigatória
1. Comparar a tela com o arquivo original, incluindo todos os campos e todas as páginas recebidas.
2. Testar digitação, seleção, caixas de dígitos, salvamento e reabertura de rascunho.
3. Testar impressão/PDF e confirmar que os valores aparecem sobre o formulário original.
4. Confirmar que o botão de exclusão só aparece para rascunhos e perfis autorizados.
5. Tentar excluir documento finalizado pela interface e diretamente no banco; ambas as tentativas devem ser bloqueadas.
6. Confirmar que a finalização bloqueia edição e que o adendo não altera o original.
7. Confirmar modal e retorno automático à listagem após salvar rascunho.
8. Se a validação visual real não for possível, declarar explicitamente a limitação; nunca afirmar teste visual ou de impressão que não foi executado.


## 14. Histórico de biópsias e entrega do SAME

- A edição operacional da biópsia pertence exclusivamente à aba **Histórico de biópsias** dentro do prontuário do paciente. O módulo **Controle de Biópsias** não deve manter um formulário de edição paralelo; sua ação de edição deve abrir o prontuário do paciente diretamente nessa aba.
- Antes do envio ao laboratório, Bloco/Coordenação/Admin podem editar a peça retirada e o laboratório de destino. Depois do envio, esses dois campos ficam bloqueados para preservar a rastreabilidade. A observação do Bloco permanece editável pelo prontuário.
- O SAME registra a entrega pelo **Controle de Biópsias**, para biópsias CEDC ainda não recebidas, mesmo que o Bloco não tenha lançado previamente o envio. O formulário deve exigir data/hora, destinatário (pessoa a quem a peça foi entregue) e documento PDF/DOC/DOCX; a observação é livre e opcional. Quando não houver registro de envio, o sistema deve registrar automaticamente essa ressalva no histórico/observação, sem preencher falsamente a data de envio. O sistema registra separadamente o usuário autenticado que realizou o lançamento. Não ampliar a leitura da tabela `pacientes` para o SAME apenas para permitir esse fluxo.
- O documento comprobatório deve permanecer em bucket privado e ser aberto somente por URL assinada temporária. Não expor links públicos.
- O banco deve validar o escopo de atualização do SAME sem bloquear os campos próprios do recebimento; os campos de auditoria e destinatário devem ser imutáveis para Bloco após a confirmação.
- Ao abrir o prontuário a partir do Controle de Biópsias, selecionar automaticamente a aba Histórico de biópsias.

## 15. Catálogo CID-10 — regra obrigatória

- O catálogo CID-10 deve ser mantido localmente no Supabase, com pesquisa por código ou descrição e índices adequados. Não consultar a API da OMS nem outro serviço externo durante a digitação ou o uso normal do sistema.
- O CID é opcional. Nunca bloquear cadastro, regulação, registro ou finalização por ausência de CID, salvo solicitação expressa futura.
- O CID selecionado em uma cirurgia pertence exclusivamente àquela cirurgia; não herdar automaticamente o diagnóstico do paciente nem reutilizar o CID de outra cirurgia.
- Persistir no registro cirúrgico o código e a descrição como snapshot histórico, além da referência à versão do catálogo quando disponível. Atualizações futuras do catálogo não podem alterar registros históricos.
- Atualizações do catálogo devem ser manuais e controladas, restritas ao administrador, validadas antes da ativação e versionadas. A versão ativa anterior deve permanecer disponível se uma importação falhar.
- Interpretar arquivos fixos SIGTAP conforme o layout: validar tamanho dos registros, separar código, descrição e metadados sem incorporar os metadados à descrição. Preservar os metadados originais.
- Não converter textos narrativos de laudos, evoluções ou impressões diagnósticas em códigos CID automaticamente. Campos narrativos clínicos devem continuar preservados.
- Novos campos estruturados de diagnóstico devem reutilizar a mesma lógica de pesquisa e seleção CID-10, sem criar catálogos paralelos.

## Descontinuação do Assistente CPAM

- O projeto de Assistente CPAM foi descontinuado por decisão administrativa em 15/12/2026.
- Não reativar, reconstruir, integrar ou chamar o assistente de IA sem nova autorização expressa do responsável pelo sistema.
- A Edge Function `cpam-assistant` permanece publicada apenas para responder HTTP 410 (serviço descontinuado); não processa mensagens nem chama provedores externos.
- A interface e os códigos exclusivos do assistente foram removidos do aplicativo.
- Esta descontinuação não autoriza alterações em VITAI, SISREG, banco de dados operacional, autenticação ou demais módulos.
- `ASSISTENTE_CPAM.md` foi mantido somente como registro histórico, sem força de instrução para novas implementações.



## Regra obrigatória de carregamento sob demanda

Esta regra vale para todas as telas, módulos, rotas, componentes, consultas ao Supabase, integrações e recursos estáticos do Cirurgias_CPAM.

- **Cada tela deve carregar somente os dados, consultas, scripts, estilos e recursos estritamente necessários para executar aquela tela.**
- Não carregar antecipadamente dados de outras telas, listas completas, históricos extensos, módulos clínicos ou integrações apenas por conveniência.
- Consultas devem ocorrer quando a tela ou ação realmente precisar dos dados. Preferir filtros no banco, paginação e seleção explícita de colunas; não buscar grandes volumes para filtrar tudo no navegador.
- Recursos de módulos devem ser carregados sob demanda, no primeiro acesso à funcionalidade que os utiliza, e não durante o login ou a abertura do Acesso Rápido.
- O login deve aguardar apenas autenticação, validação do perfil ativo e carregamento das permissões indispensáveis à segurança da navegação. Recursos não essenciais não podem bloquear a exibição da tela inicial.
- Verificações de acesso específicas (por exemplo, vínculo de Gastroenterologia) devem continuar restritivas: enquanto não forem confirmadas, a funcionalidade correspondente não pode ser liberada.
- Reaproveitar cache somente quando ele for válido para o usuário, tela, filtros e contexto atuais. Atualizar os dados quando houver ação explícita de atualização ou quando a regra operacional exigir dados recentes.
- Não criar polling, consultas recorrentes ou atualizações automáticas em segundo plano sem necessidade funcional e autorização expressa.
- Não remover dados históricos necessários a pendências, auditoria ou rastreabilidade ao otimizar consultas. A otimização deve limitar o carregamento da tela sem alterar a regra de negócio.
- Preservar RLS, permissões no banco, validações, integridade dos registros e funcionamento das integrações VITAI, SAME e SISREG. Otimização de interface nunca substitui controles de segurança no servidor.
- Ao implementar uma nova tela ou alterar uma existente, identificar explicitamente quais dados e recursos ela utiliza e justificar qualquer carregamento compartilhado.
- Validar que a tela funciona no primeiro acesso (inclusive com cache vazio), em retornos à tela, após atualização manual e ao alternar rapidamente entre telas; impedir respostas antigas de sobrescrever a tela atual.

**Critério de revisão:** se um dado ou recurso não é utilizado pela tela/ação atual, ele não deve ser carregado naquele momento.

- **Integridade dos dados por tela:** as versões desktop e mobile de uma mesma tela devem consumir a mesma fonte/cache de dados carregados para aquele contexto. Não usar caches globais de outra tela quando a consulta sob demanda mantém dados em caches próprios.
- Antes de exibir registros, carregar e associar todas as informações necessárias por chave correta (por exemplo, paciente e profissional responsável); validar os vínculos e oferecer fallback apenas para campos equivalentes da própria solicitação ou registro cirúrgico. Não apresentar nome ou médico como ausente apenas porque a versão mobile consultou um cache diferente.
- Ao alterar a estratégia de carregamento, revisar todos os caminhos de renderização (desktop, mobile, impressão e ações) para garantir paridade de dados, sem ampliar consultas para outras telas.

## Protocolo obrigatório: erros que um agente não pode cometer

Estas regras são obrigatórias para qualquer alteração no Cirurgias_CPAM. O objetivo é impedir que uma correção localizada provoque falhas em outras telas ou comprometa o funcionamento geral do sistema.

### Erros proibidos

1. **Não alterar a aplicação inteira para corrigir uma tela.** Nunca usar seletores CSS globais, manipulações amplas do DOM, regras genéricas ou mudanças em componentes compartilhados sem comprovar que o escopo é realmente compartilhado e avaliar todas as telas que dependem dele.
2. **Não fazer correções por tentativa e erro em produção.** Não inserir CSS, JavaScript, regex ou substituições automáticas sem localizar a causa, entender o trecho completo e conferir o resultado da alteração.
3. **Não usar regex ou substituição textual ampla como substituto de análise de código.** Antes de editar, identificar a função, o componente, o ciclo de vida e os limites exatos do trecho. Conferir o diff para detectar alterações inesperadas.
4. **Não deixar formulários, modais ou componentes de uma tela aparecerem em outras rotas.** Respeitar o roteamento e o ciclo de montagem/desmontagem. Não mover elementos para contêineres globais, não duplicar nós e não manter componentes ocultos ou ativos fora da tela a que pertencem, salvo arquitetura explicitamente existente e validada.
5. **Não inicializar a mesma funcionalidade mais de uma vez.** Evitar listeners, observers, timers, consultas, inicializações e handlers duplicados. Ao sair de uma tela, limpar somente os recursos que ela criou e impedir que respostas assíncronas antigas atualizem outra tela.
6. **Não alterar regras de negócio, permissões, RLS, dados, integrações ou fluxos clínicos para resolver um problema visual ou de navegação.** A correção deve permanecer no nível responsável pelo defeito.
7. **Não remover, sobrescrever ou simplificar código funcional sem necessidade comprovada.** Não substituir arquivos inteiros quando uma alteração localizada for suficiente. Não apagar histórico, validações, campos ou ações existentes.
8. **Não fazer várias mudanças independentes no mesmo ciclo de correção.** Separar os problemas, fazer uma alteração pequena por vez e validar antes de iniciar a próxima.
9. **Não publicar sem verificar a integridade da alteração.** Conferir sintaxe, imports, referências, eventos, fluxo de navegação, diff completo e ausência de erros introduzidos. Executar os testes disponíveis e não declarar testes que não foram realizados.
10. **Não presumir que um commit na branch main significa que a produção já foi atualizada.** Confirmar o estado do deploy antes de afirmar que a versão está publicada ou disponível.
11. **Não fazer rollback para um ponto incerto nem apagar histórico.** Identificar o commit exato solicitado, preservar o histórico e conferir o conteúdo restaurado antes de atualizar a branch. Se o alvo não estiver claro, perguntar antes de agir.
12. **Não declarar uma correção concluída apenas porque o código foi alterado.** Distinguir claramente: alteração feita, commit enviado, deploy concluído e comportamento verificado no navegador. São etapas diferentes.

### Protocolo obrigatório para alterações em rotas, telas e formulários

Antes de editar:
- Mapear a rota afetada, o componente/formulário responsável por sua renderização e os pontos de entrada compartilhados.
- Pesquisar todas as referências ao identificador do componente, às funções de montagem, aos seletores e aos eventos envolvidos.
- Verificar se o componente é inserido por HTML estático, renderização dinâmica, modal, portal ou inicialização global.
- Identificar como a tela é desmontada e como listeners, estados e requisições são encerrados.

Depois de editar:
- Conferir o diff linha por linha e confirmar que a mudança ficou restrita ao escopo planejado.
- Validar a rota corrigida e também outras rotas que compartilham o layout, o script ou os componentes afetados.
- Navegar entre módulos em sequência e verificar que o formulário da cirurgia só aparece na tela correta, não reaparece após trocar de rota e não é duplicado ao retornar.
- Testar atualização direta da página, primeiro acesso, retorno à tela e navegação rápida entre módulos.
- Verificar console, erros de carregamento e funcionamento dos botões principais. Se não for possível executar a verificação no navegador, informar essa limitação explicitamente.

### Regra especial após incidente crítico

Se uma alteração causar tela em branco, crash, formulário aparecendo em todas as rotas, perda de navegação ou falha generalizada:
- Interromper imediatamente novas tentativas de correção sobre o código instável.
- Não empilhar novos remendos CSS/JavaScript nem fazer alterações adicionais por suposição.
- Identificar o último commit comprovadamente estável e o primeiro commit que introduziu o problema, comparando os diffs.
- Se for necessário restaurar, confirmar com o responsável o ponto de restauração quando houver qualquer ambiguidade; preservar o histórico e verificar o conteúdo restaurado.
- Só retomar a correção depois de confirmar que a aplicação voltou ao estado estável e de localizar a causa original.
- Fazer a correção mínima, em etapa isolada, e validar rotas afetadas e não afetadas antes de publicar.

**Princípio inegociável:** nenhuma correção é aceitável se resolver uma tela à custa de quebrar outra. Na dúvida, interromper, investigar e pedir confirmação — nunca improvisar em produção.



## Erros críticos que não podem ser cometidos

Estas regras são obrigatórias para qualquer agente que altere o Cirurgias_CPAM. O objetivo é impedir que uma correção localizada provoque falhas em outras telas, perda de dados, indisponibilidade ou regressões em funcionalidades já aprovadas.

### 1. Nunca comprometer a versão estável
- A versão funcional mais recente é sempre a referência para qualquer alteração.
- Antes de editar, identificar e preservar o estado atual de `main`.
- Nunca substituir uma versão funcional por uma cópia antiga ou incompleta.
- Não realizar alterações experimentais diretamente em produção sem análise de impacto e possibilidade de reversão.
- Não executar rollback sem identificar precisamente a versão de destino e confirmar o que será perdido ou restaurado.
- Preservar o histórico de commits. Não reescrever o histórico da branch `main`.

### 2. Nunca permitir que uma tela interfira em outra
- Cada rota deve exibir exclusivamente os componentes pertencentes àquela rota.
- Não inserir formulários, modais, cards ou seções de um módulo em contêineres globais compartilhados.
- Não utilizar seletores CSS genéricos para esconder ou exibir componentes de outros módulos.
- Não resolver problemas de navegação com regras globais de CSS, manipulação indiscriminada do DOM ou ocultação visual de elementos.
- Antes de alterar a montagem de uma tela, identificar quem cria, remove, oculta e exibe seus componentes.
- Ao sair de uma rota, impedir que carregamentos assíncronos antigos modifiquem a tela atual.
- Formulários de cadastro e edição devem aparecer somente nas rotas e condições autorizadas.

### 3. Nunca fazer correções sem identificar a causa
- Não aplicar correções por tentativa e erro em produção.
- Não adicionar CSS, JavaScript, expressões regulares ou observadores de DOM apenas para contornar um sintoma.
- Investigar a origem do problema antes de modificar o código.
- Identificar todos os pontos que controlam a funcionalidade, inclusive eventos, estado, navegação, carregamento assíncrono e persistência.
- Não considerar uma correção concluída apenas porque o erro deixou de aparecer em uma tela.

### 4. Nunca alterar mais do que foi solicitado
- Fazer alterações pequenas, localizadas e com escopo definido.
- Não refatorar módulos não relacionados à solicitação.
- Não substituir arquivos inteiros quando for possível alterar somente os trechos necessários.
- Não duplicar funções, eventos, componentes, consultas ou regras de negócio.
- Não modificar componentes compartilhados sem verificar o impacto em todas as telas que os utilizam.
- Não remover campos, permissões, validações, integrações ou funcionalidades existentes sem autorização expressa.

### 5. Nunca comprometer salvamento ou integridade dos dados
- Não informar que um registro foi salvo antes de confirmar o resultado da persistência no banco.
- Não limpar formulários antes de confirmar o salvamento.
- Não permitir que uma segunda tentativa de salvamento gere duplicidade.
- Preservar os dados preenchidos quando ocorrer erro de gravação.
- Não alterar estruturas, tabelas, políticas RLS ou funções do banco sem avaliar os fluxos dependentes.
- Não substituir dados existentes por valores vazios ou presumidos.
- Preservar histórico, autoria, datas, auditoria e rastreabilidade.

### 6. Nunca prejudicar o desempenho para corrigir uma tela
- Não carregar módulos inteiros antecipadamente.
- Não criar consultas repetitivas, polling ou atualizações automáticas sem necessidade.
- Não buscar grandes volumes de dados quando a tela precisa de apenas uma parte.
- Não criar caches globais que misturem dados de usuários, módulos ou contextos diferentes.
- Cancelar ou ignorar respostas assíncronas que já não correspondam à tela ou aos filtros atuais.

### 7. Verificações obrigatórias antes de publicar
Antes de considerar uma alteração pronta:
1. Verificar a sintaxe e a integridade dos arquivos modificados.
2. Conferir se a aplicação inicia e se o login continua funcionando.
3. Abrir a rota modificada diretamente e também pela navegação interna.
4. Percorrer os demais módulos para verificar se nenhum componente indevido apareceu.
5. Testar desktop e dispositivos móveis.
6. Testar abertura, fechamento, edição e salvamento dos componentes afetados.
7. Confirmar que os dados persistem após sair e retornar à tela.
8. Verificar o console e as requisições com erros.
9. Comparar o comportamento com a versão estável anterior.
10. Confirmar o resultado da publicação antes de informar que a produção foi atualizada.

Se qualquer verificação crítica falhar, não publicar. Corrigir a causa ou restaurar a versão estável.

### 8. Regra especial para alterações de navegação, rotas e montagem de componentes
- Alterações no roteamento, contêineres globais, inicialização da aplicação, menus, carregamento de módulos e montagem/desmontagem de componentes são consideradas de alto risco.
- Antes de executá-las, mapear os pontos de entrada e saída de cada rota afetada.
- Não modificar simultaneamente o roteamento e a estrutura de formulários de vários módulos.
- Não utilizar um único estado global para controlar a abertura de formulários pertencentes a telas diferentes.
- Garantir que cada formulário tenha controle de abertura, fechamento e ciclo de vida compatível com sua própria rota.
- Testar a navegação entre todos os módulos após qualquer alteração nessa estrutura.

**Regra final: uma correção nunca pode causar um problema maior do que aquele que pretende resolver. Preservar a versão estável, investigar a causa, alterar o mínimo possível e validar o sistema antes de publicar.**


## Central de Finalização e ID Cirurgia — regra obrigatória

### Identificador sequencial do Bloco
- A tabela `public.cirurgias` possui o campo `id_cirurgia` (`bigint`), exibido na interface como **ID Cirurgia**.
- O UUID `cirurgias.id` continua sendo a chave técnica e de relacionamento. O ID Cirurgia não o substitui.
- O ID Cirurgia também não substitui a BE VITAI (`NBE` / identificação do paciente) nem o Prontuário Bloco.
- A numeração é sequencial permanente e global: não reinicia por ano, não depende da data, não pode ser editada manualmente e nunca deve ser reutilizada, inclusive após cancelamento.
- A geração é feita exclusivamente pelo banco de dados, por sequência com valor padrão e índice UNIQUE. Nunca calcular o próximo número no navegador nem enviar um número manual no INSERT.
- Os registros anteriores recebem identificadores no backfill da migration `20261220225252_add_unique_surgery_block_id.sql`. Novos registros recebem o próximo número pela sequência `public.cirurgias_id_cirurgia_seq`.
- Na interface, exibir o número com seis dígitos, preenchendo zeros à esquerda (por exemplo, `000001`). Armazenar e consultar o valor numérico sem zeros.
- Atualizações do registro preservam o ID Cirurgia original. Não alterar o identificador em edição, resposta de agenda, cancelamento ou correção de dados.

### Central de Finalização
- A rota canônica da central é `/cirurgias/[id]/finalizacao`, usando o UUID interno do procedimento no segmento `[id]`.
- Após salvar ou atualizar o procedimento principal, abrir a Central de Finalização somente depois de a gravação no banco ser confirmada.
- A rota antiga `/cirurgias/[id]/confirmacao` deve continuar compatível e renderizar a mesma central.
- A central apresenta confirmação, ID Cirurgia, BE VITAI, Prontuário Bloco, paciente, procedimento e data.
- Ações padrão: Checklist Cirurgia Segura e Editar procedimento.
- O botão **Editar** em detalhes/cards/listas deve levar primeiro à Central de Finalização. A ação **Editar procedimento** dentro da central abre `/cirurgias/[id]/editar`.
- Salvar a edição deve retornar à Central de Finalização do mesmo procedimento; nunca criar outro registro nem gerar novo ID Cirurgia.
- O botão de APAC é exibido somente quando o procedimento tem biópsia e deve abrir a aba APAC do prontuário do paciente.
- A ficha de identificação dos potinhos e as orientações ao paciente devem permanecer identificadas como em preparação e indisponíveis até que seus modelos HTML sejam entregues e integrados. Não simular impressão nem criar conteúdo clínico por conta própria.
- Falha em uma etapa auxiliar (por exemplo, solicitação de biópsia) não pode ser apresentada como se a gravação principal tivesse falhado. A central deve manter o procedimento acessível e comunicar a pendência; nunca induzir novo INSERT.
- A rota deve restaurar os dados pelo UUID em acesso direto/F5, não duplicar registros e respeitar as permissões existentes.


## Tela Cirurgias do Dia — aviso de urgência
- Na tela `/pacientes-agendados-hoje` (seção `secPacientesAgendadosHoje`), não renderizar o card verde “Paciente pronto para o registro da urgência”, nem qualquer CTA equivalente baseado em `pacientesHojeUrgenciaPendente`.
- O fluxo de cadastro de urgência deve continuar acessível pelo botão “Adicionar Cirurgia de Urgência”. Não remover nem alterar as rotas e funções de cadastro/registro de urgência, nem a confirmação de salvamento ou os atalhos do prontuário.
- A renderização dos procedimentos do dia deve exibir somente os conteúdos próprios da programação e dos registros cirúrgicos; o estado pendente de urgência não pode injetar um card nessa tela.
- Alteração aplicada exclusivamente ao bundle ativo `assets/app-main.20261216.v6.js`, referenciado pelo `index.html`. Não alterar estilos globais nem outras telas.



## Laudo APAC para Biópsia — rota vinculada à cirurgia
- O Laudo APAC não é um módulo do menu lateral e não possui tela de pesquisa independente.
- O acesso ocorre exclusivamente pelo botão `Laudo APAC para biópsia` na tela de confirmação/finalização de uma cirurgia salva com `biopsia_encaminhada = true`.
- O botão abre a rota própria `/cirurgias/:id/laudo-apac`, que carrega a cirurgia e seu paciente pelo ID da cirurgia.
- A rota abre diretamente o formulário APAC para preenchimento, sem passar pelo prontuário e sem exibir lista/pesquisa de pacientes.
- A rota mantém um rascunho por cirurgia na sessão do navegador para evitar criar duplicatas ao atualizar a página. O documento continua salvo no módulo APAC e pode ser finalizado e impresso pelos controles do formulário.
- O acesso antigo ao APAC pelo prontuário permanece preservado.


## Laudo APAC para Biópsia — acesso pela cirurgia salva
- O botão da Central de Finalização fica visível mesmo quando a cirurgia não tem biópsia solicitada; nesse caso, exibe aviso e oferece edição da cirurgia para registrar a solicitação.
- O APAC abre em `/cirurgias/:id/laudo-apac`, com ação explícita de retorno à Central de Finalização da mesma cirurgia.
- Ao reentrar, o rascunho associado à cirurgia é reiniciado com os campos do formulário limpos, preservando o mesmo registro para evitar rascunhos duplicados. Laudo já finalizado permanece bloqueado e não é apagado.
- O CNES do estabelecimento solicitante Complexo Pediátrico Arlinda Marques é `2399318`.
- O estabelecimento executante é preenchido conforme o laboratório vinculado à solicitação na tabela `cpam_biopsias`: CEDC, CEDAPP ou nome do laboratório particular.
- Não preencher CNES do estabelecimento executante sem um CNES confirmado para aquele laboratório.

## Laudo APAC — salvamento, impressão e telefone (2026-12-20)

- O botão **Salvar e imprimir** deve persistir primeiro os campos atuais do iframe em `cpam_laudos_apac` (somente enquanto o documento estiver em rascunho), confirmar o retorno do Supabase e só então montar a impressão com os dados salvos. Não imprimir diretamente um modelo vazio ou uma cópia anterior do rascunho.
- A janela de impressão deve ser aberta diretamente na interação do usuário, antes de operações assíncronas, para evitar bloqueio de pop-up no navegador.
- Manter as ações de salvar e imprimir acessíveis durante a rolagem do formulário por meio da barra inferior fixa/aderente.
- O telefone celular do paciente deve ser preenchido pelo seletor `.telefone-celular input` (o wrapper já possui essa classe; não procurar outro `.pente-wrapper` dentro dele). Ao abrir laudos antigos, usar o snapshot do paciente para completar telefone ausente; ao imprimir, preservar o telefone do snapshot quando o campo salvo estiver vazio.
- Não alterar o fluxo de finalização nem a regra de adendos dos laudos finalizados.

## Laudo APAC — salvamento, impressão e experiência de uso
- Manter o formulário APAC isolado no iframe e preservar o modelo oficial de uma página; não alterar outros formulários ou fluxos do prontuário ao corrigir esta tela.
- O botão **Salvar rascunho** deve persistir todos os campos de texto, áreas de texto e marcações, incluindo os dados de contato, e confirmar o sucesso somente após o Supabase retornar o registro atualizado. Depois de salvar, manter o formulário aberto para revisão e continuidade do preenchimento.
- O botão **Salvar e imprimir** deve primeiro persistir o estado atual do formulário e os dados atualizados do paciente; somente após confirmar o salvamento deve preparar e abrir a impressão. Nunca imprimir um documento com os campos em branco por depender de valores ainda não gravados.
- A impressão deve reconstruir os valores no modelo oficial, atualizar os campos quadriculados (pentes) e preservar o telefone do paciente. Não fechar a janela de impressão em eventos de navegação da página; fechar apenas após o evento de impressão concluída, quando suportado.
- O botão **Finalizar laudo** deve persistir os dados, confirmar a mudança de status e só então imprimir. Após finalizar, manter o documento bloqueado e usar adendos para correções, sem reabrir a edição do original.
- Manter ações de salvar e imprimir acessíveis no topo e na barra inferior durante o preenchimento, com layout responsivo para celular. Exibir feedback claro de salvamento e impedir que falhas sejam tratadas como sucesso.
- Ao abrir um laudo existente, preencher os campos a partir do registro salvo e não zerar dados válidos. Ao iniciar um novo laudo, manter os dados automáticos do paciente e do estabelecimento solicitante, incluindo CNES 2399318.
- Validar manualmente: criar rascunho, preencher campos em diferentes seções e telefone, salvar, sair e reabrir; confirmar que os valores persistem; usar **Salvar e imprimir** e verificar que a impressão contém os mesmos valores; finalizar e confirmar bloqueio e impressão. Testar também em tela estreita de celular.

- A autorização do Laudo APAC deve reconhecer o perfil administrativo tanto pelo campo `role` quanto pelos campos equivalentes de perfil (`perfil`, `tipo_perfil`, `nivel_acesso` ou `cargo`) disponíveis no contexto autenticado. Normalizar acentos e caixa e aceitar os identificadores administrativos `administrador`, `admin` e `administrator`; manter coordenação e bloco autorizados e consulta sem permissão de edição. Não conceder permissão com base apenas em nome ou e-mail.


### Laudo APAC — fonte única de autorização do perfil
- A autorização da interface APAC deve ler o perfil autenticado pela função `window.cpamApacGetProfile()`, exposta pelo bundle principal e alimentada pelo mesmo `user_profiles.role` usado no restante do sistema.
- Não inferir permissões pelo nome, e-mail, metadados do Auth ou nomes alternativos de campos. Perfis autorizados: `administrador`, `coordenacao` e `bloco`; o banco/RLS continua sendo a proteção final das operações.
- Evitar cópias locais ou caches independentes de perfil no módulo APAC, para impedir divergência entre o cabeçalho do sistema e os controles de edição.

- Permissão SQL corrigida na tabela `public.cpam_laudos_apac`: concedido `UPDATE` ao papel `authenticated`, mantendo RLS habilitada e as políticas existentes como controle de quais perfis/linhas podem ser alterados. A rotina de salvar rascunho e a de salvar antes de imprimir devem reutilizar `persistDraft(id)` para não divergirem.


## Laudo APAC — integridade dos campos na gravação e impressão (2026-12-21)
- A captura do formulário preserva todos os campos de texto, áreas de texto e marcações, inclusive os campos gerados dinamicamente para procedimentos secundários e os campos quadriculados.
- O payload do APAC mantém as chaves legadas `tN`/`cN` e também grava arrays ordenados `_texts`/`_checks` com versão `_version: 2`, para reconstrução consistente dos valores.
- A abertura de rascunhos restaura os arrays ordenados quando presentes e mantém compatibilidade com registros anteriores.
- A impressão reconstrói o formulário a partir dos dados confirmados no banco, restaura textos e marcações e atualiza os pentes antes de imprimir. O fluxo não imprime se o salvamento falhar.
- A barra inferior fica fixa à viewport durante toda a edição, com espaço reservado no conteúdo para não encobrir campos; em celular, os botões ficam em grade compacta.
- Escopo exclusivo: `laudo-apac.js`, `laudo-apac.css` e esta documentação. Não alterar outros módulos, modelos clínicos ou regras do banco.


## Laudo APAC — correção definitiva da restauração e preservação de rascunho (2026-12-21)
- Ao reabrir APAC vinculado a cirurgia, nunca enviar `dados: {}` em update. Atualizar apenas snapshot/profissional/autor e preservar integralmente o JSONB `dados` já gravado.
- Na montagem do iframe, preencher defaults de paciente e estabelecimentos antes de restaurar os valores salvos; valores existentes no registro devem prevalecer sobre defaults.
- A impressão não injeta script textual dentro do HTML. Deve aguardar o evento `load` da janela, acessar o DOM do modelo carregado, restaurar todos os campos de texto/textarea e checkboxes a partir de `dados._texts`/`dados._checks` (com fallback às chaves legadas), atualizar os pentes e só então chamar `print()`.
- Cancelar a impressão com mensagem clara se o registro não tiver conteúdo salvo ou se a restauração não resultar em campos preenchidos. Não imprimir silenciosamente apenas o texto estático do estabelecimento.
- Antes de confirmar salvamento, verificar se o retorno do Supabase contém arrays completos e com as mesmas quantidades de campos lidas do iframe.
- Escopo restrito ao módulo Laudo APAC; preservar modelo, regras de autorização, status e fluxo de adendos.


## Correção APAC — eventos entre documentos e impressão (21/12/2026)
- Ao preencher o modelo APAC em iframe/janela de impressão, criar eventos com o construtor `Event` pertencente ao próprio documento de destino (`d.defaultView.Event`). Evitar despachar eventos da janela principal em elementos de outro contexto, pois isso pode interromper a hidratação do formulário.
- Na impressão, após `document.write/close`, aguardar o documento atingir `readyState === 'complete'` com fallback limitado e dois frames de renderização antes de restaurar os campos. Não depender exclusivamente de um novo evento `load` em uma janela `about:blank`.
- Manter os dados persistidos e validar a restauração antes de chamar `print()`. Escopo limitado ao Laudo APAC.


## Ajustes da Central de Finalização e retorno do Laudo APAC (21/12/2026)
- A rota `/cirurgias/:id/finalizacao` deve ocultar explicitamente `secLaudoApac` junto das demais seções, para impedir que o módulo APAC permaneça visível ao retornar da rota própria do laudo.
- O botão inferior da Central de Finalização passa a se chamar “Voltar aos procedimentos do dia” e abre `/pacientes-agendados-hoje` com a data da cirurgia selecionada, por meio de `irParaProgramacaoDoDia(registro.Data_da_Cirurgia)`.
- Não alterar o fluxo de gravação da cirurgia, checklist ou edição do procedimento.


## Hierarquia visual da identificação na central de finalização (21/12/2026)
- Na seção “Identificação do procedimento” da central de finalização, o nome do paciente aparece primeiro, em destaque tipográfico maior e mais forte.
- O valor de BE VITAI recebe destaque verde institucional em fundo verde-claro sutil; ID Cirurgia, Prontuário Bloco, Procedimento e Data permanecem legíveis como informações secundárias.
- Foram preservados os identificadores DOM, os dados exibidos, os comportamentos, os botões e o restante do layout da página. Alteração restrita ao bloco de identificação em `index.html`.


## Orientações de entrega de biópsia — modelos CEDC e CEDAPP (21/12/2026)
- Os modelos `orientacoes-biopsia-cedc.html` e `orientacoes-biopsia-cedapp.html` são documentos HTML estáticos e leves. Não criam registros, rascunhos ou tabelas no banco.
- Na abertura da Central de Finalização, consultar uma única vez `cpam_biopsias` pelo `cirurgia_id` para identificar o laboratório da solicitação vinculada. Não usar polling nem consultas repetidas.
- O botão de orientações só é habilitado quando existe registro de biópsia e o laboratório é CEDC ou CEDAPP. Para PARTICULAR, ausência de registro ou laboratório não reconhecido, permanece indisponível com explicação.
- O modelo CEDC usa a imagem local `cedc.webp`; o modelo CEDAPP usa `CEDAPP.webp` (inclusive no cabeçalho do protocolo, sem título textual substituto).
- Ao abrir o documento, a central envia somente nome do paciente, data do procedimento e data de nascimento por `postMessage` entre janelas da mesma origem. Os dados não são gravados no banco nem colocados na URL.
- A impressão é iniciada pelo próprio botão do documento. O conteúdo é preenchido automaticamente ao receber os dados da janela de origem.
- Os modelos são independentes do Laudo APAC e da ficha de identificação dos potinhos. Não alterar os fluxos desses documentos ao manter as orientações.


## Menu Opções na lista de cirurgias realizadas (21/12/2026)
- Na seção "Cirurgias registradas diretamente" da programação do dia, substituir o botão "Editar" por um menu "Opções" tanto na tabela desktop quanto nos cards mobile.
- O menu disponibiliza Checklist cirúrgico (rota vinculada à cirurgia), Laudo APAC (rota vinculada à cirurgia), Orientações da biópsia e Editar cirurgia (somente perfis administrador, coordenacao e cadastro).
- Orientações consultam `cpam_biopsias` sob demanda ao clicar, identificam CEDC/CEDAPP e carregam o HTML correspondente sem persistir o documento. Dados do paciente e datas são transmitidos por postMessage entre janelas da mesma origem.
- A identificação dos potinhos permanece visível como opção desabilitada/em preparação, em conformidade com a Central de Finalização.
- Não alterar a listagem de procedimentos eletivos/pendentes nem outras telas. A ação Resposta do Bloco permanece inalterada.


## Aviso de biópsia e menus exclusivos na lista de cirurgias realizadas (21/12/2026)
- Na seção "Cirurgias registradas diretamente" da programação do dia, exibir selo "Com biópsia" ou "Sem biópsia" na tabela desktop e nos cards mobile.
- A presença de biópsia é consultada em lote na tabela `cpam_biopsias` usando `cirurgia_id` das cirurgias exibidas; a consulta ocorre no carregamento da lista e não faz polling.
- Os menus Opções dessa seção funcionam como acordeão exclusivo: ao abrir um menu, os demais menus da mesma lista são fechados automaticamente.
- Não aplicar essa interação nem os selos a outras seções ou telas.


## Ajustes visuais da lista de cirurgias realizadas e comprovante CEDAPP (21/12/2026)
- No comprovante `orientacoes-biopsia-cedapp.html`, ampliar a marca CEDAPP no cabeçalho e no bloco de protocolo para melhorar sua leitura; preservar proporção com `object-fit:contain` e adaptar o tamanho em telas pequenas.
- Na seção "Cirurgias registradas diretamente", posicionar o selo "Com biópsia" / "Sem biópsia" imediatamente abaixo do texto do procedimento, tanto nos cards mobile quanto na tabela desktop. Não exibir o selo junto ao nome/prontuário do paciente.
- Manter os demais campos, ações, consultas e fluxos sem alteração.


## Correção da sinalização de biópsia na lista de cirurgias realizadas (21/12/2026)
- O selo "Com biópsia" / "Sem biópsia" deve ser renderizado exclusivamente na seção "Cirurgias registradas diretamente", abaixo do procedimento, na tabela desktop e nos cards mobile.
- Não referenciar `c.id` nos mapas de procedimentos eletivos, que usam `r` e não representam a lista de cirurgias realizadas.
- A consulta em lote de `cpam_biopsias` continua baseada nos IDs de `pacientesHojeCirurgias`; manter o restante do carregamento e das ações inalterados.


## Selo de biópsia abaixo da situação da cirurgia (21/12/2026)
- Na seção "Cirurgias registradas diretamente", retirar o selo "Com biópsia"/"Sem biópsia" da célula do procedimento.
- Exibir o selo em linha própria imediatamente abaixo do indicador de situação (por exemplo, "Realizada"), tanto na tabela desktop quanto no card mobile.
- A consulta em lote a `cpam_biopsias`, a identificação por `cirurgia_id`, os menus Opções e os demais dados permanecem inalterados.


## Módulo Gestão de UTI — rota /uti

- O módulo é uma área independente, acessível pelo menu lateral e pelo Acesso rápido, com a rota `/uti`.
- A tela combina dois grupos sem misturar suas fontes: (1) cirurgias da Regulação com `necessidade_uti = true`, mantendo vínculo com `agendamentos_eletivos`/`cirurgias`; (2) pacientes avulsos já existentes em `pacientes`, registrados em `uti_pacientes_avulsos`. Nunca criar cadastro clínico duplicado.
- Cirurgias canceladas/realizadas e pacientes com cirurgia ativa encaminhada para UTI não podem ser tratados como avulsos. Paciente avulso não altera cadastro clínico nem cria cirurgia.
- Permissões operacionais: administrador, coordenação, cadastro e regulação podem pesquisar/adicionar/mover avulsos; administrador, coordenação e regulação podem reagendar cirurgia; Bloco, Consulta e SAME somente consultam. A autorização é validada pelas RPCs no banco e respeita `private.has_any_role`/overrides e gatilhos existentes.
- Reagendamento cirúrgico exige motivo, mantém as validações atuais (incluindo situação aguardando resposta do Bloco, data futura e regra de idade) e atualiza atomicamente `agendamentos_eletivos.data_prevista` e `cirurgias.Data_da_Cirurgia`, registrando histórico. Não alterar nem substituir a RPC de reagendamento já usada por outras telas.
- Movimentação de paciente avulso altera somente `data_uti`, com histórico próprio em `private.uti_pacientes_avulsos_historico`; motivo é opcional. As tabelas auxiliares não aceitam DML direto do cliente.
- O calendário mensal/semanal preserva o layout institucional CPAM, impressão A4 paisagem, painel lateral e responsividade. O painel identifica claramente “Paciente avulso” ou “Com cirurgia” e oferece ações somente aos perfis autorizados.
- Não interpretar o calendário como confirmação de leito disponível. Não armazenar dados em localStorage.


## Ajuste visual do calendário de UTI (21/12/2026)
- Aumentar o destaque tipográfico do nome do mês no cabeçalho do calendário, mantendo adaptação para telas estreitas.
- Manter espaçamento visual perceptível entre os controles de visualização Semanal e Mensal.
- Escopo exclusivamente visual em `index.html`; não alterar navegação, dados, filtros ou comportamento do calendário.


## 2026-12-21 — Marca-d'água fotográfica na tela de login
- Adicionado o arquivo `/CPAMMENU.webp` como fotografia institucional de fundo da autenticação.
- No painel verde desktop, a foto aparece com baixa opacidade e uma camada verde-clara translúcida para manter contraste e legibilidade.
- No cabeçalho institucional mobile, a mesma foto aparece atrás de uma camada verde escura translúcida.
- Escopo limitado a `#authScreen`; autenticação, formulários, sessão, recuperação de senha e demais módulos não foram alterados.


## 2026-12-21 — Reforço de contraste da tela de login
- Ajustado o painel institucional desktop para verde escuro sólido com a foto CPAM em baixa opacidade (marca-d'água), texto branco e elementos de apoio claros.
- Reforçado o contraste do formulário com fundo branco, textos escuros, campos delimitados e rodapé legível.
- No mobile, mantido o cabeçalho verde com foto discreta e formulário branco separado.
- Alterações somente visuais dentro de `#authScreen`; nenhuma regra de autenticação ou outro módulo foi modificada.


## 2026-12-21 — Recuperação da foto no login
- Corrigida a ordem de camadas do painel institucional: fotografia acima do fundo, camada verde translúcida sobre a foto e textos em primeiro plano.
- A imagem CPAM volta a ficar visível, sem verde sólido; textos permanecem brancos com sombra discreta para leitura.
- No mobile, a foto também volta a aparecer com filtro verde translúcido.
- Escopo exclusivamente visual da autenticação.


## 2026-12-21 — Integração das abas do prontuário principal
- Corrigido o encaminhamento da aba Receituário: o menu principal agora chama diretamente o módulo existente `cpamReceituarioAbrir()`, que consulta a tabela `cpam_receituarios` pelo `pacienteHistoricoAtual.id`.
- Removido o monkey-patch que substituía `window.cpamProntuarioAbrirTela` pelo módulo de receituário. A integração passa a ser explícita e previsível no controlador central das abas.
- Se o módulo não carregar, a tela informa o erro sem sugerir que os documentos não existem. Nenhum registro foi alterado ou apagado.
- Atalhos Atestado e Resumo de alta permanecem identificados como áreas ainda não integradas; não devem apresentar texto que sugira gravação já disponível.


## 2026-12-21 — Carregamento completo dos módulos ao abrir prontuário pela Pesquisa
- Causa confirmada: `abrirProntuarioUnico()` carregava somente `evolucao-medica.js`, enquanto os módulos Receituário, Checklist, APAC, Internação e Biópsias eram registrados exclusivamente por `cpamCarregarModulosClinicos()`.
- A abertura pela Pesquisa de Pacientes não chamava o carregador completo. Por isso `window.cpamReceituarioAbrir` ficava indefinido e a aba mostrava “módulo não carregado”, embora o arquivo existisse.
- Corrigido o fluxo para aguardar `cpamCarregarModulosClinicos()` antes de montar/ativar as abas. A rotina já evita duplicar scripts carregados e preserva o carregamento sob demanda.
- Nenhum dado clínico ou registro do banco foi alterado.


## Regra obrigatória — abertura do prontuário pela Pesquisa de Pacientes (21/12/2026)

- O prontuário aberto a partir de **Pesquisa de Pacientes** deve usar o mesmo conjunto de módulos clínicos e o mesmo controlador de abas do prontuário principal. Não criar um caminho alternativo ou uma inicialização parcial para essa origem de navegação.
- Antes de montar, exibir ou habilitar as abas do prontuário, a rotina `abrirProntuarioUnico()` deve aguardar a execução de `cpamCarregarModulosClinicos()`. Esse carregador é responsável por registrar/carregar os módulos clínicos compartilhados, incluindo Receituário, Checklist, APAC, Internação e Biópsias.
- **É proibido substituir esse carregamento completo pela inclusão isolada de `evolucao-medica.js`**. O arquivo de evolução não registra, por si só, os demais módulos; carregar apenas esse script deixa funções globais como `window.cpamReceituarioAbrir` indisponíveis e provoca telas de “módulo não carregado” ou abas que não reconhecem corretamente os registros existentes.
- A chamada ao carregador deve ser aguardada (`await`) e a inicialização só pode prosseguir depois que os módulos estiverem disponíveis. Não presumir que iniciar a inserção de tags `script` significa que os módulos já terminaram de carregar.
- Antes de liberar uma aba, validar a existência da função pública esperada pelo módulo. Se o carregamento falhar, apresentar erro explícito e preservar o contexto do paciente; nunca interpretar falha de carregamento como ausência de documentos, receita ou procedimento concluído.
- Manter o carregamento idempotente: reutilizar scripts já carregados e evitar inserir/baixar o mesmo módulo repetidamente. Não adicionar polling ou consultas automáticas ao banco para contornar falhas de inicialização.
- Ao corrigir qualquer aba do prontuário, investigar o caminho completo de entrada (Pesquisa, Gastroenterologia e demais atalhos), o registro dos módulos e o controlador central. Não resolver apenas o clique da aba nem introduzir monkey-patches que substituam `window.cpamProntuarioAbrirTela`.
- **Validação obrigatória antes de publicar:** abrir um paciente pela Pesquisa de Pacientes e conferir, no prontuário, Receituário, Evoluções, Biópsias e Checklist; confirmar que cada aba abre seu módulo correto e consulta os registros existentes do paciente. Repetir a abertura após sair e entrar novamente para detectar dependência de scripts já presentes na memória da página. Verificar também que a entrada pela Gastroenterologia continua funcionando.
- Alterações nessa integração não podem modificar, migrar, apagar ou recriar registros clínicos. O objetivo é corrigir o carregamento e a navegação, preservando integralmente os dados já salvos.
 
## Histórico — login em card centralizado (substituído em 21/12/2026)
- A autenticação usa um único card branco centralizado no desktop e no celular; não voltar ao layout desktop dividido em dois painéis.
- O cabeçalho verde destacado no topo reutiliza o card de marca já existente no HTML, com logo branca do Complexo Pediátrico Arlinda Marques e círculos decorativos em tons de verde-claro.
- O formulário de login e o formulário de cadastro permanecem dentro do mesmo card, abaixo da marca. O layout deve adaptar dimensões e espaçamentos para desktop e celular sem ocultar campos ou ações.
- Alterações visuais devem ficar restritas a seletores sob `#authScreen`. Preservar IDs, nomes, `onsubmit`, `onclick`, funções JavaScript, provedores de autenticação, recuperação de senha, criação de conta, opção de lembrar acesso e gerenciamento de sessão.
- Não alterar o `#appShell`, módulos clínicos, navegação, banco de dados, políticas RLS ou integrações. Validar login por e-mail/usuário e senha, mostrar/ocultar senha, recuperação, Google e criação de conta após qualquer mudança visual.
 
## Ajuste responsivo de proporções do login (21/12/2026)
- No login, manter o card de marca verde do topo, mas controlar sua altura com medidas responsivas para liberar espaço ao formulário.
- O título “Acesse sua conta” deve permanecer mais discreto que a marca, enquanto os rótulos “Usuário” e “Senha” e o texto digitado nos campos devem ter tamanho legível (rótulos ~13–14px e entrada ~15px).
- Ajustar espaçamentos e dimensões conforme a altura e largura da tela. Em telas menores, priorizar que todos os campos, opções e ações fiquem visíveis; se a altura disponível não comportar todo o conteúdo, permitir rolagem vertical sem cortar controles.
- Preservar o escopo exclusivo em `#authScreen` e não alterar IDs, handlers, lógica de autenticação ou outros módulos.

## 2026-12-21 — Login em duas metades, inspirado no Facebook
- O login desktop usa a viewport inteira dividida em duas colunas iguais: metade esquerda verde institucional com a logo CPAM centralizada; metade direita branca com o formulário de acesso centralizado.
- A tela de entrada apresenta o título “Entrar no Bloco Cirúrgico - CPAM” e campos Usuário/Senha ampliados, com espaçamento generoso e botão Entrar destacado.
- Abaixo dos campos, manter discretos os recursos existentes de lembrar acesso e recuperar senha; preservar também Google, criação de conta, cadastro, primeiro acesso Google, recuperação e redefinição de senha.
- Em telas estreitas, empilhar as metades verticalmente, com faixa verde superior e formulário abaixo, mantendo rolagem quando necessário.
- CSS novo somente sob #authScreen; não alterar handlers, IDs, autenticação, sessão, #appShell, módulos, dados, Supabase ou RLS. Esta regra substitui o requisito visual anterior de card branco único centralizado para o login desktop.

## 2026-12-21 — Refinamento do login desktop conforme referência
- Somente no desktop, a metade verde ocupa integralmente 50% da tela; a logo CPAM fica centralizada e dimensionada proporcionalmente, sem deformação.
- Abaixo da logo, exibir exatamente “Sistema de Registro de Cirurgia” e “CPAM Gestão Hospitalar”, centralizados em branco.
- Na metade branca, destacar os rótulos Usuário e Senha com tipografia maior e forte, além de campos amplos.
- Não alterar o layout mobile já aprovado nesta etapa: os estilos deste refinamento ficam dentro de `@media (min-width:761px)`.
- Manter IDs, handlers, fluxos de autenticação e recursos de login existentes; CSS restrito a `#authScreen`.


## 2026-12-21 — Respiro entre logo e identificação no card mobile do login
- No card verde exibido em telas de até 760px, aumentar o espaço entre a logo e o título “Sistema de Registro de Cirurgia”.
- Separar também “CPAM Gestão Hospitalar” do título principal, mantendo ambos centralizados e legíveis.
- Ajuste exclusivamente visual e restrito ao card mobile de login; não alterar o layout desktop, autenticação, IDs, handlers, sessão ou outros módulos.


## 2026-12-21 — Especificação vigente do login CPAM (split desktop)
- Esta especificação substitui os layouts anteriores de card centralizado no desktop. Em telas acima de 850px, o login ocupa toda a viewport, sem margens externas, dividido em 47% verde institucional à esquerda e 53% branco à direita.
- Painel esquerdo: tons #14532D/#166534, sobreposição escura sutil, fotografia CPAM apenas como marca-d'água discreta, logo proporcional centralizada e identificação “Sistema de Registro de Cirurgia” / “CPAM Gestão Hospitalar”. Não mostrar lista de recursos ou QR/terminal por padrão.
- Painel direito: formulário centralizado com título “Entrar no Bloco Cirúrgico - CPAM”, subtítulo “Informe suas credenciais institucionais para continuar.”, campos amplos de Usuário e Senha, toggle de senha, opção “Lembrar usuário”, recuperação, botão Entrar e Google.
- “Lembrar usuário” pode persistir somente o identificador (cpam_login_email); nunca salvar ou preencher senha. Não adicionar credenciais reais ou dados de demonstração em produção.
- Solicitação de acesso mantém o fluxo existente de cadastro/solicitação via mostrarCadastro(); o rótulo visível é “Solicitar acesso ao TI”.
- Em telas de até 850px, manter a versão vertical mobile já existente, incluindo card verde com logo e identificação, e espaço visual entre logo, título e subtítulo.
- QR dinâmico/pareamento permanece ausente e desativado até existir fluxo real no backend com nonce assinado, expiração e uso único. Não criar QR estático ou simulado.
- Não alterar provedores, handlers, IDs, lógica de autenticação, auditoria, controle de sessão, Supabase, RLS, dados clínicos ou outros módulos nesta alteração visual. Restrições de domínio Google e auditoria IP/terminal dependem de configuração e validação de backend; não presumir que estão implementadas.
- O bloco CSS definitivo deve permanecer depois dos estilos antigos para evitar que regras globais históricas de card centralizado limitem a largura do split desktop.

## 2026-12-22 — Histórico e estado pendente da rota mobile /cadastro

### Objetivo solicitado
- Corrigir exclusivamente a versão mobile da rota `/cadastro` (solicitação de acesso).
- Remover o cabeçalho institucional verde retangular duplicado que aparece acima do formulário — a coluna lateral desktop com logo CPAM, “CPAM Gestão Hospitalar” e “Cirurgias CPAM”.
- Manter o card institucional verde arredondado que fica dentro do formulário, com a logo e os textos “Sistema de Registro de Cirurgia” e “CPAM GESTÃO HOSPITALAR”.
- Preservar integralmente o layout desktop e não modificar autenticação, cadastro, handlers, IDs, sessão ou outros módulos.
- Evitar criar um grande espaço branco no topo depois de ocultar o cabeçalho duplicado.

### Estrutura HTML identificada
Dentro de `#authScreen`, a estrutura observada em `index.html` é:
- `#authScreen > .login-card`
  - `.login-brand`: coluna institucional lateral (versão desktop), contendo `.login-brand-content.login-desktop-identity` e `.login-brand-meta`.
  - `.login-panel`: painel do formulário.
    - `.login-form-wrap`
      - `.login-mobile-brand-card`: card institucional mobile que deve permanecer visível.
      - `.login-panel-vertical-cpam`: outro bloco institucional encontrado no painel; sua participação no cabeçalho duplicado ainda precisa ser confirmada visualmente.
      - `#authLogin` e `#authCadastro`: formulários de login e cadastro.
- O script principal é carregado pelo caminho `/assets/app-main.20261216.v6.js`, com query string de versão no HTML.

### Alterações já realizadas e commits na main
1. `5239a21e5802f1f776b155b0991d514ff12dab54` — primeira tentativa de ocultar elementos de marca no cadastro mobile; os seletores escolhidos não resolveram o problema.
2. `aa9857ff3333959cb3465fa9bf7086457d5d1600` — tentativa adicional de ocultar `.login-brand`; não resolveu.
3. `732ba81450420402f9299ca0d37d4a06802d7def` — correção de CSS malformado: havia uma tag `<style>` aninhada dentro de outra; o bloco interno foi convertido em comentário e a tag de fechamento excedente foi removida. Foi conferida a correspondência entre tags de abertura e fechamento.
4. `fcb2b631e75aa71ac6a05bfb138a611fd9ea6ef4` — inclusão de regra CSS no final de `index.html` para telas até 850px, ocultando `.login-card > .login-brand`, mantendo `.login-panel` e exibindo `.login-mobile-brand-card`.
5. `8de34fbbe0fb6298af773d49a4d3fa84ea6709e6` — alteração em `mostrarCadastro()` no JS principal: na viewport até 850px, aplica `display:none!important` diretamente à coluna `.login-brand`, mantém o card `.login-mobile-brand-card` visível e adiciona a classe `.is-cadastro-rota` a `#authScreen`. Em `mostrarLogin()`, remove o estilo inline da coluna e do card mobile para restaurar o estado de login.
6. `6fb3340a5a1d1dd150b0525e14613c8c97e09fd0` — atualização da query string do script principal no HTML para `?v=20261222-cadastro-mobile-header-fix-1`, a fim de evitar cache do JS anterior.

### Resultado conhecido / problema ainda aberto
- O solicitante informou que as tentativas anteriores não eliminaram o bloco verde duplicado na tela real.
- Portanto, **não considerar a correção concluída nem afirmar que está validada em produção**.
- Ainda não foi possível confirmar qual elemento exato gera o bloco verde superior observado no navegador. A hipótese de que seja apenas `.login-brand` pode estar errada; `.login-panel-vertical-cpam`, estilos responsivos adicionais, regras posteriores ou conteúdo inserido/alterado por JavaScript também precisam ser investigados.
- A regra CSS adicionada no commit `fcb2b631e75aa71ac6a05bfb138a611fd9ea6ef4` usa `@media (max-width:850px)` sem escopo de rota e pode afetar também a tela mobile de login. Avaliar esse efeito antes de qualquer nova alteração; não ampliar o impacto.
- O usuário pediu para interromper tentativas às cegas. Não fazer outro patch apenas repetindo seletores ou presumindo a origem visual do bloco.

### Próxima etapa obrigatória antes de editar
1. Retomar com uma captura de tela atual da rota `/cadastro`, mostrando o bloco superior e o card que deve permanecer, ou obter uma inspeção real do DOM renderizado na mesma rota e viewport.
2. Identificar o elemento exato que corresponde visualmente ao bloco superior; conferir sua posição no DOM, classes, estilos computados, pseudo-elementos e eventuais alterações feitas por `mostrarCadastro()`.
3. Conferir também `.login-panel-vertical-cpam`, `.login-mobile-brand-card`, `.login-brand`, `.login-card` e os estilos responsivos aplicáveis, inclusive regras que aparecem depois do CSS já adicionado.
4. Só então propor uma correção pequena e limitada à rota `/cadastro` em mobile. Não alterar o layout desktop nem a tela de login.
5. Validar em viewport mobile e desktop: cadastro sem cabeçalho duplicado e sem espaço vazio excessivo; login mobile preservado; layout desktop inalterado; formulário, solicitação de acesso e navegação funcionando.
6. Até a confirmação visual do solicitante, registrar a tarefa como pendente.



## 2026-12-22 — Recuperação da aba Laudo APAC no prontuário

- A aba APAC não pode depender silenciosamente de `window.cpamLaudoApacAbrir` já existir no instante do clique. A condição antiga simplesmente não fazia nada quando a função não estava registrada, deixando a página em branco.
- Ao selecionar APAC, mostrar estado de carregamento e verificar a função pública do módulo. Se estiver ausente, tentar carregar diretamente `/laudo-apac.js` com versão de cache atualizada; aguardar o evento de carregamento e confirmar que a função foi registrada antes de chamá-la.
- Se o carregamento ou a inicialização falhar, apresentar mensagem visível dentro da aba e registrar o erro no console. Nunca deixar a aba vazia nem interpretar falha de carregamento como ausência de laudos.
- Preservar o carregador compartilhado dos módulos clínicos, a rota APAC vinculada à cirurgia, permissões, documentos, tabelas e dados existentes. Não criar consultas automáticas ou polling.
- Alteração aplicada ao controlador `evolucao-medica.js`, com atualização da versão desse módulo no carregador e invalidação do cache do bundle principal em `index.html`.
- Validação estática: conferir a sintaxe JavaScript do módulo APAC e a presença dos novos caminhos de carregamento/erro. A validação final de interface ainda exige abrir um paciente autenticado e selecionar APAC em navegador real; não declarar a correção confirmada em produção antes desse teste.


## 12. Integridade das abas do prontuário

- A navegação do prontuário deve manter exatamente um painel (data-cpam-prontuario-pane) para cada item de cpamProntuarioMenu.
- Ao reutilizar um layout já montado, verificar e criar os painéis ausentes sem reconstruir nem apagar os painéis existentes.
- A inclusão de uma nova aba (por exemplo, Laudo APAC) não pode depender de o usuário abrir um prontuário recém-montado ou recarregar a aplicação.
- Antes de chamar o módulo de uma aba, confirmar que o painel de destino existe; falhas de montagem devem produzir diagnóstico visível, nunca uma área silenciosamente vazia.
- Não substituir conteúdos, formulários, históricos ou dados de outras abas ao garantir os painéis ausentes.

## 2026-12-22 — Contexto do paciente no Laudo APAC do prontuário cirúrgico
- Ao abrir um paciente pela Pesquisa de Pacientes, publicar o mesmo objeto carregado em `window.cpamApacPacienteAtual`, além de manter `pacienteHistoricoAtual` no controlador principal.
- O módulo `laudo-apac.js` resolve o paciente por `window.cpamApacPacienteAtual` ou pela variável global compatível. Como o controlador principal mantém o estado em escopo interno, a referência explícita é necessária para o módulo APAC identificar o paciente e listar/criar documentos vinculados ao UUID correto.
- Atualizar essa referência a cada abertura de prontuário evita reaproveitar o paciente anterior ao alternar entre prontuários.
- Escopo: somente o contexto do paciente no fluxo Pesquisa de Pacientes → Prontuário do paciente. Não alterar a Gastroenterologia, os dados existentes, as tabelas ou as políticas RLS.
- Validação estática: conferir a atribuição antes da montagem das abas e a versão de cache do bundle. A confirmação final da interface exige abrir um paciente autenticado e acessar Laudo APAC em navegador real; não declarar o teste visual como concluído sem executá-lo.

## 2026-12-22 — Correção do carregamento do módulo APAC no prontuário cirúrgico
- O painel correto é `#cpamProntuarioPaneApac`, montado no menu do prontuário cirúrgico por `evolucao-medica.js`; não confundir com a aba APAC da Gastroenterologia.
- A aba APAC do prontuário cirúrgico carrega isoladamente `/laudo-apac.js` e seu CSS; não deve aguardar `cpamCarregarModulosClinicos()` nem os demais módulos clínicos.
- O carregamento isolado possui timeout explícito, verificação da função pública `window.cpamLaudoApacAbrir`, mensagem de erro visível e botão de nova tentativa.
- O carregador central permanece disponível para os demais módulos clínicos, mas não é dependência para abrir a aba APAC.
- Escopo restrito ao prontuário cirúrgico. Não alterar Gastro, documentos salvos, banco de dados ou permissões.

## Correção do carregamento do Laudo APAC no prontuário cirúrgico — 22/12/2026

- A aba **Laudo APAC** do prontuário acessado pela Pesquisa de Pacientes deve carregar diretamente apenas `/laudo-apac.js`.
- Não fazer a abertura dessa aba aguardar o carregamento em cadeia de checklist, evolução, internação, receituário e controle de biópsias. Esses módulos não são dependências do Laudo APAC.
- O carregamento isolado deve possuir timeout, tratamento de erro visível e possibilidade de nova tentativa na própria aba.
- Preservar o contexto do paciente já aberto em `window.cpamApacPacienteAtual` / `pacienteHistoricoAtual`.
- Esta regra se aplica exclusivamente ao prontuário cirúrgico (`cpamProntuarioAbrirTela('apac')`). Não alterar o fluxo, as telas ou as funções do prontuário Gastro para corrigir este problema.
- Não modificar tabelas, registros clínicos, políticas RLS ou dados existentes como parte de uma correção de carregamento.

- A função `cpamLaudoApacAbrir()` deve exibir a lista de documentos sem carregar previamente `laudo-apac-modelo.html`. O modelo original é dependência apenas das ações de criar/abrir/editar um documento. Não bloquear a entrada na aba por falha ou demora do modelo de impressão.
- A abertura do histórico APAC não pode aguardar o carregamento do modelo HTML de impressão. Renderizar imediatamente cabeçalho e ações; consultar a tabela `cpam_laudos_apac` separadamente, com timeout e erro visível/repetição. O modelo `laudo-apac-modelo.html` só é carregado ao criar, abrir ou editar um laudo.



- Cache bust de 22/12/2026: quando o controlador principal ou o módulo de navegação do prontuário receberem correção, atualizar também seus parâmetros de versão no `index.html` e no carregador de módulos clínicos. Não reutilizar a mesma URL com conteúdo JavaScript diferente; isso pode manter o navegador executando o carregador antigo e deixar o APAC preso na mensagem de preparação.


- Retorno da rota `/pacientes/id/:pacienteId/laudo-apac`: ao acionar **Voltar ao prontuário**, substituir a entrada atual do APAC (`replaceState`) pela rota do prontuário, sem criar outra entrada no histórico. Isso evita o ciclo em que o botão Voltar do navegador reabre o APAC.

## 2026-12-22 — Laudo APAC em rota própria a partir do prontuário cirúrgico

- A seleção de Laudo APAC no prontuário aberto pela Pesquisa de Pacientes deve navegar para /pacientes/id/:pacienteId/laudo-apac, em vez de inicializar o documento dentro de uma aba do conjunto de painéis.
- A rota própria restaura o paciente pelo UUID, apresenta a seção independente #secLaudoApac e carrega diretamente laudo-apac.css e laudo-apac.js, sem aguardar a cadeia de módulos clínicos.
- A função pública cpamLaudoApacAbrir() funciona tanto no painel legado quanto na seção dedicada #secLaudoApac; o histórico e os documentos continuam vinculados ao mesmo paciente e à tabela já utilizada.
- A ação de retorno da tela dedicada volta ao prontuário do mesmo paciente. A rota pode ser restaurada por atualização do navegador.
- Não alterar a rota APAC vinculada à finalização de cirurgia, o fluxo da Gastroenterologia, dados existentes, tabelas, permissões ou políticas RLS.
- Validação estática obrigatória: conferir os caminhos da rota, restauração do UUID, carregamento isolado do módulo, existência do contêiner e ausência do carregador antigo na seleção da aba. A validação final exige teste visual autenticado no navegador.


## 2026-12-22 — Revalidação do retorno da rota APAC

- O controlador atual da rota própria do APAC usa `replaceState` ao retornar ao prontuário, substituindo a entrada da rota `/laudo-apac` em vez de empilhar outra navegação.
- Como o relato indica que o APAC ainda reaparece, foi incrementada a versão do bundle principal no `index.html` para `20261222-apac-volta-4`, forçando o navegador a solicitar o controlador atualizado em vez de reutilizar o mesmo endereço versionado anterior.
- Escopo limitado à invalidação do cache do controlador; não altera o fluxo de APAC, prontuário, banco, permissões ou módulos clínicos.
- A confirmação exige testar no navegador: abrir APAC pelo prontuário, usar **Voltar ao prontuário** e depois o botão Voltar do navegador. Não declarar resolvido antes desse teste.


## 2026-12-22 — APAC permanecia visível ao retornar ao prontuário

- Causa encontrada no `resolverRotaAtual()`: o ramo de restauração da rota `/pacientes/...` ocultava as demais seções, mas omitia `secLaudoApac`. Assim, a tela do prontuário podia ser restaurada sem esconder a seção APAC que permanecia visível.
- Corrigido incluindo `secLaudoApac` na lista de seções ocultadas ao restaurar o prontuário.
- O handler `cpamApacVoltarRotaPaciente` agora também oculta a seção APAC e limpa `cpamApacConteudo` antes de resolver a rota do prontuário.
- Cache do bundle principal incrementado para `20261222-apac-volta-5`.
- Escopo restrito à navegação/visibilidade da tela APAC; sem alterações em banco, dados, permissões ou lógica de preenchimento do laudo.
- Validar no navegador após publicação: abrir APAC pelo prontuário, clicar Voltar ao prontuário e confirmar que a tela APAC desaparece. Não considerar validado sem teste real.


## 2026-12-22 — Corrigir o botão Voltar dentro do formulário APAC na rota própria

- Causa confirmada: em `laudo-apac.js`, a barra de ferramentas de um laudo já aberto sempre renderizava `cpamApacVoltar()` (alias de `list()`), exceto no modo cirurgia. Na rota `/pacientes/id/:id/laudo-apac`, isso apenas voltava à lista de laudos e mantinha a URL/rota própria APAC ativa.
- Corrigido para que, quando `cpamApacModoRotaPaciente` estiver ativo, o botão da barra de ferramentas chame `window.cpamApacVoltarRotaPaciente()` e retorne ao prontuário. Modos cirurgia e lista independente preservam seus retornos existentes.
- Atualizada a versão do script dinâmico para `laudo-apac.js?v=20261222-rota-paciente-2` para invalidar o módulo antigo.
- Escopo restrito ao botão de retorno e cache do módulo; sem alterações no formulário, persistência, banco ou permissões.
- Teste obrigatório após deploy: abrir um laudo existente pela URL própria e clicar no botão **Voltar** da barra do formulário; a URL deve mudar para `/pacientes/id/:id` e exibir o prontuário, não a lista APAC.


## 2026-12-22 — Fechamento visual definitivo da rota própria APAC

- O retorno de rota já trocava o endereço e aplicava a classe `hidden`, mas isso não garantia ocultação se alguma regra de estilo/layout prevalecesse sobre a classe. Isso explica o prontuário voltar por baixo enquanto o APAC permanecia visível.
- Reforçada a visibilidade da seção `secLaudoApac` com estilo inline `display:none!important` tanto no handler de retorno quanto na restauração da rota do prontuário. Ao abrir a rota APAC, remove-se a classe `hidden` e define-se `display:block!important` para reabrir explicitamente a tela.
- Atualizado o cache do controlador principal para `20261222-apac-volta-6`.
- Não altera conteúdo, salvamento, permissões, banco ou outros módulos. Validar após deploy: abrir APAC, clicar Voltar e confirmar que somente o prontuário fica visível; reabrir APAC e confirmar que continua abrindo normalmente.


## 2026-12-22 — Não reabrir a aba APAC ao retornar da rota própria

- Causa identificada: `abrirProntuarioUnico(id, false)` restaura a última aba do prontuário usando `sessionStorage` (`cpam_prontuario_aba_<pacienteId>`). Se o valor era `apac`, a URL retornava para `/pacientes/id/:id`, mas o prontuário reabria a aba APAC imediatamente, dando a impressão de que a rota APAC voltava.
- No handler `cpamApacVoltarRotaPaciente`, remover a chave de aba salva do paciente antes de restaurar a rota do prontuário. Sem chave salva, o fluxo padrão abre em `cirurgias`; isso impede a reabertura automática do APAC.
- Mantida a rota canônica do paciente e o comportamento normal de outras abas quando o usuário as seleciona manualmente. Escopo restrito ao retorno da rota própria APAC.
- Cache do controlador atualizado para `20261222-apac-volta-7`.


## 2026-12-22 — Cancelamento de abertura assíncrona da rota Laudo APAC

- A rota própria do Laudo APAC recebe um identificador de requisição ( __cpamApacRouteRequestId ).
- Ao sair da rota, o identificador é incrementado para invalidar qualquer carregamento que ainda esteja aguardando CSS, script ou inicialização do módulo.
- O controlador verifica se a mesma requisição e rota continuam ativas após cada etapa assíncrona e antes de iniciar o módulo.
- Se a inicialização do módulo terminar depois da navegação de retorno, o controlador oculta a seção APAC e limpa o conteúdo tardio; erros de uma requisição já cancelada não alteram a tela atual.
- Não altera dados do paciente, documentos APAC, consultas ou regras clínicas.


## 2026-12-22 — Retorno direto da rota própria do Laudo APAC
- O botão **Voltar ao prontuário** encerra a rota APAC com `window.location.replace('/pacientes/id/<id>')`, em vez de depender da navegação SPA e de `resolverRotaAtual()` no mesmo documento.
- Antes da navegação, remove `cpam_prontuario_aba_<pacienteId>` do `sessionStorage`, para que a restauração do prontuário utilize a aba inicial **Cirurgias**.
- A navegação real descarta a instância da tela APAC e qualquer callback assíncrono antigo que pudesse voltar a renderizá-la. Não altera dados nem documentos do paciente.
- O `index.html` recebe uma nova versão de cache para carregar a correção.


## 2026-12-22 — Destaque do nome do paciente no Laudo APAC
- O cabeçalho da tela APAC apresenta o nome do paciente em bloco de identificação próprio, com fonte ampliada, peso forte, fundo verde institucional suave e borda lateral verde.
- O número do prontuário permanece abaixo, em hierarquia visual secundária. O destaque se adapta a nomes longos e telas pequenas.
- Atualizadas as versões de cache dos arquivos `laudo-apac.js`, `laudo-apac.css` e do controlador principal.


## 2026-12-22 — Liberação imediata da data na Regular Cirurgia
- Ao selecionar o médico responsável, o campo `regularDataPrevista` deve ser habilitado imediatamente; a consulta assíncrona da escala não pode bloquear a edição manual da data.
- A escala do profissional continua sendo carregada e, quando disponível, pode ajustar a data inicial para o próximo dia configurado. Se a consulta falhar, manter o campo habilitado e permitir a escolha manual; a validação de disponibilidade no salvamento continua ativa.
- Ignorar o retorno assíncrono se o usuário já tiver trocado de médico ou alterado manualmente a data durante a consulta, evitando sobrescrever a escolha mais recente.
- Escopo restrito à função `regularAoSelecionarMedico()` em `index.html`; sem alterações em dados, tabelas, permissões, regras de disponibilidade ou outros módulos.


## 2026-12-22 — Correção adicional: campo Data prevista sempre editável
- A causa estrutural identificada foi o atributo HTML `disabled` no input `regularDataPrevista`, somado à lógica JavaScript que voltava a aplicar `disabled` quando não detectava o médico no instante da atualização.
- Remover `disabled` do HTML e garantir em `regularAtualizarNavegacaoData()` que o campo permaneça habilitado (`disabled=false` e `aria-disabled=false`).
- `regularDataManualAlterada()` não deve apagar a data digitada/selecionada quando o médico ainda não estiver selecionado; a validação de médico e data obrigatórios permanece no salvamento (`salvarAgendamentoRegular`).
- Escopo: somente campo de data da tela Regular Cirurgia; não alterar catálogo de procedimentos, busca de códigos, agenda ou demais módulos.

## 2026-12-22 — Correção de camada de interação da agenda Regular Cirurgia
- Sintoma relatado: campo de data e botões de navegação não recebem clique, como se toda a área estivesse bloqueada.
- Aplicado reforço de camada (position, z-index e pointer-events) restrito à agenda dentro de #secRegularCirurgia, para que o seletor de médico, o campo de data e os controles recebam interação.
- O campo de data permanece nativo/editável; botões mantêm suas funções e validações existentes.
- Escopo exclusivo de apresentação/interação da agenda em index.html; não alterar catálogo de procedimentos, dados, regras de disponibilidade ou demais módulos.


## 2026-12-22 — Correção dos botões de navegação da data na Regular Cirurgia
- Corrigido o seletor de atualização dos controles: o código procurava `.cpam-date-shortcuts button`, mas o HTML usa `.cpam-date-shortcut-group button`. Agora os seis atalhos recebem a atualização de estado prevista.
- Reforçada, apenas na agenda de Regular Cirurgia, a ordem de empilhamento e a interação por ponteiro/toque dos botões laterais e dos grupos de atalhos, mantendo o cartão central abaixo deles.
- Não altera a edição manual da data, o médico selecionado, a consulta da escala, o catálogo de procedimentos, regras de disponibilidade, dados ou permissões.
- Validação estática: confirmar seletor CSS/JS correspondente ao HTML e presença das regras restritas a `#secRegularCirurgia`. A validação funcional final exige testar os botões no navegador após o deploy; não declarar resolvido antes da confirmação.


## 2026-12-22 — Acionamento explícito dos botões de navegação da data
- Os botões de deslocamento de data recebem atributos `data-cpam-date-offset` e são tratados por um listener delegado no documento em fase de captura, evitando depender exclusivamente de handlers inline.
- O listener identifica somente controles dentro de `#secRegularCirurgia`, cancela a ação padrão e chama a navegação com o deslocamento numérico declarado no botão.
- A função de navegação atualiza o valor do campo e a interface antes de solicitar a atualização assíncrona do resumo; falha do resumo não deve impedir a mudança da data.
- Preservar validação de médico, limites de data, dias permitidos da agenda e edição manual. Não alterar catálogo, banco, permissões ou outras telas.
- Validação estática concluída; confirmação funcional depende de testar os botões no navegador após o deploy.


## 2026-12-22 — Correção de sintaxe que impedia a inicialização da Regular Cirurgia
- O HTML/CSS do documento de orientações cirúrgicas estava inserido em uma string JavaScript delimitada por aspas simples, mas continha quebras de linha literais. Isso provocava `SyntaxError: Invalid or unexpected token` no script inline da página.
- Delimitado esse conteúdo multilinha com template literal, preservando integralmente o HTML/CSS e a montagem do documento de impressão.
- A falha de parsing impedia a declaração das funções posteriores no mesmo script, causando os `ReferenceError` de `regularAoSelecionarMedico`, `regularAtualizarNavegacaoData` e `regularAtualizarResumoProcedimento`.
- Validação estática executada antes do commit: os 9 blocos `<script>` de `index.html` foram compilados com sucesso por `new Function`, sem erro de sintaxe. Não foram alterados agenda, banco, catálogo ou regras de disponibilidade.
- Após o deploy, validar no navegador a inicialização de Regular Cirurgia, seleção do médico, edição manual e botões de deslocamento de data.


## 2026-12-22 — Hierarquia de camadas do autocomplete de procedimento

- Na tela `/regular-cirurgia`, o card **Solicitação cirúrgica** e seu autocomplete devem ficar acima do card **Programação cirúrgica** enquanto os resultados estiverem abertos.
- Considerar a hierarquia já existente: a área `.cpam-regular-agenda` utiliza `z-index:12001`. O card de solicitação deve usar uma camada superior (atualmente 12010), o campo 12011 e a lista 12012.
- O dropdown deve continuar com fundo branco opaco, rolagem vertical própria e interação por ponteiro/toque.
- Não alterar a função de consulta, os listeners de seleção, os campos ocultos de código/nome, o carregamento de orientações ou as regras de agendamento. Não introduzir Portal sem evidência de que o empilhamento no DOM atual não resolve.
- Ao alterar camadas nesta tela, comparar sempre os valores com os de `.cpam-regular-agenda`; um z-index alto no dropdown não supera um contexto de empilhamento pai inferior.

## 2026-12-22 — Posição inicial da tela Regular Cirurgia

- Ao entrar na tela **Regular Cirurgia** (`/regular-cirurgia`), iniciar sempre no topo da página, inclusive quando o usuário já tiver acessado a tela anteriormente e saído após rolar até o final.
- Para essa tela, descartar somente a posição de rolagem anteriormente memorizada; não restaurar a posição antiga ao retornar. Aplicar a rolagem para o topo sem animação, evitando deslocamento visual durante a abertura.
- **Escopo exclusivo:** não alterar a restauração de rolagem das demais telas, nem a navegação, os formulários, os dados, os eventos ou os fluxos de agendamento.
- Preservar a rolagem normal enquanto o usuário trabalha dentro da tela; o retorno ao topo ocorre somente em uma nova entrada na tela.
- Validar entrada pela navegação interna e pela rota direta, e confirmar que as demais telas continuam restaurando sua posição como antes.

## 2026-12-22 — Camada do autocomplete de procedimento na Regulação

- O dropdown `#regularResultadosProcedimento` pertence ao campo **Procedimento cirúrgico** da seção **Solicitação cirúrgica** em `#secRegularCirurgia`.
- A seção da solicitação deve formar uma camada acima da seção seguinte de programação cirúrgica; o wrapper do campo deve ter contexto de empilhamento próprio e o dropdown deve permanecer acima dos campos Médico responsável, Data prevista e status da agenda.
- O dropdown deve manter fundo branco opaco, interação por ponteiro/toque, rolagem vertical própria e limite de altura responsivo. Não aplicar `overflow:hidden` ao campo ou à seção que corte a lista.
- A correção deve ser restrita ao autocomplete da Regular Cirurgia. Preservar a função de busca, a seleção de opções, os campos ocultos de código/nome, a carga de orientações e todas as regras de agendamento.
- Não introduzir Portal/teleporte para `document.body` sem necessidade: primeiro resolver o empilhamento no DOM atual, evitando reescrever eventos ou posicionamento do componente.
- Validação estática: conferir as classes dedicadas no HTML e as regras CSS de z-index, fundo opaco, rolagem e pointer-events. Validação funcional final: digitar um termo como `COLEC`, rolar a lista e selecionar uma opção; confirmar que nenhum campo inferior atravessa a lista e que a opção selecionada continua preenchendo procedimento/código normalmente. Não declarar o teste de navegador concluído sem executá-lo.

## 2026-12-22 — Retorno pelo histórico do navegador na rota Laudo APAC

- Ao sair da rota `/pacientes/id/:id/laudo-apac`, o retorno pela seta do navegador deve restaurar o prontuário sem reabrir a aba APAC.
- O botão **Voltar ao prontuário** já remove `cpam_prontuario_aba_<pacienteId>` do `sessionStorage`; a saída pelo evento `popstate` deve executar a mesma limpeza quando `window.cpamApacModoRotaPaciente` indicar que a rota APAC estava ativa.
- A limpeza ocorre antes de invalidar o carregamento da rota APAC e restaurar a rota do paciente. É restrita ao paciente da rota APAC em andamento.
- Preservar o fluxo atual do botão de retorno, a inicialização do laudo, os dados do paciente e as demais abas do prontuário.
- Validar no navegador os dois caminhos: abrir APAC pelo prontuário e voltar pela seta do navegador; repetir usando o botão **Voltar ao prontuário**. Em ambos, o prontuário deve aparecer sem o laudo APAC reabrir.

## 2026-12-22 — Melhorias de UI/UX no Calendário de Gestão de UTI

- O módulo **Gestão de UTI** exibe cirurgias da Regulação com necessidade de UTI e pacientes avulsos cadastrados a partir de pacientes existentes no prontuário. Não duplicar pacientes nem misturar avulsos com agendamentos cirúrgicos.
- Manter os filtros das cirurgias: origem Regulação, necessidade de UTI, exclusão de canceladas/realizadas e vínculo de cirurgia já existente. Avulsos são carregados pela RPC própria e identificados visualmente.
- Calendário com superfícies brancas e cinza muito claro, bordas sutis `#e2e8f0`, cabeçalho dos dias em `#f1f5f9`, texto slate e destaque verde institucional apenas para o dia atual e dias com cirurgias.
- Dias vazios não exibem traço; dias fora do mês ficam discretos. Mostrar até dois pacientes por dia e um controle **+N ver todos** quando houver mais registros. O chip usa nome curto, preserva nome completo em `title` e abre a consulta.
- Clique no cabeçalho de qualquer dia abre painel lateral com a programação daquele dia. Clique no paciente abre no mesmo painel os dados da cirurgia: paciente, data, procedimento, médico e telefone. Não substituir por modal central.
- Impressão do calendário em A4 paisagem; ocultar controles de navegação, Hoje, alternância Semanal/Mensal, navegação semanal e painel lateral. Preservar a grade de sete dias e evitar quebra de cartões entre páginas.
- Preservar o comportamento semanal/mensal. A inclusão/movimentação de avulsos e o reagendamento cirúrgico seguem a matriz de permissões do módulo e são validados no banco; não ampliar permissões de outros módulos.

## 2026-12-22 — Intensidade por quantidade, painel de programação e calendário mobile da Gestão de UTI

- **Estado anterior:** calendário semanal/mensal com até dois chips de paciente por dia e controle +N ver todos. Os tons verdes eram praticamente iguais independentemente do volume; o painel lateral era filho de #secUTI e podia ficar atrás de outros contextos de empilhamento ou aparentar estar apagado. Em telas pequenas, a grade mantinha largura mínima de 690 px e exigia rolagem horizontal.
- **Novo comportamento visual:** aplicar quatro níveis progressivos de verde conforme a quantidade diária (1, 2, 3 ou 4+ cirurgias), tanto no fundo do dia quanto no contador e nos chips. O nível 4+ usa verde institucional mais forte com texto branco para manter contraste. A quantidade real continua aparecendo no contador e no +N ver todos.
- **Painel de detalhes:** ao abrir a programação do dia ou os dados do paciente, mover o mesmo elemento #utiModalPaciente para document.body antes de exibi-lo. Isso retira o painel do contexto de empilhamento da seção e garante camada fixa acima do aplicativo, fundo de bloqueio mais definido e painel branco opaco. Os mesmos botões, conteúdo, fechamento por X/Fechar, clique no fundo e tecla Escape permanecem ativos. O painel continua sendo apenas de consulta.
- **Mobile:** em larguras até 639 px, usar a largura disponível sem rolagem horizontal da grade; reduzir cabeçalhos e células; exibir os acessos dos pacientes como ícones compactos com title e rótulo acessível preservados; manter o botão +N ver todos acionável. O painel ocupa a tela, respeita áreas seguras do dispositivo e mantém a rolagem interna do conteúdo.
- **Preservar sem alterações:** filtros e origem dos registros, regras de inclusão/exclusão, dados, consultas, visualização semanal/mensal, navegação de mês/semana, ação Hoje, impressão A4 paisagem e natureza somente leitura do módulo. Não criar, editar, excluir ou mover cirurgias.
- **Arquivos:** assets/app-main.20261216.v6.js (classes de intensidade e portal do painel), index.html (cores, camada, responsividade, impressão e cache 20261222-uti-calendar-ux-4) e este AGENTS.md.
- **Validação estática:** sintaxe do JavaScript principal compilada; conferir presença dos quatro níveis, portal em document.body, seletores globais do painel, grade mobile sem largura mínima e regra de ocultação do painel na impressão. Teste visual funcional em desktop e celular após publicação ainda é necessário; não declarar validado sem esse teste.


## 2026-12-22 — Nomes de pacientes no calendário mensal mobile da Gestão de UTI

- Na visualização **mensal**, em larguras abaixo de 768 px, os chips de pacientes mostram primeiro nome + inicial do primeiro sobrenome no lugar do ícone de pessoa. O nome fica truncado dentro da largura disponível da célula.
- O desktop permanece com a apresentação anterior (ícone e nome curto); a visualização semanal mobile também mantém o comportamento anterior.
- O clique continua chamando `utiAbrirPaciente` com o mesmo identificador. `title` e `aria-label` continuam contendo o nome completo do paciente.
- No overflow mensal mobile, exibir somente `+N`, preservando o texto completo `+N ver todos` no desktop e nas demais visualizações.
- Escopo limitado ao render dos chips/overflow do calendário mensal, à classe de estado no contêiner do calendário e às regras CSS mobile correspondentes. Não alterar dados, consultas, filtros, navegação, painel, cores, serviços ou outras telas.
- Arquivos: `assets/app-main.20261216.v6.js`, `index.html` e `AGENTS.md`.
- Validação estática: confirmar a presença da classe mensal condicional, a apresentação alternativa dos nomes e o breakpoint de 767 px. Teste visual e de clique em navegador mobile/desktop continua necessário após o deploy.

## Calendário mensal de Gestão de UTI — até cinco pacientes visíveis no mobile (2026-12-22)
- Na visualização mensal em telas abaixo de 768px, cada dia apresenta diretamente até cinco pacientes, com os nomes abreviados já existentes.
- O indicador `+N` aparece somente quando houver mais de cinco cirurgias no dia e representa apenas as excedentes; o clique continua abrindo a programação completa do dia.
- A altura mínima dos cartões diários foi ampliada somente nessa visualização mobile para acomodar os cinco nomes. A visualização semanal e o desktop permanecem inalterados.


## 2026-12-22 — Redução discreta da fonte dos nomes no calendário de Gestão de UTI

- Reduzido somente o tamanho tipográfico dos chips de pacientes: de 10 px para 9 px na apresentação geral/desktop e de 8 px para 7,5 px na visualização mensal mobile.
- Mantidos altura dos chips, espaçamentos, cores por volume, quantidade de pacientes exibidos, truncamento, títulos/aria-labels, eventos de clique, painel lateral e demais comportamentos do calendário.
- Escopo exclusivo: regras CSS de `.uti-patient-link` dentro de `#secUTI` em `index.html`. Nenhum JavaScript, dado, consulta ou regra operacional foi alterado.
- Validação estática: confirmadas as duas regras CSS-alvo e suas substituições únicas. A conferência visual final depende de abrir o calendário após a publicação em desktop e mobile.


## 2026-12-22 — Refinamento da fonte dos nomes no calendário UTI

- Após retorno visual, fonte dos nomes na regra geral/desktop reduzida de 9 px para 8 px.
- Mobile mantido exatamente como estava (7,5 px na visualização mensal), conforme solicitado.
- Nenhuma alteração em dimensões dos chips, cores, dados, JavaScript, navegação ou interações.


## 2026-12-22 — Destaque da abreviação do mês no calendário UTI

- Aumentada a abreviação do mês exibida ao lado do número do dia, de 9 px para 11 px, com peso 800 e cor slate mais escura (`#475569`).
- Alteração restrita ao rótulo `.uti-day-month` na apresentação geral/desktop. A regra mobile que oculta esse rótulo permanece inalterada.
- Não foram alterados tamanho/cor do número do dia, nomes dos pacientes, dimensões dos cartões, dados, consultas, navegação ou interações.


## 2026-12-22 — Destaque dos dias da semana no calendário UTI

- Aumentado o tamanho dos rótulos dos dias da semana (`SEG`, `TER`, `QUA` etc.) de 10 px para 12 px na apresentação geral/desktop, com peso 800 e tom de texto mais escuro (`#334155`).
- No mobile, a fonte passa de 9 px para 10 px, mantendo o espaçamento compacto para caber nas sete colunas.
- Mantidos o fundo, a estrutura da grade, os meses, números dos dias, chips de pacientes e todas as interações e regras funcionais.


## 2026-12-23 — Arrastar pacientes e período padrão da Gestão de UTI
- Ao entrar na Gestão de UTI, iniciar sempre na visualização mensal do mês atual. Alternar para Semanal deve posicionar o calendário na semana que contém a data atual; alternar para Mensal retorna ao mês atual.
- Os cartões de pacientes são arrastáveis entre dias nas visualizações mensal e semanal. Soltar em outra data abre o painel já preenchido com a nova data; nenhuma alteração é gravada até a confirmação explícita.
- O motivo passou a ser obrigatório tanto para reagendamento de cirurgia quanto para movimentação de paciente avulso. As RPCs existentes continuam responsáveis por validar permissões, datas, vínculos e gravar o histórico; não alterar filtros nem critérios de inclusão na Gestão de UTI.
- Em dispositivos móveis, manter o fluxo pelo painel do paciente: abrir o paciente, alterar a data e confirmar com motivo obrigatório. Não depender do arrastar nativo, que não é consistente em telas touch.
- Escopo: somente assets/app-main.20261216.v6.js e esta documentação. Preservar o calendário, cores por quantidade, lista de pacientes, modal/drawer, histórico e regras de permissão.


## 2026-12-23 — Modal central de confirmação do arrastar e soltar na Gestão de UTI
- Ao soltar um paciente em outra data, abrir modal centralizado na viewport, com overlay escuro, cartão branco, cabeçalho CPAM/verde institucional, cantos arredondados, bordas suaves e rodapé de ações.
- Organizar as informações em blocos: identificação e tipo de programação, data atual, nova data selecionada, dados complementares da cirurgia (quando houver), campo de nova data editável e motivo obrigatório.
- A confirmação só executa a RPC existente após validação do motivo e das permissões. Cancelar, fechar no X ou clicar fora apenas fecha o modal, sem salvar.
- O modal central é exclusivo do fluxo de arrastar e soltar. Manter o painel lateral atual para consulta normal ao clicar em pacientes e para o fluxo de alteração manual no mobile; não substituir nem remover o drawer.
- Layout responsivo: largura máxima de 36rem, conteúdo com rolagem interna em telas baixas e ações empilhadas em telas estreitas. Não alterar outros módulos, regras de dados, histórico, permissões ou consultas.

## 2026-12-23 — Ajuste tipográfico do modal central de movimentação da Gestão de UTI
- Reduzida discretamente a hierarquia tipográfica do modal de confirmação do arrastar e soltar: título de 18 px para 16 px; nome do paciente de 16 px para 14 px; datas de 14 px para 13 px; dados complementares de 12 px para 11 px; campos de entrada de 14 px para 13 px.
- Mantidos os rótulos pequenos, contraste, pesos tipográficos, espaçamentos, dimensões dos controles, organização dos cartões, cores, validações e ações. O ajuste é restrito ao HTML do modal `utiAbrirModalMovimento` em `assets/app-main.20261216.v6.js`.
- Nenhuma regra de calendário, painel lateral, banco de dados, RPC, permissão ou outro módulo foi alterada. JavaScript validado sintaticamente após a edição.

## 2026-12-23 — Nomes dos pacientes legíveis no calendário mensal mobile
- Corrigido o alvo do ajuste: esta alteração é nos nomes exibidos dentro de cada dia do calendário, não no modal de movimentação.
- No calendário mensal mobile, cada paciente passa a exibir os dois primeiros nomes por extenso, em vez do primeiro nome seguido da inicial do segundo.
- A fonte passa de 7,5 px para 8 px; o chip passa a comportar até duas linhas, com altura de 26 px e truncamento seguro quando necessário. A altura mínima do cartão diário passa de 166 px para 178 px para acomodar os cinco pacientes visíveis sem sobreposição.
- Mantidos os limites de cinco pacientes visíveis, o indicador de excedentes, os cliques, arrastar/soltar, cores, calendário semanal e layout desktop. Escopo restrito à função de abreviação mobile no JS e às regras CSS específicas do calendário mensal mobile.


## 2026-12-23 — Correção de nome duplicado nos chips do calendário UTI
- Corrigida a exibição simultânea dos spans `.uti-name-desktop` e `.uti-name-mobile` em larguras desktop: a versão mobile fica oculta por padrão e só é ativada pela regra já existente do calendário mensal mobile (até 767 px).
- Mantida a versão desktop com ícone e nome curto; no mensal mobile, permanecem os dois primeiros nomes e o layout compacto em até duas linhas. A visualização semanal mobile continua sem mudança.
- Escopo exclusivo: visibilidade CSS do span mobile em `index.html`; não altera tamanho de fonte, altura dos chips, dados, filtros, navegação, cliques ou arrastar/soltar.
- Validação estática: conferida a regra padrão `display:none` e a sobrescrita do calendário mensal mobile. Confirmar visualmente após o deploy.


## 2026-12-23 — Correção do rodapé do modal de movimentação e redução da fonte dos pacientes
- Modal de confirmação de arrastar/soltar: cartão passa a usar coluna flexível com altura máxima vinculada à viewport; cabeçalho e rodapé não encolhem, enquanto somente o conteúdo central rola internamente. Overlay também permite rolagem vertical em telas baixas, mantendo os botões Cancelar e Confirmar visíveis.
- Calendário de Gestão de UTI: fonte dos nomes dos pacientes reduzida de 8 px para 7 px tanto na apresentação geral/desktop quanto no calendário mensal mobile. Mantidos nomes, truncamento, ícones, cores, dimensões dos chips, quantidade de pacientes e interações.
- Escopo: somente o modal de movimentação em `assets/app-main.20261216.v6.js` e CSS específico dos chips em `index.html`; nenhuma RPC, regra de negócio, dado, permissão ou outro módulo alterado.


## 2026-12-23 — Teste de fonte 5 px nos nomes do calendário UTI
- Reduzido o tamanho da fonte dos nomes nos chips de pacientes de 7 px para 5 px, tanto na regra geral/desktop quanto na regra do calendário mensal mobile.
- Alteração visual experimental solicitada para avaliação; preservados altura e largura dos chips, truncamento, nomes, ícones, cores, quantidade exibida, modal, movimentações e demais funcionalidades.
- Escopo exclusivo: duas declarações `font-size` em `index.html` e este registro no `AGENTS.md`.


## 2026-12-23 — Ajuste da fonte 6 px com regra explícita para desktop
- Fonte dos nomes dos pacientes ajustada de 5 px para 6 px no calendário geral e mensal mobile.
- Para resolver a percepção de fonte ainda grande no computador, aplicada regra explícita de 6 px diretamente ao span `.uti-name-desktop`, com prioridade sobre estilos herdados/concorrentes. A versão mobile também recebe tamanho explícito de 6 px no span exibido.
- Mantidos os tamanhos dos cartões/chips, truncamento, nomes, ícones, cores, contagem, drag-and-drop, modal e demais funcionalidades.
- Escopo exclusivo: CSS dos nomes dos pacientes em `index.html` e este registro.


## 2026-12-23 — Fonte 7 px e inclusão de paciente diretamente no dia do calendário UTI
- Fonte dos nomes dos pacientes restaurada para 7 px. Regras explícitas aplicadas aos spans desktop e mobile para evitar aumento por estilos herdados.
- Adicionado botão compacto “+” no cabeçalho de cada dia atual/futuro do calendário mensal, somente para perfis com permissão `pode_incluir_avulso`. Dias passados não exibem ação de inclusão, respeitando a data mínima já exigida pelo fluxo.
- Ao acionar “+”, abre-se o fluxo existente de pesquisa de paciente do prontuário; a data do dia escolhido é pré-preenchida no campo de programação da UTI e preservada ao voltar à pesquisa. Não cria paciente clínico novo nem altera RPC/regras de inclusão.
- Mantidos o botão global existente, drag-and-drop, modal de reagendamento, dimensões dos cartões, contagem e demais funcionalidades.


## 2026-12-23 — Refinamento visual da Gestão de UTI
- Nomes dos pacientes no calendário: fonte aumentada de 7 px para 9 px na apresentação geral/desktop e 8 px no calendário mensal mobile; mantidos truncamento, chips, limite de cinco itens, nomes acessíveis, cores por volume e interações.
- Ações no cabeçalho de cada dia: contador numérico passa a aparecer antes do botão de adicionar, no formato visual “3  +”. O contador deixa de usar pílula colorida e fica como número em texto; botão “+” recebe fundo verde institucional, contraste branco, dimensão ligeiramente maior, sombra discreta e estado hover/foco mais evidente. Permissões, restrição de datas e fluxo de inclusão permanecem iguais.
- Indicadores superiores: cada KPI usa somente filete lateral de 4 px (verde escuro, verde médio, âmbar e azul-petróleo), fundo branco e contorno cinza suave, sem badges internos.
- O resumo de contagem do mês permanece como o único contador/badge do cabeçalho do calendário. O indicador “Próximo paciente” separa data e nome em duas linhas, com truncamento apenas no final do nome.
- CSS de impressão preserva a cor dos filetes laterais (`print-color-adjust: exact`). Nenhuma consulta, RPC, regra de permissão, dado, fluxo de movimentação ou outra tela foi alterada.
- Arquivos alterados: `index.html`, `assets/app-main.20261216.v6.js` e `AGENTS.md`.


## 2026-12-23 — Correção de aplicação dos filetes dos indicadores UTI
- Revisão após relato de que os quatro cards KPI não refletiram a mudança visual na publicação.
- Reforçadas as regras CSS com bordas superior/direita/inferior cinza explícitas e borda esquerda de 4 px com cor individual por categoria, todas com prioridade `!important` para prevalecer sobre utilitários Tailwind e regras globais.
- Fundo branco, raio de 12 px e ausência de sombra definidos explicitamente. Tipografia dos títulos dos KPIs também normalizada.
- Preservada a impressão com `print-color-adjust: exact` e filete esquerdo de 4 px.
- Escopo restrito aos quatro cards de indicadores da Gestão de UTI; sem alteração de dados, lógica, permissões ou demais módulos.


## 2026-12-23 — Filetes internos dos indicadores KPI da Gestão de UTI
- Após confirmação de que a versão anterior foi publicada sem refletir a alteração visual esperada, substituída a dependência de `border-left` por filetes internos com `box-shadow: inset 4px 0 0`, definidos individualmente nos quatro cards KPI.
- O contorno externo permanece cinza, o fundo permanece branco e as cores dos filetes seguem a especificação: verde escuro (programados), verde (neste mês), âmbar (avulsos) e azul-petróleo (próximo paciente).
- A técnica de filete interno evita conflito com o shorthand `border` dos utilitários de borda aplicados nos elementos. Nenhum conteúdo, cálculo, dado, permissão ou comportamento foi alterado.
- Escopo exclusivo: CSS dos quatro cards KPI da Gestão de UTI em `index.html` e este registro.


## 2026-12-23 — Ajuste final do relevo dos KPIs da Gestão de UTI
- A captura de produção confirmou que os indicadores ainda exibiam uma sombra inferior escura e não mostravam os filetes laterais.
- Regra corretiva colocada ao final da folha de estilos, com seletor restrito a `#appShell #secUTI .uti-kpi`, para prevalecer sobre estilos anteriores.
- Os quatro cards ficam com fundo branco, contorno cinza suave, sem sombra e filete esquerdo de 4 px nas cores individuais já definidas.
- Nenhum conteúdo, cálculo, dado, permissão, evento ou comportamento foi alterado; nenhuma outra tela foi afetada.


## 2026-12-23 — Refinamento da barra do calendário da Gestão de UTI
- Barra de navegação do mês, botão Hoje, seletor Semanal/Mensal e botão Imprimir receberam estilos mais leves, com bordas finas, sem sombras pesadas e alinhamento consistente.
- Resumo de cirurgias/avulsos mantido como badge discreto de fundo suave.
- Botão Hoje recebe destaque suave somente quando o mês exibido difere do mês atual; estado atualizado durante a renderização do calendário.
- Estado ativo do seletor semanal/mensal continua dirigido pela lógica existente, sem alteração de eventos ou fluxos.
- Ajustes responsivos limitados à barra; grade, dados, permissões, navegação, impressão e demais telas preservados.
- Arquivos: `index.html`, `assets/app-main.20261216.v6.js` e este registro.


## 2026-12-23 — Navegação unificada do calendário UTI
- Removida completamente a barra cinza secundária de navegação semanal.
- Setas do topo passam a navegar por mês no modo mensal e por semana no modo semanal, inclusive atravessando limites entre meses/anos.
- Centro da barra exibe mês/ano no modo mensal e intervalo da semana (dd/mm a dd/mm) no semanal.
- Contagem mensal fica em texto discreto abaixo do mês, fora de badge; no semanal é ocultada.
- Destaque do botão Hoje considera o mês atual no modo mensal e a semana atual no modo semanal.
- Preservados controles existentes, seletor de modo, botão Hoje, impressão, dados, permissões e grade.
- Arquivos: `index.html`, `assets/app-main.20261216.v6.js` e este registro.


## 2026-12-23 — Correção do modo semanal e hierarquia do título UTI
- Corrigida a ordem de inicialização em `utiRenderizar`: a lista de semanas agora é criada antes de ser consultada para montar o intervalo semanal e o estado do botão Hoje. Isso corrige erro de referência temporal que impedia a troca para Semanal.
- Título mensal (mês/ano) ampliado e destacado; contagem mantida fora de badge/quadro, em cinza mais escuro e peso regular, sem negrito.
- Mantidas navegação unificada, grade, impressão, dados e permissões.
- Arquivos: `index.html`, `assets/app-main.20261216.v6.js` e este registro.


## 2026-12-23 — Ano no intervalo semanal e resumo fora do seletor mensal
- No modo semanal, o intervalo agora inclui o ano nas duas extremidades (dd/mm/aaaa a dd/mm/aaaa), evitando ambiguidade na virada de ano.
- No modo mensal, o seletor arredondado contém apenas as setas e o título mês/ano, centralizado horizontal e verticalmente.
- A contagem mensal foi movida para fora do contêiner arredondado, logo abaixo, em texto simples sem borda.
- Botão Hoje permanece alinhado verticalmente ao seletor.
- Mantidos estilos dos KPIs, badges permitidos, navegação, grade, impressão e demais funcionalidades.
- Arquivos: `index.html`, `assets/app-main.20261216.v6.js` e este registro.


## 2026-12-23 — Intensidade do verde por quantidade de pacientes na Gestão de UTI
- Escala dos cartões diários ajustada para 80%, 90% e 100% da tonalidade verde máxima para 1, 2 e 3 ou mais pacientes, respectivamente.
- Três ou mais pacientes atingem a intensidade máxima; removido o nível adicional visual que antes existia para quatro pacientes.
- Alteração limitada ao fundo dos cartões dos dias e ao limite de classe calculado no renderizador. Contadores, chips, dados, ações, navegação, impressão e demais telas preservados.
- Arquivos: `index.html`, `assets/app-main.20261216.v6.js` e este registro.


## 2026-12-23 — Botão de inclusão no rodapé de cada dia da Gestão de UTI
- O botão de inclusão deixou de ficar junto ao número/contador no cabeçalho do dia.
- Nos dias atuais e futuros, quando o perfil tem permissão para incluir pacientes avulsos, é exibida uma ação de largura total no rodapé do cartão: fundo verde institucional escuro, ícone “+” e texto “Adicionar” em branco.
- A ação permanece vinculada ao mesmo fluxo existente `utiAbrirAdicionarPaciente(data)`, preservando a data selecionada, a pesquisa de paciente já cadastrado, as permissões e as validações.
- Aplicado tamanho compacto no mobile para não competir com os nomes dos pacientes. Nenhuma consulta, RPC, regra de negócio, dado, navegação ou funcionalidade de movimentação foi alterada.
- Arquivos: `assets/app-main.20261216.v6.js`, `index.html` e este registro.


## 2026-12-23 — Refinamento visual dos indicadores e calendário da Gestão de UTI

- Os quatro indicadores superiores usam proporção de colunas 20% + 20% + 20% + 40% em telas desktop (relação CSS 1:1:1:2), com “Próximo paciente” ocupando duas frações. Em tablets, os três primeiros ficam em duas colunas e o último ocupa a linha inteira; em celulares, os cards ficam empilhados.
- A escala do fundo dos dias e dos chips foi suavizada: 1 paciente usa verde muito claro, 2 usa verde intermediário discreto e 3 ou mais usa o tom mais presente, sem fundo verde saturado nem texto branco. Contador e chips mantêm contraste e rótulos.
- O botão “Adicionar” em cada dia passa a ser compacto, alinhado à direita no rodapé do cartão, com fundo verde-claro, borda suave e texto verde escuro. O clique, a permissão e a função `utiAbrirAdicionarPaciente` permanecem inalterados.
- Escopo restrito a apresentação visual da rota `/uti`; não alterar consultas, dados, regras de negócio, permissões, calendário semanal/mensal ou fluxos de inclusão.


## 2026-12-23 — Ajuste mobile do botão Adicionar no calendário UTI
- Em telas de até 700 px, a ação no rodapé de cada dia passa a ser um botão quadrado de 28 × 28 px, centralizado, com fundo verde institucional escuro e ícone de mais branco.
- O texto visual “Adicionar” fica oculto apenas no mobile para evitar quebra, corte ou aperto nas sete colunas do calendário. O botão mantém `aria-label` e `title` descritivos, além do mesmo evento `utiAbrirAdicionarPaciente(data)`.
- Desktop permanece com o botão textual existente. Permissões, datas, fluxo de pesquisa, programação e demais funcionalidades não foram alterados.
- Escopo exclusivo: CSS responsivo do botão em `index.html` e este registro.


## 2026-12-23 — Padronização da visualização semanal mobile da Gestão de UTI
- A visualização semanal recebe uma classe de estado própria (uti-week-view) durante a renderização; a classe mensal (uti-month-view) permanece independente.
- Em telas de até 767 px, o semanal passa a usar o mesmo padrão de leitura aprovado no mensal: nomes dos pacientes em vez de ícones, dois primeiros nomes em até duas linhas, chips de 26 px e cartões diários com altura mínima de 178 px.
- O indicador “+N” mantém o padrão compacto do mensal. O botão de inclusão, os limites de pacientes visíveis, cores por quantidade, cliques, painel lateral, arrastar/soltar e regras de permissão/datas permanecem inalterados.
- Escopo: classe de estado em assets/app-main.20261216.v6.js, CSS estritamente limitado a #secUTI #utiCalendario.uti-week-view em index.html e este registro. Desktop, visualização mensal, dados, consultas, RPCs e demais telas não são alterados.


## 2026-12-23 — Contador circular no cabeçalho dos dias (semanal mobile)
- Na visualização semanal em telas de até 767 px, a quantidade de registros de cada dia passa a aparecer em uma bolinha verde institucional escura, com número branco centralizado.
- O contador continua sendo exibido somente quando há registros e mantém o valor calculado pelo renderizador existente.
- Escopo exclusivo do CSS do contador em `#secUTI #utiCalendario.uti-week-view`; desktop, mensal, dados, contagens, permissões e ações permanecem inalterados.
- Arquivos: `index.html` e este registro.


## 2026-12-23 — Correção do botão e contador na semana mobile da Gestão de UTI
- O botão `+ Adicionar` volta a exibir ícone e texto branco sobre fundo verde institucional escuro, ocupando a largura disponível no rodapé do cartão semanal mobile.
- A lista de pacientes/área vazia usa espaço flexível para manter a ação no final do cartão.
- A contagem semanal passa a exibir também `0` nos dias sem registros; os dias com registros continuam usando a contagem real.
- Correção limitada ao renderizador do contador e aos estilos de `#secUTI #utiCalendario.uti-week-view` em telas de até 767 px. Fluxo de inclusão, permissões, datas, dados, visualização mensal e demais telas permanecem inalterados.


## 2026-12-23 — Altura dinâmica dos cartões semanais da UTI no mobile
- Na visualização semanal mobile, os cartões deixam de ter altura mínima fixa de 178 px.
- A lista de pacientes passa a ocupar somente a altura necessária conforme a quantidade de registros. A altura da linha do calendário acompanha o conteúdo, como no desktop.
- O botão `+ Adicionar` permanece no rodapé do cartão, após a lista, sem forçar espaço vazio nos dias com pacientes. Dias sem pacientes podem usar o espaço livre da linha para manter o botão alinhado ao final.
- Escopo exclusivo: CSS de `#secUTI #utiCalendario.uti-week-view` até 767 px; sem alteração do renderizador, permissões, inclusão, calendário mensal ou demais módulos.


## 2026-12-23 — Simplificação do calendário UTI mobile nas visões semanal e mensal
- As duas visualizações passam a dimensionar os cartões conforme o conteúdo real, sem altura mínima fixa de 178 px; a grade continua alinhando a altura de cada linha pelo cartão mais alto.
- A ação de inclusão nos dias atuais/futuros permanece no rodapé, mas no mobile é apresentada somente como um pequeno botão quadrado com ícone “+”, sem texto e sem faixa verde de largura total.
- A quantidade de pacientes deixa de usar badge circular colorida: aparece como número discreto, sem fundo, borda ou formato de cápsula. Dias sem pacientes não exibem contador zero.
- Mantidos o limite de pacientes visíveis, nomes, cores de ocupação dos dias, acessibilidade por `aria-label`/ `title`, eventos, permissões, datas, fluxo de inclusão, arrastar/soltar e apresentação desktop.
- Escopo restrito ao CSS mobile e à condição de exibição do contador no renderizador da Gestão de UTI. Nenhuma consulta, RPC, dado ou regra de negócio foi alterada.
- Arquivos: `index.html`, `assets/app-main.20261216.v6.js` e este registro.


## 2026-12-23 — Escala de verdes e contorno do dia atual na Gestão de UTI
- A escala dos fundos dos cartões diários foi alinhada ao verde institucional escuro usado no marcador mobile: 1 paciente #e8f1eb, 2 pacientes #d4e5d9 e 3 ou mais #bfd8c7.
- O dia atual recebe contorno verde-escuro #14532d, mantendo o fundo correspondente à quantidade de pacientes.
- A alteração é restrita aos estilos dos cartões diários em index.html; nomes, chips, contagens, navegação, permissões, dados e demais módulos permanecem inalterados.
- Revisão do reagendamento de cirurgias vinculadas: a interface chama uti_reagendar_cirurgia com o identificador do agendamento, mas a função SQL atual só permite reagendar registros ainda em aguardando_bloco e sem resposta registrada. Não foi alterada essa trava de negócio sem confirmação, pois liberar cirurgias já respondidas pelo Bloco pode causar divergência operacional.


## 2026-12-23 — Reagendamento de reserva UTI ainda sem cirurgia formalizada
- A Regulação pode reagendar uma reserva de UTI somente enquanto ela estiver em `aguardando_bloco`, sem `respondido_em` e sem `respondido_por`, desde que a data original e a nova data sejam futuras (amanhã em diante).
- Se ainda não existir registro de cirurgia inequivocamente vinculado, a RPC atualiza somente `agendamentos_eletivos.data_prevista` e grava o histórico; não cria cirurgia nem associa registros por nome/paciente.
- Se existir exatamente uma cirurgia vinculada e válida, a RPC atualiza a data da cirurgia e da reserva na mesma transação.
- Se houver mais de um vínculo, divergência de paciente ou cirurgia realizada/cancelada, a operação é bloqueada sem alterar datas.
- Depois que o Bloco responder, o registro não pode mais ser reagendado; a Regulação deve criar um novo registro.
- Escopo exclusivo da RPC `uti_reagendar_cirurgia` e sua migração SQL. Nenhuma interface, permissão ou dado existente é alterado por esta regra.


## 2026-12-23 — Animação lateral na navegação semanal e mensal da Gestão de UTI
- Ao avançar mês/semana, o calendário entra suavemente pela direita; ao voltar, entra pela esquerda.
- Transição curta aplicada somente ao contêiner do calendário UTI, sem animar a barra de navegação ou outros módulos.
- A animação é acionada pelos controles de anterior/próximo nos dois modos. Ações Hoje e troca de visualização permanecem sem transição.
- Incluído respeito a `prefers-reduced-motion`, desativando o movimento quando o dispositivo/usuário solicita redução de animações.
- Sem alteração de dados, consultas, regras de negócio, cálculos, permissões, drag-and-drop, inclusão ou reagendamento.
- Arquivos: `assets/app-main.20261216.v6.js`, `index.html` e este registro.

## Gestão de UTI — pesquisa VITAI pela BE no painel de inclusão

- A pesquisa VITAI pela BE na tela “Adicionar paciente à UTI” deve ocorrer somente após ação explícita do usuário; nunca iniciar consultas automáticas, polling ou verificações em segundo plano.
- Reutilizar exclusivamente a integração segura já existente em `chamarRelayVITAI('search','POST',{be})`, com sessão CPAM e Edge Function `vitai-direct`. Não acessar VITAI diretamente do navegador nem expor credenciais/cookies.
- Após retorno do VITAI, localizar o cadastro local pela correspondência exata de `pacientes.numero_be_vitai`. Não associar por nome isoladamente.
- Se houver exatamente um cadastro local, reutilizar seu `id` e os dados desse paciente no fluxo normal de inclusão na UTI; não inserir novo paciente.
- Se houver mais de um cadastro local com a mesma BE, interromper a seleção automática e solicitar conferência.
- Se o paciente já estiver na Gestão de UTI, informar e não criar outra inclusão.
- Se a BE existir no VITAI, mas não houver cadastro local correspondente, mostrar os dados identificadores retornados e orientar o cadastro pelo fluxo habitual de pacientes. Não criar paciente automaticamente a partir da busca VITAI nesta tela.
- Preservar a pesquisa local existente por nome/código/prontuário e todas as permissões, validações e etapas de inclusão da UTI.

## 2026-12-23 — Cadastro de paciente VITAI integrado à inclusão na Gestão de UTI

- Quando a BE consultada existir no VITAI, mas não houver cadastro CPAM correspondente, a tela apresenta os dados básicos retornados para conferência e edição antes de salvar.
- Campos apresentados: nome, prontuário ambulatorial VITAI, CPF, CNS, nascimento, nome da mãe, sexo, telefone e endereço (CEP, logradouro, número, bairro e município), além da BE.
- Ao salvar, a RPC `uti_adicionar_paciente_vitai` cria o paciente em `public.pacientes` e chama a RPC já existente `uti_adicionar_paciente_avulso` dentro da mesma transação. Se a inclusão na UTI falhar, o cadastro novo também sofre rollback.
- A RPC reutiliza um único cadastro localizado por BE, CPF ou CNS; se os identificadores apontarem para mais de um paciente, ou CPF/CNS indicar paciente com outra BE, bloqueia a operação para conferência. Não associa por nome isoladamente.
- A função usa locks transacionais por identificador, valida os mesmos papéis permitidos na inclusão de pacientes avulsos e não altera os dados demográficos de um paciente já existente (apenas preenche BE quando estiver vazia).
- A pesquisa VITAI continua manual, acionada pelo usuário; não há polling nem consultas em segundo plano. O fluxo local de seleção de paciente existente permanece inalterado.
- Arquivos: `assets/app-main.20261216.v6.js`, migração SQL `supabase/migrations/20261223210000_uti_adicionar_paciente_vitai.sql` e este registro.

## Descontinuação — resumo visual legado da agenda de cirurgia

- A visualização identificada pelo bloco `cpam-medical-agenda-summary-modern` e pelos componentes `regularResumoAgendaProcedimento`, `regularResumoAgendaStatus` e `regularResumoAgendaConteudo` está **descontinuada e não está mais em uso**.
- Não tratar essa visualização como parte ativa do fluxo de trabalho. Não investir nela em melhorias, ajustes visuais, responsividade, testes de aceitação ou novas funcionalidades.
- Não usar essa tela como referência para implementar ou padronizar outras áreas.
- A existência de CSS, HTML ou funções legadas relacionadas a esses identificadores não significa que a funcionalidade esteja ativa.
- Não reativar nem remover definitivamente código, rotas, dados ou dependências associados sem solicitação expressa. Uma eventual limpeza técnica exige primeiro mapear referências e dependências e apresentar o impacto.
- Esta regra se limita aos identificadores legados citados. **Não se aplica à agenda/regulação ativa nem às demais telas atuais de programação cirúrgica.**


## Odontologia — organização da lista, rascunhos e impressão (28/12/2026)
- Ao abrir Odontologia a partir do prontuário de um paciente, exibir primeiro a lista/tabela das avaliações odontológicas daquele paciente. Não abrir automaticamente uma ficha vazia.
- A lista deve identificar data, profissional, situação e última atualização; manter as ações de abrir e imprimir por registro. A consulta permanece vinculada ao paciente_id do prontuário atual, sem transformar essa tela em uma listagem global de pacientes.
- A ação Nova avaliação abre a ficha somente após clique explícito. Na área da ficha, manter acessíveis as ações Salvar rascunho, Imprimir e Cancelar.
- Salvar rascunho grava o estado completo (state e otherState) na tabela cpam_avaliacoes_odontologicas, com status='rascunho', permitindo reabrir e continuar o preenchimento. Não criar tabela paralela nem armazenamento local alternativo.
- Cancelar retorna à lista e descarta apenas alterações ainda não salvas; confirmar a saída para evitar perda acidental.
- Impressão deve manter o documento A4, logos institucionais e campos clínicos existentes. A identificação do paciente deve ter hierarquia própria: título do documento, nome do paciente em destaque e, abaixo, prontuário/data/horário em campos compactos. Não usar grandes espaços entre rótulo e valor.
- A identidade visual da Evolução Médica serve como referência de linguagem visual (cartão de paciente, hierarquia, tipografia, tons verdes discretos), mas não compartilhar DOM, estado, funções, CSS global ou regras de negócio entre os módulos.
- Preservar integralmente o contrato de iframe/postMessage da Odontologia, as rotas atuais, as políticas RLS, os campos da ficha, o cálculo da escala e a consulta por paciente.
- Em registros finalizado, manter a ficha somente para consulta e preservar a impressão; não reabilitar edição no carregamento do iframe.
- Toda nova melhoria deve ser isolada em odontologia.js, odontologia.css, ficha-de-avaliacao-odontologica.html e odontologia-form.css, atualizando as versões de cache coordenadamente no carregador clínico.
- Antes de declarar concluído: testar abertura da lista, ausência de registros, criação de nova avaliação, salvar rascunho, sair e reabrir rascunho, cancelar, imprimir registro existente, responsividade em celular/desktop e retorno ao prontuário. Verificar também que avaliações finalizadas permanecem somente leitura.


## Odontologia — autoria, profissional e idade na avaliação (28/12/2026)
- Criar e editar avaliações odontológicas somente para perfis efetivos administrador ou odontologista. A consulta e a impressão do histórico continuam disponíveis aos demais perfis autorizados pela política de leitura.
- A restrição não pode depender apenas de ocultar botões: RLS de INSERT/UPDATE deve exigir administrador ou odontologista; a validação deve permanecer no banco.
- O profissional responsável deve ser selecionado do cadastro public.profissionais, filtrado por ativo=true e CBO 223288 (cirurgião-dentista). Não aceitar nome digitado livremente.
- Se o usuário odontologista estiver vinculado a um registro de profissional por user_profiles.profissional_id, pré-selecionar esse profissional ao criar avaliação. Administrador pode selecionar outro dentista ativo.
- Validar no banco que o ID do profissional informado no JSON da avaliação existe, está ativo e tem CBO 223288; preencher profissional_nome e profissional_registro a partir do cadastro oficial.
- Idade é calculada em anos completos na data da avaliação (data_documento/data), usando data_nascimento do paciente e considerando se o aniversário já ocorreu naquele ano. Recalcular quando a data da avaliação mudar. Não usar a idade atual do dia de hoje.
- Na impressão, a identificação do paciente deve aparecer uma única vez. O cartão principal contém nome, prontuário, data, horário e idade na data da avaliação; remover esses mesmos campos da seção de identificação repetida no corpo.
- Preservar a possibilidade de imprimir avaliações já salvas por perfis somente de leitura; não tentar salvar alterações não autorizadas como etapa da impressão.
- Perfil odontologista deve existir no cadastro administrativo e ser exibido corretamente na identificação do usuário. Ao associar o usuário ao profissional, usar o vínculo já existente user_profiles.profissional_id; não criar associação paralela.


## Gestão de UTI — visão semanal e reagendamento por arraste
- A visão semanal deve montar explicitamente sete datas consecutivas (domingo a sábado) a partir de uma data de início semanal própria. Não depender do índice de uma semana dentro da grade mensal para renderizar ou navegar, pois isso pode falhar ao atravessar a virada do mês.
- Ao alternar para Semanal, iniciar na semana que contém hoje. Avançar/voltar deve deslocar exatamente sete dias, mantendo o domingo como primeiro dia e sábado como último.
- No arraste de pacientes (cirurgias e avulsos), permitir qualquer nova data posterior a hoje, inclusive anterior à data atualmente programada. Bloquear hoje e todas as datas passadas em interface e na RPC correspondente. Não alterar permissões nem as regras de bloqueio de cirurgia após resposta do Bloco.
- Distinguir movimentação de paciente avulso da inclusão inicial: a inclusão inicial pode manter a regra atual; a movimentação por arraste exige data estritamente futura.
- Antes de concluir ajustes no calendário, testar os sete dias, pacientes reais, navegação semanal cruzando mês/ano, alternância mensal/semanal e arraste de cirurgia/avulso em desktop e celular.


## Regulação de Cirurgias — visualizações alternativas
- Ao criar uma visualização alternativa para a lista de Pacientes Regulados, manter a visualização atual como padrão e disponível; a nova visualização deve ser selecionável e limitar mudanças à apresentação.
- Reutilizar os mesmos dados já carregados, filtros, ordenação, paginação, permissões e handlers de ações da lista existente. Não duplicar consultas nem implementar regras de negócio paralelas.
- Em tabela compacta, manter paciente/prontuário, procedimento, médico, data/turno/local, situação, ações e WhatsApp individual. Em telas estreitas, permitir rolagem horizontal em vez de remover ações ou informações.
- CSS deve ser escopado a `#secPacientesRegulados`; não alterar estilos globais nem componentes compartilhados sem necessidade demonstrada.
- Antes de adotar definitivamente a visualização compacta, validar em desktop e celular a alternância entre modos, filtros, paginação, WhatsApp, acompanhamento, impressão, reagendamento e permissões.


## Regra de isolamento visual entre telas (30/12/2026)
- A navegação entre módulos deve ocultar cada seção raiz com a classe `hidden` e também `display:none!important`, pois algumas rotas atribuem `display:block!important` diretamente ao elemento.
- Ao ativar uma seção de destino, remover a classe `hidden` e limpar somente a propriedade inline `display` para que o CSS próprio da tela volte a controlar sua apresentação.
- Aplicar o mesmo contrato nos fluxos de rota direta (incluindo APAC e Odontologia), não apenas nos cliques do menu.
- Não remover conteúdo, estado clínico ou dados ao trocar de tela; esta regra controla somente visibilidade. Ao adicionar uma nova seção raiz, incluí-la na lista central de navegação e nos fluxos de rotas que precisam ocultá-la.
