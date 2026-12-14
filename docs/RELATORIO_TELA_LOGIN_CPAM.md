# Relatório técnico — Tela de login e autenticação do Sistema de Registro de Cirurgias CPAM

**Projeto:** Cirurgias_CPAM  
**Repositório:** [arturprojetoscpam-dot/Cirurgias_CPAM](https://github.com/arturprojetoscpam-dot/Cirurgias_CPAM)  
**Branch de integração:** `main`  
**Aplicação:** [https://cirurgiascpam.vercel.app](https://cirurgiascpam.vercel.app)  
**Backend de autenticação:** Supabase Auth, integrado ao projeto Supabase `banco_cirurgias`  
**Documento:** histórico e descrição da implementação conhecida até 14/12/2026.

---

## 1. Objetivo

Construir uma experiência de acesso institucional para o Sistema de Registro de Cirurgias do Complexo Pediátrico Arlinda Marques (CPAM), com identidade visual própria, adaptação a computadores e celulares e integração com o controle de usuários do sistema.

A tela não foi tratada apenas como um formulário visual. Ela faz parte do fluxo de autenticação, recuperação e definição de senha, cadastro de funcionários, autorização de acesso e carregamento do perfil do usuário.

## 2. Identidade visual e estrutura

### Versão para computador

A proposta visual adotada utiliza:

- Composição em cartão central, com duas áreas.
- Painel institucional verde à esquerda, com a marca do CPAM, identificação do sistema e informações institucionais.
- Área branca à direita, reservada ao formulário de autenticação.
- Fundo claro, cartão com bordas arredondadas e sombra discreta.
- Tipografia com hierarquia clara e cores institucionais, evitando efeitos excessivos ou aparência neon.

### Versão para celular

A experiência mobile recebeu tratamento próprio, em vez de simplesmente comprimir a composição desktop:

- O painel lateral desktop é ocultado.
- A marca e a identificação institucional passam para o topo do cartão.
- O formulário ocupa a largura disponível.
- O cartão utiliza largura limitada, altura automática e rolagem vertical quando necessária.
- Foram incluídos ajustes para telas estreitas e aparelhos com pouca altura disponível, além das áreas seguras do dispositivo.
- Os estilos mobile são limitados ao contêiner `#authScreen`, preservando a apresentação desktop.

### Identificação institucional

Os textos principais utilizados na apresentação mobile são:

- **Sistema de Registro de Cirurgias**
- **CPAM · Gestão Hospitalar**

A marca utiliza o arquivo institucional já presente no projeto. No painel verde mobile, a imagem é apresentada em branco por meio de filtro CSS, sem modificar o arquivo original.

### Ajustes visuais realizados

A apresentação mobile passou por ciclos de refinamento:

1. Criação de um layout mobile específico, com cartão, marca e formulário reorganizados.
2. Ajuste da marca para a versão branca monocromática.
3. Centralização inicial da marca e da identificação.
4. Aumento moderado da logo e da tipografia institucional.
5. Teste de alinhamento à esquerda, solicitado para melhorar a leitura da identificação.
6. Redução das dimensões e dos espaçamentos após o conteúdo ocupar espaço demais e empurrar o botão **Criar conta** para fora da área inicialmente visível.
7. Retorno ao alinhamento central, preservando o tamanho compacto e os ajustes de altura.

**Estado visual mais recente registrado:** marca, título e subtítulo centralizados no mobile, com dimensões compactas. A versão desktop permanece fora do escopo desses últimos ajustes.

## 3. Integração com autenticação

A autenticação é realizada pelo **Supabase Auth**. O HTML, os estilos e parte da lógica de interface estão concentrados em `index.html`, que também contém a integração JavaScript com o cliente Supabase.

O fluxo geral é:

1. O usuário abre a aplicação.
2. O sistema verifica a existência de uma sessão válida.
3. Se houver sessão, a aplicação recupera a identidade e o perfil correspondente e libera a interface de acordo com as permissões.
4. Se não houver sessão, apresenta a tela de acesso.
5. Após autenticação válida, a aplicação ativa a sessão e carrega o ambiente autorizado.
6. O encerramento da sessão é realizado pelo fluxo de saída do Supabase Auth.

O projeto também possui tratamento para retorno de links de recuperação e de definição inicial de senha, para que esses acessos especiais sejam interpretados antes do fluxo normal de entrada.

> A persistência da sessão depende da configuração do cliente Supabase e das regras de expiração adotadas no projeto. Não se deve confundir persistência de sessão com acesso permanente ou sem prazo.

## 4. Cadastro e gestão de usuários

Além do acesso, foi desenvolvido um fluxo de cadastro e administração de funcionários.

### Cadastro pelo próprio sistema

O cadastro coleta informações de identificação e vínculo funcional, como nome, e-mail, CPF, função no hospital e nickname. O usuário recebe um perfil inicial e sua situação de autorização é controlada pela Administração.

O cadastro de uma conta e a autorização para utilizar os módulos são etapas distintas: a existência da conta não significa, por si só, que todas as funcionalidades estejam liberadas.

### Criação de usuário pelo administrador

Foi incluída na área de gestão de usuários a possibilidade de o administrador criar diretamente uma conta para um funcionário.

O formulário administrativo contempla:

- Nome completo;
- E-mail;
- CPF;
- Função no Arlinda;
- Nickname;
- Perfil de acesso;
- Situação inicial da conta.

Entre os perfis previstos na interface estão Consulta, Cadastro, Coordenação, Regulação, Bloco Cirúrgico e Administrador. A autorização efetiva deve respeitar as regras de perfil e permissões implementadas no sistema.

## 5. Link privado para definição inicial de senha

Uma decisão importante foi deixar de compartilhar uma senha provisória com o funcionário.

No fluxo atual documentado:

1. O administrador cria a conta do funcionário.
2. O backend gera um link individual para definição de senha.
3. O administrador visualiza um modal com nome, e-mail, link e validade.
4. O link pode ser copiado ou encaminhado pelo WhatsApp.
5. O funcionário abre o link e define sua própria senha, sem precisar informar essa senha ao administrador.

### Regras do link

- Validade de **24 horas**.
- Uso único.
- A geração de um novo link invalida o anterior.
- O administrador pode gerar novamente o link quando necessário.
- O token é tratado como credencial temporária e não deve ser publicado em relatórios, logs acessíveis ou mensagens públicas.

O modal apresenta instruções ao administrador e ao funcionário. Ele foi colocado no DOM principal da aplicação, e não apenas em um template de impressão, para que os elementos usados pelo JavaScript estejam disponíveis quando a janela for aberta.

### Correções relevantes

Durante a implementação, houve uma falha em que o JavaScript tentava atualizar o texto de um elemento inexistente (`Cannot set properties of null (setting 'textContent')`). A causa identificada foi o modal estar somente em um HTML de impressão. A correção foi inserir o modal real no documento principal.

Também foi corrigida a geração do token temporário: a função de criação de usuário passou a usar um token aleatório de 64 caracteres, evitando ultrapassar o limite de tamanho de senha temporária do Supabase Auth observado durante a implementação.

## 6. Recuperação e atualização de senha

O fluxo de autenticação contempla o retorno de links de recuperação e a apresentação da interface para cadastrar uma nova senha.

A aplicação diferencia:

- **Definição inicial:** primeiro acesso do funcionário por link administrativo.
- **Recuperação:** usuário que já possui conta e precisa recuperar o acesso.
- **Sessão autenticada:** usuário que já entrou e está com sessão válida.

O tratamento do link inicial foi reforçado para remover o parâmetro temporário da barra de endereço após sua identificação, reduzindo a exposição acidental do token durante a navegação. A conclusão da definição de senha também foi ajustada para tratar corretamente o retorno a uma sessão que já esteja ativa.

O envio de mensagens de autenticação depende da configuração de e-mail/SMTP do Supabase. Este documento não contém credenciais, senhas de aplicativo, tokens SMTP ou chaves privadas.

## 7. Backend, permissões e segurança

A interface de login está conectada ao modelo de autenticação e autorização do projeto Supabase `banco_cirurgias`.

A arquitetura deve ser entendida em camadas:

- **Supabase Auth:** identidade, sessão e operações de senha.
- **Dados de perfil:** informações funcionais e perfil de acesso associados ao usuário autenticado.
- **Regras de autorização:** determinam quais módulos e ações cada perfil pode utilizar.
- **Edge Function administrativa:** realiza operações privilegiadas de criação de usuários e emissão do fluxo de definição de senha.
- **Interface web:** apresenta formulários e estados, mas não deve ser considerada a única barreira de segurança.

A função administrativa identificada no histórico do projeto é `cpam-admin-create-user`. Operações administrativas devem permanecer no backend, protegidas por validação de autorização. Chaves privilegiadas do Supabase não devem ser incluídas no JavaScript público do navegador.

As políticas de banco de dados (RLS) continuam sendo necessárias para proteger os registros mesmo quando alguém tenta acessar dados fora da interface normal.

## 8. Organização técnica conhecida

| Local | Responsabilidade |
|---|---|
| `index.html` | Estrutura da tela, estilos responsivos, formulários e integração do cliente Supabase |
| `#authScreen` | Contêiner da experiência de autenticação |
| `.login-card` | Cartão principal da tela |
| `.login-brand` | Painel institucional da versão desktop |
| `.login-panel` | Área do formulário |
| `.login-card-logo` | Área da marca na versão mobile |
| `.login-mobile-institution` | Título e subtítulo institucionais mobile |
| `cpam-admin-create-user` | Função de backend para criação administrativa de usuários e fluxo de senha inicial |
| Supabase Auth | Identidade, sessão e atualização/recuperação de senha |
| Supabase `banco_cirurgias` | Dados de perfil e regras de acesso associadas ao sistema |

Os nomes acima refletem os identificadores encontrados no código e no histórico de alterações consultado. A implementação pode evoluir; antes de modificar qualquer fluxo, deve-se conferir a versão atual dos arquivos e das funções.

## 9. Histórico de alterações relevantes

Os commits abaixo foram identificados no histórico do repositório e registram etapas importantes da construção:

| Commit | Alteração |
|---|---|
| `93eeabe` | Refinamento da identidade visual e da composição responsiva do login |
| `f84d8e4` | Atualização do layout de autenticação para celulares |
| `2eda230` | Refinamento do hero mobile e dos espaçamentos responsivos |
| `cd963b0` | Logo do login em branco monocromático |
| `7583227` | Uso da marca CPAM branca no hero mobile |
| `6f9e88b` | Centralização da logo e da identificação mobile |
| `2f9489f` | Aumento da logo e da tipografia institucional mobile |
| `29ca092` | Links privados de definição de senha com validade de 24 horas |
| `b08a35f` | Correção: modal de link de senha inserido no DOM principal |
| `6a2122f` | Reforço do tratamento do link de definição inicial de senha |
| `abff3b5` | Correção do retorno à sessão após definir a senha inicial |
| `8551293` | Alinhamento à esquerda e aumento da marca no login mobile |
| `09b1a55` | Redução do tamanho e dos espaçamentos para evitar estouro vertical |
| `0846c38` | Centralização novamente, mantendo a apresentação mobile compacta |

Os identificadores abreviados podem ser usados para localizar os commits completos no GitHub.

## 10. Critérios para futuras alterações

Para preservar o funcionamento da tela e evitar regressões, alterações futuras devem seguir estas orientações:

1. Não reescrever a autenticação apenas para modificar o visual.
2. Não remover o tratamento dos links de recuperação e de definição inicial de senha.
3. Não expor tokens, senhas, chaves privadas ou credenciais de SMTP.
4. Manter a criação administrativa de contas no backend.
5. Preservar a separação entre cadastro, autorização e permissões.
6. Manter os estilos específicos de mobile limitados ao `#authScreen`, evitando efeitos colaterais nos módulos internos.
7. Em celulares, priorizar a visibilidade do formulário e do botão **Criar conta**. A marca deve permanecer proporcional e os espaçamentos não devem empurrar ações importantes para fora da tela.
8. Preservar a identidade CPAM: verde institucional, branco, contraste legível e aparência limpa.
9. Antes de alterar a função `cpam-admin-create-user`, verificar as regras atuais de token, validade, uso único e autorização administrativa.
10. Testar os fluxos de entrada, saída, recuperação, definição inicial de senha e cadastro após mudanças funcionais.

## 11. Verificações e limites deste relatório

Este documento foi elaborado a partir do histórico de implementação e dos commits consultados no repositório. Ele registra decisões e correções conhecidas, mas não substitui uma auditoria de segurança nem uma bateria de testes automatizados.

Não foi realizada, durante a elaboração deste relatório, uma nova validação visual em aparelhos físicos nem um teste completo de entrega de e-mail. A confirmação de funcionamento de cada integração deve ser feita no ambiente correspondente (aplicação, Supabase e provedor SMTP).

---

**Registro de manutenção:** este arquivo deve ser atualizado sempre que houver mudança estrutural no login, nos métodos de autenticação, no cadastro de usuários, na emissão de links temporários ou no layout responsivo.
