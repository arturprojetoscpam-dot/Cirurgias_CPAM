        const SUPABASE_URL='https://uazilxyspnycvntxcxzu.supabase.co';
        const SUPABASE_PUBLISHABLE_KEY='sb_publishable_gfCUsl8E1eDT4eJSG6qghg_Q0juc4uP';
        const supabaseClient=supabase.createClient(SUPABASE_URL,SUPABASE_PUBLISHABLE_KEY,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:true}});
        // Mantém a recuperação de senha isolada do fluxo normal de restauração da sessão.
        let cpamRecoveryRedirect=new URLSearchParams(window.location.search).get('redefinir-senha')==='1';
        const CPAM_SESSION_CONTROL_KEY='cpam_session_control_v1';
        const CPAM_IDLE_TIMEOUT_MS=30*60*1000;
        const CPAM_MAX_SESSION_MS=8*60*60*1000;
        let cpamSessionTimer=null,cpamLastActivityWrite=0;
        function cpamReadSessionControl(){try{const salvo=localStorage.getItem(CPAM_SESSION_CONTROL_KEY);if(salvo)return JSON.parse(salvo);const legado=sessionStorage.getItem(CPAM_SESSION_CONTROL_KEY);if(legado){localStorage.setItem(CPAM_SESSION_CONTROL_KEY,legado);sessionStorage.removeItem(CPAM_SESSION_CONTROL_KEY);return JSON.parse(legado);}return null;}catch(_){return null;}}
        function cpamWriteSessionControl(value){try{localStorage.setItem(CPAM_SESSION_CONTROL_KEY,JSON.stringify(value));}catch(_){ }}
        function cpamClearSessionControl(){if(cpamSessionTimer)clearTimeout(cpamSessionTimer);cpamSessionTimer=null;try{localStorage.removeItem(CPAM_SESSION_CONTROL_KEY);sessionStorage.removeItem(CPAM_SESSION_CONTROL_KEY);}catch(_){}}
        function cpamSessionExpired(control){const now=Date.now();return !control||!Number.isFinite(control.startedAt)||!Number.isFinite(control.lastActivityAt)||now-control.startedAt>=CPAM_MAX_SESSION_MS||now-control.lastActivityAt>=CPAM_IDLE_TIMEOUT_MS;}
        function cpamScheduleSessionExpiry(){
            if(cpamSessionTimer)clearTimeout(cpamSessionTimer);
            const control=cpamReadSessionControl();if(!control)return;
            const deadline=Math.min(control.startedAt+CPAM_MAX_SESSION_MS,control.lastActivityAt+CPAM_IDLE_TIMEOUT_MS);
            cpamSessionTimer=setTimeout(()=>{const latest=cpamReadSessionControl();if(cpamSessionExpired(latest))void cpamExpireSession();else cpamScheduleSessionExpiry();},Math.max(1000,deadline-Date.now()+50));
        }
        function cpamStartSessionControl(userId,newSession=false){
            const now=Date.now();let control=cpamReadSessionControl();
            if(newSession)control={userId,startedAt:now,lastActivityAt:now};
            else if(!control||control.userId!==userId)return false;
            if(cpamSessionExpired(control)){cpamWriteSessionControl(control);void cpamExpireSession();return false;}
            cpamWriteSessionControl(control);cpamScheduleSessionExpiry();return true;
        }
        async function cpamExpireSession(){
            cpamClearSessionControl();
            try{await supabaseClient.auth.signOut({scope:'local'});}catch(_){}
            mostrarLogin();
            mostrarMensagemAuth('Sua sessão expirou por inatividade ou pelo limite de duração. Entre novamente para continuar.');
        }
        function cpamRegisterActivity(){
            const control=cpamReadSessionControl();if(!control)return;
            const now=Date.now();
            if(cpamSessionExpired(control)){void cpamExpireSession();return;}
            if(now-cpamLastActivityWrite<15000)return;
            cpamLastActivityWrite=now;control.lastActivityAt=now;cpamWriteSessionControl(control);cpamScheduleSessionExpiry();
        }
        ['pointerdown','keydown','touchstart','scroll'].forEach(eventName=>document.addEventListener(eventName,cpamRegisterActivity,{passive:true}));
        let timedLocalResultado=null,vitaiConfigurado=false,vitaiEstado='desconhecido',vitaiVerificacaoEmAndamento=false;
        let pacienteModalAtual=null,cirurgiaModalAtual=null,checklistCirurgiaOriginal=null,abrirChecklistAoSalvar=false,salvamentoCirurgiaEmConfirmacao=false,telaAnteriorCirurgia='historico',telaAnteriorDetalhes='historico',cirurgiasPacienteModal=[],usuarioAtual=null,perfilAtual=null,todosRegistros=[],registrosFiltrados=[],paginaAtual=1,carregandoPerfil=false,loginEnviadoPorClique=false,pacienteSelecionado=null,pacientesEncontrados=[],timerBuscaPaciente=null,pacientesPagina=[],paginaPacientes=1,totalPacientes=0,timerListaPacientes=null,pacienteHistoricoAtual=null,termoListaPacientes='',telaAnteriorCadastroPaciente='pesquisa',modoEdicaoPaciente=false,edicaoPacienteSemCirurgia=false,timerDuplicidadeNomePaciente=null,sequenciaDuplicidadeNomePaciente=0;
        window.cpamApacGetProfile=()=>perfilAtual;
        const itensPorPagina=15;
        let acessoGastroAtual=false, profissionalGastroAtual=null, gastroAtendimentosCache=[], gastroProfissionaisCache=[], gastroLaudosAgendaCache={}, gastroPacienteSelecionado=null, gastroUsuariosCache=[], gastroVinculosCache=[], gastroDocumentosCache=[], gastroMedicosRegulacaoCache=null, gastroPacientesPesquisaCache=[], gastroPaginaPesquisa=1;
        const ROTULOS_PERFIL={administrador:'Administrador',odontologista:'Odontologista',coordenacao:'Coordenação',cadastro:'Cadastro',consulta:'Consulta',regulacao:'Regulação',bloco:'Bloco Cirúrgico'};


        // Controlador isolado da tela de carregamento. Sem polling e sem interferir nas tarefas.
        const cpamLoadingController={active:0,timer:null,hideTimer:null,progressTimer:null,progressStartedAt:0,progressAtual:0,progressAlvo:0};
        function cpamLoadingAtualizar(percentual,titulo,subtitulo){
            const alvo=Math.max(cpamLoadingController.progressAlvo,Math.min(95,Math.max(0,Number(percentual)||0)));
            cpamLoadingController.progressAlvo=alvo;
            const overlay=document.getElementById('cpamLoadingOverlay');
            if(titulo){const el=overlay?.querySelector('.cpam-loading-title');if(el)el.textContent=titulo;}
            if(subtitulo){const el=overlay?.querySelector('.cpam-loading-subtitle');if(el)el.textContent=subtitulo;}
        }
        function cpamLoadingMostrar(animarPreenchimento=false){
            const overlay=document.getElementById('cpamLoadingOverlay');if(!overlay)return;
            // Login e Acesso Rápido nunca usam o overlay global.
            // A proteção pela seção visível também cobre transições de rota e tarefas tardias.
            const rotaAtualLoading=typeof caminhoAtual==='function'?caminhoAtual():'';
            const secaoInicio=document.getElementById('secInicio');
            const inicioVisivel=!!secaoInicio&&!secaoInicio.classList.contains('hidden')&&secaoInicio.style.display!=='none';
            if(rotaAtualLoading==='/'||rotaAtualLoading==='/login'||rotaAtualLoading==='/inicio'||inicioVisivel){
                cpamLoadingOcultar();
                return;
            }
            if(animarPreenchimento)cpamLoadingIniciarPercentual();
            overlay.classList.add('is-visible');overlay.setAttribute('aria-hidden','false');
        }
        function cpamLoadingIniciarPercentual(){
            if(cpamLoadingController.progressTimer)clearInterval(cpamLoadingController.progressTimer);
            cpamLoadingController.progressAtual=0;cpamLoadingController.progressAlvo=8;
            const barra=document.querySelector('#cpamLoadingOverlay .cpam-loading-indicator');
            const mascara=document.querySelector('#cpamLoadingOverlay .cpam-logo-color-mask');
            const texto=document.getElementById('cpamLoadingPercent');
            const atualizar=()=>{
                const diferenca=cpamLoadingController.progressAlvo-cpamLoadingController.progressAtual;
                if(Math.abs(diferenca)>0.01)cpamLoadingController.progressAtual+=diferenca>0?Math.min(diferenca,Math.max(0.12,diferenca*0.18)):Math.max(diferenca,Math.min(-0.12,diferenca*0.18));
                const progresso=Math.max(0,Math.min(100,cpamLoadingController.progressAtual));
                const percentual=Math.min(95,Math.floor(progresso));
                if(barra)barra.style.transform='scaleX('+(progresso/100)+')';
                if(mascara)mascara.style.clipPath='inset(0 '+(100-progresso)+'% 0 0)';
                if(texto)texto.textContent=percentual+'%';
                if(progresso>=95&&cpamLoadingController.progressTimer){clearInterval(cpamLoadingController.progressTimer);cpamLoadingController.progressTimer=null;}
            };
            atualizar();cpamLoadingController.progressTimer=setInterval(atualizar,25);
        }
        function cpamLoadingOcultar(){
            if(cpamLoadingController.progressTimer){clearInterval(cpamLoadingController.progressTimer);cpamLoadingController.progressTimer=null;}
            const barra=document.querySelector('#cpamLoadingOverlay .cpam-loading-indicator');if(barra)barra.style.transform='scaleX(0)';
            const texto=document.getElementById('cpamLoadingPercent');if(texto)texto.textContent='0%';
            cpamLoadingController.progressAtual=0;cpamLoadingController.progressAlvo=0;
            const overlay=document.getElementById('cpamLoadingOverlay');if(!overlay)return;
            overlay.classList.remove('is-visible');overlay.setAttribute('aria-hidden','true');
            const mascara=overlay.querySelector('.cpam-logo-color-mask');if(mascara){mascara.style.clipPath='inset(0 100% 0 0)';}
        }
        function cpamLoadingIniciar(){
            cpamLoadingController.active++;
            if(cpamLoadingController.hideTimer){clearTimeout(cpamLoadingController.hideTimer);cpamLoadingController.hideTimer=null;}
            if(cpamLoadingController.active===1){
                if(cpamLoadingController.timer)clearTimeout(cpamLoadingController.timer);
                // Exibe apenas quando a operação realmente ultrapassa o tempo de resposta imediata.
                cpamLoadingController.timer=setTimeout(()=>{if(cpamLoadingController.active>0)cpamLoadingMostrar(true);},120);
            }
        }
        function cpamLoadingFinalizar(){
            cpamLoadingController.active=Math.max(0,cpamLoadingController.active-1);
            if(cpamLoadingController.active!==0)return;
            if(cpamLoadingController.timer){clearTimeout(cpamLoadingController.timer);cpamLoadingController.timer=null;}
            const overlay=document.getElementById('cpamLoadingOverlay');
            if(overlay&&overlay.classList.contains('is-visible')){
                cpamLoadingController.progressAlvo=100;cpamLoadingController.progressAtual=100;
                const mascara=overlay.querySelector('.cpam-logo-color-mask');
                if(mascara)mascara.style.clipPath='inset(0 0% 0 0)';
                const barra=document.querySelector('#cpamLoadingOverlay .cpam-loading-indicator');if(barra)barra.style.transform='scaleX(1)';
                const texto=document.getElementById('cpamLoadingPercent');if(texto)texto.textContent='100%';
                // Conclui o preenchimento visual e mantém a tela por um instante para
                // que o usuário perceba o logotipo totalmente colorido antes do fade-out.
                if(cpamLoadingController.hideTimer)clearTimeout(cpamLoadingController.hideTimer);
                cpamLoadingController.hideTimer=setTimeout(()=>{
                    cpamLoadingController.hideTimer=null;
                    if(cpamLoadingController.active===0)cpamLoadingOcultar();
                },220);
            }else cpamLoadingOcultar();
        }
        async function cpamExecutarComLoading(acao,tempoMinimo=0){
            const inicio=Date.now();
            cpamLoadingIniciar();
            if(tempoMinimo>0)cpamLoadingMostrar(true);
            try{return await acao();}
            finally{
                const restante=Math.max(0,tempoMinimo-(Date.now()-inicio));
                if(restante>0)await new Promise(resolve=>setTimeout(resolve,restante));
                cpamLoadingFinalizar();
            }
        }

        window.addEventListener('DOMContentLoaded',async function(){
            document.getElementById('Data_da_Cirurgia').value=cpamHojeLocalISO();
            // A sessão é restaurada uma única vez por getSession().
            // O listener fica responsável apenas por recuperação de senha e logout.
            supabaseClient.auth.onAuthStateChange(function(evento,sessao){
                if(evento==='SIGNED_IN'&&sessao?.user?.id)cpamStartSessionControl(sessao.user.id,true);
                if(evento==='PASSWORD_RECOVERY'){cpamRecoveryRedirect=true;mostrarNovaSenha();return;}
                if(evento==='SIGNED_OUT'){
                    cpamClearSessionControl();
                    const telaAuth=document.getElementById('authScreen');
                    if(telaAuth&&telaAuth.classList.contains('hidden'))mostrarLogin();
                }
            });
            // A restauração inicial da sessão não deve acionar a tela global de carregamento.
            // O Acesso Rápido abre diretamente; o indicador fica reservado às operações dos módulos.
            // Renderiza as rotas públicas antes de consultar/restaurar a sessão Supabase.
            // Assim, uma falha de getSession nunca substitui /cadastro por /login.
            const rotaPublicaCadastro=caminhoAtual()==='/cadastro';
            const rotaPublicaCadastroConcluido=caminhoAtual()==='/cadastro/confirmado';
            if(rotaPublicaCadastro)mostrarCadastro(false);
            else if(rotaPublicaCadastroConcluido)mostrarCadastroConcluido('', '', false);
            const {data,error}=await supabaseClient.auth.getSession();
            if(error){
                if(rotaPublicaCadastro||rotaPublicaCadastroConcluido){
                    mostrarMensagemAuth('Não foi possível verificar uma sessão anterior. Você pode continuar nesta página ou tentar novamente.',false);
                }else mostrarLogin();
                return;
            }
            if(cpamInitialSetupToken){if(window.history?.replaceState)window.history.replaceState({},document.title,window.location.pathname);mostrarDefinicaoSenhaInicial();return;}
            if(cpamRecoveryRedirect){
                if(data.session&&data.session.user){mostrarNovaSenha();}
                else{cpamRecoveryRedirect=false;mostrarLogin();mostrarMensagemAuth('O link de recuperação é inválido ou expirou. Solicite um novo link.');}
            }else if(caminhoAtual()==='/cadastro'){
                // A rota pública de cadastro tem prioridade sobre qualquer sessão restaurada.
                // Isso impede que uma sessão antiga/inativa redirecione o visitante para /login.
                mostrarCadastro(false);
                if(data.session?.user)await supabaseClient.auth.signOut({scope:'local'});
            }else if(caminhoAtual()==='/cadastro/confirmado'){
                mostrarCadastroConcluido('', '', false);
                if(data.session?.user)await supabaseClient.auth.signOut({scope:'local'});
            }else if(data.session&&data.session.user){await ativarSessao(data.session.user);}
            else mostrarLogin();
        });

        function mostrarMensagemAuth(mensagem,sucesso){
            const el=document.getElementById('authMensagem');el.textContent=mensagem;
            el.setAttribute('role',!sucesso&&document.getElementById('authScreen')?.classList.contains('is-cadastro-rota')?'alert':'status');
            el.setAttribute('aria-live',sucesso?'polite':'assertive');
            el.className='mt-4 rounded-xl p-3 text-xs '+(sucesso?'bg-emerald-50 text-emerald-700':'bg-rose-50 text-rose-700');el.classList.remove('hidden');
        }
        function ocultarMensagemAuth(){
            const el=document.getElementById('authMensagem');el.textContent='';el.classList.add('hidden');
            document.getElementById('authReenviarConfirmacao')?.classList.add('hidden');
        }
        async function reenviarConfirmacaoCadastro(){
            const email=document.getElementById('loginEmail').value.trim();
            if(!email){mostrarMensagemAuth('Informe o e-mail cadastrado para reenviarmos a confirmação.');return;}
            const botao=document.getElementById('authReenviarConfirmacao');
            botao.disabled=true;botao.textContent='Enviando...';
            try{
                const {error}=await supabaseClient.auth.resend({type:'signup',email:email,options:{emailRedirectTo:'https://cirurgiascpam.vercel.app/login'}});
                if(error)throw error;
                mostrarMensagemAuth('Enviamos um novo link de confirmação. Verifique sua caixa de entrada e também o spam.',true);
            }catch(error){
                console.error('Erro ao reenviar confirmação de e-mail:',error);
                mostrarMensagemAuth('Não foi possível reenviar agora. Aguarde um pouco e tente novamente.');
                botao.classList.remove('hidden');
            }finally{
                botao.disabled=false;botao.textContent='Reenviar e-mail de confirmação';
            }
        }
        function cpamRemoverLayoutRolagemCadastro(){
            const tela=document.getElementById('authScreen');
            const propriedades=['position','inset','top','right','bottom','left','width','height','min-height','max-height','overflow','overflow-x','overflow-y','display','padding','align-items','justify-content'];
            [document.documentElement,document.body,tela].forEach(el=>{
                if(!el)return;
                propriedades.forEach(p=>el.style.removeProperty(p));
            });
            const card=tela?.querySelector('.login-card');
            const painel=tela?.querySelector('.login-panel');
            const wrap=tela?.querySelector('.login-form-wrap');
            [card,painel,wrap].forEach(el=>{
                if(!el)return;
                ['position','height','min-height','max-height','overflow','overflow-x','overflow-y','flex','margin','padding'].forEach(p=>el.style.removeProperty(p));
            });
        }
        function cpamAplicarLayoutRolagemCadastro(){
            const html=document.documentElement,body=document.body,tela=document.getElementById('authScreen');
            if(!html||!body||!tela)return;
            const set=(el,props)=>Object.entries(props).forEach(([p,v])=>el.style.setProperty(p,v,'important'));
            set(html,{'height':'auto','min-height':'100%','max-height':'none','overflow-x':'hidden','overflow-y':'auto'});
            set(body,{'display':'block','position':'relative','width':'100%','height':'auto','min-height':'100vh','max-height':'none','overflow-x':'hidden','overflow-y':'auto','overscroll-behavior-y':'auto'});
            set(tela,{'position':'relative','inset':'auto','top':'auto','right':'auto','bottom':'auto','left':'auto','display':'block','box-sizing':'border-box','width':'100%','height':'auto','min-height':'100vh','max-height':'none','margin':'0','padding':'12px 12px calc(52px + env(safe-area-inset-bottom, 0px))','overflow':'visible','overflow-x':'visible','overflow-y':'visible'});
            const card=tela.querySelector('.login-card');
            const painel=tela.querySelector('.login-panel');
            const wrap=tela.querySelector('.login-form-wrap');
            const form=document.getElementById('formCadastro');
            set(card,{'display':'grid','grid-template-columns':'minmax(0,.72fr) minmax(0,1fr)','position':'relative','width':'min(100%,1120px)','height':'auto','min-height':'0','max-height':'none','margin':'0 auto','overflow':'visible','flex':'0 0 auto'});
            set(painel,{'display':'flex','flex-direction':'column','justify-content':'flex-start','align-items':'stretch','width':'auto','height':'auto','min-height':'0','max-height':'none','overflow':'visible','flex':'initial'});
            set(wrap,{'display':'block','width':'100%','height':'auto','min-height':'0','max-height':'none','margin':'0 auto','padding':'24px 20px calc(56px + env(safe-area-inset-bottom, 0px))','overflow':'visible'});
            set(form,{'display':'grid','height':'auto','min-height':'0','max-height':'none','overflow':'visible','padding-bottom':'16px'});
            if(window.matchMedia('(max-width: 850px)').matches){
                set(tela,{'padding':'10px 10px calc(56px + env(safe-area-inset-bottom, 0px))','align-items':'flex-start','justify-content':'flex-start'});
                set(card,{'display':'flex','flex-direction':'column','width':'100%','max-width':'600px','grid-template-columns':'minmax(0,1fr)'});
                set(painel,{'width':'100%','min-height':'0'});
                set(wrap,{'max-width':'none','padding':'22px 18px calc(60px + env(safe-area-inset-bottom, 0px))'});
            }
            requestAnimationFrame(()=>window.scrollTo(0,0));
        }
        function mostrarLogin(atualizarHistorico=true){
            cpamRemoverLayoutRolagemCadastro();
            const colunaInstitucional=document.querySelector('#authScreen > .login-card > .login-brand');
            colunaInstitucional?.style.removeProperty('display');
            document.querySelector('#authScreen .login-mobile-brand-card')?.style.removeProperty('display');
            document.getElementById('authScreen').classList.remove('is-registering','is-cadastro-rota');
            document.getElementById('authScreen').scrollTop=0;
            if(typeof cpamTelasInicializadas!=='undefined'){cpamTelasInicializadas.clear();cpamScrollTelas.clear();cpamCacheTelasUsuarioId=null;cpamUltimoDestinoVisivel=null;}
            cpamClearSessionControl();
            usuarioAtual=null;perfilAtual=null;todosRegistros=[];registrosFiltrados=[];
            if(atualizarHistorico)definirRota('/login',true);
            document.getElementById('appShell').classList.add('hidden');document.getElementById('authScreen').classList.remove('hidden');
            document.getElementById('authLogin').classList.remove('hidden');document.getElementById('authCadastro').classList.add('hidden');document.getElementById('authCadastroSucesso')?.classList.add('hidden');document.getElementById('authGoogleNickname').classList.add('hidden');document.getElementById('authRecuperarSenha').classList.add('hidden');document.getElementById('authNovaSenha').classList.add('hidden');ocultarMensagemAuth();
        }
/* Carrega os módulos clínicos somente depois da autenticação. */
let cpamModulosClinicosPromise=null;
async function cpamCarregarModulosClinicos(){
  if(window.__cpamModulosClinicosCarregados&&typeof window.cpamLaudoApacAbrir==='function')return;
  if(window.__cpamModulosClinicosCarregados&&typeof window.cpamLaudoApacAbrir!=='function'){
    window.__cpamModulosClinicosCarregados=false;
    cpamModulosClinicosPromise=null;
  }
  if(cpamModulosClinicosPromise)return cpamModulosClinicosPromise;
  cpamModulosClinicosPromise=(async()=>{
    const estilos=['/evolucao-medica.css?v=20261201-4','/laudo-internacao.css?v=20261208-03','/laudo-apac.css?v=20261222-nome-paciente-1','/odontologia.css?v=20261228-odonto-permissions-3'];
    await Promise.all(estilos.map(href=>new Promise((resolve,reject)=>{
      if(document.querySelector('link[data-cpam-modulo-style="'+href+'"]'))return resolve();
      const link=document.createElement('link');
      link.rel='stylesheet';link.href=href;link.dataset.cpamModuloStyle=href;
      let timer=setTimeout(()=>{link.remove();reject(new Error('Tempo esgotado ao carregar estilo clínico: '+href));},12000);
      link.onload=()=>{clearTimeout(timer);resolve()};
      link.onerror=()=>{clearTimeout(timer);link.remove();reject(new Error('Falha ao carregar estilo clínico: '+href));};
      document.head.appendChild(link);
    })));
    const scripts=[
      '/evolucao-medica.js?v=20261222-apac-cache-2',
      '/checklist-cirurgia-segura.js?v=20261220-04',
      '/laudo-internacao.js?v=20261209-06',
      '/laudo-apac.js?v=20261222-nome-paciente-1',
      '/receituario-medico.js?v=20261204-03',
      '/controle-biopsias.js?v=20261220-01',
      '/odontologia.js?v=20261228-odonto-permissions-3'
    ];
    for(const src of scripts){
      if(window.__cpamScriptsClinicos&&window.__cpamScriptsClinicos[src])continue;
      await new Promise((resolve,reject)=>{
        const script=document.createElement('script');
        script.src=src;script.async=false;script.dataset.cpamModulo=src;
        let timer=setTimeout(()=>{script.remove();reject(new Error('Tempo esgotado ao carregar módulo clínico: '+src));},15000);
        script.onload=()=>{
          clearTimeout(timer);
          window.__cpamScriptsClinicos=window.__cpamScriptsClinicos||{};
          window.__cpamScriptsClinicos[src]=true;
          resolve();
        };
        script.onerror=()=>{clearTimeout(timer);script.remove();reject(new Error('Falha ao carregar módulo clínico: '+src));};
        document.body.appendChild(script);
      });
    }
    if(typeof window.cpamLaudoApacAbrir!=='function')throw new Error('O módulo APAC foi baixado, mas não registrou cpamLaudoApacAbrir.');
    window.__cpamModulosClinicosCarregados=true;
  })().catch(error=>{cpamModulosClinicosPromise=null;window.__cpamModulosClinicosCarregados=false;throw error;});
  return cpamModulosClinicosPromise;
}
window.cpamCarregarModulosClinicos=cpamCarregarModulosClinicos;
        async function ativarSessao(usuario){
            if(carregandoPerfil||(usuarioAtual&&usuarioAtual.id===usuario.id&&perfilAtual))return;
            if(!cpamStartSessionControl(usuario.id,false)){
                await supabaseClient.auth.signOut({scope:'local'});
                mostrarLogin();
                mostrarMensagemAuth('Sua sessão expirou. Entre novamente para continuar.');
                return;
            }
            carregandoPerfil=true;
            try{
                const {data:perfil,error}=await supabaseClient.from('user_profiles').select('user_id,email,full_name,nickname,role,active,profissional_id').eq('user_id',usuario.id).maybeSingle();
                if(error)throw error;
                if(!perfil)throw new Error('Seu cadastro de acesso existe, mas o perfil ainda não foi criado. Solicite ao administrador a sincronização do seu usuário.');
                if(!perfil.nickname&&(usuario.app_metadata?.provider==='google'||usuario.identities?.some(function(identidade){return identidade.provider==='google';}))){mostrarConfiguracaoNicknameGoogle(usuario);return;}
                if(!perfil.active){await supabaseClient.auth.signOut();mostrarLogin();mostrarMensagemAuth('Seu cadastro foi recebido, mas seu acesso ainda não está liberado. Para solicitar a autorização, avise o administrador do sistema ou a coordenação do seu setor. Informe seu nome e o e-mail usado no cadastro. Você só poderá entrar após a liberação.',true);return;}
                usuarioAtual=usuario;perfilAtual=perfil;await atualizarAcessoGastro();await cpamCarregarPermissoesUsuario();regularAtualizarPermissaoGerenciarOrientacoes();
                if(caminhoAtual()==='/'||caminhoAtual()==='/login')definirRota('/inicio',true);
                document.getElementById('authScreen').classList.add('hidden');document.getElementById('appShell').classList.remove('hidden');
                const nomeExibicao=perfil.full_name||usuario.user_metadata?.full_name||usuario.email||perfil.email||'Usuário';
                document.getElementById('usuarioEmail').textContent=nomeExibicao;
                document.getElementById('usuarioEmailSecundario').textContent=usuario.email||perfil.email||'';
                document.getElementById('headerProfileFirstName').textContent=nomeExibicao.trim().split(/\s+/).slice(0,2).join(' ');
                document.getElementById('headerAvatar').textContent=nomeExibicao.trim().split(/\s+/).filter(Boolean).slice(0,2).map(p=>p[0]).join('').toUpperCase()||'CP';
                document.getElementById('sidebarNomeUsuario').textContent=perfil.full_name||usuario.user_metadata?.full_name||usuario.email||perfil.email||'Usuário';
                document.getElementById('sidebarPerfilUsuario').textContent=ROTULOS_PERFIL[perfil.role]||'Sem perfil';
                document.getElementById('usuarioPerfil').textContent=ROTULOS_PERFIL[perfil.role]||'Sem perfil';
                document.getElementById('btnUsuarios').classList.toggle('hidden',perfil.role!=='administrador');
                document.getElementById('navAuditoria').classList.toggle('hidden',perfil.role!=='administrador');
                document.getElementById('navUsuarios').classList.toggle('hidden',perfil.role!=='administrador');
                document.getElementById('navVinculosProfissionais').classList.toggle('hidden',perfil.role!=='administrador');
                document.getElementById('navAgendaProcedimentos').classList.toggle('hidden',!['administrador','coordenacao'].includes(perfil.role));
                document.getElementById('navMedicos').classList.toggle('hidden',!['administrador','coordenacao','cadastro'].includes(perfil.role));
                document.getElementById('navPesquisa').classList.remove('hidden');
                document.getElementById('navNovoPaciente')?.classList.toggle('hidden',!['administrador','coordenacao','cadastro'].includes(perfil.role));
                // navCancelamentos não faz parte do menu atual; validar elementos opcionais evita interromper a sessão.
                document.getElementById('navCancelamentos')?.classList.remove('hidden');
                document.getElementById('navDashboards')?.classList.remove('hidden');
                cpamAplicarPermissoesMenu();
                document.getElementById('secPacientes').classList.add('hidden');document.getElementById('secHistoricoCirurgias').classList.add('hidden');
                document.getElementById('secCadastroPaciente').classList.add('hidden');document.getElementById('secFormulario').classList.add('hidden');
                atualizarBadgeConexao(true,'Sessão autenticada');atualizarBadgeVITAI('desconhecido','VERIFICAÇÃO NÃO SOLICITADA');resolverRotaAtual();
            }catch(error){console.error(error);await supabaseClient.auth.signOut();mostrarLogin();mostrarMensagemAuth('Não foi possível validar seu perfil: '+error.message);}
            finally{carregandoPerfil=false;}
        }
        (function restaurarEmailSalvo(){try{const salvo=localStorage.getItem('cpam_login_email');if(salvo){document.getElementById('loginEmail').value=salvo;document.getElementById('lembrarAcesso').checked=true;}}catch(e){console.warn('Não foi possível restaurar o e-mail salvo.');}})();
        (function restaurarEmailSalvo(){try{const salvo=localStorage.getItem('cpam_login_email');if(salvo){document.getElementById('loginEmail').value=salvo;document.getElementById('lembrarAcesso').checked=true;}const check=document.getElementById('lembrarAcesso');check.addEventListener('change',()=>{try{if(check.checked)localStorage.setItem('cpam_login_email',document.getElementById('loginEmail').value.trim());else localStorage.removeItem('cpam_login_email');}catch(e){console.warn('Não foi possível salvar a preferência de acesso.');}});document.getElementById('loginEmail').addEventListener('change',()=>{try{if(check.checked)localStorage.setItem('cpam_login_email',document.getElementById('loginEmail').value.trim());}catch(e){}});}catch(e){console.warn('Não foi possível restaurar o e-mail salvo.');}})();

        let verificacaoNicknameCadastroEmAndamento=false;
        let usuarioGoogleAguardandoNickname=null;
        function mostrarCadastro(atualizarHistorico=true){
            if(atualizarHistorico)definirRota('/cadastro',false);
            const tela=document.getElementById('authScreen');
            // Na rota /cadastro mobile, oculta diretamente a coluna lateral duplicada.
            // O card institucional arredondado do formulário continua sendo o cabeçalho exibido.
            const colunaInstitucional=tela.querySelector(':scope > .login-card > .login-brand');
            if(colunaInstitucional && window.matchMedia('(max-width:850px)').matches){
                colunaInstitucional.style.setProperty('display','none','important');
            }
            const cabecalhoMobile=tela.querySelector('.login-mobile-brand-card');
            if(cabecalhoMobile && window.matchMedia('(max-width:850px)').matches){
                cabecalhoMobile.style.setProperty('display','flex','important');
            }
            tela.classList.remove('hidden','is-registering');
            tela.classList.add('is-cadastro-rota');
            tela.scrollTop=0;
            cpamAplicarLayoutRolagemCadastro();
            document.getElementById('appShell').classList.add('hidden');
            document.getElementById('authLogin').classList.add('hidden');
            document.getElementById('authNovaSenha').classList.add('hidden');
            document.getElementById('authRecuperarSenha').classList.add('hidden');
            document.getElementById('authGoogleNickname').classList.add('hidden');
            document.getElementById('authCadastroSucesso').classList.add('hidden');
            document.getElementById('authCadastro').classList.remove('hidden');
            ocultarMensagemAuth();
        }
        function mostrarCadastroConcluido(nome='',email='',atualizarHistorico=true){
            if(atualizarHistorico)definirRota('/cadastro/confirmado',true);
            const tela=document.getElementById('authScreen');
            tela.classList.remove('hidden','is-registering');
            tela.classList.add('is-cadastro-rota');
            tela.scrollTop=0;
            cpamAplicarLayoutRolagemCadastro();
            document.getElementById('appShell').classList.add('hidden');
            ['authLogin','authCadastro','authNovaSenha','authRecuperarSenha','authGoogleNickname'].forEach(id=>{const el=document.getElementById(id);if(el){el.classList.add('hidden');el.style.setProperty('display','none','important');}});
            document.getElementById('authCadastroSucesso').classList.remove('hidden');
            ocultarMensagemAuth();
        }
        function mostrarCadastroConcluido(nome='',email='',atualizarHistorico=true){
            // Mantém a confirmação na rota de cadastro e preserva a rolagem natural da página.
            const tela=document.getElementById('authScreen');
            tela.classList.remove('hidden','is-registering');
            tela.classList.add('is-cadastro-rota');
            cpamAplicarLayoutRolagemCadastro();
            document.getElementById('appShell').classList.add('hidden');
            ['authLogin','authCadastro','authNovaSenha','authRecuperarSenha','authGoogleNickname'].forEach(id=>{const el=document.getElementById(id);if(el){el.classList.add('hidden');el.style.setProperty('display','none','important');}});
            document.getElementById('authCadastroSucesso').classList.remove('hidden');
            tela.scrollTop=0;
            ocultarMensagemAuth();
        }
        function mostrarConfiguracaoNicknameGoogle(usuario){
            usuarioGoogleAguardandoNickname=usuario;
            document.getElementById('appShell').classList.add('hidden');
            document.getElementById('authScreen').classList.remove('hidden');
            document.getElementById('authLogin').classList.add('hidden');
            document.getElementById('authCadastro').classList.add('hidden');
            document.getElementById('authNovaSenha').classList.add('hidden');
            document.getElementById('authGoogleNickname').classList.remove('hidden');
            ocultarMensagemAuth();
        }
        async function verificarNicknameCadastro(){
            const campo=document.getElementById('cadastroNickname'),status=document.getElementById('cadastroNicknameStatus');
            const nickname=campo.value.toLowerCase().replace(/\s+/g,'').trim();
            campo.value=nickname;
            if(!nickname){status.textContent='Identificação única exibida no sistema.';status.className='login-field-hint';return false;}
            const {data,error}=await supabaseClient.functions.invoke('account-nickname',{body:{action:'check',nickname:nickname}});
            if(error){status.textContent='Não foi possível verificar agora. Tente novamente.';status.className='login-field-hint unavailable';return false;}
            const disponivel=data?.available===true;
            status.textContent=disponivel?'Nickname disponível.':'Esse nickname já está em uso. Escolha outro.';
            status.className='login-field-hint '+(disponivel?'available':'unavailable');
            return disponivel;
        }
        function formatarCPFUsuario(campo){
            const numeros=campo.value.replace(/\D/g,'').slice(0,11);
            campo.value=numeros.replace(/(\d{3})(\d)/,'$1.$2').replace(/(\d{3})(\d)/,'$1.$2').replace(/(\d{3})(\d{1,2})$/,'$1-$2');
        }
        function validarCPFUsuario(valor){
            const cpf=String(valor||'').replace(/\D/g,'');
            if(cpf.length!==11||/^(\d)\1{10}$/.test(cpf))return false;
            let soma=0;for(let i=0;i<9;i++)soma+=Number(cpf[i])*(10-i);
            let digito=(soma*10)%11;if(digito===10)digito=0;if(digito!==Number(cpf[9]))return false;
            soma=0;for(let i=0;i<10;i++)soma+=Number(cpf[i])*(11-i);
            digito=(soma*10)%11;if(digito===10)digito=0;
            return digito===Number(cpf[10]);
        }
        let cpamLinkSenhaAtual={nome:'',email:'',url:'',expiresAt:null};
        let cpamInitialSetupToken=new URLSearchParams(window.location.search).get('definir-senha')||null;
        function abrirModalLinkSenha(nome,email,url,expiresAt){
            if(!url)throw new Error('O sistema não retornou o link de criação de senha.');
            cpamLinkSenhaAtual={nome,email,url,expiresAt};
            document.getElementById('cpamLinkSenhaNome').textContent=nome||'—';
            document.getElementById('cpamLinkSenhaEmail').textContent=email||'—';
            document.getElementById('cpamLinkSenhaUrl').value=url;
            document.getElementById('cpamLinkSenhaExpira').textContent='Válido até '+new Date(expiresAt).toLocaleString('pt-BR');
            const modal=document.getElementById('cpamLinkSenhaModal');modal.classList.remove('hidden');modal.classList.add('flex');
        }
        function fecharModalLinkSenha(){const modal=document.getElementById('cpamLinkSenhaModal');modal.classList.add('hidden');modal.classList.remove('flex');}
        async function copiarLinkSenhaCPAM(){
            const url=cpamLinkSenhaAtual.url;if(!url)return;
            try{await navigator.clipboard.writeText(url);exibirToast('Link copiado. Encaminhe ao funcionário.','sucesso');}
            catch(e){const campo=document.getElementById('cpamLinkSenhaUrl');campo.select();try{document.execCommand('copy');exibirToast('Link copiado.','sucesso');}catch(_){exibirToast('Selecione e copie o link manualmente.','erro');}}
        }
        function enviarLinkSenhaWhatsApp(){
            if(!cpamLinkSenhaAtual.url)return;
            const msg='Olá, '+(cpamLinkSenhaAtual.nome||'')+'. Seu acesso ao Sistema CPAM foi cadastrado. Use este link individual para criar sua senha de forma privada: '+cpamLinkSenhaAtual.url+' . O link é válido por 24 horas e só pode ser utilizado uma vez.';
            window.open('https://wa.me/?text='+encodeURIComponent(msg),'_blank','noopener,noreferrer');
        }
        async function gerarNovoLinkSenha(userId){
            if(!perfilAtual||perfilAtual.role!=='administrador')return;
            const botoes=Array.from(document.querySelectorAll('#gridUsuarios button'));
            const botao=botoes.find(b=>b.getAttribute('onclick')?.includes(userId)&&b.textContent.includes('Gerar novo link'));
            if(botao){botao.disabled=true;botao.textContent='Gerando...';}
            try{
                const {data,error}=await supabaseClient.functions.invoke('cpam-admin-create-user',{body:{action:'regenerate_link',user_id:userId}});
                if(error){let msg='Não foi possível gerar um novo link.';try{const r=await error.context?.json();if(r?.error)msg=r.error;}catch(_){}throw new Error(msg);}
                if(!data?.ok)throw new Error(data?.error||'Não foi possível gerar um novo link.');
                abrirModalLinkSenha(data.name||'',data.email||'',data.setup_link,data.expires_at);
                await carregarUsuarios();
            }catch(e){console.error('Erro ao renovar link de senha:',e);exibirToast(e.message||'Não foi possível gerar um novo link.','erro');}
            finally{if(botao){botao.disabled=false;botao.innerHTML='<i class="fa-solid fa-link mr-1"></i>Gerar novo link';}}
        }
        function mostrarDefinicaoSenhaInicial(){
            document.getElementById('appShell').classList.add('hidden');
            document.getElementById('authScreen').classList.remove('hidden');
            document.getElementById('authLogin').classList.add('hidden');
            document.getElementById('authCadastro').classList.add('hidden');
            document.getElementById('authGoogleNickname').classList.add('hidden');
            document.getElementById('authRecuperarSenha').classList.add('hidden');
            document.getElementById('authNovaSenha').classList.remove('hidden');
            document.querySelector('#authNovaSenha .login-title').textContent='Definir senha de acesso';
            document.querySelector('#authNovaSenha .login-subtitle').textContent='Crie sua senha privada. Este link é individual, válido por 24 horas e só pode ser usado uma vez.';
            const botao=document.querySelector('#authNovaSenha button[type="submit"]');
            if(botao)botao.innerHTML='<span>CRIAR SENHA E CONCLUIR</span><i class="fa-solid fa-check"></i>';
            ocultarMensagemAuth();
            document.getElementById('novaSenha').value='';
            document.getElementById('confirmaNovaSenha').value='';
        }
        function limparTokenDefinicaoSenha(){
            cpamInitialSetupToken=null;
            if(window.history?.replaceState)window.history.replaceState({},document.title,window.location.pathname);
        }
        async function concluirDefinicaoSenhaInicial(senha){
            const token=cpamInitialSetupToken;
            if(!token)throw new Error('Link inválido. Solicite um novo link ao administrador.');
            const {data,error}=await supabaseClient.functions.invoke('cpam-admin-create-user',{body:{action:'complete_setup',token,password:senha}});
            if(error){let msg='Não foi possível definir sua senha.';try{const r=await error.context?.json();if(r?.error)msg=r.error;}catch(_){}throw new Error(msg);}
            if(!data?.ok)throw new Error(data?.error||'Não foi possível definir sua senha.');
            limparTokenDefinicaoSenha();
            document.getElementById('novaSenha').value='';
            document.getElementById('confirmaNovaSenha').value='';
            const {data:sessionData}=await supabaseClient.auth.getSession();
            if(sessionData?.session?.user){
                if(usuarioAtual?.id===sessionData.session.user.id&&perfilAtual){
                    document.getElementById('authScreen').classList.add('hidden');
                    document.getElementById('appShell').classList.remove('hidden');
                }else await ativarSessao(sessionData.session.user);
            }else{mostrarLogin();mostrarMensagemAuth('Sua senha foi criada com sucesso. Agora você já pode entrar no Sistema CPAM com seu e-mail ou CPF e a senha que acabou de definir.',true);}
        }
        function abrirModalCadastroConcluido(nome,email){
            document.getElementById('cpamCadastroNomeModal').textContent=nome||'—';
            document.getElementById('cpamCadastroEmailModal').textContent=email||'—';
            document.getElementById('cpamCadastroConcluido').classList.add('is-open');
            document.body.style.overflow='hidden';
            setTimeout(()=>document.querySelector('#cpamCadastroConcluido button')?.focus(),50);
        }
        function fecharModalCadastroConcluido(){
            document.getElementById('cpamCadastroConcluido')?.classList.remove('is-open');
            document.body.style.overflow='';
        }
        function textoDadosCadastroConcluido(){
            const nome=document.getElementById('cpamCadastroNomeModal')?.textContent||'';
            const email=document.getElementById('cpamCadastroEmailModal')?.textContent||'';
            return 'Cadastro no Sistema CPAM — solicitação de autorização\nNome: '+nome+'\nE-mail: '+email+'\nMeu acesso está aguardando autorização. Solicito, por gentileza, a liberação pelo coordenador do meu setor.';
        }
        async function copiarDadosCadastroConcluido(){
            const texto=textoDadosCadastroConcluido();
            try{await navigator.clipboard.writeText(texto);exibirToast('Nome e e-mail copiados. Envie os dados ao seu coordenador.','sucesso');}
            catch(e){const campo=document.createElement('textarea');campo.value=texto;campo.style.position='fixed';campo.style.opacity='0';document.body.appendChild(campo);campo.select();try{document.execCommand('copy');exibirToast('Dados copiados. Envie ao seu coordenador.','sucesso');}catch(_){exibirToast('Não foi possível copiar automaticamente. Selecione os dados no modal.','erro');}campo.remove();}
        }
        function compartilharDadosCadastroWhatsApp(){
            const texto=encodeURIComponent(textoDadosCadastroConcluido());
            window.open('https://wa.me/?text='+texto,'_blank','noopener,noreferrer');
        }
        async function criarUsuarioPeloAdmin(evento){
            evento.preventDefault();
            if(!perfilAtual||perfilAtual.role!=='administrador'){exibirToast('Somente o administrador pode criar usuários.','erro');return;}
            const nome=document.getElementById('adminNovoNome').value.trim().replace(/\s+/g,' ');
            const email=document.getElementById('adminNovoEmail').value.trim().toLowerCase();
            const cpf=document.getElementById('adminNovoCpf').value.replace(/\D/g,'');
            const funcao=document.getElementById('adminNovaFuncao').value.trim().replace(/\s+/g,' ');
            const nickname=document.getElementById('adminNovoNickname').value.trim().replace(/\s+/g,' ');
            const role=document.getElementById('adminNovoPerfil').value;
            const approval_status=document.getElementById('adminNovoStatus').value;
            if(!nome||!email||!cpf||!funcao||!nickname){exibirToast('Preencha todos os campos do novo usuário.','erro');return;}
            if(!validarCPFUsuario(cpf)){exibirToast('Informe um CPF válido.','erro');return;}
            const botao=document.getElementById('btnCriarUsuarioAdmin');
            botao.disabled=true;botao.innerHTML='<i class="fa-solid fa-spinner fa-spin"></i> Criando usuário...';
            try{
                const {data:checagem,error:erroNickname}=await supabaseClient.functions.invoke('account-nickname',{body:{action:'check',nickname}});
                if(erroNickname)throw erroNickname;
                if(checagem?.available!==true)throw new Error('Este nickname já está em uso. Escolha outro.');
                const {data,error}=await supabaseClient.functions.invoke('cpam-admin-create-user',{body:{name:nome,email,cpf,institutional_function:funcao,nickname,role,approval_status}});
                if(error){let detalhe='Não foi possível criar o usuário.';try{const resposta=await error.context?.json();if(resposta?.error)detalhe=resposta.error;}catch(_){}throw new Error(detalhe);}
                if(!data?.ok)throw new Error(data?.error||'Não foi possível criar o usuário.');
                document.getElementById('formCriarUsuarioAdmin').reset();
                abrirModalLinkSenha(data.user?.name||nome,data.user?.email||email,data.setup_link,data.expires_at);
                await carregarUsuarios();
            }catch(error){console.error('Erro ao criar usuário pela Administração:',error);exibirToast(error.message||'Não foi possível criar o usuário.','erro');}
            finally{botao.disabled=false;botao.innerHTML='<i class="fa-solid fa-user-plus"></i> Criar usuário';}
        }
        function atualizarFuncaoCadastro(){
            const setor=document.getElementById('cadastroFuncaoSetor');
            const outroWrap=document.getElementById('cadastroFuncaoOutroWrap');
            const outro=document.getElementById('cadastroFuncaoOutro');
            const destino=document.getElementById('cadastroFuncao');
            if(!setor||!destino)return;
            const ehOutro=setor.value==='Outro';
            outroWrap?.classList.toggle('hidden',!ehOutro);
            if(outro)outro.required=ehOutro;
            destino.value=ehOutro?(outro?.value||'').trim():setor.value;
        }
        function normalizarNicknameCadastro(campo){
            campo.value=campo.value.toLowerCase().replace(/\s+/g,'').replace(/[^a-z0-9._-]/g,'');
            const status=document.getElementById('cadastroNicknameStatus');
            if(status){status.textContent='Identificação única exibida no sistema.';status.className='login-field-hint';}
        }
        function validarCPFVisualCadastro(){
            const campo=document.getElementById('cadastroCpf');
            if(!campo||!campo.value.trim())return true;
            const valido=validarCPFUsuario(campo.value);
            campo.setCustomValidity(valido?'':'Informe um CPF válido.');
            campo.setAttribute('aria-invalid',String(!valido));
            return valido;
        }
        function atualizarForcaSenhaCadastro(){
            const senha=document.getElementById('cadastroSenha')?.value||'';
            const barra=document.getElementById('cadastroSenhaForcaBar');
            const texto=document.getElementById('cadastroSenhaForcaTexto');
            if(!barra||!texto)return;
            let pontos=0;
            if(senha.length>=8)pontos++;
            if(/[a-z]/.test(senha)&&/[A-Z]/.test(senha))pontos++;
            if(/\d/.test(senha))pontos++;
            if(/[^A-Za-z0-9]/.test(senha))pontos++;
            const nivel=!senha?'':pontos<=1?'Fraca':pontos<=2?'Média':'Forte';
            barra.style.width=(!senha?0:pontos<=1?30:pontos<=2?65:100)+'%';
            barra.style.background=!senha?'#e2e8f0':pontos<=1?'#dc2626':pontos<=2?'#d97706':'#16a34a';
            texto.textContent=nivel||'Mínimo de 8 caracteres';
            validarConfirmacaoSenhaCadastro();
        }
        function validarConfirmacaoSenhaCadastro(){
            const senha=document.getElementById('cadastroSenha')?.value||'';
            const confirmacao=document.getElementById('cadastroConfirmaSenha')?.value||'';
            const status=document.getElementById('cadastroConfirmaStatus');
            const campo=document.getElementById('cadastroConfirmaSenha');
            if(!status||!campo)return true;
            const coincide=!confirmacao||senha===confirmacao;
            status.textContent=!confirmacao?'':coincide?'As senhas coincidem.':'As senhas não coincidem.';
            status.style.color=!confirmacao?'#64748b':coincide?'#16a34a':'#dc2626';
            campo.setCustomValidity(coincide?'':'As senhas não coincidem.');
            return coincide;
        }
        async function cadastrarUsuario(evento){
            evento.preventDefault();
            ocultarMensagemAuth();
            const nome=document.getElementById('cadastroNome').value.trim().replace(/\s+/g,' ');
            const cpf=document.getElementById('cadastroCpf').value.replace(/\D/g,'');
            atualizarFuncaoCadastro();
            const funcao=document.getElementById('cadastroFuncao').value.trim().replace(/\s+/g,' ');
            const email=document.getElementById('cadastroEmail').value.trim().toLowerCase();
            const nickname=document.getElementById('cadastroNickname').value.toLowerCase().replace(/\s+/g,'').trim();
            const senha=document.getElementById('cadastroSenha').value;
            const confirmacao=document.getElementById('cadastroConfirmaSenha').value;
            if(!nome||nome.split(' ').filter(Boolean).length<2){mostrarMensagemAuth('Informe seu nome completo, incluindo nome e sobrenome.');document.getElementById('cadastroNome').focus();return;}
            if(!cpf||!funcao||!email||!nickname){mostrarMensagemAuth('Preencha todos os campos do cadastro.');return;}
            if(!validarCPFUsuario(cpf)){mostrarMensagemAuth('Informe um CPF válido.');document.getElementById('cadastroCpf').focus();return;}
            if(!validarConfirmacaoSenhaCadastro()){mostrarMensagemAuth('A confirmação precisa ser idêntica à senha.');document.getElementById('cadastroConfirmaSenha').focus();return;}
            if(nickname.length>40){mostrarMensagemAuth('O nickname deve ter no máximo 40 caracteres.');document.getElementById('cadastroNickname').focus();return;}
            if(senha.length<8){mostrarMensagemAuth('A senha deve ter pelo menos 8 caracteres.');document.getElementById('cadastroSenha').focus();return;}
            if(senha!==confirmacao){mostrarMensagemAuth('A confirmação precisa ser idêntica à senha.');document.getElementById('cadastroConfirmaSenha').focus();return;}
            const botao=document.getElementById('btnCadastrar');
            const textoOriginal='<span>Enviar solicitação</span><i class="fa-solid fa-arrow-right"></i>';
            const executarComPrazo=(promessa,etapa)=>Promise.race([
                promessa,
                new Promise((_,rejeitar)=>setTimeout(()=>rejeitar(new Error('A verificação de '+etapa+' demorou mais que o esperado. Verifique sua conexão e tente novamente.')),25000))
            ]);
            const mensagemErroCadastro=(erro)=>{
                const msg=String(erro?.message||erro||'').toLowerCase();
                if(msg.includes('user_profiles_cpf_digits_uidx')||msg.includes('cpf'))return 'Este CPF já possui cadastro no sistema. Confira os dados ou procure a Administração.';
                if(msg.includes('already registered')||msg.includes('already been registered')||msg.includes('user already registered'))return 'Este e-mail já possui cadastro. Tente entrar ou recuperar sua senha.';
                if(msg.includes('signup')&&(msg.includes('disabled')||msg.includes('not allowed')))return 'O cadastro público está desabilitado no serviço de autenticação. A Administração precisa liberar essa configuração.';
                if(msg.includes('password')&&(msg.includes('short')||msg.includes('least')))return 'A senha precisa ter pelo menos 8 caracteres.';
                if(msg.includes('rate limit')||msg.includes('too many'))return 'Muitas tentativas em pouco tempo. Aguarde alguns minutos e tente novamente.';
                if(msg.includes('nickname')||msg.includes('duplicate key'))return 'Este nome de usuário já está em uso. Escolha outro.';
                return erro?.message||'Não foi possível concluir a solicitação. Tente novamente.';
            };
            botao.disabled=true;
            botao.setAttribute('aria-busy','true');
            botao.innerHTML='<span>ENVIANDO SOLICITAÇÃO...</span><i class="fa-solid fa-spinner fa-spin"></i>';
            try{
                mostrarMensagemAuth('Validando seus dados. Aguarde a confirmação do envio.',true);
                const {data:resultadoNickname,error:erroNickname}=await executarComPrazo(
                    supabaseClient.functions.invoke('account-nickname',{body:{action:'check',nickname:nickname}}),
                    'disponibilidade do nome de usuário'
                );
                if(erroNickname)throw erroNickname;
                if(resultadoNickname?.available!==true){
                    document.getElementById('cadastroNicknameStatus').textContent='Esse nickname já está em uso. Escolha outro.';
                    document.getElementById('cadastroNicknameStatus').className='login-field-hint unavailable';
                    throw new Error('Este nome de usuário já está em uso. Escolha outro.');
                }
                const {data,error}=await executarComPrazo(
                    supabaseClient.auth.signUp({
                        email:email,
                        password:senha,
                        options:{
                            data:{nickname:nickname,full_name:nome,cpf:cpf,institutional_function:funcao,signup_source:'cpam_public'},
                            emailRedirectTo:'https://cirurgiascpam.vercel.app/login'
                        }
                    }),
                    'criação da conta'
                );
                if(error)throw error;
                if(!data?.user)throw new Error('O serviço de autenticação não confirmou a criação da conta. Tente novamente.');
                if(data.session)await supabaseClient.auth.signOut();
                document.getElementById('formCadastro').reset();
                mostrarCadastroConcluido(nome,email);
            }catch(error){
                console.error('Falha ao enviar solicitação de cadastro:',error);
                mostrarMensagemAuth(mensagemErroCadastro(error));
            }finally{
                botao.disabled=false;
                botao.removeAttribute('aria-busy');
                botao.innerHTML=textoOriginal;
            }
        }
async function entrar(evento){
            evento.preventDefault();
            ocultarMensagemAuth();
            const botao=document.getElementById('btnEntrar');
            botao.disabled=true;botao.textContent='Autenticando...';
            const executarLogin=async()=>{
                try{
                    const identificador=document.getElementById('loginEmail').value.trim();
                    const senha=document.getElementById('loginSenha').value;
                    let usuario=null,erroAuth=null;
                    if(identificador.includes('@')){
                        const resultado=await supabaseClient.auth.signInWithPassword({email:identificador,password:senha});
                        usuario=resultado.data?.user||null;erroAuth=resultado.error||null;
                    }else{
                        const cpf=identificador.replace(/\D/g,'');
                        if(cpf.length!==11){mostrarMensagemAuth('Informe um e-mail válido ou um CPF com 11 números.');return;}
                        const resultado=await supabaseClient.functions.invoke('cpam-login-cpf',{body:{cpf,password:senha}});
                        if(resultado.error){
                            let mensagem='Não foi possível entrar. Confira o CPF e a senha.';
                            try{const detalhe=await resultado.error.context?.json();if(detalhe?.error)mensagem=detalhe.error;}catch(_){}
                            mostrarMensagemAuth(mensagem);return;
                        }
                        const sessaoCpf=resultado.data;
                        if(!sessaoCpf?.access_token||!sessaoCpf?.refresh_token){mostrarMensagemAuth('Não foi possível concluir o login por CPF. Tente novamente.');return;}
                        const sessaoAplicada=await supabaseClient.auth.setSession({access_token:sessaoCpf.access_token,refresh_token:sessaoCpf.refresh_token});
                        usuario=sessaoAplicada.data?.user||sessaoCpf.user||null;erroAuth=sessaoAplicada.error||null;
                    }
                    if(erroAuth){
                        console.error('Falha na autenticação:',erroAuth);
                        if(erroAuth.code==='email_not_confirmed'){
                            mostrarMensagemAuth('Seu e-mail ainda não foi confirmado. Confirme pelo link enviado quando você criou sua conta. Depois da confirmação, o sistema verificará se seu acesso já foi autorizado pela Administração.');
                            document.getElementById('authReenviarConfirmacao').classList.remove('hidden');
                        }else if(erroAuth.code==='invalid_credentials'){
                            mostrarMensagemAuth('Não foi possível entrar. Confira o usuário e a senha.');
                        }else{
                            mostrarMensagemAuth('Não foi possível concluir o login neste momento. Tente novamente ou procure a Administração do sistema.');
                        }
                        return;
                    }
                    if(usuario){
                        cpamStartSessionControl(usuario.id,true);
                        await ativarSessao(usuario);
                    }
                }catch(error){
                    console.error('Erro inesperado no login:',error);
                    mostrarMensagemAuth(error?.message||'Ocorreu um erro ao tentar entrar. Tente novamente.');
                }
            };
            try{
                // A autenticação já possui feedback no próprio botão. Não usar o overlay
                // global aqui evita que ele atravesse a transição e cubra o Acesso Rápido.
                await executarLogin();
            }finally{
                botao.disabled=false;botao.innerHTML='<span>ACESSAR SISTEMA</span><i class="fa-solid fa-arrow-right"></i>';
            }
        }
        
        async function entrarComGoogle(){
            ocultarMensagemAuth();
            const {error}=await supabaseClient.auth.signInWithOAuth({
                provider:'google',
                options:{
                    redirectTo:'https://cirurgiascpam.vercel.app/login',
                    queryParams:{prompt:'select_account'}
                }
            });
            if(error)mostrarMensagemAuth('Não foi possível iniciar o acesso com Google. Verifique se o provedor está habilitado no Supabase.');
        }
        async function salvarNicknameGoogle(evento){
            evento.preventDefault();
            ocultarMensagemAuth();
            const nome=document.getElementById('googleNome').value.trim().replace(/\s+/g,' ');
            const cpf=document.getElementById('googleCpf').value.replace(/\D/g,'');
            const funcao=document.getElementById('googleFuncao').value.trim().replace(/\s+/g,' ');
            const nickname=document.getElementById('googleNickname').value.trim().replace(/\s+/g,' ');
            if(!nome||!funcao||!nickname){mostrarMensagemAuth('Preencha todos os campos.');return;}
            if(!validarCPFUsuario(cpf)){mostrarMensagemAuth('Informe um CPF válido.');return;}
            if(nickname.length>40){mostrarMensagemAuth('Informe um nickname com até 40 caracteres.');return;}
            const botao=document.getElementById('btnSalvarGoogleNickname');botao.disabled=true;
            botao.innerHTML='<span>VERIFICANDO...</span><i class="fa-solid fa-spinner fa-spin"></i>';
            try{
                const {data:resultadoNickname,error:erroVerificacao}=await supabaseClient.functions.invoke('account-nickname',{body:{action:'check',nickname:nickname}});
                if(erroVerificacao)throw erroVerificacao;
                if(resultadoNickname?.available!==true){mostrarMensagemAuth('Este nickname já está em uso. Escolha outro.');return;}
                const {error}=await supabaseClient.functions.invoke('account-nickname',{body:{action:'set',nickname:nickname,full_name:nome,cpf:cpf,institutional_function:funcao}});
                if(error){
                    const msg=String(error.message||'').toLowerCase();
                    const status=error.context?.status;
                    mostrarMensagemAuth(status===409||msg.includes('nickname')||error.code==='23505'?'Este nickname ou CPF já está cadastrado. Confira os dados.':'Não foi possível salvar seus dados. Tente novamente.');
                    return;
                }
                const {data:perfil,error:erroPerfil}=await supabaseClient.from('user_profiles').select('active,nickname').eq('user_id',usuarioGoogleAguardandoNickname.id).single();
                if(erroPerfil)throw erroPerfil;
                const usuario=usuarioGoogleAguardandoNickname;
                usuarioGoogleAguardandoNickname=null;
                if(!perfil.active){
                    await supabaseClient.auth.signOut();
                    mostrarLogin();
                    abrirModalCadastroConcluido(nome,usuario.email||'');
                    return;
                }
                document.getElementById('authGoogleNickname').classList.add('hidden');
                await ativarSessao(usuario);
            }catch(error){
                console.error(error);
                mostrarMensagemAuth('Não foi possível concluir seu cadastro. Verifique os dados e tente novamente.');
            }finally{
                botao.disabled=false;botao.innerHTML='<span>CONTINUAR</span><i class="fa-solid fa-arrow-right"></i>';
            }
        }
        function solicitarRecuperacao(){
            ocultarMensagemAuth();
            const campoLogin=document.getElementById('loginEmail');
            const emailInformado=(campoLogin?.value||'').trim();
            const campoRecuperacao=document.getElementById('recuperarEmail');
            campoRecuperacao.value=emailInformado.includes('@')?emailInformado:'';
            document.getElementById('authLogin').classList.add('hidden');
            document.getElementById('authCadastro').classList.add('hidden');
            document.getElementById('authGoogleNickname').classList.add('hidden');
            document.getElementById('authNovaSenha').classList.add('hidden');
            document.getElementById('authRecuperarSenha').classList.remove('hidden');
            document.getElementById('authScreen').classList.remove('hidden');
            document.getElementById('appShell').classList.add('hidden');
            setTimeout(()=>campoRecuperacao.focus(),80);
        }
        async function enviarRecuperacaoSenha(evento){
            evento.preventDefault();
            ocultarMensagemAuth();
            const email=document.getElementById('recuperarEmail').value.trim().toLowerCase();
            const botao=document.getElementById('btnEnviarRecuperacao');
            if(!email){mostrarMensagemAuth('Informe o e-mail cadastrado.');return;}
            botao.disabled=true;
            botao.innerHTML='<span>ENVIANDO...</span><i class="fa-solid fa-spinner fa-spin"></i>';
            try{
                const {error}=await supabaseClient.auth.resetPasswordForEmail(email,{
                    redirectTo:'https://cirurgiascpam.vercel.app/login?redefinir-senha=1'
                });
                if(error)throw error;
                mostrarMensagemAuth('Se esse e-mail estiver cadastrado, enviaremos uma mensagem com o link para redefinir sua senha. Verifique também a caixa de spam.',true);
                document.getElementById('recuperarEmail').value=email;
            }catch(error){
                console.error('Erro ao solicitar recuperação de senha:',error);
                mostrarMensagemAuth(mensagemErroAmigavel(error,'Não foi possível enviar o e-mail agora. Aguarde alguns instantes e tente novamente.'));
            }finally{
                botao.disabled=false;
                botao.innerHTML='<span>ENVIAR LINK DE RECUPERAÇÃO</span><i class="fa-solid fa-paper-plane"></i>';
            }
        }
        function mostrarNovaSenha(){
            cpamRecoveryRedirect=true;
            document.getElementById('appShell').classList.add('hidden');
            document.getElementById('authScreen').classList.remove('hidden');
            document.getElementById('authLogin').classList.add('hidden');
            document.getElementById('authCadastro').classList.add('hidden');
            document.getElementById('authGoogleNickname').classList.add('hidden');
            document.getElementById('authRecuperarSenha').classList.add('hidden');
            document.getElementById('authNovaSenha').classList.remove('hidden');
            ocultarMensagemAuth();
            document.getElementById('novaSenha').value='';
            document.getElementById('confirmaNovaSenha').value='';
        }
        async function salvarNovaSenha(evento){
            evento.preventDefault();
            ocultarMensagemAuth();
            const senha=document.getElementById('novaSenha').value;
            const confirmacao=document.getElementById('confirmaNovaSenha').value;
            const botao=document.querySelector('#authNovaSenha button[type="submit"]');
            if(senha.length<8){mostrarMensagemAuth('A senha deve ter pelo menos 8 caracteres.');return;}
            if(senha!==confirmacao){mostrarMensagemAuth('As senhas não são iguais.');return;}
            if(botao){botao.disabled=true;botao.innerHTML='<span>SALVANDO...</span><i class="fa-solid fa-spinner fa-spin"></i>';}
            try{
                if(cpamInitialSetupToken){await concluirDefinicaoSenhaInicial(senha);return;}
                const {error}=await supabaseClient.auth.updateUser({password:senha});
                if(error)throw error;
                await supabaseClient.auth.signOut();
                cpamRecoveryRedirect=false;
                if(window.history?.replaceState)window.history.replaceState({},document.title,window.location.pathname);
                mostrarLogin();
                mostrarMensagemAuth('Senha atualizada com sucesso. Entre com sua nova senha.',true);
            }catch(error){
                console.error('Erro ao atualizar senha:',error);
                mostrarMensagemAuth(mensagemErroAmigavel(error,'Não foi possível atualizar a senha. Solicite um novo link de recuperação.'));
            }finally{
                if(botao){botao.disabled=false;botao.innerHTML=cpamInitialSetupToken?'<span>CRIAR SENHA E CONCLUIR</span><i class="fa-solid fa-check"></i>':'<span>SALVAR NOVA SENHA</span><i class="fa-solid fa-check"></i>';}
            }
        }
        async function sair(){const confirmou=await confirmarDialogo({titulo:'Encerrar sessão?',mensagem:'Deseja realmente sair do sistema?',detalhes:'Sua sessão será encerrada. Será necessário entrar novamente para continuar.',tipo:'atencao',textoConfirmar:'Sair do sistema',textoCancelar:'Continuar conectado'});if(!confirmou)return;const {error}=await supabaseClient.auth.signOut();if(error)exibirToast(mensagemErroAmigavel(error,'Não foi possível encerrar a sessão. Tente novamente.'),'erro');else mostrarLogin();}
        function atualizarBadgeConexao(ok,texto){
            const ind=document.getElementById('indicatorConexao'),txt=document.getElementById('textConexao');if(!ind||!txt)return;
            txt.textContent=texto;ind.className=ok?'w-2.5 h-2.5 rounded-full bg-emerald-400':'w-2.5 h-2.5 rounded-full bg-rose-500';
        }

        const CAMPOS_PACIENTE_MODAL='id,codigo_paciente,nome_paciente,data_nascimento,cns,nome_mae,sexo,telefone,municipio,endereco,bairro,cep,numero,numero_cadastro_ambulatorio,numero_be_vitai,cpf,created_at';
        function preencherCampo(id,valor){const el=document.getElementById(id);if(el)el.value=valor==null?'':String(valor);}
        function lerCampo(id){const el=document.getElementById(id);return el?el.value.trim():'';}
        function normalizarNomeComparacao(valor){return String(valor||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toUpperCase().replace(/[^A-Z0-9 ]/g,' ').replace(/\s+/g,' ').trim();}
        function limparAlertaDuplicidadePaciente(){if(timerDuplicidadeNomePaciente)clearTimeout(timerDuplicidadeNomePaciente);sequenciaDuplicidadeNomePaciente++;const box=document.getElementById('alertaDuplicidadePaciente');if(box){box.innerHTML='';box.classList.add('hidden');}}
        async function abrirHistoricoDoAlerta(id){
            if(!id)return;
            limparAlertaDuplicidadePaciente();
            fecharModalPaciente();
            try{await abrirHistoricoPaciente(id);}
            catch(error){console.error('Falha ao abrir histórico do paciente selecionado:',error);exibirToast(mensagemErroAmigavel(error,'Não foi possível abrir o cadastro e o histórico deste paciente. Tente novamente.'),'erro');}
        }
        async function verificarDuplicidadeNomePaciente(){
            if(timerDuplicidadeNomePaciente)clearTimeout(timerDuplicidadeNomePaciente);
            const box=document.getElementById('alertaDuplicidadePaciente'),nome=lerCampo('paciente_nome'),seq=++sequenciaDuplicidadeNomePaciente;
            if(!box)return;
            if(pacienteModalAtual||nome.trim().length<4){box.innerHTML='';box.classList.add('hidden');return;}
            box.classList.remove('hidden');box.innerHTML='<span class="font-semibold"><i class="fa-solid fa-magnifying-glass mr-1"></i>Verificando possíveis cadastros repetidos...</span>';
            timerDuplicidadeNomePaciente=setTimeout(async function(){
                try{
                    const termo=nome.trim().replace(/[%,_]/g,' ').replace(/\s+/g,' ');
                    const {data,error}=await supabaseClient.from('pacientes').select('id,codigo_paciente,nome_paciente,data_nascimento,nome_mae').ilike('nome_paciente','%'+termo+'%').order('nome_paciente',{ascending:true}).limit(8);
                    if(seq!==sequenciaDuplicidadeNomePaciente)return;
                    if(error)throw error;
                    const digitado=normalizarNomeComparacao(nome);
                    const encontrados=(data||[]).filter(p=>{const existente=normalizarNomeComparacao(p.nome_paciente);return existente.includes(digitado)||digitado.includes(existente);});
                    if(!encontrados.length){box.innerHTML='<span class="font-semibold text-emerald-800"><i class="fa-solid fa-check-circle mr-1"></i>Nenhum cadastro com esse trecho do nome foi encontrado.</span>';return;}
                    box.innerHTML='<div class="mb-1 font-bold"><i class="fa-solid fa-triangle-exclamation mr-1"></i>Possíveis cadastros existentes. Confira antes de criar outro:</div><p class="mb-2 text-[10px] font-semibold text-amber-900">Clique no paciente abaixo caso seja a pessoa que você está digitando. Você irá direto para o cadastro e o histórico de cirurgias.</p>'+encontrados.map(function(p){
                        const exato=normalizarNomeComparacao(p.nome_paciente)===digitado;
                        return '<button type="button" onclick="abrirHistoricoDoAlerta(\''+escaparHtml(p.id)+'\')" class="block w-full border-t border-amber-200 py-2 text-left first:border-0 hover:bg-amber-100 focus:bg-amber-100 focus:outline-none focus:ring-2 focus:ring-inset focus:ring-amber-500"><span class="block font-bold text-teal-900 underline decoration-dotted underline-offset-2">'+escaparHtml(p.nome_paciente||'Nome não informado')+(exato?' <span class="ml-1 rounded bg-rose-100 px-1.5 py-0.5 text-[9px] text-rose-800 no-underline">NOME IDÊNTICO</span>':'')+' <i class="fa-solid fa-arrow-up-right-from-square ml-1 text-[9px]"></i></span><span class="mt-0.5 block text-[10px] text-amber-900">Prontuário interno: '+escaparHtml(formatarCodigoPaciente(p.codigo_paciente))+' · Nascimento: '+escaparHtml(formatarData(p.data_nascimento))+(p.nome_mae?' · Mãe: '+escaparHtml(p.nome_mae):'')+'</span></button>';
                    }).join('')+'<p class="mt-1 text-[10px]">Se for outra pessoa, confira os demais dados antes de continuar o novo cadastro.</p>';
                }catch(error){if(seq!==sequenciaDuplicidadeNomePaciente)return;console.error('Falha ao verificar duplicidade:',error);box.innerHTML='<span class="font-semibold text-rose-800"><i class="fa-solid fa-circle-exclamation mr-1"></i>Não foi possível concluir a verificação. Tente novamente antes de salvar.</span>';}
            },450);
        }
        async function abrirCadastroPaciente(id,atualizarRota=true){
            if(!perfilAtual||!(['administrador','coordenacao','cadastro'].includes(perfilAtual.role)||(pacientesHojeUrgenciaCadastroAtivo&&perfilAtual.role==='bloco'))){exibirToast('Seu perfil não permite cadastrar ou editar pacientes.','erro');return;}
            telaAnteriorCadastroPaciente=pacientesHojeUrgenciaCadastroAtivo?'pacientesHoje':document.getElementById('secHistoricoCirurgias').classList.contains('hidden')?'pesquisa':'historico';
            document.getElementById('secPacientes').classList.add('hidden');document.getElementById('secHistoricoCirurgias').classList.add('hidden');const secCadastro=document.getElementById('secCadastroPaciente');secCadastro.classList.remove('hidden');secCadastro.style.removeProperty('display');
            document.querySelectorAll('#menuLateral [data-nav]').forEach(function(btn){const ativo=btn.getAttribute('data-nav')==='novoPaciente';btn.classList.toggle('nav-ativo',ativo);btn.setAttribute('aria-current',ativo?'page':'false');});
            limparAlertaDuplicidadePaciente();pacienteModalAtual=null;document.getElementById('formModalPaciente').reset();preencherCampo('paciente_codigo','');
            document.getElementById('painelConsultaTimedPaciente').classList.toggle('hidden',!!id);
            if(id){
                try{const {data,error}=await supabaseClient.from('pacientes').select(CAMPOS_PACIENTE_MODAL).eq('id',id).single();if(error)throw error;pacienteModalAtual=data;pacienteHistoricoAtual=data;if(atualizarRota)atualizarRotaPaciente(data.codigo_paciente);
                    preencherCampo('paciente_codigo',formatarCodigoPaciente(data.codigo_paciente));preencherCampo('paciente_prontuario',data.numero_cadastro_ambulatorio);preencherCampo('timedPacienteBe',data.numero_be_vitai);preencherCampo('paciente_cpf',data.cpf);preencherCampo('paciente_cns',data.cns);preencherCampo('paciente_nome',data.nome_paciente);preencherCampo('paciente_nascimento',normalizarDataParaInput(data.data_nascimento));preencherCampo('paciente_mae',data.nome_mae);preencherCampo('paciente_telefone',data.telefone);preencherCampo('paciente_cep',data.cep);preencherCampo('paciente_endereco',data.endereco);preencherCampo('paciente_numero',data.numero);preencherCampo('paciente_bairro',data.bairro);preencherCampo('paciente_municipio',data.municipio);
                    document.getElementById('tituloModalPaciente').textContent='Edição';document.getElementById('subtituloModalPaciente').textContent='(Cadastro de paciente)';document.getElementById('pacienteDadosContexto').textContent=' (Paciente: '+(data.nome_paciente||'Paciente')+' - Nº '+formatarCodigoPaciente(data.codigo_paciente)+')';await carregarHistoricoPacienteModal(data.id);
                }catch(error){exibirToast(mensagemErroAmigavel(error,'Não foi possível carregar os dados do paciente. Tente novamente.'),'erro');return;}
            }else{if(atualizarRota)atualizarRotaPaciente(null);pacienteHistoricoAtual=null;document.getElementById('tituloModalPaciente').textContent='Novo Cadastro';document.getElementById('subtituloModalPaciente').textContent='(Cadastro de paciente)';document.getElementById('pacienteDadosContexto').textContent=' (Paciente: Novo paciente - Nº Gerado ao Salvar)';await carregarHistoricoPacienteModal(null);}
            window.scrollTo({top:0,behavior:'auto'});
            if(!id){
                const campoBe=document.getElementById('timedPacienteBe');if(campoBe)campoBe.focus({preventScroll:true});
                // Uma única verificação sob demanda ao entrar no cadastro de novo paciente.
                // Não há polling: a próxima tentativa ocorre apenas em nova entrada ou busca explícita.
                if(usuarioAtual&&!vitaiVerificacaoEmAndamento)verificarStatusVITAI(true);
            }
            else{const campoNome=document.getElementById('paciente_nome');if(campoNome)campoNome.focus({preventScroll:true});}
        }
        function confirmarDialogo(opcoes){
            const cfg=Object.assign({titulo:'Confirmação',mensagem:'Deseja continuar?',detalhes:'',tipo:'confirmacao',textoConfirmar:'Confirmar',textoCancelar:'Voltar'},opcoes||{});
            return new Promise(function(resolve){
                const anterior=document.activeElement,overlay=document.createElement('div');
                const tipo=cfg.tipo==='perigo'?'danger':cfg.tipo==='atencao'?'attention':'';
                const icone=tipo==='danger'?'fa-triangle-exclamation':tipo==='attention'?'fa-circle-exclamation':'fa-circle-question';
                overlay.className='cpam-dialog-backdrop';
                const card=document.createElement('section');card.className='cpam-dialog-card';card.setAttribute('role','alertdialog');card.setAttribute('aria-modal','true');card.setAttribute('aria-labelledby','cpamDialogTitle');card.setAttribute('aria-describedby','cpamDialogMessage');
                if(cfg.tipo==='erro-formulario'){
                    card.style.width='min(100%,560px)';
                    const cab=document.createElement('header');cab.className='flex items-center justify-between gap-4 border-b-2 border-rose-700 px-5 py-4 sm:px-6';
                    const marca=document.createElement('img');marca.src='https://cirurgiascpam.vercel.app/LOGO-CPAM.svg';marca.alt='Logo CPAM';marca.className='max-h-14 w-auto max-w-[150px] object-contain';marca.onerror=function(){this.style.display='none';};
                    const inst=document.createElement('div');inst.className='text-right text-[9px] font-semibold leading-relaxed text-slate-500';inst.innerHTML='<div>COMPLEXO DE PEDIATRIA</div><div class="font-extrabold text-slate-800">ARLINDA MARQUES</div><div>ÁREA DA REGULAÇÃO</div>';
                    cab.appendChild(marca);cab.appendChild(inst);card.appendChild(cab);
                    const corpo=document.createElement('div');corpo.className='px-5 py-6 sm:px-6';
                    const titulo=document.createElement('h2');titulo.id='cpamDialogTitle';titulo.className='flex items-center gap-2 text-lg font-extrabold text-rose-800';titulo.innerHTML='<i class="fa-solid fa-circle-exclamation"></i> '+(cfg.titulo||'DADOS OBRIGATÓRIOS');
                    const mensagem=document.createElement('p');mensagem.id='cpamDialogMessage';mensagem.className='mt-3 rounded-xl border border-rose-200 border-l-4 border-l-rose-600 bg-rose-50 px-4 py-4 text-sm font-semibold leading-relaxed text-rose-950';mensagem.textContent=cfg.mensagem;
                    corpo.appendChild(titulo);corpo.appendChild(mensagem);
                    const orientacao=document.createElement('p');orientacao.className='mt-3 text-xs leading-relaxed text-slate-500';orientacao.textContent='Corrija a informação indicada para continuar com o agendamento.';corpo.appendChild(orientacao);card.appendChild(corpo);
                }else if(cfg.tipo==='agendamento'){
                    card.style.width='min(100%,760px)';card.style.maxHeight='min(92vh,900px)';card.style.overflowY='auto';
                    const cab=document.createElement('header');cab.className='grid grid-cols-1 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] gap-4 items-center border-b-2 border-emerald-800 px-5 py-4 sm:px-7';
                    const marca=document.createElement('div');marca.className='flex items-center justify-center sm:justify-start gap-3';
                    const logo=document.createElement('img');logo.src='https://cirurgiascpam.vercel.app/LOGO-CPAM.svg';logo.alt='Identidade visual do Complexo de Pediatria Arlinda Marques';logo.className='max-h-20 w-auto max-w-[190px] object-contain';logo.onerror=function(){this.style.display='none';};
                    marca.appendChild(logo);
                    const inst=document.createElement('div');inst.className='text-right text-[9px] sm:text-[10px] leading-relaxed text-slate-600';
                    inst.innerHTML='<div class="font-bold tracking-wide text-slate-800">GOVERNO DO ESTADO DA PARAÍBA</div><div>SUS — Sistema Único de Saúde</div><div>Secretaria de Estado da Saúde</div><div class="font-bold text-slate-900">COMPLEXO DE PEDIATRIA ARLINDA MARQUES</div><div>Ambulatório · Área da Regulação</div>';
                    cab.appendChild(marca);cab.appendChild(inst);card.appendChild(cab);
                    const corpo=document.createElement('div');corpo.className='px-5 py-5 sm:px-7 sm:py-6';
                    const faixa=document.createElement('div');faixa.className='mb-5 flex flex-wrap items-center justify-between gap-3';
                    const titulo=document.createElement('h2');titulo.id='cpamDialogTitle';titulo.className='text-xl sm:text-2xl font-extrabold tracking-wide text-slate-900';titulo.textContent='AGENDAMENTO INTERNO';
                    const selo=document.createElement('span');selo.className='rounded-lg border border-slate-300 bg-slate-100 px-3 py-2 text-[10px] font-bold tracking-wider text-slate-700';selo.textContent='CONFERÊNCIA DOS DADOS';
                    faixa.appendChild(titulo);faixa.appendChild(selo);corpo.appendChild(faixa);
                    const mensagem=document.createElement('p');mensagem.id='cpamDialogMessage';mensagem.className='mb-4 text-sm leading-relaxed text-slate-600';mensagem.textContent=cfg.mensagem;corpo.appendChild(mensagem);
                    const grade=document.createElement('div');grade.className='grid grid-cols-1 sm:grid-cols-2 gap-0 overflow-hidden rounded-xl border border-slate-200';
                    function campo(rotulo,valor,classes){
                        if(valor===undefined||valor===null||String(valor).trim()==='')return;
                        const box=document.createElement('div');box.className='min-w-0 border-b border-r border-slate-200 px-4 py-3 '+(classes||'');
                        const label=document.createElement('div');label.className='mb-1 text-[9px] font-bold tracking-widest text-slate-500';label.textContent=rotulo;
                        const value=document.createElement('div');value.className='break-words text-sm font-bold uppercase leading-snug text-slate-900';value.textContent=String(valor);
                        box.appendChild(label);box.appendChild(value);grade.appendChild(box);
                    }
                    campo('PACIENTE',cfg.dados?.nome,'sm:col-span-2 bg-white');
                    campo('PROCEDIMENTO / EXAME',cfg.dados?.procedimento,'sm:col-span-2 bg-white');
                    campo('DATA PREVISTA',cfg.dados?.data,'bg-slate-50');
                    campo('MÉDICO RESPONSÁVEL',cfg.dados?.medico,'bg-slate-50');
                    if(cfg.dados?.nomeMae)campo('NOME DA MÃE',cfg.dados.nomeMae,'bg-white');
                    if(cfg.dados?.telefone)campo('TELEFONE DE CONTATO',cfg.dados.telefone,'bg-white');
                    if(cfg.dados?.codigoBloco)campo('PRONTUÁRIO INTERNO DO BLOCO', '#'+String(cfg.dados.codigoBloco).padStart(7,'0'),'bg-slate-50');
                    if(cfg.dados?.ambulatorio)campo('PRONTUÁRIO AMBULATORIAL',cfg.dados.ambulatorio,'bg-slate-50');
                    corpo.appendChild(grade);
                    const alerta=document.createElement('div');alerta.className='mt-5 rounded-lg border border-amber-300 border-l-4 border-l-amber-500 bg-amber-50 px-4 py-3 text-xs leading-relaxed text-amber-950';
                    const alertaTitulo=document.createElement('div');alertaTitulo.className='mb-1 flex items-center gap-2 font-extrabold';alertaTitulo.innerHTML='<i class="fa-solid fa-circle-info"></i> ATENÇÃO';
                    const alertaTexto=document.createElement('p');alertaTexto.textContent='Se o paciente ainda não possuir cadastro definitivo, ele será cadastrado automaticamente, com a geração do seu prontuário interno do Bloco Cirúrgico.';
                    alerta.appendChild(alertaTitulo);alerta.appendChild(alertaTexto);corpo.appendChild(alerta);
                    const nota=document.createElement('p');nota.className='mt-3 text-[10px] leading-relaxed text-slate-500';nota.textContent='Confira cuidadosamente os dados antes de confirmar. O agendamento será encaminhado para acompanhamento pelo Bloco Cirúrgico.';corpo.appendChild(nota);
                    card.appendChild(corpo);
                }else{
                    const topo=document.createElement('div');topo.className='flex gap-4 p-5 sm:p-6';
                    const simbolo=document.createElement('div');simbolo.className='cpam-dialog-icon '+tipo;simbolo.innerHTML='<i class="fa-solid '+icone+'"></i>';simbolo.setAttribute('aria-hidden','true');
                    const conteudo=document.createElement('div');conteudo.className='min-w-0 flex-1';
                    const titulo=document.createElement('h2');titulo.id='cpamDialogTitle';titulo.className='text-base font-bold tracking-tight text-slate-900';titulo.textContent=cfg.titulo;
                    const mensagem=document.createElement('p');mensagem.id='cpamDialogMessage';mensagem.className='mt-2 text-sm leading-relaxed text-slate-600';mensagem.textContent=cfg.mensagem;
                    conteudo.appendChild(titulo);conteudo.appendChild(mensagem);
                    if(cfg.detalhes){const detalhes=document.createElement('div');detalhes.className='cpam-dialog-details mt-3';detalhes.textContent=cfg.detalhes;conteudo.appendChild(detalhes);}
                    topo.appendChild(simbolo);topo.appendChild(conteudo);card.appendChild(topo);
                }
                const acoes=document.createElement('div');acoes.className='cpam-dialog-actions sticky bottom-0';
                const cancelar=document.createElement('button');cancelar.type='button';cancelar.className='cpam-dialog-btn cpam-dialog-cancel';cancelar.textContent=cfg.textoCancelar;
                const confirmar=document.createElement('button');confirmar.type='button';confirmar.className='cpam-dialog-btn cpam-dialog-confirm '+(cfg.tipo==='erro-formulario'||tipo==='danger'?'danger':'');confirmar.textContent=cfg.tipo==='erro-formulario'?'Entendi':cfg.textoConfirmar;
                if(cfg.tipo==='erro-formulario')cancelar.classList.add('hidden');
                acoes.appendChild(cancelar);acoes.appendChild(confirmar);card.appendChild(acoes);overlay.appendChild(card);document.body.appendChild(overlay);
                let finalizado=false;
                function concluir(valor){if(finalizado)return;finalizado=true;document.removeEventListener('keydown',tecla);overlay.remove();if(anterior&&typeof anterior.focus==='function')anterior.focus({preventScroll:true});resolve(valor);}
                function tecla(evento){if(evento.key==='Escape'){evento.preventDefault();concluir(false);}else if(evento.key==='Tab'){const itens=[cancelar,confirmar],idx=itens.indexOf(document.activeElement);if(evento.shiftKey&&idx===0){evento.preventDefault();confirmar.focus();}else if(!evento.shiftKey&&idx===1){evento.preventDefault();cancelar.focus();}}}
                cancelar.addEventListener('click',function(){concluir(false);});confirmar.addEventListener('click',function(){if(typeof cfg.aoConfirmar==='function'){try{cfg.aoConfirmar();}catch(erro){console.error('Falha ao preparar a impressão:',erro);}}concluir(true);});
                overlay.addEventListener('click',function(evento){if(evento.target===overlay)concluir(false);});
                document.addEventListener('keydown',tecla);confirmar.focus();
            });
        }
        async function confirmarFecharModalPaciente(){
            const confirmou=await confirmarDialogo({titulo:'Sair do cadastro?',mensagem:'Deseja realmente cancelar e sair desta tela?',detalhes:'As informações que ainda não foram salvas serão perdidas.',tipo:'perigo',textoConfirmar:'Sim, sair',textoCancelar:'Continuar editando'});
            if(!confirmou)return;
            // Deixa o popstate restaurar a tela anterior pelo mesmo fluxo do botão Voltar do navegador.
            history.back();
        }
        function fecharModalPaciente(limparRota=true){
            document.getElementById('secCadastroPaciente').classList.add('hidden');
            if(pacientesHojeUrgenciaCadastroAtivo){
                pacientesHojeUrgenciaCadastroAtivo=false;pacientesHojeUrgenciaBeConsultada='';
                document.getElementById('secPacientesAgendadosHoje')?.classList.remove('hidden');
                document.getElementById('secPacientes')?.classList.add('hidden');
                document.getElementById('secHistoricoCirurgias')?.classList.add('hidden');
                if(limparRota)definirRota('/pacientes-agendados-hoje',true);
            }else if(telaAnteriorCadastroPaciente==='historico'&&pacienteHistoricoAtual){
                document.getElementById('secHistoricoCirurgias').classList.remove('hidden');
                if(limparRota)definirRota('/pacientes/'+encodeURIComponent(pacienteHistoricoAtual.codigo_paciente),true);
            }else{
                document.getElementById('secPacientes').classList.remove('hidden');document.getElementById('secHistoricoCirurgias').classList.add('hidden');carregarPacientes();
                if(limparRota)definirRota('/pacientes',true);
            }
            document.querySelectorAll('#menuLateral [data-nav]').forEach(function(btn){const ativo=btn.getAttribute('data-nav')==='pesquisa';btn.classList.toggle('nav-ativo',ativo);btn.setAttribute('aria-current',ativo?'page':'false');});
            window.scrollTo({top:0,behavior:'auto'});
        }
        function navegarCamposPacienteEnter(evento){
            if(evento.key!=='Enter'||evento.shiftKey)return;
            const alvo=evento.target;
            if(alvo instanceof HTMLElement&&alvo.id==='timedPacienteBe'){evento.preventDefault();consultarTimedLocal();return;}
            if(alvo instanceof HTMLElement&&alvo.tagName==='BUTTON')return;
            if(!(alvo instanceof HTMLElement)||!['INPUT','SELECT'].includes(alvo.tagName))return;
            const formulario=evento.currentTarget;
            if(!(formulario instanceof HTMLFormElement))return;
            evento.preventDefault();
            const elementos=Array.from(formulario.querySelectorAll('input:not([type="hidden"]),select,textarea,button'))
                .filter(function(el){
                    if(el.disabled||el.tabIndex<0||el.matches('button[onclick="confirmarFecharModalPaciente()"]'))return false;
                    if(!el.getClientRects().length)return false;
                    const estilo=window.getComputedStyle(el);
                    return estilo.visibility!=='hidden'&&estilo.display!=='none'&&!el.closest('[hidden],.hidden');
                });
            const indice=elementos.indexOf(alvo);
            if(indice<0)return;
            const proximo=elementos[indice+1];
            if(proximo)proximo.focus();
        }

        async function salvarPacienteModal(evento){
            evento.preventDefault();if(!perfilAtual||!(['administrador','coordenacao','cadastro'].includes(perfilAtual.role)||(pacientesHojeUrgenciaCadastroAtivo&&perfilAtual.role==='bloco')))return;
            if(pacientesHojeUrgenciaCadastroAtivo&&pacientesHojeUrgenciaBeConsultada!==lerCampo('timedPacienteBe')){exibirToast('Consulte primeiro a BE no VITAI pelo botão “Buscar e preencher” antes de salvar o cadastro de urgência.','aviso');return;}
            const eraEdicao=!!pacienteModalAtual;const cpfDigitado=lerCampo('paciente_cpf').replace(/\D/g,'');if(cpfDigitado&&cpfDigitado.length!==11){exibirToast('O CPF deve conter 11 números.','erro');return;}const nome=lerCampo('paciente_nome');if(!nome){exibirToast('Informe o nome completo do paciente.','erro');return;}
            const confirmarSalvamento=await confirmarDialogo({titulo:eraEdicao?'Salvar alterações?':'Confirmar cadastro?',mensagem:eraEdicao?'Deseja salvar as alterações realizadas neste paciente?':'Deseja concluir o cadastro deste paciente?',detalhes:'Confira os dados antes de continuar.',tipo:'confirmacao',textoConfirmar:eraEdicao?'Salvar alterações':'Cadastrar paciente'});if(!confirmarSalvamento)return;
            if(!eraEdicao){
                try{
                    const {data:possiveis,error:erroBusca}=await supabaseClient.from('pacientes').select('id,codigo_paciente,nome_paciente,data_nascimento').ilike('nome_paciente',nome.trim()).limit(5);
                    if(erroBusca)throw erroBusca;
                    if(possiveis&&possiveis.length){
                        const resumo=possiveis.map(p=>p.nome_paciente+' — prontuário '+formatarCodigoPaciente(p.codigo_paciente)+' — nascimento '+formatarData(p.data_nascimento)).join('\n');
                        const continuarMesmoNome=await confirmarDialogo({titulo:'Possível cadastro existente',mensagem:'Encontramos paciente(s) com o mesmo nome informado.',detalhes:resumo+'\n\nConfira os dados para evitar um cadastro duplicado.',tipo:'atencao',textoConfirmar:'Não é a mesma pessoa',textoCancelar:'Revisar cadastro'});if(!continuarMesmoNome)return;
                    }
                }catch(error){console.error(error);exibirToast('Não foi possível verificar duplicidade do nome. Tente novamente antes de salvar.','erro');return;}
            }
            const botao=document.getElementById('btnSalvarPacienteModal');botao.disabled=true;botao.innerHTML='<i class="fa-solid fa-spinner fa-spin mr-2"></i>Salvando...';
            const payload={nome_paciente:nome,numero_cadastro_ambulatorio:lerCampo('paciente_prontuario')||null,numero_be_vitai:lerCampo('timedPacienteBe')||null,cpf:lerCampo('paciente_cpf').replace(/\D/g,'')||null,cns:lerCampo('paciente_cns')||null,data_nascimento:dataInputParaBanco(lerCampo('paciente_nascimento'))||null,nome_mae:lerCampo('paciente_mae')||null,telefone:lerCampo('paciente_telefone')||null,cep:lerCampo('paciente_cep')||null,endereco:lerCampo('paciente_endereco')||null,numero:lerCampo('paciente_numero')||null,bairro:lerCampo('paciente_bairro')||null,municipio:lerCampo('paciente_municipio')||null};
            try{
                let resposta;if(pacienteModalAtual)resposta=await supabaseClient.from('pacientes').update(payload).eq('id',pacienteModalAtual.id).select(CAMPOS_PACIENTE_MODAL).single();
                else resposta=await supabaseClient.from('pacientes').insert([payload]).select(CAMPOS_PACIENTE_MODAL).single();
                if(resposta.error)throw resposta.error;
                pacienteModalAtual=resposta.data;pacienteHistoricoAtual=resposta.data;if(!eraEdicao&&!pacientesHojeUrgenciaCadastroAtivo)definirRota('/pacientes/'+encodeURIComponent(resposta.data.codigo_paciente)+'/editar',true);preencherCampo('paciente_codigo',formatarCodigoPaciente(resposta.data.codigo_paciente));document.getElementById('tituloModalPaciente').textContent='Edição';document.getElementById('subtituloModalPaciente').textContent='(Cadastro de paciente)';document.getElementById('pacienteDadosContexto').textContent=' (Paciente: '+(resposta.data.nome_paciente||'Paciente')+' - Nº '+formatarCodigoPaciente(resposta.data.codigo_paciente)+')';
                pacientesPagina=pacientesPagina.map(p=>p.id===resposta.data.id?resposta.data:p);
                pacientesEncontrados=pacientesEncontrados.map(p=>p.id===resposta.data.id?resposta.data:p);
                if(pacienteHistoricoAtual&&pacienteHistoricoAtual.id===resposta.data.id){pacienteHistoricoAtual=resposta.data;atualizarResumoPacienteHistorico(resposta.data);}
                await carregarHistoricoPacienteModal(resposta.data.id);await carregarPacientes();
                cpamBotaoMostrarSucesso(botao,eraEdicao?'Atualizado':'Salvo','<i class="fa-solid fa-floppy-disk mr-2"></i>Salvar Cadastro');
                exibirToast(eraEdicao?'Cadastro do paciente atualizado com sucesso.':'Paciente cadastrado com sucesso.','sucesso');
                if(pacientesHojeUrgenciaCadastroAtivo&&!eraEdicao)await pacientesHojePrepararRegistroUrgencia(resposta.data);
            }catch(error){console.error(error);exibirToast(mensagemErroAmigavel(error,'Não foi possível salvar o cadastro do paciente. Confira os dados e tente novamente.'),'erro');}
            finally{if(!botao.dataset.cpamSucesso){botao.disabled=false;botao.innerHTML='<i class="fa-solid fa-floppy-disk mr-2"></i>Salvar Cadastro';}}
        }
        function alternarDadosPacienteHistorico(){
            const detalhes=document.getElementById('histPacienteDetalhesExtras');
            const botao=document.getElementById('btnAlternarDadosPacienteHistorico');
            if(!detalhes||!botao)return;
            const expandir=detalhes.classList.contains('hidden');
            detalhes.classList.toggle('hidden',!expandir);
            botao.setAttribute('aria-expanded',String(expandir));
            botao.innerHTML=expandir?'<i class="fa-solid fa-chevron-up mr-1"></i>Recolher':'<i class="fa-solid fa-chevron-down mr-1"></i>Expandir';
        }
        function atualizarResumoPacienteHistorico(p){
            if(!p)return;
            const detalhes=document.getElementById('histPacienteDetalhesExtras');
            const botaoDetalhes=document.getElementById('btnAlternarDadosPacienteHistorico');
            if(detalhes)detalhes.classList.add('hidden');
            if(botaoDetalhes){botaoDetalhes.setAttribute('aria-expanded','false');botaoDetalhes.innerHTML='<i class="fa-solid fa-chevron-down mr-1"></i>Expandir';}
            atualizarCabecalhoProntuarioPaciente(p);
            preencherTexto('histPacienteNome',p.nome_paciente);preencherTexto('histPacienteCodigo',formatarCodigoPaciente(p.codigo_paciente));preencherTexto('histPacienteCpf',p.cpf);preencherTexto('histPacienteCns',p.cns);preencherTexto('histPacienteMae',p.nome_mae);preencherTexto('histPacienteNascimento',formatarData(p.data_nascimento));preencherTexto('histPacienteIdade',calcularIdade(p.data_nascimento));preencherTexto('histPacienteTelefone',p.telefone||p.telefone2);preencherTexto('histPacienteEndereco',p.endereco);preencherTexto('histPacienteNumero',p.numero);preencherTexto('histPacienteBairro',p.bairro);preencherTexto('histPacienteCidade',p.municipio);preencherTexto('histPacienteCep',p.cep);preencherTexto('histPacienteDataCadastro',p.created_at?new Date(p.created_at).toLocaleDateString('pt-BR'):'-');
        }
        function atualizarCabecalhoProntuarioPaciente(p){
            if(!p)return;
            const nome=document.getElementById('tituloPacienteHistorico');
            const meta=document.getElementById('subtituloPacienteHistorico');
            if(nome){
                nome.textContent=formatarCodigoPaciente(p.codigo_paciente)+' · '+(p.nome_paciente||'Paciente');
                nome.classList.remove('hidden');
            }
            if(meta){
                const dados=[];
                if(p.data_nascimento)dados.push('Nascimento: '+formatarData(p.data_nascimento));
                const idade=calcularIdade(p.data_nascimento);
                if(idade!==null&&idade!==undefined&&idade!==''&&idade!=='-'){const idadeLimpa=String(idade).replace(/\s*anos?$/i,'').trim();dados.push('Idade atual: '+idadeLimpa+' anos');}
                const cns=String(p.cns||'').trim();
                const cpf=String(p.cpf||'').trim();
                if(cns)dados.push('Cartão SUS (CNS): '+cns);
                else if(cpf){
                    const numeros=cpf.replace(/\D/g,'');
                    const cpfFormatado=numeros.length===11?numeros.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/,'$1.$2.$3-$4'):cpf;
                    dados.push('CPF: '+cpfFormatado);
                }
                meta.textContent=dados.join('  ·  ');
                meta.classList.toggle('hidden',dados.length===0);
            }
        }
        function preencherTexto(id,valor){const el=document.getElementById(id);if(el)el.textContent=valor||'-';}
        async function carregarHistoricoPacienteModal(id){
            const corpo=document.getElementById('gridHistoricoPacienteModal');if(!id){cirurgiasPacienteModal=[];corpo.innerHTML='<tr><td colspan="6" class="p-6 text-center text-slate-500">Salve o cadastro do paciente para registrar cirurgias.</td></tr>';document.getElementById('btnNovaCirurgiaPacienteModal').classList.add('hidden');return;}
            document.getElementById('btnNovaCirurgiaPacienteModal').classList.toggle('hidden',!(['administrador','coordenacao','cadastro'].includes(perfilAtual.role)||(pacientesHojeUrgenciaCadastroAtivo&&perfilAtual.role==='bloco')));
            corpo.innerHTML='<tr><td colspan="6" class="p-6 text-center text-slate-500"><i class="fa-solid fa-spinner fa-spin mr-2"></i>Carregando histórico...</td></tr>';
            try{
                const campos='id,id_cirurgia,paciente_id,agendamento_eletivo_id,Identificação,Data_da_Cirurgia,prontuario,NBE,Nome_Paciente,CNS,Data_Nascimento,NOME_MAE,sexo,Especialidade,Procedimento1,Procedimento2,Procedimento3,Carater_Atendimento,Situaçao,Medico,CRM_CIR,Anestesista,CRM_ANEST,Anestesia1,Mot_Cancelam,id_cancelamento,responsabilidade_cancelamento,horario_inicio,horario_fim,sala_cirurgica,turno_cirurgico,opme_necessaria,opme_descricao,observacao_bloco,codigo_tuss_sus,medico_auxiliar,instrumentador_enfermagem,biopsia_encaminhada,encaminhado_uti,necessitou_hemoderivados,descricao_cirurgica,procedimento_catalogo_codigo,DIGITADO_POR,DIGITADO_EM';
                const {data,error}=await supabaseClient.from('cirurgias').select(campos).eq('paciente_id',id).order('Data_da_Cirurgia',{ascending:false}).order('Identificação',{ascending:true});
                if(error)throw error;cirurgiasPacienteModal=data||[];
                if(!cirurgiasPacienteModal.length){corpo.innerHTML='<tr><td colspan="6" class="p-6 text-center text-slate-500">Nenhuma cirurgia registrada para este paciente.</td></tr>';return;}
                corpo.innerHTML=cirurgiasPacienteModal.map(function(r,i){
                    const status=(r.Situaçao||'').toUpperCase(),realizada=status==='REALIZADA',andamento=status==='EM ANDAMENTO';
                    const badge=realizada?'<span class="cpam-status-badge cpam-badge-realizada">REALIZADA</span>':andamento?'<span class="cpam-status-badge cpam-badge-andamento">EM ANDAMENTO</span>':'<span class="cpam-status-badge cpam-badge-cancelada">CANCELADA</span>';
                    const carater=(r.Carater_Atendimento||'').toUpperCase(),car=carater==='ELETIVA'?'<span class="cpam-status-badge cpam-badge-eletiva">ELETIVA</span>':carater==='URGENCIA'?'<span class="cpam-status-badge cpam-badge-urgencia">URGÊNCIA</span>':carater==='EMERGENCIA'?'<span class="cpam-status-badge cpam-badge-urgencia">EMERGÊNCIA</span>':'<span class="text-slate-500">-</span>';
                    return '<tr class="hover:bg-slate-50"><td class="whitespace-nowrap p-3 font-mono">'+escaparHtml(formatarData(r.Data_da_Cirurgia))+'</td><td class="p-3"><div class="mb-1 text-[10px] font-bold text-emerald-700">ID Cirurgia: '+escaparHtml(String(r.id_cirurgia??'').padStart(6,'0'))+'</div><div class="font-semibold text-slate-800">'+escaparHtml(r.Procedimento1||'Procedimento não informado')+'</div><div class="mt-1 text-[10px] text-slate-500">'+escaparHtml(r.Especialidade||'')+'</div></td><td class="p-3">'+escaparHtml(r.Medico||'-')+'</td><td class="p-3">'+car+'</td><td class="p-3">'+badge+'</td><td class="p-3"><div class="flex justify-center gap-1"><button type="button" onclick="verCirurgiaHistoricoPacienteModal('+i+')" class="rounded-lg p-2 text-slate-500 hover:bg-teal-50 hover:text-teal-700" title="Ver cirurgia"><i class="fa-solid fa-eye"></i></button>'+(['administrador','coordenacao','cadastro'].includes(perfilAtual.role)?'<button type="button" onclick="editarCirurgiaHistoricoPacienteModal('+i+')" class="rounded-lg p-2 text-teal-700 hover:bg-teal-50" title="Editar cirurgia"><i class="fa-solid fa-pen-to-square"></i></button>':'')+'</div></td></tr>';
                }).join('');
            }catch(error){console.error(error);corpo.innerHTML='<tr><td colspan="6" class="p-6 text-center text-rose-700">Não foi possível carregar o histórico: '+escaparHtml(error.message)+'</td></tr>';}
        }
        function verCirurgiaHistoricoPacienteModal(indice){const r=cirurgiasPacienteModal[indice];if(r){pacienteHistoricoAtual=pacienteModalAtual;abrirDetalhesIndex(r);}}
        function editarCirurgiaHistoricoPacienteModal(indice){const r=cirurgiasPacienteModal[indice];if(r&&pacienteModalAtual&&['administrador','coordenacao','cadastro'].includes(perfilAtual?.role)){pacienteHistoricoAtual=pacienteModalAtual;definirRota('/cirurgias/'+encodeURIComponent(r.id)+'/finalizacao',false);resolverRotaAtual();}}
        function abrirModalCirurgiaNovaDoPaciente(){if(!pacienteModalAtual){exibirToast('Salve o cadastro do paciente antes de registrar uma cirurgia.','erro');return;}pacienteHistoricoAtual=pacienteModalAtual;abrirModalCirurgiaNova();}

        let descricoesCirurgicasPaciente=[];
        function abrirNovaDescricaoCirurgica(){
            if(!pacienteHistoricoAtual?.id){exibirToast('Abra o prontuário de um paciente antes de criar a descrição.','aviso');return;}
            if(!perfilAtual||!['administrador','coordenacao','bloco'].includes(perfilAtual.role)){exibirToast('Seu perfil não permite criar descrições cirúrgicas.','erro');return;}
            const select=document.getElementById('descCirurgiaVinculo');select.innerHTML='<option value="">Sem vínculo com cirurgia</option>';
            (todosRegistros||[]).forEach(function(c){if(!c.id)return;const label=[formatarData(c.Data_da_Cirurgia),c.Procedimento1||'Procedimento não informado',c.Medico||''].filter(Boolean).join(' · ');select.appendChild(new Option(label,String(c.id)));});
            document.getElementById('formNovaDescricaoCirurgica').reset();document.getElementById('descCirData').value=new Date(Date.now()-new Date().getTimezoneOffset()*60000).toISOString().slice(0,10);
            document.getElementById('descCirCirurgiao').value=perfilAtual?.full_name||perfilAtual?.nickname||usuarioAtual?.user_metadata?.full_name||'';
            document.getElementById('descCirCrm').value=perfilAtual?.crm||'';const modal=document.getElementById('modalNovaDescricaoCirurgica');if(modal.parentElement!==document.body)document.body.appendChild(modal);modal.classList.remove('hidden');document.body.classList.add('overflow-hidden');
        }
        function fecharNovaDescricaoCirurgica(){document.getElementById('modalNovaDescricaoCirurgica').classList.add('hidden');document.body.classList.remove('overflow-hidden');}
        async function salvarNovaDescricaoCirurgica(evento){
            evento.preventDefault();if(!pacienteHistoricoAtual?.id||!usuarioAtual?.id)return;
            const botao=document.getElementById('btnSalvarDescricaoCirurgica');botao.disabled=true;botao.innerHTML='<i class="fa-solid fa-spinner fa-spin mr-1"></i>Salvando...';
            try{
                const payload={paciente_id:pacienteHistoricoAtual.id,cirurgia_id:document.getElementById('descCirurgiaVinculo').value||null,data_documento:document.getElementById('descCirData').value,procedimento:document.getElementById('descCirProcedimento').value.trim(),descricao:document.getElementById('descCirDescricao').value.trim(),achados_operatorios:document.getElementById('descCirAchados').value.trim()||null,intercorrencias:document.getElementById('descCirIntercorrencias').value.trim()||null,conduta:document.getElementById('descCirConduta').value.trim()||null,cirurgiao_nome:document.getElementById('descCirCirurgiao').value.trim(),cirurgiao_crm:document.getElementById('descCirCrm').value.trim()||null,criado_por:usuarioAtual.id};
                const {error}=await supabaseClient.from('cpam_descricoes_cirurgicas').insert(payload);if(error)throw error;
                fecharNovaDescricaoCirurgica();exibirToast('Descrição cirúrgica salva no prontuário.','sucesso');await carregarDescricoesCirurgicas(pacienteHistoricoAtual.id);
            }catch(error){console.error('Falha ao salvar descrição cirúrgica:',error);exibirToast(mensagemErroAmigavel(error,'Não foi possível salvar a descrição cirúrgica.'),'erro');}
            finally{botao.disabled=false;botao.innerHTML='<i class="fa-solid fa-floppy-disk mr-1"></i>Salvar descrição';}
        }
        async function carregarDescricoesCirurgicas(pacienteId,requisicaoProntuario=sequenciaAberturaProntuario){
            const tbody=document.getElementById('gridDescricoesCirurgicas');if(!tbody)return;tbody.innerHTML='<tr><td colspan="5" class="p-5 text-center text-slate-400"><i class="fa-solid fa-spinner fa-spin mr-2"></i>Carregando documentos...</td></tr>';
            try{
                const {data,error}=await supabaseClient.from('cpam_descricoes_cirurgicas').select('id,paciente_id,cirurgia_id,data_documento,procedimento,descricao,achados_operatorios,intercorrencias,conduta,cirurgiao_nome,cirurgiao_crm,criado_por,criado_em').eq('paciente_id',pacienteId).order('data_documento',{ascending:false}).order('criado_em',{ascending:false});
                if(error)throw error;if(requisicaoProntuario!==sequenciaAberturaProntuario)return;descricoesCirurgicasPaciente=data||[];
                if(!descricoesCirurgicasPaciente.length){tbody.innerHTML='<tr><td colspan="5" class="p-6 text-center text-slate-400">Nenhuma descrição cirúrgica registrada para este paciente.</td></tr>';return;}
                tbody.innerHTML=descricoesCirurgicasPaciente.map(function(d,i){const cirurgia=d.cirurgia_id?(todosRegistros||[]).find(c=>String(c.id)===String(d.cirurgia_id)):null;const vinculo=cirurgia?((formatarData(cirurgia.Data_da_Cirurgia)||'')+' · '+(cirurgia.Procedimento1||'Cirurgia')):'Sem vínculo';return '<tr class="hover:bg-slate-50"><td class="whitespace-nowrap p-3 font-mono">'+escaparHtml(formatarData(d.data_documento))+'</td><td class="p-3 font-semibold text-slate-800">'+escaparHtml(d.procedimento||'Não informado')+'</td><td class="p-3 text-slate-600">'+escaparHtml(vinculo)+'</td><td class="p-3">'+escaparHtml(d.cirurgiao_nome)+(d.cirurgiao_crm?' · CRM '+escaparHtml(d.cirurgiao_crm):'')+'</td><td class="p-3 text-center"><button type="button" onclick="imprimirDescricaoCirurgicaPaciente('+i+')" class="rounded-lg p-2 text-emerald-800 hover:bg-emerald-50" title="Abrir e imprimir documento"><i class="fa-solid fa-print"></i></button></td></tr>';}).join('');
            }catch(error){if(requisicaoProntuario!==sequenciaAberturaProntuario)return;console.error(error);tbody.innerHTML='<tr><td colspan="5" class="p-5 text-center text-rose-700">Não foi possível carregar as descrições: '+escaparHtml(error.message)+'</td></tr>';}
        }
        async function imprimirDescricaoCirurgicaPaciente(indice){
            const d=descricoesCirurgicasPaciente[indice];if(!d)return;const escape=v=>escaparHtml(v==null?'':String(v)).replace(/\r?\n/g,'<br>');const paciente=pacienteHistoricoAtual||{};const cirurgia=d.cirurgia_id?(todosRegistros||[]).find(c=>String(c.id)===String(d.cirurgia_id)):null;const impressor=perfilAtual?.full_name||perfilAtual?.nickname||usuarioAtual?.user_metadata?.full_name||usuarioAtual?.email||'Usuário autenticado';const dataImpressao=new Date().toLocaleString('pt-BR');const bloco=(titulo,conteudo)=>conteudo?'<section class="campo-card"><h2>'+escape(titulo)+'</h2><div class="texto">'+escape(conteudo)+'</div></section>':'';
            const dataProcedimento=cirurgia?formatarData(cirurgia.Data_da_Cirurgia):'';
            const procedimentoVinculado=String(cirurgia?.Procedimento1||'').trim();
            const codigoVinculado=String(cirurgia?.procedimento_catalogo_codigo||cirurgia?.codigo_tuss_sus||'').trim();
            const correspondenciaVinculo=procedimentoVinculado.match(/^\s*(\d{6,})\s*[-–:]?\s*(.*)$/);
            const procedimentoCodigo=codigoVinculado||(correspondenciaVinculo?correspondenciaVinculo[1]:'');
            const procedimentoNome=correspondenciaVinculo?(correspondenciaVinculo[2]||procedimentoVinculado):procedimentoVinculado;
            const procedimentoLivre=String(d.procedimento||'').trim();
            const dataDescricao=formatarData(d.data_documento);
            const dataProcedimentoExibicao=dataProcedimento||'Não informada';
            const html=`<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><title>Descrição Cirúrgica - ${escape(paciente.nome_paciente)}</title><style>
                *{box-sizing:border-box}
                html{font-size:16px;-webkit-text-size-adjust:100%;text-size-adjust:100%;background:#eef2f0}
                body{margin:0;padding:24px 16px 40px;font-family:Inter,"Segoe UI Variable",Aptos,"Segoe UI",sans-serif;color:#172b24;font-size:10.5pt;line-height:1.55}
                .documento{width:100%;max-width:980px;min-height:260mm;margin:0 auto;padding:34px 42px;background:#fff;box-shadow:0 4px 24px rgba(15,45,32,.12);border:1px solid #e1e8e3}
                .acoes{position:sticky;top:10px;z-index:5;display:flex;justify-content:flex-start;max-width:980px;margin:0 auto 12px}
                .acoes button{background:#123c32;color:#fff;border:0;border-radius:9px;padding:12px 18px;font-size:14px;font-weight:700;cursor:pointer;box-shadow:0 2px 8px #0002}
                .cabecalho{display:grid;grid-template-columns:124px minmax(0,1fr) 120px;align-items:center;gap:12px;padding:8px 12px;border:1px solid #d8e4dc;border-top:3px solid #176B43;border-radius:10px;margin-bottom:14px;background:#fff}
                .logo{display:block;width:124px;height:86px;object-fit:contain;object-position:center}
                .logo-sespb{display:block;width:145px;height:104px;object-fit:contain;object-position:center;justify-self:end}
                .instituicao{text-align:left;color:#123c32;min-width:0;justify-self:start}
                .instituicao strong{display:block;font-size:13px;line-height:1.2}
                .instituicao span{display:block;margin-top:3px;font-size:10px;font-weight:800;letter-spacing:.35px;color:#176B43}
                h1{font-size:21px;line-height:1.25;color:#123c32;margin:0 0 5px;text-align:left}
                .sub{font-size:13px;color:#5d6b63;margin:0 0 18px}
                .paciente{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:7px 13px;padding:5px 0;background:#fff;border:0;margin-bottom:10px;border-radius:0}
                .nome{grid-column:1/-1;font-size:15px;font-weight:800;line-height:1.25;color:#000;overflow-wrap:anywhere;padding:0 0 6px;border-bottom:1px solid #d7ddd9}
                .meta{min-width:0;font-size:11.5px;color:#000;margin:0;padding:2px 0 5px;line-height:1.3;overflow-wrap:anywhere;border-bottom:1px solid #e1e5e2}
                .meta strong{display:block;margin-bottom:2px;color:#000;font-size:8px;font-weight:700;letter-spacing:.25px;text-transform:uppercase}
                .meta.cns{grid-column:1/-1;padding-top:4px;border-top:0}
                @media(max-width:600px){.paciente{grid-template-columns:1fr 1fr;gap:9px 12px}.nome{font-size:15px}.meta{font-size:10px}.meta.cns{grid-column:1/-1}}
                h2{font-size:12px;text-transform:uppercase;color:#155b43;border-bottom:1px solid #d9e4dc;padding-bottom:7px;margin:22px 0 10px;letter-spacing:.25px}
                .identificacao-grid{display:grid;grid-template-columns:1fr 1fr 3fr;gap:8px;margin:0 0 12px}
                .info-card,.campo-card{min-width:0;border:0;border-bottom:1px solid #d7ddd9;border-radius:0;background:#fff;padding:7px 8px;break-inside:avoid;page-break-inside:avoid}
                .info-label{display:block;margin:0 0 3px;color:#000;font-size:8pt;font-weight:700;letter-spacing:.2px;text-transform:uppercase}
                .info-value{color:#000;font-size:11pt;font-weight:700;line-height:1.25;overflow-wrap:anywhere}
                .info-detail{display:block;margin-top:3px;color:#000;font-size:10pt;font-weight:600;line-height:1.25;overflow-wrap:anywhere}
                .info-vinculo{display:block;margin-top:2px;color:#000;font-size:10pt;font-weight:700;line-height:1.25;overflow-wrap:anywhere}
                .campo-card{margin:0 0 13px}
                .campo-card h2{margin:0 0 9px;padding:0 0 7px;border-bottom:1px solid #d9e4dc;font-size:12px;text-transform:uppercase;color:#155b43;letter-spacing:.25px}
                .texto{white-space:pre-wrap;overflow-wrap:anywhere;min-height:8mm;font-size:10.5pt;line-height:1.65;color:#000}
                .assinatura{margin:20mm auto 5mm;width:100%;text-align:center;break-inside:avoid}
                .linha{width:46%;max-width:280px;border-top:1px solid #52645a;margin:0 auto 9px}
                .assinatura strong{display:block;font-size:12.5pt;font-weight:800;line-height:1.3;color:#173f32}
                .assinatura span{display:block;margin-top:2px;font-size:9pt;line-height:1.35;color:#45564c}
                .assinatura .crm{font-size:8.5pt;color:#64746a}
                @media(max-width:600px){
                  body{padding:10px 8px 24px;font-size:10pt}
                  .documento{min-height:0;padding:20px 16px;margin:0;border-radius:8px}
                  .cabecalho{grid-template-columns:72px minmax(0,1fr) 68px;gap:7px;padding:6px 7px;margin-bottom:13px}
                  .logo{width:72px;height:62px}.logo-sespb{width:78px;height:68px}
                  .instituicao strong{font-size:9.5px;line-height:1.2;text-align:left}
                  .instituicao span{font-size:7.5px;margin-top:3px;text-align:left}
                  h1{font-size:18px}
                  .nome{font-size:15px}
                  .meta{font-size:11px;line-height:1.45}
                  .identificacao-grid{grid-template-columns:1fr 1fr;gap:7px;margin-bottom:11px}
                  .identificacao-grid .info-card:last-child{grid-column:1/-1}
                  .info-card,.campo-card{padding:9px 10px;border-radius:6px}
                  .info-label{font-size:7.5pt}
                  .info-value{font-size:10.5pt}
                  .info-detail{font-size:9pt}
                  .info-vinculo{font-size:9.5pt}
                  .campo-card h2{font-size:11px}
                  .assinatura{width:90%;margin-top:16mm}
                  .acoes{top:5px;margin-bottom:8px}
                  .acoes button{padding:10px 14px;font-size:13px}
                }
                @page{size:A4 portrait;margin:12mm 14mm 18mm;@bottom-left{content:"Impresso por: ${escape(impressor)} · ${escape(dataImpressao)}";font:7pt Arial,sans-serif;color:#52645a}@bottom-right{content:"Página " counter(page) " de " counter(pages);font:8pt Arial,sans-serif;color:#33483c}}
                @media print{
                  @page{size:A4 portrait;margin:7mm 9mm 12mm}
                  html,body{background:#fff!important;margin:0!important;padding:0!important;width:auto!important}
                  body{font-size:9.5pt;line-height:1.3;print-color-adjust:exact;-webkit-print-color-adjust:exact}
                  .acoes{display:none!important}
                  .documento{width:auto;max-width:none;min-height:0;margin:0;padding:0;border:0;box-shadow:none}
                  .cabecalho{grid-template-columns:94px minmax(0,1fr) 92px;gap:8px;padding:4px 8px;margin:0 0 7px;border-top-width:2px;border-radius:6px;position:static;break-inside:avoid;page-break-inside:avoid}
                  .logo{width:94px;height:62px}.logo-sespb{width:104px;height:68px}
                  .instituicao strong{font-size:10px;line-height:1.15}.instituicao span{font-size:8px;margin-top:2px}
                  h1{font-size:17px;line-height:1.15;margin:0 0 2px}
                  .sub{font-size:9.5px;margin:0 0 7px}
                  .paciente{gap:5px 9px;padding:7px 9px;margin-bottom:7px;border-radius:5px;border-left-width:3px}
                  .nome{font-size:14px;line-height:1.2;padding-bottom:4px}
                  .meta{font-size:10pt;line-height:1.25;padding:2px 0 4px}
                  .meta strong{font-size:7.5pt;margin-bottom:1px}
                  .meta.cns{padding-top:3px}
                  h2{font-size:9.5px;line-height:1.15;padding-bottom:3px;margin:8px 0 5px;break-after:avoid;page-break-after:avoid}
                  .identificacao-grid{gap:5px;margin:0 0 7px}
                  .info-card,.campo-card{padding:5px 7px;border-radius:0;print-color-adjust:exact;-webkit-print-color-adjust:exact}
                  .paciente,.paciente *,.identificacao-grid,.identificacao-grid *{color:#000!important}
                  .paciente{background:#fff!important;border:0!important}
                  .meta{border-bottom:1px solid #d5d5d5!important}
                  .info-card{background:#fff!important;border:0!important;border-bottom:1px solid #d5d5d5!important}
                  .info-label,.info-value,.info-detail,.info-vinculo{color:#000!important}
                  .info-label{font-size:7.5pt;margin-bottom:2px;color:#000}
                  .info-value{font-size:9.5pt;line-height:1.15;color:#000}
                  .info-vinculo{font-size:9.5pt;line-height:1.15;margin-top:1px;color:#000}
                  .campo-card{margin:0 0 6px}
                  .campo-card h2{font-size:9.5px;margin:0 0 4px;padding-bottom:3px}
                  .texto{font-size:9pt;line-height:1.35;min-height:0;orphans:2;widows:2;color:#000!important}
                  .assinatura{margin:17mm auto 0;width:100%;break-inside:avoid;page-break-inside:avoid}
                  .linha{margin:0 auto 4px}
                  .assinatura strong{font-size:10pt;line-height:1.15}
                  .assinatura span{font-size:8pt;margin-top:1px;line-height:1.2}
                  .assinatura .crm{font-size:7.5pt}
                }
              
        /* Feedback simples e consistente para todos os botões */
        #appShell button,#authScreen button{
          transition:background-color .16s ease,color .16s ease,border-color .16s ease,
            box-shadow .16s ease,transform .12s ease,opacity .16s ease!important;
          -webkit-tap-highlight-color:transparent;
        }
        #appShell button:not(:disabled):hover,#authScreen button:not(:disabled):hover{
          filter:brightness(.97);
        }
        #appShell button:not(:disabled):active,#authScreen button:not(:disabled):active,
        #appShell button.cpam-click-feedback,#authScreen button.cpam-click-feedback{
          transform:translateY(1px) scale(.985)!important;
          filter:brightness(.93)!important;
          box-shadow:inset 0 2px 4px rgba(15,45,30,.16)!important;
        }
        #appShell button:focus-visible,#authScreen button:focus-visible{
          outline:3px solid rgba(49,95,67,.35)!important;
          outline-offset:2px!important;
        }
        #appShell button:disabled,#authScreen button:disabled{
          cursor:not-allowed!important;
          opacity:.58!important;
          filter:grayscale(.12);
        }
        @media(prefers-reduced-motion:reduce){
          #appShell button,#authScreen button{transition:none!important}
        }
</style></head><body>
                <div class="acoes"><button type="button" onclick="window.print()">Imprimir documento</button></div>
                <main class="documento">
                  <header class="cabecalho">
                    <img class="logo" src="${window.location.origin}/LOGO-CPAM.svg" alt="Logo CPAM">
                    <div class="instituicao"><strong>COMPLEXO PEDIÁTRICO ARLINDA MARQUES</strong><span>CPAM · BLOCO CIRÚRGICO</span></div>
                    <img class="logo-sespb" src="${window.location.origin}/SESPB.png" alt="Logo Secretaria de Estado da Saúde da Paraíba">
                  </header>
                  <h1>DESCRIÇÃO CIRÚRGICA</h1>
                  <p class="sub">Documento assistencial do prontuário do paciente</p>
                  <section class="paciente">
                    <div class="nome">${escape(paciente.nome_paciente||'Não informado')}</div>
                    <div class="meta"><strong>Nº da BE VITAI</strong>${escape(cirurgia?.NBE||paciente.numero_be_vitai||'Não informado')}</div>
                    <div class="meta"><strong>Nascimento</strong>${escape(formatarData(paciente.data_nascimento))}</div>
                    <div class="meta"><strong>Nome da mãe</strong>${escape(paciente.nome_mae||'Não informado')}</div>
                    <div class="meta cns"><strong>Cartão Nacional de Saúde (CNS)</strong>${escape(paciente.cns||'Não informado')}</div>
                  </section>
                  <h2>IDENTIFICAÇÃO DA CIRURGIA</h2>
                  <section class="identificacao-grid">
                    <div class="info-card"><span class="info-label">Data da cirurgia</span><div class="info-value">${escape(dataProcedimentoExibicao)}</div></div>
                    <div class="info-card"><span class="info-label">Data da descrição</span><div class="info-value">${escape(dataDescricao)}</div></div>
                    <div class="info-card"><span class="info-label">${cirurgia?'Código · Nome do procedimento':'Procedimento informado'}</span>${cirurgia?'<span class="info-vinculo">'+escape((procedimentoCodigo||'Código não informado')+' - '+(procedimentoNome||'Procedimento não informado'))+'</span>':'<span class="info-vinculo">'+escape(procedimentoLivre||'Não informado')+'</span>'}</div>
                  </section>
                  ${bloco('Descrição do procedimento',d.descricao)}
                  ${bloco('Achados operatórios',d.achados_operatorios)}
                  ${bloco('Intercorrências',d.intercorrencias)}
                  ${bloco('Conduta / plano pós-operatório',d.conduta)}
                  <div class="assinatura"><div class="linha"></div><strong>${escape(d.cirurgiao_nome)}</strong><span>Cirurgião Geral</span><span class="crm">CRM ${escape(d.cirurgiao_crm||'Não informado')}</span></div>
                </main>
              


</body></html>`;
            const w=window.open('','_blank');if(!w){exibirToast('Permita a abertura de janelas para imprimir a descrição cirúrgica.','erro');return;}w.document.open();w.document.write(html);w.document.close();
        }
        function abrirModalCirurgiaNova(){
            if(!pacienteHistoricoAtual?.id){exibirToast('Abra o histórico de um paciente antes de registrar uma cirurgia.','erro');return;}
            if(!perfilAtual||!['administrador','coordenacao','cadastro'].includes(perfilAtual.role)){exibirToast('Seu perfil não permite registrar cirurgias.','erro');return;}
            const rotaNova='/pacientes/id/'+encodeURIComponent(pacienteHistoricoAtual.id)+'/cirurgias/nova';
            if(caminhoAtual()!==rotaNova)definirRota(rotaNova,false);
            abrirModalCirurgia(null);
        }
        function fecharModalCirurgia(preservarHistorico=false){
            const estado=history.state||{},rota=caminhoAtual();
            if(rota.startsWith('/pacientes/id/')&&rota.endsWith('/cirurgias/nova-urgencia')&&!(typeof estado.rotaAnterior==='string'&&estado.rotaAnterior.startsWith('/')&&estado.rotaAnterior!=='/login')){definirRota('/pacientes-agendados-hoje',true);navegarSistema('pacientesAgendadosHoje',false);return;}
            const podeVoltarHistorico=estado.cpamModalCirurgia===true||
                (typeof estado.rotaAnterior==='string'&&estado.rotaAnterior.startsWith('/')&&estado.rotaAnterior!=='/login'&&
                ( /\/cirurgias\/[^/]+\/editar$/.test(rota)||rota.startsWith('/pendenciarespostabloco/')||/^\/pacientes\/id\/[^/]+\/cirurgias\/nova(?:-urgencia)?$/.test(rota) ));
            if(podeVoltarHistorico&&!preservarHistorico){history.back();return;}
            document.getElementById('secCadastroCirurgia').classList.add('hidden');
            document.getElementById('avisoAgendamentoVinculado')?.remove();
            agendamentoEletivoAtual=null;
            const destinos={detalhes:'secDetalhesCirurgia',cadastroPaciente:'secCadastroPaciente',historico:'secHistoricoCirurgias',pesquisa:'secPacientes',pacientesHoje:'secPacientesAgendadosHoje',secAgendamentosEletivos:'secAgendamentosEletivos',secPacientesRegulados:'secPacientesRegulados',secPendenciasBloco:'secPendenciasBloco'};
            const secao=document.getElementById(destinos[telaAnteriorCirurgia]||'secHistoricoCirurgias');
            secao?.classList.remove('hidden');
            if(telaAnteriorCirurgia==='pacientesHoje'){if(typeof carregarDadosPacientesAgendadosDia==='function')void carregarDadosPacientesAgendadosDia();}
            window.scrollTo({top:0,behavior:'auto'});
        }
        let cancelamentosCache=[];
        async function carregarCatalogoCancelamentos(){
            if(cancelamentosCache.length)return;
            const {data,error}=await supabaseClient.from('cancelamentos').select('id_cancelamento,motivo,tipo').order('id_cancelamento',{ascending:true});
            if(error){console.error('Falha ao carregar motivos de cancelamento:',error);return;}
            cancelamentosCache=data||[];
            ['Mot_Cancelam','cir_motivo_cancelamento'].forEach(function(id){
                const el=document.getElementById(id);if(!el)return;
                el.innerHTML='<option value="">Selecione o motivo</option>';
                const grupos={'PACIENTE':'Motivos relacionados ao paciente','EXTRA-PACIENTE':'Motivos relacionados à estrutura/equipe','AMBOS':'Aplicável a ambos'};
                Object.keys(grupos).forEach(function(tipo){
                    const itens=cancelamentosCache.filter(x=>x.tipo===tipo);if(!itens.length)return;
                    const og=document.createElement('optgroup');og.label=grupos[tipo];
                    itens.forEach(function(x){og.appendChild(new Option(x.id_cancelamento+' - '+x.motivo,String(x.id_cancelamento)));});
                    el.appendChild(og);
                });
            });
        }
        function campoResponsabilidadeCancelamento(campo){return campo==='Mot_Cancelam'?'responsabilidade_cancelamento':'cir_responsabilidade_cancelamento';}
        function boxResponsabilidadeCancelamento(campo){return campo==='Mot_Cancelam'?'boxResponsabilidadeCancelamento':'cir_box_responsabilidade_cancelamento';}
        function atualizarResponsabilidadeCancelamento(campo){
            const valor=document.getElementById(campo)?.value||'',item=cancelamentosCache.find(x=>String(x.id_cancelamento)===valor);
            const select=document.getElementById(campoResponsabilidadeCancelamento(campo)),box=document.getElementById(boxResponsabilidadeCancelamento(campo));
            if(!select||!box)return;
            const tipoAtual=item?.tipo||(valor.startsWith('legacy:')?'AMBOS':'');
            const exigeEscolha=tipoAtual==='AMBOS';
            box.classList.toggle('hidden',!exigeEscolha);select.required=exigeEscolha;
            if(exigeEscolha){if((select.dataset.tipoMotivoAnterior||'')!=='AMBOS')select.value='';}
            else select.value=item?.tipo||'';
            select.dataset.tipoMotivoAnterior=tipoAtual;
        }
        function definirMotivoCancelamento(campo,id,motivo,responsabilidade){
            const el=document.getElementById(campo);if(!el)return;
            const idTexto=id==null?'':String(id),detalheCampo=campo==='Mot_Cancelam'?'Mot_Cancelam_outro':'cir_motivo_cancelamento_outro',det=document.getElementById(detalheCampo);
            if(idTexto&&Array.from(el.options).some(o=>o.value===idTexto)){
                el.value=idTexto;
                if(det){const prefixos=['Outro-','Outro - ','Outro – '];const prefixo=prefixos.find(x=>motivo&&motivo.startsWith(x));det.value=idTexto==='16'&&prefixo?motivo.slice(prefixo.length):'';det.classList.toggle('hidden',idTexto!=='16');det.required=idTexto==='16';}
            }else if(motivo){
                const legado='legacy:'+motivo;el.add(new Option('Motivo já registrado: '+motivo,legado));el.value=legado;
                if(det){det.value='';det.classList.add('hidden');det.required=false;}
            }else{
                el.value='';if(det){det.value='';det.classList.add('hidden');det.required=false;}
            }
            atualizarResponsabilidadeCancelamento(campo);
            const resp=document.getElementById(campoResponsabilidadeCancelamento(campo));if(resp&&responsabilidade)resp.value=responsabilidade;
        }
        function lerMotivoCancelamento(campo,detalheCampo){
            const valor=document.getElementById(campo)?.value||'';
            if(valor.startsWith('legacy:'))return {id:null,texto:valor.slice(7)};
            const item=cancelamentosCache.find(x=>String(x.id_cancelamento)===valor);
            if(!item)return {id:null,texto:''};
            const detalhe=document.getElementById(detalheCampo)?.value.trim()||'';
            return {id:item.id_cancelamento,texto:item.id_cancelamento===16?(detalhe?'Outro-'+detalhe:''):item.motivo};
        }
        function lerResponsabilidadeCancelamento(campo){
            const valor=document.getElementById(campo)?.value||'',item=cancelamentosCache.find(x=>String(x.id_cancelamento)===valor);
            if(item&&item.tipo!=='AMBOS')return item.tipo;
            return document.getElementById(campoResponsabilidadeCancelamento(campo))?.value||'';
        }
        function aoMudarMotivoCancelamento(campo,detalheCampo){
            const el=document.getElementById(campo),det=document.getElementById(detalheCampo);
            if(det){const outro=el&&el.value==='16';det.classList.toggle('hidden',!outro);det.required=!!outro;if(!outro)det.value='';}
            atualizarResponsabilidadeCancelamento(campo);
        }
        let profissionaisCache=[],profissionaisBusca={cir_cirurgiao:[],cir_auxiliar:[],cir_anestesista:[],cir_instrumentador:[]},timersProfissionais={};
        const CONFIG_PROFISSIONAIS_CIRURGIA={
            cir_cirurgiao:{grupo:'Cirurgiao',painel:'resultadosProfissionaisCirurgiao',registro:'cir_crm_cir'},
            cir_auxiliar:{grupo:'Cirurgiao',painel:'resultadosProfissionaisAuxiliar'},
            cir_anestesista:{grupo:'Anestesista',painel:'resultadosProfissionaisAnestesista',registro:'cir_crm_anest'},
            cir_instrumentador:{grupo:'Instrumentador',painel:'resultadosProfissionaisInstrumentador'}
        };
        function rotuloGrupoProfissional(grupo){return grupo==='Cirurgiao'?'Cirurgião':grupo==='Anestesista'?'Anestesista':'Instrumentador';}
        function alternarProfissionais(){if(!perfilAtual||!['administrador','coordenacao','cadastro'].includes(perfilAtual.role))return;const sec=document.getElementById('secProfissionais'),abrir=sec.classList.contains('hidden');sec.classList.toggle('hidden',!abrir);if(abrir){cpamAcompanharTarefa(()=>carregarProfissionais());sec.scrollIntoView({behavior:'smooth'});}}
        async function carregarProfissionais(){cpamLoadingAtualizar(12,'Consultando profissionais','Buscando a equipe cadastrada');const corpo=document.getElementById('gridProfissionais');corpo.innerHTML='<tr><td colspan="8" class="p-5 text-center text-slate-400"><i class="fa-solid fa-spinner fa-spin mr-2"></i>Carregando...</td></tr>';const {data,error}=await supabaseClient.from('profissionais').select('id,id_origem,crm,nome,sigla,nome_abreviado,cbo,especialidade,grupo,ativo').order('nome',{ascending:true});if(error){corpo.innerHTML='<tr><td colspan="8" class="p-5 text-center text-rose-600"></td></tr>';corpo.querySelector('td').textContent=error.message;return;}profissionaisCache=data||[];cpamLoadingAtualizar(88,'Organizando profissionais','Montando a lista da equipe');filtrarProfissionais();cpamLoadingAtualizar(95,'Profissionais prontos','Equipe disponível para consulta');}
        function filtrarProfissionais(){const termo=(document.getElementById('buscaProfissionais').value||'').trim().toLocaleLowerCase('pt-BR'),status=document.getElementById('filtroStatusProfissionais').value,grupo=document.getElementById('filtroGrupoProfissionais').value;const itens=profissionaisCache.filter(p=>(grupo==='todos'||p.grupo===grupo)&&(status==='todos'||(status==='ativos'?p.ativo:!p.ativo))&&(!termo||[p.nome,p.crm,p.sigla,p.especialidade,p.nome_abreviado].some(v=>(v||'').toLocaleLowerCase('pt-BR').includes(termo))));document.getElementById('totalProfissionais').textContent=itens.length+' de '+profissionaisCache.length+' profissionais';document.getElementById('gridProfissionais').innerHTML=itens.map(p=>'<tr><td class="p-3 font-semibold text-slate-800">'+escaparHtml(p.nome)+'</td><td class="p-3">'+escaparHtml(rotuloGrupoProfissional(p.grupo))+'</td><td class="p-3 font-mono">'+escaparHtml(p.crm||'-')+'</td><td class="p-3">'+escaparHtml(p.especialidade||'-')+'</td><td class="p-3">'+escaparHtml(p.sigla||'-')+'</td><td class="p-3 font-mono">'+escaparHtml(p.cbo||'-')+'</td><td class="p-3"><span class="rounded-full px-2 py-1 text-[10px] font-bold '+(p.ativo?'bg-emerald-50 text-emerald-700':'bg-slate-100 text-slate-600')+'">'+(p.ativo?'Ativo':'Inativo')+'</span></td><td class="p-3 text-right whitespace-nowrap"><button type="button" onclick="abrirModalProfissional(\''+p.id+'\')" class="mr-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-[10px] font-semibold hover:bg-slate-50">Editar</button><button type="button" onclick="alterarStatusProfissional(\''+p.id+'\','+(!p.ativo)+')" class="rounded-lg border border-slate-200 px-2.5 py-1.5 text-[10px] font-semibold hover:bg-slate-50">'+(p.ativo?'Desativar':'Reativar')+'</button></td></tr>').join('')||'<tr><td colspan="8" class="p-5 text-center text-slate-400">Nenhum profissional encontrado.</td></tr>';}
        function abrirModalProfissional(id){if(!perfilAtual||!['administrador','coordenacao','cadastro'].includes(perfilAtual.role))return;const form=document.getElementById('formProfissional');form.reset();document.getElementById('profissional_id').value='';document.getElementById('tituloModalProfissional').textContent=id?'Editar profissional':'Novo profissional';if(id){const p=profissionaisCache.find(x=>x.id===id);if(!p)return;preencherCampo('profissional_id',p.id);preencherCampo('prof_nome',p.nome);preencherCampo('prof_grupo',p.grupo);preencherCampo('prof_crm',p.crm);preencherCampo('prof_especialidade',p.especialidade);preencherCampo('prof_sigla',p.sigla);preencherCampo('prof_nome_abreviado',p.nome_abreviado);preencherCampo('prof_cbo',p.cbo);}document.getElementById('secProfissionais').classList.add('hidden');document.getElementById('secCadastroProfissional').classList.remove('hidden');window.scrollTo({top:0,behavior:'auto'});}
        function fecharModalProfissional(){document.getElementById('secCadastroProfissional').classList.add('hidden');document.getElementById('secProfissionais').classList.remove('hidden');window.scrollTo({top:0,behavior:'auto'});}
        async function salvarProfissionalModal(evento){evento.preventDefault();if(!perfilAtual||!['administrador','coordenacao','cadastro'].includes(perfilAtual.role))return;const id=lerCampo('profissional_id'),nome=lerCampo('prof_nome').trim();if(!nome){exibirToast('Informe o nome do profissional.','erro');return;}const payload={nome:nome,grupo:lerCampo('prof_grupo'),crm:lerCampo('prof_crm').trim()||null,especialidade:lerCampo('prof_especialidade').trim()||null,sigla:lerCampo('prof_sigla').trim()||null,nome_abreviado:lerCampo('prof_nome_abreviado').trim()||null,cbo:lerCampo('prof_cbo').trim()||null,updated_at:new Date().toISOString()};const botao=document.getElementById('btnSalvarProfissional');botao.disabled=true;botao.textContent='Salvando...';try{let resposta;if(id){resposta=await supabaseClient.from('profissionais').update(payload).eq('id',id);}else{payload.ativo=true;payload.origem='CADASTRO_MANUAL';resposta=await supabaseClient.from('profissionais').insert([payload]);}if(resposta.error)throw resposta.error;fecharModalProfissional();exibirToast(id?'Profissional atualizado.':'Profissional cadastrado.','sucesso');await carregarProfissionais();}catch(error){exibirToast(mensagemErroAmigavel(error,'Não foi possível salvar os dados do profissional. Tente novamente.'),'erro');}finally{botao.disabled=false;botao.textContent='Salvar profissional';}}
        async function alterarStatusProfissional(id,ativo){const p=profissionaisCache.find(x=>x.id===id);if(!p)return;const confirmou=await confirmarDialogo({titulo:ativo?'Reativar profissional?':'Desativar profissional?',mensagem:(ativo?'Deseja reativar ':'Deseja desativar ')+p.nome+'?',tipo:ativo?'confirmacao':'perigo',textoConfirmar:ativo?'Reativar':'Desativar'});if(!confirmou)return;const {error}=await supabaseClient.from('profissionais').update({ativo:ativo,updated_at:new Date().toISOString()}).eq('id',id);if(error){exibirToast(mensagemErroAmigavel(error,'Não foi possível atualizar a situação do profissional. Tente novamente.'),'erro');return;}exibirToast('Situação do profissional atualizada.','sucesso');await carregarProfissionais();}
        function ocultarResultadosProfissionais(){Object.values(CONFIG_PROFISSIONAIS_CIRURGIA).forEach(cfg=>{const e=document.getElementById(cfg.painel);if(e)e.classList.add('hidden');});}
        function buscarProfissionaisCampo(campo){const cfg=CONFIG_PROFISSIONAIS_CIRURGIA[campo];if(!cfg)return;const input=document.getElementById(campo),hidden=document.getElementById(campo+'_profissional_id');if(hidden)hidden.value='';if(cfg.registro)document.getElementById(cfg.registro).value='';const termo=(input.value||'').trim(),painel=document.getElementById(cfg.painel);if(timersProfissionais[campo])clearTimeout(timersProfissionais[campo]);if(termo.length<2){painel.classList.add('hidden');return;}timersProfissionais[campo]=setTimeout(async()=>{const busca=termo.replace(/[%,_(),]/g,' ').trim();if(busca.length<2){painel.classList.add('hidden');return;}painel.innerHTML='<div class="p-3 text-xs text-slate-500">Pesquisando profissionais...</div>';painel.classList.remove('hidden');const {data,error}=await supabaseClient.from('profissionais').select('id,nome,crm,especialidade,sigla,grupo').eq('ativo',true).eq('grupo',cfg.grupo).or('nome.ilike.%'+busca+'%,crm.ilike.%'+busca+'%').order('nome',{ascending:true}).limit(12);if(error){painel.innerHTML='<div class="p-3 text-xs text-rose-600">Erro ao pesquisar profissionais.</div>';return;}profissionaisBusca[campo]=data||[];if(!data?.length){painel.innerHTML='<div class="p-3 text-xs text-slate-500">Nenhum '+rotuloGrupoProfissional(cfg.grupo).toLocaleLowerCase('pt-BR')+' ativo encontrado. Você pode manter o preenchimento manual.</div>';return;}painel.innerHTML=data.map((p,i)=>'<button type="button" onclick="selecionarProfissionalCampo(\''+campo+'\','+i+')" class="block w-full border-b border-slate-100 px-3 py-2.5 text-left hover:bg-teal-50"><span class="block text-xs font-bold text-slate-800">'+escaparHtml(p.nome)+'</span><span class="block text-[10px] text-slate-500">'+(p.crm?'CRM / Registro '+escaparHtml(p.crm)+' · ':'')+escaparHtml(p.especialidade||rotuloGrupoProfissional(p.grupo))+'</span></button>').join('');},250);}
        function selecionarProfissionalCampo(campo,indice){const cfg=CONFIG_PROFISSIONAIS_CIRURGIA[campo],p=(profissionaisBusca[campo]||[])[indice];if(!cfg||!p)return;document.getElementById(campo).value=p.nome;document.getElementById(campo+'_profissional_id').value=p.id;if(cfg.registro)document.getElementById(cfg.registro).value=p.crm||'';ocultarResultadosProfissionais();}
        document.addEventListener('click',function(e){const campos=Object.keys(CONFIG_PROFISSIONAIS_CIRURGIA);if(!campos.some(c=>e.target.closest('#'+CONFIG_PROFISSIONAIS_CIRURGIA[c].painel)||e.target===document.getElementById(c)))ocultarResultadosProfissionais();});
        
        function aoMudarStatusCirurgiaModal(){const cancelada=lerCampo('cir_status')==='CANCELADA',motivo=document.getElementById('cir_motivo_cancelamento');document.getElementById('cir_box_cancelamento').classList.toggle('hidden',!cancelada);motivo.required=cancelada;document.getElementById('cir_motivo_cancelamento_outro').required=cancelada&&motivo.value==='16';const descricao=document.getElementById('cir_descricao_cancelamento');if(descricao)descricao.required=cancelada;const cirurgiao=document.getElementById('cir_cirurgiao'),anestesista=document.getElementById('cir_anestesista'),checklist=document.getElementById('cir_checklist_segura'),carater=document.getElementById('cir_carater');if(cirurgiao)cirurgiao.required=!cancelada;if(anestesista)anestesista.required=!cancelada;if(checklist)checklist.required=!cancelada;if(carater)carater.required=!cancelada;atualizarResponsabilidadeCancelamento('cir_motivo_cancelamento');if(!cancelada){const resp=document.getElementById('cir_responsabilidade_cancelamento');if(resp)resp.required=false;}if(cancelada)carregarCatalogoCancelamentos();}
        let timerBuscaProcedimento=null,procedimentosEncontrados=[];
        function ocultarResultadosProcedimentos(){const el=document.getElementById('resultadosProcedimentosCatalogo');if(el)el.classList.add('hidden');}
        function buscarProcedimentosCatalogo(){
            const termo=(document.getElementById('cir_procedimento').value||'').trim();
            document.getElementById('cir_procedimento_catalogo_codigo').value='';
            if(timerBuscaProcedimento)clearTimeout(timerBuscaProcedimento);
            if(termo.length<2){ocultarResultadosProcedimentos();return;}
            timerBuscaProcedimento=setTimeout(async function(){
                const busca=termo.replace(/[%,_(),]/g,' ').trim();if(busca.length<2){ocultarResultadosProcedimentos();return;}
                const painel=document.getElementById('resultadosProcedimentosCatalogo');
                painel.innerHTML='<div class="p-3 text-xs text-slate-500"><i class="fa-solid fa-spinner fa-spin mr-2"></i>Pesquisando procedimentos...</div>';painel.classList.remove('hidden');
                try{
                    const [porNome,porCodigo]=await Promise.all([
                        supabaseClient.from('procedimentos').select('cod_proced,procedimento,especialidade,sistema').ilike('procedimento','%'+busca+'%').limit(10),
                        supabaseClient.from('procedimentos').select('cod_proced,procedimento,especialidade,sistema').ilike('cod_proced','%'+busca+'%').limit(10)
                    ]);
                    if(porNome.error)throw porNome.error;if(porCodigo.error)throw porCodigo.error;
                    const mapa=new Map();(porNome.data||[]).concat(porCodigo.data||[]).forEach(function(item){mapa.set(item.cod_proced,item);});
                    procedimentosEncontrados=Array.from(mapa.values()).slice(0,15);
                    if(!procedimentosEncontrados.length){painel.innerHTML='<div class="p-3 text-xs text-slate-500">Nenhum procedimento encontrado no catálogo. Você pode continuar com a descrição manual.</div>';return;}
                    painel.innerHTML=procedimentosEncontrados.map(function(item,i){
                        const detalhe=[item.especialidade,item.sistema].filter(Boolean).join(' · ');
                        return '<button type="button" onclick="selecionarProcedimentoCatalogo('+i+')" class="block w-full border-b border-slate-100 px-3 py-2.5 text-left hover:bg-teal-50"><span class="block text-xs font-bold text-teal-800">'+escaparHtml(item.cod_proced)+'</span><span class="block text-xs font-semibold text-slate-800">'+escaparHtml(item.procedimento.trim())+'</span>'+(detalhe?'<span class="mt-0.5 block text-[10px] text-slate-500">'+escaparHtml(detalhe)+'</span>':'')+'</button>';
                    }).join('');
                }catch(error){console.error('Erro ao pesquisar catálogo de procedimentos:',error);painel.innerHTML='<div class="p-3 text-xs text-rose-600">Não foi possível pesquisar o catálogo. Você ainda pode informar o procedimento manualmente.</div>';}
            },250);
        }
        function selecionarProcedimentoCatalogo(indice){
            const item=procedimentosEncontrados[indice];if(!item)return;
            document.getElementById('cir_procedimento').value=(item.procedimento||'').trim();
            document.getElementById('cir_codigo').value=item.cod_proced||'';
            document.getElementById('cir_procedimento_catalogo_codigo').value=item.cod_proced||'';
            ocultarResultadosProcedimentos();
        }
        document.addEventListener('click',function(evento){
            const painel=document.getElementById('resultadosProcedimentosCatalogo');
            if(painel&&!painel.contains(evento.target)&&evento.target!==document.getElementById('cir_procedimento'))ocultarResultadosProcedimentos();
        });
        function valorBooleano(valor){return valor===''?null:valor==='true';}
        async function resolverNomeProcedimento(registro){
            if(!registro)return '';
            const descricao=String(registro.Procedimento1||'').trim();
            // Em registros antigos, Procedimento1 pode conter o código SUS em vez da descrição.
            const descricaoEhCodigo=/^\d{6,12}$/.test(descricao);
            if(descricao&&!descricaoEhCodigo)return descricao;
            const codigoCatalogo=String((descricaoEhCodigo?descricao:'')||registro.procedimento_catalogo_codigo||registro.codigo_tuss_sus||'').trim();
            if(!codigoCatalogo)return descricao;
            try{
                const {data,error}=await supabaseClient.from('procedimentos').select('cod_proced,procedimento').eq('cod_proced',codigoCatalogo).maybeSingle();
                if(error)throw error;
                return data&&data.procedimento?String(data.procedimento).trim():(descricao||'');
            }catch(error){console.warn('Não foi possível resolver a descrição do procedimento no catálogo:',error);return descricao||'';}
        }
        function timedTexto(v){return String(v??'').trim();}
        function timedHtml(v){return escaparHtml(timedTexto(v)||'—');}
        function atualizarBadgeVITAI(estado,texto){
            vitaiEstado=estado;
            const configuracoes={
                verificando:{rotulo:'VERIFICANDO...',ponto:'bg-amber-400',cor:'text-amber-700'},
                conectado:{rotulo:'CONECTADO',ponto:'bg-emerald-500',cor:'text-emerald-700'},
                desconectado:{rotulo:'DESCONECTADO',ponto:'bg-rose-500',cor:'text-rose-700'},
                nao_configurado:{rotulo:'DESCONECTADO',ponto:'bg-rose-500',cor:'text-rose-700'},
                aguardando:{rotulo:'LOGIN AUTOMÁTICO',ponto:'bg-blue-500',cor:'text-blue-800'}
            };
            const cfg=configuracoes[estado]||configuracoes.desconectado;
            const dot=document.getElementById('vitaiStatusDot'),label=document.getElementById('vitaiStatusText'),card=document.getElementById('vitaiHeaderStatus');
            if(dot)dot.className='h-2.5 w-2.5 rounded-full '+cfg.ponto;
            if(label){label.textContent=texto||cfg.rotulo;label.className='font-extrabold '+cfg.cor;}
            if(card)card.className='mt-4 flex items-center gap-2 text-sm font-extrabold '+cfg.cor;
        }
        async function chamarRelayVITAI(rota,metodo='POST',corpo=null,signal=null){
            if(signal&&signal.aborted)throw new DOMException('Consulta cancelada.','AbortError');
            const {data,error}=await supabaseClient.auth.getSession();
            if(signal&&signal.aborted)throw new DOMException('Consulta cancelada.','AbortError');
            if(error)throw error;
            const accessToken=data.session&&data.session.access_token;
            if(!accessToken)throw new Error('Sua sessão CPAM expirou. Entre novamente no sistema.');
            const headers={'Authorization':'Bearer '+accessToken,'apikey':SUPABASE_PUBLISHABLE_KEY};
            const opcoes={method:metodo,headers:headers,cache:'no-store',signal:signal||undefined};
            if(metodo!=='GET'){headers['Content-Type']='application/json';opcoes.body=JSON.stringify(corpo||{});}
            const resposta=await fetch(SUPABASE_URL+'/functions/v1/vitai-direct/'+rota,opcoes);
            let dados={};try{dados=await resposta.json();}catch(e){}
            if(!resposta.ok)throw new Error(dados.error||'Falha ao comunicar com a integração VITAI ('+resposta.status+').');
            return dados;
        }

        let sisregConfigurado=false,sisregVerificacaoEmAndamento=false,sisregStatusPromise=null,sisregEstado='nao_solicitada',sisregConsultaController=null,sisregConsultaProgressTimer=null;
        let sisregUltimaDuracaoMs=null;
        async function chamarRelaySISREG(rota,corpo={},signal){
            const {data,error}=await supabaseClient.auth.getSession();
            if(error)throw error;
            const token=data.session&&data.session.access_token;
            if(!token)throw new Error('Sua sessão CPAM expirou. Entre novamente no sistema.');
            const resposta=await fetch(SUPABASE_URL+'/functions/v1/sisreg-direct/'+rota,{method:'POST',headers:{'Authorization':'Bearer '+token,'apikey':SUPABASE_PUBLISHABLE_KEY,'Content-Type':'application/json'},cache:'no-store',body:JSON.stringify(corpo),signal});
            let dados={};try{dados=await resposta.json();}catch(e){}
            if(!resposta.ok)throw new Error(dados.error||'Falha ao comunicar com a integração SISREG ('+resposta.status+').');
            return dados;
        }
        function atualizarBadgeSISREG(estado){
            sisregEstado=estado;
            const el=document.getElementById('sisregStatusIntegracao');
            if(!el)return;
            const icone=document.getElementById('sisregStatusIcon');
            const cfg={
                nao_solicitada:{texto:'VERIFICAÇÃO NÃO SOLICITADA',classe:'text-slate-600',icone:'fa-circle-minus'},
                verificando:{texto:'VERIFICANDO CONEXÃO',classe:'text-amber-700',icone:'fa-arrows-rotate'},
                conectado:{texto:'CONECTADO',classe:'text-emerald-800',icone:'fa-check'},
                aguardando:{texto:'DESCONECTADO · LOGIN AUTOMÁTICO NA PRÓXIMA CONSULTA',classe:'text-rose-700',icone:'fa-xmark'},
                desconectado:{texto:'DESCONECTADO',classe:'text-rose-700',icone:'fa-xmark'},
                erro:{texto:'DESCONECTADO',classe:'text-rose-700',icone:'fa-xmark'}
            }[estado]||{texto:'DESCONECTADO',classe:'text-rose-700',icone:'fa-xmark'};
            el.className='mt-4 flex items-center gap-2 text-sm font-extrabold '+cfg.classe;
            if(icone)icone.className='fa-solid '+cfg.icone;
            const texto=el.querySelector('span');
            if(texto)texto.textContent=cfg.texto;
        }
        function abrirModalSISREG(){
            document.getElementById('sisregUsuario').value='';document.getElementById('sisregSenha').value='';
            document.getElementById('sisregConfigAjuda').textContent=sisregConfigurado?'Seu acesso já está salvo. Informe usuário e senha somente se quiser substituir as credenciais atuais.':'Informe seu usuário e senha SISREG. O Supabase validará e guardará o acesso criptografado.';
            document.getElementById('modalConfigSISREG').classList.remove('hidden');document.getElementById('sisregUsuario').focus();
        }
        function fecharModalSISREG(){document.getElementById('modalConfigSISREG')?.classList.add('hidden');document.getElementById('formConfigSISREG')?.reset();}
        async function verificarStatusSISREG(silencioso=true){
            if(sisregStatusPromise)return sisregStatusPromise;
            if(!usuarioAtual){sisregConfigurado=false;atualizarBadgeSISREG('desconectado');return;}
            sisregVerificacaoEmAndamento=true;atualizarBadgeSISREG('verificando');
            const tarefa=(async()=>{
                try{
                    const r=await chamarRelaySISREG('status',{verificarRemoto:!silencioso});
                    sisregConfigurado=!!r.configured;
                    atualizarBadgeSISREG(!sisregConfigurado?'desconectado':(r.connected?'conectado':'aguardando'));
                    if(!sisregConfigurado)abrirModalSISREG();
                    if(!silencioso)exibirToast(r.connected?'Conexão SISREG pronta para uso.':(r.configured?'Acesso salvo. O login será refeito automaticamente na próxima consulta.':'Configure seu acesso SISREG para habilitar a consulta.'),r.connected?'sucesso':'info');
                }catch(e){
                    atualizarBadgeSISREG(sisregConfigurado?'erro':'desconectado');
                    if(!silencioso)exibirToast(e.message,'erro');else console.warn('Status SISREG:',e.message);
                }
            })();
            sisregStatusPromise=tarefa;
            try{await tarefa;}finally{
                sisregVerificacaoEmAndamento=false;
                if(sisregStatusPromise===tarefa)sisregStatusPromise=null;
            }
        }
        async function salvarCredenciaisSISREG(evento){
            evento.preventDefault();const usuario=timedTexto(document.getElementById('sisregUsuario').value),senha=document.getElementById('sisregSenha').value;
            if(!usuario||!senha){exibirToast('Informe usuário e senha SISREG.','erro');return;}
            const botao=document.getElementById('btnSalvarCredenciaisSISREG'),original=botao.innerHTML;botao.disabled=true;botao.innerHTML='<i class="fa-solid fa-spinner fa-spin mr-2"></i>Validando acesso...';atualizarBadgeSISREG('verificando');
            try{const r=await chamarRelaySISREG('configure',{usuario,senha});document.getElementById('sisregSenha').value='';if(!r.ok||!r.connected)throw new Error(r.error||'O SISREG não confirmou a autenticação.');sisregConfigurado=true;atualizarBadgeSISREG('conectado');fecharModalSISREG();exibirToast('Acesso SISREG validado e salvo com segurança. Nas próximas consultas o login será automático.','sucesso');}
            catch(e){atualizarBadgeSISREG(sisregConfigurado?'erro':'desconectado');exibirToast(e.message,'erro');}
            finally{botao.disabled=false;botao.innerHTML=original;}
        }
        function cancelarConsultaSISREG(){
            const controller=sisregConsultaController;sisregConsultaController=null;
            if(sisregConsultaProgressTimer){clearInterval(sisregConsultaProgressTimer);sisregConsultaProgressTimer=null;}
            if(controller&&!controller.signal.aborted)controller.abort();
            const botao=document.getElementById('btnConsultarSISREG'),campo=document.getElementById('regularBuscaPaciente'),box=document.getElementById('sisregLocalResultado');
            if(botao){botao.disabled=false;botao.innerHTML='<i class="fa-solid fa-magnifying-glass mr-2"></i>Buscar paciente';}
            if(campo)campo.disabled=false;
            if(box){box.innerHTML='';box.classList.add('hidden');}
            exibirToast('Consulta SISREG cancelada. Você pode corrigir o número ou iniciar uma nova busca.','info');
        }
        async function consultarPacienteSISREG(){
            const campo=document.getElementById('regularBuscaPaciente'),valor=String(campo.value||'').replace(/\D/g,''),box=document.getElementById('regularResultadosSISREG'),localBox=document.getElementById('sisregLocalResultado'),erro=document.getElementById('regularBuscaErro');
            if(sisregConsultaController)return;
            const tipo=valor.length===11?'cpf':(valor.length===15?'cns':'');
            let mensagem='';
            if(!valor) mensagem='Informe um CPF (11 dígitos) ou Cartão do SUS/CNS (15 dígitos).';
            else if(!tipo) mensagem='Foram informados '+valor.length+' dígitos. O CPF deve ter exatamente 11 dígitos ou o CNS exatamente 15 dígitos.';
            else if(tipo==='cpf'&&!cpfRegularValido(valor)) mensagem='CPF inválido: os dígitos verificadores não conferem. Confira o número informado.';
            else if(tipo==='cns'&&!cnsRegularValido(valor)) mensagem='Cartão do SUS (CNS) inválido: o número não passou pela regra oficial de validação.';
            if(mensagem){
                erro.textContent=mensagem;erro.classList.remove('hidden');campo.classList.add('border-rose-500','ring-1','ring-rose-300');campo.classList.remove('border-emerald-300');campo.setAttribute('aria-invalid','true');campo.focus();return;
            }
            erro.textContent='';erro.classList.add('hidden');campo.classList.remove('border-rose-500','ring-1','ring-rose-300');campo.classList.add('border-emerald-300');campo.setAttribute('aria-invalid','false');
            const btn=document.getElementById('btnConsultarSISREG');
            btn.disabled=true;btn.innerHTML='<i class="fa-solid fa-spinner fa-spin mr-2"></i>Buscando no CPAM...';campo.disabled=true;
            box.classList.add('hidden');localBox.classList.remove('hidden');
            localBox.innerHTML='<p class="text-xs font-semibold text-emerald-900"><i class="fa-solid fa-database mr-2"></i>Pesquisando primeiro no banco de pacientes do CPAM...</p>';
            try{
                const colunaDocumento=tipo==='cpf'?'cpf':'cns';
                const {data:pacienteLocal,error:erroLocal}=await supabaseClient.from('pacientes').select('id,codigo_paciente,nome_paciente,data_nascimento,cpf,cns,numero_cadastro_ambulatorio,nome_mae,telefone,endereco,numero,bairro,cep,municipio').eq(colunaDocumento,valor).limit(1).maybeSingle();
                if(erroLocal)throw erroLocal;
                if(pacienteLocal){
                    limparPacienteRegular(false);
                    selecionarPacienteRegular(pacienteLocal);
                    localBox.innerHTML='<p class="text-xs font-semibold text-emerald-800"><i class="fa-solid fa-circle-check mr-2"></i>Paciente encontrado no banco do CPAM. Os dados foram preenchidos; nenhuma consulta ao SISREG foi realizada.</p>';
                    localBox.classList.remove('hidden');
                    return;
                }
            }catch(erroLocal){
                console.error('Falha ao consultar paciente na base local do CPAM:',erroLocal);
                localBox.innerHTML='<p class="text-xs font-semibold text-rose-700"><i class="fa-solid fa-circle-exclamation mr-2"></i>Não foi possível consultar o banco do CPAM. Por segurança, a consulta ao SISREG não será iniciada. Verifique a conexão e tente novamente.</p>';
                exibirToast('Falha ao consultar o cadastro local do paciente.','erro');
                return;
            }finally{
                btn.disabled=false;btn.innerHTML='<i class="fa-solid fa-magnifying-glass mr-2"></i>Buscar paciente';campo.disabled=false;
            }
            // A verificação de conexão roda em segundo plano e nunca bloqueia a pesquisa.
            btn.disabled=true;btn.innerHTML='<i class="fa-solid fa-spinner fa-spin mr-2"></i>Consultando SISREG...';campo.disabled=true;
            const controller=new AbortController();
            sisregConsultaController=controller;btn.disabled=true;btn.innerHTML='<i class="fa-solid fa-spinner fa-spin mr-2"></i>Consultando...';campo.disabled=true;
            box.classList.add('hidden');localBox.classList.remove('hidden');
            localBox.innerHTML='<div class="flex flex-wrap items-center justify-between gap-2"><p class="text-xs font-semibold text-emerald-900"><i class="fa-solid fa-spinner fa-spin mr-2"></i>Aguardando informações do SISREG...</p><button type="button" onclick="cancelarConsultaSISREG()" class="rounded-lg border border-rose-300 bg-white px-3 py-2 text-[11px] font-bold text-rose-700 hover:bg-rose-50">Cancelar / Reiniciar</button></div><div class="mt-3 h-2 w-full overflow-hidden rounded-full bg-emerald-100" role="progressbar" aria-label="Progresso estimado da consulta SISREG" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0"><div id="sisregLocalProgress" class="h-full rounded-full bg-emerald-600" style="width:0%;transition:width .35s ease"></div></div><p id="sisregLocalProgressLabel" class="mt-1 text-right text-[10px] text-emerald-800">Aguardando retorno do SISREG - 0%</p>';
            const inicio=performance.now(),progress=document.getElementById('sisregLocalProgress'),label=document.getElementById('sisregLocalProgressLabel');
            // Primeira consulta usa a referência observada de ~5s; depois, adapta ao último tempo real concluído nesta tela.
            const duracaoReferencia=Math.max(1200,Math.min(12000,sisregUltimaDuracaoMs||5000));
            sisregConsultaProgressTimer=setInterval(()=>{if(sisregConsultaController!==controller)return;const decorrido=performance.now()-inicio;const pct=Math.min(92,92*(1-Math.exp(-3*decorrido/duracaoReferencia)));if(progress){progress.style.width=pct.toFixed(1)+'%';progress.parentElement.setAttribute('aria-valuenow',String(Math.round(pct)));}if(label)label.textContent='Consultando SISREG · progresso estimado '+Math.floor(pct)+'%';},100);
            try{
                const r=await chamarRelaySISREG('search',{tipo,identificador:valor},controller.signal),p=r.paciente||{};
                const mapa=p.campos||{};
                p.nome=p.nome||mapa.nome||mapa['nome completo']||mapa['nome do paciente']||'';
                p.nascimento=p.nascimento||mapa['data de nascimento']||mapa.nascimento||'';
                p.cpf=p.cpf||mapa.cpf||mapa['numero cpf']||'';
                p.cns=p.cns||mapa.cns||mapa['cartao sus']||mapa['numero cns']||'';
                p.mae=p.mae||mapa['nome da mae']||mapa.mae||'';
                p.telefone=p.telefone||mapa.telefone||mapa.celular||'';
                p.endereco=p.endereco||mapa.logradouro||mapa.endereco||'';
                p.numero=p.numero||mapa.numero||'';
                p.bairro=p.bairro||mapa.bairro||'';
                p.municipio=p.municipio||mapa['municipio de residencia']||mapa.municipio||'';
                p.cep=p.cep||mapa.cep||'';
                const aplicarDadosSISREG=async()=>{
                    limparPacienteRegular(false);let existente=null;
                    const colDocumento=p.cpf?'cpf':(p.cns?'cns':'');
                    const valorDocumento=colDocumento?String(p[colDocumento]).replace(/\D/g,''):'';
                    const consultaDocumento=colDocumento
                        ? supabaseClient.from('pacientes').select('id,codigo_paciente,nome_paciente,data_nascimento,cpf,cns,numero_cadastro_ambulatorio,nome_mae,telefone,endereco,numero,bairro,cep,municipio').eq(colDocumento,valorDocumento).limit(1)
                        : Promise.resolve({data:[],error:null});
                    const consultaNome=p.nome
                        ? supabaseClient.from('pacientes').select('id,codigo_paciente,nome_paciente,data_nascimento,cpf,cns,numero_cadastro_ambulatorio,nome_mae,telefone,endereco,numero,bairro,cep,municipio').ilike('nome_paciente',p.nome).limit(5)
                        : Promise.resolve({data:[],error:null});
                    const [resultadoDocumento,resultadoNome]=await Promise.all([consultaDocumento,consultaNome]);
                    if(resultadoDocumento.error)throw resultadoDocumento.error;
                    existente=resultadoDocumento.data&&resultadoDocumento.data[0]||null;
                    if(!existente&&p.nome){
                        if(resultadoNome.error)throw resultadoNome.error;
                        existente=(resultadoNome.data||[]).find(x=>!p.nascimento||!x.data_nascimento||normalizarDataSISREG(p.nascimento)===String(x.data_nascimento).slice(0,10))||null;
                    }
                    if(sisregConsultaController!==controller)return;
                    if(existente){regularPacienteAtual=existente;p.nome=p.nome||existente.nome_paciente;p.nascimento=p.nascimento||existente.data_nascimento;p.cpf=p.cpf||existente.cpf;p.cns=p.cns||existente.cns;p.mae=p.mae||existente.nome_mae;p.telefone=p.telefone||existente.telefone;p.endereco=p.endereco||existente.endereco;p.numero=p.numero||existente.numero;p.bairro=p.bairro||existente.bairro;p.municipio=p.municipio||existente.municipio;p.cep=p.cep||existente.cep;document.getElementById('regularProntuarioAmb').value=existente.numero_cadastro_ambulatorio||'';}
                    document.getElementById('regularNomePaciente').value=p.nome||'';document.getElementById('regularNascimento').value=normalizarDataSISREG(p.nascimento);document.getElementById('regularCPF').value=p.cpf||'';document.getElementById('regularCNS').value=p.cns||'';document.getElementById('regularNomeMae').value=p.mae||'';document.getElementById('regularTelefone').value=p.telefone||'';document.getElementById('regularEndereco').value=p.endereco||'';document.getElementById('regularNumeroEndereco').value=p.numero||'';document.getElementById('regularBairro').value=p.bairro||'';document.getElementById('regularMunicipio').value=p.municipio||'';document.getElementById('regularCEP').value=p.cep||'';
                    regularDadosSISREG=true;['regularNomePaciente','regularNascimento','regularCPF','regularCNS','regularNomeMae','regularTelefone','regularEndereco','regularNumeroEndereco','regularBairro','regularMunicipio','regularCEP'].forEach(id=>document.getElementById(id).readOnly=false);
                    const st=document.getElementById('regularPacienteStatus');st.textContent=existente?'Paciente localizado na base':'Dados importados do SISREG · confirmar cadastro';st.className=existente?'rounded-full bg-emerald-100 px-3 py-1 text-[10px] font-bold text-emerald-800':'rounded-full bg-blue-100 px-3 py-1 text-[10px] font-bold text-blue-800';
                    const resumo=document.getElementById('regularPacienteSelecionado');resumo.textContent=existente?'Cadastro existente localizado. Os dados foram preenchidos e vinculados ao paciente.':'Dados recebidos do SISREG. Confira e complete o cadastro; ao salvar, será gerado o prontuário interno do Bloco.';resumo.classList.remove('hidden');
                };
                await aplicarDadosSISREG();if(sisregConsultaController!==controller)return;regularConfirmacaoPresencialSISREG=null;abrirConfirmacaoPresencialSISREG();sisregUltimaDuracaoMs=performance.now()-inicio;const campoProntuario=document.getElementById('regularProntuarioAmb');if(campoProntuario&&!campoProntuario.disabled){campoProntuario.readOnly=!!(regularPacienteAtual&&regularPacienteAtual.numero_cadastro_ambulatorio);requestAnimationFrame(()=>{if(!campoProntuario.isConnected||campoProntuario.disabled)return;const topoProntuario=campoProntuario.getBoundingClientRect().top+window.scrollY-(window.innerHeight*0.68);window.scrollTo({top:topoProntuario,behavior:'smooth'});campoProntuario.focus({preventScroll:true});if(!campoProntuario.readOnly)campoProntuario.select?.();});}
                if(sisregConsultaProgressTimer){clearInterval(sisregConsultaProgressTimer);sisregConsultaProgressTimer=null;}
                const pbar=document.getElementById('sisregLocalProgress'),plabel=document.getElementById('sisregLocalProgressLabel');if(pbar){pbar.style.width='100%';pbar.parentElement.setAttribute('aria-valuenow','100');}if(plabel)plabel.textContent='Dados preenchidos · 100%';
                localBox.querySelector('p').innerHTML='<i class="fa-solid fa-circle-check mr-2"></i>Dados recebidos do SISREG e preenchidos no formulário.';localBox.querySelector('button')?.remove();
                atualizarBadgeSISREG('conectado');
            }catch(e){
                if(e&&e.name==='AbortError')return;
                if(sisregConsultaController!==controller)return;
                localBox.innerHTML='<p class="text-xs font-semibold text-rose-700">'+escaparHtml(e.message||'Falha ao consultar SISREG.')+'</p><button type="button" onclick="cancelarConsultaSISREG()" class="mt-2 rounded-lg border border-slate-300 bg-white px-3 py-2 text-[11px] font-bold text-slate-700">Fechar / Reiniciar</button>';
                atualizarBadgeSISREG('erro');exibirToast(e.message,'erro');
            }finally{
                if(sisregConsultaController===controller){sisregConsultaController=null;if(sisregConsultaProgressTimer){clearInterval(sisregConsultaProgressTimer);sisregConsultaProgressTimer=null;}btn.disabled=false;btn.innerHTML='<i class="fa-solid fa-magnifying-glass mr-2"></i>Buscar paciente';campo.disabled=false;}
            }
        }
        function abrirConfirmacaoPresencialSISREG(){
            const nome=document.getElementById('regularNomePaciente')?.value.trim()||'—';
            const nascimento=document.getElementById('regularNascimento')?.value||'';
            const cpf=document.getElementById('regularCPF')?.value.trim()||'';
            const cns=document.getElementById('regularCNS')?.value.trim()||'';
            const mae=document.getElementById('regularNomeMae')?.value.trim()||'—';
            const telefone=document.getElementById('regularTelefone')?.value.trim()||'';
            const dataNascimento=nascimento?new Date(nascimento+'T12:00:00').toLocaleDateString('pt-BR'):'Não informado';
            document.getElementById('sisregConfirmNome').textContent=nome;
            document.getElementById('sisregConfirmNascimento').textContent=dataNascimento;
            document.getElementById('sisregConfirmDocumento').textContent=[cpf&&('CPF: '+cpf),cns&&('CNS: '+cns)].filter(Boolean).join(' · ')||'Não informado';
            document.getElementById('sisregConfirmMae').textContent=mae;
            document.getElementById('sisregConfirmProntuario').value=document.getElementById('regularProntuarioAmb')?.value.trim()||'';
            document.getElementById('sisregConfirmTelefone').value=telefone;
            document.querySelectorAll('input[name="sisregConfirmWhatsapp"]').forEach(el=>el.checked=false);
            document.getElementById('sisregConfirmPresencial').checked=false;
            const erro=document.getElementById('sisregConfirmErro');erro.textContent='';erro.classList.add('hidden');
            const modal=document.getElementById('modalConfirmacaoPresencialSISREG');if(modal.parentElement!==document.body)document.body.appendChild(modal);modal.classList.remove('hidden');
            setTimeout(()=>document.getElementById('sisregConfirmProntuario')?.focus(),50);
        }
        function fecharConfirmacaoPresencialSISREG(){
            document.getElementById('modalConfirmacaoPresencialSISREG')?.classList.add('hidden');
        }
        function confirmarPresencialSISREG(){
            const telefone=document.getElementById('sisregConfirmTelefone').value.trim();
            const prontuario=document.getElementById('sisregConfirmProntuario').value.trim();
            const whatsapp=document.querySelector('input[name="sisregConfirmWhatsapp"]:checked')?.value||'';
            const presencial=document.getElementById('sisregConfirmPresencial').checked;
            const erro=document.getElementById('sisregConfirmErro');
            if(!whatsapp){erro.textContent='Informe se o número confirmado é WhatsApp.';erro.classList.remove('hidden');return;}
            if(!presencial){erro.textContent='Marque a confirmação presencial para continuar.';erro.classList.remove('hidden');return;}
            document.getElementById('regularTelefone').value=telefone;
            document.getElementById('regularProntuarioAmb').value=prontuario;
            regularConfirmacaoPresencialSISREG={confirmado:true,telefone:telefone||null,whatsapp:whatsapp,confirmado_em:new Date().toISOString(),confirmado_por:usuarioAtual?.id||null,metodo:'presencial',origem:regularDadosSISREG?'sisreg':(regularPacienteAtual?'banco_local':'cadastro_manual')};
            fecharConfirmacaoPresencialSISREG();
            const resumo=document.getElementById('regularPacienteSelecionado');
            if(resumo){resumo.textContent='Dados conferidos presencialmente. Prontuário ambulatorial: '+(prontuario||'não informado')+'. WhatsApp: '+(whatsapp==='sim'?'confirmado':'não informado como WhatsApp')+'.';resumo.classList.remove('hidden');}
            exibirToast('Confirmação presencial registrada.','sucesso');
        }

        function normalizarDataSISREG(valor){
            const v=String(valor||'').trim();let m=v.match(/^(\d{2})\/(\d{2})\/(\d{4})/);if(m)return m[3]+'-'+m[2]+'-'+m[1];m=v.match(/^(\d{4})-(\d{2})-(\d{2})/);return m?m[0]:'';
        }

        function aguardarIntervaloVITAI(ms,signal){
            return new Promise((resolve,reject)=>{
                if(signal&&signal.aborted){reject(new DOMException('Consulta cancelada.','AbortError'));return;}
                const timer=setTimeout(finalizar,ms);
                function limpar(){clearTimeout(timer);if(signal)signal.removeEventListener('abort',abortar);}
                function finalizar(){limpar();resolve();}
                function abortar(){limpar();reject(new DOMException('Consulta cancelada.','AbortError'));}
                if(signal)signal.addEventListener('abort',abortar,{once:true});
            });
        }
        async function aguardarJobVITAI(jobId,tempoMaximo=45000,signal=null){
            const limite=Date.now()+tempoMaximo;
            while(Date.now()<limite){
                await aguardarIntervaloVITAI(750,signal);
                const resposta=await chamarRelayVITAI('job/'+encodeURIComponent(jobId),'GET',null,signal);
                const job=resposta.job;
                if(job&&['completed','failed'].includes(job.status))return job;
            }
            return null;
        }
        function abrirModalVITAI(){
            const modal=document.getElementById('modalConfigVITAI');
            if(!modal)return;
            document.getElementById('vitaiUsuario').value='';
            document.getElementById('vitaiSenha').value='';
            const ajuda=document.getElementById('vitaiConfigAjuda');
            if(ajuda)ajuda.textContent=vitaiConfigurado?'Seu acesso já está salvo. Informe usuário e senha somente se quiser substituir as credenciais atuais. O login é validado pelo Supabase, sem abrir o VITAI no computador.':'Informe seu usuário e senha VITAI / TIMED. O Supabase fará a validação e guardará o acesso criptografado.';
            modal.classList.remove('hidden');
            document.getElementById('vitaiUsuario').focus();
        }
        function fecharModalVITAI(){
            const modal=document.getElementById('modalConfigVITAI');
            if(modal)modal.classList.add('hidden');
            const form=document.getElementById('formConfigVITAI');
            if(form)form.reset();
        }
        async function verificarStatusVITAI(silencioso=false){
            if(!usuarioAtual||vitaiVerificacaoEmAndamento)return;
            vitaiVerificacaoEmAndamento=true;
            atualizarBadgeVITAI('verificando');
            try{
                const resposta=await chamarRelayVITAI('status','POST',{});
                vitaiConfigurado=!!resposta.configured;
                if(!vitaiConfigurado){
                    atualizarBadgeVITAI('nao_configurado');
                    if(!silencioso)exibirToast('Configure seu acesso TIMED uma única vez para habilitar as consultas.','erro');
                    return;
                }
                atualizarBadgeVITAI(resposta.connected?'conectado':'aguardando');
                if(!silencioso)exibirToast(resposta.connected?'Acesso VITAI validado e pronto para uso.':'Acesso VITAI salvo. A sessão será aberta automaticamente na próxima consulta.','sucesso');
            }catch(error){
                const mensagem=String(error&&error.message||'');
                const falhaAutenticacao=/não confirmou a autenticação|confira usuário e senha|credenciais?[^.]{0,40}inválid|usuário[^.]{0,40}senha/i.test(mensagem);
                if(falhaAutenticacao){
                    vitaiConfigurado=false;
                    atualizarBadgeVITAI('nao_configurado');
                    abrirModalVITAI();
                    const ajuda=document.getElementById('vitaiConfigAjuda');
                    if(ajuda)ajuda.textContent='A sessão VITAI expirou e o login automático não foi aceito. Informe novamente seu usuário e senha para renovar o acesso.';
                    if(!silencioso)exibirToast(mensagemErroAmigavel(error),'erro');
                }else{
                    atualizarBadgeVITAI(vitaiConfigurado?'desconectado':'nao_configurado');
                    if(!silencioso)exibirToast(mensagemErroAmigavel(error),'erro');
                    else console.warn('Não foi possível verificar o acesso VITAI:',error.message);
                }
            }finally{vitaiVerificacaoEmAndamento=false;}
        }
        async function salvarCredenciaisVITAI(evento){
            evento.preventDefault();
            const usuario=timedTexto(document.getElementById('vitaiUsuario').value),senha=document.getElementById('vitaiSenha').value;
            if(!usuario||!senha){exibirToast('Informe o usuário e a senha TIMED.','erro');return;}
            const botao=document.getElementById('btnSalvarCredenciaisVITAI'),textoOriginal=botao.innerHTML;
            botao.disabled=true;botao.innerHTML='<i class="fa-solid fa-spinner fa-spin mr-2"></i>Enviando para validação...';
            try{
                atualizarBadgeVITAI('verificando');
                const resposta=await chamarRelayVITAI('configure','POST',{usuario,senha});
                document.getElementById('vitaiSenha').value='';
                if(!resposta.ok||!resposta.configured)throw new Error(resposta.error||'O VITAI não confirmou as credenciais.');
                vitaiConfigurado=true;atualizarBadgeVITAI('conectado');fecharModalVITAI();
                exibirToast('Acesso validado e salvo com segurança no Supabase. Nas próximas consultas não será necessário informar a senha.','sucesso');
            }catch(error){
                atualizarBadgeVITAI(vitaiConfigurado?'desconectado':'nao_configurado');
                exibirToast(mensagemErroAmigavel(error),'erro');
            }finally{botao.disabled=false;botao.innerHTML=textoOriginal;}
        }
        let timedConsultaController=null;
        let timedConsultaProgressTimer=null;
        function cancelarConsultaTimedLocal(){
            const controller=timedConsultaController;timedConsultaController=null;
            if(timedConsultaProgressTimer){clearInterval(timedConsultaProgressTimer);timedConsultaProgressTimer=null;}
            if(controller&&!controller.signal.aborted)controller.abort();
            const botao=document.getElementById('btnTimedConsultar'),campo=document.getElementById('timedPacienteBe'),box=document.getElementById('timedLocalResultado');
            const cancelar=document.getElementById('btnTimedCancelar');
            if(botao){botao.disabled=false;botao.textContent='Buscar e preencher';}
            if(campo)campo.disabled=false;if(cancelar)cancelar.remove();
            if(box){box.innerHTML='';box.classList.add('hidden');}
            exibirToast('Consulta VITAI cancelada. Você já pode iniciar uma nova busca.','info');
        }
        async function consultarTimedLocal(){
            const campo=document.getElementById('timedPacienteBe'),be=timedTexto(campo.value),box=document.getElementById('timedLocalResultado');
            if(timedConsultaController)return;
            if(!be){exibirToast('Informe primeiro o número da BE VITAI do paciente.','erro');campo.focus();return;}
            if(pacientesHojeUrgenciaCadastroAtivo&&pacientesHojeUrgenciaBeConsultada&&pacientesHojeUrgenciaBeConsultada!==be)pacientesHojeUrgenciaBeConsultada='';
            if(pacienteModalAtual){exibirToast('A busca pela BE está disponível na criação de um novo paciente.','erro');return;}
            if(!vitaiConfigurado){
                if(vitaiVerificacaoEmAndamento){exibirToast('Aguarde a verificação da conexão VITAI terminar.','info');return;}
                await verificarStatusVITAI(true);
                if(!vitaiConfigurado){exibirToast('Seu acesso VITAI ainda não está configurado. Informe suas credenciais para continuar.','info');abrirModalVITAI();return;}
            }
            const botao=document.getElementById('btnTimedConsultar'),controller=new AbortController();
            timedConsultaController=controller;botao.disabled=true;botao.textContent='Consultando...';campo.disabled=true;box.classList.remove('hidden');
            box.innerHTML='<style>@keyframes timedVitaiIndeterminate{0%{transform:translateX(-110%)}100%{transform:translateX(310%)}}.timed-vitai-indeterminate{width:34%;animation:timedVitaiIndeterminate 1.35s ease-in-out infinite}</style><div class="flex flex-wrap items-center justify-between gap-2"><p class="text-xs font-semibold text-teal-800"><i class="fa-solid fa-spinner fa-spin mr-2"></i>Consultando informações no VITAI...</p><button type="button" id="btnTimedCancelar" onclick="cancelarConsultaTimedLocal()" class="rounded-lg border border-rose-300 bg-white px-3 py-2 text-[11px] font-bold text-rose-700 hover:bg-rose-50">Cancelar / Reiniciar</button></div><div class="mt-3 h-2 w-full overflow-hidden rounded-full bg-slate-100" aria-label="Consulta VITAI em andamento" aria-busy="true"><div id="timedLocalProgress" class="timed-vitai-indeterminate h-full rounded-full bg-teal-600" style="width:34%"></div></div><p id="timedLocalProgressLabel" class="mt-1 text-right text-[10px] text-slate-500">Consultando VITAI · aguardando retorno</p>';
            const progress=document.getElementById('timedLocalProgress'),progressLabel=document.getElementById('timedLocalProgressLabel');
            // A consulta não fornece progresso mensurável. Mantemos animação indeterminada
            // até receber e validar os dados, evitando percentuais estimados que confundem.
            if(progress){progress.style.width='34%';progress.classList.add('timed-vitai-indeterminate');progress.parentElement.removeAttribute('role');progress.parentElement.removeAttribute('aria-valuenow');progress.parentElement.setAttribute('aria-busy','true');}
            if(progressLabel)progressLabel.textContent='Consultando VITAI · aguardando retorno';
            try{
                const retorno=await chamarRelayVITAI('search','POST',{be},controller.signal);
                const paciente=retorno.paciente||retorno.data?.paciente||retorno.result?.paciente||retorno.result?.data?.paciente||retorno.data||retorno.result||retorno;
                if(!paciente||typeof paciente!=='object'||Array.isArray(paciente)||!paciente.nome)throw new Error('A consulta foi concluída, mas os dados do paciente vieram em formato inesperado.');
                if(timedConsultaController!==controller)return;
                if(pacientesHojeUrgenciaCadastroAtivo){
                    const {data:localizados,error:erroLocal}=await supabaseClient.from('pacientes').select(CAMPOS_PACIENTE_MODAL).eq('numero_be_vitai',be).limit(2);
                    if(erroLocal)throw erroLocal;
                    if(localizados&&localizados.length>1)throw new Error('Há mais de um cadastro com essa BE no banco do CPAM. Não é seguro continuar automaticamente; solicite a conferência dos registros.');
                    if(localizados&&localizados.length===1){
                        const existente=localizados[0];
                        const usarExistente=await confirmarDialogo({titulo:'Paciente já cadastrado no CPAM',mensagem:'A BE informada já pertence a um paciente cadastrado.',detalhes:(existente.nome_paciente||'Paciente')+' · Prontuário interno '+formatarCodigoPaciente(existente.codigo_paciente)+'\n\nDeseja utilizar este cadastro para continuar o registro da cirurgia de urgência?'});
                        if(usarExistente){await pacientesHojePrepararRegistroUrgencia(existente);}
                        else{box.classList.remove('hidden');box.innerHTML='<p class="text-sm font-bold text-amber-800">Paciente já cadastrado. Confira o cadastro existente antes de prosseguir; não será criado um segundo registro para esta BE.</p>';}
                        return;
                    }
                    pacientesHojeUrgenciaBeConsultada=be;
                }
                if(timedConsultaProgressTimer){clearInterval(timedConsultaProgressTimer);timedConsultaProgressTimer=null;}
                if(progress){progress.classList.remove('timed-vitai-indeterminate');progress.style.animation='none';progress.style.transform='none';progress.style.width='100%';progress.parentElement.removeAttribute('aria-busy');progress.parentElement.setAttribute('role','progressbar');progress.parentElement.setAttribute('aria-valuemin','0');progress.parentElement.setAttribute('aria-valuemax','100');progress.parentElement.setAttribute('aria-valuenow','100');}
                if(progressLabel)progressLabel.textContent='Consulta concluída · 100%';
                timedLocalResultado=paciente;renderizarResultadoTimedLocal(paciente);
                if(pacientesHojeUrgenciaCadastroAtivo){const aviso=document.createElement('p');aviso.className='mt-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs font-semibold text-amber-900';aviso.textContent='A BE foi consultada no VITAI e não existe cadastro com esse número no banco do CPAM. Confira os dados preenchidos e clique em “Salvar Cadastro”; após salvar, o formulário da cirurgia de urgência será aberto automaticamente.';document.getElementById('timedLocalResultado')?.appendChild(aviso);}
                const dadosTempoVITAI=retorno;

                atualizarBadgeVITAI('conectado');
            }catch(error){
                if(error&&error.name==='AbortError')return;
                if(timedConsultaController!==controller)return;

                box.innerHTML='<p class="text-xs font-semibold text-rose-700">'+timedHtml(error.message)+'</p>';
                if(/não respondeu|não foi possível|falha/i.test(error.message))atualizarBadgeVITAI('desconectado');
                exibirToast(mensagemErroAmigavel(error),'erro');
            }finally{
                if(timedConsultaController===controller){timedConsultaController=null;if(timedConsultaProgressTimer){clearInterval(timedConsultaProgressTimer);timedConsultaProgressTimer=null;}campo.disabled=false;botao.disabled=false;botao.textContent='Buscar e preencher';const cancelar=document.getElementById('btnTimedCancelar');if(cancelar)cancelar.remove();}
            }
        }
        function renderizarResultadoTimedLocal(p){
            if(!p)return;
            const e=p.endereco||{},telefone=(p.telefones||[]).map(t=>(t.ddd?'('+t.ddd+') ':'')+t.numero).filter(Boolean).join(' / ');
            const endereco=[e.tipoLogradouro,e.logradouro].filter(Boolean).join(' ').trim();
            const valores={paciente_nome:p.nome,paciente_prontuario:p.prontuarioTimed,paciente_cpf:p.cpf,paciente_cns:p.cns,paciente_nascimento:normalizarDataParaInput(p.nascimento),paciente_mae:p.mae,paciente_telefone:telefone,paciente_cep:e.cep,paciente_endereco:endereco,paciente_numero:e.numero,paciente_bairro:e.bairro,paciente_municipio:e.municipio};
            Object.entries(valores).forEach(([id,valor])=>{if(valor!==null&&valor!==undefined&&String(valor).trim()!=='')preencherCampo(id,valor);});
            verificarDuplicidadeNomePaciente();
            const box=document.getElementById('timedLocalResultado');
            if(box){box.classList.remove('hidden');box.innerHTML='<p class="text-xs font-bold text-emerald-800"><i class="fa-solid fa-circle-check mr-2"></i>Dados localizados e preenchidos nos campos do cadastro.</p><div class="mt-3 h-2 w-full overflow-hidden rounded-full bg-slate-100" role="progressbar" aria-label="Consulta VITAI concluída" aria-valuemin="0" aria-valuemax="100" aria-valuenow="100"><div class="h-full w-full rounded-full bg-emerald-600"></div></div><p class="mt-1 text-right text-[10px] font-semibold text-emerald-700">Consulta concluída · 100%</p><p class="mt-1 text-[10px] text-slate-600">Confira nome, documentos, nascimento, nome da mãe, telefone e endereço. Você pode corrigir qualquer campo antes de clicar em “Salvar Cadastro”. O prontuário VITAI e a BE serão gravados em campos separados no cadastro do paciente.</p>';}
            timedSetStatus('Dados preenchidos · aguardando conferência');
            document.getElementById('paciente_nome').focus();
            exibirToast('Dados do TIMED preenchidos. Revise os campos e clique em Salvar Cadastro.','sucesso');
        }
        function timedSetStatus(texto){
            const el=document.getElementById('timedLocalStatus');
            if(el){el.textContent=texto;el.className='text-[10px] font-bold text-emerald-700';}
        }

        function cpamAtualizarCamposBiopsiaResposta(){
            const campo=document.getElementById('cir_biopsia'),area=document.getElementById('areaCamposBiopsiaResposta'),peca=document.getElementById('cir_biopsia_peca'),laboratorio=document.getElementById('cir_biopsia_laboratorio'),nomeLaboratorio=document.getElementById('cir_biopsia_laboratorio_nome'),areaNomeLaboratorio=document.getElementById('areaNomeLaboratorioParticular'),existente=window.cpamBiopsiaRespostaAtual||null;
            if(!campo||!area||!peca||!laboratorio||!nomeLaboratorio||!areaNomeLaboratorio)return;
            if(existente)campo.value='true';
            const sim=campo.value==='true',travada=!!(existente&&existente.enviado_em),particular=laboratorio.value==='PARTICULAR';
            area.classList.toggle('hidden',!sim);
            areaNomeLaboratorio.classList.toggle('hidden',!sim||!particular);
            campo.disabled=!!existente;
            peca.required=sim&&!travada;laboratorio.required=sim&&!travada;
            nomeLaboratorio.required=sim&&particular&&!travada;
            peca.disabled=travada;laboratorio.disabled=travada;nomeLaboratorio.disabled=travada||!particular;
            if(!particular)nomeLaboratorio.value='';
            if(!sim&&!existente){peca.value='';laboratorio.value='';nomeLaboratorio.value='';}
        }
        function atualizarBotaoChecklistBloco(){const area=document.getElementById('areaBotaoChecklistBloco'),campo=document.getElementById('cir_checklist_segura');if(area&&campo)area.classList.toggle('hidden',campo.value!=='true');}
        function solicitarAberturaChecklistBloco(){const campo=document.getElementById('cir_checklist_segura');if(!campo||campo.value!=='true')return;if(cirurgiaModalAtual?.id){window.cpamChecklistAbrir?.(cirurgiaModalAtual.id,pacienteHistoricoAtual?.id);return;}const form=document.getElementById('formModalCirurgia');if(form?.reportValidity&&!form.reportValidity())return;abrirChecklistAoSalvar=true;if(form?.requestSubmit)form.requestSubmit();else form?.dispatchEvent(new Event('submit',{bubbles:true,cancelable:true}));}
        let cpamCidBuscaTimer=null,cpamCidBuscaSequencia=0;
        function cpamCidAtualizarPermissaoImportacao(){
            const botao=document.getElementById('btnImportarCid10');
            if(botao)botao.classList.toggle('hidden',perfilAtual?.role!=='administrador');
        }
        function cpamCidLimpar(){
            ['cir_cid10_busca','cir_cid10_codigo','cir_cid10_descricao','cir_cid10_versao_id'].forEach(id=>{const campo=document.getElementById(id);if(campo)campo.value='';});
            document.getElementById('cir_cid10_resultados')?.classList.add('hidden');
        }
        function cpamCidSelecionar(item){
            document.getElementById('cir_cid10_busca').value=item.codigo+' — '+item.descricao;
            document.getElementById('cir_cid10_codigo').value=item.codigo;
            document.getElementById('cir_cid10_descricao').value=item.descricao;
            document.getElementById('cir_cid10_versao_id').value=item.versao_id;
            document.getElementById('cir_cid10_resultados')?.classList.add('hidden');
        }
        function cpamCidPreencherRegistro(registro){
            const codigo=registro?.cid10_codigo||'',descricao=registro?.cid10_descricao||'';
            document.getElementById('cir_cid10_busca').value=codigo&&descricao?(codigo+' — '+descricao):'';
            document.getElementById('cir_cid10_codigo').value=codigo;
            document.getElementById('cir_cid10_descricao').value=descricao;
            document.getElementById('cir_cid10_versao_id').value=registro?.cid10_versao_id||'';
            document.getElementById('cir_cid10_resultados')?.classList.add('hidden');
        }
        function cpamCidAoDigitar(){
            const input=document.getElementById('cir_cid10_busca');
            const codigo=document.getElementById('cir_cid10_codigo')?.value||'';
            const descricao=document.getElementById('cir_cid10_descricao')?.value||'';
            if(codigo&&input.value!==(codigo+' — '+descricao)){
                document.getElementById('cir_cid10_codigo').value='';
                document.getElementById('cir_cid10_descricao').value='';
                document.getElementById('cir_cid10_versao_id').value='';
            }
            clearTimeout(cpamCidBuscaTimer);
            const termo=input.value.trim(),lista=document.getElementById('cir_cid10_resultados');
            if(termo.length<2){lista.classList.add('hidden');lista.innerHTML='';return;}
            lista.innerHTML='<div class="px-3 py-2 text-xs text-slate-500">Pesquisando no catálogo CID-10...</div>';
            lista.classList.remove('hidden');
            const sequencia=++cpamCidBuscaSequencia;
            cpamCidBuscaTimer=setTimeout(async()=>{
                try{
                    const {data,error}=await supabaseClient.rpc('buscar_cid10',{p_termo:termo,p_limite:25});
                    if(error)throw error;
                    if(sequencia!==cpamCidBuscaSequencia||document.getElementById('cir_cid10_busca').value.trim()!==termo)return;
                    lista.innerHTML='';
                    if(!data?.length){
                        const vazio=document.createElement('div');vazio.className='px-3 py-3 text-xs text-slate-500';vazio.textContent='Nenhum CID encontrado. Confira o termo ou importe o catálogo se ainda não estiver carregado.';lista.appendChild(vazio);
                    }else{
                        data.forEach(item=>{
                            const botao=document.createElement('button');botao.type='button';botao.className='block w-full border-b border-slate-100 px-3 py-2.5 text-left text-xs hover:bg-emerald-50 last:border-b-0';
                            const codigoEl=document.createElement('strong');codigoEl.className='mr-2 font-extrabold text-emerald-800';codigoEl.textContent=item.codigo;
                            const descricaoEl=document.createElement('span');descricaoEl.className='text-slate-700';descricaoEl.textContent=item.descricao;
                            const tipoEl=document.createElement('span');tipoEl.className='ml-2 text-[9px] uppercase tracking-wide text-slate-400';tipoEl.textContent=item.tipo==='categoria'?'Categoria':'Subcategoria';
                            botao.append(codigoEl,descricaoEl,tipoEl);botao.addEventListener('click',()=>cpamCidSelecionar(item));lista.appendChild(botao);
                        });
                    }
                }catch(error){
                    if(sequencia!==cpamCidBuscaSequencia)return;
                    lista.innerHTML='';const falha=document.createElement('div');falha.className='px-3 py-2 text-xs text-rose-700';falha.textContent='Não foi possível pesquisar o catálogo CID-10: '+(error.message||'erro inesperado');lista.appendChild(falha);
                }
            },320);
        }
        async function cpamCidImportarArquivo(input){
            const arquivo=input?.files?.[0];if(!arquivo)return;
            if(perfilAtual?.role!=='administrador'){exibirToast('Somente o administrador pode importar o catálogo CID-10.','erro');input.value='';return;}
            let versaoId=null;
            try{
                const texto=new TextDecoder('windows-1252').decode(await arquivo.arrayBuffer()).replace(/^\uFEFF/,'');
                const linhas=texto.split(/\r?\n/).filter(l=>l.length>0);
                if(linhas.length<5000)throw new Error('O arquivo parece incompleto: foram encontrados apenas '+linhas.length+' registros.');
                const codigos=new Set(),registros=[];
                for(let i=0;i<linhas.length;i++){
                    const linha=linhas[i];
                    if(linha.length!==111)throw new Error('Formato fixo inesperado na linha '+(i+1)+': esperado 111 caracteres, recebido '+linha.length+'.');
                    const codigoSigtap=linha.slice(0,4).trim().toUpperCase();
                    const descricao=linha.slice(4,104).trim();
                    const metadados=linha.slice(104,111);
                    if(!/^[A-Z][0-9]{2}[0-9]?$/.test(codigoSigtap)||!descricao)throw new Error('Registro inválido na linha '+(i+1)+'.');
                    if(codigos.has(codigoSigtap))throw new Error('Código duplicado no arquivo: '+codigoSigtap+'.');
                    codigos.add(codigoSigtap);
                    const categoria=codigoSigtap.length===3;
                    registros.push({codigo:categoria?codigoSigtap:codigoSigtap.slice(0,3)+'.'+codigoSigtap[3],codigo_sigtap:codigoSigtap,descricao,tipo:categoria?'categoria':'subcategoria',metadados_sigtap:metadados});
                }
                const confirmado=await confirmarDialogo({titulo:'Importar catálogo CID-10',mensagem:'O arquivo '+arquivo.name+' contém '+registros.length.toLocaleString('pt-BR')+' registros válidos. Deseja importar e ativar esta versão?',detalhes:'O formato fixo do SIGTAP será validado. A versão atualmente ativa continuará disponível até a nova importação ser concluída. A competência não é identificável pelo conteúdo deste arquivo e ficará sem preenchimento.',tipo:'confirmacao',textoConfirmar:'Importar catálogo',textoCancelar:'Cancelar'});
                if(!confirmado)return;
                const auth=await supabaseClient.auth.getUser();if(auth.error)throw auth.error;
                const novaVersao=await supabaseClient.from('cid10_catalogo_versoes').insert({fonte:'SIGTAP / DATASUS (espelho RenatoKR/SIGTAP)',nome_arquivo:arquivo.name,competencia:null,total_registros:registros.length,ativo:false,importado_por:auth.data.user?.id||null}).select('id').single();
                if(novaVersao.error)throw novaVersao.error;versaoId=novaVersao.data.id;
                for(let i=0;i<registros.length;i+=500){
                    const lote=registros.slice(i,i+500).map(r=>({...r,versao_id:versaoId}));
                    const insercao=await supabaseClient.from('cid10_catalogo').insert(lote);
                    if(insercao.error)throw new Error('Falha ao importar o lote '+(Math.floor(i/500)+1)+': '+insercao.error.message);
                }
                const ativacao=await supabaseClient.rpc('ativar_catalogo_cid10',{p_versao_id:versaoId,p_total:registros.length});
                if(ativacao.error)throw ativacao.error;
                exibirToast('Catálogo CID-10 atualizado com '+registros.length.toLocaleString('pt-BR')+' registros.','sucesso');
                const busca=document.getElementById('cir_cid10_busca');if(busca?.value.trim())cpamCidAoDigitar();
            }catch(error){
                if(versaoId)await supabaseClient.from('cid10_catalogo_versoes').delete().eq('id',versaoId);
                console.error('Importação do catálogo CID-10:',error);
                exibirToast(mensagemErroAmigavel(error,'Não foi possível importar o catálogo CID-10.'),'erro');
            }finally{input.value='';}
        }
        let cpamCidCampoBuscaTimer=null,cpamCidCampoBuscaSequencia=0;
        function cpamCidCampoHTML(prefix,conteudo,finalizado){
            const codigo=conteudo?.cid10_codigo||'',descricao=conteudo?.cid10_descricao||'',versao=conteudo?.cid10_versao_id||'';
            const selecionado=codigo&&descricao?codigo+' — '+descricao:'';
            return `<section class="rounded-xl border border-emerald-100 bg-emerald-50/40 p-3">
                <label for="${prefix}_busca" class="mb-1 block text-xs font-extrabold text-slate-700">CID-10 da impressão diagnóstica <span class="font-normal text-slate-500">(opcional)</span></label>
                <input id="${prefix}_busca" type="text" value="${escaparHtml(selecionado)}" ${finalizado?'disabled':''} autocomplete="off" oninput="cpamCidCampoAoDigitar('${prefix}')" placeholder="Pesquise pelo código ou descrição" class="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs">
                <input id="${prefix}_codigo" type="hidden" value="${escaparHtml(codigo)}"><input id="${prefix}_descricao" type="hidden" value="${escaparHtml(descricao)}"><input id="${prefix}_versao_id" type="hidden" value="${escaparHtml(versao)}">
                <div id="${prefix}_resultados" class="hidden mt-1 max-h-56 overflow-y-auto rounded-lg border border-slate-200 bg-white shadow-lg"></div>
                <p class="mt-1 text-[10px] text-slate-500">O código selecionado é salvo junto deste laudo, sem alterar a impressão diagnóstica em texto.</p>
            </section>`;
        }
        function cpamCidCampoLer(prefix){
            return {cid10_codigo:document.getElementById(prefix+'_codigo')?.value||null,cid10_descricao:document.getElementById(prefix+'_descricao')?.value||null,cid10_versao_id:document.getElementById(prefix+'_versao_id')?.value||null};
        }
        function cpamCidCampoSelecionar(prefix,item){
            document.getElementById(prefix+'_busca').value=item.codigo+' — '+item.descricao;
            document.getElementById(prefix+'_codigo').value=item.codigo;
            document.getElementById(prefix+'_descricao').value=item.descricao;
            document.getElementById(prefix+'_versao_id').value=item.versao_id;
            document.getElementById(prefix+'_resultados')?.classList.add('hidden');
        }
        function cpamCidCampoAoDigitar(prefix){
            const input=document.getElementById(prefix+'_busca'),lista=document.getElementById(prefix+'_resultados');
            const codigo=document.getElementById(prefix+'_codigo')?.value||'',descricao=document.getElementById(prefix+'_descricao')?.value||'';
            if(codigo&&input.value!==(codigo+' — '+descricao)){
                document.getElementById(prefix+'_codigo').value='';document.getElementById(prefix+'_descricao').value='';document.getElementById(prefix+'_versao_id').value='';
            }
            clearTimeout(cpamCidCampoBuscaTimer);
            const termo=input.value.trim();
            if(termo.length<2){lista.classList.add('hidden');lista.innerHTML='';return;}
            lista.innerHTML='<div class="px-3 py-2 text-xs text-slate-500">Pesquisando no catálogo CID-10...</div>';lista.classList.remove('hidden');
            const sequencia=++cpamCidCampoBuscaSequencia;
            cpamCidCampoBuscaTimer=setTimeout(async()=>{
                try{
                    const {data,error}=await supabaseClient.rpc('buscar_cid10',{p_termo:termo,p_limite:25});if(error)throw error;
                    if(sequencia!==cpamCidCampoBuscaSequencia||input.value.trim()!==termo)return;
                    lista.innerHTML='';
                    if(!data?.length){const vazio=document.createElement('div');vazio.className='px-3 py-2 text-xs text-slate-500';vazio.textContent='Nenhum CID encontrado.';lista.appendChild(vazio);return;}
                    data.forEach(item=>{
                        const botao=document.createElement('button');botao.type='button';botao.className='block w-full border-b border-slate-100 px-3 py-2 text-left text-xs hover:bg-emerald-50 last:border-b-0';
                        const codigoEl=document.createElement('strong');codigoEl.className='mr-2 font-extrabold text-emerald-800';codigoEl.textContent=item.codigo;
                        const descricaoEl=document.createElement('span');descricaoEl.className='text-slate-700';descricaoEl.textContent=item.descricao;
                        botao.append(codigoEl,descricaoEl);botao.addEventListener('click',()=>cpamCidCampoSelecionar(prefix,item));lista.appendChild(botao);
                    });
                }catch(error){if(sequencia!==cpamCidCampoBuscaSequencia)return;lista.innerHTML='';const falha=document.createElement('div');falha.className='px-3 py-2 text-xs text-rose-700';falha.textContent='Falha na pesquisa CID-10: '+(error.message||'erro inesperado');lista.appendChild(falha);}
            },320);
        }
        async function abrirModalCirurgia(registro){
            if(!pacienteHistoricoAtual)return;
            const secoesOrigem=['secDetalhesCirurgia','secCadastroPaciente','secHistoricoCirurgias','secPacientes','secPacientesAgendadosHoje','secAgendamentosEletivos','secPacientesRegulados','secPendenciasBloco'];
            const origemVisivel=secoesOrigem.find(id=>{const el=document.getElementById(id);return el&&!el.classList.contains('hidden')&&getComputedStyle(el).display!=='none';})||'secHistoricoCirurgias';
            telaAnteriorCirurgia=origemVisivel==='secDetalhesCirurgia'?'detalhes':origemVisivel==='secCadastroPaciente'?'cadastroPaciente':origemVisivel==='secHistoricoCirurgias'?'historico':origemVisivel==='secPacientesAgendadosHoje'?'pacientesHoje':origemVisivel;
            const rotaRegistroAtual=caminhoAtual();
                        const rotaEspecial=rotaRegistroAtual.startsWith('/pendenciarespostabloco/')||/\/cirurgias\/[^/]+\/editar$/.test(rotaRegistroAtual)||/^\/pacientes\/id\/[^/]+\/cirurgias\/nova(?:-urgencia)?$/.test(rotaRegistroAtual);
            if(!agendamentoEletivoAtual&&!rotaEspecial){
                history.pushState({...(history.state||{}),rota:rotaRegistroAtual,cpam:true,cpamModalCirurgia:true,telaAnteriorCirurgia},'',location.href);
            }
            document.querySelector('#secCadastroCirurgia .cpam-sticky-context')?.classList.remove('cpam-resposta-bloco-header');
            abrirChecklistAoSalvar=false;
            cirurgiaModalAtual=registro||null;window.cpamBiopsiaRespostaAtual=null;checklistCirurgiaOriginal=registro?.checklist_cirurgia_segura===true?true:registro?.checklist_cirurgia_segura===false?false:null;const form=document.getElementById('formModalCirurgia');form.reset();
            document.getElementById('cir_procedimento_catalogo_codigo').value='';['cir_cirurgiao','cir_auxiliar','cir_anestesista','cir_instrumentador'].forEach(c=>document.getElementById(c+'_profissional_id').value='');ocultarResultadosProcedimentos();ocultarResultadosProfissionais();
            const p=pacienteHistoricoAtual;
            preencherTexto('cirPacienteNome',p.nome_paciente);preencherTexto('cirPacienteNomeSticky',p.nome_paciente);preencherTexto('cirPacienteCodigo',formatarCodigoPaciente(p.codigo_paciente));preencherTexto('cirPacienteCodigoSticky',formatarCodigoPaciente(p.codigo_paciente));preencherTexto('cirPacienteNascimento',formatarData(p.data_nascimento));preencherTexto('cirPacienteIdade',calcularIdade(p.data_nascimento));preencherTexto('cirPacienteMae',p.nome_mae);preencherTexto('cirPacienteCpf',p.cpf);
            await carregarCatalogoCancelamentos();
            const r=registro||{};cpamCidPreencherRegistro(r);cpamCidAtualizarPermissaoImportacao();const procedimentoResolvido=registro?await resolverNomeProcedimento(registro):'';
            if(registro?.id&&typeof window.cpamBiopsiasObterPorCirurgia==='function'){
                try{window.cpamBiopsiaRespostaAtual=await window.cpamBiopsiasObterPorCirurgia(registro.id);}
                catch(erroBiopsia){console.error('Falha ao consultar solicitação de biópsia:',erroBiopsia);exibirToast('Não foi possível consultar os dados da biópsia vinculada. Tente novamente antes de alterar essa informação.','erro');}
            }if(r.Especialidade&&!Array.from(document.getElementById('cir_especialidade').options).some(o=>o.value===r.Especialidade)){document.getElementById('cir_especialidade').add(new Option(r.Especialidade,r.Especialidade));}preencherCampo('cir_be_vitai',r.NBE||p.numero_be_vitai);preencherCampo('cir_data',normalizarDataParaInput(r.Data_da_Cirurgia)||cpamHojeLocalISO());preencherCampo('cir_inicio',r.horario_inicio?String(r.horario_inicio).slice(0,5):'');preencherCampo('cir_fim',r.horario_fim?String(r.horario_fim).slice(0,5):'');preencherCampo('cir_sala',r.sala_cirurgica);preencherCampo('cir_especialidade',r.Especialidade);preencherCampo('cir_carater',r.Carater_Atendimento||(agendamentoEletivoAtual?'ELETIVA':''));preencherCampo('cir_status',r.Situaçao||'');preencherCampo('cir_procedimento',procedimentoResolvido||r.Procedimento1);preencherCampo('cir_codigo',r.codigo_tuss_sus);preencherCampo('cir_procedimento_catalogo_codigo',r.procedimento_catalogo_codigo);definirMotivoCancelamento('cir_motivo_cancelamento',r.id_cancelamento,r.Mot_Cancelam,r.responsabilidade_cancelamento);preencherCampo('cir_descricao_cancelamento',r.Obs_Cancelam);preencherCampo('cir_cirurgiao',r.Medico);preencherCampo('cir_auxiliar',r.medico_auxiliar);preencherCampo('cir_cirurgiao_profissional_id',r.cirurgiao_profissional_id);preencherCampo('cir_auxiliar_profissional_id',r.auxiliar_profissional_id);preencherCampo('cir_anestesista',r.Anestesista);preencherCampo('cir_anestesista_profissional_id',r.anestesista_profissional_id);preencherCampo('cir_instrumentador',r.instrumentador_enfermagem);preencherCampo('cir_instrumentador_profissional_id',r.instrumentador_profissional_id);preencherCampo('cir_crm_cir',r.CRM_CIR);preencherCampo('cir_crm_anest',r.CRM_ANEST);preencherCampo('cir_anestesia',r.Anestesia1);preencherCampo('cir_biopsia',window.cpamBiopsiaRespostaAtual||r.biopsia_encaminhada===true?'true':r.biopsia_encaminhada==null?'':String(r.biopsia_encaminhada));preencherCampo('cir_biopsia_peca',window.cpamBiopsiaRespostaAtual?.peca_retirada||'');preencherCampo('cir_biopsia_laboratorio',window.cpamBiopsiaRespostaAtual?.laboratorio||'');preencherCampo('cir_biopsia_laboratorio_nome',window.cpamBiopsiaRespostaAtual?.laboratorio_nome||'');cpamAtualizarCamposBiopsiaResposta();preencherCampo('cir_uti',r.encaminhado_uti==null?'':String(r.encaminhado_uti));preencherCampo('cir_hemoderivados',r.necessitou_hemoderivados==null?'':String(r.necessitou_hemoderivados));preencherCampo('cir_checklist_segura',r.checklist_cirurgia_segura==null?'':String(r.checklist_cirurgia_segura));
            const nomePacienteContexto=p.nome_paciente||'Paciente não identificado',codigoPacienteContexto=formatarCodigoPaciente(p.codigo_paciente),dataCirurgiaContexto=normalizarDataParaInput(r.Data_da_Cirurgia)||'',dataCirurgiaLegivel=dataCirurgiaContexto?formatarData(dataCirurgiaContexto):'Data não informada',nomeProcedimentoContexto=(procedimentoResolvido||r.Procedimento1||'Procedimento não informado').trim();
            document.getElementById('tituloModalCirurgia').textContent=registro?'Editando Cirurgia: '+nomeProcedimentoContexto:'Registro de Cirurgia';
            document.getElementById('subtituloModalCirurgia').textContent=registro?'Data: '+dataCirurgiaLegivel:'Registro de procedimento realizado';
            ['secPacientes','secHistoricoCirurgias','secCadastroPaciente','secProfissionais','secCadastroProfissional','secDetalhesCirurgia','secFormulario','secCancelamentos','secDashboards'].forEach(id=>{const el=document.getElementById(id);if(el){el.classList.add('hidden');el.style.setProperty('display','none','important');}});document.getElementById('secCadastroCirurgia').classList.remove('hidden');atualizarBotaoChecklistBloco();window.scrollTo({top:0,behavior:'auto'});aoMudarStatusCirurgiaModal();
        }
        async function salvarCirurgiaModal(evento){
            evento.preventDefault();if(!pacienteHistoricoAtual||!perfilAtual||!['administrador','coordenacao','cadastro','bloco'].includes(perfilAtual.role))return;if(salvamentoCirurgiaEmConfirmacao)return;const formulario=document.getElementById('formModalCirurgia');if(formulario&&!formulario.reportValidity())return;
            const motivoModal=lerMotivoCancelamento('cir_motivo_cancelamento','cir_motivo_cancelamento_outro'),responsabilidadeModal=lerResponsabilidadeCancelamento('cir_motivo_cancelamento');
            if(lerCampo('cir_status')==='CANCELADA'&&!motivoModal.texto.trim()){exibirToast(lerCampo('cir_motivo_cancelamento')==='16'?'Descreva o motivo manualmente ao selecionar “Outro”.':'Informe o motivo do cancelamento.','erro');document.getElementById(lerCampo('cir_motivo_cancelamento')==='16'?'cir_motivo_cancelamento_outro':'cir_motivo_cancelamento').focus();return;}
            if(lerCampo('cir_status')==='CANCELADA'&&!responsabilidadeModal){exibirToast('Informe se o cancelamento foi responsabilidade do paciente ou extra-paciente.','erro');document.getElementById('cir_responsabilidade_cancelamento').focus();return;}
            // Valida a solicitação de biópsia antes de gravar a cirurgia, evitando falha parcial no prontuário.
            const dadosBiopsiaParaGravar=lerCampo('cir_biopsia')==='true'?{peca_retirada:lerCampo('cir_biopsia_peca'),laboratorio:lerCampo('cir_biopsia_laboratorio'),laboratorio_nome:lerCampo('cir_biopsia_laboratorio_nome')}:null;
            if(dadosBiopsiaParaGravar){
                if(!dadosBiopsiaParaGravar.peca_retirada){exibirToast('Descreva a peça retirada para registrar a solicitação de biópsia.','erro');document.getElementById('cir_biopsia_peca').focus();return;}
                if(!['CEDC','CEDAPP','PARTICULAR'].includes(dadosBiopsiaParaGravar.laboratorio)){exibirToast('Selecione o laboratório de destino da biópsia.','erro');document.getElementById('cir_biopsia_laboratorio').focus();return;}
                if(dadosBiopsiaParaGravar.laboratorio==='PARTICULAR'&&!dadosBiopsiaParaGravar.laboratorio_nome){exibirToast('Informe o nome do laboratório particular.','erro');document.getElementById('cir_biopsia_laboratorio_nome').focus();return;}
            }
            const checklistMarcadoAgora=lerCampo('cir_checklist_segura')==='true';abrirChecklistAoSalvar=lerCampo('cir_status')!=='CANCELADA'&&checklistMarcadoAgora;const p=pacienteHistoricoAtual,dataCirurgia=lerCampo('cir_data'),agora=new Date(),hoje=agora.getFullYear()+'-'+String(agora.getMonth()+1).padStart(2,'0')+'-'+String(agora.getDate()).padStart(2,'0');if(dataCirurgia>hoje&&lerCampo('cir_status')!=='CANCELADA'){exibirToast('A data da cirurgia não pode ser futura para um procedimento realizado.','erro');return;}if(lerCampo('cir_inicio')&&lerCampo('cir_fim')&&lerCampo('cir_fim')<lerCampo('cir_inicio')){exibirToast('O horário final deve ser posterior ao horário inicial.','erro');return;}salvamentoCirurgiaEmConfirmacao=true;const confirmouSalvamento=await confirmarDialogo({titulo:'Confirmar gravação',mensagem:'Deseja realmente salvar este registro de cirurgia?',detalhes:'Confira os dados do procedimento, da equipe e a resposta do checklist antes de confirmar.',tipo:'confirmacao',textoConfirmar:'Sim, salvar',textoCancelar:'Revisar dados'});if(!confirmouSalvamento){salvamentoCirurgiaEmConfirmacao=false;abrirChecklistAoSalvar=false;return;}const botao=document.getElementById('btnSalvarCirurgiaModal');botao.disabled=true;botao.innerHTML='<i class="fa-solid fa-spinner fa-spin mr-2"></i>Salvando...';
            const payload={'paciente_id':p.id,'agendamento_eletivo_id':agendamentoEletivoAtual?.id||cirurgiaModalAtual?.agendamento_eletivo_id||undefined,'turno_cirurgico':lerCampo('cir_turno_cirurgico')||null,'opme_necessaria':valorBooleano(lerCampo('cir_opme_necessaria')),'opme_descricao':lerCampo('cir_opme_descricao')||null,'observacao_bloco':lerCampo('cir_obs_bloco')||null,'Data_da_Cirurgia':lerCampo('cir_data'),'Nome_Paciente':p.nome_paciente||'','prontuario':p.numero_cadastro_ambulatorio||'','NBE':lerCampo('cir_be_vitai')||'','CNS':p.cns||'','Data_Nascimento':p.data_nascimento||'','NOME_MAE':p.nome_mae||'','TELEFONE':p.telefone||'','MUNICIPIO':p.municipio||'','ENDERECO':p.endereco||'','BAIRRO':p.bairro||'','CEP':p.cep||'','NUMERO':p.numero||'','sexo':p.sexo||'','Especialidade':lerCampo('cir_especialidade'),'Carater_Atendimento':lerCampo('cir_carater'),'Situaçao':lerCampo('cir_status'),'Procedimento1':lerCampo('cir_procedimento'),'Procedimento2':'','Procedimento3':'','cid10_codigo':lerCampo('cir_cid10_codigo')||null,'cid10_descricao':lerCampo('cir_cid10_descricao')||null,'cid10_versao_id':lerCampo('cir_cid10_versao_id')||null,'Mot_Cancelam':lerCampo('cir_status')==='CANCELADA'?motivoModal.texto:null,'Obs_Cancelam':lerCampo('cir_status')==='CANCELADA'?lerCampo('cir_descricao_cancelamento').trim():null,'id_cancelamento':lerCampo('cir_status')==='CANCELADA'?motivoModal.id:null,'responsabilidade_cancelamento':lerCampo('cir_status')==='CANCELADA'?responsabilidadeModal:null,'Medico':lerCampo('cir_cirurgiao'),'CRM_CIR':lerCampo('cir_crm_cir'),'cirurgiao_profissional_id':lerCampo('cir_cirurgiao_profissional_id')||null,'auxiliar_profissional_id':lerCampo('cir_auxiliar_profissional_id')||null,'Anestesista':lerCampo('cir_anestesista'),'CRM_ANEST':lerCampo('cir_crm_anest'),'anestesista_profissional_id':lerCampo('cir_anestesista_profissional_id')||null,'instrumentador_profissional_id':lerCampo('cir_instrumentador_profissional_id')||null,'checklist_cirurgia_segura':lerCampo('cir_checklist_segura')===''?null:lerCampo('cir_checklist_segura')==='true','Anestesia1':lerCampo('cir_anestesia'),'horario_inicio':lerCampo('cir_inicio')||null,'horario_fim':lerCampo('cir_fim')||null,'sala_cirurgica':lerCampo('cir_sala')||null,'codigo_tuss_sus':lerCampo('cir_codigo')||null,'procedimento_catalogo_codigo':lerCampo('cir_procedimento_catalogo_codigo')||null,'medico_auxiliar':lerCampo('cir_auxiliar')||null,'instrumentador_enfermagem':lerCampo('cir_instrumentador')||null,'biopsia_encaminhada':valorBooleano(lerCampo('cir_biopsia')),'encaminhado_uti':valorBooleano(lerCampo('cir_uti')),'necessitou_hemoderivados':valorBooleano(lerCampo('cir_hemoderivados')),'DIGITADO_POR':usuarioAtual.email||perfilAtual.email,'DIGITADO_EM':new Date().toLocaleString('pt-BR')};
            let cirurgiaPersistidaId=null;
            try{
                let resposta;if(cirurgiaModalAtual){resposta=await supabaseClient.from('cirurgias').update(payload).eq('id',cirurgiaModalAtual.id).select('id').single();}
                else{payload['Identificação']='REG_'+Date.now();resposta=await supabaseClient.from('cirurgias').insert([payload]).select('id').single();}
                if(resposta.error)throw resposta.error;
                cirurgiaPersistidaId=resposta.data?.id||cirurgiaModalAtual?.id||null;
                const checklistSolicitadoAoSalvar=abrirChecklistAoSalvar||(!cirurgiaModalAtual&&lerCampo('cir_checklist_segura')==='true');
                if(checklistSolicitadoAoSalvar||lerCampo('cir_biopsia')==='true'){
                    try{await cpamCarregarModulosClinicos();}
                    catch(erroModulos){console.error('Cirurgia salva; falha ao carregar módulos clínicos auxiliares:',erroModulos);}
                }
                // A partir daqui a cirurgia já está persistida. Falhas auxiliares não podem
                // ser apresentadas como falha da gravação nem induzir um novo INSERT.
                const avisosPosGravacao=[];
                if(lerCampo('cir_biopsia')==='true'){
                    if(typeof window.cpamBiopsiasSalvarSolicitacao!=='function'){
                        avisosPosGravacao.push('módulo de biópsias indisponível');
                    }else{
                        try{
                            await window.cpamBiopsiasSalvarSolicitacao({cirurgia_id:resposta.data.id,paciente_id:p.id,paciente_nome:p.nome_paciente||'',paciente_codigo:p.numero_cadastro_ambulatorio||p.prontuario||p.codigo_paciente||'',data_cirurgia:lerCampo('cir_data'),procedimento:lerCampo('cir_procedimento'),peca_retirada:dadosBiopsiaParaGravar?.peca_retirada||'',laboratorio:dadosBiopsiaParaGravar?.laboratorio||'',laboratorio_nome:dadosBiopsiaParaGravar?.laboratorio_nome||''});
                        }catch(erroSolicitacao){
                            console.error('Cirurgia gravada; falha ao registrar solicitação de biópsia:',erroSolicitacao);
                            avisosPosGravacao.push('solicitação de biópsia não registrada');
                        }
                    }
                }
                const statusCirurgia=String(lerCampo('cir_status')||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toUpperCase();
                const situacaoAgenda=statusCirurgia.includes('CANCEL')?'cancelada':statusCirurgia.includes('REALIZ')?'realizada':null;
                // Sincroniza todos os vínculos encontrados: a programação pode apontar
                // para a cirurgia e a cirurgia também pode guardar o ID da programação.
                // Não descartamos o vínculo direto quando existe outro vínculo antigo/incorreto.
                const vinculosPorCirurgia=await supabaseClient.from('agendamentos_eletivos').select('id').eq('cirurgia_id',resposta.data.id);
                if(vinculosPorCirurgia.error){
                    console.error('Cirurgia gravada; falha ao consultar vínculos da programação:',vinculosPorCirurgia.error);
                    avisosPosGravacao.push('vínculo com a programação não conferido');
                }
                const idAgendamentoDireto=agendamentoEletivoAtual?.id||cirurgiaModalAtual?.agendamento_eletivo_id||null;
                const idsAgendamentos=new Set((vinculosPorCirurgia.data||[]).map(x=>String(x.id)));
                if(idAgendamentoDireto)idsAgendamentos.add(String(idAgendamentoDireto));
                let agendamentosVinculados=[...idsAgendamentos].map(id=>({id}));
                if(agendamentosVinculados.length){
                    const auth=await supabaseClient.auth.getUser();
                    const agoraISO=new Date().toISOString();
                    const atualizacaoAgenda={...(situacaoAgenda?{situacao:situacaoAgenda}:{}),cirurgia_id:resposta.data.id,atualizado_em:agoraISO,atualizado_por:auth.data?.user?.id||null,...(situacaoAgenda==='cancelada'?{id_cancelamento:motivoModal.id,responsabilidade_cancelamento:responsabilidadeModal,observacao_cancelamento:motivoModal.texto}:{})};
                    if(idAgendamentoDireto){atualizacaoAgenda.respondido_por=auth.data?.user?.id||null;atualizacaoAgenda.respondido_em=agoraISO;}
                    for(const vinculo of agendamentosVinculados){
                        try{
                            const {data:agendaAtualizada,error:erroAgenda}=await supabaseClient.from('agendamentos_eletivos').update(atualizacaoAgenda).eq('id',vinculo.id).select('id').maybeSingle();
                            if(erroAgenda)throw erroAgenda;
                            if(!agendaAtualizada)throw new Error('Agendamento vinculado não encontrado.');
                        }catch(erroAgenda){
                            console.error('Cirurgia gravada; falha ao sincronizar agendamento:',vinculo.id,erroAgenda);
                            avisosPosGravacao.push('situação da programação pendente de atualização');
                        }
                    }
                }
                const idAgendamentoVinculado=agendamentosVinculados[0]?.id||idAgendamentoDireto||null;
                const veioDaAgenda=!!agendamentoEletivoAtual&&!cirurgiaModalAtual;
                const abriuRotaUrgenciaNova=caminhoAtual().startsWith('/pacientes/id/')&&caminhoAtual().endsWith('/cirurgias/nova-urgencia');
                if(abriuRotaUrgenciaNova){telaAnteriorCirurgia='pacientesHoje';pacientesHojeUrgenciaPendente=null;try{sessionStorage.removeItem('cpamUrgenciaPacientePendente');}catch(_){}}
                abrirChecklistAoSalvar=false;
                cpamBotaoMostrarSucesso(botao,cirurgiaModalAtual?'Atualizada':'Salva','<i class="fa-solid fa-floppy-disk mr-2"></i>Salvar Cirurgia');
                if(veioDaAgenda)agendamentoEletivoAtual=null;
                definirRota('/cirurgias/'+encodeURIComponent(resposta.data.id)+'/finalizacao',false);
                resolverRotaAtual();
                if(avisosPosGravacao.length){exibirToast((cirurgiaModalAtual?'Cirurgia atualizada.':'Cirurgia registrada.')+' Atenção: '+[...new Set(avisosPosGravacao)].join('; ')+'. O registro principal foi salvo; confira as pendências antes de repetir qualquer operação.','aviso');}
                else{exibirToast(cirurgiaModalAtual?'Cirurgia atualizada com sucesso.':'Cirurgia registrada e vinculada ao paciente.','sucesso');}
                if(idAgendamentoVinculado&&typeof carregarDadosAgendaEletiva==='function'){void carregarDadosAgendaEletiva();}
            }catch(error){console.error(error);if(cirurgiaPersistidaId){cirurgiaModalAtual={...(cirurgiaModalAtual||{}),id:cirurgiaPersistidaId};exibirToast('A cirurgia foi gravada no banco, mas uma etapa posterior não foi concluída. O registro foi preservado; não cadastre novamente. Atualize a tela ou abra a cirurgia existente para conferir.','aviso');}else if(error?.code==='42501'||String(error?.message||'').toLowerCase().includes('permission denied')||String(error?.message||'').toLowerCase().includes('row-level security')){await confirmarDialogo({titulo:'Acesso não autorizado',mensagem:'Seu perfil não possui permissão para realizar esta ação. Se você acredita que deveria ter acesso, entre em contato com a Administração do sistema.',detalhes:'Sua conta permanece protegida pelas regras de segurança do CPAM.',tipo:'erro-formulario'});}else{exibirToast(mensagemErroAmigavel(error,'Não foi possível salvar o registro cirúrgico. Confira os dados e tente novamente.'),'erro');}}
            finally{salvamentoCirurgiaEmConfirmacao=false;if(!botao.dataset.cpamSucesso){botao.disabled=false;botao.innerHTML='<i class="fa-solid fa-floppy-disk mr-2"></i>Salvar Cirurgia';}}
        }
        async function abrirRegistroDaConfirmacao(id){
            try{
                const {data:registro,error}=await supabaseClient.from('cirurgias').select('*').eq('id',id).single();
                if(error||!registro)throw error||new Error('Registro cirúrgico não encontrado.');
                const {data:paciente,error:erroPaciente}=await supabaseClient.from('pacientes').select(CAMPOS_PACIENTE_MODAL).eq('id',registro.paciente_id).single();
                if(erroPaciente||!paciente)throw erroPaciente||new Error('Paciente não encontrado.');
                pacienteHistoricoAtual=paciente;pacienteComprovanteAtual=paciente;telaAnteriorDetalhes='historico';
                await abrirDetalhesIndex(registro,false);
                definirRota('/cirurgias/'+encodeURIComponent(id),false);
            }catch(error){console.error('Abertura do registro confirmado:',error);exibirToast(mensagemErroAmigavel(error,'Não foi possível abrir o registro do paciente.'),'erro');}
        }
        function irParaProgramacaoDoDia(data){
            const campo=document.getElementById('pacientesHojeData');
            const iso=normalizarDataParaInput(data)||cpamHojeLocalISO();
            if(campo)campo.value=iso;
            definirRota('/pacientes-agendados-hoje',false);
            navegarSistema('pacientesAgendadosHoje',false);
        }
        async function imprimirCancelamentoDaConfirmacao(){
            try{
                const id=decodeURIComponent((caminhoAtual().match(/^\/cirurgias\/([^/]+)\/confirmacao$/)||[])[1]||'');
                if(!id)throw new Error('Não foi possível identificar o registro.');
                const {data:registro,error}=await supabaseClient.from('cirurgias').select('*').eq('id',id).single();
                if(error||!registro)throw error||new Error('Registro cirúrgico não encontrado.');
                if(String(registro.Situaçao||'').toUpperCase()!=='CANCELADA')throw new Error('Este registro não está cancelado.');
                const {data:paciente,error:erroPaciente}=await supabaseClient.from('pacientes').select(CAMPOS_PACIENTE_MODAL).eq('id',registro.paciente_id).single();
                if(erroPaciente||!paciente)throw erroPaciente||new Error('Paciente não encontrado.');
                cirurgiaModalAtual=registro;pacienteHistoricoAtual=paciente;pacienteComprovanteAtual=paciente;
                imprimirComprovanteCancelamento();
            }catch(error){console.error('Impressão do cancelamento:',error);exibirToast(mensagemErroAmigavel(error,'Não foi possível preparar o comprovante de cancelamento.'),'erro');}
        }
        function editarCirurgiaVinculadaAgenda(id){
            if(!id)return;
            if(!['administrador','coordenacao','cadastro'].includes(perfilAtual?.role)){exibirToast('Seu perfil não possui permissão para editar este registro cirúrgico.','erro');return;}
            // Este atalho é acionado na tabela de Procedimentos Eletivos.
            telaAnteriorCirurgia='secAgendamentosEletivos';
            definirRota('/cirurgias/'+encodeURIComponent(id)+'/finalizacao',false);resolverRotaAtual();
        }
        let pacientesHojeUrgenciaEmAbertura=false;
        let pacientesHojeUrgenciaCadastroAtivo=false;
        let pacientesHojeUrgenciaBeConsultada='';
        let pacientesHojeUrgenciaPendente=null;
        try{pacientesHojeUrgenciaPendente=JSON.parse(sessionStorage.getItem('cpamUrgenciaPacientePendente')||'null');}catch(_){pacientesHojeUrgenciaPendente=null;}
        async function pacientesHojePrepararRegistroUrgencia(paciente){
            if(!paciente?.id)return;
            pacientesHojeUrgenciaPendente={id:String(paciente.id),nome:String(paciente.nome_paciente||'Paciente'),codigo:String(paciente.codigo_paciente||'')};
            try{sessionStorage.setItem('cpamUrgenciaPacientePendente',JSON.stringify(pacientesHojeUrgenciaPendente));}catch(_){}
            pacienteHistoricoAtual=paciente;
            pacienteModalAtual=paciente;
            document.getElementById('cpamUrgenciaPacienteSalvo')?.remove();
            const botao=document.getElementById('btnNovaCirurgiaPacienteModal');
            if(botao){
                botao.classList.remove('hidden','animate-pulse','ring-4','ring-emerald-200','ring-offset-2');
                botao.classList.add('cpam-urgencia-fill');
                if(!document.getElementById('cpamUrgenciaFillStyle')){
                    const estilo=document.createElement('style');estilo.id='cpamUrgenciaFillStyle';
                    estilo.textContent='@keyframes cpamUrgenciaPreencher{0%{transform:scaleX(0)}100%{transform:scaleX(1)}}@keyframes cpamUrgenciaTexto{0%{background-position:100% 0}100%{background-position:0 0}}.cpam-urgencia-fill{position:relative!important;isolation:isolate;overflow:hidden!important;background:#166534!important;border-color:#14532d!important;color:#fff!important;box-shadow:0 0 0 3px #bbf7d0!important}.cpam-urgencia-fill:before{content:"";position:absolute;z-index:0;inset:0;background:#D8F3DC;transform:scaleX(0);transform-origin:left center;animation:cpamUrgenciaPreencher 2.4s ease-in-out infinite alternate}.cpam-urgencia-fill>i,.cpam-urgencia-fill>span{position:relative;z-index:1}.cpam-urgencia-fill>span{background:linear-gradient(90deg,#14532D 0%,#14532D 50%,#fff 50%,#fff 100%);background-size:200% 100%;background-position:100% 0;background-clip:text;-webkit-background-clip:text;color:transparent;-webkit-text-fill-color:transparent;animation:cpamUrgenciaTexto 2.4s ease-in-out infinite alternate}@media(prefers-reduced-motion:reduce){.cpam-urgencia-fill:before{animation:none;transform:scaleX(1)}.cpam-urgencia-fill>span{animation:none;background-position:0 0}}';
                    document.body.appendChild(estilo);
                }
                botao.innerHTML='<i class="fa-solid fa-arrow-right mr-1"></i><span>Registrar Nova Cirurgia</span>';
                botao.setAttribute('aria-label','Registrar nova cirurgia de urgência para este paciente');
                botao.scrollIntoView({behavior:'smooth',block:'center'});
            }
            exibirToast('Paciente salvo. O botão “Registrar Nova Cirurgia” está destacado no Histórico Cirúrgico.','sucesso');
        }
        async function pacientesHojeAbrirNovaRotaUrgencia(pacienteId){
            const id=String(pacienteId||pacientesHojeUrgenciaPendente?.id||'').trim();
            if(!id){exibirToast('Não foi possível identificar o paciente para registrar a cirurgia.','erro');return;}
            if(!perfilAtual||!['administrador','coordenacao','cadastro','bloco'].includes(perfilAtual.role)){
                exibirToast('Seu perfil não permite registrar cirurgias de urgência.','erro');return;
            }
            const rota='/pacientes/id/'+encodeURIComponent(id)+'/cirurgias/nova-urgencia';
            if(caminhoAtual()!==rota)definirRota(rota,false);
            await pacientesHojeRestaurarRotaNovaUrgencia(id);
        }
        async function pacientesHojeRestaurarRotaNovaUrgencia(pacienteId){
            if(pacientesHojeUrgenciaEmAbertura)return;
            pacientesHojeUrgenciaEmAbertura=true;
            try{
                const id=String(pacienteId||'').trim();
                if(!id)throw new Error('Identificação do paciente ausente na rota.');
                if(!perfilAtual||!['administrador','coordenacao','cadastro','bloco'].includes(perfilAtual.role))throw new Error('Seu perfil não permite registrar cirurgias de urgência.');
                ['secInicio','secPacientes','secHistoricoCirurgias','secPacientesAgendadosHoje','secCadastroPaciente','secCadastroCirurgia','secDetalhesCirurgia','secPacientesRegulados','secPendenciasBloco'].forEach(idTela=>document.getElementById(idTela)?.classList.add('hidden'));
                const consulta=await supabaseClient.from('pacientes').select(CAMPOS_PACIENTE_MODAL).eq('id',id).single();
                if(consulta.error||!consulta.data)throw consulta.error||new Error('Paciente não encontrado.');
                pacienteHistoricoAtual=consulta.data;
                pacienteModalAtual=null;
                await abrirModalCirurgia(null);
                preencherCampo('cir_be_vitai',consulta.data.numero_be_vitai||'');
                preencherCampo('cir_data',cpamHojeLocalISO());
                preencherCampo('cir_carater','URGENCIA');
                preencherCampo('cir_status','REALIZADA');
                const titulo=document.getElementById('tituloModalCirurgia');
                const subtitulo=document.getElementById('subtituloModalCirurgia');
                if(titulo)titulo.textContent='Registrar cirurgia de urgência';
                if(subtitulo)subtitulo.textContent='Paciente localizado ou cadastrado pela tela VITAI';
                window.scrollTo({top:0,behavior:'auto'});
            }catch(error){
                console.error('Falha ao restaurar a rota de cirurgia de urgência:',error);
                exibirToast(mensagemErroAmigavel(error,'Não foi possível abrir o registro da cirurgia de urgência.'),'erro');
                definirRota('/pacientes-agendados-hoje',true);
                navegarSistema('pacientesAgendadosHoje',false);
            }finally{pacientesHojeUrgenciaEmAbertura=false;}
        }
        async function pacientesHojeAbrirCadastroUrgenciaPelaRota(){
            if(pacientesHojeUrgenciaEmAbertura)return;
            if(!perfilAtual||!['administrador','coordenacao','cadastro','bloco'].includes(perfilAtual.role)){
                exibirToast('Seu perfil não permite registrar cirurgias de urgência.','erro');
                definirRota('/pacientes-agendados-hoje',true);
                return;
            }
            pacientesHojeUrgenciaEmAbertura=true;
            pacientesHojeUrgenciaCadastroAtivo=true;
            pacientesHojeUrgenciaBeConsultada='';
            try{
                ['secInicio','secPacientes','secHistoricoCirurgias','secPacientesAgendadosHoje','secCadastroCirurgia','secDetalhesCirurgia','secPacientesRegulados','secPendenciasBloco'].forEach(id=>{const el=document.getElementById(id);if(el){el.classList.add('hidden');el.style.setProperty('display','none','important');}});
                await abrirCadastroPaciente(null,false);
                if(document.getElementById('secCadastroPaciente')?.classList.contains('hidden')){
                    pacientesHojeUrgenciaCadastroAtivo=false;
                    throw new Error('Não foi possível abrir a tela de cadastro de paciente.');
                }
                const titulo=document.getElementById('tituloModalPaciente');
                const subtitulo=document.getElementById('subtituloModalPaciente');
                if(titulo)titulo.textContent='Novo Cadastro · Cirurgia de urgência';
                if(subtitulo)subtitulo.textContent='(Consulte a BE no VITAI; o sistema verificará se o paciente já existe no CPAM)';
                const contexto=document.getElementById('pacienteDadosContexto');
                if(contexto)contexto.textContent=' (Informe a BE do VITAI para localizar ou reutilizar o cadastro existente)';
            }catch(error){
                pacientesHojeUrgenciaCadastroAtivo=false;
                console.error('Falha ao abrir cadastro VITAI para urgência:',error);
                exibirToast(mensagemErroAmigavel(error,'Não foi possível abrir o cadastro de paciente para a cirurgia de urgência.'),'erro');
                definirRota('/pacientes-agendados-hoje',true);
                navegarSistema('pacientesAgendadosHoje',false);
            }finally{pacientesHojeUrgenciaEmAbertura=false;}
        }
        async function pacientesHojeAdicionarUrgencia(){
            if(!perfilAtual||!['administrador','coordenacao','cadastro','bloco'].includes(perfilAtual.role)){
                exibirToast('Seu perfil não permite registrar cirurgias de urgência.','erro');return;
            }
            // Sempre inicia uma sessão limpa do formulário, inclusive quando a rota já está aberta.
            window.location.assign('/pacientes/novo/cirurgia-urgencia');
        }
        function abrirRegistroCirurgiaDoAgendamento(id){
            // A mudança de rota inicia o carregamento; o indicador é controlado
            // exclusivamente pelo resolvedor da rota para não abrir duas telas.
            if(caminhoAtual()!==('/pendenciarespostabloco/'+encodeURIComponent(id))){
                definirRota('/pendenciarespostabloco/'+encodeURIComponent(id),false);
                resolverRotaAtual();
                return Promise.resolve();
            }
            return abrirRegistroCirurgiaDoAgendamentoInterno(id)
                .catch(erro=>{console.error('Erro ao abrir resposta da solicitação:',erro);exibirToast(mensagemErroAmigavel(erro,'Não foi possível abrir a resposta do Bloco.'),'erro');});
        }
async function abrirRegistroCirurgiaDoAgendamentoInterno(id){
            const rotaResposta='/pendenciarespostabloco/'+encodeURIComponent(id);
            if(caminhoAtual()!==rotaResposta){definirRota(rotaResposta,false);resolverRotaAtual();return;}
            if(!['administrador','bloco'].includes(perfilAtual?.role)){exibirToast('Apenas o Bloco ou o administrador pode responder à solicitação.','erro');return;}
            const registro=(agendaEletivaRegistros||[]).find(x=>String(x.id)===String(id))||(pendenciasBlocoRegistros||[]).find(x=>String(x.id)===String(id))||(pacientesHojeRegistros||[]).find(x=>String(x.id)===String(id));
            if(!registro){exibirToast('Solicitação não encontrada na programação. Atualize a agenda.','erro');return;}
            const paciente=agendaEletivaPacientes[registro.paciente_id]||pendenciasBlocoPacientes[registro.paciente_id]||pacientesHojePacientes[registro.paciente_id];
            if(!paciente){exibirToast('Não foi possível carregar os dados completos do paciente. Atualize a agenda.','erro');return;}
            try{
                let existente=await supabaseClient.from('cirurgias').select('*').eq('agendamento_eletivo_id',registro.id).maybeSingle();
                if(existente.error)throw existente.error;
                if(!existente.data&&registro.cirurgia_id){
                    existente=await supabaseClient.from('cirurgias').select('*').eq('id',registro.cirurgia_id).maybeSingle();
                    if(existente.error)throw existente.error;
                }
                if(existente.data){
                    pacienteHistoricoAtual=paciente;agendamentoEletivoAtual=registro;
                    await abrirModalCirurgia(existente.data);
                    const cabecalho=document.querySelector('#secCadastroCirurgia .cpam-sticky-context');
                    cabecalho?.classList.add('cpam-resposta-bloco-header');
                    document.getElementById('tituloModalCirurgia').textContent='Editar cirurgia respondida';
                    document.getElementById('subtituloModalCirurgia').textContent='Resposta já registrada · '+gastroFormatarData(registro.data_prevista);
                    const alerta=document.getElementById('avisoAgendamentoVinculado');if(alerta)alerta.remove();
                    const aviso=document.createElement('div');aviso.id='avisoAgendamentoVinculado';aviso.className='cpam-resposta-bloco-alerta mx-4 mt-4 rounded-xl border border-blue-200 bg-blue-50 px-4 py-3 text-xs text-blue-900';aviso.innerHTML='<strong>Esta cirurgia já foi respondida.</strong> Você está editando o registro existente. As alterações serão salvas sem criar uma nova cirurgia.';
                    document.getElementById('formModalCirurgia').prepend(aviso);
                    return;
                }
                if(registro.situacao!=='aguardando_bloco'){
                    exibirToast('Esta cirurgia já foi respondida, mas o registro cirúrgico vinculado não foi localizado. Atualize a programação ou solicite conferência do vínculo.','aviso');return;
                }
                pacienteHistoricoAtual=paciente;agendamentoEletivoAtual=registro;
                await abrirModalCirurgia(null);
                preencherCampo('cir_data',registro.data_prevista||cpamHojeLocalISO());
                preencherCampo('cir_procedimento',registro.procedimento_nome||'');
                preencherCampo('cir_codigo',registro.procedimento_codigo_origem||registro.procedimento_catalogo_codigo||'');
                preencherCampo('cir_procedimento_catalogo_codigo',registro.procedimento_catalogo_codigo||'');
                preencherCampo('cir_carater','ELETIVA');
                preencherCampo('cir_obs_bloco',registro.observacao_bloco||'');
                if(String(registro.classificacao_bloco||'').toLowerCase().includes('pequenas'))preencherCampo('cir_especialidade','PEQUENAS CIRURGIAS');
                const codigoCatalogoAgenda=registro.procedimento_catalogo_codigo||'';
                if(codigoCatalogoAgenda){const catalogo=await supabaseClient.from('procedimentos').select('especialidade,procedimento').eq('cod_proced',codigoCatalogoAgenda).maybeSingle();if(catalogo.error)throw catalogo.error;if(catalogo.data?.especialidade){const esp=String(catalogo.data.especialidade).trim(),campoEsp=document.getElementById('cir_especialidade'),opcaoExistente=Array.from(campoEsp.options).find(o=>o.value.toLowerCase()===esp.toLowerCase());if(opcaoExistente)preencherCampo('cir_especialidade',opcaoExistente.value);else{campoEsp.add(new Option(esp,esp));preencherCampo('cir_especialidade',esp);}}}
                preencherCampo('cir_sala',registro.local||'');
                preencherCampo('cir_turno_cirurgico',registro.turno_cirurgico||'');
                preencherCampo('cir_opme_necessaria',registro.opme_necessaria==null?'':String(registro.opme_necessaria));
                preencherCampo('cir_opme_descricao',registro.opme_descricao||'');
                document.getElementById('cir_opme_descricao_wrap').classList.toggle('hidden',registro.opme_necessaria!==true);
                const profissional=registro.profissional_responsavel_id?(agendaEletivaProfissionais[registro.profissional_responsavel_id]||pendenciasBlocoProfissionais[registro.profissional_responsavel_id]||pacientesHojeProfissionais[registro.profissional_responsavel_id]):null;
                if(profissional){preencherCampo('cir_cirurgiao',profissional.nome||profissional.nome_abreviado||'');preencherCampo('cir_cirurgiao_profissional_id',profissional.id);preencherCampo('cir_crm_cir',profissional.crm||'');}
                const cabecalhoResposta=document.querySelector('#secCadastroCirurgia .cpam-sticky-context');
                cabecalhoResposta?.classList.add('cpam-resposta-bloco-header');
                document.getElementById('tituloModalCirurgia').textContent='Responder solicitação cirúrgica';
                document.getElementById('subtituloModalCirurgia').textContent='Dados do agendamento preenchidos · '+gastroFormatarData(registro.data_prevista);
                const alerta=document.getElementById('avisoAgendamentoVinculado');if(alerta)alerta.remove();
                const aviso=document.createElement('div');aviso.id='avisoAgendamentoVinculado';aviso.className='cpam-resposta-bloco-alerta mx-4 mt-4 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs text-emerald-900';aviso.innerHTML='<strong>Solicitação vinculada à agenda.</strong> Os dados do paciente, procedimento, médico, data, local, turno e OPME foram preenchidos automaticamente. Complete os dados do Bloco e selecione se o procedimento foi realizado ou cancelado.';
                document.getElementById('formModalCirurgia').prepend(aviso);
            }catch(error){agendamentoEletivoAtual=null;console.error(error);exibirToast('Não foi possível abrir a solicitação: '+(error.message||''),'erro');}
        }
        function editarCirurgiaDetalhe(atualizarHistorico=true){if(!cirurgiaModalAtual?.id)return;if(!perfilAtual||!['administrador','coordenacao','cadastro'].includes(perfilAtual.role))return;definirRota('/cirurgias/'+encodeURIComponent(cirurgiaModalAtual.id)+'/finalizacao',false);resolverRotaAtual();}

        function formatarCodigoPaciente(codigo){return codigo==null||codigo===''?'':String(codigo).padStart(7,'0');}
        function dataInputParaBanco(valor){if(!valor)return '';const p=valor.split('-');return p.length===3?p[2]+'/'+p[1]+'/'+p[0]:'';}
        function cpamTitleCaseNome(valor){if(!valor)return 'Não informado';const pequenas=new Set(['da','de','do','das','dos','e']);return String(valor).trim().toLocaleLowerCase('pt-BR').split(/(\s+)/).map((parte,indice)=>{if(!parte.trim())return parte;const limpa=parte.toLocaleLowerCase('pt-BR');if(indice>0&&pequenas.has(limpa))return limpa;return limpa.charAt(0).toLocaleUpperCase('pt-BR')+limpa.slice(1);}).join('');}
        function cpamStatusCirurgia(situacao){const st=String(situacao||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toUpperCase();if(st.includes('REALIZ'))return {label:'REALIZADA',classe:'realizada'};if(st.includes('CANCEL'))return {label:'CANCELADA',classe:'cancelada'};if(st.includes('PEND')||st.includes('AGUARD')||st.includes('PROGRAM')||st.includes('MARC'))return {label:st.includes('AGUARD')?'AGUARDANDO':'PROGRAMADA',classe:'pendente'};return {label:'REGISTRO',classe:'neutro'};}
        async function carregarPacientes(){
            if(!usuarioAtual||!perfilAtual)return;
            cpamLoadingAtualizar(12,'Consultando pacientes','Buscando os registros cadastrados');
            const tbody=document.getElementById('gridPacientes');const mobileGrid=document.getElementById('gridPacientesMobile');
            tbody.innerHTML='<tr><td colspan="5" class="p-8 text-center text-slate-400"><i class="fa-solid fa-spinner fa-spin mr-2 text-emerald-600"></i>Carregando pacientes...</td></tr>';if(mobileGrid)mobileGrid.innerHTML='<div class="rounded-xl border border-slate-200 bg-white p-5 text-center text-xs text-slate-500"><i class="fa-solid fa-spinner fa-spin mr-2 text-emerald-600"></i>Carregando pacientes...</div>';
            try{
                let consulta=supabaseClient.from('pacientes').select('id,codigo_paciente,nome_paciente,data_nascimento,cns,nome_mae,sexo,numero_cadastro_ambulatorio,cpf',{count:'exact'}).order('nome_paciente',{ascending:true}).order('id',{ascending:true}).range((paginaPacientes-1)*50,paginaPacientes*50-1);
                if(termoListaPacientes){
                    if(/^\d+$/.test(termoListaPacientes)){
                        consulta=consulta.or('numero_cadastro_ambulatorio.ilike.%'+termoListaPacientes+'%,numero_be_vitai.ilike.%'+termoListaPacientes+'%,cns.ilike.%'+termoListaPacientes+'%,cpf.ilike.%'+termoListaPacientes+'%,codigo_paciente.eq.'+Number(termoListaPacientes));
                    }else{
                        const busca=termoListaPacientes.replace(/[%,()]/g,'').trim();consulta=consulta.or('nome_paciente.ilike.%'+busca+'%,nome_mae.ilike.%'+busca+'%,numero_cadastro_ambulatorio.ilike.%'+busca+'%,numero_be_vitai.ilike.%'+busca+'%,cns.ilike.%'+busca+'%,cpf.ilike.%'+busca+'%');
                    }
                }
                const dataNascimentoLista=dataInputParaBanco(document.getElementById('buscaDataNascimentoLista').value);
                if(dataNascimentoLista)consulta=consulta.eq('data_nascimento',dataNascimentoLista);
                const {data,error,count}=await consulta;if(error)throw error;
                cpamLoadingAtualizar(62,'Carregando histórico','Consultando os procedimentos dos pacientes encontrados');
                pacientesPagina=data||[];totalPacientes=count||0;
                const ultimasCirurgiasPorPaciente={};
                if(pacientesPagina.length){const idsPacientes=pacientesPagina.map(p=>p.id);const consultaCirurgias=await supabaseClient.from('cirurgias').select('paciente_id,Data_da_Cirurgia,Procedimento1,Situaçao').in('paciente_id',idsPacientes).order('Data_da_Cirurgia',{ascending:false});if(consultaCirurgias.error)throw consultaCirurgias.error;for(const cirurgia of consultaCirurgias.data||[]){if(!ultimasCirurgiasPorPaciente[cirurgia.paciente_id])ultimasCirurgiasPorPaciente[cirurgia.paciente_id]=cirurgia;}}
                document.getElementById('dashTotal').textContent=totalPacientes.toLocaleString('pt-BR');
                document.getElementById('lblPacientesExibidos').textContent=pacientesPagina.length.toLocaleString('pt-BR');
                document.getElementById('lblPacientesTotal').textContent=totalPacientes.toLocaleString('pt-BR');
                document.getElementById('lblPaginaPacientes').textContent='Pág. '+paginaPacientes+' de '+Math.max(1,Math.ceil(totalPacientes/50));
                document.getElementById('btnPacientesAnterior').disabled=paginaPacientes<=1;
                document.getElementById('btnPacientesProxima').disabled=paginaPacientes>=Math.ceil(totalPacientes/50);
                if(!pacientesPagina.length){tbody.innerHTML='<tr><td colspan="5" class="p-8 text-center text-slate-400">Nenhum paciente encontrado.</td></tr>';if(mobileGrid)mobileGrid.innerHTML='<div class="rounded-xl border border-slate-200 bg-white p-5 text-center text-xs text-slate-500">Nenhum paciente encontrado.</div>';cpamLoadingAtualizar(95,'Pesquisa pronta','Nenhum registro encontrado para os filtros');return;}
                cpamLoadingAtualizar(88,'Organizando resultados','Montando a listagem e os dados do histórico');
                const linhas=pacientesPagina.map(function(p){const ultima=ultimasCirurgiasPorPaciente[p.id]||null;const nome=String(p.nome_paciente||'-').trim().toLocaleUpperCase('pt-BR');const nomeMae=cpamTitleCaseNome(p.nome_mae);const cpf=p.cpf||'—';const cns=p.cns||'—';const procedimento=ultima?.Procedimento1||'Nenhuma cirurgia registrada';const dataCirurgia=ultima?.Data_da_Cirurgia?formatarData(ultima.Data_da_Cirurgia):'';const status=ultima?cpamStatusCirurgia(ultima.Situaçao):{label:'SEM CIRURGIA',classe:'sem-cirurgia'};const dataNasc=formatarData(p.data_nascimento)||'Não informada';const codigo=escaparHtml(formatarCodigoPaciente(p.codigo_paciente));const id=String(p.id);const acao='<button type="button" onclick="event.stopPropagation();abrirHistoricoPaciente(\''+id+'\')" class="cpam-btn-prontuario inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-lg px-3 py-2.5 text-[11px] font-extrabold focus:outline-none focus:ring-2 focus:ring-offset-2"><i class="fa-regular fa-folder-open" aria-hidden="true"></i><span>Prontuário</span></button>';const statusHtml='<span class="cpam-cirurgia-status '+status.classe+'">'+status.label+'</span>';return {p,nome,nomeMae,cpf,cns,procedimento,dataCirurgia,status,statusHtml,dataNasc,codigo,acao};});
                tbody.innerHTML=linhas.map(function(x){return '<tr class="cpam-paciente-clickable transition hover:bg-emerald-50/50" data-paciente-id="'+escaparHtml(String(x.p.id))+'" role="button" tabindex="0" aria-label="Abrir prontuário de '+escaparHtml(x.nome)+'" onclick="abrirHistoricoPaciente(this.dataset.pacienteId)" onkeydown="if(event.key===\'Enter\'||event.key===\' \'){event.preventDefault();abrirHistoricoPaciente(this.dataset.pacienteId)}"><td class="break-words px-3 py-3.5"><div class="cpam-search-patient-name">'+escaparHtml(x.nome)+'</div><div class="mt-1 text-[12px] font-medium text-slate-600">Mãe: '+escaparHtml(x.nomeMae)+'</div><div class="mt-1 text-[10px] font-bold text-emerald-800">Prontuário CPAM: #'+x.codigo+'</div></td><td class="break-words px-3 py-3.5"><div class="font-bold text-slate-800">'+escaparHtml(x.procedimento)+'</div><div class="mt-1 flex flex-wrap items-center gap-1.5">'+x.statusHtml+(x.dataCirurgia?'<span class="text-[10px] text-slate-500">'+escaparHtml(x.dataCirurgia)+'</span>':'')+'</div></td><td class="break-all px-3 py-3.5"><div class="text-[12px] text-slate-700">CPF: '+escaparHtml(x.cpf)+'</div><div class="mt-1 font-mono text-[11px] text-slate-500">CNS: '+escaparHtml(x.cns)+'</div></td><td class="break-words px-2 py-3.5 text-center text-slate-700">'+escaparHtml(x.dataNasc)+'</td><td class="px-2 py-3.5 text-center align-middle">'+x.acao+'</td></tr>';}).join('');
                if(mobileGrid)mobileGrid.innerHTML=linhas.map(function(x){return '<article class="cpam-paciente-mobile-card cpam-paciente-clickable rounded-xl border border-slate-200 bg-white p-3 shadow-sm" data-paciente-id="'+escaparHtml(String(x.p.id))+'" role="button" tabindex="0" aria-label="Abrir prontuário de '+escaparHtml(x.nome)+'" onclick="abrirHistoricoPaciente(this.dataset.pacienteId)" onkeydown="if(event.key===\'Enter\'||event.key===\' \'){event.preventDefault();abrirHistoricoPaciente(this.dataset.pacienteId)}"><div class="flex min-w-0 items-start justify-between gap-2"><div class="min-w-0"><h3 class="cpam-search-patient-name cpam-search-patient-name-mobile break-words">'+escaparHtml(x.nome)+'</h3><p class="mt-1 text-[10px] font-bold text-emerald-800">Prontuário CPAM: #'+x.codigo+'</p></div></div><div class="mt-2 grid min-w-0 grid-cols-2 gap-x-3 gap-y-1 border-t border-slate-100 pt-2 text-[11px] leading-snug text-slate-600"><p class="col-span-2 break-words text-[12px] font-medium text-slate-700"><span class="font-semibold text-slate-500">Mãe:</span> '+escaparHtml(x.nomeMae)+'</p><p><span class="font-semibold text-slate-500">Nascimento:</span> '+escaparHtml(x.dataNasc)+'</p><p class="break-all text-[12px]"><span class="font-semibold text-slate-500">CPF:</span> '+escaparHtml(x.cpf)+'</p><p class="col-span-2 break-all text-[12px]"><span class="font-semibold text-slate-500">CNS:</span> '+escaparHtml(x.cns)+'</p></div><div class="mt-2 flex min-w-0 items-center justify-between gap-2 border-t border-slate-100 pt-2"><div class="min-w-0 flex-1"><div class="truncate text-[10px] font-semibold text-slate-700">'+escaparHtml(x.procedimento)+'</div><div class="mt-1 flex flex-wrap items-center gap-1.5">'+x.statusHtml+(x.dataCirurgia?'<span class="text-[10px] text-slate-500">'+escaparHtml(x.dataCirurgia)+'</span>':'')+'</div></div>'+x.acao+'</div></article>';}).join('');
                cpamLoadingAtualizar(95,'Pesquisa pronta','Resultados organizados para consulta');
            }catch(error){console.error(error);tbody.innerHTML='<tr><td colspan="5" class="p-8 text-center text-rose-600">Falha ao carregar pacientes: '+escaparHtml(error.message)+'</td></tr>';exibirToast(mensagemErroAmigavel(error,'Não foi possível carregar a lista de pacientes. Atualize a tela e tente novamente.'),'erro');}
        }
        function pesquisarListaPacientes(){if(timerListaPacientes)window.clearTimeout(timerListaPacientes);timerListaPacientes=window.setTimeout(function(){termoListaPacientes=document.getElementById('buscaListaPacientes').value.trim();paginaPacientes=1;carregarPacientes();},300);}
        function editarPacienteDaLista(id){abrirCadastroPaciente(id);}
        function paginaPacientesAnterior(){if(paginaPacientes>1){paginaPacientes--;carregarPacientes();}}
        function proximaPaginaPacientes(){if(paginaPacientes<Math.ceil(totalPacientes/50)){paginaPacientes++;carregarPacientes();}}
        let sequenciaAberturaProntuario=0;
        async function abrirProntuarioUnico(id,atualizarHistorico=true){
            const requisicaoProntuario=++sequenciaAberturaProntuario;
            const {data:paciente,error:erroPaciente}=await supabaseClient.from('pacientes').select(CAMPOS_PACIENTE_MODAL).eq('id',id).single();if(erroPaciente)throw erroPaciente;
            if(requisicaoProntuario!==sequenciaAberturaProntuario)return;
            if(!atualizarHistorico){
                const rotaAtual=obterRotaPaciente();
                const normalizarCodigoPaciente=valor=>String(valor??'').trim().replace(/^0+(?=[0-9])/,'');
                const corresponde=rotaAtual&&(rotaAtual.tipo==='historico-id'?String(rotaAtual.id)===String(paciente.id):rotaAtual.tipo==='historico'&&normalizarCodigoPaciente(rotaAtual.id)===normalizarCodigoPaciente(paciente.codigo_paciente));
                if(!corresponde)return;
            }
            const rotaCanonica='/pacientes/id/'+encodeURIComponent(paciente.id);
            if(atualizarHistorico)definirRota(rotaCanonica,false);
            else if(caminhoAtual().startsWith('/prontuariopacientes/')||obterRotaPaciente()?.tipo==='historico')definirRota(rotaCanonica,true);
            pacienteHistoricoAtual=paciente;window.cpamApacPacienteAtual=paciente;document.getElementById('secConfirmacaoCirurgia')?.classList.add('hidden');let abaProntuarioRestaurar='cirurgias';if(!atualizarHistorico){try{const abaSalva=sessionStorage.getItem('cpam_prontuario_aba_'+paciente.id);if(['cirurgias','checklists','dados','agendadas','descricao','apac','gastro','evolucao','receituario','resumoAlta','atestado','biopsias'].includes(abaSalva))abaProntuarioRestaurar=abaSalva;}catch(_){}}atualizarResumoPacienteHistorico(paciente);document.getElementById('btnNovaCirurgiaHistorico').classList.toggle('hidden',!['administrador','coordenacao','cadastro'].includes(perfilAtual.role));document.getElementById('btnEditarPacienteHistorico').classList.toggle('hidden',!['administrador','coordenacao','cadastro'].includes(perfilAtual.role));const secProntuario=document.getElementById('secHistoricoCirurgias');secProntuario.classList.add('hidden');secProntuario.style.removeProperty('display');let prontuarioPronto=false;try{await cpamCarregarModulosClinicos();if(typeof window.cpamInicializarProntuario!=='function')throw new Error('O módulo principal do prontuário não disponibilizou a inicialização.');const limite=Date.now()+2500;while(Date.now()<limite&&!prontuarioPronto){const montado=typeof window.cpamInicializarProntuario==='function'&&window.cpamInicializarProntuario();const nav=document.getElementById('cpamProntuarioNav'),paginas=document.getElementById('cpamProntuarioPages');prontuarioPronto=!!(montado&&nav?.querySelector('[data-cpam-prontuario-tab="dados"]')&&paginas?.querySelector('[data-cpam-prontuario-pane="dados"]'));if(prontuarioPronto)break;await new Promise(resolve=>setTimeout(resolve,50));}if(!prontuarioPronto)throw new Error('O novo modelo do prontuário não foi inicializado.');if(typeof window.cpamProntuarioAbrirTela==='function')window.cpamProntuarioAbrirTela(abaProntuarioRestaurar);}catch(erro){console.error('CPAM: falha ao preparar a navegação do prontuário; exibindo conteúdo de segurança:',erro);secProntuario.classList.remove('hidden');document.getElementById('secPacientes').classList.add('hidden');exibirToast('O novo menu do prontuário não carregou. Exibindo os dados do paciente no modo de segurança.','erro');}secProntuario.classList.remove('hidden');secProntuario.style.removeProperty('display');document.getElementById('secPacientes').classList.add('hidden');
            atualizarCabecalhoProntuarioPaciente(paciente);
            document.getElementById('gridCirurgias').innerHTML='<tr><td colspan="6" class="p-8 text-center text-slate-400"><i class="fa-solid fa-spinner fa-spin mr-2 text-teal-600"></i>Carregando histórico...</td></tr>';
            document.getElementById('txtBusca').value='';document.getElementById('filtroEspecialidade').value='';document.getElementById('filtroCarater').value='';document.getElementById('filtroSituacao').value='';
            try{let todos=[];const lote=500;for(let inicio=0;;inicio+=lote){
                const {data,error}=await supabaseClient.from('cirurgias').select('id,id_cirurgia,paciente_id,Identificação,Data_da_Cirurgia,prontuario,NBE,Nome_Paciente,TELEFONE,Telefone2,CNS,Data_Nascimento,NOME_MAE,MUNICIPIO,ENDERECO,BAIRRO,CEP,NUMERO,Especialidade,Especialidade_Medico,Sistema,Procedimento1,Procedimento2,Procedimento3,Carater_Atendimento,Situaçao,Medico,CRM_CIR,Anestesista,CRM_ANEST,Anestesia1,Anestesia2,Mot_Cancelam,id_cancelamento,responsabilidade_cancelamento,Obs_Cancelam_ANT,DIGITADO_POR,DIGITADO_EM,NEC_BIOPSIA,ESP_PEÇA_BIOP,sexo,crm_ass,medico_ass,especialidade_ass,Obs_Cancelam,horario_inicio,horario_fim,sala_cirurgica,codigo_tuss_sus,medico_auxiliar,instrumentador_enfermagem,biopsia_encaminhada,encaminhado_uti,necessitou_hemoderivados,descricao_cirurgica,procedimento_catalogo_codigo').eq('paciente_id',id).order('Data_da_Cirurgia',{ascending:false}).order('Identificação',{ascending:true}).range(inicio,inicio+lote-1);
                if(error)throw error;if(requisicaoProntuario!==sequenciaAberturaProntuario)return;todos=todos.concat(data||[]);if(!data||data.length<lote)break;
            }if(requisicaoProntuario!==sequenciaAberturaProntuario)return;todosRegistros=todos;aplicarFiltros();}
            catch(error){if(requisicaoProntuario!==sequenciaAberturaProntuario)return;console.error(error);document.getElementById('gridCirurgias').innerHTML='<tr><td colspan="6" class="p-8 text-center text-rose-600">Falha ao buscar histórico: '+escaparHtml(error.message)+'</td></tr>';exibirToast(mensagemErroAmigavel(error,'Não foi possível carregar o histórico do paciente. Tente novamente.'),'erro');}
            if(requisicaoProntuario===sequenciaAberturaProntuario)await carregarDescricoesCirurgicas(id,requisicaoProntuario);
        }
        // Alias de compatibilidade: chamadas existentes são encaminhadas ao único fluxo oficial.
        function abrirHistoricoPaciente(id,atualizarHistorico=true){return abrirProntuarioUnico(id,atualizarHistorico);}
        function voltarListaPacientes(){document.getElementById('secHistoricoCirurgias').classList.add('hidden');document.getElementById('secPacientes').classList.remove('hidden');pacienteHistoricoAtual=null;todosRegistros=[];registrosFiltrados=[];definirRota('/pesquisar-paciente',false);}
        function atualizarDashboard(){
            const total=todosRegistros.length;
            const realizadas=todosRegistros.filter(r=>(r.Situaçao||'').toUpperCase()==='REALIZADA').length;
            const canceladas=todosRegistros.filter(r=>(r.Situaçao||'').toUpperCase()==='CANCELADA').length;
            const pctReal=total?((realizadas/total)*100).toFixed(1):'0.0',pctCanc=total?((canceladas/total)*100).toFixed(1):'0.0';
            document.getElementById('dashTotal').textContent=total.toLocaleString('pt-BR');document.getElementById('dashRealizadas').textContent=realizadas.toLocaleString('pt-BR');
            document.getElementById('pctRealizadas').textContent=pctReal+'% do total';document.getElementById('dashCanceladas').textContent=canceladas.toLocaleString('pt-BR');
            document.getElementById('pctCanceladas').textContent=pctCanc+'% do total';document.getElementById('dashTaxa').textContent=pctReal+'%';
        }
        function aplicarFiltros(){
            const termo=document.getElementById('txtBusca').value.toLowerCase().trim(),esp=document.getElementById('filtroEspecialidade').value;
            const carater=document.getElementById('filtroCarater').value,situacao=document.getElementById('filtroSituacao').value;
            registrosFiltrados=todosRegistros.filter(function(reg){
                const campos=[reg.Nome_Paciente,reg.prontuario,reg.NBE,reg.Medico,reg.Procedimento1,reg.Especialidade,reg.CNS];
                return (!termo||campos.some(function(c){return String(c||'').toLowerCase().includes(termo);}))&&
                    (!esp||(reg.Especialidade||'').toUpperCase()===esp.toUpperCase())&&
                    (!carater||(reg.Carater_Atendimento||'').toUpperCase()===carater.toUpperCase())&&
                    (!situacao||(reg.Situaçao||'').toUpperCase()===situacao.toUpperCase());
            });paginaAtual=1;renderizarGrid();
        }
        function escaparHtml(valor){return String(valor==null?'':valor).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];});}
        function renderizarGrid(){
            const tbody=document.getElementById('gridCirurgias'),total=registrosFiltrados.length;
            document.getElementById('lblTotalCount').textContent=todosRegistros.length;document.getElementById('lblExibindoCount').textContent=total;
            if(!total){tbody.innerHTML='<tr><td colspan="6" class="p-8 text-center text-slate-400">Nenhum registro encontrado.</td></tr>';atualizarBotoesPaginacao(0);return;}
            const paginas=Math.ceil(total/itensPorPagina),inicio=(paginaAtual-1)*itensPorPagina,itens=registrosFiltrados.slice(inicio,inicio+itensPorPagina);
            tbody.innerHTML=itens.map(function(reg,idx){
                const status=(reg.Situaçao||'').toUpperCase(),realizada=status==='REALIZADA',andamento=status==='EM ANDAMENTO',urgencia=['URGENCIA','EMERGENCIA'].includes((reg.Carater_Atendimento||'').toUpperCase()),i=inicio+idx;
                const sit=realizada?'<span class="cpam-status-badge cpam-badge-realizada"><i class="fa-solid fa-circle-check"></i> REALIZADA</span>':andamento?'<span class="cpam-status-badge cpam-badge-andamento"><i class="fa-solid fa-clock"></i> EM ANDAMENTO</span>':'<span class="cpam-status-badge cpam-badge-cancelada"><i class="fa-solid fa-circle-xmark"></i> CANCELADA</span>';
                const car=urgencia?'<span class="cpam-status-badge cpam-badge-urgencia"><i class="fa-solid fa-triangle-exclamation"></i> '+((reg.Carater_Atendimento||'').toUpperCase()==='EMERGENCIA'?'EMERGÊNCIA':'URGÊNCIA')+'</span>':'<span class="cpam-status-badge cpam-badge-eletiva"><i class="fa-solid fa-calendar-check"></i> ELETIVA</span>';
                const especialidade=escaparHtml(reg.Especialidade||'Especialidade não informada');
                const procedimento=escaparHtml(reg.Procedimento1||'Procedimento não informado');
                const dataCirurgia=escaparHtml(formatarData(reg.Data_da_Cirurgia));
                const medico=escaparHtml(reg.Medico||'-');
                return '<tr class="group cursor-pointer transition hover:bg-slate-50 cpam-cirurgia-historico-row" onclick="abrirDetalhesIndex('+i+')">'+
                    '<td class="whitespace-nowrap p-3.5 font-mono text-sm font-bold text-slate-900 cpam-cirurgia-data"><span class="cpam-mobile-data"><i class="fa-regular fa-calendar-days"></i><span class="cpam-mobile-field-label">DATA DA CIRURGIA</span><strong>'+dataCirurgia+'</strong></span><span class="cpam-desktop-cell">'+dataCirurgia+'</span></td>'+
                    '<td class="p-3.5 cpam-cirurgia-procedimento"><div class="cpam-desktop-cell"><div class="font-semibold text-slate-800">'+procedimento+'</div><div class="mt-1 text-[10px] text-slate-500">'+especialidade+'</div></div><div class="cpam-mobile-procedure"><span class="cpam-mobile-specialty"><i class="fa-solid fa-stethoscope"></i>'+especialidade+'</span><strong>'+procedimento+'</strong>'+'</div></td>'+
                    '<td class="p-3.5 cpam-cirurgia-medico"><span class="cpam-desktop-cell">'+medico+'</span><div class="cpam-mobile-doctor"><span class="cpam-mobile-field-label">MÉDICO CIRURGIÃO</span><strong><i class="fa-solid fa-user-doctor"></i>'+medico+'</strong></div></td>'+
                    '<td class="p-3.5 cpam-cirurgia-carater"><span class="cpam-desktop-cell">'+car+'</span><div class="cpam-mobile-status-field"><span class="cpam-mobile-field-label">CARÁTER</span>'+car+'</div></td>'+
                    '<td class="p-3.5 cpam-cirurgia-status"><span class="cpam-desktop-cell">'+sit+'</span><div class="cpam-mobile-status-field"><span class="cpam-mobile-field-label">STATUS</span>'+sit+'</div></td>'+
                    '<td class="p-3.5 text-center cpam-cirurgia-acoes" onclick="event.stopPropagation()"><div class="cpam-desktop-cell"><div class="flex justify-center gap-1"><button onclick="abrirDetalhesIndex('+i+')" class="rounded-lg p-1.5 text-slate-500 hover:bg-teal-50 hover:text-teal-700" title="Ver cirurgia"><i class="fa-solid fa-eye"></i></button>'+(['administrador','coordenacao','cadastro'].includes(perfilAtual.role)?'<button onclick="abrirModalCirurgia(registrosFiltrados['+i+'])" class="rounded-lg p-1.5 text-teal-700 hover:bg-teal-50" title="Editar cirurgia"><i class="fa-solid fa-pen-to-square"></i></button>':'')+'</div></div><div class="cpam-mobile-actions"><span class="cpam-mobile-field-label">AÇÕES</span><div><button onclick="abrirDetalhesIndex('+i+')" class="rounded-lg p-2 text-slate-500 hover:bg-teal-50 hover:text-teal-700" title="Visualizar cirurgia" aria-label="Visualizar cirurgia"><i class="fa-solid fa-eye"></i></button>'+(['administrador','coordenacao','cadastro'].includes(perfilAtual.role)?'<button onclick="abrirModalCirurgia(registrosFiltrados['+i+'])" class="rounded-lg p-2 text-teal-700 hover:bg-teal-50" title="Editar cirurgia" aria-label="Editar cirurgia"><i class="fa-solid fa-pen-to-square"></i></button>':'')+'</div></div></td></tr>';
            }).join('');atualizarBotoesPaginacao(paginas);
        }
        function atualizarBotoesPaginacao(paginas){
            document.getElementById('lblPaginaAtual').textContent='Pág. '+paginaAtual+' de '+(paginas||1);
            document.getElementById('btnPagAnterior').disabled=paginaAtual<=1;document.getElementById('btnPagProxima').disabled=paginaAtual>=paginas;
        }
        function paginaAnterior(){if(paginaAtual>1){paginaAtual--;renderizarGrid();}}
        function proximaPagina(){const paginas=Math.ceil(registrosFiltrados.length/itensPorPagina);if(paginaAtual<paginas){paginaAtual++;renderizarGrid();}}
        function normalizarDataParaInput(valor){
            if(!valor)return '';
            const texto=String(valor).trim();
            if(/^\d{4}-\d{2}-\d{2}$/.test(texto))return texto;
            const partes=texto.split('/');
            if(partes.length===3&&partes[2].length===4)return partes[2]+'-'+partes[1].padStart(2,'0')+'-'+partes[0].padStart(2,'0');
            return '';
        }
        function bloquearCamposPaciente(bloquear){
            ['Nome_Paciente','prontuario','CNS','Data_Nascimento','NOME_MAE'].forEach(function(id){
                const campo=document.getElementById(id);if(campo)campo.readOnly=!!bloquear;
            });
            const sexo=document.getElementById('sexo');if(sexo)sexo.disabled=!!bloquear;
        }
        function editarPacienteSelecionado(){
            if(!pacienteSelecionado||!['administrador','coordenacao','cadastro'].includes(perfilAtual.role))return;
            modoEdicaoPaciente=true;bloquearCamposPaciente(false);
            document.getElementById('btnEditarPaciente').classList.add('hidden');document.getElementById('btnSalvarEdicaoPaciente').classList.remove('hidden');document.getElementById('btnCancelarEdicaoPaciente').classList.remove('hidden');
            exibirToast('Edite os dados e clique em Salvar dados.','sucesso');
        }
        function restaurarCamposPaciente(p){
            document.getElementById('Nome_Paciente').value=p.nome_paciente||'';document.getElementById('prontuario').value=p.numero_cadastro_ambulatorio||'';document.getElementById('CNS').value=p.cns||'';document.getElementById('Data_Nascimento').value=normalizarDataParaInput(p.data_nascimento);document.getElementById('sexo').value=p.sexo||'';document.getElementById('NOME_MAE').value=p.nome_mae||'';
        }
        function cancelarEdicaoPaciente(){if(!pacienteSelecionado)return;restaurarCamposPaciente(pacienteSelecionado);modoEdicaoPaciente=false;bloquearCamposPaciente(true);document.getElementById('btnEditarPaciente').classList.remove('hidden');document.getElementById('btnSalvarEdicaoPaciente').classList.add('hidden');document.getElementById('btnCancelarEdicaoPaciente').classList.add('hidden');}
        async function salvarEdicaoPaciente(){
            if(!pacienteSelecionado||!modoEdicaoPaciente||!['administrador','coordenacao','cadastro'].includes(perfilAtual.role))return;
            const nome=document.getElementById('Nome_Paciente').value.toUpperCase().trim();if(!nome){exibirToast('O nome do paciente é obrigatório.','erro');return;}
            const atualizacao={nome_paciente:nome,numero_cadastro_ambulatorio:document.getElementById('prontuario').value.trim()||null,cns:document.getElementById('CNS').value.trim()||null,data_nascimento:dataInputParaBanco(document.getElementById('Data_Nascimento').value)||null,sexo:document.getElementById('sexo').value||null,nome_mae:document.getElementById('NOME_MAE').value.toUpperCase().trim()||null};
            const {data,error}=await supabaseClient.from('pacientes').update(atualizacao).eq('id',pacienteSelecionado.id).select('id,codigo_paciente,nome_paciente,data_nascimento,cns,nome_mae,sexo,numero_cadastro_ambulatorio').single();
            if(error){exibirToast(mensagemErroAmigavel(error,'Não foi possível atualizar o cadastro do paciente. Tente novamente.'),'erro');return;}
            pacienteSelecionado=data;if(pacienteHistoricoAtual&&pacienteHistoricoAtual.id===data.id)pacienteHistoricoAtual=data;pacientesEncontrados=pacientesEncontrados.map(p=>p.id===data.id?data:p);pacientesPagina=pacientesPagina.map(p=>p.id===data.id?data:p);
            modoEdicaoPaciente=false;bloquearCamposPaciente(true);document.getElementById('btnEditarPaciente').classList.remove('hidden');document.getElementById('btnSalvarEdicaoPaciente').classList.add('hidden');document.getElementById('btnCancelarEdicaoPaciente').classList.add('hidden');
            document.getElementById('pacienteSelecionadoInfo').textContent=formatarCodigoPaciente(data.codigo_paciente)+' · '+data.nome_paciente+'. Cadastro atualizado.';exibirToast('Dados do paciente atualizados.','sucesso');if(edicaoPacienteSemCirurgia){edicaoPacienteSemCirurgia=false;await carregarPacientes();toggleFormulario();}
        }
        function limparPacienteSelecionado(){
            pacienteSelecionado=null;modoEdicaoPaciente=false;document.getElementById('acoesEdicaoPaciente').classList.add('hidden');document.getElementById('btnEditarPaciente').classList.remove('hidden');document.getElementById('btnSalvarEdicaoPaciente').classList.add('hidden');document.getElementById('btnCancelarEdicaoPaciente').classList.add('hidden');
            document.getElementById('buscaPaciente').value='';
            document.getElementById('buscaDataNascimentoPaciente').value='';
            document.getElementById('resultadosPacientes').innerHTML='';
            document.getElementById('resultadosPacientes').classList.add('hidden');
            const info=document.getElementById('pacienteSelecionadoInfo');info.textContent='';info.classList.add('hidden');
            bloquearCamposPaciente(false);
            ['Nome_Paciente','prontuario','CNS','Data_Nascimento','NOME_MAE'].forEach(function(id){document.getElementById(id).value='';});
            document.getElementById('sexo').value='';
        }
        function iniciarNovoPaciente(){
            const termo=document.getElementById('buscaPaciente').value.trim();
            limparPacienteSelecionado();
            if(termo&&!/^\d+$/.test(termo))document.getElementById('Nome_Paciente').value=termo.toUpperCase();
            document.getElementById('Nome_Paciente').focus();
        }
        function selecionarPaciente(id){
            const p=pacientesEncontrados.find(function(item){return item.id===id;});if(!p)return;
            pacienteSelecionado=p;modoEdicaoPaciente=false;document.getElementById('acoesEdicaoPaciente').classList.toggle('hidden',!['administrador','coordenacao','cadastro'].includes(perfilAtual.role));document.getElementById('btnEditarPaciente').classList.remove('hidden');document.getElementById('btnSalvarEdicaoPaciente').classList.add('hidden');document.getElementById('btnCancelarEdicaoPaciente').classList.add('hidden');
            document.getElementById('Nome_Paciente').value=p.nome_paciente||'';
            document.getElementById('prontuario').value=p.numero_cadastro_ambulatorio||'';
            document.getElementById('CNS').value=p.cns||'';
            document.getElementById('Data_Nascimento').value=normalizarDataParaInput(p.data_nascimento);
            document.getElementById('sexo').value=p.sexo||'';
            document.getElementById('NOME_MAE').value=p.nome_mae||'';
            bloquearCamposPaciente(true);
            const info=document.getElementById('pacienteSelecionadoInfo');
            info.textContent=formatarCodigoPaciente(p.codigo_paciente)+' · '+(p.nome_paciente||'')+'. A cirurgia será vinculada a este cadastro.';
            info.classList.remove('hidden');
            document.getElementById('resultadosPacientes').classList.add('hidden');
        }
        async function buscarPacientes(){
            if(timerBuscaPaciente)window.clearTimeout(timerBuscaPaciente);
            timerBuscaPaciente=window.setTimeout(async function(){
                const termo=document.getElementById('buscaPaciente').value.trim();
                const lista=document.getElementById('resultadosPacientes');
                const dataNascimentoBusca=dataInputParaBanco(document.getElementById('buscaDataNascimentoPaciente').value);if(termo.length<3&&!/^\d+$/.test(termo)&&!dataNascimentoBusca){lista.innerHTML='';lista.classList.add('hidden');return;}
                if(!usuarioAtual)return;
                lista.innerHTML='<p class="p-3 text-xs text-slate-500">Buscando pacientes...</p>';lista.classList.remove('hidden');
                try{
                    const campos='id,codigo_paciente,nome_paciente,data_nascimento,cns,nome_mae,sexo,numero_cadastro_ambulatorio,cpf';
                    let consulta=supabaseClient.from('pacientes').select(campos).order('nome_paciente',{ascending:true}).limit(15);
                    if(/^\d+$/.test(termo)){
                        consulta=consulta.or('numero_cadastro_ambulatorio.eq.'+termo+',cns.eq.'+termo+',cpf.eq.'+termo+',codigo_paciente.eq.'+Number(termo));
                    }else if(termo){
                        const busca=termo.replace(/[%_,()]/g,'');consulta=consulta.or('nome_paciente.ilike.%'+busca+'%');
                    }
                    if(dataNascimentoBusca)consulta=consulta.eq('data_nascimento',dataNascimentoBusca);
                    const {data,error}=await consulta;if(error)throw error;
                    pacientesEncontrados=data||[];
                    if(!pacientesEncontrados.length){lista.innerHTML='<p class="p-3 text-xs text-slate-500">Nenhum paciente encontrado. Use “Cadastrar novo paciente” somente após conferir a busca.</p>';return;}
                    lista.innerHTML=pacientesEncontrados.map(function(p){
                        const detalhe=[formatarCodigoPaciente(p.codigo_paciente),p.data_nascimento||'Nascimento não informado',p.nome_mae?'Mãe: '+p.nome_mae:'',p.numero_cadastro_ambulatorio?'Cadastro: '+p.numero_cadastro_ambulatorio:''].filter(Boolean).join(' · ');
                        return '<button type="button" onclick="selecionarPaciente(\''+p.id+'\')" class="block w-full border-b border-slate-100 p-3 text-left last:border-0 hover:bg-teal-50"><span class="block text-base font-extrabold leading-snug text-slate-900 sm:text-[17px]">'+escaparHtml(p.nome_paciente)+'</span><span class="mt-1 block text-[10px] text-slate-500">'+escaparHtml(detalhe||'Dados complementares não informados')+'</span></button>';
                    }).join('');
                }catch(error){
                    console.error(error);lista.textContent='Não foi possível pesquisar pacientes: '+error.message;
                }
            },300);
        }
        async function salvarCirurgia(evento){
            evento.preventDefault();
            if(!perfilAtual||!['administrador','coordenacao','cadastro'].includes(perfilAtual.role)){exibirToast('Seu perfil não permite cadastrar cirurgias.','erro');return;}
            const botao=document.getElementById('btnSalvar');
            await carregarCatalogoCancelamentos();
            const situacao=document.getElementById('Situaçao').value,motivoInfo=lerMotivoCancelamento('Mot_Cancelam','Mot_Cancelam_outro'),motivo=motivoInfo.texto,responsabilidade=lerResponsabilidadeCancelamento('Mot_Cancelam');
            if(situacao==='CANCELADA'&&!motivo.trim()){exibirToast(motivoInfo.id===16?'Descreva o motivo manualmente ao selecionar “Outro”.':'Informe o motivo do cancelamento.','erro');document.getElementById(motivoInfo.id===16?'Mot_Cancelam_outro':'Mot_Cancelam').focus();return;}
            if(situacao==='CANCELADA'&&!responsabilidade){exibirToast('Informe se o cancelamento foi responsabilidade do paciente ou extra-paciente.','erro');document.getElementById('responsabilidade_cancelamento').focus();return;}
            if(modoEdicaoPaciente){exibirToast('Salve ou cancele a edição dos dados do paciente antes de gravar a cirurgia.','erro');return;}if(!pacienteSelecionado&&!document.getElementById('Nome_Paciente').value.trim()){exibirToast('Informe o nome do paciente.','erro');return;}
            if(pacienteSelecionado&&!pacienteSelecionado.data_nascimento){exibirToast('Este paciente não possui data de nascimento cadastrada. Atualize o cadastro antes de registrar a cirurgia.','erro');return;}
            const nascimentoCirurgia=pacienteSelecionado?.data_nascimento||document.getElementById('Data_Nascimento').value;
            const dataCirurgia=document.getElementById('Data_da_Cirurgia').value;
            const idadeCirurgia=idadeNaData(nascimentoCirurgia,dataCirurgia);
            if(idadeCirurgia===null){exibirToast('Informe uma data de nascimento válida e a data da cirurgia para verificar a idade do paciente.','erro');return;}
            if(idadeCirurgia>=18&&!['administrador','coordenacao'].includes(perfilAtual.role)){exibirToast('Bloqueado: pacientes com 18 anos ou mais na data da cirurgia só podem ser incluídos pelo Coordenador ou Administrador, em caso especial autorizado pela Direção.','erro');return;}
            if(idadeCirurgia>=18){const autorizou=await confirmarDialogo({titulo:'Exceção para paciente maior de idade',mensagem:'O paciente terá '+idadeCirurgia+' anos na data da cirurgia.',detalhes:'A inclusão de pacientes com 18 anos ou mais é excepcional e somente pode ocorrer com autorização da Direção. Confirme apenas se esta autorização foi concedida.\\n\\nDeseja prosseguir com a inclusão?',tipo:'atencao',textoConfirmar:'Confirmo a autorização da Direção',textoCancelar:'Cancelar'});if(!autorizou)return;}
            botao.disabled=true;botao.textContent='Gravando...';
            try{
                if(!pacienteSelecionado){
                    const novoPaciente={
                        nome_paciente:document.getElementById('Nome_Paciente').value.toUpperCase().trim(),
                        data_nascimento:dataInputParaBanco(document.getElementById('Data_Nascimento').value)||null,
                        cns:document.getElementById('CNS').value.trim()||null,
                        nome_mae:document.getElementById('NOME_MAE').value.toUpperCase().trim()||null,
                        sexo:document.getElementById('sexo').value||null,
                        numero_cadastro_ambulatorio:document.getElementById('prontuario').value.trim()||null
                    };
                    const {data:paciente,error:erroPaciente}=await supabaseClient.from('pacientes').insert([novoPaciente]).select('id,codigo_paciente,nome_paciente,data_nascimento,cns,nome_mae,sexo,numero_cadastro_ambulatorio').single();
                    if(erroPaciente)throw new Error('Falha ao cadastrar paciente: '+erroPaciente.message);
                    pacienteSelecionado=paciente;document.getElementById('acoesEdicaoPaciente').classList.remove('hidden');document.getElementById('btnEditarPaciente').classList.remove('hidden');
                    bloquearCamposPaciente(true);
                    const info=document.getElementById('pacienteSelecionadoInfo');
                    info.textContent='Novo paciente '+formatarCodigoPaciente(paciente.codigo_paciente)+' cadastrado e selecionado: '+paciente.nome_paciente;
                    info.classList.remove('hidden');
                }
                const novo={
                    'Identificação':'REG_'+Date.now(),'paciente_id':pacienteSelecionado.id,
                    'Data_da_Cirurgia':document.getElementById('Data_da_Cirurgia').value,
                    'Nome_Paciente':pacienteSelecionado.nome_paciente||document.getElementById('Nome_Paciente').value.toUpperCase().trim(),
                    'prontuario':pacienteSelecionado.numero_cadastro_ambulatorio||'',
                    'NBE':document.getElementById('NBE').value.trim(),
                    'CNS':pacienteSelecionado.cns||'',
                    'Data_Nascimento':pacienteSelecionado.data_nascimento||'',
                    'sexo':pacienteSelecionado.sexo||'',
                    'NOME_MAE':pacienteSelecionado.nome_mae||'',
                    'Especialidade':document.getElementById('Especialidade').value,
                    'Carater_Atendimento':document.getElementById('Carater_Atendimento').value,'Situaçao':situacao,
                    'Procedimento1':document.getElementById('Procedimento1').value.toUpperCase().trim(),
                    'Procedimento2':'',
                    'Procedimento3':'',
                    'Mot_Cancelam':situacao==='CANCELADA'?motivo.toUpperCase().trim():'',
                    'id_cancelamento':situacao==='CANCELADA'?motivoInfo.id:null,
                    'responsabilidade_cancelamento':situacao==='CANCELADA'?responsabilidade:null,
                    'Medico':document.getElementById('Medico').value.toUpperCase().trim(),
                    'CRM_CIR':document.getElementById('CRM_CIR').value.toUpperCase().trim(),
                    'Anestesista':document.getElementById('Anestesista').value.toUpperCase().trim(),
                    'CRM_ANEST':document.getElementById('CRM_ANEST').value.toUpperCase().trim(),
                    'Anestesia1':document.getElementById('Anestesia1').value,
                    'DIGITADO_POR':usuarioAtual.email||perfilAtual.email,'DIGITADO_EM':new Date().toLocaleString('pt-BR')
                };
                const pacienteIdSalvo=pacienteSelecionado.id;
                const {error}=await supabaseClient.from('cirurgias').insert([novo]);if(error)throw error;
                exibirToast('Cirurgia gravada e vinculada ao paciente.','sucesso');
                document.getElementById('formCirurgia').reset();
                limparPacienteSelecionado();
                document.getElementById('Data_da_Cirurgia').value=cpamHojeLocalISO();aoMudarSituacao();toggleFormulario();await carregarPacientes();await abrirHistoricoPaciente(pacienteIdSalvo);
            }catch(error){
                console.error(error);if(error?.code==='42501'||String(error?.message||'').toLowerCase().includes('permission denied')||String(error?.message||'').toLowerCase().includes('row-level security')){await confirmarDialogo({titulo:'Acesso não autorizado',mensagem:'Seu perfil não possui permissão para realizar esta ação. Se você acredita que deveria ter acesso, entre em contato com a Administração do sistema.',detalhes:'Sua conta permanece protegida pelas regras de segurança do CPAM.',tipo:'erro-formulario'});}else{exibirToast(mensagemErroAmigavel(error,'Não foi possível gravar a cirurgia. Confira os dados e tente novamente.'),'erro');}
            }finally{
                botao.disabled=false;botao.innerHTML='<i class="fa-solid fa-floppy-disk"></i> <span>Salvar cirurgia</span>';
            }
        }
        function toggleFormulario(){
            if(!perfilAtual||!['administrador','coordenacao','cadastro'].includes(perfilAtual.role))return;
            const sec=document.getElementById('secFormulario');sec.classList.toggle('hidden');if(!sec.classList.contains('hidden'))sec.scrollIntoView({behavior:'smooth'});
        }
        function aoMudarSituacao(){
            const cancelada=document.getElementById('Situaçao').value==='CANCELADA';
            const select=document.getElementById('Mot_Cancelam'),detalhe=document.getElementById('Mot_Cancelam_outro');
            document.getElementById('boxMotivoCancelamento').classList.toggle('hidden',!cancelada);select.required=cancelada;detalhe.required=cancelada&&select.value==='16';atualizarResponsabilidadeCancelamento('Mot_Cancelam');
            if(!cancelada){const resp=document.getElementById('responsabilidade_cancelamento');if(resp)resp.required=false;}
            if(cancelada)carregarCatalogoCancelamentos();
        }
        async function abrirDetalhesIndex(i,atualizarHistorico=true){
            const registroAlvo=(i&&typeof i==='object')?i:registrosFiltrados[i];
            if(!registroAlvo){exibirToast('Não foi possível identificar a cirurgia selecionada.','erro');return;}
            if(atualizarHistorico){
                telaAnteriorDetalhes=!document.getElementById('secCadastroPaciente').classList.contains('hidden')?'cadastroPaciente':(!document.getElementById('secHistoricoCirurgias').classList.contains('hidden')?'historico':'pesquisa');
                if(registroAlvo.id)definirRota('/cirurgias/'+encodeURIComponent(registroAlvo.id),false);
            }
            ['secPacientes','secHistoricoCirurgias','secCadastroPaciente','secProfissionais','secCadastroProfissional','secCadastroCirurgia','secFormulario','secCancelamentos','secDashboards','secConfirmacaoCirurgia'].forEach(id=>{const el=document.getElementById(id);if(el){el.classList.add('hidden');el.style.setProperty('display','none','important');}});
            document.getElementById('secDetalhesCirurgia').classList.remove('hidden');
            window.scrollTo({top:0,behavior:'auto'});
            try{return await abrirDetalhesIndexConteudo(registroAlvo,false);}
            catch(error){
                console.error('Falha ao abrir os dados da cirurgia:',error);
                exibirToast(mensagemErroAmigavel(error,'Não foi possível abrir os dados da cirurgia. Tente novamente.'),'erro');
            }
        }
        async function abrirDetalhesIndexConteudo(i,atualizarHistorico=true){
            const r=(i&&typeof i==='object')?i:registrosFiltrados[i];if(!r)return;
            cirurgiaModalAtual=r;if(atualizarHistorico&&r.id)definirRota('/cirurgias/'+encodeURIComponent(r.id),false);const procedimentoResolvido=await resolverNomeProcedimento(r);let pacienteDetalhe=pacienteHistoricoAtual;
            if(r.paciente_id&&(!pacienteDetalhe||String(pacienteDetalhe.id)!==String(r.paciente_id))){try{const {data,error}=await supabaseClient.from('pacientes').select('id,nome_paciente,codigo_paciente,cns,data_nascimento,sexo,nome_mae').eq('id',r.paciente_id).maybeSingle();if(error)throw error;if(data)pacienteDetalhe=data;}catch(error){console.warn('Não foi possível carregar a identificação do paciente para os detalhes:',error);}}
            const v={detalheHorario:[r.horario_inicio,r.horario_fim].filter(Boolean).join(' – ')||'-',detalheSala:r.sala_cirurgica||'-',detalheCodigo:r.codigo_tuss_sus||(/^\d{6,12}$/.test(String(r.Procedimento1||'').trim())?String(r.Procedimento1).trim():'-'),detalheAuxiliar:r.medico_auxiliar||'-',detalheInstrumentador:r.instrumentador_enfermagem||'-',detalheBiopsia:r.biopsia_encaminhada==null?'-':(r.biopsia_encaminhada?'Sim':'Não'),detalheUti:r.encaminhado_uti==null?'-':(r.encaminhado_uti?'Sim':'Não'),detalheHemoderivados:r.necessitou_hemoderivados==null?'-':(r.necessitou_hemoderivados?'Sim':'Não'),detalheDescricao:r.descricao_cirurgica||'-',detalheSubtitulo:'Cadastro ambulatorial: '+(r.prontuario||'N/A'),detalheProntuario:r.prontuario||'-',
                detalheNbe:r.NBE||'-',detalheCns:(pacienteDetalhe&&pacienteDetalhe.cns)||r.CNS||'-',detalheNascimento:formatarData((pacienteDetalhe&&pacienteDetalhe.data_nascimento)||r.Data_Nascimento),detalheSexo:(pacienteDetalhe&&pacienteDetalhe.sexo)||r.sexo||'-',detalheMae:(pacienteDetalhe&&pacienteDetalhe.nome_mae)||r.NOME_MAE||'-',
                detalheEspecialidade:r.Especialidade||'-',detalheDataCirurgia:formatarData(r.Data_da_Cirurgia),detalheProc1:procedimentoResolvido||r.Procedimento1||'-',detalheMedico:r.Medico||'-',detalheCrmCir:r.CRM_CIR||'-',detalheAnestesista:r.Anestesista||'-',
                detalheCrmAnest:r.CRM_ANEST||'-',detalheAnestesia:r.Anestesia1||'-',detalheDigitadoInfo:(r.DIGITADO_POR||'SISTEMA')+' em '+(r.DIGITADO_EM||'-'),detalheCaraterBadge:r.Carater_Atendimento||'-'};
            Object.keys(v).forEach(function(id){document.getElementById(id).textContent=v[id];});
            pacienteComprovanteAtual=pacienteDetalhe||pacienteHistoricoAtual||{};const nomePacienteCabecalho=(pacienteDetalhe&&pacienteDetalhe.nome_paciente)||r.Nome_Paciente||'-',codigoPacienteCabecalho=(pacienteDetalhe&&pacienteDetalhe.codigo_paciente!=null)?formatarCodigoPaciente(pacienteDetalhe.codigo_paciente):'-';
            document.getElementById('detalheTituloPrincipal').textContent='Dados da Cirurgia';
            document.getElementById('detalheEspecialidadeCard').textContent=r.Especialidade||'-';
            document.getElementById('detalheSubtitulo').textContent='Data da cirurgia: '+formatarData(r.Data_da_Cirurgia);
            preencherTexto('detalheProcedimentoCabecalho', 'Procedimento: '+(procedimentoResolvido||r.Procedimento1||'-'));
            preencherTexto('detalhePacienteCabecalho',nomePacienteCabecalho);preencherTexto('detalheProntuarioCabecalho',codigoPacienteCabecalho);
            const situacaoDetalhe=String(r.Situaçao??r['Situação']??r.situacao??r.status??'').trim().toUpperCase();const cancelada=situacaoDetalhe.includes('CANCEL'),btnComprovante=document.getElementById('btnImprimirComprovanteCancelamento');if(btnComprovante){btnComprovante.hidden=!cancelada;btnComprovante.classList.toggle('hidden',!cancelada);btnComprovante.style.setProperty('display',cancelada?'inline-flex':'none','important');btnComprovante.setAttribute('aria-hidden',String(!cancelada));}const realizada=(r.Situaçao||'').toUpperCase()==='REALIZADA',badge=document.getElementById('detalheSituacaoBadge');
            const andamento=(r.Situaçao||'').toUpperCase()==='EM ANDAMENTO';badge.innerHTML=realizada?'<i class="fa-solid fa-circle-check mr-1"></i>REALIZADA':andamento?'<i class="fa-solid fa-clock mr-1"></i>EM ANDAMENTO':'<i class="fa-solid fa-circle-xmark mr-1"></i>CANCELADA';badge.className='detalhe-info-value cpam-status-badge '+(realizada?'cpam-badge-realizada':andamento?'cpam-badge-andamento':'cpam-badge-cancelada');
            document.getElementById('detalheBoxCancelamento').classList.toggle('hidden',realizada||andamento);
            if(!realizada)document.getElementById('detalheMotivoCancelamento').textContent=r.Mot_Cancelam||'Não informado';
            const carater=(r.Carater_Atendimento||'').toUpperCase()!=='ELETIVA',badgeCarater=document.getElementById('detalheCaraterBadge');badgeCarater.innerHTML=carater?'<i class="fa-solid fa-triangle-exclamation mr-1"></i>'+(String(r.Carater_Atendimento||'').toUpperCase()==='EMERGENCIA'?'EMERGÊNCIA':'URGÊNCIA'):'<i class="fa-solid fa-calendar-check mr-1"></i>ELETIVA';badgeCarater.className='detalhe-info-value cpam-status-badge '+(carater?'cpam-badge-urgencia':'cpam-badge-eletiva');
            if(atualizarHistorico)telaAnteriorDetalhes=!document.getElementById('secCadastroPaciente').classList.contains('hidden')?'cadastroPaciente':(!document.getElementById('secHistoricoCirurgias').classList.contains('hidden')?'historico':'pesquisa');['secPacientes','secHistoricoCirurgias','secCadastroPaciente','secProfissionais','secCadastroProfissional','secCadastroCirurgia','secFormulario','secCancelamentos','secDashboards'].forEach(id=>{const el=document.getElementById(id);if(el){el.classList.add('hidden');el.style.setProperty('display','none','important');}});document.getElementById('btnEditarCirurgiaDetalhe').classList.toggle('hidden',!['administrador','coordenacao','cadastro'].includes(perfilAtual.role));document.getElementById('btnEditarCirurgiaCabecalho').classList.toggle('hidden',!['administrador','coordenacao','cadastro'].includes(perfilAtual.role));document.getElementById('secDetalhesCirurgia').classList.remove('hidden');window.scrollTo({top:0,behavior:'auto'});
        }
        let pacienteComprovanteAtual=null;
        function imprimirComprovanteCancelamento(){
            const r=cirurgiaModalAtual||{};
            if(String(r.Situaçao||'').toUpperCase()!=='CANCELADA'){exibirToast('Comprovante disponível apenas para cirurgia cancelada.','aviso');return;}
            const p=pacienteComprovanteAtual||pacienteHistoricoAtual||{};
            const valor=v=>v==null||String(v).trim()===''?'Não informado':String(v).trim();
            const esc=v=>escaparHtml(valor(v)).replace(/\r?\n/g,'<br>');
            const nome=p.nome_paciente||r.Nome_Paciente;
            const nascimento=p.data_nascimento||r.Data_Nascimento;
            const be=r.NBE||p.numero_be_vitai;
            const prontuario=p.numero_cadastro_ambulatorio||r.prontuario;
            const responsabilidade=r.responsabilidade_cancelamento==='PACIENTE'?'Paciente':r.responsabilidade_cancelamento==='EXTRA-PACIENTE'?'Extra-paciente (estrutura/equipe)':'Não informado';
            const dataRegistro=valor(r.DIGITADO_EM);
            const dataCirurgia=r.Data_da_Cirurgia?formatarData(r.Data_da_Cirurgia):'Não informado';
            const titulo='FORMULÁRIO DE SUSPENSÃO OU CANCELAMENTO DO PROCEDIMENTO CIRÚRGICO';
            const css=[
                '*{box-sizing:border-box}html,body{margin:0;padding:0;font-family:"Segoe UI",Arial,Helvetica,sans-serif;color:#111827;font-size:9pt;line-height:1.3}',
                'body{padding:0}.document{width:100%;max-width:190mm;margin:0 auto;background:#fff}',
                '.institution{display:grid;grid-template-columns:24mm 1fr 31mm;align-items:center;gap:3mm;padding:0 0 2.5mm;border-bottom:1.4px solid #176B43}',
                '.institution img{width:23mm;height:16mm;object-fit:contain}.institution .sespb{width:30mm;height:18mm;justify-self:end}',
                '.institution-name{min-width:0}.institution-name strong{display:block;font-size:9pt;font-weight:800;line-height:1.2;color:#111827}.institution-name span{display:block;margin-top:2px;font-size:8pt;font-weight:700;color:#374151}',
                '.heading{margin:2.5mm 0 3mm;text-align:left}.heading h1{font-size:10.5pt;line-height:1.2;margin:0;font-weight:800;color:#111827;text-transform:uppercase}.heading p{font-size:7.5pt;margin:2px 0 0;color:#374151}.heading .vias{font-size:7pt;font-weight:600;margin-top:2px}',
                'fieldset{border:1px solid #9ca3af;border-radius:3px;padding:2mm 2.5mm 2.2mm;margin:0 0 2.2mm;min-width:0;break-inside:avoid}legend{font-size:8pt;font-weight:800;text-transform:uppercase;padding:0 1.5mm;color:#111827}',
                '.grid{display:grid;gap:1.7mm 2.5mm;align-items:end}.patient-top{grid-template-columns:1fr 35mm}.patient-mid{grid-template-columns:37mm 1fr 36mm}.grid-four{grid-template-columns:1.2fr 1.2fr .8fr .8fr}.grid-two{grid-template-columns:1fr 1fr}',
                '.field{display:flex;flex-direction:column;gap:1px;min-width:0}.field label{font-size:6.8pt;font-weight:700;color:#374151;text-transform:uppercase;letter-spacing:.15px}.value{min-height:7mm;border:1px solid #9ca3af;border-radius:3px;padding:1.3mm 2mm;font-size:8.2pt;font-weight:600;overflow-wrap:anywhere;background:#fff}',
                '.status{border:1px solid #9ca3af;border-radius:3px;padding:2mm;margin-top:1.8mm}.status .value{min-height:6.5mm}',
                '.spaced{margin-top:1.8mm}.signatures{display:grid;grid-template-columns:1fr 1fr;gap:12mm;margin-top:4mm;padding:0 1mm;break-inside:avoid}.signature{min-width:0}.signature .status-text{font-size:7.5pt;font-weight:700;color:#374151;margin-bottom:13mm}.signature .line{border-top:1px solid #111827;text-align:center;padding-top:1.5mm;font-size:7.5pt;font-weight:700}',
                '.toolbar{display:flex;justify-content:flex-end;max-width:190mm;margin:0 auto 3mm}.toolbar button{background:#176B43;color:#fff;border:0;border-radius:5px;padding:8px 14px;font-size:9pt;font-weight:700;cursor:pointer}',
                '@page{size:A4 portrait;margin:8mm 10mm}',
                '@media screen{body{background:#f3f4f6;padding:14px}.document{background:#fff;padding:7mm;box-shadow:0 2px 14px #0001;border:1px solid #e5e7eb;border-radius:5px}}',
                '@media print{.toolbar{display:none!important}body{padding:0}.document{max-width:none;margin:0}.value{print-color-adjust:exact;-webkit-print-color-adjust:exact}}',
                '@media(max-width:640px){.document{padding:4mm}.institution{grid-template-columns:18mm 1fr 23mm;gap:2mm}.institution img{width:18mm;height:14mm}.institution .sespb{width:22mm;height:15mm}.patient-top,.patient-mid,.grid-four,.grid-two{grid-template-columns:1fr 1fr}.patient-top .field:first-child,.patient-mid .field:nth-child(2){grid-column:1/-1}.signatures{gap:6mm}.signature .status-text{margin-bottom:10mm}}'
            ].join('');
            const field=(label,value,extra)=>'<div class="field '+(extra||'')+'"><label>'+label+'</label><div class="value">'+esc(value)+'</div></div>';
            const html='<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Relatório de Cancelamento Cirúrgico</title><style>'+css+'</style></head><body>'+
                '<div class="toolbar"><button type="button" onclick="window.print()">Imprimir / Salvar PDF</button></div>'+
                '<main class="document"><header class="institution"><img src="/LOGO-CPAM.svg" alt="Logo CPAM"><div class="institution-name"><strong>COMPLEXO PEDIÁTRICO ARLINDA MARQUES</strong><span>Bloco Cirúrgico | CPAM</span></div><img class="sespb" src="/SESPB.png" alt="Logo Secretaria de Estado da Saúde da Paraíba"></header>'+
                '<section class="heading"><h1>'+titulo+'</h1><p>Obrigatório o correto preenchimento dos itens pelo médico cirurgião ou auxiliar.</p><p class="vias">1ª Via: Centro Cirúrgico&nbsp; | &nbsp;2ª Via: Prontuário do Paciente</p></section>'+
                '<fieldset><legend>1. Dados do Paciente</legend><div class="grid patient-top">'+field('Nome do Paciente',nome)+field('Nº B.E',be)+'</div>'+
                '<div class="grid patient-mid spaced">'+field('Data de Nascimento (D.N.)',nascimento?formatarData(nascimento):'Não informado')+field('Especialidade',r.Especialidade)+field('Data da Cirurgia',dataCirurgia)+'</div>'+
                '<div class="status"><div class="grid grid-four">'+field('Situação da internação',p.situacao_internacao||r.situacao_internacao)+field('Data de Internação',p.data_internacao||r.data_internacao)+field('Enfermaria',p.enfermaria||r.enfermaria)+field('Leito',p.leito||r.leito)+'</div></div>'+
                '<div class="spaced">'+field('Diagnóstico',r.cid10_codigo&&r.cid10_descricao?(r.cid10_codigo+' — '+r.cid10_descricao):(r.diagnostico||p.diagnostico))+'</div></fieldset>'+
                '<fieldset><legend>2. Ocorrência</legend><div class="grid grid-two">'+field('Tipo de Ocorrência','Cancelamento')+field('Data e Hora do Registro',dataRegistro)+'</div>'+
                '<div class="grid grid-two spaced">'+field('Cirurgia Proposta',r.Procedimento1)+field('Nome do Cirurgião',r.Medico)+'</div></fieldset>'+
                '<fieldset><legend>3, 4 e 5. Justificativa da Suspensão / Cancelamento</legend>'+field('3. Motivo da Suspensão (Categoria)',responsabilidade)+
                '<div class="spaced">'+field('4. Especificação do Motivo',r.Mot_Cancelam)+'</div>'+
                '<div class="spaced">'+field('5. Descrição Detalhada do Motivo da Suspensão',r.Obs_Cancelam)+'</div></fieldset>'+
                '<section class="signatures" aria-label="Campos de assinatura e carimbo"><div class="signature"><div class="status-text">Cancelado ou suspenso por:</div><div class="line">Assinatura e carimbo do médico</div></div><div class="signature"><div class="status-text">Ciente:</div><div class="line">Assinatura e carimbo do Enfermeiro do CC</div></div></section>'+
                '</main></body></html>';
            const w=window.open('','_blank');
            if(!w){exibirToast('Permita a abertura de janelas para imprimir.','aviso');return;}
            w.onload=function(){w.focus();w.print();};
            w.document.open();w.document.write(html);w.document.close();
        }
        function imprimirResumoCirurgia(){const nome=(document.getElementById('detalhePacienteCabecalho')?.textContent||'-').trim().toLocaleUpperCase('pt-BR');const prontuario=document.getElementById('detalheProntuarioCabecalho')?.textContent||'-';document.getElementById('printPacienteNome').textContent=nome;document.getElementById('printPacienteProntuario').textContent=prontuario;document.getElementById('printDataEmissao').textContent=new Date().toLocaleString('pt-BR');window.print();}
        function imprimirDescricaoCirurgica(){
            const r=cirurgiaModalAtual;if(!r){exibirToast('Abra primeiro o registro da cirurgia.','aviso');return;}
            const texto=id=>(document.getElementById(id)?.textContent||'').trim()||'Não informado';
            const valor=v=>(v===null||v===undefined||String(v).trim()===''?'Não informado':String(v));
            const escape=valorTexto=>escaparHtml(String(valorTexto)).replaceAll('\\n','<br>');
            const nomeImpressor=perfilAtual?.full_name||perfilAtual?.nickname||usuarioAtual?.user_metadata?.full_name||usuarioAtual?.email||perfilAtual?.email||'Usuário autenticado';
            const dataImpressao=new Date().toLocaleString('pt-BR');
            const nomePaciente=texto('detalhePacienteCabecalho');
            const prontuario=texto('detalheProntuarioCabecalho');
            const procedimento=(texto('detalheProcedimentoCabecalho').replace(/^Procedimento:\s*/,'')||texto('detalheProc1'));
            const campos=[
                ['Data da cirurgia',texto('detalheDataCirurgia')],['Especialidade',texto('detalheEspecialidadeCard')],
                ['Caráter',valor(r.Carater_Atendimento)],['Situação',valor(r.Situaçao)],
                ['Horário',texto('detalheHorario')],['Sala / Bloco',texto('detalheSala')],
                ['BE VITAI',valor(r.NBE)],['Código TUSS / SUS',texto('detalheCodigo')]
            ];
            const equipe=[
                ['Cirurgião principal',texto('detalheMedico')],['CRM',texto('detalheCrmCir')],
                ['Médico auxiliar',texto('detalheAuxiliar')],['Anestesista',texto('detalheAnestesista')],
                ['CRM do anestesista',texto('detalheCrmAnest')],['Tipo de anestesia',texto('detalheAnestesia')],
                ['Instrumentador / Enfermagem',texto('detalheInstrumentador')]
            ];
            const grade=lista=>lista.map(([rotulo,dado])=>'<div class="campo"><span>'+escape(rotulo)+'</span><strong>'+escape(dado)+'</strong></div>').join('');
            const html='<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Descrição Cirúrgica · '+escape(nomePaciente)+'</title><style>'+
                '*{box-sizing:border-box}html,body{margin:0;padding:0;font-family:Arial,Helvetica,sans-serif;color:#172b24;font-size:10pt;line-height:1.45}'+
                '@page{size:A4 portrait;margin:37mm 14mm 21mm 14mm;@bottom-left{content:"Impresso por: '+escape(nomeImpressor)+' · '+escape(dataImpressao)+'";font:7.5pt Arial,sans-serif;color:#52645a}@bottom-right{content:"Página " counter(page) " de " counter(pages);font:8pt Arial,sans-serif;color:#33483c}}'+
                '.cabecalho{position:fixed;top:-32mm;left:0;right:0;height:27mm;display:grid;grid-template-columns:30mm 1fr 29mm;align-items:center;gap:5mm;border-bottom:1px solid #aebdb3;padding-bottom:3mm;background:#fff}'+
                '.logo{width:29mm;height:22mm;object-fit:contain}.logo-sespb{width:36.4mm;height:27.3mm;object-fit:contain;justify-self:end}.instituicao{text-align:center;color:#123c32}.instituicao strong{display:block;font-size:11pt;line-height:1.25}.instituicao span{display:block;margin-top:2mm;font-size:8.5pt;font-weight:700;letter-spacing:.4px}'+
                'h1{font-size:17pt;color:#123c32;margin:0 0 1mm;text-align:left}.subtitulo{font-size:9pt;color:#5d6b63;margin:0 0 5mm}.paciente{padding:3mm 4mm;background:#f4f8f5;border:1px solid #dbe7df;border-left:3px solid #28664b;margin-bottom:4mm}.nome{font-size:13pt;font-weight:700}.meta{font-size:9pt;color:#45564c;margin-top:1mm}'+
                'h2{font-size:10pt;text-transform:uppercase;color:#155b43;border-bottom:1px solid #d9e4dc;padding-bottom:1.5mm;margin:5mm 0 2.5mm}.grade{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:2.5mm 5mm}.campo{min-width:0;break-inside:avoid}.campo span{display:block;font-size:7pt;color:#65766b;text-transform:uppercase;font-weight:700;letter-spacing:.35px}.campo strong{display:block;font-size:9pt;font-weight:600;overflow-wrap:anywhere}.descricao{white-space:pre-wrap;overflow-wrap:anywhere;min-height:35mm;border:1px solid #cbd8cf;border-radius:2mm;padding:4mm;font-size:10pt;line-height:1.6}.observacao{white-space:pre-wrap;overflow-wrap:anywhere}.assinatura{margin:20mm auto 5mm;width:75%;text-align:center;break-inside:avoid}.linha{border-top:1px solid #26372d;margin-bottom:2mm}.assinatura strong{display:block;font-size:9.5pt}.assinatura span{font-size:8pt;color:#52645a}.nao-imprimir{display:none}@media screen{body{max-width:210mm;margin:12mm auto;padding:12mm 14mm;box-shadow:0 2px 18px #0002}.cabecalho{position:static;margin-bottom:7mm}.acoes{position:fixed;right:16px;top:16px}.acoes button{background:#123c32;color:#fff;border:0;border-radius:8px;padding:12px 16px;font-weight:700;cursor:pointer}}@media print{.acoes{display:none!important}.cabecalho{position:fixed}}'+
                '</style></head><body><div class="acoes"><button onclick="window.print()">Imprimir documento</button></div><header class="cabecalho"><img class="logo" src="/LOGO-CPAM.svg" alt="Logo CPAM"><div class="instituicao"><strong>COMPLEXO PEDIÁTRICO ARLINDA MARQUES</strong><span>CPAM · BLOCO CIRÚRGICO</span></div><img class="logo-sespb" src="/SESPB.png" alt="Logo SESPB"></header>'+
                '<h1>DESCRIÇÃO CIRÚRGICA</h1><p class="subtitulo">Registro assistencial do procedimento cirúrgico</p>'+
                '<section class="paciente"><div class="nome">'+escape(nomePaciente)+'</div><div class="meta">Prontuário Bloco: '+escape(prontuario)+' · Nascimento: '+escape(texto('detalheNascimento'))+' · Nome da mãe: '+escape(texto('detalheMae'))+'</div><div class="meta">CNS: '+escape(texto('detalheCns'))+'</div></section>'+
                '<h2>Identificação do procedimento</h2><div class="grade">'+grade([['Procedimento realizado',procedimento],...campos])+'</div>'+
                '<h2>Equipe cirúrgica</h2><div class="grade">'+grade(equipe)+'</div>'+
                '<h2>Descrição do procedimento, achados operatórios e intercorrências</h2><div class="descricao">'+(r.descricao_cirurgica?escape(r.descricao_cirurgica):'')+'</div>'+
                '<h2>Observações do Bloco</h2><div class="observacao">'+escape(r.observacao_bloco||'Não informado')+'</div>'+
                '<div class="assinatura"><div class="linha"></div><strong>'+escape(texto('detalheMedico'))+'</strong><span>Cirurgião principal · CRM '+escape(texto('detalheCrmCir'))+'</span></div>'+
                '</body></html>';
            const w=window.open('','_blank');if(!w){exibirToast('Permita a abertura de janelas para imprimir a descrição cirúrgica.','erro');return;}
            w.document.open();w.document.write(html);w.document.close();
        }
        function fecharModalDetalhes(){
            const estado=history.state||{};
            if(estado.cpam===true&&typeof estado.rotaAnterior==='string'&&estado.rotaAnterior.startsWith('/')&&estado.rotaAnterior!=='/login'){
                history.back();
                return;
            }
            document.getElementById('secDetalhesCirurgia').classList.add('hidden');
            if(telaAnteriorDetalhes==='cadastroPaciente')document.getElementById('secCadastroPaciente').classList.remove('hidden');
            else if(telaAnteriorDetalhes==='historico')document.getElementById('secHistoricoCirurgias').classList.remove('hidden');
            else document.getElementById('secPacientes').classList.remove('hidden');
            const rotaFallback=telaAnteriorDetalhes==='cadastroPaciente'?'/pacientes':(telaAnteriorDetalhes==='historico'?'/pacientes':'/pesquisar-paciente');
            history.replaceState({rota:rotaFallback,cpam:true,rotaAnterior:null},'',rotaFallback);
            window.scrollTo({top:0,behavior:'auto'});
        }
        function cpamHojeLocalISO(){const d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');}
        function formatarData(d){if(!d)return '-';if(d.includes('/'))return d;const p=d.split('-');return p.length===3?p[2]+'/'+p[1]+'/'+p[0]:d;}
        function idadeNaData(nascimento, referencia){
            const parseData=(valor)=>{
                if(!valor)return null;
                const s=String(valor).trim();let ano,mes,dia,m;
                if((m=s.match(/^(\d{4})-(\d{2})-(\d{2})$/))){ano=+m[1];mes=+m[2];dia=+m[3];}
                else if((m=s.match(/^(\d{2})\/(\d{2})\/(\d{4})$/))){dia=+m[1];mes=+m[2];ano=+m[3];}
                else return null;
                const d=new Date(ano,mes-1,dia);
                return d.getFullYear()===ano&&d.getMonth()===mes-1&&d.getDate()===dia?d:null;
            };
            const nasc=parseData(nascimento),ref=parseData(referencia);
            if(!nasc||!ref||nasc>ref)return null;
            let idade=ref.getFullYear()-nasc.getFullYear();
            if(ref.getMonth()<nasc.getMonth()||(ref.getMonth()===nasc.getMonth()&&ref.getDate()<nasc.getDate()))idade--;
            return idade;
        }
        function calcularIdade(valor){
            if(!valor)return '-';
            const texto=String(valor).trim(),partes=texto.includes('/')?texto.split('/').reverse():texto.split('-');
            if(partes.length!==3)return '-';
            const ano=Number(partes[0]),mes=Number(partes[1]),dia=Number(partes[2]);
            if(!ano||!mes||!dia)return '-';
            const nascimento=new Date(ano,mes-1,dia),hoje=new Date();
            if(nascimento.getFullYear()!==ano||nascimento.getMonth()!==mes-1||nascimento.getDate()!==dia||nascimento>hoje)return '-';
            let idade=hoje.getFullYear()-ano;
            if(hoje.getMonth()<mes-1||(hoje.getMonth()===mes-1&&hoje.getDate()<dia))idade--;
            return idade+' '+(idade===1?'ano':'anos');
        }
        function exibirLoadingGrid(){document.getElementById('gridCirurgias').innerHTML='<tr><td colspan="8" class="p-8 text-center text-slate-400"><i class="fa-solid fa-spinner fa-spin text-2xl text-teal-600 mb-2"></i><p>Carregando registros...</p></td></tr>';}
        function mensagemErroAmigavel(error,contexto){
            const codigo=error?.code||error?.cause?.code||'',texto=String(error?.message||'').toLowerCase();
            if(codigo==='23505'||texto.includes('duplicate key'))return 'Este registro já existe. Confira os dados e tente novamente.';
            if(codigo==='23503')return 'Não foi possível concluir porque um dos registros relacionados não foi encontrado. Atualize a tela e tente novamente.';
            if(codigo==='23502')return 'Há informações obrigatórias que não foram preenchidas. Confira o formulário.';
            if(codigo==='42501'||texto.includes('row-level security')||texto.includes('permission denied'))return 'Seu perfil não possui permissão para realizar esta ação. Se você acredita que deveria ter acesso, entre em contato com a Administração do sistema.';
            if(texto.includes('failed to fetch')||texto.includes('network')||texto.includes('fetch'))return 'Não foi possível conectar ao sistema. Verifique sua internet e tente novamente.';
            if(texto.includes('timeout')||texto.includes('timed out'))return 'O sistema demorou para responder. Aguarde alguns instantes e tente novamente.';
            return contexto||'Não foi possível concluir a operação. Tente novamente. Se o problema persistir, procure o suporte do sistema.';
        }
        function exibirToast(mensagem,tipo){
            const configuracoes={
                sucesso:{icone:'fa-circle-check',classe:'border-emerald-200 bg-emerald-50 text-emerald-950',cor:'text-emerald-700',duracao:4500,role:'status'},
                erro:{icone:'fa-circle-exclamation',classe:'border-rose-200 bg-rose-50 text-rose-950',cor:'text-rose-700',duracao:7000,role:'alert'},
                aviso:{icone:'fa-triangle-exclamation',classe:'border-amber-200 bg-amber-50 text-amber-950',cor:'text-amber-700',duracao:6000,role:'status'},
                info:{icone:'fa-circle-info',classe:'border-sky-200 bg-sky-50 text-sky-950',cor:'text-sky-700',duracao:5500,role:'status'}
            };
            const cfg=configuracoes[configuracoes[tipo]?tipo:'info'],container=document.getElementById('toastContainer');
            if(!container)return;
            const t=document.createElement('div'),i=document.createElement('i'),s=document.createElement('span');
            t.className='pointer-events-auto flex w-full max-w-md items-start gap-3 rounded-xl border px-4 py-3 text-xs font-semibold leading-relaxed shadow-lg '+cfg.classe;
            t.setAttribute('role',cfg.role);t.setAttribute('aria-live',cfg.role==='alert'?'assertive':'polite');
            i.className='fa-solid '+cfg.icone+' mt-0.5 shrink-0 '+cfg.cor;i.setAttribute('aria-hidden','true');
            s.className='min-w-0';s.textContent=String(mensagem||'');t.appendChild(i);t.appendChild(s);
            container.appendChild(t);window.setTimeout(function(){t.remove();},cfg.duracao);
        }
        let dadosRelatorioCancelamentos=null,carregandoCancelamentos=false,paginaAtualCancelamentos=1;let dadosDashboardMensal=null,dashMesSelecionado=new Date(new Date().getFullYear(),new Date().getMonth(),1);
        const TAMANHO_PAGINA_CANCELAMENTOS=50;
        function dataRelatorioParaDate(valor){
            if(!valor)return null;const v=String(valor).trim();let p;
            if(/^\d{4}-\d{2}-\d{2}/.test(v)){p=v.slice(0,10).split('-').map(Number);return new Date(p[0],p[1]-1,p[2]);}
            if(/^\d{2}\/\d{2}\/\d{4}$/.test(v)){p=v.split('/').map(Number);return new Date(p[2],p[1]-1,p[0]);}
            return null;
        }
        function dataRelatorioISO(valor){const d=dataRelatorioParaDate(valor);return d?d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0'):'';}
        async function buscarDadosCancelamentos(){
            if(dadosRelatorioCancelamentos)return dadosRelatorioCancelamentos;
            if(carregandoCancelamentos)throw new Error('Os cancelamentos já estão sendo carregados. Aguarde.');
            carregandoCancelamentos=true;
            try{
                const todos=[];let inicio=0,lote=[];
                do{const {data,error}=await supabaseClient.from('cirurgias').select('Data_da_Cirurgia,Nome_Paciente,Especialidade,Situaçao,Mot_Cancelam,id_cancelamento,responsabilidade_cancelamento,cancelamentos(motivo,tipo)').eq('Situaçao','CANCELADA').order('Identificação',{ascending:true}).range(inicio,inicio+999);if(error)throw error;lote=data||[];todos.push(...lote);inicio+=lote.length;}while(lote.length===1000);
                dadosRelatorioCancelamentos=todos;return todos;
            }finally{carregandoCancelamentos=false;}
        }
        async function carregarCancelamentos(forcar){
            cpamLoadingAtualizar(12,'Consultando cancelamentos','Buscando cirurgias canceladas');
            const corpo=document.getElementById('gridCancelamentos');if(!corpo)return;
            corpo.innerHTML='<tr><td colspan="5" class="p-5 text-center text-slate-400"><i class="fa-solid fa-spinner fa-spin mr-2"></i>Carregando cancelamentos...</td></tr>';
            try{if(forcar)dadosRelatorioCancelamentos=null;await buscarDadosCancelamentos();cpamLoadingAtualizar(82,'Organizando cancelamentos','Aplicando filtros e calculando indicadores');paginaAtualCancelamentos=1;renderizarCancelamentos();cpamLoadingAtualizar(95,'Cancelamentos prontos','Listagem atualizada');}
            catch(error){corpo.innerHTML='<tr><td colspan="5" class="p-5 text-center text-rose-600"></td></tr>';corpo.querySelector('td').textContent='Não foi possível carregar os cancelamentos: '+error.message;}
        }
        function obterCancelamentosFiltrados(){
            const dados=dadosRelatorioCancelamentos||[],inicio=document.getElementById('filtroCancelInicio').value,fim=document.getElementById('filtroCancelFim').value,resp=document.getElementById('filtroCancelResp').value,busca=document.getElementById('filtroCancelBusca').value.trim().toLocaleLowerCase('pt-BR');
            return dados.filter(function(r){
                const iso=dataRelatorioISO(r.Data_da_Cirurgia);if(inicio&&(!iso||iso<inicio))return false;if(fim&&(!iso||iso>fim))return false;
                const responsabilidade=r.responsabilidade_cancelamento||'SEM';if(resp&&responsabilidade!==resp)return false;
                const motivo=(r.cancelamentos&&r.cancelamentos.motivo)||r.Mot_Cancelam||'Não informado';
                return !busca||[r.Nome_Paciente,motivo,r.Especialidade].some(function(x){return String(x||'').toLocaleLowerCase('pt-BR').includes(busca);});
            }).sort(function(a,b){return (dataRelatorioISO(b.Data_da_Cirurgia)||'').localeCompare(dataRelatorioISO(a.Data_da_Cirurgia)||'');});
        }
        function renderizarCancelamentos(){
            const corpo=document.getElementById('gridCancelamentos');if(!corpo)return;
            if(!dadosRelatorioCancelamentos){corpo.innerHTML='<tr><td colspan="5" class="p-5 text-center text-slate-400">Os dados ainda não foram carregados.</td></tr>';return;}
            const lista=obterCancelamentosFiltrados(),total=lista.length,ini=(paginaAtualCancelamentos-1)*TAMANHO_PAGINA_CANCELAMENTOS,visiveis=lista.slice(ini,ini+TAMANHO_PAGINA_CANCELAMENTOS);
            document.getElementById('cancelTotal').textContent=total.toLocaleString('pt-BR');
            document.getElementById('cancelPaciente').textContent=lista.filter(r=>r.responsabilidade_cancelamento==='PACIENTE').length.toLocaleString('pt-BR');
            document.getElementById('cancelExtra').textContent=lista.filter(r=>r.responsabilidade_cancelamento==='EXTRA-PACIENTE').length.toLocaleString('pt-BR');
            document.getElementById('cancelSemResp').textContent=lista.filter(r=>!r.responsabilidade_cancelamento).length.toLocaleString('pt-BR');
            corpo.innerHTML=visiveis.map(function(r){
                const motivo=(r.cancelamentos&&r.cancelamentos.motivo)||r.Mot_Cancelam||'Não informado',resp=r.responsabilidade_cancelamento||'Não informada';
                const classe=resp==='PACIENTE'?'bg-amber-50 text-amber-800':resp==='EXTRA-PACIENTE'?'bg-teal-50 text-teal-800':'bg-slate-100 text-slate-600';
                return '<tr><td class="whitespace-nowrap p-3">'+escaparHtml(r.Data_da_Cirurgia||'—')+'</td><td class="p-3 font-semibold">'+escaparHtml(r.Nome_Paciente||'Não informado')+'</td><td class="p-3">'+escaparHtml(r.Especialidade||'—')+'</td><td class="p-3">'+escaparHtml(motivo)+'</td><td class="p-3"><span class="rounded-full px-2 py-1 text-[10px] font-bold '+classe+'">'+escaparHtml(resp)+'</span></td></tr>';
            }).join('')||'<tr><td colspan="5" class="p-5 text-center text-slate-400">Nenhum cancelamento encontrado para os filtros selecionados.</td></tr>';
            document.getElementById('lblCancelamentos').textContent='Exibindo '+(total?ini+1:0)+'–'+Math.min(ini+TAMANHO_PAGINA_CANCELAMENTOS,total)+' de '+total.toLocaleString('pt-BR');
            document.getElementById('paginaCancelamentosLabel').textContent='Página '+paginaAtualCancelamentos+' / '+Math.max(1,Math.ceil(total/TAMANHO_PAGINA_CANCELAMENTOS));
        }
        function paginaCancelamentos(delta){const total=obterCancelamentosFiltrados().length;paginaAtualCancelamentos=Math.max(1,Math.min(Math.ceil(total/TAMANHO_PAGINA_CANCELAMENTOS)||1,paginaAtualCancelamentos+delta));renderizarCancelamentos();}
        function normalizarIndicadorCPAM(valor){
            return String(valor||'').normalize('NFD').replace(/\p{M}/gu,'').toUpperCase().replace(/\s+/g,' ').trim();
        }
        function dashMesChave(data){return data.getFullYear()+'-'+String(data.getMonth()+1).padStart(2,'0');}
        function dashMesRotulo(data){return data.toLocaleDateString('pt-BR',{month:'long',year:'numeric'});}
        function dashAtualizarNavegacao(){
            const label=document.getElementById('dashMesLabel'),anterior=document.getElementById('dashMesAnterior'),seguinte=document.getElementById('dashMesSeguinte');
            if(label)label.textContent=dashMesRotulo(dashMesSelecionado);
            if(anterior)anterior.disabled=dashMesChave(dashMesSelecionado)<='2025-01';
            if(seguinte)seguinte.disabled=dashMesChave(dashMesSelecionado)>=dashMesChave(new Date(new Date().getFullYear(),new Date().getMonth(),1));
            if(anterior)anterior.classList.toggle('opacity-40',anterior.disabled);
            if(seguinte)seguinte.classList.toggle('opacity-40',seguinte.disabled);
        }
        async function buscarDadosDashboardMensal(forcar){
            const chave=dashMesChave(dashMesSelecionado);
            if(!forcar&&dadosDashboardMensal?.chave===chave)return dadosDashboardMensal.registros;
            const ano=dashMesSelecionado.getFullYear(),mes=dashMesSelecionado.getMonth()+1;
            const inicio=ano+'-'+String(mes).padStart(2,'0')+'-01';
            const proximoData=new Date(ano,mes,1),fim=proximoData.getFullYear()+'-'+String(proximoData.getMonth()+1).padStart(2,'0')+'-01';
            const diasBR=Array.from({length:new Date(ano,mes,0).getDate()},(_,i)=>String(i+1).padStart(2,'0')+'/'+String(mes).padStart(2,'0')+'/'+ano);
            const campos='id,Data_da_Cirurgia,Situaçao,Carater_Atendimento,Especialidade,Mot_Cancelam,id_cancelamento,responsabilidade_cancelamento,cancelamentos(motivo,tipo)';
            cpamLoadingAtualizar(18,'Consultando o mês','Buscando somente os registros da competência selecionada');
            const [iso,br]=await Promise.all([
                supabaseClient.from('cirurgias').select(campos).gte('Data_da_Cirurgia',inicio).lt('Data_da_Cirurgia',fim).limit(1000),
                supabaseClient.from('cirurgias').select(campos).in('Data_da_Cirurgia',diasBR).limit(1000)
            ]);
            if(iso.error)throw iso.error;if(br.error)throw br.error;
            const unicos=new Map();
            [...(iso.data||[]),...(br.data||[])].forEach((r,i)=>{
                const data=dataRelatorioISO(r.Data_da_Cirurgia);
                if(!data||data.slice(0,7)!==chave||data<'2025-01-01')return;
                unicos.set(String(r.id||[r.Data_da_Cirurgia,r.Nome_Paciente,i].join('|')),r);
            });
            const registros=[...unicos.values()];
            dadosDashboardMensal={chave,registros};
            return registros;
        }
        async function carregarDashboard(forcar){
            try{
                dashAtualizarNavegacao();
                document.getElementById('dashFonteInfo').textContent='Carregando os dados do mês...';
                await buscarDadosDashboardMensal(!!forcar);
                renderizarDashboard();
            }catch(error){
                console.error('Dashboard mensal:',error);
                document.getElementById('dashFonteInfo').textContent='Não foi possível carregar este mês: '+(error.message||'erro inesperado');
            }
        }
        function mudarMesDashboard(delta){
            const proximo=new Date(dashMesSelecionado.getFullYear(),dashMesSelecionado.getMonth()+Number(delta),1);
            if(dashMesChave(proximo)<'2025-01'||proximo>new Date(new Date().getFullYear(),new Date().getMonth(),1))return;
            dashMesSelecionado=proximo;
            dashAtualizarNavegacao();
            carregarDashboard(false);
        }
        function desenharBarras(id,itens,cor){
            const el=document.getElementById(id);if(!el)return;const max=Math.max(1,...itens.map(x=>x.valor));
            el.innerHTML=itens.length?itens.map(function(x){const pct=Math.max(0,x.valor/max*100);return '<div><div class="mb-1 flex items-center justify-between gap-3 text-xs"><span class="truncate text-slate-600">'+escaparHtml(x.nome)+'</span><strong class="shrink-0 text-slate-700">'+x.valor.toLocaleString('pt-BR')+'</strong></div><div class="h-2.5 overflow-hidden rounded-full bg-slate-100"><div class="h-full rounded-full '+cor+'" style="width:'+pct.toFixed(1)+'%"></div></div></div>';}).join(''):'<p class="text-xs text-slate-400">Sem dados para o mês.</p>';
        }
        function renderizarDashboard(){
            const cache=dadosDashboardMensal;if(!cache||cache.chave!==dashMesChave(dashMesSelecionado))return;
            const lista=cache.registros,total=lista.length;
            const realizadas=lista.filter(r=>normalizarIndicadorCPAM(r.Situaçao)==='REALIZADA').length;
            const canceladas=lista.filter(r=>normalizarIndicadorCPAM(r.Situaçao)==='CANCELADA').length;
            const outras=total-realizadas-canceladas;
            document.getElementById('dashCirTotal').textContent=total.toLocaleString('pt-BR');
            document.getElementById('dashCirRealizadas').textContent=realizadas.toLocaleString('pt-BR');
            document.getElementById('dashCirCanceladas').textContent=canceladas.toLocaleString('pt-BR');
            document.getElementById('dashCirOutras').textContent=outras.toLocaleString('pt-BR');
            const carater={ELETIVA:0,URGÊNCIA:0,EMERGÊNCIA:0,'NÃO CLASSIFICADO':0};
            lista.forEach(r=>{
                const v=normalizarIndicadorCPAM(r.Carater_Atendimento);
                if(v.includes('EMERGEN'))carater['EMERGÊNCIA']++;
                else if(v.includes('URG'))carater['URGÊNCIA']++;
                else if(v.includes('ELET'))carater.ELETIVA++;
                else carater['NÃO CLASSIFICADO']++;
            });
            desenharBarras('graficoCarater',Object.entries(carater).map(([nome,valor])=>({nome,valor})).filter(x=>x.valor>0),'bg-teal-600');
            const especialidades={};
            lista.forEach(r=>{
                let nome=normalizarIndicadorCPAM(r.Especialidade)||'NÃO INFORMADA';
                if(['GERAL','CIRURGIA GERAL'].includes(nome))nome='CIRURGIA GERAL';
                if(['PLASTICA','CIRURGIA PLASTICA'].includes(nome))nome='CIRURGIA PLÁSTICA';
                if(['ODONTOLOGIA','ODONTOLOGIA / BUCOMAXILO','ODONTOLOGIA BUCOMAXILO'].includes(nome))nome='ODONTOLOGIA / BUCOMAXILO';
                especialidades[nome]=(especialidades[nome]||0)+1;
            });
            desenharBarras('graficoEspecialidades',Object.entries(especialidades).map(([nome,valor])=>({nome,valor})).sort((a,b)=>b.valor-a.valor),'bg-sky-600');
            const motivos={};
            lista.filter(r=>normalizarIndicadorCPAM(r.Situaçao)==='CANCELADA').forEach(r=>{
                const nome=(r.cancelamentos&&r.cancelamentos.motivo)||r.Mot_Cancelam||'Não informado';
                const chave=String(nome).trim()||'Não informado';motivos[chave]=(motivos[chave]||0)+1;
            });
            desenharBarras('graficoMotivos',Object.entries(motivos).map(([nome,valor])=>({nome,valor})).sort((a,b)=>b.valor-a.valor).slice(0,10),'bg-rose-500');
            document.getElementById('dashFonteInfo').textContent='Fonte: '+total.toLocaleString('pt-BR')+' cirurgias registradas em '+dashMesRotulo(dashMesSelecionado)+'. Consulta limitada à competência selecionada; sem alteração nos registros.';
            dashAtualizarNavegacao();
        }
        function alternarMenuLateral(){
            const menu=document.getElementById('menuLateral'),backdrop=document.getElementById('sidebarBackdrop');
            const abrir=menu.classList.contains('-translate-x-full');menu.classList.toggle('-translate-x-full',!abrir);menu.classList.toggle('translate-x-0',abrir);backdrop.classList.toggle('hidden',!abrir);
        }
        function fecharMenuLateral(){const menu=document.getElementById('menuLateral');menu.classList.add('-translate-x-full');menu.classList.remove('translate-x-0');document.getElementById('sidebarBackdrop').classList.add('hidden');}
        function alternarLarguraSidebar(){const menu=document.getElementById('menuLateral');menu.classList.toggle('sidebar-recolhida');const icone=document.getElementById('iconeLarguraSidebar');if(icone)icone.className=menu.classList.contains('sidebar-recolhida')?'fa-solid fa-angles-right':'fa-solid fa-angles-left';}
        function alternarVisibilidadeSidebar(){document.getElementById('menuLateral').classList.toggle('sidebar-oculta');}
        function alternarSidebarPeloLogo(){if(window.matchMedia('(min-width: 1024px)').matches){alternarVisibilidadeSidebar();}else{alternarMenuLateral();}}
        function atualizarRotaPaciente(codigoPaciente){
            definirRota(codigoPaciente?'/pacientes/'+encodeURIComponent(codigoPaciente)+'/editar':'/pacientes/novo',false);
        }
        function obterRotaPaciente(){
            const caminho=caminhoAtual();
            if(caminho==='/pacientes/novo')return {tipo:'novo',id:null};
            const historicoPorId=caminho.match(/^\/pacientes\/id\/([^/]+)$/);
            if(historicoPorId)return {tipo:'historico-id',id:decodeURIComponent(historicoPorId[1])};
            const edicao=caminho.match(/^\/pacientes\/([^/]+)\/editar$/);
            if(edicao)return {tipo:'editar',id:decodeURIComponent(edicao[1])};
            const historico=caminho.match(/^\/(?:pacientes|prontuariopacientes)\/([^/]+)$/);
            if(historico&&historico[1]!=='novo')return {tipo:'historico',id:decodeURIComponent(historico[1])};
            if(location.hash.startsWith('#/pacientes/novo')){
                const parametros=new URLSearchParams(location.hash.split('?')[1]||'');
                return {tipo:parametros.get('id')?'editar':'novo',id:parametros.get('id')||null,legado:true};
            }
            return null;
        }
        function caminhoAtual(){const caminho=location.pathname||'/';return caminho.length>1&&caminho.endsWith('/')?caminho.slice(0,-1):caminho;}
        function abrirRotaAcessoRapido(event,destino,rota){
            if(event){event.preventDefault();event.stopPropagation();}
            if(!perfilAtual){definirRota('/login',true);mostrarLogin(false);return;}
            navegarSistema(destino,false);
            const rotaFinal=rota||'/inicio';
            if(caminhoAtual()!==rotaFinal){history.pushState({rota:rotaFinal},'',rotaFinal);}
            const inicio=document.getElementById('secInicio');
            if(inicio){inicio.classList.add('hidden');inicio.style.setProperty('display','none','important');}
        }
        function definirRota(caminho,substituir){
            const destino=caminho==='/'?'/login':caminho;
            if(caminhoAtual()===destino)return;
            const rotaAnterior=(!substituir&&caminhoAtual().startsWith('/')&&caminhoAtual()!=='/login')?caminhoAtual():(history.state?.rotaAnterior||null);
            const metodo=substituir?'replaceState':'pushState';
            history[metodo]({rota:destino,cpam:true,rotaAnterior},'',destino);
        }
        window.cpamAbrirOdontologiaPaciente=()=>{
            const paciente=pacienteHistoricoAtual;
            if(!paciente?.id){exibirToast('Abra primeiro o prontuário de um paciente.','aviso');return;}
            const destino='/pacientes/id/'+encodeURIComponent(paciente.id)+'/odontologia';
            definirRota(destino,false);resolverRotaAtual();
        };
        window.cpamAbrirLaudoApacPaciente=()=>{
            const paciente=pacienteHistoricoAtual||window.cpamApacPacienteAtual;
            if(!paciente?.id){exibirToast('Abra primeiro o prontuário de um paciente.','aviso');return;}
            window.cpamApacPacienteAtual=paciente;
            const destino='/pacientes/id/'+encodeURIComponent(paciente.id)+'/laudo-apac';
            definirRota(destino,false);resolverRotaAtual();
        };
        window.cpamApacVoltarRotaPaciente=()=>{
            const paciente=pacienteHistoricoAtual||window.cpamApacPacienteAtual;
            if(!paciente?.id){window.location.replace('/pesquisar-paciente');return;}
            // Retorno determinístico: encerra a rota APAC com navegação real.
            // Isso impede que o roteador atual ou uma tarefa assíncrona antiga reative o laudo.
            try{sessionStorage.removeItem('cpam_prontuario_aba_'+paciente.id);}catch(_){}
            window.__cpamApacRouteRequestId=(Number(window.__cpamApacRouteRequestId)||0)+1;
            window.cpamApacModoRotaPaciente=false;
            window.location.replace('/pacientes/id/'+encodeURIComponent(paciente.id));
        };
        function resolverRotaAtual(){
            const caminho=caminhoAtual();
            if(!/^\/pacientes\/id\/[^/]+\/odontologia(?:\/imprimir\/[^/]+)?$/.test(caminho))document.getElementById('secOdontologia')?.classList.add('hidden');
            // Qualquer navegação para fora da rota APAC invalida carregamentos pendentes,
            // inclusive quando a saída ocorre pelo botão Voltar do navegador.
            if(!/^\/pacientes\/id\/[^/]+\/laudo-apac$/.test(caminho)){
                // Ao sair do APAC pelo histórico do navegador, aplicar a mesma limpeza
                // do botão "Voltar ao prontuário" antes de restaurar a aba do paciente.
                if(window.cpamApacModoRotaPaciente){
                    const pacienteApacId=window.cpamApacPacienteAtual?.id||pacienteHistoricoAtual?.id;
                    if(pacienteApacId){
                        try{sessionStorage.removeItem('cpam_prontuario_aba_'+pacienteApacId);}catch(_){}
                    }
                }
                window.__cpamApacRouteRequestId=(Number(window.__cpamApacRouteRequestId)||0)+1;
                window.cpamApacModoRotaPaciente=false;
            }
            if(caminho==='/cadastro'){
                if(perfilAtual){definirRota('/inicio',true);navegarSistema('inicio',false);}
                else mostrarCadastro(false);
                return;
            }
            if(caminho==='/cadastro/confirmado'){
                if(perfilAtual){definirRota('/inicio',true);navegarSistema('inicio',false);}
                else mostrarCadastroConcluido('', '', false);
                return;
            }
            // Em qualquer rota interna diferente da página inicial, o Acesso Rápido deve ficar oculto.
            if(perfilAtual && caminho!=='/' && caminho!=='/login' && caminho!=='/inicio'){
                const inicio=document.getElementById('secInicio');
                if(inicio){inicio.classList.add('hidden');inicio.style.setProperty('display','none','important');}
            }
            if(caminho==='/pacientes-agendados-hoje'){if(!perfilAtual){definirRota('/login',true);mostrarLogin(false);return;}navegarSistema('pacientesAgendadosHoje',false);return;}
            if(caminho==='/pendencias-bloco'){if(!perfilAtual){definirRota('/login',true);mostrarLogin(false);return;}navegarSistema('pendenciasBloco',false);return;}
            if(caminho==='/controle-biopsias'){if(!perfilAtual){definirRota('/login',true);mostrarLogin(false);return;}navegarSistema('controleBiopsias',false);return;}
            if(caminho==='/uti'){if(!perfilAtual){definirRota('/login',true);mostrarLogin(false);return;}navegarSistema('uti',false);return;}
            if(caminho==='/mapa-cirurgico'){if(!perfilAtual){definirRota('/login',true);mostrarLogin(false);return;}navegarSistema('mapaCirurgico',false);return;}
             if(caminho==='/pacientes-regulados'){if(!perfilAtual){definirRota('/login',true);mostrarLogin(false);return;}navegarSistema('pacientesRegulados',false);return;}
            if(caminho==='/pesquisar-paciente'){if(!perfilAtual){definirRota('/login',true);mostrarLogin(false);return;}navegarSistema('pesquisa',false);return;}
            if(caminho==='/usuarios'||caminho==='/usuarios/novo'){if(!perfilAtual){definirRota('/login',true);mostrarLogin(false);return;}if(perfilAtual.role!=='administrador'){definirRota('/inicio',true);navegarSistema('inicio',false);return;}navegarSistema(caminho==='/usuarios/novo'?'novoUsuarioAdmin':'usuarios',false);return;}
            if(caminho==='/login'||caminho==='/'){
                if(perfilAtual){definirRota('/inicio',true);navegarSistema('inicio',false);}
                else mostrarLogin(false);
                return;
            }
            const rotaNovaUrgencia=caminho.match(new RegExp('^/pacientes/id/([^/]+)/cirurgias/nova-urgencia$'));
            if(rotaNovaUrgencia){
                if(!perfilAtual){definirRota('/login',true);mostrarLogin(false);return;}
                void pacientesHojeRestaurarRotaNovaUrgencia(decodeURIComponent(rotaNovaUrgencia[1]));
                return;
            }
            if(caminho==='/pacientes/novo/cirurgia-urgencia'){
                if(!perfilAtual){definirRota('/login',true);mostrarLogin(false);return;}
                void pacientesHojeAbrirCadastroUrgenciaPelaRota();
                return;
            }
            const rotaOdontologiaPaciente=caminho.match(/^\/pacientes\/id\/([^/]+)\/odontologia(?:\/imprimir\/([^/]+))?$/);
            if(rotaOdontologiaPaciente){
                if(!perfilAtual){definirRota('/login',true);mostrarLogin(false);return;}
                const requisicaoOdonto=window.__cpamOdontoRouteRequestId=(Number(window.__cpamOdontoRouteRequestId)||0)+1;
                const odontoRotaAindaAtiva=()=>window.__cpamOdontoRouteRequestId===requisicaoOdonto&&caminhoAtual()===caminho;
                void (async function(){
                    try{
                        const pacienteId=decodeURIComponent(rotaOdontologiaPaciente[1]);
                        const registroId=rotaOdontologiaPaciente[2]?decodeURIComponent(rotaOdontologiaPaciente[2]):null;
                        let paciente=pacienteHistoricoAtual;
                        if(!paciente||String(paciente.id)!==String(pacienteId)){
                            const consulta=await supabaseClient.from('pacientes').select(CAMPOS_PACIENTE_MODAL).eq('id',pacienteId).single();
                            if(consulta.error||!consulta.data)throw consulta.error||new Error('Paciente não encontrado.');
                            paciente=consulta.data;
                        }
                        if(!odontoRotaAindaAtiva())return;
                        pacienteHistoricoAtual=paciente;window.cpamApacPacienteAtual=paciente;
                        ['secInicio','secVinculosProfissionais','secFormulario','secProfissionais','secCadastroProfissional','secCadastroCirurgia','secConfirmacaoCirurgia','secDetalhesCirurgia','secPacientes','secHistoricoCirurgias','secCadastroPaciente','secAdmin','secAuditoria','secCancelamentos','secDashboards','secAgendamentosEletivos','secAgendaProcedimentos','secRegularCirurgia','secPacientesRegulados','secPacientesAgendadosHoje','secPendenciasBloco','secMapaCirurgico','secUTI','secGastro','secControleBiopsias','secLaudoApac','secOdontologia'].forEach(id=>{const el=document.getElementById(id);if(el){el.classList.add('hidden');el.style.setProperty('display','none','important');}});
                        await cpamCarregarModulosClinicos();
                        if(!odontoRotaAindaAtiva())return;
                        if(typeof window.cpamOdontologiaAbrir!=='function')throw new Error('O módulo de Odontologia não foi carregado.');
                        window.cpamOdontologiaAbrir(paciente,registroId,!!registroId);
                    }catch(error){
                        if(!odontoRotaAindaAtiva())return;
                        console.error('Falha ao abrir a rota de Odontologia:',error);
                        exibirToast('Não foi possível abrir a Odontologia: '+(error.message||'verifique os dados e tente novamente.'),'erro');
                    }
                })();return;
            }
            const rotaLaudoApacPaciente=caminho.match(/^\/pacientes\/id\/([^/]+)\/laudo-apac$/);
            if(rotaLaudoApacPaciente){
                if(!perfilAtual){definirRota('/login',true);mostrarLogin(false);return;}
                const requisicaoApacRota=window.__cpamApacRouteRequestId=(Number(window.__cpamApacRouteRequestId)||0)+1;
                const apacRotaAindaAtiva=()=>window.__cpamApacRouteRequestId===requisicaoApacRota&&caminhoAtual()===caminho;
                void (async function(){
                    try{
                        const pacienteId=decodeURIComponent(rotaLaudoApacPaciente[1]);
                        let paciente=pacienteHistoricoAtual;
                        if(!paciente||String(paciente.id)!==String(pacienteId)){
                            const consulta=await supabaseClient.from('pacientes').select(CAMPOS_PACIENTE_MODAL).eq('id',pacienteId).single();
                            if(consulta.error||!consulta.data)throw consulta.error||new Error('Paciente não encontrado.');
                            paciente=consulta.data;
                        }
                        if(!apacRotaAindaAtiva())return;
                        pacienteHistoricoAtual=paciente;window.cpamApacPacienteAtual=paciente;
                        window.cpamApacModoCirurgia=false;window.cpamApacModoRotaPaciente=true;window.cpamApacCirurgiaAtual=null;
                        ['secInicio','secVinculosProfissionais','secFormulario','secProfissionais','secCadastroProfissional','secCadastroCirurgia','secConfirmacaoCirurgia','secDetalhesCirurgia','secPacientes','secHistoricoCirurgias','secCadastroPaciente','secAdmin','secAuditoria','secCancelamentos','secDashboards','secAgendamentosEletivos','secAgendaProcedimentos','secRegularCirurgia','secPacientesRegulados','secPacientesAgendadosHoje','secPendenciasBloco','secMapaCirurgico','secUTI','secGastro','secControleBiopsias','secOdontologia'].forEach(id=>{const el=document.getElementById(id);if(el){el.classList.add('hidden');el.style.setProperty('display','none','important');}});
                        const tela=document.getElementById('secLaudoApac');if(!tela)throw new Error('A tela própria do Laudo APAC não foi encontrada.');tela.classList.remove('hidden');tela.style.setProperty('display','block','important');
                        const titulo=document.getElementById('secLaudoApacTitulo'),subtitulo=document.getElementById('secLaudoApacSubtitulo');
                        if(titulo)titulo.textContent='Laudo APAC';if(subtitulo)subtitulo.textContent=(paciente.nome_paciente||'Paciente')+' · Prontuário '+String(paciente.codigo_paciente||'—');
                        const alvo=document.getElementById('cpamApacConteudo');if(alvo)alvo.innerHTML='<div class="cpam-aih-loading">Abrindo o módulo Laudo APAC...</div>';
                        if(!document.querySelector('link[data-cpam-apac-route-style="1"]'))await new Promise((resolve,reject)=>{
                            const link=document.createElement('link');link.rel='stylesheet';link.href='/laudo-apac.css?v=20261222-rota-paciente-1';link.dataset.cpamApacRouteStyle='1';
                            const timer=setTimeout(()=>{link.remove();reject(new Error('Tempo esgotado ao carregar o estilo do Laudo APAC.'));},10000);
                            link.onload=()=>{clearTimeout(timer);resolve();};link.onerror=()=>{clearTimeout(timer);link.remove();reject(new Error('Não foi possível carregar o estilo do Laudo APAC.'));};document.head.appendChild(link);
                        });
                        if(!apacRotaAindaAtiva())return;
                        if(typeof window.cpamLaudoApacAbrir!=='function')await new Promise((resolve,reject)=>{
                            const script=document.createElement('script');script.src='/laudo-apac.js?v=20261222-rota-paciente-2';script.async=true;script.dataset.cpamApacRouteModule='1';
                            const timer=setTimeout(()=>{script.remove();reject(new Error('Tempo esgotado ao carregar o módulo Laudo APAC.'));},15000);
                            script.onload=()=>{clearTimeout(timer);if(typeof window.cpamLaudoApacAbrir!=='function'){reject(new Error('O módulo foi baixado, mas não registrou sua função de abertura.'));return;}resolve();};
                            script.onerror=()=>{clearTimeout(timer);script.remove();reject(new Error('Não foi possível baixar o módulo Laudo APAC.'));};document.body.appendChild(script);
                        });
                        if(!apacRotaAindaAtiva())return;
                        await window.cpamLaudoApacAbrir();
                        // A abertura do módulo também é assíncrona: se o usuário saiu enquanto ela executava,
                        // neutraliza qualquer renderização tardia do APAC.
                        if(!apacRotaAindaAtiva()){
                            window.cpamApacModoRotaPaciente=false;
                            const telaApac=document.getElementById('secLaudoApac');if(telaApac){telaApac.classList.add('hidden');telaApac.style.setProperty('display','none','important');}
                            const conteudoApac=document.getElementById('cpamApacConteudo');if(conteudoApac)conteudoApac.replaceChildren();
                        }
                    }catch(error){
                        if(!apacRotaAindaAtiva())return;
                        console.error('Falha ao abrir a rota própria do Laudo APAC:',error);
                        const alvo=document.getElementById('cpamApacConteudo');
                        if(alvo)alvo.innerHTML='<div class="cpam-aih-error"><strong>Não foi possível abrir o Laudo APAC.</strong><p>'+escaparHtml(error.message||'Falha ao inicializar o módulo.')+'</p><button type="button" class="cpam-aih-secondary" onclick="resolverRotaAtual()">Tentar novamente</button></div>';
                        else exibirToast(mensagemErroAmigavel(error,'Não foi possível abrir o Laudo APAC.'),'erro');
                    }
                })();return;
            }
            if(caminho==='/pacientes'||caminho.startsWith('/pacientes/')||caminho.startsWith('/prontuariopacientes/')){
                if(!perfilAtual){definirRota('/login',true);mostrarLogin(false);return;}
                if(!cpamTemModulo('pesquisa')){definirRota('/inicio',true);navegarSistema('inicio',false);return;}
                const rota=obterRotaPaciente();
                if(!rota){navegarSistema('pesquisa',false);return;}
                if(rota.tipo==='novo'){const telaCadastro=document.getElementById('secCadastroPaciente');if(telaCadastro){telaCadastro.classList.remove('hidden');telaCadastro.style.removeProperty('display');}void abrirCadastroPaciente(null,false);return;}
                if(rota.legado){const telaCadastro=document.getElementById('secCadastroPaciente');if(telaCadastro){telaCadastro.classList.remove('hidden');telaCadastro.style.removeProperty('display');}void abrirCadastroPaciente(rota.id,true);return;}
                // A rota do paciente deve ser restaurada isoladamente: nenhuma outra tela,
                // inclusive o Acesso Rápido, pode permanecer visível após um F5.
                ['secInicio','secVinculosProfissionais','secFormulario','secProfissionais','secCadastroProfissional','secCadastroCirurgia','secConfirmacaoCirurgia','secDetalhesCirurgia','secLaudoApac','secPacientes','secHistoricoCirurgias','secCadastroPaciente','secAdmin','secAdminCriarUsuario','secAuditoria','secCancelamentos','secDashboards','secAgendamentosEletivos','secAgendaProcedimentos','secRegularCirurgia','secPacientesRegulados','secPacientesAgendadosHoje','secPendenciasBloco','secMapaCirurgico','secUTI','secGastro','secControleBiopsias'].forEach(id=>{
                    const tela=document.getElementById(id);if(tela){tela.classList.add('hidden');if(id==='secLaudoApac')tela.style.setProperty('display','none','important');}
                });
                const inicio=document.getElementById('secInicio');if(inicio)inicio.style.setProperty('display','none','important');
                void (async function(){
                    try{
                        let pacienteEncontrado=null,erroBusca=null;
                        if(rota.tipo==='historico-id'){
                            // Rota canônica: restaura exatamente o mesmo registro pelo UUID,
                            // sem depender do código numérico exibido ao usuário.
                            const consulta=await supabaseClient.from('pacientes').select('id,codigo_paciente').eq('id',rota.id).maybeSingle();
                            if(consulta.error)erroBusca=consulta.error;
                            else pacienteEncontrado=consulta.data;
                        }else{
                            // Compatibilidade com URLs antigas que ainda usam o código do paciente.
                            const codigoBruto=String(rota.id??'').trim();
                            const codigoSemZeros=codigoBruto.replace(/^0+(?=[0-9])/,'');
                            const codigos=[...new Set([codigoBruto,codigoBruto.padStart(7,'0'),codigoSemZeros,codigoSemZeros.padStart(7,'0')].filter(Boolean))];
                            for(const codigo of codigos){
                                const consulta=await supabaseClient.from('pacientes').select('id,codigo_paciente').eq('codigo_paciente',codigo).maybeSingle();
                                if(consulta.error){erroBusca=consulta.error;continue;}
                                if(consulta.data){pacienteEncontrado=consulta.data;break;}
                            }
                        }
                        if(caminhoAtual()!==caminho)return;
                        if(!pacienteEncontrado)throw erroBusca||new Error('Paciente não encontrado para a identificação informada na URL.');
                        if(rota.tipo==='editar'){const telaCadastro=document.getElementById('secCadastroPaciente');if(telaCadastro){telaCadastro.classList.remove('hidden');telaCadastro.style.removeProperty('display');}await abrirCadastroPaciente(pacienteEncontrado.id,false);}
                        else{const telaProntuario=document.getElementById('secHistoricoCirurgias');if(telaProntuario){telaProntuario.classList.remove('hidden');telaProntuario.style.removeProperty('display');}await abrirHistoricoPaciente(pacienteEncontrado.id,false);}
                    }catch(error){if(caminhoAtual()!==caminho)return;console.error('Falha ao restaurar a rota do prontuário:',error);exibirToast(mensagemErroAmigavel(error,'Não foi possível restaurar o prontuário deste paciente. Tente novamente.'),'erro');definirRota('/pacientes',true);navegarSistema('pesquisa',false);}
                })();
                return;
            }
            if(caminho.startsWith('/cirurgias/agendamento/')||caminho.startsWith('/pendenciarespostabloco/')){
                ['secInicio','secAdminCriarUsuario','secVinculosProfissionais','secFormulario','secProfissionais','secCadastroProfissional','secCadastroCirurgia','secDetalhesCirurgia','secPacientes','secHistoricoCirurgias','secCadastroPaciente','secAdmin','secAuditoria','secCancelamentos','secDashboards','secAgendamentosEletivos','secAgendaProcedimentos','secRegularCirurgia','secPacientesRegulados','secPendenciasBloco','secPacientesAgendadosHoje','secMapaCirurgico','secGastro'].forEach(id=>{const el=document.getElementById(id);if(el){el.classList.add('hidden');el.style.setProperty('display','none','important');}});
                const idAgendamento=decodeURIComponent(caminho.startsWith('/pendenciarespostabloco/')?caminho.split('/')[2]||'':caminho.split('/')[3]||'');
                if(!perfilAtual||!['administrador','bloco'].includes(perfilAtual.role)){definirRota('/agendamentos-eletivos',true);navegarSistema('agendamentos',false);return;}
                void (async function(){try{
                    const {data:registro,error}=await supabaseClient.from('agendamentos_eletivos').select('*').eq('id',idAgendamento).single();
                    if(error||!registro)throw error||new Error('Solicitação não encontrada.');
                    if(registro.situacao!=='aguardando_bloco'||registro.cirurgia_id)throw new Error('Esta solicitação já foi respondida ou não está mais disponível.');
                    const {data:paciente,error:erroPaciente}=await supabaseClient.from('pacientes').select('id,nome_paciente,data_nascimento,codigo_paciente,cns,cpf,nome_mae,numero_cadastro_ambulatorio,telefone,municipio,endereco,bairro,cep,numero,sexo').eq('id',registro.paciente_id).single();
                    if(erroPaciente||!paciente)throw erroPaciente||new Error('Paciente não encontrado.');
                    agendaEletivaRegistros=[registro];agendaEletivaPacientes={[paciente.id]:paciente};agendaEletivaProfissionais={};
                    if(registro.profissional_responsavel_id){const prof=await supabaseClient.from('profissionais').select('id,nome,nome_abreviado,crm').eq('id',registro.profissional_responsavel_id).maybeSingle();if(prof.error)throw prof.error;if(prof.data)agendaEletivaProfissionais[prof.data.id]=prof.data;}
                    await cpamExecutarComLoading(()=>abrirRegistroCirurgiaDoAgendamentoInterno(registro.id),500);
                }catch(error){console.error(error);exibirToast(mensagemErroAmigavel(error,'Não foi possível abrir esta solicitação.'),'erro');definirRota('/agendamentos-eletivos',true);navegarSistema('agendamentos',false);}})();
                return;
            }
            const rotaFinalizacao=caminho.match(new RegExp('^/cirurgias/([^/]+)/(?:finalizacao|confirmacao)$'));
            if(rotaFinalizacao){
                if(!perfilAtual){definirRota('/login',true);mostrarLogin(false);return;}
                void (async function(){
                    try{
                        const idFinalizacao=decodeURIComponent(rotaFinalizacao[1]);
                        const {data:registro,error}=await supabaseClient.from('cirurgias').select('*').eq('id',idFinalizacao).single();
                        if(error||!registro)throw error||new Error('Registro cirúrgico não encontrado.');
                        const {data:paciente,error:erroPaciente}=await supabaseClient.from('pacientes').select('id,nome_paciente,codigo_paciente,numero_be_vitai,data_nascimento').eq('id',registro.paciente_id).single();
                        const {data:biopsiaOrientacao,error:erroBiopsiaOrientacao}=await supabaseClient.from('cpam_biopsias').select('laboratorio,laboratorio_nome').eq('cirurgia_id',registro.id).maybeSingle();
                        if(erroBiopsiaOrientacao)console.error('Falha ao consultar laboratório da biópsia para as orientações:',erroBiopsiaOrientacao);
                        if(erroPaciente||!paciente)throw erroPaciente||new Error('Paciente não encontrado.');
                        pacienteHistoricoAtual=paciente;pacienteComprovanteAtual=paciente;cirurgiaModalAtual=registro;
                        ['secInicio','secVinculosProfissionais','secFormulario','secProfissionais','secCadastroProfissional','secCadastroCirurgia','secDetalhesCirurgia','secLaudoApac','secPacientes','secHistoricoCirurgias','secCadastroPaciente','secAdmin','secAuditoria','secCancelamentos','secDashboards','secAgendamentosEletivos','secAgendaProcedimentos','secRegularCirurgia','secPacientesRegulados','secGastro','secControleBiopsias','secPendenciasBloco','secPacientesAgendadosHoje','secMapaCirurgico'].forEach(id=>{const el=document.getElementById(id);if(el){el.classList.add('hidden');el.style.setProperty('display','none','important');}});
                        document.getElementById('secConfirmacaoCirurgia').classList.remove('hidden');
                        preencherTexto('confirmacaoCirurgiaPaciente',paciente.nome_paciente||'Paciente');
                        preencherTexto('confirmacaoCirurgiaCodigo',formatarCodigoPaciente(paciente.codigo_paciente));
                        preencherTexto('confirmacaoCirurgiaId',String(registro.id_cirurgia??'').padStart(6,'0'));
                        preencherTexto('confirmacaoCirurgiaBe',registro.NBE||paciente.numero_be_vitai||'—');
                        preencherTexto('confirmacaoCirurgiaProcedimento',registro.Procedimento1||'Procedimento não informado');
                        preencherTexto('confirmacaoCirurgiaData',formatarData(normalizarDataParaInput(registro.Data_da_Cirurgia))||'Data não informada');
                        preencherTexto('confirmacaoCirurgiaSituacao',registro.Situaçao||'Registrada');
                        const temBiopsia=registro.biopsia_encaminhada===true;
                        document.getElementById('confirmacaoBiopsiaAcoes')?.classList.remove('hidden');
                        const tituloBiopsia=document.querySelector('#confirmacaoBiopsiaAcoes h2');if(tituloBiopsia)tituloBiopsia.textContent=temBiopsia?'Documentos da biópsia':'Laudo APAC e biópsia';
                        const btnChecklist=document.getElementById('btnFinalizacaoChecklist');
                        if(btnChecklist)btnChecklist.onclick=()=>{document.getElementById('secConfirmacaoCirurgia')?.classList.add('hidden');definirRota('/cirurgias/'+encodeURIComponent(registro.id)+'/checklist',false);resolverRotaAtual();};
                        const btnEditar=document.getElementById('btnFinalizacaoEditar');
                        if(btnEditar)btnEditar.onclick=()=>{if(!['administrador','coordenacao','cadastro'].includes(perfilAtual?.role)){exibirToast('Seu perfil não possui permissão para editar este procedimento.','erro');return;}document.getElementById('secConfirmacaoCirurgia')?.classList.add('hidden');definirRota('/cirurgias/'+encodeURIComponent(registro.id)+'/editar',false);resolverRotaAtual();};
                        const btnApac=document.getElementById('btnFinalizacaoApac');
                        if(btnApac){btnApac.classList.remove('hidden');btnApac.onclick=async()=>{if(!temBiopsia){const podeEditar=['administrador','coordenacao','cadastro'].includes(perfilAtual?.role);const confirmou=await confirmarDialogo({titulo:'Biópsia não solicitada',mensagem:'Esta cirurgia não possui solicitação de biópsia registrada. Portanto, não há laboratório executante definido para preencher o Laudo APAC.',detalhes:podeEditar?'Se precisar emitir o APAC, edite a cirurgia e registre a solicitação de biópsia com o laboratório de destino.':'Peça a um usuário autorizado para editar a cirurgia e registrar a solicitação de biópsia.',tipo:'atencao',textoConfirmar:podeEditar?'Editar cirurgia':'Entendi',textoCancelar:'Voltar'});if(confirmou&&podeEditar){definirRota('/cirurgias/'+encodeURIComponent(registro.id)+'/editar',false);resolverRotaAtual();}return;}definirRota('/cirurgias/'+encodeURIComponent(registro.id)+'/laudo-apac',false);resolverRotaAtual();};}
                        const btnPotinhos=document.getElementById('btnFinalizacaoPotinhos');
                        if(btnPotinhos){btnPotinhos.disabled=true;btnPotinhos.setAttribute('aria-disabled','true');}
                        const btnOrientacoes=document.getElementById('btnFinalizacaoOrientacoes');
                        if(btnOrientacoes){
                            const laboratorioOrientacao=String(biopsiaOrientacao?.laboratorio||'').trim().toUpperCase();
                            const modeloOrientacao=laboratorioOrientacao==='CEDC'?'cedc':laboratorioOrientacao==='CEDAPP'?'cedapp':'';
                            const habilitarOrientacoes=!!biopsiaOrientacao&&!!modeloOrientacao&&!erroBiopsiaOrientacao;
                            btnOrientacoes.disabled=!habilitarOrientacoes;
                            btnOrientacoes.setAttribute('aria-disabled',String(!habilitarOrientacoes));
                            btnOrientacoes.classList.toggle('cursor-not-allowed',!habilitarOrientacoes);
                            btnOrientacoes.classList.toggle('opacity-80',!habilitarOrientacoes);
                            const textoOrientacoes=btnOrientacoes.querySelector('small');
                            const statusOrientacoes=btnOrientacoes.querySelector('span:last-child');
                            if(textoOrientacoes)textoOrientacoes.textContent=habilitarOrientacoes?'Abrir o modelo de orientações correspondente ao laboratório '+laboratorioOrientacao+'.':biopsiaOrientacao?'Modelo disponível somente para CEDC ou CEDAPP. Laboratório registrado: '+(laboratorioOrientacao||'não informado')+'.':'Disponível quando houver registro de biópsia vinculado a esta cirurgia.';
                            if(statusOrientacoes){statusOrientacoes.textContent=habilitarOrientacoes?laboratorioOrientacao:'Indisponível';statusOrientacoes.className=habilitarOrientacoes?'ml-auto rounded-full bg-orange-100 px-2 py-1 text-[10px] font-bold text-orange-900':'ml-auto rounded-full bg-slate-100 px-2 py-1 text-[10px] font-bold text-slate-600';}
                            btnOrientacoes.onclick=null;
                            if(habilitarOrientacoes)btnOrientacoes.onclick=()=>{
                                let janela=null;
                                const aoReceberPronto=evento=>{
                                    if(evento.origin!==window.location.origin||evento.source!==janela||evento.data?.type!=='CPAM_BIOPSIA_READY')return;
                                    window.removeEventListener('message',aoReceberPronto);
                                    janela.postMessage({type:'CPAM_BIOPSIA_DATA',dados:{paciente:paciente.nome_paciente||'',dataProcedimento:normalizarDataParaInput(registro.Data_da_Cirurgia)||registro.Data_da_Cirurgia||'',dataNascimento:normalizarDataParaInput(paciente.data_nascimento)||paciente.data_nascimento||''}},window.location.origin);
                                };
                                window.addEventListener('message',aoReceberPronto);
                                janela=window.open('/orientacoes-biopsia-'+modeloOrientacao+'.html','_blank');
                                if(!janela){window.removeEventListener('message',aoReceberPronto);exibirToast('O navegador bloqueou a nova janela. Permita pop-ups para abrir as orientações.','aviso');}
                            };
                        }
                        const btnImprimir=document.getElementById('btnImprimirCancelamentoConfirmado');
                        if(btnImprimir)btnImprimir.classList.toggle('hidden',String(registro.Situaçao||'').toUpperCase()!=='CANCELADA');
                        const btnVoltar=document.getElementById('btnVoltarProgramacaoConfirmada');
                        if(btnVoltar)btnVoltar.onclick=()=>{irParaProgramacaoDoDia(registro.Data_da_Cirurgia);};
                        window.scrollTo({top:0,behavior:'auto'});
                    }catch(error){
                        console.error('Abertura da Central de Finalização:',error);
                        exibirToast(mensagemErroAmigavel(error,'Não foi possível abrir a Central de Finalização.'),'erro');
                        definirRota('/pesquisar-paciente',true);navegarSistema('pesquisa',false);
                    }
                })();
                return;
            }
                        const rotaNovaCirurgia=caminho.match(/^\/pacientes\/id\/([^/]+)\/cirurgias\/nova$/);
            if(rotaNovaCirurgia){
                if(!perfilAtual){definirRota('/login',true);mostrarLogin(false);return;}
                void (async function(){
                    try{
                        const pacienteId=decodeURIComponent(rotaNovaCirurgia[1]);
                        if(!pacienteHistoricoAtual||String(pacienteHistoricoAtual.id)!==String(pacienteId)){
                            await abrirProntuarioUnico(pacienteId,true);
                            if(String(pacienteHistoricoAtual?.id)!==String(pacienteId))throw new Error('Não foi possível carregar o paciente para a nova cirurgia.');
                            definirRota('/pacientes/id/'+encodeURIComponent(pacienteId)+'/cirurgias/nova',false);
                        }
                        abrirModalCirurgia(null);
                    }catch(error){
                        console.error('Abertura da rota de nova cirurgia:',error);
                        exibirToast(mensagemErroAmigavel(error,'Não foi possível abrir uma nova cirurgia para este paciente.'),'erro');
                    }
                })();
                return;
            }
                        window.cpamApacVoltarCirurgia=()=>{const id=window.cpamApacCirurgiaAtual?.id;if(!id)return;window.cpamApacModoCirurgia=false;window.cpamApacPacienteAtual=null;window.cpamApacCirurgiaAtual=null;const pane=document.getElementById('cpamApacConteudo');if(pane)pane.innerHTML='';definirRota('/cirurgias/'+encodeURIComponent(id)+'/finalizacao',false);resolverRotaAtual();};
            const rotaLaudoApacCirurgia=caminho.match(/^\/cirurgias\/([^/]+)\/laudo-apac$/);
            if(rotaLaudoApacCirurgia){
                if(!perfilAtual){definirRota('/login',true);mostrarLogin(false);return;}
                void (async function(){
                    try{
                        const cirurgiaId=decodeURIComponent(rotaLaudoApacCirurgia[1]);
                        const {data:registro,error}=await supabaseClient.from('cirurgias').select('*').eq('id',cirurgiaId).single();
                        if(error||!registro)throw error||new Error('Cirurgia não encontrada.');
                        if(registro.biopsia_encaminhada!==true)throw new Error('Esta cirurgia não possui solicitação de biópsia. Volte à cirurgia e edite o registro para informar o laboratório de destino.');
                        const {data:paciente,error:erroPaciente}=await supabaseClient.from('pacientes').select(CAMPOS_PACIENTE_MODAL).eq('id',registro.paciente_id).single();
                        if(erroPaciente||!paciente)throw erroPaciente||new Error('Paciente não encontrado.');
                        if(caminhoAtual()!=='/cirurgias/'+encodeURIComponent(cirurgiaId)+'/laudo-apac')return;
                        pacienteHistoricoAtual=paciente;window.cpamApacPacienteAtual=paciente;window.cpamApacModoCirurgia=true;window.cpamApacCirurgiaAtual=registro;
                        ['secInicio','secVinculosProfissionais','secFormulario','secProfissionais','secCadastroProfissional','secCadastroCirurgia','secConfirmacaoCirurgia','secDetalhesCirurgia','secPacientes','secHistoricoCirurgias','secCadastroPaciente','secAdmin','secAuditoria','secCancelamentos','secDashboards','secAgendamentosEletivos','secAgendaProcedimentos','secRegularCirurgia','secPacientesRegulados','secPacientesAgendadosHoje','secPendenciasBloco','secMapaCirurgico','secUTI','secGastro','secControleBiopsias'].forEach(id=>{const el=document.getElementById(id);if(el){el.classList.add('hidden');el.style.setProperty('display','none','important');}});
                        document.getElementById('secLaudoApac').classList.remove('hidden');
                        const subtitulo=document.getElementById('secLaudoApacSubtitulo');
                        if(subtitulo)subtitulo.textContent=(paciente.nome_paciente||'Paciente')+' · Cirurgia '+String(registro.id_cirurgia??registro.id).padStart(6,'0');
                        if(typeof window.cpamApacNovo!=='function')await cpamCarregarModulosClinicos();
                        if(typeof window.cpamApacPrepararCirurgia!=='function')throw new Error('O formulário APAC não disponibilizou a preparação do documento.');
                        if(typeof window.cpamBiopsiasObterPorCirurgia!=='function')throw new Error('Não foi possível consultar o laboratório da biópsia.');
                        const biopsia=await window.cpamBiopsiasObterPorCirurgia(cirurgiaId);
                        if(!biopsia)throw new Error('A solicitação de biópsia desta cirurgia não foi localizada. Edite a cirurgia e confira os dados do laboratório.');
                        await window.cpamApacPrepararCirurgia(cirurgiaId,registro,biopsia);
                    }catch(error){
                        console.error('Abertura do Laudo APAC vinculado à cirurgia:',error);
                        exibirToast(mensagemErroAmigavel(error,'Não foi possível abrir o Laudo APAC desta cirurgia.'),'erro');
                    }
                })();
                return;
            }
            const rotaChecklist=caminho.match(/^\/cirurgias\/([^/]+)\/checklist$/);
            if(rotaChecklist){
                if(!perfilAtual){definirRota('/login',true);mostrarLogin(false);return;}
                void (async function(){
                    try{
                        if(typeof window.cpamChecklistAbrir!=='function')await cpamCarregarModulosClinicos();
                        if(typeof window.cpamChecklistAbrir!=='function')throw new Error('O arquivo do checklist não disponibilizou a função de abertura.');
                        await window.cpamChecklistAbrir(decodeURIComponent(rotaChecklist[1]),null,true);
                    }catch(error){
                        console.error('Falha ao carregar/abrir checklist pela rota:',error);
                        exibirToast('A cirurgia está salva, mas o checklist não pôde ser carregado. Acesse novamente pelo prontuário; não é necessário cadastrar a cirurgia outra vez.','aviso');
                    }
                })();
                return;
            }
            const rotaCirurgia=caminho.match(/^\/cirurgias\/([^/]+)(\/editar)?$/);
            if(rotaCirurgia){
                if(!perfilAtual){definirRota('/login',true);mostrarLogin(false);return;}
                if(rotaCirurgia[2]&&!['administrador','coordenacao','cadastro'].includes(perfilAtual.role)){definirRota('/pacientes',true);navegarSistema('pesquisa',false);return;}
                void (async function(){
                    try{
                        const {data:registro,error}=await supabaseClient.from('cirurgias').select('*').eq('id',rotaCirurgia[1]).single();
                        if(error||!registro)throw error||new Error('Cirurgia não encontrada.');
                        const {data:paciente,error:erroPaciente}=await supabaseClient.from('pacientes').select(CAMPOS_PACIENTE_MODAL).eq('id',registro.paciente_id).single();
                        if(erroPaciente||!paciente)throw erroPaciente||new Error('Paciente não encontrado.');
                        pacienteHistoricoAtual=paciente;
                        if(rotaCirurgia[2]){
                            // Recupera a programação vinculada antes de abrir a edição. Isso permite
                            // sincronizar o status correto e voltar à tela de onde a edição foi iniciada.
                            let agendaVinculada=null;
                            const agendaPorCirurgia=await supabaseClient.from('agendamentos_eletivos').select('*').eq('cirurgia_id',registro.id).limit(1);
                            if(agendaPorCirurgia.error)throw agendaPorCirurgia.error;
                            agendaVinculada=agendaPorCirurgia.data?.[0]||null;
                            const idAgendaDireto=registro.agendamento_eletivo_id||null;
                            if(!agendaVinculada&&idAgendaDireto){
                                const agendaDireta=await supabaseClient.from('agendamentos_eletivos').select('*').eq('id',idAgendaDireto).maybeSingle();
                                if(agendaDireta.error)throw agendaDireta.error;
                                agendaVinculada=agendaDireta.data||null;
                            }
                            agendamentoEletivoAtual=agendaVinculada;
                            // A edição é uma tela própria: não abrir antes o modal de detalhes.
                            ['secInicio','secVinculosProfissionais','secFormulario','secProfissionais','secCadastroProfissional','secDetalhesCirurgia','secPacientes','secHistoricoCirurgias','secCadastroPaciente','secAdmin','secAuditoria','secCancelamentos','secDashboards','secAgendamentosEletivos','secAgendaProcedimentos','secRegularCirurgia','secPacientesRegulados','secPacientesAgendadosHoje','secPendenciasBloco','secMapaCirurgico','secGastro'].forEach(id=>{const el=document.getElementById(id);if(el){el.classList.add('hidden');el.style.setProperty('display','none','important');}});
                            const rotaOrigem=history.state?.rotaAnterior||'';
                            const destinoEdicao=rotaOrigem==='/agendamentos-eletivos'?'secAgendamentosEletivos':rotaOrigem==='/pacientes-regulados'?'secPacientesRegulados':rotaOrigem==='/pendencias-bloco'?'secPendenciasBloco':rotaOrigem==='/pacientes-agendados-hoje'?'pacientesHoje':(telaAnteriorCirurgia||'secAgendamentosEletivos');
                            telaAnteriorDetalhes='historico';
                            await abrirModalCirurgia(registro);
                            // abrirModalCirurgia detecta a seção visível; como a rota já ocultou
                            // as telas, restauramos aqui a origem real registrada na navegação.
                            telaAnteriorCirurgia=destinoEdicao;
                        }else{
                            telaAnteriorDetalhes='historico';
                            await abrirDetalhesIndex(registro,false);
                        }
                    }catch(error){console.error(error);exibirToast(mensagemErroAmigavel(error,'Não foi possível abrir os dados da cirurgia. Tente novamente.'),'erro');definirRota('/pacientes',true);navegarSistema('pesquisa',false);}
                })();
                return;
            }
            const rotaProntuarioGastro=caminho.match(/^\/gastroenterologia\/prontuario\/([^/]+)$/);
            if(rotaProntuarioGastro){
                if(!perfilAtual){definirRota('/login',true);mostrarLogin(false);return;}
                if(!acessoGastroAtual){definirRota('/inicio',true);navegarSistema('inicio',false);return;}
                const rotaAntiga=caminho;
                void (async function(){
                    try{
                        const identificador=decodeURIComponent(rotaProntuarioGastro[1]);
                        let consulta=await supabaseClient.from('pacientes').select('id,codigo_paciente').eq('id',identificador).maybeSingle();
                        if(consulta.error)throw consulta.error;
                        let paciente=consulta.data;
                        if(!paciente){
                            consulta=await supabaseClient.from('pacientes').select('id,codigo_paciente').eq('codigo_paciente',identificador).maybeSingle();
                            if(consulta.error)throw consulta.error;
                            paciente=consulta.data;
                        }
                        if(!paciente)throw new Error('Paciente não encontrado.');
                        if(caminhoAtual()!==rotaAntiga)return;
                        definirRota('/pacientes/'+encodeURIComponent(paciente.codigo_paciente),true);
                        await abrirProntuarioUnico(paciente.id,true);
                    }catch(error){
                        if(caminhoAtual()!==rotaAntiga)return;
                        console.error('Falha ao normalizar a rota antiga do prontuário Gastro:',error);
                        exibirToast(mensagemErroAmigavel(error,'Não foi possível abrir o prontuário do paciente.'),'erro');
                        definirRota('/gastroenterologia/pacientes',true);navegarSistema('gastroPacientes',false);
                    }
                })();
                return;
            }
            if(caminho==='/gastroenterologia/pacientes'){if(!perfilAtual){definirRota('/login',true);mostrarLogin(false);return;}if(!acessoGastroAtual){definirRota('/inicio',true);navegarSistema('inicio',false);return;}navegarSistema('gastroPacientes',false);return;}
            const rotasDiretas={'/inicio':'inicio','/agendamentos-eletivos':'agendamentos','/regular-cirurgia':'regularCirurgia','/agenda-procedimentos':'agendaProcedimentos','/gastroenterologia':'gastro','/cancelamentos':'cancelamentos','/dashboards':'dashboards','/auditoria':'auditoria','/usuarios':'usuarios','/vinculos-profissionais':'vinculosProfissionais','/profissionais':'medicos'};
            if(rotasDiretas[caminho]){
                if(!perfilAtual){definirRota('/login',true);mostrarLogin(false);return;}
                const destino=rotasDiretas[caminho];
                if(['auditoria','usuarios','novoUsuarioAdmin','vinculosProfissionais'].includes(destino)&&perfilAtual.role!=='administrador'){
                    definirRota('/pacientes',true);navegarSistema('pesquisa',false);return;
                }
                if(destino==='agendaProcedimentos'&&!cpamTemCapacidade('coordenacao')){definirRota('/inicio',true);navegarSistema('inicio',false);return;}
                if(destino==='regularCirurgia'&&!(cpamTemCapacidade('regulacao')||cpamTemCapacidade('coordenacao'))){definirRota('/inicio',true);navegarSistema('inicio',false);return;}
                if(destino==='gastro'&&!acessoGastroAtual){definirRota('/inicio',true);navegarSistema('inicio',false);return;}
                if(destino==='medicos'&&!(cpamTemCapacidade('coordenacao')||cpamTemCapacidade('cadastro'))){
                    definirRota('/pacientes',true);navegarSistema('pesquisa',false);return;
                }
                navegarSistema(destino,false);return;
            }
            if(perfilAtual){definirRota('/inicio',true);navegarSistema('inicio',false);}
            else{definirRota('/login',true);mostrarLogin(false);}
        }
        window.addEventListener('popstate',function(){resolverRotaAtual();});
        let agendaModoVisualizacao='semanal';
        let agendaEletivaRegistros=[];
        let pendenciasBlocoRegistros=[],pendenciasBlocoPacientes={},pendenciasBlocoProfissionais={},pendenciasBlocoCarregando=false,pendenciasBlocoRequestToken=0;
        let agendaEletivaPacientes={};
        let agendamentoEletivoAtual=null;
        let agendaEletivaProfissionais={};
        let agendaEletivaCarregando=false;
        let agendaEletivaRequestToken=0;
        let regularPacienteAtual=null,regularBuscaProcedimentoTimer=null,regularDadosSISREG=false,sisregProgressTimer=null;
let regularConfirmacaoPresencialSISREG=null;

function formatarCPFRegular(v){const d=String(v||'').replace(/\D/g,'');return d.length>9?d.replace(/(\d{3})(\d{3})(\d{3})(\d{0,2})/,'$1.$2.$3-$4'):d.length>6?d.replace(/(\d{3})(\d{3})(\d{0,3})/,'$1.$2.$3'):d.length>3?d.replace(/(\d{3})(\d{0,3})/,'$1.$2'):d;}
function formatarCNSRegular(v){const d=String(v||'').replace(/\D/g,'');return d.replace(/^(\d{3})(\d{0,4})?(\d{0,4})?(\d{0,4})?$/,(m,a,b='',c='',e='')=>[a,b,c,e].filter(Boolean).join(' '));}
function cpfRegularValido(valor){const d=String(valor||'').replace(/\D/g,'');if(d.length!==11||/^([0-9])\1{10}$/.test(d))return false;let soma=0;for(let i=0;i<9;i++)soma+=Number(d[i])*(10-i);let dig=(soma*10)%11;if(dig===10)dig=0;if(dig!==Number(d[9]))return false;soma=0;for(let i=0;i<10;i++)soma+=Number(d[i])*(11-i);dig=(soma*10)%11;if(dig===10)dig=0;return dig===Number(d[10]);}
function cnsRegularValido(valor){
 const d=String(valor||'').replace(/\D/g,'');
 if(d.length!==15||!['1','2','7','8','9'].includes(d[0]))return false;
 if(d[0]==='7'||d[0]==='8'||d[0]==='9'){
  let soma=0;for(let i=0;i<15;i++)soma+=Number(d[i])*(15-i);
  return soma%11===0;
 }
 let soma=0;for(let i=0;i<11;i++)soma+=Number(d[i])*(15-i);
 let resto=soma%11;
 if(resto===0)return d.slice(11)==='0000';
 if(resto===1){soma+=2;resto=soma%11;const dv=11-resto;return d.slice(11)==='001'+String(dv===11?0:dv);}
 const dv=11-resto;return d.slice(11)==='000'+String(dv===11?0:dv);
}
function aoDigitarDocumentoRegular(id){
 const campo=document.getElementById(id);if(!campo)return;
 const digitos=campo.value.replace(/\D/g,'');
 campo.dataset.touched='1';
 campo.value=id==='regularCPF'?formatarCPFRegular(digitos):formatarCNSRegular(digitos);
 validarDocumentoRegular(id,true);
}
function validarDocumentoRegular(id,mostrarIncompleto=true){
 const campo=document.getElementById(id),erro=document.getElementById(id+'Erro');if(!campo||!erro)return true;
 const d=campo.value.replace(/\D/g,'');let mensagem='';
 if(d){
  const esperado=id==='regularCPF'?11:15,nome=id==='regularCPF'?'CPF':'Cartão SUS (CNS)';
  if(d.length<esperado&&mostrarIncompleto)mensagem=nome+': quantidade insuficiente de números. Informe exatamente '+esperado+' dígitos (faltam '+(esperado-d.length)+').';
  else if(d.length>esperado)mensagem=nome+': quantidade excedente de números. Informe exatamente '+esperado+' dígitos (há '+(d.length-esperado)+' a mais).';
  else if(id==='regularCPF'){
   if(/^([0-9])\1{10}$/.test(d))mensagem='CPF inválido: não são aceitos números repetidos.';
   else if(!cpfRegularValido(d))mensagem='CPF inválido: os dígitos verificadores não conferem. Confira os dois últimos números.';
  }else{
   if(!['1','2','7','8','9'].includes(d[0]))mensagem='Cartão SUS inválido: o primeiro dígito deve ser 1, 2, 7, 8 ou 9.';
   else if(/^([0-9])\1{14}$/.test(d))mensagem='Cartão SUS inválido: não são aceitos números repetidos.';
   else if(!cnsRegularValido(d))mensagem='Cartão SUS inválido: o número não passou na validação do padrão e dos dígitos verificadores do CNS.';
  }
 }
 erro.textContent=mensagem;erro.classList.toggle('is-visible',!!mensagem);campo.classList.toggle('regular-doc-invalid',!!mensagem);campo.classList.toggle('regular-doc-valid',!!d&&!mensagem);campo.setAttribute('aria-invalid',mensagem?'true':'false');return !mensagem;
}
        function inicializarFormularioRegular(){
            const data=document.getElementById('regularDataPrevista');if(data&&!data.value)data.value=dataLocalISOAgenda(new Date());
            const busca=document.getElementById('regularBuscaPaciente');if(busca&&!busca.dataset.bound){busca.dataset.bound='1';busca.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();consultarPacienteSISREG();}});busca.addEventListener('input',()=>{const erro=document.getElementById('regularBuscaErro');if(erro){erro.textContent='';erro.classList.add('hidden');}busca.classList.remove('border-rose-500','ring-1','ring-rose-300');busca.classList.add('border-emerald-300');busca.setAttribute('aria-invalid','false');});}const cod=document.getElementById('regularCodigoOrigem');if(cod&&!cod.dataset.bound){cod.dataset.bound='1';cod.addEventListener('input',()=>{const v=cod.value.trim();if(/^\d{4,}$/.test(v)){document.getElementById('regularBuscaProcedimento').value=v;buscarProcedimentosRegular();}});}
            ['regularCPF','regularCNS'].forEach(id=>{const campo=document.getElementById(id);if(campo&&!campo.dataset.bound){campo.dataset.bound='1';campo.addEventListener('input',()=>{const dig=campo.value.replace(/\D/g,'');campo.value=id==='regularCPF'?formatarCPFRegular(dig):formatarCNSRegular(dig);validarDocumentoRegular(id,campo.dataset.touched==='1');});campo.addEventListener('blur',()=>{campo.dataset.touched='1';validarDocumentoRegular(id,true);});}});
            const form=document.getElementById('formRegularCirurgia');if(form&&!form.dataset.enterBound){form.dataset.enterBound='1';form.addEventListener('keydown',evento=>{if(evento.key!=='Enter'||evento.isComposing)return;const atual=evento.target;if(!(atual instanceof HTMLElement)||!['INPUT','SELECT','TEXTAREA'].includes(atual.tagName))return;evento.preventDefault();const campos=Array.from(form.querySelectorAll('input:not([type=hidden]):not([disabled]),select:not([disabled]),textarea:not([disabled])')).filter(el=>el.offsetParent!==null&&el.tabIndex!==-1);const indice=campos.indexOf(atual);if(indice>=0&&indice<campos.length-1){campos[indice+1].focus({preventScroll:true});}else if(indice===campos.length-1){const salvar=document.getElementById('btnSalvarAgendamentoRegular');if(typeof form.requestSubmit==='function')form.requestSubmit(salvar||undefined);else if(salvar)salvar.click();}});}
        }
        async function limparPacienteRegular(confirmar=true){
            if(confirmar){const ok=await confirmarDialogo({titulo:'Limpar seleção do paciente?',mensagem:'Deseja realmente limpar os dados do paciente deste formulário?',detalhes:'Os dados do paciente serão removidos, mas os demais dados do agendamento serão mantidos.',tipo:'atencao',textoConfirmar:'Sim, limpar paciente',textoCancelar:'Voltar'});if(!ok)return;}
            regularPacienteAtual=null;regularDadosSISREG=false;regularConfirmacaoPresencialSISREG=null;
            ['regularNomePaciente','regularNascimento','regularCPF','regularCNS','regularProntuarioAmb','regularNomeMae','regularTelefone','regularEndereco','regularNumeroEndereco','regularBairro','regularMunicipio','regularCEP'].forEach(id=>{const el=document.getElementById(id);if(el){el.value='';el.readOnly=false;}});
            const st=document.getElementById('regularPacienteStatus');st.textContent='Novo paciente';st.className='rounded-full bg-amber-100 px-3 py-1 text-[10px] font-bold text-amber-800';
            document.getElementById('regularPacienteSelecionado').classList.add('hidden');document.getElementById('regularResultadosPaciente').classList.add('hidden');const botaoLimpar=document.getElementById('btnLimparPacienteRegular');if(botaoLimpar&&document.activeElement===botaoLimpar)botaoLimpar.blur();
        }
        function selecionarPacienteRegular(p){
            regularPacienteAtual=p;
            document.getElementById('regularNomePaciente').value=p.nome_paciente||'';
            document.getElementById('regularNascimento').value=p.data_nascimento&&/^\d{4}-\d{2}-\d{2}$/.test(p.data_nascimento)?p.data_nascimento:(p.data_nascimento&&/^\d{2}\/\d{2}\/\d{4}$/.test(p.data_nascimento)?p.data_nascimento.split('/').reverse().join('-'):'');
            document.getElementById('regularCPF').value=p.cpf||'';document.getElementById('regularCNS').value=p.cns||'';
            document.getElementById('regularProntuarioAmb').value=p.numero_cadastro_ambulatorio||'';
            document.getElementById('regularNomeMae').value=p.nome_mae||'';document.getElementById('regularTelefone').value=p.telefone||'';document.getElementById('regularEndereco').value=p.endereco||'';document.getElementById('regularNumeroEndereco').value=p.numero||'';document.getElementById('regularBairro').value=p.bairro||'';document.getElementById('regularMunicipio').value=p.municipio||'';document.getElementById('regularCEP').value=p.cep||'';
            ['regularNomePaciente','regularNascimento','regularCPF','regularCNS','regularNomeMae','regularTelefone'].forEach(id=>document.getElementById(id).readOnly=true);
            document.getElementById('regularProntuarioAmb').readOnly=true;
            const st=document.getElementById('regularPacienteStatus');st.textContent=p.numero_cadastro_ambulatorio?'Paciente localizado na base':'Paciente localizado · prontuário pendente';st.className=p.numero_cadastro_ambulatorio?'rounded-full bg-emerald-100 px-3 py-1 text-[10px] font-bold text-emerald-800':'rounded-full bg-amber-100 px-3 py-1 text-[10px] font-bold text-amber-800';
            const resumo=document.getElementById('regularPacienteSelecionado');resumo.textContent='Paciente selecionado: '+p.nome_paciente+' · Prontuário ambulatorial: '+(p.numero_cadastro_ambulatorio||'NÃO INFORMADO — regularize o cadastro antes de agendar');resumo.classList.remove('hidden');document.getElementById('regularResultadosPaciente').classList.add('hidden');regularConfirmacaoPresencialSISREG=null;abrirConfirmacaoPresencialSISREG();
        }
        async function buscarPacienteRegular(){
            const termo=document.getElementById('regularBuscaPaciente').value.trim(),tipo=document.getElementById('regularTipoBusca').value;
            if(!termo){exibirToast('Informe o identificador para pesquisar o paciente.','erro');return;}
            const valor=tipo==='cpf'||tipo==='cns'?termo.replace(/\D/g,''):termo;
            if(tipo==='cpf'&&valor.length!==11){exibirToast('Informe um CPF com 11 números.','erro');return;}
            if(tipo==='cns'&&valor.length!==15){exibirToast('Confira o número do Cartão SUS (CNS).','erro');return;}
            limparPacienteRegular(false);const box=document.getElementById('regularResultadosPaciente');box.classList.remove('hidden');box.textContent='Pesquisando paciente...';
            try{
                const {data,error}=await supabaseClient.from('pacientes').select('id,codigo_paciente,nome_paciente,data_nascimento,cpf,cns,numero_cadastro_ambulatorio,nome_mae,telefone,endereco,numero,bairro,cep,municipio').eq(tipo,valor).limit(10);if(error)throw error;box.innerHTML='';
                if(!data||!data.length){limparPacienteRegular(false);box.classList.remove('hidden');box.textContent='Nenhum paciente encontrado. Preencha os dados abaixo para cadastrar um novo paciente.';return;}
                if(data.length===1){selecionarPacienteRegular(data[0]);return;}
                data.forEach(p=>{const b=document.createElement('button');b.type='button';b.className='block w-full rounded-xl border border-slate-200 bg-white p-3 text-left text-xs hover:border-emerald-500 hover:bg-emerald-50';const n=document.createElement('strong');n.className='block text-slate-800';n.textContent=p.nome_paciente;const d=document.createElement('span');d.className='mt-1 block text-slate-500';d.textContent='Prontuário ambulatorial: '+(p.numero_cadastro_ambulatorio||'não informado')+' · Nascimento: '+(p.data_nascimento||'não informado');b.append(n,d);b.addEventListener('click',()=>selecionarPacienteRegular(p));box.appendChild(b);});
            }catch(error){console.error(error);box.textContent='Não foi possível pesquisar o paciente: '+error.message;exibirToast('Falha ao pesquisar paciente.','erro');}
        }
let regularOrientacaoBuscaTimer=null,regularOrientacaoProcedimentoAtual=null;
async function regularCarregarOrientacoesPreparo(){
 const campo=document.getElementById('regularOrientacoesPreparo'),status=document.getElementById('regularOrientacoesStatus'),codigo=document.getElementById('regularProcedimentoCodigo')?.value||'';
 if(!campo)return;if(!codigo){campo.value='';campo.dataset.orientacaoCodigo='';campo.dataset.orientacaoOriginal='';if(status)status.textContent='Selecione um procedimento para consultar o preparo cadastrado.';return;}
 campo.value='';campo.dataset.orientacaoCodigo=codigo;campo.dataset.orientacaoOriginal='';if(status)status.textContent='Consultando orientações cadastradas...';
 try{const {data,error}=await supabaseClient.from('orientacoes_preparo_procedimentos').select('cod_procedimento,procedimento_nome,orientacoes,ativo').eq('cod_procedimento',codigo).eq('ativo',true).maybeSingle();if(error)throw error;if(campo.dataset.orientacaoCodigo!==codigo)return;
 if(data?.orientacoes){campo.value=data.orientacoes;campo.dataset.orientacaoOriginal=data.orientacoes;regularAjustarAlturaOrientacoes(campo);if(status)status.textContent='Orientação cadastrada carregada automaticamente para '+(data.procedimento_nome||document.getElementById('regularProcedimentoNome')?.value||'este procedimento')+'.';}
 else if(status)status.textContent='Ainda não existe orientação cadastrada para este procedimento. Nenhum preparo foi aplicado.';
 }catch(error){console.error('Falha ao carregar orientação:',error);if(status)status.textContent='Não foi possível consultar o cadastro de orientações. Confira a conexão antes de salvar.';}
}
function regularSelecionarOpme(valor){
 const campo=document.getElementById('regularOpmeNecessaria');if(!campo||!['true','false'].includes(valor))return;campo.value=valor;
 const sim=document.getElementById('regularOpmeBtnSim'),nao=document.getElementById('regularOpmeBtnNao');
 if(sim){const ativo=valor==='true';sim.setAttribute('aria-pressed',String(ativo));sim.className=ativo?'min-w-24 rounded-xl border border-emerald-600 bg-emerald-600 px-6 py-3 text-sm font-extrabold text-white shadow-sm transition':'min-w-24 rounded-xl border border-slate-300 bg-white px-6 py-3 text-sm font-extrabold text-slate-600 transition hover:border-emerald-300 hover:bg-emerald-50';}
 if(nao){const ativo=valor==='false';nao.setAttribute('aria-pressed',String(ativo));nao.className=ativo?'min-w-24 rounded-xl border border-rose-600 bg-rose-600 px-6 py-3 text-sm font-extrabold text-white shadow-sm transition':'min-w-24 rounded-xl border border-slate-300 bg-white px-6 py-3 text-sm font-extrabold text-slate-600 transition hover:border-rose-300 hover:bg-rose-50';}
 regularAoAlterarOpme();
}
function regularAoAlterarOpme(){const sim=document.getElementById('regularOpmeNecessaria')?.value==='true',wrap=document.getElementById('regularOpmeDescricaoWrap'),campo=document.getElementById('regularOpmeDescricao');if(wrap)wrap.classList.toggle('hidden',!sim);if(campo){campo.required=sim;if(!sim)campo.value='';}}
function regularAjustarAlturaOrientacoes(campo){if(!campo)return;campo.style.height='auto';campo.style.height=Math.max(110,campo.scrollHeight)+'px';}
function regularLimparSelecaoOpme(){const campo=document.getElementById('regularOpmeNecessaria');if(campo)campo.value='';const sim=document.getElementById('regularOpmeBtnSim'),nao=document.getElementById('regularOpmeBtnNao');const neutro='min-w-24 rounded-xl border border-slate-300 bg-white px-6 py-3 text-sm font-extrabold text-slate-600 transition';[sim,nao].forEach(b=>{if(b){b.className=neutro;b.setAttribute('aria-pressed','false');}});regularAoAlterarOpme();}
function regularAtualizarPermissaoGerenciarOrientacoes(){const b=document.getElementById('btnGerenciarOrientacoes');if(b)b.classList.toggle('hidden',!['administrador','coordenacao'].includes(perfilAtual?.role));}
function regularAbrirGerenciadorOrientacoes(){if(!perfilAtual||!['administrador','coordenacao'].includes(perfilAtual.role))return;const modal=document.getElementById('modalOrientacoesPreparo');if(!modal)return;modal.classList.remove('hidden');modal.classList.add('flex');document.getElementById('regularOrientacaoBusca')?.focus();regularBuscarProcedimentosOrientacao();}
function regularFecharGerenciadorOrientacoes(){const modal=document.getElementById('modalOrientacoesPreparo');if(modal){modal.classList.add('hidden');modal.classList.remove('flex');}}
async function regularBuscarProcedimentosOrientacao(){
 const busca=document.getElementById('regularOrientacaoBusca'),box=document.getElementById('regularOrientacaoResultados');if(!busca||!box)return;const termo=busca.value.trim();if(regularOrientacaoBuscaTimer)clearTimeout(regularOrientacaoBuscaTimer);if(termo.length<2){box.innerHTML='<p class="p-2 text-[10px] text-slate-500">Digite pelo menos 2 caracteres para pesquisar.</p>';return;}
 box.innerHTML='<p class="p-2 text-[10px] text-slate-500">Pesquisando...</p>';regularOrientacaoBuscaTimer=setTimeout(async()=>{try{let query=supabaseClient.from('procedimentos').select('cod_proced,procedimento').ilike('procedimento','%'+termo+'%');if(/^\d+$/.test(termo))query=supabaseClient.from('procedimentos').select('cod_proced,procedimento').eq('cod_proced',termo);const {data,error}=await query.order('procedimento',{ascending:true}).limit(30);if(error)throw error;box.innerHTML='';if(!data?.length){box.innerHTML='<p class="p-2 text-[10px] text-slate-500">Nenhum procedimento encontrado.</p>';return;}data.forEach(p=>{const b=document.createElement('button');b.type='button';b.className='block w-full rounded-lg px-2.5 py-2 text-left text-[11px] hover:bg-emerald-50';const t=document.createElement('strong');t.className='block text-slate-800';t.textContent=p.procedimento;const c=document.createElement('span');c.className='text-[10px] text-slate-500';c.textContent='Código: '+p.cod_proced;b.append(t,c);b.addEventListener('click',()=>regularSelecionarProcedimentoOrientacao(p));box.appendChild(b);});}catch(error){console.error(error);box.innerHTML='<p class="p-2 text-[10px] text-rose-700">Não foi possível pesquisar o catálogo.</p>'; }},220);
}
async function regularSelecionarProcedimentoOrientacao(p){
 regularOrientacaoProcedimentoAtual=p;const titulo=document.getElementById('regularOrientacaoProcedimentoSelecionado'),editor=document.getElementById('regularOrientacaoTextoEditor'),salvar=document.getElementById('regularOrientacaoSalvar'),status=document.getElementById('regularOrientacaoEditorStatus');titulo.textContent=p.procedimento+' · Código '+p.cod_proced;editor.disabled=true;salvar.disabled=true;editor.value='';status.textContent='Carregando orientação atual...';
 try{const {data,error}=await supabaseClient.from('orientacoes_preparo_procedimentos').select('orientacoes,ativo').eq('cod_procedimento',p.cod_proced).maybeSingle();if(error)throw error;editor.value=data?.orientacoes||'';editor.disabled=false;salvar.disabled=false;status.textContent=data?.orientacoes?'Orientação cadastrada. Edite e salve para atualizar.':'Sem orientação cadastrada. Digite o preparo para criar o primeiro cadastro.';}catch(error){console.error(error);status.textContent='Falha ao carregar orientação.';}
}
async function regularSalvarOrientacaoProcedimento(){
 const p=regularOrientacaoProcedimentoAtual,editor=document.getElementById('regularOrientacaoTextoEditor'),btn=document.getElementById('regularOrientacaoSalvar'),status=document.getElementById('regularOrientacaoEditorStatus');if(!p||!editor||!editor.value.trim()){status.textContent='Digite as orientações antes de salvar.';return;}btn.disabled=true;status.textContent='Salvando orientação...';
 try{const payload={cod_procedimento:p.cod_proced,procedimento_nome:p.procedimento,orientacoes:editor.value.trim(),ativo:true,criado_por:perfilAtual?.user_id||null,atualizado_por:perfilAtual?.user_id||null,atualizado_em:new Date().toISOString()};const {error}=await supabaseClient.from('orientacoes_preparo_procedimentos').upsert(payload,{onConflict:'cod_procedimento'});if(error)throw error;status.textContent='Orientação salva e disponível na Regulação.';if(document.getElementById('regularProcedimentoCodigo')?.value===p.cod_proced)await regularCarregarOrientacoesPreparo();}catch(error){console.error(error);status.textContent=mensagemErroAmigavel(error,'Não foi possível salvar a orientação. Verifique sua permissão e tente novamente.');}finally{btn.disabled=false;}
}
function buscarProcedimentosRegular(){
            const campo=document.getElementById('regularBuscaProcedimento'),box=document.getElementById('regularResultadosProcedimento'),termo=campo.value.trim();
            document.getElementById('regularProcedimentoCodigo').value='';document.getElementById('regularProcedimentoNome').value='';document.getElementById('regularProcedimentoSelecionado').classList.add('hidden');
            if(regularBuscaProcedimentoTimer)clearTimeout(regularBuscaProcedimentoTimer);if(termo.length<2){box.classList.add('hidden');return;}
            regularBuscaProcedimentoTimer=setTimeout(async()=>{try{
                let consulta=supabaseClient.from('procedimentos').select('cod_proced,procedimento,especialidade');if(/^\d+$/.test(termo)){consulta=consulta.eq('cod_proced',termo);}else{consulta=consulta.ilike('procedimento','%'+termo+'%');}const {data,error}=await consulta.order('procedimento',{ascending:true}).limit(15);if(error)throw error;box.innerHTML='';box.classList.remove('hidden');
                if(!data||!data.length){box.textContent='Nenhum procedimento encontrado no catálogo.';return;}
                if(/^\d+$/.test(termo)&&data.length===1){const p=data[0];document.getElementById('regularProcedimentoCodigo').value=p.cod_proced;document.getElementById('regularProcedimentoNome').value=p.procedimento;document.getElementById('regularCodigoOrigem').value=p.cod_proced;campo.value=p.procedimento;regularCarregarOrientacoesPreparo();const s=document.getElementById('regularProcedimentoSelecionado');s.textContent='Selecionado automaticamente: '+p.procedimento+' · Código '+p.cod_proced;s.classList.remove('hidden');box.classList.add('hidden');gastroAtualizarMedicoRegular();regularAtualizarResumoProcedimento();return;}
                data.forEach(p=>{const b=document.createElement('button');b.type='button';b.className='block w-full border-b border-slate-100 px-3 py-2.5 text-left text-xs hover:bg-emerald-50';const n=document.createElement('strong');n.className='block text-slate-800';n.textContent=p.procedimento;const d=document.createElement('span');d.className='mt-1 block text-[10px] text-slate-500';d.textContent='Código: '+p.cod_proced+(p.especialidade?' · '+p.especialidade:'');b.append(n,d);b.addEventListener('click',()=>{document.getElementById('regularProcedimentoCodigo').value=p.cod_proced;document.getElementById('regularProcedimentoNome').value=p.procedimento;document.getElementById('regularCodigoOrigem').value=p.cod_proced;campo.value=p.procedimento;regularCarregarOrientacoesPreparo();const s=document.getElementById('regularProcedimentoSelecionado');s.textContent='Selecionado: '+p.procedimento+' · Código '+p.cod_proced;s.classList.remove('hidden');box.classList.add('hidden');gastroAtualizarMedicoRegular();regularAtualizarResumoProcedimento();});box.appendChild(b);});
            }catch(error){console.error(error);box.classList.remove('hidden');box.textContent='Erro ao consultar catálogo de procedimentos.';}},250);
        }
        async function mostrarErroAgendamento(titulo,mensagem,campoId){
            await confirmarDialogo({titulo:titulo||'DADOS OBRIGATÓRIOS',mensagem:mensagem,tipo:'erro-formulario',textoConfirmar:'OK'});
            if(campoId){const campo=document.getElementById(campoId);if(campo){campo.scrollIntoView({behavior:'smooth',block:'center'});window.setTimeout(()=>{campo.focus({preventScroll:true});if(typeof campo.select==='function'&&campo.tagName==='INPUT'&&campo.type!=='date')campo.select();},320);}}
        }
        async function regularVerificarDisponibilidadeAntesSalvar(medicoId,data,procedimento){
            try{
                await regularAgendaCarregarBases();
                const [{data:configRows,error:erroConfig},{data:limites,error:erroLimites},{count:total,error:erroTotal},{data:registros,error:erroRegistros}]=await Promise.all([
                    supabaseClient.from('gastro_agenda_profissionais').select('profissional_id,dias_semana,ativo').eq('profissional_id',medicoId).limit(1),
                    supabaseClient.from('gastro_agenda_limites').select('exame_tipo,limite_diario,ativo').eq('profissional_id',medicoId).eq('ativo',true),
                    supabaseClient.from('agendamentos_eletivos').select('id',{count:'exact',head:true}).eq('profissional_responsavel_id',medicoId).eq('data_prevista',data).eq('situacao','aguardando_bloco'),
                    supabaseClient.from('agendamentos_eletivos').select('procedimento_nome').eq('profissional_responsavel_id',medicoId).eq('data_prevista',data).eq('situacao','aguardando_bloco').limit(5000)
                ]);
                if(erroConfig)throw erroConfig;if(erroLimites)throw erroLimites;if(erroTotal)throw erroTotal;if(erroRegistros)throw erroRegistros;
                const config=configRows?.[0]||null;
                if(!config)return {ok:true};
                if(!config.ativo)return {ok:false,titulo:'AGENDA INDISPONÍVEL',mensagem:'A agenda deste médico está desativada. Não é possível realizar o agendamento. Escolha outro médico ou entre em contato com a Coordenação.'};
                const dia=new Date(data+'T12:00:00').getDay(),diaISO=dia===0?7:dia;
                if(!(config.dias_semana||[]).map(Number).includes(diaISO))return {ok:false,titulo:'DATA FORA DA ESCALA DO MÉDICO',mensagem:'O médico selecionado não possui atendimento configurado para '+regularAgendaDataFormatada(data)+'. Escolha outra data prevista.'};
                const tipo=agendaTipoProcedimento(procedimento);
                if(!tipo)return {ok:false,titulo:'PROCEDIMENTO NÃO HABILITADO',mensagem:'Não foi possível identificar o tipo de exame correspondente ao procedimento selecionado. Confira o procedimento antes de continuar.'};
                const limiteExame=(limites||[]).find(x=>x.exame_tipo===tipo);
                if(!limiteExame||Number(limiteExame.limite_diario)<=0)return {ok:false,titulo:'PROCEDIMENTO NÃO PERMITIDO PARA ESTE MÉDICO',mensagem:'O médico selecionado não possui autorização de agenda para '+tipo+'. Escolha outro médico ou confira a configuração da agenda.'};
                const quantidadeTotal=Number(total||0),quantidadeExame=(registros||[]).filter(x=>agendaTipoProcedimento(x.procedimento_nome)===tipo).length;
                if(quantidadeExame>=Number(limiteExame.limite_diario))return {ok:false,titulo:'LIMITE DO EXAME ATINGIDO',mensagem:'O limite de '+tipo+' para este médico nesta data já foi atingido ('+quantidadeExame+'/'+Number(limiteExame.limite_diario)+'). Escolha outra data para realizar o agendamento.'};
                const limitesPositivos=(limites||[]).map(x=>Number(x.limite_diario)).filter(x=>x>0),limiteCompartilhado=limitesPositivos.length?Math.max(...limitesPositivos):null;
                if(limiteCompartilhado!==null&&quantidadeTotal>=limiteCompartilhado)return {ok:false,titulo:'CAPACIDADE DIÁRIA ATINGIDA',mensagem:'A capacidade total da agenda deste médico nesta data já foi atingida ('+quantidadeTotal+'/'+limiteCompartilhado+' agendamentos). Escolha outra data para continuar.'};
                return {ok:true};
            }catch(error){
                console.error('Falha ao verificar disponibilidade antes do agendamento:',error);
                return {ok:false,titulo:'NÃO FOI POSSÍVEL VALIDAR A AGENDA',mensagem:'O sistema não conseguiu confirmar os limites e a disponibilidade desta data. Nenhum agendamento foi salvo. Verifique sua conexão e tente novamente.'};
            }
        }
        async function salvarAgendamentoRegular(evento){
            evento.preventDefault();if(!perfilAtual||!['administrador','regulacao','coordenacao'].includes(perfilAtual.role)){await mostrarErroAgendamento('ACESSO NÃO AUTORIZADO','Apenas a Regulação, o Coordenador ou o Administrador podem acessar esta função.');return;}if(!regularConfirmacaoPresencialSISREG?.confirmado){abrirConfirmacaoPresencialSISREG();exibirToast('Confirme presencialmente os dados do paciente e o WhatsApp antes de regularizar.','info');return;}
            const nome=document.getElementById('regularNomePaciente').value.trim(),amb=document.getElementById('regularProntuarioAmb').value.trim(),cpf=document.getElementById('regularCPF').value.replace(/\D/g,''),cns=document.getElementById('regularCNS').value.replace(/\D/g,''),codigo=document.getElementById('regularProcedimentoCodigo').value,procedimento=document.getElementById('regularProcedimentoNome').value,data=document.getElementById('regularDataPrevista').value;
            const profissionalResponsavelId=document.getElementById('regularGastroMedico').value;
            if(!profissionalResponsavelId){regularAtualizarNavegacaoData();await mostrarErroAgendamento('MÉDICO RESPONSÁVEL OBRIGATÓRIO','Selecione o médico responsável antes de preencher ou salvar a data prevista.','regularGastroMedico');return;}
            if(!nome){await mostrarErroAgendamento('PACIENTE OBRIGATÓRIO','Informe o nome completo do paciente.','regularNomePaciente');return;}
            if(!procedimento||!codigo){await mostrarErroAgendamento('PROCEDIMENTO OBRIGATÓRIO','Selecione um procedimento válido no catálogo antes de salvar o agendamento.','regularProcedimentoNome');return;}const opmeSelecionada=document.getElementById('regularOpmeNecessaria')?.value||'';const opmeDescricao=document.getElementById('regularOpmeDescricao')?.value.trim()||'';if(!['true','false'].includes(opmeSelecionada)){await mostrarErroAgendamento('INFORMAÇÃO DE OPME OBRIGATÓRIA','Informe se a cirurgia necessita de OPME: selecione Sim ou Não.','regularOpmeBtnSim');return;}if(opmeSelecionada==='true'&&!opmeDescricao){await mostrarErroAgendamento('DESCRIÇÃO DA OPME OBRIGATÓRIA','Como foi informada a necessidade de OPME, descreva os materiais ou equipamentos necessários.','regularOpmeDescricao');return;}
            if(!data){await mostrarErroAgendamento('DATA PREVISTA OBRIGATÓRIA','Informe a data prevista para o agendamento.','regularDataPrevista');return;}
            if(data<regularAgendaHojeISO()){await mostrarErroAgendamento('DATA NÃO PERMITIDA','A data prevista para a cirurgia não pode ser anterior à data atual. Corrija a data para continuar.','regularDataPrevista');return;}
            if(!regularPacienteAtual&&!cpf&&!cns){await mostrarErroAgendamento('IDENTIFICAÇÃO DO PACIENTE OBRIGATÓRIA','Para cadastrar um novo paciente, informe pelo menos um identificador: CPF ou Cartão SUS (CNS).','regularCPF');return;}
            if(cpf&&!validarDocumentoRegular('regularCPF',true)){await mostrarErroAgendamento('CPF INVÁLIDO',document.getElementById('regularCPFErro')?.textContent||'Confira o CPF informado.','regularCPF');return;}if(cns&&!validarDocumentoRegular('regularCNS',true)){await mostrarErroAgendamento('CARTÃO SUS INVÁLIDO',document.getElementById('regularCNSErro')?.textContent||'Confira o Cartão SUS informado.','regularCNS');return;}
            const disponibilidadeInicial=await regularVerificarDisponibilidadeAntesSalvar(profissionalResponsavelId,data,procedimento);
            if(!disponibilidadeInicial.ok){await mostrarErroAgendamento(disponibilidadeInicial.titulo,disponibilidadeInicial.mensagem,'regularDataPrevista');return;}
            const nascimentoRegular=regularPacienteAtual?.data_nascimento||document.getElementById('regularNascimento').value;
            const idadeRegular=idadeNaData(nascimentoRegular,data);
            if(idadeRegular===null){await mostrarErroAgendamento('DATA DE NASCIMENTO NECESSÁRIA','Informe uma data de nascimento válida antes de regularizar a cirurgia.','regularNascimento');return;}
            if(regularPacienteAtual&&!regularPacienteAtual.data_nascimento){await mostrarErroAgendamento('CADASTRO DO PACIENTE INCOMPLETO','Este paciente ainda não possui data de nascimento cadastrada. Atualize o cadastro do paciente antes de regularizar.','regularNascimento');return;}
            if(idadeRegular<18&&perfilAtual.role==='coordenacao'){await mostrarErroAgendamento('PERMISSÃO NÃO DISPONÍVEL','O perfil Coordenador só pode regularizar pacientes maiores de idade em casos especiais autorizados pela Direção. Para menores, utilize o fluxo da Regulação.');return;}
            if(idadeRegular>=18&&!['administrador','coordenacao'].includes(perfilAtual.role)){await mostrarErroAgendamento('REGULARIZAÇÃO BLOQUEADA','Pacientes com 18 anos ou mais na data prevista só podem ser regularizados pelo Coordenador ou Administrador, em caso especial autorizado pela Direção.');return;}
            if(idadeRegular>=18){const autorizou=await confirmarDialogo({titulo:'Exceção para paciente maior de idade',mensagem:'O paciente terá '+idadeRegular+' anos na data prevista da cirurgia.',detalhes:'A regularização de pacientes com 18 anos ou mais é excepcional e somente pode ocorrer com autorização da Direção. Confirme apenas se esta autorização foi concedida.\\n\\nDeseja prosseguir com a regularização?',tipo:'atencao',textoConfirmar:'Confirmo a autorização da Direção',textoCancelar:'Cancelar'});if(!autorizou)return;}
            const dataConfirmacao=data?new Date(data+'T12:00:00').toLocaleDateString('pt-BR'):'Não informada';
            const medicoSelecionado=document.getElementById('regularGastroMedico').selectedOptions[0]?.textContent||'Não selecionado';
            const confirmou=await confirmarDialogo({mensagem:'Confira os dados abaixo. Ao selecionar “Confirmar agendamento”, o registro será salvo e encaminhado ao Bloco Cirúrgico.',tipo:'agendamento',dados:{nome,procedimento,data:dataConfirmacao,medico:medicoSelecionado,necessidadeUTI:document.getElementById('regularNecessidadeUTI')?.value===''?'Não informado':document.getElementById('regularNecessidadeUTI')?.value==='true'?'Sim':'Não',nomeMae:document.getElementById('regularNomeMae').value.trim(),telefone:document.getElementById('regularTelefone').value.trim(),codigoBloco:regularPacienteAtual?.codigo_paciente||null,amb},textoConfirmar:'Confirmar agendamento',textoCancelar:'Voltar e corrigir'});if(!confirmou)return;
            const btn=document.getElementById('btnSalvarAgendamentoRegular');btn.disabled=true;btn.innerHTML='<i class="fa-solid fa-spinner fa-spin mr-2"></i>Salvando...';
            try{
                const disponibilidadeFinal=await regularVerificarDisponibilidadeAntesSalvar(profissionalResponsavelId,data,procedimento);
                if(!disponibilidadeFinal.ok){await mostrarErroAgendamento(disponibilidadeFinal.titulo,disponibilidadeFinal.mensagem,'regularDataPrevista');return;}
                let pacienteId=regularPacienteAtual?regularPacienteAtual.id:null,codigoBlocoGerado=regularPacienteAtual?.codigo_paciente||null;
                if(!pacienteId){
                    if(cpf){const {data:dupCpf,error:errCpf}=await supabaseClient.from('pacientes').select('id,nome_paciente').eq('cpf',cpf).limit(1);if(errCpf)throw errCpf;if(dupCpf&&dupCpf.length){throw new Error('Já existe um paciente com este CPF ('+dupCpf[0].nome_paciente+'). Pesquise e selecione o cadastro existente.');}}
                    if(cns){const {data:dupCns,error:errCns}=await supabaseClient.from('pacientes').select('id,nome_paciente').eq('cns',cns).limit(1);if(errCns)throw errCns;if(dupCns&&dupCns.length){throw new Error('Já existe um paciente com este Cartão SUS ('+dupCns[0].nome_paciente+'). Pesquise e selecione o cadastro existente.');}}
                    if(amb){const {data:dupAmb,error:errAmb}=await supabaseClient.from('pacientes').select('id,nome_paciente').eq('numero_cadastro_ambulatorio',amb).limit(1);if(errAmb)throw errAmb;if(dupAmb&&dupAmb.length){throw new Error('Já existe um paciente com este prontuário ambulatorial ('+dupAmb[0].nome_paciente+'). Pesquise e selecione o cadastro existente.');}}
                    const payloadPaciente={nome_paciente:nome,data_nascimento:dataInputParaBanco(document.getElementById('regularNascimento').value)||null,cpf:cpf||null,cns:cns||null,numero_cadastro_ambulatorio:amb||null,nome_mae:document.getElementById('regularNomeMae').value.trim()||null,telefone:document.getElementById('regularTelefone').value.trim()||null,endereco:document.getElementById('regularEndereco').value.trim()||null,numero:document.getElementById('regularNumeroEndereco').value.trim()||null,bairro:document.getElementById('regularBairro').value.trim()||null,cep:document.getElementById('regularCEP').value.trim()||null,municipio:document.getElementById('regularMunicipio').value.trim()||null};
                    const {data:novoPaciente,error:erroPaciente}=await supabaseClient.from('pacientes').insert(payloadPaciente).select('id,codigo_paciente').single();if(erroPaciente)throw erroPaciente;pacienteId=novoPaciente.id;codigoBlocoGerado=novoPaciente.codigo_paciente;
                }
                if(regularPacienteAtual){const upd={};if(regularDadosSISREG){for(const [col,id] of [['telefone','regularTelefone'],['endereco','regularEndereco'],['numero','regularNumeroEndereco'],['bairro','regularBairro'],['cep','regularCEP'],['municipio','regularMunicipio'],['numero_cadastro_ambulatorio','regularProntuarioAmb'],['nome_mae','regularNomeMae'],['cpf','regularCPF'],['cns','regularCNS']]){const v=document.getElementById(id).value.trim();if(v&&!regularPacienteAtual[col])upd[col]=v;}}if(regularConfirmacaoPresencialSISREG?.confirmado){const telefoneConfirmado=document.getElementById('regularTelefone').value.trim();if(telefoneConfirmado!==String(regularPacienteAtual.telefone||'').trim())upd.telefone=telefoneConfirmado||null;const prontuarioConfirmado=document.getElementById('regularProntuarioAmb').value.trim();if(prontuarioConfirmado!==String(regularPacienteAtual.numero_cadastro_ambulatorio||'').trim())upd.numero_cadastro_ambulatorio=prontuarioConfirmado||null;}if(Object.keys(upd).length){const {error:eu}=await supabaseClient.from('pacientes').update(upd).eq('id',pacienteId);if(eu)throw eu;}}
                const payload={paciente_id:pacienteId,profissional_responsavel_id:profissionalResponsavelId,procedimento_catalogo_codigo:codigo,procedimento_nome:procedimento,procedimento_codigo_origem:document.getElementById('regularCodigoOrigem').value.trim()||codigo,identificacao_origem:'REGULACAO',id_ss:null,prontuario_legado:amb||null,data_prevista:data,turno_atend:null,turno_cirurgico:document.getElementById('regularTurnoCirurgico')?.value||null,local:document.getElementById('regularLocalCirurgico')?.value.trim()||null,orientacoes_preparo:document.getElementById('regularOrientacoesPreparo')?.value.trim()||null,opme_necessaria:document.getElementById('regularOpmeNecessaria')?.value==='true',opme_descricao:document.getElementById('regularOpmeNecessaria')?.value==='true'?(document.getElementById('regularOpmeDescricao')?.value.trim()||null):null,dados_origem:{origem:regularDadosSISREG?'sisreg':'cadastro_manual_regulacao',observacao:document.getElementById('regularObservacao').value.trim()||null,confirmacao_presencial:regularConfirmacaoPresencialSISREG,necessidade_uti:document.getElementById('regularNecessidadeUTI')?.value===''?null:document.getElementById('regularNecessidadeUTI')?.value==='true'}};
                const profissionalRegulacao=(gastroMedicosRegulacaoCache||[]).find(p=>p.id===profissionalResponsavelId);
                const especialidadeRegulacao=String(profissionalRegulacao?.especialidade||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toUpperCase();
                const idAgendamento=await regulacaoAgendamentoComSenha(payload);if(!idAgendamento)return;cpamBotaoMostrarSucesso(btn,'Agendado','<i class="fa-solid fa-floppy-disk mr-2"></i>Salvar agendamento');exibirToast('Agendamento registrado com sucesso. Paciente vinculado · Prontuário interno do Bloco #'+String(codigoBlocoGerado||'').padStart(7,'0')+'.','sucesso');
                if(!especialidadeRegulacao.includes('GASTRO')){
                    const ehOrtopedia=especialidadeRegulacao.includes('ORTOPED');
                    const dataSisregOrientacao=regularCalcularDataOrientacaoCirurgia(data);
                    let janelaImpressaoDocumentos=null;const imprimirDocumentos=await confirmarDialogo({titulo:'DOCUMENTOS DA REGULAÇÃO',mensagem:'A regulação foi salva com sucesso. Deseja imprimir as guias de encaminhamento e o Cartão de Orientações?',detalhes:'Paciente: '+nome+'\nData da cirurgia: '+dataConfirmacao+'\n\nA impressão reúne as guias de Odontologia e Hemocentro na primeira página e o Cartão de Orientações na segunda página.',tipo:'confirmacao',textoConfirmar:'Imprimir documentos',textoCancelar:'Não imprimir agora',aoConfirmar:()=>{janelaImpressaoDocumentos=window.open('','_blank');}});
                    if(imprimirDocumentos){
                        const dadosImpressao={nome,data,incluirGuiasEncaminhamento:true,janelaImpressao:janelaImpressaoDocumentos};
                        dadosImpressao.dataSisreg=dataSisregOrientacao;
                        if(ehOrtopedia)regularImprimirOrientacoesOrtopedia(dadosImpressao);
                        else regularImprimirOrientacoesCirurgiaGeral(dadosImpressao);
                    }
                }
                try{const {data:agendaGastro,error:erroAgendaGastro}=await supabaseClient.from('gastro_agenda_profissionais').select('profissional_id,turno,hora_inicio,consultorio,ativo').eq('profissional_id',profissionalResponsavelId).eq('ativo',true).maybeSingle();if(erroAgendaGastro)throw erroAgendaGastro;if(agendaGastro&&String(agendaGastro.turno||'').trim()){const imprimir=await confirmarDialogo({titulo:'AGENDAMENTO REGISTRADO',mensagem:'Agendamento da equipe Gastro realizado com sucesso. Deseja imprimir o comprovante?',detalhes:'Paciente: '+nome+'\nProcedimento: '+procedimento+'\nData prevista: '+dataConfirmacao+'\nMédico: '+medicoSelecionado+'\nTurno: '+agendaGastro.turno,tipo:'confirmacao',textoConfirmar:'Sim, imprimir agendamento',textoCancelar:'Não, concluir'});if(imprimir)await regularImprimirAgendamento({nome,procedimento,data,medico:medicoSelecionado,profissionalId:profissionalResponsavelId,codigoBloco:codigoBlocoGerado,id:idAgendamento,turno:agendaGastro.turno,horario:agendaGastro.hora_inicio||'',local:agendaGastro.consultorio||'',especialidade:'Gastroenterologia',nomeMae:document.getElementById('regularNomeMae').value.trim(),orientacoes:document.getElementById('regularOrientacoesPreparo')?.value.trim()||''});}}catch(erroImpressao){console.warn('Impressão Gastro não disponível:',erroImpressao);}
                await limparFormularioRegular(false);
                navegarSistema('pacientesRegulados');
            }catch(error){console.error('Erro ao salvar agendamento eletivo:',error);let mensagemErro='Ocorreu um erro inesperado ao salvar a regulação. Tente novamente. Se o problema persistir, informe a equipe responsável.';const codigoErro=error?.code||error?.cause?.code||'';const textoErro=String(error?.message||'').toLowerCase();if(textoErro.includes('agenda_bloqueada')){await mostrarErroAgendamento('LIMITE DA AGENDA ATINGIDO','A disponibilidade foi alterada durante a confirmação. Nenhum agendamento foi concluído. Escolha outra data e tente novamente.','regularDataPrevista');}else{if(codigoErro==='23505'||textoErro.includes('duplicate key')||textoErro.includes('já existe'))mensagemErro='Não foi possível concluir: já existe um registro com um dos identificadores informados. Pesquise o paciente e confira CPF, Cartão SUS e prontuário ambulatorial.';else if(codigoErro==='23503')mensagemErro='Não foi possível salvar porque um paciente, procedimento ou médico relacionado não foi encontrado ou deixou de estar disponível. Atualize os dados e tente novamente.';else if(codigoErro==='23502')mensagemErro='Há um campo obrigatório que não foi informado. Confira os dados do paciente, procedimento e data prevista.';else if(codigoErro==='42501'||textoErro.includes('row-level security')||textoErro.includes('permission denied'))mensagemErro='Seu perfil não tem permissão para concluir esta operação. Entre em contato com o Administrador se acreditar que isso está incorreto.';else if(textoErro.includes('failed to fetch')||textoErro.includes('network')||textoErro.includes('fetch'))mensagemErro='Não foi possível conectar ao sistema. Verifique sua internet e tente novamente. Os dados não foram confirmados como salvos.';else if(textoErro.includes('timeout')||textoErro.includes('timed out'))mensagemErro='O sistema demorou além do esperado para responder. Verifique a agenda antes de tentar novamente para evitar um registro duplicado.';exibirToast(mensagemErro,'erro');}}
            finally{if(!btn.dataset.cpamSucesso){btn.disabled=false;btn.innerHTML='<i class="fa-solid fa-floppy-disk mr-2"></i>Salvar agendamento';}}
        }
        async function limparFormularioRegular(confirmar=true){
            if(confirmar){const ok=await confirmarDialogo({titulo:'Limpar formulário?',mensagem:'Deseja realmente limpar os dados preenchidos neste agendamento?',detalhes:'As informações ainda não salvas serão perdidas.',tipo:'atencao',textoConfirmar:'Sim, limpar',textoCancelar:'Continuar preenchendo'});if(!ok)return;}
            document.getElementById('formRegularCirurgia').reset();regularConfirmacaoPresencialSISREG=null;regularDadosSISREG=false;fecharConfirmacaoPresencialSISREG();regularLimparSelecaoOpme();gastroLimparMedicoRegular();void gastroAtualizarMedicoRegular();regularPacienteAtual=null;['regularNomePaciente','regularNascimento','regularCPF','regularCNS','regularProntuarioAmb','regularNomeMae','regularTelefone'].forEach(id=>document.getElementById(id).readOnly=false);['regularProcedimentoCodigo','regularProcedimentoNome'].forEach(id=>document.getElementById(id).value='');
            const st=document.getElementById('regularPacienteStatus');st.textContent='Nenhum paciente selecionado';st.className='rounded-full bg-slate-100 px-3 py-1 text-[10px] font-bold text-slate-600';
            document.getElementById('regularPacienteSelecionado').classList.add('hidden');document.getElementById('regularResultadosPaciente').classList.add('hidden');document.getElementById('regularResultadosSISREG')?.classList.add('hidden');document.getElementById('sisregLocalResultado')?.classList.add('hidden');document.getElementById('regularResultadosProcedimento').classList.add('hidden');document.getElementById('regularProcedimentoSelecionado').classList.add('hidden');inicializarFormularioRegular();void regularAtualizarResumoProcedimento();
        }


        function agendaEletivaStatusInfo(status){
            const mapa={
                aguardando_bloco:['Não respondida','bg-amber-50 text-amber-800 border-amber-500'],
                nao_respondida:['Não respondida','bg-amber-50 text-amber-800 border-amber-500'],
                realizada:['Realizada','bg-[#166534] text-white border-[#14532D]'],
                cancelada:['Cancelada','bg-rose-50 text-rose-800 border-rose-600'],
                respondida:['Respondida pelo Bloco','bg-sky-50 text-sky-800 border-sky-600'],
                remarcada:['Remarcada','bg-sky-50 text-sky-800 border-sky-600']
            };
            return mapa[String(status||'').toLowerCase()]||[status||'Não informado','bg-slate-100 text-slate-700 border-slate-500'];
        }
        function agendaEletivaEhGastro(registro,profissional){
            const texto=[profissional?.especialidade,registro?.procedimento_nome].filter(Boolean).join(' ').toLocaleLowerCase('pt-BR');
            return /gastro|endoscop|colonoscop|retossigmoid|gastrostom|sonda de gastrostomia|dilatacao de esofago/.test(texto);
        }
        function selecionarDataAgendaEletiva(data){
            const campo=document.getElementById('filtroDataAgendaEletiva');
            if(campo&&data)campo.value=data;
            atualizarSemanaAgendaEletiva();
        }
        function agendaAoAlterarOpmeBloco(id){
            const seletor=document.getElementById('agenda-opme-'+id),wrap=document.getElementById('agenda-opme-descricao-wrap-'+id),campo=document.getElementById('agenda-opme-descricao-'+id);
            const sim=seletor?.value==='true';
            if(wrap)wrap.classList.toggle('hidden',!sim);
            if(campo){campo.required=sim;if(!sim)campo.value='';}
        }

        async function salvarDadosOperacionaisAgendaEletiva(id){
            if(!['administrador','bloco'].includes(perfilAtual?.role)){
                exibirToast('Somente o Bloco ou o administrador pode editar turno e local.','erro');
                return;
            }
            const turno=document.getElementById('agenda-turno-'+id)?.value||null;
            const local=(document.getElementById('agenda-local-'+id)?.value||'').trim()||null;
            const opmeValor=document.getElementById('agenda-opme-'+id)?.value;
            const opme=opmeValor===''?null:opmeValor==='true';
            const opmeDescricao=opme===true?((document.getElementById('agenda-opme-descricao-'+id)?.value||'').trim()||null):null;
            if(opme===true&&!opmeDescricao){exibirToast('Descreva os materiais/OPME antes de salvar.','erro');document.getElementById('agenda-opme-descricao-'+id)?.focus();return;}
            const observacao=(document.getElementById('agenda-observacao-'+id)?.value||'').trim()||null;
            const botao=document.getElementById('agenda-salvar-'+id);
            if(botao){botao.disabled=true;botao.innerHTML='<i class="fa-solid fa-spinner fa-spin"></i>Salvando';}
            try{
                const {data,error}=await supabaseClient.from('agendamentos_eletivos')
                    .update({turno_cirurgico:turno,local:local,opme_necessaria:opme,opme_descricao:opmeDescricao,observacao_bloco:observacao,dados_origem:{...(agendaEletivaRegistros.find(x=>String(x.id)===String(id))?.dados_origem||{}),payload:{...(agendaEletivaRegistros.find(x=>String(x.id)===String(id))?.dados_origem?.payload||{}),observacao:observacao}}})
                    .eq('id',id).select('id').single();
                if(error)throw error;
                if(!data)throw new Error('Nenhuma alteração foi confirmada.');
                exibirToast('Programação, OPME e observação atualizadas.','sucesso');
                await carregarDadosAgendaEletiva();
            }catch(error){
                console.error('Erro ao salvar dados operacionais da agenda:',error);
                exibirToast('Não foi possível salvar: '+(error.message||'erro inesperado'),'erro');
                if(botao){botao.disabled=false;botao.innerHTML='<i class="fa-solid fa-floppy-disk"></i>Salvar';}
            }
        }

        async function agendaEletivaCarregarCirurgiasVinculadas(registros){
 const lista=Array.isArray(registros)?registros:[];
 const ids=[...new Set(lista.map(r=>r.cirurgia_id).filter(Boolean))];
 const agendas=[...new Set(lista.map(r=>r.id).filter(Boolean))];
 const mapa={};
 const campos='id,agendamento_eletivo_id,paciente_id,Data_da_Cirurgia,Procedimento1,Procedimento2,Procedimento3,Medico,turno_cirurgico,sala_cirurgica,Situaçao';
 const consultas=[];
 if(ids.length)consultas.push(supabaseClient.from('cirurgias').select(campos).in('id',ids));
 if(agendas.length)consultas.push(supabaseClient.from('cirurgias').select(campos).in('agendamento_eletivo_id',agendas));
 const resultados=await Promise.all(consultas);
 for(const resultado of resultados){
  if(resultado.error)throw resultado.error;
  for(const c of resultado.data||[]){mapa[String(c.id)]=c;if(c.agendamento_eletivo_id)mapa[String(c.agendamento_eletivo_id)]=c;}
 }
 return mapa;
}
function agendaEletivaSituacaoDaCirurgia(c){
 const s=String(c?.Situaçao||'').normalize('NFD').replace(/[\\u0300-\\u036f]/g,'').toUpperCase();
 return s.includes('CANCEL')?'cancelada':s.includes('REALIZ')?'realizada':null;
}
async function carregarPendenciasBloco(){
 pendenciasBlocoPagina=1;
 const tabela=document.getElementById('pendenciasBlocoTabela');if(!tabela)return;
 const token=++pendenciasBlocoRequestToken;
 pendenciasBlocoCarregando=true;renderizarPendenciasBloco();
 try{
  const {data,error}=await supabaseClient.from('agendamentos_eletivos')
   .select('id,paciente_id,profissional_responsavel_id,procedimento_nome,procedimento_catalogo_codigo,procedimento_codigo_origem,data_prevista,turno_cirurgico,local,situacao,respondido_por,respondido_em,cirurgia_id,identificacao_origem,opme_necessaria,opme_descricao,observacao_bloco,classificacao_bloco')
   .eq('identificacao_origem','REGULACAO')
   .order('data_prevista',{ascending:true}).limit(100);
  if(error)throw error;if(token!==pendenciasBlocoRequestToken)return;
  const registros=data||[];
  const ids=[...new Set(registros.map(x=>x.paciente_id).filter(Boolean))];
  const profIds=[...new Set(registros.map(x=>x.profissional_responsavel_id).filter(Boolean))];
  const [cirurgias,pacientesResult,profissionaisResult]=await Promise.all([
   agendaEletivaCarregarCirurgiasVinculadas(registros),
   ids.length?supabaseClient.from('pacientes').select('id,nome_paciente,codigo_paciente,cpf,cns,numero_cadastro_ambulatorio').in('id',ids):Promise.resolve({data:[],error:null}),
   profIds.length?supabaseClient.from('profissionais').select('id,nome,nome_abreviado,crm').in('id',profIds):Promise.resolve({data:[],error:null})
  ]);
  if(pacientesResult.error)throw pacientesResult.error;if(profissionaisResult.error)throw profissionaisResult.error;
  if(token!==pendenciasBlocoRequestToken)return;
  for(const registro of registros){
   registro.cirurgia_vinculada=cirurgias[String(registro.cirurgia_id)]||cirurgias[String(registro.id)]||null;
   if(registro.cirurgia_vinculada){
    registro.cirurgia_id=registro.cirurgia_vinculada.id;
    const situacao=agendaEletivaSituacaoDaCirurgia(registro.cirurgia_vinculada);
    if(situacao)registro.situacao=situacao;
    else if(registro.respondido_em||registro.respondido_por||registro.cirurgia_vinculada)registro.situacao='respondida';
   }
  }
  pendenciasBlocoRegistros=registros;
  pendenciasBlocoPacientes={};for(const p of pacientesResult.data||[])pendenciasBlocoPacientes[p.id]=p;
  pendenciasBlocoProfissionais={};for(const p of profissionaisResult.data||[])pendenciasBlocoProfissionais[p.id]=p;
  pendenciasBlocoCarregando=false;renderizarPendenciasBloco();
 }catch(error){
  if(token!==pendenciasBlocoRequestToken)return;
  console.error('Pendências do Bloco:',error);pendenciasBlocoCarregando=false;
  const total=document.getElementById('pendenciasBlocoTotal');if(total)total.textContent='—';
  tabela.innerHTML='<div class="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800"><strong>Não foi possível carregar as pendências.</strong><p class="mt-1 text-xs">'+escaparHtml(error.message||'Tente atualizar a tela.')+'</p></div>';
 }
}
async function carregarDadosAgendaEletiva(){
 pendenciasBlocoPagina=1;
 cpamLoadingAtualizar(12,'Consultando agenda cirúrgica','Buscando a programação e as solicitações');
 const token=++agendaEletivaRequestToken;
 agendaEletivaCarregando=true;renderizarDadosAgendaEletiva();
 try{
  const {data,error}=await supabaseClient.from('agendamentos_eletivos')
   .select('id,paciente_id,profissional_responsavel_id,procedimento_nome,procedimento_catalogo_codigo,procedimento_codigo_origem,data_prevista,turno_atend,turno_cirurgico,local,situacao,respondido_por,respondido_em,prontuario_legado,identificacao_origem,nova_data_sugerida,dados_origem,opme_necessaria,opme_descricao,observacao_bloco,classificacao_bloco,agendamento_anterior_id,cirurgia_id,orientacoes_preparo')
   .order('data_prevista',{ascending:true}).limit(2000);
  if(error)throw error;if(token!==agendaEletivaRequestToken)return;
  const registros=data||[];
  cpamLoadingAtualizar(42,'Carregando dados vinculados','Consultando cirurgias, pacientes e equipe em paralelo');
  const ids=[...new Set(registros.map(x=>x.paciente_id).filter(Boolean))],profissionaisIds=[...new Set(registros.map(x=>x.profissional_responsavel_id).filter(Boolean))];
  const [cirurgias,pacientesResult,profissionaisResult]=await Promise.all([
   agendaEletivaCarregarCirurgiasVinculadas(registros),
   ids.length?supabaseClient.from('pacientes').select('id,nome_paciente,data_nascimento,codigo_paciente,cns,cpf,nome_mae,numero_cadastro_ambulatorio,telefone,municipio,endereco,bairro,cep,numero,sexo').in('id',ids):Promise.resolve({data:[],error:null}),
   profissionaisIds.length?supabaseClient.from('profissionais').select('id,nome,nome_abreviado,crm,especialidade').in('id',profissionaisIds):Promise.resolve({data:[],error:null})
  ]);
  if(pacientesResult.error)throw pacientesResult.error;if(profissionaisResult.error)throw profissionaisResult.error;
  if(token!==agendaEletivaRequestToken)return;
  for(const registro of registros){
   registro.cirurgia_vinculada=cirurgias[String(registro.cirurgia_id)]||cirurgias[String(registro.id)]||null;
   if(registro.cirurgia_vinculada){
    registro.cirurgia_id=registro.cirurgia_vinculada.id;
    const situacaoSincronizada=agendaEletivaSituacaoDaCirurgia(registro.cirurgia_vinculada);
    if(situacaoSincronizada)registro.situacao=situacaoSincronizada;
    else if(registro.respondido_em||registro.respondido_por||registro.cirurgia_vinculada)registro.situacao='respondida';
   }
  }
  const pacientes={};for(const x of pacientesResult.data||[])pacientes[x.id]=x;
  const profissionais={};for(const x of profissionaisResult.data||[])profissionais[x.id]=x;
  agendaEletivaRegistros=registros;agendaEletivaPacientes=pacientes;agendaEletivaProfissionais=profissionais;
  atualizarBadgesAcessoRapido();
  cpamLoadingAtualizar(90,'Organizando programação','Atualizando agenda, pendências e cirurgias do dia');
  agendaEletivaCarregando=false;
  atualizarSemanaAgendaEletiva();renderizarPendenciasBloco();
  cpamLoadingAtualizar(95,'Agenda pronta','Programação e pendências atualizadas');
 }catch(error){
  if(token!==agendaEletivaRequestToken)return;
  console.error('Agenda Cirúrgica Eletiva:',error);agendaEletivaCarregando=false;
  const lista=document.getElementById('agendaPendenciasLista'),dia=document.getElementById('agendaProgramacaoDia'),mensagem=escaparHtml(error.message||'Não foi possível consultar a agenda.');
  if(lista)lista.innerHTML='<p class="rounded-xl border border-rose-200 bg-rose-50 p-4 text-xs text-rose-700">Falha ao carregar as pendências: '+mensagem+'</p>';
  const tabelaPendenciasBloco=document.getElementById('pendenciasBlocoTabela');if(tabelaPendenciasBloco)tabelaPendenciasBloco.innerHTML='<div class="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800"><strong>Não foi possível carregar as pendências.</strong><p class="mt-1 text-xs">'+mensagem+'</p></div>';
  if(dia)dia.innerHTML='<p class="rounded-xl border border-rose-200 bg-rose-50 p-4 text-xs text-rose-700">Falha ao carregar a programação: '+mensagem+'</p>';
  const pacientesHoje=document.getElementById('pacientesHojeTabela');if(pacientesHoje)pacientesHoje.innerHTML='<p class="rounded-xl border border-rose-200 bg-rose-50 p-4 text-xs text-rose-700">Não foi possível carregar os procedimentos: '+mensagem+'</p>';
  const total=document.getElementById('agendaPendenciasTotal');if(total)total.textContent='—';
 }
}
function renderizarDadosAgendaEletiva(){
            const totalEl=document.getElementById('agendaResumoTotal');
            const pendEl=document.getElementById('agendaResumoPendentes');
            const realizadasEl=document.getElementById('agendaResumoRealizadas');
            const canceladasEl=document.getElementById('agendaResumoCanceladas');
            const pendenciasTotal=document.getElementById('agendaPendenciasTotal');
            const lista=document.getElementById('agendaPendenciasLista');
            const dia=document.getElementById('agendaProgramacaoDia');
            if(!lista||!dia)return;
            const selecionada=document.getElementById('filtroDataAgendaEletiva')?.value||'';
            const registrosDia=agendaEletivaRegistros.filter(x=>x.data_prevista===selecionada);
            const pendentesDia=registrosDia.filter(x=>x.situacao==='aguardando_bloco').length;
            const realizadasDia=registrosDia.filter(x=>x.situacao==='realizada').length;
            const canceladasDia=registrosDia.filter(x=>x.situacao==='cancelada').length;
            if(totalEl)totalEl.textContent=String(registrosDia.length);
            if(pendEl)pendEl.textContent=String(pendentesDia);
            if(realizadasEl)realizadasEl.textContent=String(realizadasDia);
            if(canceladasEl)canceladasEl.textContent=String(canceladasDia);
            const hojeAgendaISO=dataLocalISOAgenda(new Date());
            const pendencias=agendaEletivaRegistros.filter(x=>x.situacao==='aguardando_bloco'&&x.data_prevista<hojeAgendaISO);
            if(pendenciasTotal)pendenciasTotal.textContent=agendaEletivaCarregando?'…':String(pendencias.length);
            if(agendaEletivaCarregando){
                lista.innerHTML='<div class="rounded-xl border border-dashed border-amber-200 bg-amber-50/50 px-4 py-5 text-center"><i class="fa-solid fa-spinner fa-spin text-lg text-amber-600"></i><p class="mt-2 text-xs font-semibold text-slate-700">Carregando agendamentos...</p></div>';
                dia.innerHTML='<div class="py-10 text-center text-xs text-slate-500"><i class="fa-solid fa-spinner fa-spin mr-2"></i>Carregando programação...</div>';
                return;
            }
            lista.innerHTML=pendencias.length?pendencias.map(r=>{
                const p=agendaEletivaPacientes[r.paciente_id]||{};
                const nome=p.nome_paciente||'Paciente não identificado';
                const codigo=p.codigo_paciente?'#'+String(p.codigo_paciente).padStart(7,'0'):'';
                const data=gastroFormatarData(r.data_prevista);
                return '<button type="button" onclick="selecionarDataAgendaEletiva(\''+escaparHtml(r.data_prevista)+'\')" class="w-full rounded-xl border border-amber-100 bg-white px-3 py-3 text-left transition hover:border-amber-300 hover:bg-amber-50/60"><span class="flex items-start justify-between gap-2"><strong class="min-w-0 text-xs font-bold text-slate-800">'+escaparHtml(nome)+'</strong><span class="shrink-0 rounded-full bg-amber-50 px-2 py-1 text-[9px] font-bold text-amber-800">'+data+'</span></span><span class="mt-1 block text-[10px] leading-5 text-slate-600">'+escaparHtml(r.procedimento_nome||'Procedimento não informado')+'</span><span class="mt-1 flex flex-wrap gap-x-3 text-[9px] text-slate-500">'+(codigo?'<span>Prontuário bloco '+escaparHtml(codigo)+'</span>':'')+'<span>Turno: '+escaparHtml(r.turno_atend||'—')+'</span></span></button>';
            }).join(''):'<div class="rounded-xl border border-dashed border-slate-200 bg-slate-50 px-4 py-6 text-center"><i class="fa-solid fa-circle-check text-lg text-emerald-600"></i><p class="mt-2 text-xs font-semibold text-slate-700">Nenhuma pendência do Bloco</p></div>';
            dia.innerHTML=registrosDia.length?'<div class="grid grid-cols-1 gap-3 md:grid-cols-2 2xl:grid-cols-3">'+registrosDia.map(r=>{
                const p=agendaEletivaPacientes[r.paciente_id]||{},medico=agendaEletivaProfissionais[r.profissional_responsavel_id]||{};
                const nome=p.nome_paciente||'Paciente não identificado',codigo=p.codigo_paciente?'#'+String(p.codigo_paciente).padStart(7,'0'):'';
                const idade=idadeNaData(p.data_nascimento,r.data_prevista),status=agendaEletivaStatusInfo(r.situacao);
                const payloadOrigem=r.dados_origem?.payload||{},opmeLegado=['1','true','sim','s'].includes(String(payloadOrigem.opme??'').trim().toLowerCase());
                const opmeAtual=r.opme_necessaria===null||r.opme_necessaria===undefined?opmeLegado:!!r.opme_necessaria;
                const orientacao=String(r.opme_descricao||payloadOrigem['ORIENTAÇAO_SS']||payloadOrigem['ORIENTAÇÃO_SS']||'').trim();
                const preparo=String(r.orientacoes_preparo||r.orientacao_preparo||r.instrucoes_preparo||r.preparo_exame||payloadOrigem.orientacoes_preparo||payloadOrigem.orientacao_preparo||'').trim();
                const horario=String(r.horario_atendimento||r.horario||r.hora_agendamento||r.hora_atend||payloadOrigem.horario_atendimento||payloadOrigem.horario||'').trim();
                const podeEditarAgenda=['administrador','bloco'].includes(perfilAtual?.role);
                const ehGastro=agendaEletivaEhGastro(r,medico);
                const turno=r.turno_cirurgico||r.turno_atend||'',local=r.local||'';
                const turnoOptions=['MANHÃ','TARDE','NOITE','MADRUGADA'];
                const seletorTurno=turnoOptions.map(op=>'<option value="'+op+'" '+(String(turno).toUpperCase()===op?'selected':'')+'>'+op+'</option>').join('');
                const seletorLocal='<option value="">Definir local</option>'+['BLOCO CIRÚRGICO','PEQUENAS CIRURGIAS'].map(op=>'<option value="'+op+'" '+(local.toLocaleUpperCase('pt-BR')===op?'selected':'')+'>'+op+'</option>').join('');
                const opmeCampo=podeEditarAgenda?'<div class="min-w-0"><label for="agenda-opme-'+r.id+'" class="mb-1 block text-[11px] font-semibold text-slate-600">OPME necessária?</label><select id="agenda-opme-'+r.id+'" onchange="agendaAoAlterarOpmeBloco(&quot;'+r.id+'&quot;)" class="w-full rounded-lg border border-slate-200 bg-white h-9 px-2 text-[13px] font-semibold text-slate-800"><option value="false" '+(!opmeAtual?'selected':'')+'>Não</option><option value="true" '+(opmeAtual?'selected':'')+'>Sim</option></select></div>':'<div class="min-w-0"><span class="block text-[11px] font-semibold text-slate-500">OPME</span><strong class="text-xs '+(opmeAtual?'text-violet-700':'text-slate-600')+'">'+(opmeAtual?'Sim':'Não')+'</strong></div>';
                const campoDescricaoOpme='<div id="agenda-opme-descricao-wrap-'+r.id+'" class="min-w-0 '+(!opmeAtual&&!orientacao?'hidden':'')+'"><label for="agenda-opme-descricao-'+r.id+'" class="mb-1 block text-[11px] font-semibold text-slate-600">Descrição da OPME</label>'+(podeEditarAgenda?'<input id="agenda-opme-descricao-'+r.id+'" value="'+escaparHtml(orientacao)+'" placeholder="Descreva a OPME" class="w-full min-w-0 rounded-lg border border-slate-200 bg-white h-9 px-2 text-[13px]">':'<p class="text-xs text-slate-700">'+escaparHtml(orientacao||'—')+'</p>')+'</div>';
                const campoTurno=podeEditarAgenda?'<select id="agenda-turno-'+r.id+'" aria-label="Turno" class="w-full min-w-0 rounded-lg border border-slate-200 bg-white h-9 px-2 text-[13px]"><option value="">Definir turno</option>'+seletorTurno+'</select>':'<span class="text-[13px]">'+escaparHtml(turno||'—')+'</span>';
                const campoLocal=podeEditarAgenda?'<select id="agenda-local-'+r.id+'" aria-label="Local" class="w-full min-w-0 rounded-lg border border-slate-200 bg-white h-9 px-2 text-[13px]">'+seletorLocal+'</select>':'<span class="text-[13px]">'+escaparHtml(local||'A definir')+'</span>';
                const observacaoRegulacao=String(r.dados_origem?.payload?.observacao||r.dados_origem?.observacao||r.observacao_bloco||'').trim();const campoObs=podeEditarAgenda?'<textarea id="agenda-observacao-'+r.id+'" maxlength="1000" rows="2" placeholder="Observação do agendamento" class="w-full min-w-0 rounded-lg border border-slate-200 bg-white px-2 py-2 text-[13px]">'+escaparHtml(observacaoRegulacao)+'</textarea>':'<p class="whitespace-pre-wrap text-xs text-slate-700">'+escaparHtml(observacaoRegulacao||'—')+'</p>';
                const pendente=r.situacao==='aguardando_bloco';
                const acao=podeEditarAgenda?(pendente&&!r.nova_data_sugerida?'<div class="flex flex-wrap items-center gap-2"><button type="button" onclick="salvarDadosOperacionaisAgendaEletiva(&quot;'+r.id+'&quot;)" id="agenda-salvar-'+r.id+'" class="inline-flex min-h-9 items-center justify-center rounded-lg bg-emerald-700 px-4 py-2 text-xs font-bold text-white shadow-sm transition hover:bg-emerald-800"><i class="fa-solid fa-floppy-disk mr-2"></i>Salvar</button><button type="button" onclick="abrirRegistroCirurgiaDoAgendamento(&quot;'+r.id+'&quot;)" class="inline-flex min-h-9 items-center justify-center rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-600 transition hover:bg-slate-50"><i class="fa-solid fa-clipboard-check mr-2 text-emerald-700"></i>Responder</button></div>':!pendente?'<button type="button" onclick="abrirRegistroCirurgiaDoAgendamento(&quot;'+r.id+'&quot;)" class="inline-flex min-h-9 items-center justify-center rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2 text-xs font-bold text-emerald-800 transition hover:bg-emerald-100"><i class="fa-solid fa-pen-to-square mr-2"></i>Editar cirurgia</button>':'<span class="inline-flex rounded-full border px-2.5 py-1 text-[10px] font-bold border-amber-200 bg-amber-50 text-amber-800">Remarcação solicitada</span>'):'<span class="inline-flex rounded-full border px-2.5 py-1 text-[10px] font-bold '+(r.nova_data_sugerida?'border-amber-200 bg-amber-50 text-amber-800':status[1])+'">'+(r.nova_data_sugerida?'Remarcação solicitada':status[0])+'</span>';
                const aviso=r.nova_data_sugerida?'<span class="mt-1 block text-[10px] text-amber-700">Nova data sugerida: '+gastroFormatarData(r.nova_data_sugerida)+'</span>':'';
                const resumoDetalhes=[horario?'Atendimento: '+horario:'',opmeAtual?'OPME necessária':'',observacaoRegulacao?'Com observação':'',preparo?'Com orientações de preparo':''].filter(Boolean).join(' · ')||'OPME, observações e orientações complementares';
                return '<article class="min-w-0 rounded-xl border border-slate-200 bg-white p-3.5 shadow-sm transition hover:border-slate-300 sm:p-4"><header class="mb-3 flex items-start justify-between gap-2"><div class="min-w-0"><h4 class="break-words text-[15px] font-bold leading-snug text-slate-900">'+escaparHtml(nome)+'</h4><p class="mt-0.5 text-xs font-medium text-slate-500">'+(idade===null?'Idade não informada':idade+' anos')+'</p></div><div class="flex shrink-0 flex-col items-end gap-1"><span class="rounded-full bg-slate-100 px-2.5 py-1 text-[9px] font-bold tracking-wide text-slate-600">'+escaparHtml(String(turno||'Turno a definir').toLocaleUpperCase('pt-BR'))+'</span><span class="rounded-full border px-2.5 py-1 text-[9px] font-bold '+(r.nova_data_sugerida?'border-amber-200 bg-amber-50 text-amber-800':status[1])+'">'+(r.nova_data_sugerida?'Remarcação solicitada':status[0])+'</span></div></header><div class="mb-3 grid grid-cols-1 gap-2 border-y border-slate-100 py-2.5 sm:grid-cols-2"><div class="min-w-0"><span class="block text-[10px] font-semibold uppercase tracking-wide text-slate-400">Prontuário</span><strong class="break-words text-xs font-semibold text-slate-700">'+(codigo?escaparHtml(codigo):'—')+'</strong></div><div class="min-w-0"><span class="block text-[10px] font-semibold uppercase tracking-wide text-slate-400">Procedimento / exame</span><strong class="block break-words text-xs font-semibold leading-snug text-slate-800">'+escaparHtml(r.procedimento_nome||'Procedimento não informado')+'</strong></div><div class="min-w-0 sm:col-span-2"><span class="block text-[10px] font-semibold uppercase tracking-wide text-slate-400">Médico solicitante</span><span class="block break-words text-xs text-slate-700">'+escaparHtml(medico.nome_abreviado||medico.nome||'Médico não informado')+'</span></div></div><section class="grid grid-cols-2 gap-2.5"><label class="min-w-0"><span class="mb-1 block text-[10px] font-semibold uppercase tracking-wide text-slate-500">Turno</span>'+campoTurno+'</label><label class="min-w-0"><span class="mb-1 block text-[10px] font-semibold uppercase tracking-wide text-slate-500">Local</span>'+campoLocal+'</label></section><details class="mt-3 rounded-lg border border-slate-200 bg-slate-50/70"><summary class="flex cursor-pointer list-none items-center justify-between gap-2 px-3 py-2.5 text-xs font-semibold text-slate-700 marker:hidden"><span class="min-w-0"><i class="fa-solid fa-clipboard-list mr-2 text-teal-700"></i>Detalhes e preparo <span class="ml-1 block truncate text-[10px] font-normal text-slate-500 sm:inline">'+escaparHtml(resumoDetalhes)+'</span></span><i class="fa-solid fa-chevron-down shrink-0 text-[10px] text-slate-400"></i></summary><div class="grid grid-cols-1 gap-3 border-t border-slate-200 p-3 sm:grid-cols-2">'+(horario?'<div><span class="mb-1 block text-[11px] font-semibold text-slate-600">Horário do atendimento</span><p class="text-xs text-slate-700">'+escaparHtml(horario)+'</p></div>':'')+opmeCampo+campoDescricaoOpme+'<div class="min-w-0 sm:col-span-2"><label for="agenda-observacao-'+r.id+'" class="mb-1 block text-[11px] font-semibold text-slate-600">Observação</label>'+campoObs+'</div>'+(preparo?'<div class="sm:col-span-2"><span class="mb-1 block text-[11px] font-semibold text-slate-600">Orientações / preparo cirúrgico</span><p class="whitespace-pre-wrap text-xs leading-relaxed text-slate-700">'+escaparHtml(preparo)+'</p></div>':'')+'</div></details><footer class="mt-3 flex flex-wrap items-center justify-between gap-2">'+acao+aviso+'<div class="flex flex-wrap items-center justify-end gap-2"><button type="button" onclick="imprimirResumoAgendamentoRegulacao(&quot;'+r.id+'&quot;)" class="inline-flex min-h-9 items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"><i class="fa-solid fa-clock-rotate-left"></i>Resumo completo</button>'+(ehGastro?'<button type="button" onclick="agendaEletivaImprimirAgendamento(&quot;'+r.id+'&quot;)" class="inline-flex min-h-9 items-center justify-center gap-2 rounded-lg px-3 py-2 text-xs font-semibold text-slate-500 transition hover:bg-slate-50 hover:text-slate-700"><i class="fa-solid fa-print"></i>Imprimir agendamento</button>':'<button type="button" onclick="agendaEletivaImprimirAgendamento(&quot;'+r.id+'&quot;,&quot;aviso_cirurgia&quot;)" class="inline-flex min-h-9 items-center justify-center gap-2 rounded-lg border border-emerald-800 bg-white px-3 py-2 text-xs font-bold text-emerald-800 transition hover:bg-emerald-50"><i class="fa-solid fa-print"></i>Aviso de Cirurgia</button>')+'</div></footer></article>'
            }).join('')+'</div>':'<div class="rounded-lg border border-dashed border-slate-200 px-4 py-8 text-center"><i class="fa-solid fa-calendar-day text-xl text-slate-300"></i><p class="mt-2 text-xs font-semibold text-slate-600">Nenhum agendamento nesta data</p><p class="mt-1 text-[10px] text-slate-400">Escolha outra data ou consulte as pendências do Bloco.</p></div>';
        }


        function agendaEletivaImprimirProgramacaoDia(){
            if(agendaEletivaCarregando){exibirToast('Aguarde o carregamento da programação antes de imprimir.','aviso');return;}
            const dataISO=document.getElementById('filtroDataAgendaEletiva')?.value||'';
            if(!dataISO){exibirToast('Selecione uma data para imprimir a programação.','aviso');return;}
            const registros=agendaEletivaRegistros.filter(r=>r.data_prevista===dataISO);
            const dataObj=new Date(dataISO+'T12:00:00');
            const dataExtenso=dataObj.toLocaleDateString('pt-BR',{weekday:'long',day:'2-digit',month:'long',year:'numeric'});
            const dataTitulo=dataObj.toLocaleDateString('pt-BR',{day:'2-digit',month:'2-digit',year:'numeric'});
            const janela=window.open('','_blank');
            if(!janela){exibirToast('O navegador bloqueou a janela de impressão. Autorize pop-ups para este sistema e tente novamente.','aviso');return;}
            const linhas=registros.map((r,index)=>{
                const paciente=agendaEletivaPacientes[r.paciente_id]||{};
                const medico=agendaEletivaProfissionais[r.profissional_responsavel_id]||{};
                const payloadOrigem=r.dados_origem?.payload||{};
                const nome=paciente.nome_paciente||'Paciente não identificado';
                const prontuario=paciente.codigo_paciente?'#'+String(paciente.codigo_paciente).padStart(7,'0'):'—';
                const idade=idadeNaData(paciente.data_nascimento,r.data_prevista);
                const procedimento=r.procedimento_nome||'Procedimento não informado';
                const profissional=medico.nome_abreviado||medico.nome||'Não informado';
                const turno=r.turno_cirurgico||r.turno_atend||'Não definido';
                const local=r.local||'Não definido';
                const horario=String(r.horario_atendimento||r.horario||r.hora_agendamento||r.hora_atend||payloadOrigem.horario_atendimento||payloadOrigem.horario||'').trim();
                const opmeLegado=['1','true','sim','s'].includes(String(payloadOrigem.opme??'').trim().toLowerCase());
                const opme=r.opme_necessaria===null||r.opme_necessaria===undefined?opmeLegado:!!r.opme_necessaria;
                const descricaoOpme=String(r.opme_descricao||payloadOrigem['ORIENTAÇAO_SS']||payloadOrigem['ORIENTAÇÃO_SS']||'').trim();
                const observacao=String(payloadOrigem.observacao||r.dados_origem?.observacao||r.observacao_bloco||'').trim();
                const preparo=String(r.orientacoes_preparo||r.orientacao_preparo||r.instrucoes_preparo||r.preparo_exame||payloadOrigem.orientacoes_preparo||payloadOrigem.orientacao_preparo||'').trim();
                const status=agendaEletivaStatusInfo(r.situacao)[0];
                const idadeTexto=idade===null?'Idade não informada':idade+' anos';
                const celula=(valor)=>escaparHtml(String(valor||'—'));
                return '<tr><td class="col-num">'+(index+1)+'</td><td class="patient"><strong>'+celula(nome)+'</strong><span>Prontuário: '+celula(prontuario)+' · '+celula(idadeTexto)+'</span></td><td class="procedure">'+celula(procedimento)+'</td><td>'+celula(profissional)+'</td><td class="shift"><strong>'+celula(turno)+'</strong><span>'+celula(local)+'</span>'+(horario?'<span>Horário: '+celula(horario)+'</span>':'')+'</td><td class="opme"><strong class="'+(opme?'yes':'no')+'">'+(opme?'SIM':'NÃO')+'</strong>'+(descricaoOpme?'<span>'+celula(descricaoOpme)+'</span>':'')+'</td><td class="notes">'+(observacao?'<strong>Observação:</strong> '+celula(observacao):'—')+(preparo?'<span><strong>Preparo:</strong> '+celula(preparo)+'</span>':'')+'</td><td>'+celula(status)+'</td></tr>';
            }).join('');
            const html='<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Programação Cirúrgica · '+escaparHtml(dataTitulo)+'</title><style>'+
            '*{box-sizing:border-box}html,body{margin:0;background:#eef2f0;color:#1f2937;font-family:Inter,"Segoe UI",Arial,sans-serif}body{padding:22px}.toolbar{display:flex;justify-content:flex-end;gap:8px;max-width:1500px;margin:0 auto 12px}.toolbar button{border:1px solid #174b3f;border-radius:8px;background:#174b3f;color:#fff;padding:10px 16px;font-size:13px;font-weight:700;cursor:pointer}.sheet{max-width:1500px;margin:0 auto;background:#fff;padding:24px;box-shadow:0 4px 22px rgba(15,23,42,.10)}.institution{display:grid;grid-template-columns:110px minmax(0,1fr) 110px;align-items:center;gap:14px;padding-bottom:12px;border-bottom:2px solid #1d5548}.institution img{display:block;width:100%;height:58px;object-fit:contain}.institution-name{text-align:center;color:#173f36;line-height:1.45}.institution-name strong{display:block;font-size:14px;letter-spacing:.35px}.institution-name span{display:block;font-size:11px;font-weight:700;letter-spacing:1px;color:#547168}.doc-title{padding:13px 0 10px;text-align:left}.doc-title h1{margin:0;color:#174b3f;font-size:20px;line-height:1.2;font-weight:800}.doc-title p{margin:4px 0 0;color:#64748b;font-size:12px;text-transform:capitalize}.summary{display:flex;flex-wrap:wrap;gap:8px;margin:0 0 12px}.summary span{border:1px solid #d8e3dd;border-radius:6px;background:#f5f8f6;padding:6px 10px;font-size:10px;color:#475569}.summary strong{color:#173f36;font-size:12px}.table-wrap{width:100%;overflow-x:auto}table{width:100%;border-collapse:collapse;table-layout:fixed;font-size:9px;line-height:1.35}thead{display:table-header-group}th{background:#eaf1ed;color:#24483d;text-align:left;font-size:8px;letter-spacing:.35px;text-transform:uppercase;padding:8px 6px;border:1px solid #cbd8d1}td{vertical-align:top;padding:7px 6px;border:1px solid #d8e1dc;overflow-wrap:anywhere}tbody tr:nth-child(even){background:#fafcfb}tr{break-inside:avoid;page-break-inside:avoid}.col-num{width:3%;text-align:center}.patient{width:17%}.procedure{width:17%}.shift{width:10%}.opme{width:12%}.notes{width:19%}.patient strong,.shift strong,.opme strong{display:block;color:#263b35}.patient span,.shift span,.opme span,.notes span{display:block;margin-top:3px;color:#52645a}.opme .yes{color:#6d28d9}.opme .no{color:#64748b}.empty{text-align:center;padding:22px!important;color:#64748b}.footer{display:flex;justify-content:space-between;gap:12px;margin-top:12px;padding-top:8px;border-top:1px solid #d8e1dc;color:#64748b;font-size:9px}.screen-note{max-width:1500px;margin:9px auto 0;color:#64748b;font-size:10px;text-align:right}@media(max-width:760px){body{padding:8px}.sheet{padding:14px}.institution{grid-template-columns:52px minmax(0,1fr) 52px;gap:6px}.institution img{height:38px}.institution-name strong{font-size:9px;line-height:1.25}.institution-name span{font-size:7px;letter-spacing:.5px}.doc-title h1{font-size:17px}.table-wrap{width:100%;overflow-x:auto;-webkit-overflow-scrolling:touch}table{min-width:900px}.toolbar{position:sticky;top:0;z-index:5;flex-wrap:wrap;padding:4px 0;background:#eef2f0}.toolbar button{min-height:44px;flex:1 1 180px}.screen-note{text-align:left;line-height:1.5;padding:0 3px}}@page{size:A4 landscape;margin:8mm 8mm 17mm}@media print{html,body{background:#fff!important;padding:0!important;-webkit-print-color-adjust:exact!important;print-color-adjust:exact!important}.toolbar,.screen-note{display:none!important}.sheet{max-width:none;margin:0;padding:0;box-shadow:none}.institution{grid-template-columns:95px minmax(0,1fr) 95px;gap:10px}.institution img{height:48px}.doc-title{padding:9px 0 7px}.doc-title h1{font-size:15pt}.doc-title p{font-size:8pt}.summary{margin-bottom:8px}.summary span{padding:4px 7px}table{font-size:7.2pt;line-height:1.22}th{font-size:6.5pt;padding:5px 4px}td{padding:5px 4px}.footer{position:fixed;left:0;right:0;bottom:0;margin:0;padding:4px 0 0;border-top:1px solid #cbd8d1;display:flex;flex-direction:column;align-items:center;gap:2px;text-align:center;font-size:7pt;line-height:1.25}}'+
            '</style></head><body><div class="toolbar"><button type="button" onclick="window.focus();window.print()"> <span aria-hidden="true">⎙</span> Salvar / Imprimir PDF</button><button type="button" onclick="window.close()">Fechar</button></div><main class="sheet"><header class="institution"><img src="/LOGO-CPAM.svg" alt="Logo CPAM"><div class="institution-name"><strong>COMPLEXO PEDIÁTRICO ARLINDA MARQUES</strong><span>CPAM · BLOCO CIRÚRGICO</span></div><img src="/SESPB.png" alt="Secretaria de Estado da Saúde da Paraíba"></header><section class="doc-title"><h1>Programação Cirúrgica do Dia</h1><p>'+escaparHtml(dataExtenso)+'</p></section><div class="summary"><span>Agendamentos: <strong>'+registros.length+'</strong></span><span>Turnos e locais conforme programação confirmada pelo Bloco</span></div><div class="table-wrap"><table><thead><tr><th class="col-num">Nº</th><th class="patient">Paciente / prontuário</th><th class="procedure">Procedimento</th><th>Profissional</th><th class="shift">Turno / local</th><th class="opme">OPME</th><th class="notes">Observações / preparo</th><th>Situação</th></tr></thead><tbody>'+(linhas||'<tr><td colspan="8" class="empty">Nenhum agendamento cadastrado para esta data.</td></tr>')+'</tbody></table></div><footer class="footer"><span><strong>Bloco Cirúrgico</strong> · Complexo Pediátrico Arlinda Marques</span><span>Desenvolvido internamente</span></footer></main><p class="screen-note">No celular: toque em “Salvar / Imprimir PDF” e escolha “Salvar como PDF” no menu de impressão. Formato A4 horizontal.</p><script>window.addEventListener("load",function(){window.focus();});<\/script></body></html>';
            janela.document.open();janela.document.write(html);janela.document.close();
        }

        function agendaEletivaImprimirAgendamento(id,tipoDocumento='agendamento'){
            const registro=agendaEletivaRegistros.find(x=>String(x.id)===String(id));
            if(!registro){exibirToast('Agendamento não encontrado. Atualize a programação e tente novamente.','erro');return;}
            const paciente=agendaEletivaPacientes[registro.paciente_id]||{};
            const medico=agendaEletivaProfissionais[registro.profissional_responsavel_id]||{};
            if(!paciente.nome_paciente){exibirToast('Os dados do paciente ainda não foram carregados. Atualize a programação e tente novamente.','aviso');return;}
            regularImprimirAgendamento({
                nome:paciente.nome_paciente,
                procedimento:registro.procedimento_nome||'Procedimento não informado',
                codigoProcedimento:registro.procedimento_codigo_origem||registro.procedimento_catalogo_codigo||registro.procedimento_codigo||'',
                dataNascimento:paciente.data_nascimento||'',
                tipoDocumento:tipoDocumento,
                data:gastroFormatarData(registro.data_prevista),
                medico:medico.nome_abreviado||medico.nome||'Médico não informado',
                codigoBloco:paciente.codigo_paciente||'',
                nomeMae:paciente.nome_mae||'',
                especialidade:medico.especialidade||'',
                turno:registro.turno_cirurgico||registro.turno_atend||'',
                horario:registro.horario_atendimento||'',
                orientacoes:registro.orientacoes_preparo||''
            });
        }

        async function abrirRespostaAgendaEletiva(id){
            if(!['administrador','bloco'].includes(perfilAtual?.role)){exibirToast('Apenas o Bloco ou o administrador pode responder.','erro');return;}
            const registro=agendaEletivaRegistros.find(x=>String(x.id)===String(id));
            if(!registro||registro.situacao!=='aguardando_bloco'){exibirToast('Este agendamento não está aguardando resposta do Bloco.','erro');return;}
            const overlay=document.createElement('div');overlay.className='fixed inset-0 z-[9999] flex items-center justify-center overflow-y-auto bg-slate-950/50 p-3';
            overlay.innerHTML='<section role="dialog" aria-modal="true" class="my-auto w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl"><div class="flex items-start justify-between gap-3"><div><h3 class="text-base font-extrabold text-slate-900">Solicitar remarcação</h3><p class="mt-1 text-xs text-slate-500">'+escaparHtml((agendaEletivaPacientes[registro.paciente_id]||{}).nome_paciente||'Paciente')+' · '+escaparHtml(registro.procedimento_nome||'Cirurgia')+'</p></div><button type="button" data-fechar class="rounded-lg px-2 py-1 text-slate-500 hover:bg-slate-100" aria-label="Fechar"><i class="fa-solid fa-xmark"></i></button></div><div class="mt-4 grid gap-2"><button type="button" data-acao="remarcacao" class="rounded-lg border border-amber-200 bg-amber-50 px-3 py-3 text-left text-sm font-bold text-amber-800"><i class="fa-solid fa-calendar-plus mr-2"></i>Solicitar remarcação</button></div><div data-detalhes class="mt-3 hidden space-y-3"></div><div class="mt-4 flex justify-end gap-2"><button type="button" data-fechar class="rounded-lg border border-slate-300 px-3 py-2 text-xs font-bold text-slate-600">Fechar</button><button type="button" data-confirmar class="hidden rounded-lg bg-slate-900 px-4 py-2 text-xs font-bold text-white">Confirmar resposta</button></div></section>';
            document.body.appendChild(overlay);
            const detalhes=overlay.querySelector('[data-detalhes]'),confirmar=overlay.querySelector('[data-confirmar]');let acaoAtual=null;
            const fechar=()=>overlay.remove();overlay.querySelectorAll('[data-fechar]').forEach(b=>b.addEventListener('click',fechar));
            overlay.addEventListener('click',e=>{if(e.target===overlay)fechar();});
            overlay.querySelectorAll('[data-acao]').forEach(btn=>btn.addEventListener('click',async()=>{
                acaoAtual=btn.dataset.acao;overlay.querySelectorAll('[data-acao]').forEach(b=>b.classList.remove('ring-2','ring-slate-500'));btn.classList.add('ring-2','ring-slate-500');
                detalhes.classList.remove('hidden');confirmar.classList.remove('hidden');
                if(acaoAtual==='realizada'){detalhes.innerHTML='<p class="rounded-lg bg-emerald-50 p-3 text-xs text-emerald-800">Confirme para registrar esta cirurgia como realizada.</p>';confirmar.textContent='Confirmar realização';}
                if(acaoAtual==='remarcacao'){detalhes.innerHTML='<label class="block text-xs font-semibold text-slate-700">Nova data sugerida pela equipe do Bloco<input type="date" data-data class="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"></label><label class="block text-xs font-semibold text-slate-700">Observação para a Regulação<textarea data-obs rows="2" maxlength="1000" class="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" placeholder="Informe o motivo ou detalhes da solicitação"></textarea></label><p class="text-[10px] text-amber-800">A Regulação continuará responsável por confirmar e criar o novo agendamento. Esta ação apenas registra a solicitação.</p>';confirmar.textContent='Enviar solicitação à Regulação';}
                if(acaoAtual==='cancelada'){
                    detalhes.innerHTML='<label class="block text-xs font-semibold text-slate-700">Motivo do cancelamento<select data-motivo class="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"><option value="">Carregando motivos...</option></select></label><label class="block text-xs font-semibold text-slate-700">Responsabilidade<select data-resp class="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"><option value="">Selecione</option><option value="PACIENTE">Paciente</option><option value="EXTRA-PACIENTE">Extra-paciente</option></select></label><label data-outro-wrap class="hidden block text-xs font-semibold text-slate-700">Descreva o motivo “Outro”<input data-outro maxlength="300" class="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"></label>';
                    confirmar.textContent='Confirmar cancelamento';
                    try{const q=await supabaseClient.from('cancelamentos').select('id_cancelamento,motivo,tipo').order('tipo').order('motivo');if(q.error)throw q.error;const sel=detalhes.querySelector('[data-motivo]');sel.innerHTML='<option value="">Selecione o motivo</option>'+(q.data||[]).map(x=>'<option value="'+x.id_cancelamento+'" data-tipo="'+escaparHtml(x.tipo)+'">'+escaparHtml(x.motivo)+'</option>').join('');sel.addEventListener('change',()=>{const opt=sel.selectedOptions[0],tipo=opt?.dataset.tipo||'';const resp=detalhes.querySelector('[data-resp]');if(tipo==='PACIENTE'||tipo==='EXTRA-PACIENTE'){resp.value=tipo;resp.disabled=true;}else{resp.disabled=false;resp.value='';}detalhes.querySelector('[data-outro-wrap]').classList.toggle('hidden',!/^outro$/i.test(opt?.textContent?.split(' - ').pop()?.trim()||opt?.textContent||''));});}catch(err){detalhes.querySelector('[data-motivo]').innerHTML='<option value="">Falha ao carregar motivos</option>';exibirToast('Não foi possível carregar os motivos: '+(err.message||''),'erro');}
                }
            }));
            confirmar.addEventListener('click',async()=>{
                if(!acaoAtual)return;confirmar.disabled=true;confirmar.textContent='Salvando...';
                try{
                    const {data:userData}=await supabaseClient.auth.getUser(),uid=userData?.user?.id||null;
                    let patch={atualizado_em:new Date().toISOString()};
                    if(acaoAtual==='realizada'){patch.situacao='realizada';patch.respondido_em=new Date().toISOString();patch.respondido_por=uid;}
                    if(acaoAtual==='remarcacao'){
                        const data=detalhes.querySelector('[data-data]')?.value,obs=(detalhes.querySelector('[data-obs]')?.value||'').trim();
                        if(!data)throw new Error('Informe a nova data sugerida.');
                        if(data<=registro.data_prevista)throw new Error('A nova data sugerida deve ser posterior à data original.');
                        patch.nova_data_sugerida=data;patch.observacao_bloco=obs||'Remarcação solicitada pelo Bloco Cirúrgico.';
                    }
                    if(acaoAtual==='cancelada'){
                        const sel=detalhes.querySelector('[data-motivo]'),motivoId=sel?.value,resp=detalhes.querySelector('[data-resp]')?.value,outro=(detalhes.querySelector('[data-outro]')?.value||'').trim(),motivo=sel?.selectedOptions?.[0]?.textContent||'';
                        if(!motivoId)throw new Error('Selecione o motivo do cancelamento.');
                        if(!resp)throw new Error('Selecione a responsabilidade do cancelamento.');
                        if(/^outro$/i.test(motivo.trim())&&!outro)throw new Error('Descreva o motivo classificado como Outro.');
                        patch.situacao='cancelada';patch.id_cancelamento=Number(motivoId);patch.responsabilidade_cancelamento=resp;patch.observacao_cancelamento=/^outro$/i.test(motivo.trim())?'Outro-'+outro:null;patch.respondido_em=new Date().toISOString();patch.respondido_por=uid;
                    }
                    const {data,error}=await supabaseClient.from('agendamentos_eletivos').update(patch).eq('id',id).eq('situacao','aguardando_bloco').select('id').single();
                    if(error)throw error;if(!data)throw new Error('A resposta não foi gravada. Atualize a agenda e tente novamente.');
                    fechar();exibirToast(acaoAtual==='remarcacao'?'Solicitação enviada à Regulação. A nova data ainda depende de confirmação.':'Resposta do Bloco registrada com sucesso.','sucesso');if(!document.getElementById('secPendenciasBloco')?.classList.contains('hidden'))await carregarPendenciasBloco();else await carregarDadosAgendaEletiva();
                }catch(err){console.error(err);exibirToast(err.message||'Não foi possível registrar a resposta.','erro');confirmar.disabled=false;confirmar.textContent='Tentar novamente';}
            });
        }

        function atualizarBadgesAcessoRapido(){
 const hoje=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Fortaleza',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
 const registros=Array.isArray(agendaEletivaRegistros)?agendaEletivaRegistros:[];
 const ativos=registros.filter(r=>r.situacao!=='cancelada');
 const doDia=ativos.filter(r=>String(r.data_prevista||'').slice(0,10)===hoje);
 const pendencias=registros.filter(r=>r.situacao==='aguardando_bloco'&&String(r.data_prevista||'').slice(0,10)<hoje);
 const filaRegulacao=registros.filter(r=>r.identificacao_origem==='REGULACAO'&&r.situacao!=='cancelada');
 const proximo=ativos.filter(r=>String(r.data_prevista||'').slice(0,10)>=hoje).sort((a,b)=>String(a.data_prevista||'').localeCompare(String(b.data_prevista||'')))[0];
 const setBadge=(id,valor,mostrar=true)=>{const el=document.getElementById(id);if(!el)return;const span=el.querySelector('span');if(span)span.textContent=valor;el.hidden=!mostrar;};
 setBadge('homeBadgeHoje',doDia.length+' '+(doDia.length===1?'agendado hoje':'agendados hoje'),true);
 setBadge('homeBadgePendencias',pendencias.length===0?'Nenhuma pendência':pendencias.length+' '+(pendencias.length===1?'aguardando resposta':'aguardando resposta'),true);
 setBadge('homeBadgeRegulacao',filaRegulacao.length+' '+(filaRegulacao.length===1?'em fila':'em fila'),true);
 if(proximo){
  const turno=proximo.turno_cirurgico||proximo.turno_atend||'Turno a definir';
  const data=String(proximo.data_prevista||'').slice(0,10);
  const dataLabel=data===hoje?'Hoje':data.split('-').reverse().join('/');
  setBadge('homeBadgeMapa','Próximo: '+turno+' · '+dataLabel,true);
 }else setBadge('homeBadgeMapa','Sem programação futura',true);
}
function dataLocalISOAgenda(data){return data.getFullYear()+'-'+String(data.getMonth()+1).padStart(2,'0')+'-'+String(data.getDate()).padStart(2,'0');}
        function obterDataAgendaSelecionada(){const campo=document.getElementById('filtroDataAgendaEletiva');if(campo&&campo.value){const p=campo.value.split('-').map(Number);return new Date(p[0],p[1]-1,p[2],12);}return new Date();}
        function definirDataAgenda(data){const campo=document.getElementById('filtroDataAgendaEletiva');if(campo)campo.value=dataLocalISOAgenda(data);atualizarSemanaAgendaEletiva();}
        
/* Gestão de UTI — leitura exclusiva da programação eletiva já existente. */
let utiRegistros=[],utiPacientes={},utiProfissionais={},utiAvulsos=[],utiBuscaToken=0,utiPermissoes={pode_incluir_avulso:false,pode_reagendar_cirurgia:false},utiAno=new Date().getFullYear(),utiMes=new Date().getMonth(),utiVisao='mensal',utiSemanaIndice=0,utiSemanaInicioISO='',utiRequestToken=0;
const utiMeses=['Janeiro','Fevereiro','Março','Abril','Maio','Junho','Julho','Agosto','Setembro','Outubro','Novembro','Dezembro'];
const utiDias=['DOM','SEG','TER','QUA','QUI','SEX','SÁB'];
function utiDataISO(d){return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');}
function utiFormatarData(v){if(!v)return 'Não informada';const p=String(v).slice(0,10).split('-');return p.length===3?p[2]+'/'+p[1]+'/'+p[0]:String(v);}
function utiEsc(v){return escaparHtml(v==null?'':String(v));}
function utiStatusCancelado(v){const s=String(v||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toUpperCase();return s.includes('CANCEL');}
function utiStatusRealizado(v){const s=String(v||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toUpperCase();return s.includes('REALIZ');}
function utiNecessitaVaga(r){const d=r?.dados_origem;if(d&&typeof d==='object')return d.necessidade_uti===true||d.payload?.necessidade_uti===true;return false;}
async function utiCarregar(){
 const token=++utiRequestToken,cal=document.getElementById('utiCalendario');if(!cal)return;
 cal.innerHTML='<div class="py-12 text-center text-xs text-slate-500"><i class="fa-solid fa-spinner fa-spin mr-2"></i>Consultando programação de UTI...</div>';
 try{
  const [agendaResult,avulsosResult,permissoesResult]=await Promise.all([
   supabaseClient.from('agendamentos_eletivos').select('id,paciente_id,profissional_responsavel_id,procedimento_nome,data_prevista,turno_cirurgico,situacao,identificacao_origem,dados_origem,cirurgia_id,respondido_em,respondido_por').eq('identificacao_origem','REGULACAO').order('data_prevista',{ascending:true}).limit(2000),
   supabaseClient.rpc('uti_listar_pacientes_avulsos'),
   supabaseClient.rpc('uti_permissoes_usuario')
  ]);
  if(agendaResult.error)throw agendaResult.error;if(avulsosResult.error)throw avulsosResult.error;if(permissoesResult.error)throw permissoesResult.error;if(token!==utiRequestToken)return;
  utiPermissoes=permissoesResult.data?.[0]||{pode_incluir_avulso:false,pode_reagendar_cirurgia:false};
  const candidatos=(agendaResult.data||[]).filter(utiNecessitaVaga);
  const ids=[...new Set(candidatos.map(x=>x.paciente_id).filter(Boolean))],profIds=[...new Set(candidatos.map(x=>x.profissional_responsavel_id).filter(Boolean))];
  const [vinculadas,pacientesResult,profResult]=await Promise.all([
   agendaEletivaCarregarCirurgiasVinculadas(candidatos),
   ids.length?supabaseClient.from('pacientes').select('id,nome_paciente,telefone').in('id',ids):Promise.resolve({data:[],error:null}),
   profIds.length?supabaseClient.from('profissionais').select('id,nome,nome_abreviado,crm').in('id',profIds):Promise.resolve({data:[],error:null})
  ]);
  if(pacientesResult.error)throw pacientesResult.error;if(profResult.error)throw profResult.error;if(token!==utiRequestToken)return;
  const pacientes={};for(const p of pacientesResult.data||[])pacientes[p.id]=p;
  const profissionais={};for(const p of profResult.data||[])profissionais[p.id]=p;
  const cirurgias=candidatos.map(r=>({...r,tipo:'cirurgia',cirurgia_vinculada:vinculadas[String(r.cirurgia_id)]||vinculadas[String(r.id)]||null}))
   .filter(r=>!utiStatusCancelado(r.situacao)&&!utiStatusCancelado(r.cirurgia_vinculada?.Situaçao)&&!utiStatusRealizado(r.situacao)&&!utiStatusRealizado(r.cirurgia_vinculada?.Situaçao))
   .filter(r=>r.data_prevista&&/^\d{4}-\d{2}-\d{2}$/.test(String(r.data_prevista).slice(0,10)));
  utiAvulsos=(avulsosResult.data||[]).map(r=>({...r,tipo:'avulso',data_prevista:String(r.data_uti).slice(0,10)})).filter(r=>r.data_prevista&&/^\d{4}-\d{2}-\d{2}$/.test(r.data_prevista));
  utiAvulsos.forEach(r=>{if(!pacientes[r.paciente_id])pacientes[r.paciente_id]={id:r.paciente_id,nome_paciente:r.nome_paciente,telefone:null};});
  utiPacientes=pacientes;utiProfissionais=profissionais;
  utiRegistros=[...cirurgias,...utiAvulsos].sort((a,b)=>String(a.data_prevista).localeCompare(String(b.data_prevista)));
  const add=document.getElementById('utiAdicionarPaciente');if(add)add.classList.toggle('hidden',!utiPodeIncluirAvulso());
  utiAtualizarIndicadores();utiRenderizar();
 }catch(e){if(token!==utiRequestToken)return;console.error('Gestão de UTI:',e);cal.innerHTML='<div class="rounded-xl border border-rose-200 bg-rose-50 p-4 text-xs text-rose-800"><strong>Não foi possível consultar a programação.</strong><p class="mt-1">'+utiEsc(e.message||'Tente novamente.')+'</p></div>';}
}
function utiAtualizarIndicadores(){
 const total=document.getElementById('utiTotal'),mes=document.getElementById('utiMesTotal'),prox=document.getElementById('utiProxima'),avulsos=document.getElementById('utiAvulsosTotal');
 const cirurgias=utiRegistros.filter(r=>r.tipo==='cirurgia'),isolados=utiRegistros.filter(r=>r.tipo==='avulso');
 if(total)total.textContent=String(cirurgias.length+isolados.length);if(avulsos)avulsos.textContent=String(isolados.length);
 if(mes)mes.textContent=String(utiRegistros.filter(r=>String(r.data_prevista).slice(0,7)===utiDataISO(new Date(utiAno,utiMes,1)).slice(0,7)).length);
 const hoje=utiDataISO(new Date()),futuras=utiRegistros.filter(r=>String(r.data_prevista)>=hoje).sort((a,b)=>String(a.data_prevista).localeCompare(String(b.data_prevista)));
 if(prox){if(futuras.length){const nome=utiPacientes[futuras[0].paciente_id]?.nome_paciente||futuras[0].nome_paciente||'Paciente';prox.innerHTML='<span class="uti-next-date">'+utiEsc(utiFormatarData(futuras[0].data_prevista))+'</span><span class="uti-next-name" title="'+utiEsc(nome)+'">'+utiEsc(nome)+'</span>';}else prox.textContent='Nenhuma programada';}
 const mobileTotal=document.getElementById('utiMobileTotal'),mobileMes=document.getElementById('utiMobileMes'),mobileAvulsos=document.getElementById('utiMobileAvulsos'),mobileNext=document.getElementById('utiMobileNext');
 if(mobileTotal&&total)mobileTotal.textContent=total.textContent;
 if(mobileMes&&mes)mobileMes.textContent=mes.textContent;
 if(mobileAvulsos&&avulsos)mobileAvulsos.textContent=avulsos.textContent;
 if(mobileNext&&prox){const data=prox.querySelector('.uti-next-date')?.textContent,nome=prox.querySelector('.uti-next-name')?.textContent;mobileNext.textContent=data&&nome?data+' · '+nome:prox.textContent;}
}
function utiMontarCelulas(){
 const primeiro=new Date(utiAno,utiMes,1),offset=primeiro.getDay(),diasMes=new Date(utiAno,utiMes+1,0).getDate(),inicio=new Date(utiAno,utiMes,1-offset),total=Math.ceil((offset+diasMes)/7)*7;
 return Array.from({length:total},(_,i)=>{const d=new Date(inicio);d.setDate(inicio.getDate()+i);return {data:utiDataISO(d),dia:d.getDate(),mes:d.getMonth(),noMes:d.getMonth()===utiMes};});
}
function utiMontarSemanaISO(dataISO){const partes=String(dataISO).split('-').map(Number),domingo=new Date(partes[0],partes[1]-1,partes[2]);domingo.setDate(domingo.getDate()-domingo.getDay());return Array.from({length:7},(_,i)=>{const d=new Date(domingo);d.setDate(domingo.getDate()+i);return {data:utiDataISO(d),dia:d.getDate(),mes:d.getMonth(),noMes:d.getMonth()===utiMes};});}
function utiNomeCurto(nome){const partes=String(nome||'Paciente').trim().split(/\s+/).filter(Boolean);return partes.length<=2?partes.join(' '):partes[0]+' '+partes[partes.length-1];}
function utiNomeMobile(nome){const partes=String(nome||'Paciente').trim().split(/\s+/).filter(Boolean);if(partes.length<2)return partes[0]||'Paciente';const sobrenome=partes[partes.length-1];return partes[0]+' '+Array.from(sobrenome)[0].toLocaleUpperCase('pt-BR')+'.';}
function utiRenderizar(){
 const cal=document.getElementById('utiCalendario');if(!cal)return;
 const totalSemanas=Math.ceil(utiMontarCelulas().length/7);
 cal.style.setProperty('--uti-week-count',String(utiVisao==='semanal'?1:totalSemanas));
 cal.classList.toggle('uti-month-view',utiVisao==='mensal');
 cal.classList.toggle('uti-week-view',utiVisao==='semanal');
 const celulas=utiMontarCelulas(),semanas=[];for(let i=0;i<celulas.length;i+=7)semanas.push(celulas.slice(i,i+7));if(!Number.isInteger(utiSemanaIndice)||utiSemanaIndice<0||utiSemanaIndice>=semanas.length)utiSemanaIndice=0;const semanaVisivel=utiVisao==='semanal'?utiMontarSemanaISO(utiSemanaInicioISO||utiDataISO(new Date())):null;
 const titulo=document.getElementById('utiMesTitulo'),resumo=document.getElementById('utiMesResumo'),stats=utiRegistros.filter(r=>String(r.data_prevista).slice(0,7)===utiDataISO(new Date(utiAno,utiMes,1)).slice(0,7));
 const totalCirurgias=stats.filter(r=>r.tipo==='cirurgia').length,totalAvulsos=stats.filter(r=>r.tipo==='avulso').length;
 if(utiVisao==='semanal'){
  const semanaAtual=semanaVisivel,inicio=semanaAtual[0].data.split('-'),fim=semanaAtual[6].data.split('-');
  if(titulo)titulo.textContent=inicio[2]+'/'+inicio[1]+'/'+inicio[0]+' a '+fim[2]+'/'+fim[1]+'/'+fim[0];
  if(resumo){resumo.textContent='';resumo.classList.add('hidden');}
 }else{
  if(titulo)titulo.textContent=utiMeses[utiMes]+' '+utiAno;
  if(resumo){resumo.textContent=totalCirurgias+' cirurgia(s) · '+totalAvulsos+' avulso(s)';resumo.classList.remove('hidden');}
 }
 const hojeMes=new Date(),botaoHoje=document.getElementById('utiIrHoje');
 if(botaoHoje){
  let foraDoAtual=utiAno!==hojeMes.getFullYear()||utiMes!==hojeMes.getMonth();
  if(utiVisao==='semanal'){
   const semanaAtual=semanaVisivel,hojeISO=utiDataISO(hojeMes);
   foraDoAtual=!(semanaAtual&&hojeISO>=semanaAtual[0].data&&hojeISO<=semanaAtual[6].data);
  }
  botaoHoje.classList.toggle('is-away-from-current',foraDoAtual);
 }
 const sem=document.getElementById('utiVisaoSemanal'),men=document.getElementById('utiVisaoMensal');
 if(sem){sem.className='uti-view-button rounded-lg px-3 py-2 text-xs font-bold '+(utiVisao==='semanal'?'is-active':'');sem.setAttribute('aria-pressed',String(utiVisao==='semanal'));}
 if(men){men.className='uti-view-button rounded-lg px-3 py-2 text-xs font-bold '+(utiVisao==='mensal'?'is-active':'');men.setAttribute('aria-pressed',String(utiVisao==='mensal'));}
 const visiveis=utiVisao==='semanal'?semanaVisivel:celulas;
 const hoje=utiDataISO(new Date()),meses=['JAN','FEV','MAR','ABR','MAI','JUN','JUL','AGO','SET','OUT','NOV','DEZ'];
 const head=utiDias.map((d,i)=>'<div class="'+(i>4?'uti-weekend-head':'')+'">'+d+'</div>').join('');
 const body=visiveis.map(c=>{const regs=utiRegistros.filter(r=>String(r.data_prevista).slice(0,10)===c.data),ehHoje=c.data===hoje;
  const nivel=Math.min(regs.length,3),classeCarga=regs.length?'uti-load-'+nivel:'';
  const chips=regs.map(r=>{const p=utiPacientes[r.paciente_id]||{},nome=p.nome_paciente||r.nome_paciente||'Paciente não identificado',avulso=r.tipo==='avulso';return '<button type="button" draggable="true" data-uti-id="'+utiEsc(r.id)+'" style="cursor:grab" class="uti-patient-link '+classeCarga+'" onclick="utiAbrirPaciente(&#39;'+utiEsc(r.id)+'&#39;)" title="'+utiEsc(nome+(avulso?' · Paciente avulso':' · Com cirurgia'))+'" aria-label="Abrir '+(avulso?'paciente avulso ':'cirurgia de ')+utiEsc(nome)+'"><i class="fa-solid '+(avulso?'fa-user-plus':'fa-user')+'" aria-hidden="true"></i><span class="uti-name-desktop min-w-0 truncate">'+utiEsc(utiNomeCurto(nome))+'</span><span class="uti-name-mobile min-w-0 truncate">'+utiEsc(utiNomeMobile(nome))+'</span></button>';}).join('');
  const maisMobile=regs.length>2?'<button type="button" class="uti-more-link uti-more-mobile '+classeCarga+'" onclick="utiAbrirDia(&#39;'+c.data+'&#39;)" aria-label="Ver todos os '+regs.length+' pacientes deste dia">+'+(regs.length-2)+'</button>':'';
  const maisDesktop=regs.length>2?'<button type="button" class="uti-more-link uti-more-desktop '+classeCarga+'" onclick="utiAbrirDia(&#39;'+c.data+'&#39;)" aria-label="Ver todos os '+regs.length+' pacientes deste dia">+'+(regs.length-2)+'<span class="uti-more-full"> ver todos</span></button>':'';
  return '<article data-uti-date="'+c.data+'" class="uti-day-card '+(!c.noMes?'uti-outside ':'')+(regs.length?'uti-has-surgery '+classeCarga+' ':'')+(ehHoje?'uti-today':'')+'"><div class="uti-day-top"><button type="button" class="uti-day-open" onclick="utiAbrirDia(&#39;'+c.data+'&#39;)" aria-label="Ver programação de '+String(c.dia).padStart(2,'0')+'/'+String(c.mes+1).padStart(2,'0')+'"><span class="uti-day-number">'+String(c.dia).padStart(2,'0')+'</span><span class="uti-day-month">'+meses[c.mes]+'</span></button>'+(regs.length?'<span class="uti-day-count '+classeCarga+'" aria-label="'+regs.length+' pacientes programados">'+regs.length+'</span>':'')+'</div>'+(regs.length?'<div class="uti-patient-list">'+chips+maisMobile+maisDesktop+'</div>':'<div class="uti-empty-day" aria-hidden="true"></div>')+(utiPodeIncluirAvulso()&&c.data>=utiDataISO(new Date())?'<button type="button" class="uti-day-add" onclick="event.stopPropagation();utiAbrirAdicionarPaciente(&#39;'+c.data+'&#39)" aria-label="Adicionar paciente à UTI em '+String(c.dia).padStart(2,'0')+'/'+String(c.mes+1).padStart(2,'0')+'" title="Adicionar paciente neste dia"><i class="fa-solid fa-plus" aria-hidden="true"></i><span>Adicionar</span></button>':'')+'</article>';
 }).join('');
 cal.innerHTML='<div class="uti-calendar-grid"><div class="uti-calendar-head">'+head+'</div><div class="uti-calendar-days">'+body+'</div></div>';utiAtualizarIndicadores();
}
function utiPrepararAnimacaoNavegacao(delta){
 const cal=document.getElementById('utiCalendario');if(!cal)return;
 cal.classList.remove('uti-slide-next','uti-slide-prev');
 void cal.offsetWidth;
 cal.classList.add(delta>0?'uti-slide-next':'uti-slide-prev');
}
function utiMudarMes(delta){const d=new Date(utiAno,utiMes+delta,1);utiAno=d.getFullYear();utiMes=d.getMonth();utiSemanaIndice=0;utiPrepararAnimacaoNavegacao(delta);utiRenderizar();}
function utiMudarSemana(delta){
 const base=utiSemanaInicioISO||utiDataISO(new Date()),partes=base.split('-'),data=new Date(Number(partes[0]),Number(partes[1])-1,Number(partes[2]));
 data.setDate(data.getDate()+delta*7);utiSemanaInicioISO=utiDataISO(data);utiAno=data.getFullYear();utiMes=data.getMonth();
 utiPrepararAnimacaoNavegacao(delta);utiRenderizar();
}
function utiIrHoje(){
 const d=new Date();d.setDate(d.getDate()-d.getDay());utiSemanaInicioISO=utiDataISO(d);utiAno=new Date().getFullYear();utiMes=new Date().getMonth();
 utiRenderizar();
}
function utiAbrirDia(data){
 const regs=utiRegistros.filter(r=>String(r.data_prevista).slice(0,10)===String(data)),partes=String(data).split('-');
 const titulo=document.getElementById('utiModalTitulo'),sub=document.getElementById('utiDrawerSubtitulo'),conteudo=document.getElementById('utiModalConteudo');if(!conteudo)return;
 if(titulo)titulo.textContent='Programação do dia '+partes[2]+'/'+partes[1]+'/'+partes[0];if(sub)sub.textContent=regs.length+' paciente(s) · cirurgias e avulsos';
 conteudo.className='uti-drawer-content';
 conteudo.innerHTML=regs.length?regs.map(r=>{const p=utiPacientes[r.paciente_id]||{},nome=p.nome_paciente||r.nome_paciente||'Paciente não identificado',avulso=r.tipo==='avulso';return '<button type="button" class="uti-drawer-patient" onclick="utiAbrirPaciente(&#39;'+utiEsc(r.id)+'&#39;)"><span class="uti-drawer-avatar"><i class="fa-solid '+(avulso?'fa-user-plus':'fa-user')+'"></i></span><span class="min-w-0 flex-1 text-left"><strong>'+utiEsc(nome)+'</strong><small><span class="inline-flex rounded-full px-2 py-0.5 '+(avulso?'bg-amber-100 text-amber-800':'bg-emerald-100 text-emerald-800')+'">'+(avulso?'Paciente avulso':'Com cirurgia')+'</span></small><small>'+utiEsc(avulso?'Paciente sem cirurgia vinculada':(r.procedimento_nome||r.cirurgia_vinculada?.Procedimento1||'Procedimento não informado'))+'</small></span><i class="fa-solid fa-chevron-right text-slate-400"></i></button>';}).join(''):'<p class="py-10 text-center text-sm text-slate-500">Nenhum paciente programado para este dia.</p>';
 utiAbrirDrawer();
}
function utiAbrirPaciente(id,dataInicial){
 const r=utiRegistros.find(x=>String(x.id)===String(id));if(!r)return;
 const p=utiPacientes[r.paciente_id]||{},prof=utiProfissionais[r.profissional_responsavel_id]||{},cir=r.cirurgia_vinculada||{},avulso=r.tipo==='avulso';
 const itens=avulso?[['Paciente',p.nome_paciente||r.nome_paciente||'Não informado','fa-user'],['Classificação','Paciente avulso · sem cirurgia vinculada','fa-user-plus'],['Data programada para UTI',utiFormatarData(r.data_prevista),'fa-calendar-day']]:[['Paciente',p.nome_paciente||'Não informado','fa-user'],['Classificação','Paciente com cirurgia','fa-hospital-user'],['Data do procedimento',utiFormatarData(cir.Data_da_Cirurgia||r.data_prevista),'fa-calendar-day'],['Procedimento',cir.Procedimento1||r.procedimento_nome||'Não informado','fa-stethoscope'],['Médico responsável',prof.nome||prof.nome_abreviado||cir.Medico||'Não informado','fa-user-doctor'],['Telefone',p.telefone||'Não informado','fa-phone']];
 const titulo=document.getElementById('utiModalTitulo'),sub=document.getElementById('utiDrawerSubtitulo'),conteudo=document.getElementById('utiModalConteudo');
 if(titulo)titulo.textContent=p.nome_paciente||r.nome_paciente||'Dados do paciente';if(sub)sub.textContent=avulso?'Paciente avulso · Gestão de UTI':'Paciente com cirurgia · Regulação';if(!conteudo)return;
 const podeMover=avulso?utiPodeIncluirAvulso():utiPodeReagendar(),labelData=avulso?'Nova data de UTI':'Nova data da cirurgia';
 const acoes=podeMover?'<section class="mt-5 rounded-xl border border-slate-200 bg-slate-50 p-3"><h4 class="text-xs font-extrabold text-slate-800">'+(avulso?'Mover paciente avulso':'Reagendar cirurgia')+'</h4><p class="mt-1 text-[10px] leading-relaxed text-slate-500">'+(avulso?'Somente a data de UTI será alterada.':'A data da cirurgia e a programação de UTI serão atualizadas juntas. O motivo é obrigatório.')+'</p><label class="mt-3 block text-[10px] font-bold text-slate-600">'+labelData+'<input id="utiNovaData" type="date" min="'+utiDataISO(new Date(Date.now()+86400000))+'" value="'+utiEsc(dataInicial||r.data_prevista)+'" class="mt-1 min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm font-semibold text-slate-800"></label><label class="mt-3 block text-[10px] font-bold text-slate-600">Motivo obrigatório *<textarea id="utiMotivoMovimento" rows="3" maxlength="1000" required placeholder="Informe a justificativa da mudança" class="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"></textarea></label><button id="utiConfirmarMovimento" type="button" onclick="utiConfirmarMovimento(&#39;'+utiEsc(r.id)+'&#39;,&#39;'+(avulso?'avulso':'cirurgia')+'&#39;)" class="mt-3 min-h-11 w-full rounded-xl bg-[#123C32] px-4 py-2 text-xs font-extrabold text-white hover:bg-emerald-900">Confirmar '+(avulso?'mudança da UTI':'reagendamento')+'</button></section>':'';
 conteudo.className='uti-drawer-content';conteudo.innerHTML='<div class="mb-4"><span class="inline-flex rounded-full px-3 py-1 text-[10px] font-extrabold '+(avulso?'bg-amber-100 text-amber-900':'bg-emerald-100 text-emerald-900')+'">'+(avulso?'PACIENTE AVULSO':'COM CIRURGIA')+'</span></div>'+itens.map(([label,value,icone])=>'<div class="uti-drawer-detail"><p><i class="fa-solid '+icone+'"></i>'+label+'</p><strong>'+utiEsc(value)+'</strong></div>').join('')+acoes;utiAbrirDrawer();
}
function utiPodeIncluirAvulso(){return utiPermissoes.pode_incluir_avulso===true;}
function utiPodeReagendar(){return utiPermissoes.pode_reagendar_cirurgia===true;}
function utiAbrirAdicionarPaciente(dataInicial){
 if(!utiPodeIncluirAvulso()){exibirToast('Seu perfil não tem permissão para incluir pacientes avulsos.','erro');return;}
 const titulo=document.getElementById('utiModalTitulo'),sub=document.getElementById('utiDrawerSubtitulo'),conteudo=document.getElementById('utiModalConteudo');if(!conteudo)return;
 if(titulo)titulo.textContent='Adicionar paciente à UTI';if(sub)sub.textContent='Pesquise no VITAI pela BE ou localize um cadastro existente';conteudo.dataset.utiPacienteId='';conteudo.dataset.utiDataInicial=/^\d{4}-\d{2}-\d{2}$/.test(String(dataInicial||''))?String(dataInicial):'';conteudo.className='uti-drawer-content';
 conteudo.innerHTML='<div class="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-900"><strong>Cadastro existente</strong><p class="mt-1">A consulta VITAI pela BE procura o prontuário correspondente no CPAM. Quando já existir, o sistema reutiliza o ID do paciente e não cria outro cadastro.</p></div><div class="mt-3 rounded-xl border border-slate-200 bg-white p-3"><label for="utiBuscaVITAIBe" class="block text-xs font-bold text-slate-700">Pesquisar no VITAI pela BE</label><div class="mt-1 flex gap-2"><input id="utiBuscaVITAIBe" type="text" inputmode="numeric" autocomplete="off" placeholder="Número da BE VITAI" class="min-h-11 min-w-0 flex-1 rounded-xl border border-slate-300 bg-white px-3 text-sm font-normal"><button id="utiBtnBuscaVITAI" type="button" onclick="utiConsultarVITAIporBE()" class="shrink-0 rounded-xl bg-[#123C32] px-3 py-2 text-xs font-bold text-white hover:bg-[#0d3028]">Pesquisar</button></div><div id="utiResultadoVITAI" class="mt-2" aria-live="polite"></div></div><div class="mt-2 border-t border-slate-200 pt-3"><label class="block text-xs font-bold text-slate-700">Pesquisar cadastro existente no CPAM<input id="utiBuscaPaciente" type="search" autocomplete="off" placeholder="Nome, código ou prontuário" oninput="utiPesquisarPacientes()" class="mt-1 min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm font-normal"></label><div id="utiBuscaResultados" class="mt-3 space-y-2"><p class="py-5 text-center text-xs text-slate-500">Digite pelo menos duas letras ou números.</p></div></div>';utiAbrirDrawer();setTimeout(()=>document.getElementById('utiBuscaVITAIBe')?.focus(),80);
}
async function utiConsultarVITAIporBE(){
 const campo=document.getElementById('utiBuscaVITAIBe'),alvo=document.getElementById('utiResultadoVITAI'),botao=document.getElementById('utiBtnBuscaVITAI');
 if(!campo||!alvo||!botao)return;
 const be=String(campo.value||'').trim();
 if(!be){alvo.innerHTML='<p class="text-xs font-semibold text-amber-800">Informe o número da BE para pesquisar.</p>';campo.focus();return;}
 if(!vitaiConfigurado){
  if(vitaiVerificacaoEmAndamento){alvo.innerHTML='<p class="text-xs text-slate-600">Aguarde a verificação da conexão VITAI.</p>';return;}
  try{await verificarStatusVITAI(true);}catch(e){alvo.innerHTML='<p class="text-xs text-rose-700">'+utiEsc(e.message||'Não foi possível verificar o acesso VITAI.')+'</p>';return;}
  if(!vitaiConfigurado){alvo.innerHTML='<p class="text-xs text-amber-800">Configure o acesso VITAI para realizar a consulta.</p>';abrirModalVITAI();return;}
 }
 botao.disabled=true;botao.textContent='Consultando...';
 alvo.innerHTML='<p class="text-xs text-slate-600"><i class="fa-solid fa-spinner fa-spin mr-1"></i>Consultando VITAI e verificando o cadastro no CPAM...</p>';
 try{
  const retorno=await chamarRelayVITAI('search','POST',{be});
  const paciente=retorno.paciente||retorno.data?.paciente||retorno.result?.paciente||retorno.result?.data?.paciente||retorno.data||retorno.result||retorno;
  if(!paciente||typeof paciente!=='object'||Array.isArray(paciente)||!paciente.nome)throw new Error('O VITAI não retornou os dados esperados para esta BE.');
  const {data:localizados,error}=await supabaseClient.from('pacientes').select(CAMPOS_PACIENTE_MODAL).eq('numero_be_vitai',be).limit(2);
  if(error)throw error;
  if(localizados&&localizados.length>1)throw new Error('Há mais de um cadastro no CPAM com esta BE. Não é seguro selecionar automaticamente; confira os registros.');
  if(localizados&&localizados.length===1){
   const existente=localizados[0];
   if(utiRegistros.some(r=>String(r.paciente_id)===String(existente.id))){
    alvo.innerHTML='<p class="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs font-semibold text-amber-900">O paciente '+utiEsc(existente.nome_paciente)+' já está incluído na Gestão de UTI. Nenhum novo registro foi criado.</p>';
    return;
   }
   alvo.innerHTML='<p class="mb-2 text-xs font-semibold text-emerald-800"><i class="fa-solid fa-circle-check mr-1"></i>BE localizada e vinculada a um cadastro existente no CPAM.</p>';
   await utiSelecionarPacienteAvulso(existente.id,existente);
   return;
  }
  const endereco=paciente.endereco||{};
  const telefone=(paciente.telefones||[]).map(t=>(t.ddd?'('+t.ddd+') ':'')+(t.numero||'')).filter(Boolean).join(' / ')||paciente.telefone||'';
  const enderecoCompleto=[endereco.tipoLogradouro,endereco.logradouro].filter(Boolean).join(' ').trim();
  const dados={
   nome:paciente.nome||'',
   prontuario:paciente.prontuarioTimed||paciente.prontuario||'',
   cpf:paciente.cpf||'',
   cns:paciente.cns||'',
   nascimento:normalizarDataParaInput(paciente.nascimento)||'',
   mae:paciente.mae||'',
   sexo:paciente.sexo||'',
   telefone,
   cep:endereco.cep||'',
   endereco:enderecoCompleto,
   numero:endereco.numero||'',
   bairro:endereco.bairro||'',
   municipio:endereco.municipio||''
  };
  const hojeUTI=utiDataISO(new Date()),dataInicialUTI=document.getElementById('utiModalConteudo')?.dataset?.utiDataInicial||'',dataPadraoUTI=dataInicialUTI>=hojeUTI?dataInicialUTI:hojeUTI;
  const campoVITAI=(id,label,valor,type='text')=>'<label class="block text-[11px] font-semibold text-slate-700">'+label+'<input id="utiVITAI'+id+'" type="'+type+'" value="'+utiEsc(valor)+'" '+(type==='date'?'':'autocomplete="off"')+' class="mt-1 min-h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-xs font-normal text-slate-800"></label>';
  alvo.innerHTML='<div class="rounded-xl border border-amber-200 bg-amber-50 p-3"><p class="text-xs font-bold text-amber-900">Paciente localizado no VITAI, mas ainda sem cadastro correspondente no CPAM.</p><p class="mt-1 text-[10px] text-amber-900">Confira os dados abaixo. Eles serão usados para criar o cadastro geral do paciente e incluí-lo na Gestão de UTI ao salvar.</p></div><div class="mt-3 rounded-xl border border-slate-200 bg-white p-3"><div class="mb-3 flex items-center justify-between gap-2"><p class="text-xs font-extrabold text-slate-800">Dados básicos do paciente</p><span class="rounded-full bg-emerald-50 px-2 py-1 text-[9px] font-bold text-emerald-800">Origem: VITAI</span></div><div class="grid grid-cols-1 gap-2 sm:grid-cols-2">'+
   campoVITAI('Nome','Nome completo',dados.nome)+
   campoVITAI('Prontuario','Prontuário VITAI',dados.prontuario)+
   campoVITAI('CPF','CPF',dados.cpf)+
   campoVITAI('CNS','CNS',dados.cns)+
   campoVITAI('Nascimento','Data de nascimento',dados.nascimento,'date')+
   campoVITAI('Mae','Nome da mãe',dados.mae)+
   campoVITAI('Sexo','Sexo',dados.sexo)+
   campoVITAI('Telefone','Telefone',dados.telefone)+
   campoVITAI('CEP','CEP',dados.cep)+
   campoVITAI('Endereco','Endereço',dados.endereco)+
   campoVITAI('Numero','Número',dados.numero)+
   campoVITAI('Bairro','Bairro',dados.bairro)+
   campoVITAI('Municipio','Município',dados.municipio)+
   '</div><p class="mt-2 text-[10px] text-slate-500">BE VITAI: <strong>'+utiEsc(be)+'</strong> · Os campos podem ser corrigidos antes de salvar.</p><label class="mt-3 block text-[11px] font-semibold text-slate-700">Data programada para UTI<input id="utiDataInclusao" type="date" min="'+hojeUTI+'" value="'+dataPadraoUTI+'" class="mt-1 min-h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-xs font-normal text-slate-800"></label></div><button id="utiSalvarInclusaoVITAI" type="button" onclick="utiSalvarPacienteAvulsoVITAI()" class="mt-3 min-h-11 w-full rounded-xl bg-[#123C32] px-4 py-2 text-xs font-extrabold text-white hover:bg-[#0d3028]">Salvar cadastro e adicionar à UTI</button>';
  atualizarBadgeVITAI('conectado');
 }catch(e){
  alvo.innerHTML='<p class="rounded-lg border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800">'+utiEsc(e.message||'Não foi possível consultar o VITAI.')+'</p>';
 }finally{
  if(document.getElementById('utiBtnBuscaVITAI')){botao.disabled=false;botao.textContent='Pesquisar';}
 }
}
async function utiSalvarPacienteAvulsoVITAI(){
 if(!utiPodeIncluirAvulso())return;
 const valor=id=>document.getElementById('utiVITAI'+id)?.value?.trim()||'';
 const data=document.getElementById('utiDataInclusao')?.value;
 const be=document.getElementById('utiBuscaVITAIBe')?.value?.trim()||'';
 const botao=document.getElementById('utiSalvarInclusaoVITAI');
 if(!data){exibirToast('Informe a data programada para UTI.','aviso');return;}
 if(!valor('Nome')){exibirToast('Informe o nome completo do paciente.','aviso');document.getElementById('utiVITAINome')?.focus();return;}
 if(!be){exibirToast('A BE consultada é obrigatória para vincular a origem VITAI.','erro');return;}
 const cpf=valor('CPF').replace(/\D/g,'');
 if(cpf&&cpf.length!==11){exibirToast('O CPF deve conter 11 números.','erro');document.getElementById('utiVITAICPF')?.focus();return;}
 const payload={
  nome_paciente:valor('Nome'),
  numero_cadastro_ambulatorio:valor('Prontuario')||null,
  numero_be_vitai:be,
  cpf:cpf||null,
  cns:valor('CNS').replace(/\D/g,'')||null,
  data_nascimento:valor('Nascimento')||null,
  nome_mae:valor('Mae')||null,
  sexo:valor('Sexo')||null,
  telefone:valor('Telefone')||null,
  cep:valor('CEP')||null,
  endereco:valor('Endereco')||null,
  numero:valor('Numero')||null,
  bairro:valor('Bairro')||null,
  municipio:valor('Municipio')||null
 };
 if(botao){botao.disabled=true;botao.textContent='Salvando cadastro e inclusão...';}
 try{
  const {data:resultado,error}=await supabaseClient.rpc('uti_adicionar_paciente_vitai',{p_dados_paciente:payload,p_data_uti:data});
  if(error)throw error;
  const criado=resultado?.paciente_criado===true;
  exibirToast(criado?'Cadastro do paciente salvo e incluído na Gestão de UTI.':'Cadastro existente reutilizado e paciente incluído na Gestão de UTI.','sucesso');
  utiFecharPaciente();
  await utiCarregar();
 }catch(e){
  exibirToast(e.message||'Não foi possível salvar o paciente e incluí-lo na UTI.','erro');
  if(botao){botao.disabled=false;botao.textContent='Salvar cadastro e adicionar à UTI';}
 }
}
async function utiPesquisarPacientes(){
 const campo=document.getElementById('utiBuscaPaciente'),alvo=document.getElementById('utiBuscaResultados');if(!campo||!alvo)return;const termo=campo.value.trim(),token=++utiBuscaToken;
 if(termo.length<2){alvo.innerHTML='<p class="py-5 text-center text-xs text-slate-500">Digite pelo menos duas letras ou números.</p>';return;}
 alvo.innerHTML='<p class="py-5 text-center text-xs text-slate-500"><i class="fa-solid fa-spinner fa-spin mr-2"></i>Pesquisando prontuário...</p>';
 try{const {data,error}=await supabaseClient.rpc('uti_pesquisar_pacientes',{p_termo:termo});if(error)throw error;if(token!==utiBuscaToken)return;
 const encontrados=(data||[]).filter(p=>!utiRegistros.some(r=>String(r.paciente_id)===String(p.id)));
 alvo.innerHTML=encontrados.length?encontrados.map(p=>'<button type="button" onclick="utiSelecionarPacienteAvulso(&#39;'+utiEsc(p.id)+'&#39;)" class="w-full rounded-xl border border-slate-200 bg-white p-3 text-left hover:border-emerald-400 hover:bg-emerald-50"><strong class="block text-xs text-slate-900">'+utiEsc(p.nome_paciente)+'</strong><span class="mt-1 block text-[10px] text-slate-500">'+(p.codigo_paciente?'Código '+utiEsc(p.codigo_paciente):'')+(p.numero_cadastro_ambulatorio?' · Prontuário '+utiEsc(p.numero_cadastro_ambulatorio):'')+(p.numero_be_vitai?' · BE '+utiEsc(p.numero_be_vitai):'')+'</span><span class="mt-2 inline-flex text-[10px] font-bold text-emerald-800">Selecionar paciente <i class="fa-solid fa-arrow-right ml-1"></i></span></button>').join(''):'<p class="rounded-xl border border-dashed border-slate-300 px-3 py-6 text-center text-xs text-slate-500">Nenhum paciente disponível encontrado. Pacientes já incluídos na Gestão de UTI não aparecem nesta lista.</p>';
 }catch(e){if(token!==utiBuscaToken)return;alvo.innerHTML='<p class="rounded-xl bg-rose-50 p-3 text-xs text-rose-800">'+utiEsc(e.message||'Não foi possível pesquisar pacientes.')+'</p>';}
}
async function utiSelecionarPacienteAvulso(id,pacientePrecarregado=null){
 const campo=document.getElementById('utiBuscaPaciente'),termo=campo?.value?.trim()||'',dataInicial=document.getElementById('utiModalConteudo')?.dataset?.utiDataInicial||'';let paciente=pacientePrecarregado;
 if(!paciente){try{const {data,error}=await supabaseClient.rpc('uti_pesquisar_pacientes',{p_termo:termo});if(error)throw error;paciente=(data||[]).find(p=>String(p.id)===String(id));}catch(e){exibirToast(e.message||'Não foi possível carregar o paciente.','erro');return;}}
 if(!paciente){exibirToast('Paciente não encontrado. Pesquise novamente.','aviso');return;}
 const conteudo=document.getElementById('utiModalConteudo');if(!conteudo)return;const pacienteId=String(paciente.id||id),hoje=utiDataISO(new Date()),dataProgramada=dataInicial>=hoje?dataInicial:hoje;conteudo.dataset.utiPacienteId=pacienteId;
 conteudo.innerHTML='<div class="rounded-xl border border-emerald-200 bg-emerald-50 p-3"><p class="text-[10px] font-bold uppercase text-emerald-800">Paciente selecionado</p><strong class="mt-1 block text-sm text-slate-900">'+utiEsc(paciente.nome_paciente)+'</strong><p class="mt-1 text-[10px] font-semibold text-emerald-800">Cadastro CPAM existente · ID vinculado</p><p class="mt-1 text-[10px] text-slate-600">'+(paciente.numero_cadastro_ambulatorio?'Prontuário '+utiEsc(paciente.numero_cadastro_ambulatorio):'')+'</p></div><label class="mt-4 block text-xs font-bold text-slate-700">Data programada para UTI<input id="utiDataInclusao" type="date" min="'+hoje+'" value="'+dataProgramada+'" class="mt-1 min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm"></label><button id="utiSalvarInclusao" type="button" onclick="utiSalvarPacienteAvulso(&#39;'+utiEsc(pacienteId)+'&#39;)" class="mt-4 min-h-11 w-full rounded-xl bg-[#123C32] px-4 py-2 text-xs font-extrabold text-white">Adicionar à Gestão de UTI</button><button type="button" onclick="utiAbrirAdicionarPaciente(&#39;'+utiEsc(dataInicial)+'&#39;)" class="mt-2 min-h-10 w-full rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-bold text-slate-700">Voltar à pesquisa</button>';
}
async function utiSalvarPacienteAvulso(id){
 if(!utiPodeIncluirAvulso())return;const data=document.getElementById('utiDataInclusao')?.value,botao=document.getElementById('utiSalvarInclusao');if(!data){exibirToast('Informe a data programada para UTI.','aviso');return;}if(botao){botao.disabled=true;botao.textContent='Salvando...';}
 try{const {error}=await supabaseClient.rpc('uti_adicionar_paciente_avulso',{p_paciente_id:id,p_data_uti:data});if(error)throw error;exibirToast('Paciente avulso incluído na Gestão de UTI.','sucesso');utiFecharPaciente();await utiCarregar();}
 catch(e){exibirToast(e.message||'Não foi possível incluir o paciente.','erro');if(botao){botao.disabled=false;botao.textContent='Adicionar à Gestão de UTI';}}
}
async function utiConfirmarMovimento(id,tipo){
 const data=document.getElementById('utiNovaData')?.value,motivo=(document.getElementById('utiMotivoMovimento')?.value||'').trim(),botao=document.getElementById('utiConfirmarMovimento');
 if(!data){exibirToast('Informe a nova data.','aviso');return;}if(data<=utiDataISO(new Date())){exibirToast('A nova data deve ser posterior a hoje.','aviso');return;}if(!motivo){exibirToast('O motivo da movimentação é obrigatório.','aviso');return;}if((tipo==='avulso'&&!utiPodeIncluirAvulso())||(tipo==='cirurgia'&&!utiPodeReagendar())){exibirToast('Seu perfil não tem permissão para esta operação.','erro');return;}
 if(botao){botao.disabled=true;botao.textContent='Salvando...';}
 try{const rpc=tipo==='avulso'?'uti_mover_paciente_avulso':'uti_reagendar_cirurgia',args=tipo==='avulso'?{p_avulso_id:id,p_nova_data:data,p_motivo:motivo}:{p_agendamento_id:id,p_nova_data:data,p_motivo:motivo};const {error}=await supabaseClient.rpc(rpc,args);if(error)throw error;exibirToast(tipo==='avulso'?'Data de UTI atualizada.':'Cirurgia reagendada e data da UTI sincronizada.','sucesso');if(document.getElementById('utiModalMovimentoDrag'))utiFecharModalMovimento();else utiFecharPaciente();await utiCarregar();}
 catch(e){exibirToast(e.message||'Não foi possível salvar a alteração.','erro');if(botao){botao.disabled=false;botao.textContent=tipo==='avulso'?'Confirmar mudança da UTI':'Confirmar reagendamento';}}
}

function utiAbrirModalMovimento(id,novaData){
 const r=utiRegistros.find(x=>String(x.id)===String(id));if(!r)return;
 const p=utiPacientes[r.paciente_id]||{},prof=utiProfissionais[r.profissional_responsavel_id]||{},cir=r.cirurgia_vinculada||{},avulso=r.tipo==='avulso';
 const permitido=avulso?utiPodeIncluirAvulso():utiPodeReagendar();
 if(!permitido){exibirToast('Seu perfil não tem permissão para esta operação.','erro');return;}
 utiFecharModalMovimento();
 const nome=p.nome_paciente||r.nome_paciente||'Paciente não identificado';
 const itens=avulso?[
  ['Tipo de programação','Paciente avulso · sem cirurgia vinculada','fa-user-plus'],
  ['Data atualmente programada',utiFormatarData(r.data_prevista),'fa-calendar-day']
 ]:[
  ['Tipo de programação','Paciente com cirurgia vinculada','fa-hospital-user'],
  ['Procedimento',cir.Procedimento1||r.procedimento_nome||'Não informado','fa-stethoscope'],
  ['Médico responsável',prof.nome||prof.nome_abreviado||cir.Medico||'Não informado','fa-user-doctor'],
  ['Telefone',p.telefone||'Não informado','fa-phone']
 ];
 const modal=document.createElement('div');modal.id='utiModalMovimentoDrag';
 modal.className='fixed inset-0 z-[12000] flex items-center justify-center overflow-y-auto bg-slate-950/60 p-2 sm:p-4';
 modal.setAttribute('role','dialog');modal.setAttribute('aria-modal','true');modal.setAttribute('aria-labelledby','utiMovimentoTitulo');
 modal.innerHTML='<div class="flex w-full max-w-xl max-h-[calc(100dvh-1rem)] min-h-0 flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">'+
  '<header class="flex shrink-0 items-start gap-3 border-b border-slate-200 bg-white px-4 py-3 sm:px-6 sm:py-4">'+
   '<span class="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-emerald-200 bg-emerald-50 text-lg text-emerald-800"><i class="fa-solid fa-calendar-check"></i></span>'+
   '<div class="min-w-0 flex-1"><p class="text-[10px] font-extrabold uppercase tracking-[.15em] text-emerald-800">CPAM · Gestão de UTI</p><h3 id="utiMovimentoTitulo" class="mt-1 text-base font-extrabold text-slate-900">Confirmar '+(avulso?'mudança da UTI':'reagendamento')+'</h3><p class="mt-1 text-xs leading-relaxed text-slate-500">Confira os dados abaixo e informe o motivo antes de confirmar.</p></div>'+
   '<button type="button" onclick="utiFecharModalMovimento()" aria-label="Fechar" class="rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-800"><i class="fa-solid fa-xmark"></i></button>'+
  '</header>'+
  '<div class="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-3 sm:px-6 sm:py-4">'+
   '<section class="rounded-xl border border-emerald-200 bg-emerald-50/70 p-4"><p class="text-[10px] font-extrabold uppercase tracking-wide text-emerald-800">Paciente</p><p class="mt-1 break-words text-sm font-extrabold leading-snug text-slate-900">'+utiEsc(nome)+'</p><span class="mt-2 inline-flex rounded-full px-2.5 py-1 text-[10px] font-extrabold '+(avulso?'bg-amber-100 text-amber-900':'bg-emerald-100 text-emerald-900')+'">'+(avulso?'PACIENTE AVULSO':'CIRURGIA VINCULADA')+'</span></section>'+
   '<div class="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">'+
    '<div class="rounded-xl border border-slate-200 bg-slate-50 p-3"><p class="text-[10px] font-bold uppercase tracking-wide text-slate-500">Data atual</p><p class="mt-1 text-[13px] font-extrabold text-slate-800">'+utiEsc(utiFormatarData(r.data_prevista))+'</p></div>'+
    '<div class="rounded-xl border border-emerald-200 bg-emerald-50 p-3"><p class="text-[10px] font-bold uppercase tracking-wide text-emerald-800">Nova data selecionada</p><p class="mt-1 text-[13px] font-extrabold text-emerald-900">'+utiEsc(utiFormatarData(novaData))+'</p></div>'+
   '</div>'+
   (itens.length?'<section class="mt-4"><h4 class="mb-2 text-[10px] font-extrabold uppercase tracking-[.12em] text-slate-500">Dados da programação</h4><div class="grid grid-cols-1 gap-2 sm:grid-cols-2">'+itens.map(([label,value,icone])=>'<div class="rounded-xl border border-slate-200 bg-white p-3"><p class="text-[10px] font-bold text-slate-500"><i class="fa-solid '+icone+' mr-1.5 text-emerald-800"></i>'+utiEsc(label)+'</p><p class="mt-1 break-words text-[11px] font-bold leading-relaxed text-slate-800">'+utiEsc(value)+'</p></div>').join('')+'</div></section>':'')+
   '<section class="mt-4 rounded-xl border border-slate-200 bg-slate-50 p-3 sm:p-4"><h4 class="text-xs font-extrabold text-slate-800">Dados da alteração</h4><label class="mt-3 block text-[11px] font-bold text-slate-700">'+(avulso?'Nova data de UTI':'Nova data da cirurgia')+'<input id="utiNovaData" type="date" min="'+utiDataISO(new Date(Date.now()+(avulso?0:86400000)))+'" value="'+utiEsc(novaData)+'" class="mt-1 min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-[13px] font-semibold text-slate-800 focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-100"></label>'+
   '<label class="mt-3 block text-[11px] font-bold text-slate-700">Motivo do reagendamento <span class="text-rose-700">*</span><textarea id="utiMotivoMovimento" rows="3" maxlength="1000" required placeholder="Descreva o motivo da alteração..." class="mt-1 w-full resize-y rounded-xl border border-slate-300 bg-white px-3 py-3 text-[13px] font-normal text-slate-800 placeholder:text-slate-400 focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-100"></textarea><span class="mt-1 block text-[10px] font-normal text-slate-500">Campo obrigatório. O motivo será registrado no histórico da movimentação.</span></label></section>'+
  '</div>'+
  '<footer class="flex shrink-0 flex-col-reverse gap-2 border-t border-slate-200 bg-slate-50 px-4 py-3 sm:flex-row sm:justify-end sm:px-6"><button type="button" onclick="utiFecharModalMovimento()" class="min-h-11 rounded-xl border border-slate-300 bg-white px-5 py-2.5 text-xs font-bold text-slate-700 hover:bg-slate-100">Cancelar</button><button id="utiConfirmarMovimento" type="button" onclick="utiConfirmarMovimento(&#39;'+utiEsc(r.id)+'&#39;,&#39;'+(avulso?'avulso':'cirurgia')+'&#39;)" class="min-h-11 rounded-xl bg-[#123C32] px-5 py-2.5 text-xs font-extrabold text-white shadow-sm hover:bg-emerald-900 focus:outline-none focus:ring-2 focus:ring-emerald-700 focus:ring-offset-2"><i class="fa-solid fa-check mr-2"></i>Confirmar alteração</button></footer>'+
 '</div>';
 modal.addEventListener('click',e=>{if(e.target===modal)utiFecharModalMovimento();});
 modal.addEventListener('keydown',e=>{if(e.key==='Escape')utiFecharModalMovimento();});
 document.body.appendChild(modal);document.body.classList.add('overflow-hidden');
 setTimeout(()=>document.getElementById('utiMotivoMovimento')?.focus(),50);
}
function utiFecharModalMovimento(){
 const modal=document.getElementById('utiModalMovimentoDrag');if(modal)modal.remove();
 if(!document.getElementById('utiModalPaciente')?.classList.contains('is-open'))document.body.classList.remove('overflow-hidden');
}
function utiAbrirDrawer(){const painel=document.getElementById('utiModalPaciente');if(!painel)return;if(painel.parentElement!==document.body)document.body.appendChild(painel);painel.classList.remove('hidden');painel.classList.add('is-open');document.body.classList.add('uti-drawer-open');}
function utiFecharPaciente(){const painel=document.getElementById('utiModalPaciente');if(painel){painel.classList.add('hidden');painel.classList.remove('is-open');}document.body.classList.remove('uti-drawer-open');}
function utiImprimirCalendario(){
 const estilo=document.createElement('style');estilo.id='utiPrintPageRule';estilo.textContent='@page{size:A4 landscape;margin:8mm}';document.head.appendChild(estilo);
 const limpar=()=>{document.getElementById('utiPrintPageRule')?.remove();window.removeEventListener('afterprint',limpar);};
 window.addEventListener('afterprint',limpar,{once:true});
 try{window.print();}catch(erro){limpar();throw erro;}
}
function utiConfigurarEventos(){
 const bind=(id,fn)=>{const el=document.getElementById(id);if(el&&!el.dataset.utiBound){el.addEventListener('click',fn);el.dataset.utiBound='1';}};
 bind('utiMesAnterior',()=>utiVisao==='semanal'?utiMudarSemana(-1):utiMudarMes(-1));bind('utiProximoMes',()=>utiVisao==='semanal'?utiMudarSemana(1):utiMudarMes(1));bind('utiIrHoje',utiIrHoje);
 bind('utiVisaoSemanal',()=>{utiVisao='semanal';utiIrHoje();});bind('utiVisaoMensal',()=>{utiVisao='mensal';utiIrHoje();});
 bind('utiImprimir',utiImprimirCalendario);const add=document.getElementById('utiAdicionarPaciente');if(add){add.classList.toggle('hidden',!utiPodeIncluirAvulso());if(!add.dataset.utiBound){add.addEventListener('click',utiAbrirAdicionarPaciente);add.dataset.utiBound='1';}}
 const cal=document.getElementById('utiCalendario');
 if(cal&&!cal.dataset.utiDragBound){
  const limparAlvos=()=>{cal.querySelectorAll('.uti-day-card').forEach(el=>{el.style.outline='';el.style.outlineOffset='';});cal.querySelectorAll('.uti-patient-link').forEach(el=>{el.style.opacity='';el.style.cursor='grab';});};
  cal.addEventListener('dragstart',e=>{
   const item=e.target.closest('.uti-patient-link[data-uti-id]');if(!item)return;
   const registro=utiRegistros.find(r=>String(r.id)===String(item.dataset.utiId));if(!registro)return;
   const permitido=registro.tipo==='avulso'?utiPodeIncluirAvulso():utiPodeReagendar();
   if(!permitido){e.preventDefault();exibirToast('Seu perfil não tem permissão para mover este paciente.','aviso');return;}
   e.dataTransfer.setData('text/plain',String(registro.id));e.dataTransfer.effectAllowed='move';item.style.opacity='.45';
  });
  cal.addEventListener('dragend',limparAlvos);
  cal.addEventListener('dragover',e=>{const dia=e.target.closest('.uti-day-card[data-uti-date]');if(!dia)return;e.preventDefault();e.dataTransfer.dropEffect='move';dia.style.outline='2px dashed #15803d';dia.style.outlineOffset='-3px';});
  cal.addEventListener('dragleave',e=>{const dia=e.target.closest('.uti-day-card[data-uti-date]');if(dia&&(!e.relatedTarget||!dia.contains(e.relatedTarget))){dia.style.outline='';dia.style.outlineOffset='';}});
  cal.addEventListener('drop',e=>{
   const dia=e.target.closest('.uti-day-card[data-uti-date]');if(!dia)return;e.preventDefault();const id=e.dataTransfer.getData('text/plain');limparAlvos();
   const registro=utiRegistros.find(r=>String(r.id)===String(id));if(!registro)return;
   const novaData=dia.dataset.utiDate,hoje=utiDataISO(new Date());
   if(novaData===String(registro.data_prevista).slice(0,10)){exibirToast('O paciente já está programado para esta data.','aviso');return;}
   if(novaData<=hoje){exibirToast('A nova data deve ser posterior a hoje. Não é permitido mover para hoje ou para uma data passada.','aviso');return;}
   utiAbrirModalMovimento(id,novaData);
  });
  cal.dataset.utiDragBound='1';
 }
 const modal=document.getElementById('utiModalPaciente');if(modal&&!modal.dataset.utiBound){modal.addEventListener('click',e=>{if(e.target===modal||e.target.closest('[data-uti-close]'))utiFecharPaciente();});document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!modal.classList.contains('hidden'))utiFecharPaciente();});modal.dataset.utiBound='1';}
}
utiConfigurarEventos();

function inicializarAgendaEletiva(){const campo=document.getElementById('filtroDataAgendaEletiva');if(!campo)return Promise.resolve();if(!campo.value)campo.value=dataLocalISOAgenda(new Date());atualizarSemanaAgendaEletiva();return carregarDadosAgendaEletiva();}

function mapaCirurgicoHojeISO(){return dataLocalISOAgenda(new Date());}
function mapaCirurgicoDataISO(){return document.getElementById('mapaCirurgicoData')?.value||dataLocalISOAgenda(new Date(Date.now()+86400000));}
function mapaCirurgicoNavegarData(n){const c=document.getElementById('mapaCirurgicoData');if(!c)return;const d=new Date(mapaCirurgicoDataISO()+'T12:00:00');d.setDate(d.getDate()+n);const v=dataLocalISOAgenda(d),h=mapaCirurgicoHojeISO();c.value=v<h?h:v;mapaCirurgicoRenderizar();}
function mapaCirurgicoAlterarData(){const c=document.getElementById('mapaCirurgicoData');if(c&&c.value<mapaCirurgicoHojeISO())c.value=mapaCirurgicoHojeISO();mapaCirurgicoRenderizar();}
async function mapaCirurgicoInicializar(){const c=document.getElementById('mapaCirurgicoData');if(!c)return;cpamLoadingAtualizar(12,'Preparando mapa cirúrgico','Definindo a data da programação');const d=new Date();d.setDate(d.getDate()+1);c.min=mapaCirurgicoHojeISO();c.value=dataLocalISOAgenda(d);cpamLoadingAtualizar(30,'Consultando programação','Buscando cirurgias e respostas do Bloco');await carregarDadosAgendaEletiva();cpamLoadingAtualizar(88,'Montando mapa cirúrgico','Organizando procedimentos, equipes e materiais');mapaCirurgicoRenderizar();cpamLoadingAtualizar(95,'Mapa cirúrgico pronto','Finalizando a tela');}
function mapaCirurgicoAlternarOPME(id){const sim=document.getElementById('mapa-opme-sim-'+id),area=document.getElementById('mapa-opme-area-'+id);if(area)area.classList.toggle('hidden',!sim?.checked);}
function renderizarPendenciasBloco(){
 const tabela=document.getElementById('pendenciasBlocoTabela'),total=document.getElementById('pendenciasBlocoTotal');if(!tabela)return;
 const PENDENCIAS_BLOCO_POR_PAGINA=50;
 if(pendenciasBlocoCarregando){tabela.innerHTML='<div class="py-8 text-center text-xs text-slate-500"><i class="fa-solid fa-spinner fa-spin mr-2"></i>Carregando pendências...</div>';if(total)total.textContent='…';return;}
 const hojeLocal=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Fortaleza',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
 const termo=(document.getElementById('pendenciasBlocoBusca')?.value||'').trim().toLocaleLowerCase('pt-BR');
 const pendencias=(pendenciasBlocoRegistros||[]).filter(r=>{
  if(r.identificacao_origem!=='REGULACAO'||r.situacao!=='aguardando_bloco')return false;
  const p=pendenciasBlocoPacientes[r.paciente_id]||{},m=pendenciasBlocoProfissionais[r.profissional_responsavel_id]||{};
  const campos=[p.nome_paciente,p.codigo_paciente,p.cpf,p.cns,p.numero_cadastro_ambulatorio,r.procedimento_nome,r.procedimento_codigo_origem,m.nome,m.nome_abreviado,m.crm];
  return !termo||campos.some(v=>String(v||'').toLocaleLowerCase('pt-BR').includes(termo));
 }).sort((a,b)=>String(a.data_prevista||'').localeCompare(String(b.data_prevista||'')));
 if(total)total.textContent=pendencias.length+' '+(pendencias.length===1?'pendência':'pendências');
 const totalPaginas=Math.max(1,Math.ceil(pendencias.length/PENDENCIAS_BLOCO_POR_PAGINA));
 pendenciasBlocoPagina=Math.min(Math.max(1,pendenciasBlocoPagina),totalPaginas);
 const inicioPagina=(pendenciasBlocoPagina-1)*PENDENCIAS_BLOCO_POR_PAGINA;
 const pagina=pendencias.slice(inicioPagina,inicioPagina+PENDENCIAS_BLOCO_POR_PAGINA);
 if(!pendencias.length){tabela.innerHTML='<div class="rounded-xl border border-dashed border-emerald-200 bg-emerald-50/40 px-4 py-10 text-center"><i class="fa-solid fa-circle-check text-2xl text-emerald-600"></i><p class="mt-3 text-sm font-bold text-slate-800">'+(termo?'Nenhuma pendência encontrada':'Nenhuma cirurgia pendente')+'</p><p class="mt-1 text-xs text-slate-500">'+(termo?'Tente outro nome, prontuário ou procedimento.':'Todas as solicitações encaminhadas já receberam resposta.')+'</p></div>';return;}
 const linhas=pagina.map((r,i)=>{const p=pendenciasBlocoPacientes[r.paciente_id]||{},m=pendenciasBlocoProfissionais[r.profissional_responsavel_id]||{},data=r.data_prevista?new Date(String(r.data_prevista).slice(0,10)+'T12:00:00').toLocaleDateString('pt-BR'):'—',codigo=p.codigo_paciente?'#'+String(p.codigo_paciente).padStart(7,'0'):'—';return '<tr class="border-b border-slate-100 last:border-0 hover:bg-amber-50/40"><td class="whitespace-nowrap px-3 py-3 text-[11px] font-bold text-slate-400">'+(inicioPagina+i+1)+'</td><td class="whitespace-nowrap px-3 py-3 text-xs font-bold text-slate-700">'+data+'</td><td class="min-w-[190px] px-3 py-3"><strong class="block text-sm font-extrabold leading-snug text-slate-900">'+escaparHtml(p.nome_paciente||'Paciente não identificado')+'</strong><span class="mt-1 block text-[10px] text-slate-500">Prontuário Bloco: '+escaparHtml(codigo)+'</span></td><td class="min-w-[210px] px-3 py-3 text-xs font-semibold text-slate-800">'+escaparHtml(r.procedimento_nome||'Procedimento não informado')+'</td><td class="min-w-[150px] px-3 py-3 text-[11px] text-slate-700">'+escaparHtml(m.nome_abreviado||m.nome||'Não informado')+'</td><td class="whitespace-nowrap px-3 py-3"><span class="inline-flex rounded-full border border-amber-200 bg-amber-50 px-2.5 py-1 text-[10px] font-extrabold text-amber-800">AGUARDANDO</span></td><td class="px-3 py-3"><button type="button" onclick="abrirRegistroCirurgiaDoAgendamento(&quot;'+escaparHtml(r.id)+'&quot;)" class="inline-flex min-h-10 items-center justify-center gap-2 rounded-lg bg-[#123C32] px-3 py-2 text-[11px] font-extrabold text-white hover:bg-[#1b5948]"><i class="fa-solid fa-clipboard-check"></i>Responder</button></td></tr>';}).join('');
 tabela.innerHTML='<div class="overflow-x-auto"><table class="w-full min-w-[900px] text-left"><thead class="bg-slate-50 text-[10px] font-extrabold uppercase tracking-wide text-slate-500"><tr><th class="px-3 py-3">Nº</th><th class="px-3 py-3">Data prevista</th><th class="px-3 py-3">Paciente</th><th class="px-3 py-3">Procedimento</th><th class="px-3 py-3">Profissional</th><th class="px-3 py-3">Situação</th><th class="px-3 py-3">Ação</th></tr></thead><tbody>'+linhas+'</tbody></table></div>'+(pendencias.length>PENDENCIAS_BLOCO_POR_PAGINA?reguladosHtmlPaginacao(pendencias.length,pendenciasBlocoPagina,PENDENCIAS_BLOCO_POR_PAGINA,'pendenciasBlocoMudarPagina'):'');
}
function mapaCirurgicoRenderizar(){const box=document.getElementById('mapaCirurgicoTabela'),c=document.getElementById('mapaCirurgicoData');if(!box||!c)return;const iso=mapaCirurgicoDataISO(),d=new Date(iso+'T12:00:00');document.getElementById('mapaCirurgicoTitulo').textContent='Mapa cirúrgico · '+d.toLocaleDateString('pt-BR');document.getElementById('mapaCirurgicoDiaSemana').textContent=d.toLocaleDateString('pt-BR',{weekday:'long',day:'2-digit',month:'long',year:'numeric'});if(agendaEletivaCarregando){box.textContent='Carregando procedimentos...';return;}const rs=(agendaEletivaRegistros||[]).filter(r=>String(r.data_prevista||'').slice(0,10)===iso);if(!rs.length){box.innerHTML='<div class="rounded-xl border border-dashed border-slate-200 bg-slate-50 p-8 text-center text-sm text-slate-600">Nenhum procedimento programado para esta data.</div>';return;}box.innerHTML='<p class="mb-3 text-xs font-bold">'+rs.length+' procedimento(s) programado(s)</p>'+rs.map((r,i)=>{const p=agendaEletivaPacientes[r.paciente_id]||{},m=agendaEletivaProfissionais[r.profissional_responsavel_id]||{},t=String(r.turno_cirurgico||r.turno_atend||'').toUpperCase(),local=String(r.local||''),op=String(r.opme_descricao||''),temOpme=r.opme_necessaria===true,ob=String(r.observacao_bloco||''),opts=['','MANHÃ','TARDE','INTEGRAL'].map(v=>'<option value="'+v+'" '+(t===v?'selected':'')+'>'+(v||'Selecionar turno')+'</option>').join(''),locais=['BLOCO CIRÚRGICO','PEQUENAS CIRURGIAS'];if(local&&!locais.includes(local.toLocaleUpperCase('pt-BR')))locais.unshift(local);const optsLocal=['<option value="">Definir local</option>'].concat(locais.map(v=>'<option value="'+escaparHtml(v)+'" '+(local.toLocaleUpperCase('pt-BR')===v.toLocaleUpperCase('pt-BR')?'selected':'')+'>'+escaparHtml(v)+'</option>')).join('');return '<article class="mb-3 rounded-xl border border-slate-200 p-3"><div class="mb-3"><strong class="block text-sm font-extrabold">'+escaparHtml(p.nome_paciente||'Paciente não identificado')+'</strong><span class="text-[10px] text-slate-500">Prontuário Bloco: '+escaparHtml(p.codigo_paciente||'—')+'</span><p class="mt-2 text-xs font-semibold">'+escaparHtml(r.procedimento_nome||'Procedimento não informado')+'</p><p class="mt-1 text-[11px] text-slate-600">Médico: '+escaparHtml(m.nome_abreviado||m.nome||'Não informado')+'</p></div><div class="grid grid-cols-1 gap-3 sm:grid-cols-2"><label><span class="mb-1 block text-[10px] font-bold uppercase text-slate-500">Turno</span><select id="mapa-turno-'+r.id+'" class="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-xs">'+opts+'</select></label><label><span class="mb-1 block text-[10px] font-bold uppercase text-slate-500">Local da cirurgia</span><select id="mapa-local-'+r.id+'" class="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-xs">'+optsLocal+'</select></label><div class="sm:col-span-1"><span class="mb-1 block text-[10px] font-bold uppercase text-slate-500">Necessita OPME?</span><div class="grid grid-cols-2 gap-2"><label for="mapa-opme-sim-'+r.id+'" class="cursor-pointer"><input id="mapa-opme-sim-'+r.id+'" type="radio" name="mapa-opme-'+r.id+'" value="sim" '+(temOpme?'checked':'')+' onchange="mapaCirurgicoAlternarOPME(&quot;'+escaparHtml(r.id)+'&quot;)" class="peer sr-only"><span class="flex min-h-12 items-center justify-center gap-2 rounded-xl border-2 border-slate-300 bg-white px-3 text-sm font-extrabold tracking-wide text-slate-700 transition peer-checked:border-emerald-900 peer-checked:bg-emerald-900 peer-checked:text-white"><i class="fa-solid fa-circle-check"></i>SIM</span></label><label for="mapa-opme-nao-'+r.id+'" class="cursor-pointer"><input id="mapa-opme-nao-'+r.id+'" type="radio" name="mapa-opme-'+r.id+'" value="nao" '+(r.opme_necessaria===false?'checked':'')+' onchange="mapaCirurgicoAlternarOPME(&quot;'+escaparHtml(r.id)+'&quot;)" class="peer sr-only"><span class="flex min-h-12 items-center justify-center gap-2 rounded-xl border-2 border-slate-300 bg-white px-3 text-sm font-extrabold tracking-wide text-slate-700 transition peer-checked:border-red-800 peer-checked:bg-red-800 peer-checked:text-white"><i class="fa-solid fa-circle-xmark"></i>NÃO</span></label></div></div><div id="mapa-opme-area-'+r.id+'" class="'+(temOpme?'':'hidden')+' sm:col-span-2"><label for="mapa-opme-descricao-'+r.id+'" class="mb-1 block text-[10px] font-bold uppercase text-slate-500">Quais OPME / materiais serão necessários?</label><textarea id="mapa-opme-descricao-'+r.id+'" rows="5" maxlength="2000" placeholder="Descreva detalhadamente os materiais, órteses, próteses e equipamentos necessários..." class="min-h-[140px] w-full rounded-lg border border-slate-300 bg-white px-3 py-3 text-sm leading-relaxed">'+escaparHtml(op)+'</textarea></div><label class="sm:col-span-2"><span class="mb-1 block text-[10px] font-bold uppercase text-slate-500">Observação</span><textarea id="mapa-observacao-'+r.id+'" rows="2" maxlength="2000" class="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-xs">'+escaparHtml(ob)+'</textarea></label><div class="flex justify-end sm:col-span-2"><button id="mapa-salvar-'+r.id+'" type="button" onclick="mapaCirurgicoSalvar(&quot;'+escaparHtml(r.id)+'&quot;)" class="min-h-10 rounded-lg bg-[#123C32] px-4 py-2 text-xs font-bold text-white">Salvar dados do mapa</button></div></div></article>';}).join('');}
async function mapaCirurgicoSalvar(id){if(!['administrador','bloco'].includes(perfilAtual?.role)){exibirToast('Somente o Bloco ou o administrador pode editar os dados do mapa cirúrgico.','erro');return;}const turno=document.getElementById('mapa-turno-'+id)?.value||null,local=document.getElementById('mapa-local-'+id)?.value||null,opmeSim=document.getElementById('mapa-opme-sim-'+id)?.checked===true,opmeNao=document.getElementById('mapa-opme-nao-'+id)?.checked===true,opmeResposta=opmeSim?true:(opmeNao?false:null),opme=opmeSim?((document.getElementById('mapa-opme-descricao-'+id)?.value||'').trim()||null):null,obs=(document.getElementById('mapa-observacao-'+id)?.value||'').trim()||null,b=document.getElementById('mapa-salvar-'+id);if(b){b.disabled=true;b.textContent='Salvando...';}try{const {data,error}=await supabaseClient.from('agendamentos_eletivos').update({turno_cirurgico:turno,local:local,opme_necessaria:opmeResposta,opme_descricao:opme,observacao_bloco:obs}).eq('id',id).select('id').single();if(error)throw error;if(!data)throw new Error('Nenhuma alteração foi confirmada.');const r=agendaEletivaRegistros.find(x=>String(x.id)===String(id));if(r)Object.assign(r,{turno_cirurgico:turno,local:local,opme_necessaria:opmeResposta,opme_descricao:opme,observacao_bloco:obs});exibirToast('Dados do mapa cirúrgico salvos.','sucesso');mapaCirurgicoRenderizar();}catch(e){console.error(e);exibirToast('Não foi possível salvar: '+(e.message||'erro inesperado'),'erro');if(b){b.disabled=false;b.textContent='Salvar dados do mapa';}}}
function mapaCirurgicoImprimir(){const c=document.getElementById('filtroDataAgendaEletiva');if(!c){exibirToast('A impressão da programação não está disponível.','erro');return;}c.value=mapaCirurgicoDataISO();agendaEletivaImprimirProgramacaoDia();}
function pacientesHojeDataISO(){const campo=document.getElementById('pacientesHojeData');return campo?.value||dataLocalISOAgenda(new Date());}
let pacientesHojeRegistros=[],pacientesHojePacientes={},pacientesHojeProfissionais={},pacientesHojeCirurgias=[],pacientesHojeCirurgiasComBiopsia=new Set(),pacientesHojeCarregando=false,pacientesHojeRequestToken=0;
async function carregarDadosPacientesAgendadosDia(dataISO=pacientesHojeDataISO()){
 const tabela=document.getElementById('pacientesHojeTabela');if(!tabela)return;
 const token=++pacientesHojeRequestToken,iso=String(dataISO||pacientesHojeDataISO()).slice(0,10);
 pacientesHojeCarregando=true;pacientesHojeRegistros=[];pacientesHojePacientes={};pacientesHojeProfissionais={};pacientesHojeCirurgias=[];pacientesHojeCirurgiasComBiopsia=new Set();
 tabela.innerHTML='<div class="py-10 text-center text-xs text-slate-500"><i class="fa-solid fa-spinner fa-spin mr-2"></i>Carregando procedimentos do dia...</div>';
 try{
  const dataBR=iso.split('-').reverse().join('/');
  const [agendaResult,cirurgiasResult]=await Promise.all([
   supabaseClient.from('agendamentos_eletivos').select('id,paciente_id,profissional_responsavel_id,procedimento_nome,procedimento_catalogo_codigo,procedimento_codigo_origem,data_prevista,turno_atend,turno_cirurgico,local,situacao,respondido_por,respondido_em,prontuario_legado,identificacao_origem,nova_data_sugerida,dados_origem,opme_necessaria,opme_descricao,observacao_bloco,classificacao_bloco,agendamento_anterior_id,cirurgia_id,orientacoes_preparo').eq('data_prevista',iso).order('data_prevista',{ascending:true}).limit(500),
   supabaseClient.from('cirurgias').select('id,paciente_id,agendamento_eletivo_id,Data_da_Cirurgia,prontuario,Nome_Paciente,Procedimento1,Procedimento2,Procedimento3,Especialidade,Situaçao,Medico,turno_cirurgico,sala_cirurgica').or('Data_da_Cirurgia.eq.'+dataBR+',Data_da_Cirurgia.eq.'+iso).order('Nome_Paciente',{ascending:true}).limit(500)
  ]);
  if(agendaResult.error)throw agendaResult.error;if(cirurgiasResult.error)throw cirurgiasResult.error;if(token!==pacientesHojeRequestToken)return;
  const registros=agendaResult.data||[],ids=[...new Set(registros.map(x=>x.paciente_id).filter(Boolean))],profissionaisIds=[...new Set(registros.map(x=>x.profissional_responsavel_id).filter(Boolean))];
  const [vinculadas,pacientesResult,profissionaisResult]=await Promise.all([
   agendaEletivaCarregarCirurgiasVinculadas(registros),
   ids.length?supabaseClient.from('pacientes').select('id,nome_paciente,data_nascimento,codigo_paciente,cns,cpf,nome_mae,numero_cadastro_ambulatorio,telefone,municipio,endereco,bairro,cep,numero,sexo').in('id',ids):Promise.resolve({data:[],error:null}),
   profissionaisIds.length?supabaseClient.from('profissionais').select('id,nome,nome_abreviado,crm,especialidade').in('id',profissionaisIds):Promise.resolve({data:[],error:null})
  ]);
  if(pacientesResult.error)throw pacientesResult.error;if(profissionaisResult.error)throw profissionaisResult.error;if(token!==pacientesHojeRequestToken)return;
  for(const registro of registros){registro.cirurgia_vinculada=vinculadas[String(registro.cirurgia_id)]||vinculadas[String(registro.id)]||null;if(registro.cirurgia_vinculada){registro.cirurgia_id=registro.cirurgia_vinculada.id;const situacao=agendaEletivaSituacaoDaCirurgia(registro.cirurgia_vinculada);if(situacao)registro.situacao=situacao;else if(registro.respondido_em||registro.respondido_por||registro.cirurgia_vinculada)registro.situacao='respondida';}}
  const pacientes={},profissionais={};for(const p of pacientesResult.data||[])pacientes[p.id]=p;for(const p of profissionaisResult.data||[])profissionais[p.id]=p;
  const idsVinculados=new Set(registros.map(r=>String(r.cirurgia_id||'')).filter(Boolean)),agendasVinculadas=new Set(registros.map(r=>String(r.id||'')).filter(Boolean));
  pacientesHojeRegistros=registros;pacientesHojePacientes=pacientes;pacientesHojeProfissionais=profissionais;
  pacientesHojeCirurgias=(cirurgiasResult.data||[]).filter(c=>!idsVinculados.has(String(c.id))&&!(c.agendamento_eletivo_id&&agendasVinculadas.has(String(c.agendamento_eletivo_id))));
  const idsCirurgiasRealizadas=pacientesHojeCirurgias.map(c=>c.id).filter(Boolean);
  if(idsCirurgiasRealizadas.length){
   const {data:biopsiasRealizadas,error:erroBiopsiasRealizadas}=await supabaseClient.from('cpam_biopsias').select('cirurgia_id').in('cirurgia_id',idsCirurgiasRealizadas);
   if(erroBiopsiasRealizadas)throw erroBiopsiasRealizadas;
   pacientesHojeCirurgiasComBiopsia=new Set((biopsiasRealizadas||[]).map(b=>String(b.cirurgia_id)));
  }
  if(token!==pacientesHojeRequestToken)return;
  pacientesHojeCarregando=false;renderizarPacientesAgendadosHoje();
 }catch(error){if(token!==pacientesHojeRequestToken)return;console.error('Cirurgias do Dia:',error);pacientesHojeCarregando=false;tabela.innerHTML='<p class="rounded-xl border border-rose-200 bg-rose-50 p-4 text-xs text-rose-700">Não foi possível carregar os procedimentos desta data: '+escaparHtml(error.message||'Erro inesperado')+'</p>';}
}
function pacientesHojeNavegarData(dias){const campo=document.getElementById('pacientesHojeData');if(!campo)return;const data=new Date(pacientesHojeDataISO()+'T12:00:00');data.setDate(data.getDate()+dias);campo.value=dataLocalISOAgenda(data);void carregarDadosPacientesAgendadosDia(campo.value);}
function inicializarPacientesAgendadosHoje(){const campo=document.getElementById('pacientesHojeData');if(!campo)return Promise.resolve();if(!campo.value)campo.value=dataLocalISOAgenda(new Date());return carregarDadosPacientesAgendadosDia(campo.value);}
async function abrirOrientacoesBiopsiaCirurgiaRealizada(cirurgiaId){
 const janela=window.open('about:blank','_blank');
 if(!janela){exibirToast('O navegador bloqueou a nova janela. Permita pop-ups para abrir as orientações.','aviso');return;}
 let aoReceberPronto=null;
 try{
  // A janela recebe uma tela de preparação imediatamente, evitando a aparência de página em branco.
  janela.document.open();
  janela.document.write('<!doctype html><html lang="pt-BR"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Preparando orientações · CPAM</title><body style="margin:0;min-height:100vh;display:grid;place-items:center;background:#f1f5f9;font:600 15px Arial,sans-serif;color:#14532d"><main style="padding:28px;text-align:center"><strong>CPAM · BLOCO CIRÚRGICO</strong><p style="color:#475569;font-weight:400">Consultando a solicitação de biópsia e preparando o documento...</p></main></body></html>');
  janela.document.close();
  const {data:registro,error:erroRegistro}=await supabaseClient.from('cirurgias').select('id,paciente_id,Data_da_Cirurgia,prontuario').eq('id',cirurgiaId).single();
  if(erroRegistro||!registro)throw erroRegistro||new Error('Cirurgia não encontrada.');
  const {data:biopsia,error:erroBiopsia}=await supabaseClient.from('cpam_biopsias').select('laboratorio,peca_retirada,laboratorio_nome').eq('cirurgia_id',registro.id).maybeSingle();
  if(erroBiopsia)throw erroBiopsia;
  if(!biopsia)throw new Error('Esta cirurgia não possui solicitação de biópsia registrada. Confira o indicador “Com biópsia” ou o Controle de Biópsias.');
  const laboratorio=String(biopsia.laboratorio||'').trim().toUpperCase();
  if(!['CEDC','CEDAPP','PARTICULAR'].includes(laboratorio))throw new Error('O laboratório de destino desta biópsia não está definido corretamente. Confira o Controle de Biópsias.');
  if(laboratorio==='PARTICULAR'&&!String(biopsia.laboratorio_nome||'').trim())throw new Error('O nome do laboratório particular não foi informado. Corrija a solicitação no Controle de Biópsias.');
  const {data:paciente,error:erroPaciente}=await supabaseClient.from('pacientes').select('nome_paciente,data_nascimento,codigo_paciente,numero_be_vitai,cpf').eq('id',registro.paciente_id).single();
  if(erroPaciente||!paciente)throw erroPaciente||new Error('Paciente não encontrado.');
  const dataProcedimento=normalizarDataParaInput(registro.Data_da_Cirurgia)||registro.Data_da_Cirurgia||'';
  if(laboratorio==='PARTICULAR'){
   const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
   const dataFormatada=dataProcedimento?formatarData(dataProcedimento):'Não informada';
   const nomeLaboratorio=String(biopsia.laboratorio_nome||'').trim();
   const prontuario=String(paciente.numero_be_vitai||'').trim();
   const cpf=String(paciente.cpf||'').replace(/\D/g,'');
   const cpfFormatado=cpf.length===11?cpf.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/,'$1.$2.$3-$4'):(cpf||'Não informado');
   const html='<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Orientações de biópsia · Laboratório particular</title><style>'+
    '@page{size:A4;margin:14mm}*{box-sizing:border-box}body{margin:0;padding:18px;background:#f1f5f9;color:#111827;font:14px/1.5 Arial,sans-serif}.toolbar{max-width:760px;margin:0 auto 12px;text-align:right}.toolbar button{border:0;border-radius:8px;background:#14532d;color:#fff;padding:11px 18px;font-weight:800;cursor:pointer}.sheet{max-width:760px;min-height:250mm;margin:0 auto;background:#fff;padding:28px;border:1px solid #e2e8f0;border-top:5px solid #14532d}.header{display:flex;align-items:center;gap:18px;padding-bottom:18px;border-bottom:1px solid #dbe3dd}.header img{width:118px;height:82px;object-fit:contain}.brand{font-size:17px;font-weight:900;line-height:1.25;color:#14532d}.brand small{display:block;margin-top:5px;font-size:11px;letter-spacing:.04em;color:#475569}.title{margin:24px 0 18px;font-size:19px;font-weight:900;color:#14532d}.field{margin-top:16px;padding:14px 16px;border:1px solid #dbe3dd;border-radius:9px;background:#fbfdfb}.label{font-size:10px;font-weight:900;letter-spacing:.07em;text-transform:uppercase;color:#475569}.value{margin-top:5px;font-size:16px;font-weight:700;color:#111827;overflow-wrap:anywhere}.patient{font-size:20px;text-transform:uppercase}.lab{margin-top:24px;padding:20px;border:2px solid #14532d;border-radius:12px;background:#edf6ef;text-align:center}.lab-label{font-size:11px;font-weight:900;letter-spacing:.08em;text-transform:uppercase;color:#14532d}.lab-name{margin-top:9px;font-size:22px;line-height:1.25;font-weight:900;color:#103c2a;overflow-wrap:anywhere}.lab-tag{display:inline-block;margin-top:10px;padding:5px 12px;border-radius:999px;background:#14532d;color:#fff;font-size:11px;font-weight:900;letter-spacing:.06em}.footer{margin-top:28px;padding-top:12px;border-top:1px solid #e2e8f0;color:#475569;font-size:11px}@media(max-width:560px){body{padding:8px}.sheet{min-height:0;padding:18px}.header{align-items:flex-start}.header img{width:90px;height:66px}.lab-name{font-size:19px}}@media print{body{padding:0;background:#fff}.toolbar{display:none}.sheet{max-width:none;min-height:0;border:0;border-top:4px solid #14532d;padding:8px;box-shadow:none}.field,.lab{break-inside:avoid}}'+
    '</style></head><body><div class="toolbar"><button type="button" onclick="window.print()">Imprimir orientações</button></div><main class="sheet"><header class="header"><img src="/LOGO-CPAM.svg" alt="Logotipo do Complexo Pediátrico Arlinda Marques"><div class="brand">COMPLEXO PEDIÁTRICO ARLINDA MARQUES<small>CPAM · BLOCO CIRÚRGICO</small></div></header><h1 class="title">Orientações para entrega da biópsia</h1><section class="field"><div class="label">Paciente</div><div class="value patient">'+esc(paciente.nome_paciente||'Paciente não identificado')+'</div>'+(prontuario?'<div class="value" style="font-size:12px;color:#475569">Prontuário: '+esc(prontuario)+'</div>':'')+'<div class="value" style="font-size:13px;color:#334155">CPF: '+esc(cpfFormatado)+'</div></section><section class="field"><div class="label">Data do procedimento</div><div class="value">'+esc(dataFormatada)+'</div></section><section class="field"><div class="label">Peça retirada para biópsia</div><div class="value">'+esc(biopsia.peca_retirada||'Não informada')+'</div></section><section class="lab"><div class="lab-label">Laboratório de destino</div><div class="lab-name">'+esc(nomeLaboratorio)+'</div><span class="lab-tag">(PARTICULAR)</span></section></main></body></html>';
   janela.document.open();janela.document.write(html);janela.document.close();janela.focus();return;
  }
  const modelo=laboratorio==='CEDC'?'cedc':'cedapp';
  aoReceberPronto=evento=>{
   if(evento.origin!==window.location.origin||evento.source!==janela||evento.data?.type!=='CPAM_BIOPSIA_READY')return;
   window.removeEventListener('message',aoReceberPronto);
   janela.postMessage({type:'CPAM_BIOPSIA_DATA',dados:{paciente:paciente.nome_paciente||'',dataProcedimento,dataNascimento:normalizarDataParaInput(paciente.data_nascimento)||paciente.data_nascimento||''}},window.location.origin);
  };
  window.addEventListener('message',aoReceberPronto);
  janela.location.href='/orientacoes-biopsia-'+modelo+'.html';
 }catch(error){
  if(aoReceberPronto)window.removeEventListener('message',aoReceberPronto);
  try{janela.close();}catch(_){}
  console.error('Abertura das orientações da biópsia pela lista de cirurgias realizadas:',error);
  exibirToast(error?.message||mensagemErroAmigavel(error,'Não foi possível abrir as orientações da biópsia.'),'aviso');
 }
}
function fecharOutrasOpcoesCirurgiaRealizada(summary){
 const atual=summary?.closest('details');
 document.querySelectorAll('#pacientesHojeTabela details.cpam-opcoes-cirurgia[open]').forEach(item=>{if(item!==atual)item.open=false;});
}
function abrirOpcaoCirurgiaRealizada(cirurgiaId,acao){
 const id=String(cirurgiaId||'').trim();if(!id)return;
 if(acao==='checklist'){definirRota('/cirurgias/'+encodeURIComponent(id)+'/checklist',false);resolverRotaAtual();return;}
 if(acao==='apac'){definirRota('/cirurgias/'+encodeURIComponent(id)+'/laudo-apac',false);resolverRotaAtual();return;}
 if(acao==='orientacoes'){void abrirOrientacoesBiopsiaCirurgiaRealizada(id);return;}
 if(acao==='editar'){
  if(!['administrador','coordenacao','cadastro'].includes(perfilAtual?.role)){exibirToast('Seu perfil não possui permissão para editar este registro cirúrgico.','erro');return;}
  definirRota('/cirurgias/'+encodeURIComponent(id)+'/editar',false);resolverRotaAtual();return;
 }
}
function menuOpcoesCirurgiaEletiva(cirurgiaId){
 const id=escaparHtml(cirurgiaId||'');if(!id)return '<span class="text-xs text-slate-400">—</span>';
 const podeEditar=['administrador','coordenacao','cadastro'].includes(perfilAtual?.role);
 return '<details class="cpam-opcoes-cirurgia relative min-w-[160px]"><summary onclick="fecharOutrasOpcoesCirurgiaRealizada(this)" class="inline-flex min-h-10 cursor-pointer list-none items-center justify-center gap-2 rounded-full border border-[#B7D2C2] bg-white px-3 py-2.5 text-xs font-extrabold text-[#14532D] shadow-sm transition-colors hover:border-[#14532D] hover:bg-[#F0F7F2] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#14532D]"><span class="flex h-7 w-7 items-center justify-center rounded-full bg-[#E3F0E8] text-[#14532D]"><i class="fa-solid fa-ellipsis-vertical"></i></span><span>Opções</span></summary><div class="mt-2 grid min-w-[210px] gap-1 rounded-xl border border-slate-200 bg-white p-2 shadow-lg"><button type="button" onclick="abrirOpcaoCirurgiaRealizada(&quot;'+id+'&quot;,&quot;checklist&quot;)" class="rounded-lg px-3 py-2 text-left text-xs font-semibold text-slate-700 hover:bg-emerald-50"><i class="fa-solid fa-clipboard-check mr-2 text-emerald-700"></i>Checklist cirúrgico</button><button type="button" onclick="abrirOpcaoCirurgiaRealizada(&quot;'+id+'&quot;,&quot;apac&quot;)" class="rounded-lg px-3 py-2 text-left text-xs font-semibold text-slate-700 hover:bg-violet-50"><i class="fa-solid fa-file-medical mr-2 text-violet-700"></i>Laudo APAC</button><button type="button" disabled title="Disponível em breve" class="w-full cursor-not-allowed rounded-lg px-3 py-2 text-left text-xs font-semibold text-slate-400"><i class="fa-solid fa-vials mr-2"></i>Identificação dos potinhos · Em preparação</button><button type="button" onclick="abrirOpcaoCirurgiaRealizada(&quot;'+id+'&quot;,&quot;orientacoes&quot;)" class="rounded-lg px-3 py-2 text-left text-xs font-semibold text-slate-700 hover:bg-orange-50"><i class="fa-solid fa-map-location-dot mr-2 text-orange-700"></i>Orientações da biópsia</button>'+(podeEditar?'<button type="button" onclick="abrirOpcaoCirurgiaRealizada(&quot;'+id+'&quot;,&quot;editar&quot;)" class="rounded-lg px-3 py-2 text-left text-xs font-semibold text-slate-700 hover:bg-sky-50"><i class="fa-solid fa-pen-to-square mr-2 text-sky-700"></i>Editar cirurgia</button>':'')+'</div></details>';
}
function renderizarPacientesAgendadosHoje(){
 const tabela=document.getElementById('pacientesHojeTabela'),campo=document.getElementById('pacientesHojeData');
 if(!tabela||!campo)return;
 
 const iso=campo.value||dataLocalISOAgenda(new Date()),data=new Date(iso+'T12:00:00');
 const dataExtenso=data.toLocaleDateString('pt-BR',{weekday:'long',day:'2-digit',month:'long',year:'numeric'});
 const titulo=document.getElementById('pacientesHojeTitulo'),dia=document.getElementById('pacientesHojeDiaSemana');
 if(titulo)titulo.textContent='Cirurgias programadas para o dia '+data.toLocaleDateString('pt-BR',{day:'2-digit',month:'2-digit',year:'numeric'});
 if(dia)dia.textContent=dataExtenso;
 if(pacientesHojeCarregando){
  tabela.innerHTML='<div class="py-10 text-center text-xs text-slate-500"><i class="fa-solid fa-spinner fa-spin mr-2"></i>Carregando procedimentos...</div>';return;
 }
 const registros=pacientesHojeRegistros;
 tabela.innerHTML='<div class="py-6 text-center text-xs text-slate-500"><i class="fa-solid fa-spinner fa-spin mr-2"></i>Consultando cirurgias realizadas...</div>';
 const realizadas=pacientesHojeCirurgias;
 let html='';
 if(registros.length){
  const linhas=registros.map((r,index)=>{
   const paciente=pacientesHojePacientes[r.paciente_id]||{},medico=pacientesHojeProfissionais[r.profissional_responsavel_id]||{},cirurgia=r.cirurgia_vinculada||null;
   const codigo=paciente.codigo_paciente!==null&&paciente.codigo_paciente!==undefined&&String(paciente.codigo_paciente).trim()!==''?'#'+String(paciente.codigo_paciente).padStart(7,'0'):'—';
   const nome=paciente.nome_paciente||'Paciente não identificado',procedimento=cirurgia?(cirurgia.Procedimento1||''):r.procedimento_nome||'Procedimento não informado';
   const profissional=cirurgia?.Medico||medico.nome_abreviado||medico.nome||'Não informado',especialidadeMedico=medico.especialidade||cirurgia?.Especialidade||'',turno=cirurgia?.turno_cirurgico||r.turno_cirurgico||r.turno_atend||'A definir',local=cirurgia?.sala_cirurgica||r.local||'A definir';
   const pendente=!cirurgia&&!r.respondido_em&&!r.respondido_por&&r.situacao==='aguardando_bloco',situacaoExibida=agendaEletivaSituacaoDaCirurgia(cirurgia)||(cirurgia?.Situaçao|| (pendente?'nao_respondida':r.situacao||'nao_respondida')),status=agendaEletivaStatusInfo(situacaoExibida);
   const acao=pendente
    ?'<button type="button" onclick="abrirRegistroCirurgiaDoAgendamento(&quot;'+escaparHtml(r.id)+'&quot;)" class="inline-flex min-h-11 max-w-full items-center justify-center gap-2 whitespace-normal rounded-lg border border-emerald-700 bg-emerald-50 px-4 py-3 text-sm font-extrabold leading-tight text-emerald-900 shadow-sm transition hover:bg-emerald-100"><i class="fa-solid fa-clipboard-check"></i>Resposta do Bloco</button>'
    :(r.cirurgia_id?menuOpcoesCirurgiaEletiva(r.cirurgia_id):'<span class="text-xs text-slate-400">—</span>');
   const statusPaciente=pendente?'<span class="mt-2 inline-flex items-center rounded-md border border-amber-200 bg-amber-50 px-2 py-1 text-[10px] font-semibold leading-tight text-amber-800">Aguardando Bloco</span>':'';
   const statusAcao=pendente?'':'<span class="inline-flex items-center rounded-full border px-2.5 py-1 text-[10px] font-bold '+status[1]+'">'+escaparHtml(status[0])+'</span>';
   return '<tr class="border-b border-slate-100 last:border-0 hover:bg-emerald-50/40"><td class="whitespace-nowrap px-3 py-3 text-[11px] font-bold text-slate-400">'+(index+1)+'</td><td class="min-w-[180px] px-3 py-3"><strong class="block break-words text-xs font-extrabold text-slate-900">'+escaparHtml(nome)+'</strong><span class="mt-1 block text-[10px] font-semibold text-slate-500">Prontuário Bloco: '+escaparHtml(codigo)+'</span></td><td class="min-w-[190px] break-words px-3 py-3 text-xs font-semibold leading-relaxed text-slate-800">'+escaparHtml(procedimento)+'</td><td class="min-w-[145px] px-3 py-3 text-[11px] text-slate-700"><strong class="block break-words font-semibold text-slate-800">'+escaparHtml(profissional)+'</strong><span class="mt-1 block break-words text-[10px] font-medium text-slate-500">'+(especialidadeMedico?escaparHtml(especialidadeMedico):'')+'</span></td><td class="min-w-[125px] px-3 py-3"><strong class="block text-[11px] text-slate-800">'+escaparHtml(turno)+'</strong><span class="mt-1 block break-words text-[10px] text-slate-500">'+escaparHtml(local)+'</span></td><td class="min-w-[150px] px-3 py-3"><span class="inline-flex h-10 w-[140px] min-w-[140px] items-center justify-center whitespace-nowrap rounded-xl border px-2 py-2 text-center text-xs font-extrabold leading-tight '+status[1]+'">'+escaparHtml(status[0])+'</span></td><td class="min-w-[160px] px-3 py-3">'+acao+'</td></tr>';
  }).join('');
  const cardsEletivos=registros.map((r,index)=>{
   const paciente=pacientesHojePacientes[r.paciente_id]||{},medico=pacientesHojeProfissionais[r.profissional_responsavel_id]||{},cirurgia=r.cirurgia_vinculada||null;
   const codigo=paciente.codigo_paciente!==null&&paciente.codigo_paciente!==undefined&&String(paciente.codigo_paciente).trim()!==''?'#'+String(paciente.codigo_paciente).padStart(7,'0'):'—';
   const nome=paciente.nome_paciente||'Paciente não identificado',procedimento=cirurgia?(cirurgia.Procedimento1||''):r.procedimento_nome||'Procedimento não informado';
   const profissional=cirurgia?.Medico||medico.nome_abreviado||medico.nome||'Não informado',especialidadeMedico=medico.especialidade||cirurgia?.Especialidade||'',turno=cirurgia?.turno_cirurgico||r.turno_cirurgico||r.turno_atend||'A definir',local=cirurgia?.sala_cirurgica||r.local||'A definir';
   const pendente=!cirurgia&&!r.respondido_em&&!r.respondido_por&&r.situacao==='aguardando_bloco',situacaoExibida=agendaEletivaSituacaoDaCirurgia(cirurgia)||(cirurgia?.Situaçao|| (pendente?'nao_respondida':r.situacao||'nao_respondida')),status=agendaEletivaStatusInfo(situacaoExibida);
   const acao=pendente
    ?'<button type="button" onclick="abrirRegistroCirurgiaDoAgendamento(&quot;'+escaparHtml(r.id)+'&quot;)" class="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-lg border border-emerald-700 bg-emerald-50 px-4 py-3 text-sm font-extrabold text-emerald-900 shadow-sm transition hover:bg-emerald-100"><i class="fa-solid fa-clipboard-check"></i>Resposta do Bloco</button>'
    :(r.cirurgia_id?menuOpcoesCirurgiaEletiva(r.cirurgia_id):'<span class="text-xs font-medium text-slate-500">—</span>');
   const situacao='<span class="inline-flex h-10 w-[140px] min-w-[140px] shrink-0 items-center justify-center whitespace-nowrap rounded-xl border px-2 py-2 text-center text-xs font-extrabold leading-tight '+status[1]+'">'+escaparHtml(status[0])+'</span>';
   return '<article class="w-full min-w-0 rounded-xl border border-emerald-200 bg-white p-3 text-slate-900 shadow-sm" style="background:#FFFFFF !important;color:#0F172A !important;color-scheme:light"><div class="flex min-w-0 items-start justify-between gap-2"><div class="min-w-0"><p class="text-[11px] font-bold uppercase tracking-wider text-slate-500" style="color:#64748B !important">Paciente '+(index+1)+'</p><h4 class="mt-1 break-words text-lg font-extrabold leading-tight text-slate-900" style="color:#0F172A !important;font-size:18px">'+escaparHtml(nome)+'</h4><p class="mt-1 break-words text-xs font-medium text-slate-600" style="color:#475569 !important">Prontuário Bloco: <strong class="font-bold text-slate-800" style="color:#1E293B !important">'+escaparHtml(codigo)+'</strong></p></div></div><div class="mt-3 border-t border-slate-100 pt-3"><p class="text-[10px] font-bold uppercase tracking-wider text-slate-500" style="color:#64748B !important">Procedimento</p><p class="mt-1 break-words text-[11px] font-medium leading-relaxed text-slate-800" style="color:#1E293B !important">'+escaparHtml(procedimento)+'</p><div class="mt-3 grid grid-cols-2 gap-3"><div class="min-w-0"><p class="text-[10px] font-bold uppercase tracking-wider text-slate-500" style="color:#64748B !important">Médico</p><p class="mt-1 break-words text-xs font-semibold text-slate-800" style="color:#1E293B !important">'+escaparHtml(profissional)+'</p></div><div class="min-w-0"><p class="text-[10px] font-bold uppercase tracking-wider text-slate-500" style="color:#64748B !important">Turno / local</p><p class="mt-1 break-words text-xs font-semibold text-slate-800" style="color:#1E293B !important">'+escaparHtml(turno)+'</p><p class="mt-0.5 break-words text-[11px] text-slate-600" style="color:#475569 !important">'+escaparHtml(local)+'</p></div></div><div class="mt-3 flex items-center justify-between gap-2 border-t border-slate-100 pt-3">'+situacao+''+(pendente?acao:(r.cirurgia_id&&['administrador','coordenacao','cadastro'].includes(perfilAtual?.role)?'<button type="button" onclick="editarCirurgiaVinculadaAgenda(&quot;'+escaparHtml(r.cirurgia_id)+'&quot;)" class="inline-flex h-10 w-[96px] min-w-[96px] max-w-[96px] shrink-0 items-center justify-center gap-1 rounded-full border border-[#CCE0D4] bg-[#F0F5F2] px-2 py-2 text-xs font-extrabold text-[#165130] shadow-none transition-colors hover:bg-[#DCEBE2] active:bg-[#DCEBE2] focus:outline-none focus:ring-2 focus:ring-[#165130]/25"><i class="fa-solid fa-pen-to-square"></i>Editar</button>':'<span class="text-xs font-medium text-slate-500">—</span>'))+'</div></div></article>';
  }).join('');
  html+='<div class="cpam-agenda-eletiva-resumo mb-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border px-4 py-3" style="display:flex !important;visibility:visible !important;opacity:1 !important;min-height:76px;color-scheme:light;background:#173B63 !important;background-color:#173B63 !important;border:1px solid #173B63 !important;border-color:#173B63 !important;color:#FFFFFF !important"><div style="display:block !important;visibility:visible !important;opacity:1 !important"><h3 class="text-base font-extrabold sm:text-lg" style="display:block !important;visibility:visible !important;opacity:1 !important;color:#FFFFFF !important"><i class="fa-solid fa-calendar-check mr-2"></i>Procedimentos Eletivos</h3><p class="mt-1 text-sm font-bold" style="display:block !important;visibility:visible !important;opacity:1 !important;color:#EAF2F8 !important">'+registros.length+' procedimento(s) na programação</p></div><span class="text-[11px] font-semibold" style="color:#EAF2F8 !important">Solicitações e respostas do Bloco</span></div><div class="hidden w-full overflow-x-auto rounded-xl border border-[#14532D] md:block"><table class="w-full min-w-[980px] border-collapse text-left"><thead class="bg-[#e7f1e9]"><tr><th class="px-3 py-3 text-[9px] font-extrabold uppercase tracking-wide text-[#14532D]">Nº</th><th class="px-3 py-3 text-[9px] font-extrabold uppercase tracking-wide text-[#14532D]">Paciente / prontuário</th><th class="px-3 py-3 text-[9px] font-extrabold uppercase tracking-wide text-[#14532D]">Procedimento</th><th class="px-3 py-3 text-[9px] font-extrabold uppercase tracking-wide text-[#14532D]">Médico</th><th class="px-3 py-3 text-[9px] font-extrabold uppercase tracking-wide text-[#14532D]">Turno / local</th><th class="px-3 py-3 text-[9px] font-extrabold uppercase tracking-wide text-[#14532D]">Situação</th><th class="px-3 py-3 text-[9px] font-extrabold uppercase tracking-wide text-[#14532D]">Ação</th></tr></thead><tbody class="divide-y divide-slate-100">'+linhas+'</tbody></table></div><div class="space-y-3 md:hidden">'+cardsEletivos+'</div>';
 }else{
  html+='<div class="rounded-xl border border-dashed border-slate-200 bg-slate-50 px-4 py-6 text-center"><i class="fa-solid fa-calendar-xmark text-xl text-slate-300"></i><p class="mt-2 text-sm font-bold text-slate-700">Nenhum procedimento na programação desta data</p></div>';
 }
 if(realizadas.length){
  const cardsRealizadas=realizadas.map((c,index)=>{
   const nome=c.Nome_Paciente||'Paciente não identificado',prontuario=c.prontuario||'—';
   const procedimento=(c.Procedimento1||'')||'Procedimento não informado';
   const medico=c.Medico||'Não informado',turno=c.turno_cirurgico||'—',local=c.sala_cirurgica||'—';
   return '<article class="rounded-xl border border-slate-200 bg-white p-3 shadow-sm"><div class="flex items-start justify-between gap-2"><div class="min-w-0"><p class="text-[10px] font-bold uppercase tracking-wide text-slate-400">Cirurgia '+(index+1)+'</p><h4 class="mt-1 break-words text-sm font-extrabold text-slate-900">'+escaparHtml(nome)+'</h4><p class="mt-1 text-[11px] font-semibold text-slate-500">Prontuário: '+escaparHtml(prontuario)+'</p></div></div><div class="mt-3 border-t border-slate-100 pt-3"><p class="text-[10px] font-bold uppercase tracking-wide text-slate-500">Procedimento</p><p class="mt-1 break-words text-xs font-semibold leading-relaxed text-slate-800">'+escaparHtml(procedimento)+'</p><div class="mt-3 grid grid-cols-2 gap-3"><div class="min-w-0"><p class="text-[10px] font-bold uppercase tracking-wide text-slate-500">Médico</p><p class="mt-1 break-words text-xs font-semibold text-slate-800">'+escaparHtml(medico)+'</p></div><div class="min-w-0"><p class="text-[10px] font-bold uppercase tracking-wide text-slate-500">Turno / local</p><p class="mt-1 break-words text-xs font-semibold text-slate-800">'+escaparHtml(turno)+'</p><p class="mt-0.5 break-words text-[11px] text-slate-500">'+escaparHtml(local)+'</p></div></div><div class="mt-3 flex flex-row items-center justify-between gap-2 border-t border-slate-100 pt-3"><div class="flex min-w-0 flex-col items-start gap-1"><span class="inline-flex h-10 w-[140px] min-w-[140px] items-center justify-center whitespace-nowrap rounded-xl border px-2 py-2 text-center text-xs font-extrabold '+agendaEletivaStatusInfo(c.Situaçao)[1]+'">'+escaparHtml(agendaEletivaStatusInfo(c.Situaçao)[0])+'</span><span class="mt-1 inline-flex items-center rounded-full border px-2 py-1 text-[10px] font-bold '+(pacientesHojeCirurgiasComBiopsia.has(String(c.id))?'border-violet-200 bg-violet-50 text-violet-800':'border-slate-200 bg-slate-50 text-slate-600')+'">'+(pacientesHojeCirurgiasComBiopsia.has(String(c.id))?'<i class="fa-solid fa-vial mr-1"></i>Com biópsia':'<i class="fa-solid fa-minus-circle mr-1"></i>Sem biópsia')+'</span></div>'+'<details class="cpam-opcoes-cirurgia relative min-w-[150px]"><summary onclick="fecharOutrasOpcoesCirurgiaRealizada(this)" class="flex h-10 cursor-pointer list-none items-center justify-center gap-2 rounded-full border border-[#B7D2C2] bg-white px-3 text-xs font-extrabold text-[#14532D] shadow-sm transition-colors hover:border-[#14532D] hover:bg-[#F0F7F2] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#14532D]"><span class="flex h-7 w-7 items-center justify-center rounded-full bg-[#E3F0E8] text-[#14532D]"><i class="fa-solid fa-ellipsis-vertical"></i></span><span>Opções</span></summary><div class="mt-2 grid min-w-[190px] gap-1 rounded-xl border border-slate-200 bg-white p-2 shadow-lg"><button type="button" onclick="abrirOpcaoCirurgiaRealizada(&quot;'+escaparHtml(c.id)+'&quot;,&quot;checklist&quot;)" class="rounded-lg px-3 py-2 text-left text-xs font-semibold text-slate-700 hover:bg-emerald-50"><i class="fa-solid fa-clipboard-check mr-2 text-emerald-700"></i>Checklist cirúrgico</button><button type="button" onclick="abrirOpcaoCirurgiaRealizada(&quot;'+escaparHtml(c.id)+'&quot;,&quot;apac&quot;)" class="rounded-lg px-3 py-2 text-left text-xs font-semibold text-slate-700 hover:bg-violet-50"><i class="fa-solid fa-file-medical mr-2 text-violet-700"></i>Laudo APAC</button><button type="button" disabled title="Disponível em breve" class="w-full cursor-not-allowed rounded-lg px-3 py-2 text-left text-xs font-semibold text-slate-400"><i class="fa-solid fa-vials mr-2"></i>Identificação dos potinhos · Em preparação</button><button type="button" onclick="abrirOpcaoCirurgiaRealizada(&quot;'+escaparHtml(c.id)+'&quot;,&quot;orientacoes&quot;)" class="rounded-lg px-3 py-2 text-left text-xs font-semibold text-slate-700 hover:bg-orange-50"><i class="fa-solid fa-map-location-dot mr-2 text-orange-700"></i>Orientações da biópsia</button>'+(['administrador','coordenacao','cadastro'].includes(perfilAtual?.role)?'<button type="button" onclick="abrirOpcaoCirurgiaRealizada(&quot;'+escaparHtml(c.id)+'&quot;,&quot;editar&quot;)" class="rounded-lg px-3 py-2 text-left text-xs font-semibold text-slate-700 hover:bg-sky-50"><i class="fa-solid fa-pen-to-square mr-2 text-sky-700"></i>Editar cirurgia</button>':'')+'</div></details>'+'</div></div></article>';
  }).join('');
  const linhasRealizadas=realizadas.map((c,index)=>{
   const nome=c.Nome_Paciente||'Paciente não identificado';
   const prontuario=c.prontuario||'—';
   const procedimento=(c.Procedimento1||'')||'Procedimento não informado';
   const medico=c.Medico||'Não informado',turno=c.turno_cirurgico||'—',local=c.sala_cirurgica||'—';
   return '<tr class="border-b border-slate-100 last:border-0 hover:bg-slate-50/80"><td class="whitespace-nowrap px-3 py-3 text-[11px] font-bold text-slate-400">'+(index+1)+'</td><td class="min-w-[180px] px-3 py-3"><strong class="block text-xs font-extrabold text-slate-900">'+escaparHtml(nome)+'</strong><span class="mt-1 block text-[10px] font-semibold text-slate-500">Prontuário: '+escaparHtml(prontuario)+'</span></td><td class="min-w-[190px] px-3 py-3 text-xs font-semibold leading-relaxed text-slate-800">'+escaparHtml(procedimento)+'</td><td class="min-w-[145px] px-3 py-3 text-[11px] text-slate-700">'+escaparHtml(medico)+'</td><td class="min-w-[125px] px-3 py-3"><strong class="block text-[11px] text-slate-800">'+escaparHtml(turno)+'</strong><span class="mt-1 block text-[10px] text-slate-500">'+escaparHtml(local)+'</span></td><td class="min-w-[150px] px-3 py-3"><div class="flex flex-col items-start gap-1"><span class="inline-flex h-10 w-[140px] min-w-[140px] items-center justify-center whitespace-nowrap rounded-xl border px-2 py-2 text-center text-xs font-extrabold leading-tight '+agendaEletivaStatusInfo(c.Situaçao)[1]+'">' + escaparHtml(agendaEletivaStatusInfo(c.Situaçao)[0]) + '</span><span class="mt-1 inline-flex items-center rounded-full border px-2 py-1 text-[10px] font-bold '+(pacientesHojeCirurgiasComBiopsia.has(String(c.id))?'border-violet-200 bg-violet-50 text-violet-800':'border-slate-200 bg-slate-50 text-slate-600')+'">'+(pacientesHojeCirurgiasComBiopsia.has(String(c.id))?'<i class="fa-solid fa-vial mr-1"></i>Com biópsia':'<i class="fa-solid fa-minus-circle mr-1"></i>Sem biópsia')+'</span></div></td><td class="min-w-[160px] px-3 py-3">'+'<details class="cpam-opcoes-cirurgia relative min-w-[160px]"><summary onclick="fecharOutrasOpcoesCirurgiaRealizada(this)" class="inline-flex min-h-10 cursor-pointer list-none items-center justify-center gap-2 rounded-full border border-[#B7D2C2] bg-white px-3 py-2.5 text-xs font-extrabold text-[#14532D] shadow-sm transition-colors hover:border-[#14532D] hover:bg-[#F0F7F2] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#14532D]"><span class="flex h-7 w-7 items-center justify-center rounded-full bg-[#E3F0E8] text-[#14532D]"><i class="fa-solid fa-ellipsis-vertical"></i></span><span>Opções</span></summary><div class="mt-2 grid min-w-[210px] gap-1 rounded-xl border border-slate-200 bg-white p-2 shadow-lg"><button type="button" onclick="abrirOpcaoCirurgiaRealizada(&quot;'+escaparHtml(c.id)+'&quot;,&quot;checklist&quot;)" class="rounded-lg px-3 py-2 text-left text-xs font-semibold text-slate-700 hover:bg-emerald-50"><i class="fa-solid fa-clipboard-check mr-2 text-emerald-700"></i>Checklist cirúrgico</button><button type="button" onclick="abrirOpcaoCirurgiaRealizada(&quot;'+escaparHtml(c.id)+'&quot;,&quot;apac&quot;)" class="rounded-lg px-3 py-2 text-left text-xs font-semibold text-slate-700 hover:bg-violet-50"><i class="fa-solid fa-file-medical mr-2 text-violet-700"></i>Laudo APAC</button><button type="button" disabled title="Disponível em breve" class="w-full cursor-not-allowed rounded-lg px-3 py-2 text-left text-xs font-semibold text-slate-400"><i class="fa-solid fa-vials mr-2"></i>Identificação dos potinhos · Em preparação</button><button type="button" onclick="abrirOpcaoCirurgiaRealizada(&quot;'+escaparHtml(c.id)+'&quot;,&quot;orientacoes&quot;)" class="rounded-lg px-3 py-2 text-left text-xs font-semibold text-slate-700 hover:bg-orange-50"><i class="fa-solid fa-map-location-dot mr-2 text-orange-700"></i>Orientações da biópsia</button>'+(['administrador','coordenacao','cadastro'].includes(perfilAtual?.role)?'<button type="button" onclick="abrirOpcaoCirurgiaRealizada(&quot;'+escaparHtml(c.id)+'&quot;,&quot;editar&quot;)" class="rounded-lg px-3 py-2 text-left text-xs font-semibold text-slate-700 hover:bg-sky-50"><i class="fa-solid fa-pen-to-square mr-2 text-sky-700"></i>Editar cirurgia</button>':'')+'</div></details>'+'</td></tr>';
  }).join('');
  html+='<div class="mb-3 mt-6 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#14532D] bg-[#14532D] px-4 py-3 text-white"><div><h3 class="text-base font-extrabold sm:text-lg"><i class="fa-solid fa-circle-check mr-2"></i>Cirurgias registradas diretamente</h3><p class="mt-1 text-[11px] font-semibold text-green-100">Registros cadastrados diretamente no histórico cirúrgico, sem duplicar os vinculados à programação</p></div><span class="rounded-full border border-green-200/40 bg-green-900/40 px-3 py-1.5 text-sm font-extrabold text-white">'+realizadas.length+' registro(s)</span></div><div class="hidden w-full overflow-x-auto rounded-xl border border-slate-200 md:block"><table class="w-full min-w-[980px] border-collapse text-left"><thead class="bg-[#e7f1e9]"><tr><th class="px-3 py-3 text-[9px] font-extrabold uppercase tracking-wide text-[#14532D]">Nº</th><th class="px-3 py-3 text-[9px] font-extrabold uppercase tracking-wide text-[#14532D]">Paciente / prontuário</th><th class="px-3 py-3 text-[9px] font-extrabold uppercase tracking-wide text-[#14532D]">Procedimento</th><th class="px-3 py-3 text-[9px] font-extrabold uppercase tracking-wide text-[#14532D]">Médico</th><th class="px-3 py-3 text-[9px] font-extrabold uppercase tracking-wide text-[#14532D]">Turno / local</th><th class="px-3 py-3 text-[9px] font-extrabold uppercase tracking-wide text-[#14532D]">Situação</th><th class="px-3 py-3 text-[9px] font-extrabold uppercase tracking-wide text-[#14532D]">Ação</th></tr></thead><tbody class="divide-y divide-slate-100">'+linhasRealizadas+'</tbody></table></div>';
  html+='<div class="space-y-3 md:hidden">'+cardsRealizadas+'</div>';
 }else{
  html+='<div class="mt-6 rounded-xl border border-dashed border-emerald-200 bg-emerald-50/40 px-4 py-5 text-center"><p class="text-xs font-semibold text-slate-600">Nenhuma cirurgia cadastrada diretamente para esta data.</p></div>';
 }
 tabela.innerHTML=html;
}

        function alterarModoAgenda(modo){agendaModoVisualizacao=modo==='mensal'?'mensal':'semanal';atualizarSemanaAgendaEletiva();}
        function navegarPeriodoAgenda(direcao){const data=obterDataAgendaSelecionada();if(agendaModoVisualizacao==='mensal')data.setMonth(data.getMonth()+direcao,1);else data.setDate(data.getDate()+(7*direcao));definirDataAgenda(data);}
        function irHojeAgenda(){definirDataAgenda(new Date());}
        function atualizarSemanaAgendaEletiva(){
            const campo=document.getElementById('filtroDataAgendaEletiva'),container=document.getElementById('agendaSemanaCards');if(!campo||!container)return;
            const selecionada=obterDataAgendaSelecionada(),valor=dataLocalISOAgenda(selecionada),hojeISO=dataLocalISOAgenda(new Date());
            const nomesDias=['Dom','Seg','Ter','Qua','Qui','Sex','Sáb'],nomesDiasSemana=['Seg','Ter','Qua','Qui','Sex','Sáb','Dom'],mesAno=selecionada.toLocaleDateString('pt-BR',{month:'long',year:'numeric'});
            document.getElementById('agendaMesAno').textContent=mesAno.charAt(0).toLocaleUpperCase('pt-BR')+mesAno.slice(1);
            const semanal=agendaModoVisualizacao==='semanal';
            document.getElementById('agendaModoSemana').className=semanal?'rounded-lg bg-emerald-700 px-3 py-2 text-xs font-bold text-white':'rounded-lg px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50';
            document.getElementById('agendaModoMes').className=!semanal?'rounded-lg bg-emerald-700 px-3 py-2 text-xs font-bold text-white':'rounded-lg px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50';
            document.getElementById('agendaLegendaMensal').classList.toggle('hidden',semanal);
            container.className='grid grid-cols-7 gap-1.5 p-2 sm:gap-2 sm:p-4';
            container.innerHTML='';
            let datas=[];
            if(semanal){const inicio=new Date(selecionada);inicio.setDate(selecionada.getDate()-((selecionada.getDay()+6)%7));for(let i=0;i<7;i++){const d=new Date(inicio);d.setDate(inicio.getDate()+i);datas.push(d);}const fim=datas[6];document.getElementById('agendaIntervalo').textContent='Semana de '+datas[0].toLocaleDateString('pt-BR',{day:'2-digit',month:'short'})+' a '+fim.toLocaleDateString('pt-BR',{day:'2-digit',month:'short',year:'numeric'});}
            else{const primeiro=new Date(selecionada.getFullYear(),selecionada.getMonth(),1,12),inicio=new Date(primeiro);inicio.setDate(1-primeiro.getDay());for(let i=0;i<42;i++){const d=new Date(inicio);d.setDate(inicio.getDate()+i);datas.push(d);}document.getElementById('agendaIntervalo').textContent='Visão mensal · '+mesAno;}
            // Anima a troca do período, mantendo a seleção de um dia dentro do mesmo período instantânea.
            const chavePeriodo=semanal?'semana-'+dataLocalISOAgenda(datas[0]):'mes-'+selecionada.getFullYear()+'-'+String(selecionada.getMonth()+1).padStart(2,'0');
            const periodoAnterior=container.dataset.agendaRangeKey||'';
            const dataAnterior=container.dataset.agendaSelectedIso||'';
            if(periodoAnterior&&periodoAnterior!==chavePeriodo&&dataAnterior){
                const direcao=selecionada.getTime()>=new Date(dataAnterior+'T12:00:00').getTime()?'next':'prev';
                container.classList.remove('agenda-days-enter-next','agenda-days-enter-prev');
                void container.offsetWidth;
                container.classList.add(direcao==='next'?'agenda-days-enter-next':'agenda-days-enter-prev');
            }
            container.dataset.agendaRangeKey=chavePeriodo;
            container.dataset.agendaSelectedIso=valor;
            datas.forEach((dia,i)=>{
                const iso=dataLocalISOAgenda(dia),ativo=iso===valor,ehHoje=iso===hojeISO;
                const registrosDoDia=agendaEletivaRegistros.filter(r=>r.data_prevista===iso);
                const respondidas=registrosDoDia.filter(r=>r.situacao!=='aguardando_bloco').length;
                const percentual=registrosDoDia.length?Math.round((respondidas/registrosDoDia.length)*100):null;
                const botao=document.createElement('button');botao.type='button';
                botao.className='agenda-dia-card relative flex min-h-[72px] min-w-0 flex-col items-center justify-center rounded-xl border px-1 py-2 text-center transition-all duration-200 '+(ativo?'is-selected border-blue-700 bg-blue-600 text-white shadow-md':'border-slate-200 bg-white text-slate-700');
                botao.setAttribute('aria-pressed',ativo?'true':'false');
                botao.setAttribute('aria-label',dia.toLocaleDateString('pt-BR',{weekday:'long',day:'numeric',month:'long'})+(ehHoje?', hoje':'')+'. Resposta do Bloco: '+(percentual===null?'não disponível':percentual+' por cento'));
                const rotuloDia='<span class="text-[9px] font-bold uppercase tracking-wide '+(ativo?'text-blue-100':'text-slate-500')+'">'+nomesDias[dia.getDay()]+'</span>';
                const corTexto=ativo?'text-white':'text-slate-900';
                const corPercentual=ativo?'text-blue-100':'text-slate-500';
                const dataCurta=String(dia.getDate()).padStart(2,'0')+'/'+String(dia.getMonth()+1).padStart(2,'0');
                botao.innerHTML='<div class="flex min-h-[12px] items-center justify-center">'+rotuloDia+'</div><div class="mt-1 text-base sm:text-lg font-extrabold leading-none tabular-nums tracking-tight '+corTexto+'">'+dataCurta+'</div><div class="mt-1.5 text-[10px] font-bold leading-none tabular-nums '+corPercentual+'">'+(percentual===null?'—':percentual+'%')+'</div>';
                botao.addEventListener('click',()=>{definirDataAgenda(dia);});container.appendChild(botao);
            });
            const dataLegivel=selecionada.toLocaleDateString('pt-BR',{weekday:'long',day:'2-digit',month:'long',year:'numeric'});
            const resumo=document.getElementById('agendaResumoDia');if(resumo)resumo.textContent=selecionada.toLocaleDateString('pt-BR',{weekday:'long',day:'2-digit',month:'long'});
            const labelProgramacao=document.getElementById('agendaDataSelecionadaLabel');if(labelProgramacao){const dia=String(selecionada.getDate()).padStart(2,'0'),mes=selecionada.toLocaleDateString('pt-BR',{month:'long'}),ano=selecionada.getFullYear(),diaSemana=selecionada.toLocaleDateString('pt-BR',{weekday:'long'});labelProgramacao.textContent=dia+' de '+mes+' de '+ano+' ('+diaSemana+')';}
            renderizarDadosAgendaEletiva();
        }
        function alternarMenuPerfil(){
            const menu=document.getElementById('headerProfileMenu'),botao=document.getElementById('headerProfileButton');if(!menu||!botao)return;
            const abrir=menu.classList.contains('hidden');menu.classList.toggle('hidden',!abrir);botao.setAttribute('aria-expanded',abrir?'true':'false');
        }
        function fecharMenuPerfil(){
            const menu=document.getElementById('headerProfileMenu'),botao=document.getElementById('headerProfileButton');if(menu)menu.classList.add('hidden');if(botao)botao.setAttribute('aria-expanded','false');
        }
        function executarBuscaRapida(){
            const campo=document.getElementById('buscaRapidaGlobal'),termo=campo?.value?.trim();if(!termo)return;
            fecharMenuPerfil();navegarSistema('pesquisa');
            setTimeout(()=>{const destino=document.getElementById('buscaListaPacientes');if(destino){destino.value=termo;pesquisarListaPacientes();destino.focus();}},80);
        }
        (function configurarCabecalhoModerno(){
            const areaPerfil=document.getElementById('headerProfileWrap');
            const busca=document.getElementById('buscaRapidaGlobal');
            const caixaBusca=busca?.closest('.header-quick-search');
            document.addEventListener('click',evento=>{
                if(areaPerfil&&!areaPerfil.contains(evento.target))fecharMenuPerfil();
                if(caixaBusca&&!caixaBusca.contains(evento.target))caixaBusca.classList.remove('mobile-search-open');
            });
            if(caixaBusca&&busca){
                caixaBusca.addEventListener('click',()=>{
                    if(window.matchMedia('(max-width: 700px)').matches){
                        caixaBusca.classList.add('mobile-search-open');
                        busca.focus();
                    }
                });
            }
            // Ao atualizar o navegador dentro de um prontuário, voltar à Pesquisa sem recarregar a aplicação.
            // Isso evita restaurar uma tela de prontuário parcialmente inicializada após F5 ou Ctrl+R.
            document.addEventListener('keydown',evento=>{
                const tecla=evento.key;
                const atualizar=tecla==='F5'||((evento.ctrlKey||evento.metaKey)&&tecla.toLowerCase()==='r');
                if(!atualizar)return;
                const rotaPaciente=obterRotaPaciente();
                if(!rotaPaciente||!['historico-id','historico'].includes(rotaPaciente.tipo))return;
                evento.preventDefault();
                evento.stopImmediatePropagation();
                definirRota('/pesquisar-paciente',true);
                navegarSistema('pesquisa',false);
            },true);
            document.addEventListener('keydown',evento=>{
                if((evento.ctrlKey||evento.metaKey)&&evento.key.toLowerCase()==='k'){evento.preventDefault();if(caixaBusca&&window.matchMedia('(max-width: 700px)').matches)caixaBusca.classList.add('mobile-search-open');if(busca){busca.focus();busca.select();}}
                if(evento.key==='Escape'){fecharMenuPerfil();caixaBusca?.classList.remove('mobile-search-open');}
            });
            if(busca)busca.addEventListener('keydown',evento=>{if(evento.key==='Enter'){evento.preventDefault();executarBuscaRapida();}});
        })();


        async function atualizarAcessoGastro(){
            acessoGastroAtual=false;profissionalGastroAtual=null;
            if(!usuarioAtual||!perfilAtual){document.getElementById('navGastro')?.classList.add('hidden');document.getElementById('homeCardGastro')?.classList.add('hidden');return;}
            if(perfilAtual.role==='administrador')acessoGastroAtual=true;
            else{
                try{
                    const {data,error}=await supabaseClient.from('gastro_profissional_acessos').select('profissional_id').eq('user_id',usuarioAtual.id).eq('ativo',true).maybeSingle();
                    if(error)throw error;
                    if(data){acessoGastroAtual=true;profissionalGastroAtual=data.profissional_id;}
                }catch(error){console.warn('Não foi possível verificar o vínculo Gastro:',error.message);}
            }
            document.getElementById('navGastro')?.classList.toggle('hidden',!acessoGastroAtual);
            document.getElementById('homeCardGastro')?.classList.toggle('hidden',!acessoGastroAtual);
        }
        function gastroFormatarData(valor){
            if(!valor)return '—';const p=String(valor).slice(0,10).split('-');return p.length===3?p[2]+'/'+p[1]+'/'+p[0]:valor;
        }
        function gastroStatusInfo(status){
            const mapa={aguardando_bloco:['Aguardando atendimento','bg-amber-50 text-amber-800 border-amber-200'],agendado:['Agendado','bg-blue-50 text-blue-800 border-blue-200'],confirmado:['Confirmado','bg-blue-50 text-blue-800 border-blue-200'],realizado:['Realizado','bg-emerald-50 text-emerald-800 border-emerald-200'],realizada:['Realizado','bg-emerald-50 text-emerald-800 border-emerald-200'],cancelado:['Cancelado','bg-rose-50 text-rose-800 border-rose-200'],cancelada:['Cancelado','bg-rose-50 text-rose-800 border-rose-200'],remarcada:['Remarcada','bg-violet-50 text-violet-800 border-violet-200'],remarcacao_solicitada:['Remarcação solicitada','bg-violet-50 text-violet-800 border-violet-200'],nao_compareceu:['Não compareceu','bg-rose-50 text-rose-800 border-rose-200']};
            return mapa[status]||[String(status||'Não informado').replaceAll('_',' '),'bg-slate-100 text-slate-700 border-slate-200'];
        }
        function gastroAbrirPesquisaPacientes(){navegarSistema('gastroPacientes');}
        function gastroNormalizarPesquisa(valor){return String(valor||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase('pt-BR').trim();}
        async function gastroCarregarPacientesPesquisa(forcar=false){
            const corpo=document.getElementById('gastroPesquisaTabela');if(!corpo)return;
            if(gastroPacientesPesquisaCache.length&&!forcar){gastroRenderizarPesquisaPacientes();return;}
            corpo.innerHTML='<tr><td colspan="5" class="p-8 text-center text-slate-400"><i class="fa-solid fa-spinner fa-spin mr-2"></i>Carregando pacientes com exames gastroenterológicos...</td></tr>';
            const buscarTodasAsPaginas=async function(tabela,colunas){
                const acumulado=[];let inicio=0;const tamanho=500;
                while(true){
                    const {data,error}=await supabaseClient.from(tabela).select(colunas).not('paciente_id','is',null).order('paciente_id',{ascending:true}).range(inicio,inicio+tamanho-1);
                    if(error)throw new Error('Falha ao consultar '+tabela+': '+error.message);
                    const lote=data||[];acumulado.push(...lote);
                    if(lote.length<tamanho)break;
                    inicio+=tamanho;
                    if(inicio>50000)throw new Error('Consulta de '+tabela+' ultrapassou o limite de segurança.');
                }
                return acumulado;
            };
            try{
                const [ag,hist,docs]=await Promise.all([
                    buscarTodasAsPaginas('gastro_agendamentos','paciente_id,procedimento_nome,data_prevista'),
                    buscarTodasAsPaginas('gastro_historico','paciente_id,tipo_exame,data_laudo'),
                    buscarTodasAsPaginas('gastro_documentos','paciente_id,tipo,criado_em')
                ]);
                const ids=[...new Set([...ag,...hist].map(x=>x.paciente_id).filter(Boolean))];
                const resumo=new Map();
                ag.forEach(x=>{const v=resumo.get(x.paciente_id)||{exames:0,ultimo:'',ultimoExame:'',documentos:0};v.exames++;if(x.data_prevista&&x.data_prevista>v.ultimo){v.ultimo=x.data_prevista;v.ultimoExame=x.procedimento_nome||'';}resumo.set(x.paciente_id,v);});
                hist.forEach(x=>{const v=resumo.get(x.paciente_id)||{exames:0,ultimo:'',ultimoExame:'',documentos:0};v.exames++;if(x.data_laudo&&x.data_laudo>v.ultimo){v.ultimo=x.data_laudo;v.ultimoExame=x.tipo_exame||'';}resumo.set(x.paciente_id,v);});
                docs.forEach(x=>{const v=resumo.get(x.paciente_id)||{exames:0,ultimo:'',ultimoExame:'',documentos:0};v.documentos++;resumo.set(x.paciente_id,v);});
                let pacientes=[];
                for(let i=0;i<ids.length;i+=100){
                    const lote=ids.slice(i,i+100);
                    const {data,error}=await supabaseClient.from('pacientes').select('id,nome_paciente,codigo_paciente,cpf,cns,data_nascimento,nome_mae,telefone').in('id',lote);
                    if(error)throw new Error('Falha ao carregar dados cadastrais: '+error.message);
                    pacientes=pacientes.concat(data||[]);
                }
                gastroPacientesPesquisaCache=pacientes.map(p=>({...p,resumoGastro:resumo.get(p.id)||{exames:0,ultimo:'',ultimoExame:'',documentos:0}})).sort((a,b)=>{
                    const da=a.resumoGastro.ultimo||'',db=b.resumoGastro.ultimo||'';
                    return db.localeCompare(da)||(a.nome_paciente||'').localeCompare(b.nome_paciente||'','pt-BR');
                });
                gastroPaginaPesquisa=1;gastroRenderizarPesquisaPacientes();
                if(!gastroPacientesPesquisaCache.length)corpo.innerHTML='<tr><td colspan="5" class="p-8 text-center text-slate-600"><strong class="block text-sm">Nenhum paciente com exame gastroenterológico foi encontrado.</strong><span class="mt-1 block text-xs text-slate-500">Cadastros sem exame não aparecem nesta lista.</span></td></tr>';
            }catch(error){
                console.error('Erro ao pesquisar pacientes da Gastroenterologia:',error);
                gastroPacientesPesquisaCache=[];
                corpo.innerHTML='<tr><td colspan="5" class="p-8 text-center text-rose-700"><strong class="block">Não foi possível carregar a lista.</strong><span class="mt-2 block text-xs">'+escaparHtml(error.message||'Erro inesperado')+'</span><button type="button" onclick="gastroCarregarPacientesPesquisa(true)" class="mt-3 rounded-lg border border-rose-200 bg-white px-3 py-2 text-xs font-bold text-rose-800">Tentar novamente</button></td></tr>';
            }
        }
        function gastroRenderizarPesquisaPacientes(){
            const corpo=document.getElementById('gastroPesquisaTabela');if(!corpo)return;
            const termo=gastroNormalizarPesquisa(document.getElementById('gastroPesquisaTermo')?.value||'');
            const termos=termo.split(/\s+/).filter(Boolean);
            const filtrados=gastroPacientesPesquisaCache.filter(p=>{
                const campos=[p.nome_paciente,p.nome_mae,p.codigo_paciente,p.cpf,p.cns,p.telefone].map(gastroNormalizarPesquisa);
                return termos.every(t=>/^\d+$/.test(t)?campos.some(c=>c.replace(/\D/g,'').includes(t)):campos.some(c=>c.includes(t)));
            });
            const total=document.getElementById('gastroPesquisaTotal');if(total)total.textContent=filtrados.length+' '+(filtrados.length===1?'paciente':'pacientes');
            const porPagina=50,totalPaginas=Math.max(1,Math.ceil(filtrados.length/porPagina));gastroPaginaPesquisa=Math.min(gastroPaginaPesquisa,totalPaginas);
            const inicio=(gastroPaginaPesquisa-1)*porPagina,visiveis=filtrados.slice(inicio,inicio+porPagina);
            if(!visiveis.length){corpo.innerHTML='<tr><td colspan="5" class="p-8 text-center text-slate-500">Nenhum paciente encontrado com esses dados.</td></tr>';}
            else{
                corpo.innerHTML=visiveis.map(p=>'<tr data-gastro-paciente="'+escaparHtml(p.id)+'" tabindex="0" class="cursor-pointer transition hover:bg-emerald-50/60 focus:bg-emerald-50"><td class="px-4 py-3 align-middle"><strong class="block break-words text-sm font-bold text-slate-800">'+escaparHtml(p.nome_paciente||'Nome não informado')+'</strong><span class="mt-1 block break-words text-[10px] text-slate-500">'+(p.nome_mae?'Mãe: '+escaparHtml(p.nome_mae):'Nome da mãe não informado')+'</span><span class="mt-2 block font-mono text-[11px] font-extrabold text-emerald-800">Prontuário CPAM: #'+escaparHtml(String(p.codigo_paciente||'—'))+'</span></td><td class="px-4 py-3 align-middle"><div class="flex min-h-[76px] w-full flex-col justify-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2"><span class="text-[9px] font-bold uppercase tracking-wide text-emerald-700">Exame mais recente</span><strong class="break-words text-xs leading-snug text-emerald-950">'+escaparHtml(p.resumoGastro.ultimoExame||'Exame gastroenterológico')+'</strong><span class="flex items-center gap-1.5 text-[11px] font-extrabold text-emerald-800"><i class="fa-regular fa-calendar"></i>'+gastroFormatarData(p.resumoGastro.ultimo||'')+'</span></div></td><td class="px-4 py-3 align-middle text-slate-700"><span class="block break-all">CPF: '+escaparHtml(p.cpf||'—')+'</span><span class="mt-1 block break-all text-[10px] text-slate-500">CNS: '+escaparHtml(p.cns||'—')+'</span></td><td class="px-3 py-3 align-middle whitespace-nowrap text-slate-700">'+gastroFormatarData(p.data_nascimento)+'</td><td class="px-3 py-3 align-middle text-right"><button type="button" data-abrir-gastro="'+escaparHtml(p.id)+'" class="whitespace-nowrap rounded-lg bg-[#123C32] px-3 py-2 text-[10px] font-extrabold text-white hover:bg-[#1b5948]"><i class="fa-solid fa-folder-open mr-1"></i>Abrir paciente</button></td></tr>').join('');
                corpo.querySelectorAll('tr[data-gastro-paciente]').forEach(row=>{const abrir=()=>gastroAbrirProntuario(row.getAttribute('data-gastro-paciente'));row.addEventListener('click',abrir);row.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();abrir();}});});
            }
            const info=document.getElementById('gastroPesquisaPaginacaoInfo');if(info)info.textContent=filtrados.length?('Exibindo '+(inicio+1)+'–'+Math.min(inicio+porPagina,filtrados.length)+' de '+filtrados.length+' pacientes · Página '+gastroPaginaPesquisa+' de '+totalPaginas):'0 pacientes';
            const ant=document.getElementById('gastroPesquisaAnterior'),prox=document.getElementById('gastroPesquisaProxima');if(ant)ant.disabled=gastroPaginaPesquisa<=1;if(prox)prox.disabled=gastroPaginaPesquisa>=totalPaginas;
        }
        function gastroMudarPaginaPesquisa(delta){gastroPaginaPesquisa=Math.max(1,gastroPaginaPesquisa+delta);gastroRenderizarPesquisaPacientes();}
        async function carregarGastro(){
            if(!acessoGastroAtual)return;
            cpamLoadingAtualizar(12,'Consultando Gastroenterologia','Buscando exames da data selecionada');
            const lista=document.getElementById('gastroListaAtendimentos');
            if(lista)lista.innerHTML='<div class="p-8 text-center text-sm text-slate-500"><i class="fa-solid fa-spinner fa-spin mr-2"></i>Carregando exames da data selecionada...</div>';
            try{
                const hoje=dataLocalISOAgenda(new Date()),dataSelecionada=document.getElementById('gastroFiltroData')?.value||new URLSearchParams(location.search).get('data')||hoje,admin=perfilAtual?.role==='administrador';
                const urlAgenda=new URL(location.href);urlAgenda.searchParams.set('data',dataSelecionada);history.replaceState(history.state||{tela:'gastro'},'',urlAgenda);
                let consulta=supabaseClient.from('gastro_agendamentos').select('*').eq('data_prevista',dataSelecionada).order('turno_atend',{ascending:true}).limit(1000);
                if(!admin){
                    if(!profissionalGastroAtual)throw new Error('Seu usuário não possui um CRM/profissional vinculado à Gastroenterologia. Solicite ao administrador a conferência do vínculo.');
                    consulta=consulta.eq('profissional_responsavel_id',profissionalGastroAtual);
                }
                const [atendimentos,profissionais]=await Promise.all([
                    consulta,
                    supabaseClient.from('profissionais').select('id,nome,crm,especialidade').eq('ativo',true).eq('grupo','Cirurgiao').ilike('especialidade','%gastro%').order('nome')
                ]);
                if(atendimentos.error)throw atendimentos.error;if(profissionais.error)throw profissionais.error;
                cpamLoadingAtualizar(58,'Carregando dados dos exames','Consultando pacientes e profissionais');
                gastroAtendimentosCache=atendimentos.data||[];gastroProfissionaisCache=profissionais.data||[];
                const pacientesGastroIds=[...new Set(gastroAtendimentosCache.map(a=>a.paciente_id).filter(Boolean))];
                if(pacientesGastroIds.length){const pr=await supabaseClient.from('pacientes').select('id,data_nascimento').in('id',pacientesGastroIds);if(pr.error)throw pr.error;const nascPorPaciente=new Map((pr.data||[]).map(p=>[p.id,p.data_nascimento]));gastroAtendimentosCache=gastroAtendimentosCache.map(a=>({...a,data_nascimento:a.data_nascimento||nascPorPaciente.get(a.paciente_id)||null}));}
                cpamLoadingAtualizar(82,'Consultando documentos','Verificando laudos vinculados aos exames');
                gastroLaudosAgendaCache={};
                const idsAtendimentos=gastroAtendimentosCache.map(a=>a.id);
                if(idsAtendimentos.length){const docs=await supabaseClient.from('gastro_documentos').select('atendimento_id,status,tipo').in('atendimento_id',idsAtendimentos).eq('tipo','laudo');if(docs.error)throw docs.error;(docs.data||[]).forEach(d=>{if(!gastroLaudosAgendaCache[d.atendimento_id]||d.status==='finalizado')gastroLaudosAgendaCache[d.atendimento_id]=d.status;});}
                const seletor=document.getElementById('gastroFiltroMedico');
                if(seletor){
                    const atual=admin?seletor.value:profissionalGastroAtual;
                    seletor.innerHTML=(admin?'<option value="">Todos os médicos</option>':'')+gastroProfissionaisCache.map(p=>'<option value="'+p.id+'">'+escaparHtml(p.nome)+(p.crm?' · CRM '+escaparHtml(p.crm):'')+'</option>').join('');
                    if(atual&&gastroProfissionaisCache.some(p=>p.id===atual))seletor.value=atual;
                    seletor.disabled=!admin;
                    seletor.classList.toggle('bg-slate-100',!admin);
                    seletor.title=admin?'Filtrar exames de hoje por médico':'Médico identificado pelo vínculo do CRM do login';
                }
                const campoData=document.getElementById('gastroFiltroData');
                if(campoData){campoData.value=dataSelecionada;campoData.disabled=false;campoData.title='Selecione qualquer data para consultar a agenda.';}
                gastroRenderizarLista();
                if(admin)await gastroCarregarVinculos();
            }catch(error){
                console.error('Erro ao carregar Gastroenterologia:',error);
                if(lista)lista.innerHTML='<div class="p-6 text-center text-sm font-semibold text-rose-700">'+escaparHtml(error.message||'Não foi possível carregar os exames de hoje.')+'</div>';
                exibirToast('Falha ao carregar a agenda de Gastroenterologia.','erro');
            }
        }
        let gastroMenuOpcoesAberto=null;
        function gastroFecharMenuOpcoes(){
            if(!gastroMenuOpcoesAberto)return;
            const {menu,trigger}=gastroMenuOpcoesAberto;
            menu?.remove();
            trigger?.setAttribute('aria-expanded','false');
            gastroMenuOpcoesAberto=null;
        }
        function gastroAlternarMenuOpcoes(event,trigger){
            event?.stopPropagation();
            trigger=trigger||event?.currentTarget;
            if(gastroMenuOpcoesAberto?.trigger===trigger){gastroFecharMenuOpcoes();return;}
            gastroFecharMenuOpcoes();
            const {agendamentoId,pacienteId,podeLaudar,podeAusencia}=trigger.dataset;
            const menu=document.createElement('div');
            menu.setAttribute('role','menu');
            menu.setAttribute('aria-label','Opções do exame');
            menu.className='fixed z-[99999] w-[min(280px,calc(100vw-24px))] overflow-hidden rounded-xl border border-emerald-200 bg-white p-2 shadow-2xl ring-1 ring-slate-900/10';
            const item=(tipo,icone,titulo,descricao,cor,disabled=false)=>'<button type="button" role="menuitem" data-tipo="'+tipo+'" data-agendamento-id="'+agendamentoId+'" data-paciente-id="'+pacienteId+'" '+(disabled?'disabled':'')+' onclick="gastroExecutarOpcaoAgenda(this.dataset.tipo,this.dataset.agendamentoId,this.dataset.pacienteId)" class="flex w-full items-start gap-3 rounded-lg px-3 py-3 text-left transition '+(disabled?'cursor-not-allowed opacity-40':'hover:bg-emerald-50 focus:bg-emerald-50')+'"><span class="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg '+cor+'"><i class="'+icone+'"></i></span><span class="min-w-0"><strong class="block text-sm font-bold text-slate-800">'+titulo+'</strong><span class="mt-0.5 block text-xs leading-snug text-slate-500">'+descricao+'</span></span></button>';
            menu.innerHTML=item('laudo','fa-solid fa-file-pen',podeLaudar==='true'?'Laudo':'Laudo indisponível',podeLaudar==='true'?'Abrir o editor ou visualizar o laudo':'Indisponível para a situação atual','bg-emerald-100 text-emerald-900',podeLaudar!=='true')+'<div class="mx-2 border-t border-slate-100"></div>'+item('prontuario','fa-regular fa-folder-open','Prontuário','Abrir o prontuário completo do paciente','bg-slate-100 text-slate-700')+'<div class="mx-2 border-t border-slate-100"></div>'+item('ausencia','fa-solid fa-user-xmark','Registrar ausência','Informar que o paciente não compareceu','bg-rose-50 text-rose-700',podeAusencia!=='true');
            document.body.appendChild(menu);
            const rect=trigger.getBoundingClientRect(),largura=Math.min(280,window.innerWidth-24);
            const left=Math.max(12,Math.min(rect.right-largura,window.innerWidth-largura-12));
            const altura=Math.min(menu.offsetHeight||230,window.innerHeight-24);
            const top=rect.bottom+6+altura<=window.innerHeight?rect.bottom+6:Math.max(12,rect.top-altura-6);
            menu.style.left=left+'px';menu.style.top=top+'px';
            trigger.setAttribute('aria-expanded','true');
            gastroMenuOpcoesAberto={menu,trigger};
            if(!window.__gastroMenuOpcoesListeners){
                document.addEventListener('click',e=>{if(gastroMenuOpcoesAberto&&!gastroMenuOpcoesAberto.menu.contains(e.target)&&!e.target.closest('[data-gastro-opcoes-trigger]'))gastroFecharMenuOpcoes();});
                document.addEventListener('keydown',e=>{if(e.key==='Escape'&&gastroMenuOpcoesAberto)gastroFecharMenuOpcoes();});
                window.addEventListener('resize',gastroFecharMenuOpcoes);
                window.addEventListener('scroll',gastroFecharMenuOpcoes,true);
                window.__gastroMenuOpcoesListeners=true;
            }
        }
        function gastroExecutarOpcaoAgenda(tipo,agendamentoId,pacienteId){
            gastroFecharMenuOpcoes();
            if(tipo==='laudo')return gastroAbrirEditorLaudo(agendamentoId);
            if(tipo==='prontuario')return gastroAbrirProntuario(pacienteId);
            if(tipo==='ausencia')return gastroRegistrarAusencia(agendamentoId);
        }
        function gastroRenderizarLista(){
            const lista=document.getElementById('gastroListaAtendimentos');if(!lista)return;
            const busca=gastroNormalizarPesquisa(document.getElementById('gastroBusca')?.value||'');
            const status=document.getElementById('gastroFiltroStatus')?.value||'';
            const medico=document.getElementById('gastroFiltroMedico')?.value||'';
            const hojeISO=document.getElementById('gastroFiltroData')?.value||dataLocalISOAgenda(new Date()),admin=perfilAtual?.role==='administrador';
            const baseHoje=gastroAtendimentosCache.filter(a=>a.data_prevista===hojeISO&&(!admin||!medico||a.profissional_responsavel_id===medico));
            const registros=baseHoje.filter(a=>{
                const laudoFinalizado=gastroLaudosAgendaCache[a.id]==='finalizado',ausencia=a.situacao==='nao_compareceu';
                const estadoTexto=ausencia?'ausência':laudoFinalizado?'laudado':'aguardando';
                const texto=gastroNormalizarPesquisa([a.nome_paciente,a.cpf,a.cns,a.procedimento_nome,a.medico_nome,a.medico_crm,a.situacao,estadoTexto].join(' '));
                const correspondeStatus=!status||(status==='pendente'&&!laudoFinalizado&&!ausencia&&a.situacao!=='cancelado')||(status==='laudado'&&laudoFinalizado)||(status==='ausencia'&&ausencia);
                return(!busca||texto.includes(busca))&&correspondeStatus;
            });
            const pendentes=baseHoje.filter(a=>gastroLaudosAgendaCache[a.id]!=='finalizado'&&!['cancelado','cancelada','nao_compareceu'].includes(a.situacao)).length;
            const realizados=baseHoje.filter(a=>gastroLaudosAgendaCache[a.id]==='finalizado').length;
            const ausentes=baseHoje.filter(a=>a.situacao==='nao_compareceu').length;
            document.getElementById('gastroTotalAgendados').textContent=String(baseHoje.length);
            document.getElementById('gastroTotalPendentes').textContent=String(pendentes);
            document.getElementById('gastroTotalRealizados').textContent=String(realizados);
            document.getElementById('gastroTotalHoje').textContent=String(baseHoje.length);
            const resumo=document.getElementById('gastroHojeResumo');
            if(resumo)resumo.textContent='Agenda do dia · '+gastroFormatarData(hojeISO)+(admin?(medico?' · '+(gastroProfissionaisCache.find(p=>p.id===medico)?.nome||'Médico selecionado'):' · Todos os médicos'):' · '+(gastroProfissionaisCache.find(p=>p.id===profissionalGastroAtual)?.nome||'Médico vinculado'))+' · '+ausentes+' ausência(s)';
            if(!registros.length){
                lista.innerHTML='<div class="m-3 rounded-xl border border-dashed border-slate-200 bg-slate-50 px-5 py-8 text-center"><i class="fa-solid fa-calendar-xmark text-xl text-slate-300"></i><h3 class="mt-2 text-sm font-bold text-slate-800">Nenhum exame encontrado</h3><p class="mt-1 text-xs text-slate-500">Não há exames para esta data considerando os filtros selecionados.</p><button type="button" onclick="document.getElementById(\'gastroBusca\').value=\'\';document.getElementById(\'gastroFiltroStatus\').value=\'\';if(perfilAtual?.role===\'administrador\')document.getElementById(\'gastroFiltroMedico\').value=\'\';gastroRenderizarLista()" class="mt-4 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"><i class="fa-solid fa-filter-circle-xmark mr-1.5"></i>Limpar filtros</button></div>';
                return;
            }
            const linhas=registros.map((a,index)=>{
                const finalizado=gastroLaudosAgendaCache[a.id]==='finalizado',ausente=a.situacao==='nao_compareceu';
                const podeAusencia=!['realizado','realizada','cancelado','cancelada','remarcado','remarcada','nao_compareceu'].includes(a.situacao);
                const podeLaudar=!['cancelado','cancelada','remarcado','remarcada','nao_compareceu'].includes(a.situacao);
                const rotulo=ausente?'Ausência':finalizado?'Laudo feito':'Aguardando atendimento';
                const classeBadge=ausente?'border-rose-200 bg-rose-50 text-rose-800':finalizado?'border-emerald-200 bg-emerald-50 text-emerald-800':'border-amber-200 bg-amber-50 text-amber-800';
                const turno=String(a.turno_atend||'').trim()||'A definir';
                const horario=String(a.horario_atendimento||'').trim()||'Horário não informado';
                const idade=calcularIdade(a.data_nascimento);
                const rotuloLaudo=finalizado?'Ver laudo':'Fazer laudo';
                const botaoLaudo=podeLaudar
                    ?'<button type="button" onclick="gastroAbrirEditorLaudo(\''+a.id+'\')" class="inline-flex h-7 w-full items-center justify-center gap-1 whitespace-nowrap rounded-md bg-[#123C32] px-2.5 text-xs font-medium text-white transition hover:bg-[#1b5948]"><i class="fa-solid fa-file-pen text-[10px]"></i>'+rotuloLaudo+'</button>'
                    :'<button type="button" disabled title="Laudo indisponível para este estado" class="inline-flex h-7 w-full cursor-not-allowed items-center justify-center gap-1 whitespace-nowrap rounded-md bg-slate-100 px-2.5 text-xs font-medium text-slate-400"><i class="fa-solid fa-file-pen text-[10px]"></i>'+rotuloLaudo+'</button>';
                const menuOpcoes='<button type="button" data-gastro-opcoes-trigger="true" data-agendamento-id="'+a.id+'" data-paciente-id="'+a.paciente_id+'" data-pode-laudar="'+podeLaudar+'" data-pode-ausencia="'+podeAusencia+'" aria-label="Mais opções" aria-haspopup="menu" aria-expanded="false" onclick="gastroAlternarMenuOpcoes(event,this)" class="inline-flex h-7 w-8 shrink-0 items-center justify-center rounded-md border border-emerald-200 bg-white text-lg font-bold leading-none text-emerald-900 shadow-sm transition hover:border-emerald-400 hover:bg-emerald-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-emerald-700" title="Mais opções">⋮</button>';
                return '<tr class="border-b border-slate-100 last:border-0 hover:bg-slate-50/70"><td class="whitespace-nowrap px-2 py-2 align-middle"><span class="inline-flex h-7 min-w-7 items-center justify-center rounded-lg border border-emerald-100 bg-emerald-50 px-1.5 text-sm font-extrabold tabular-nums text-emerald-800">'+(index+1)+'</span></td><td class="min-w-[210px] px-2 py-1.5 align-middle"><button type="button" onclick="gastroAbrirProntuario(\''+a.paciente_id+'\')" class="m-0 block max-w-full p-0 text-left text-sm font-extrabold leading-[1.05] text-slate-900 hover:text-emerald-800">'+escaparHtml(a.nome_paciente||'Paciente sem nome')+'</button><span class="mt-0 block text-[10px] leading-[1.05] text-slate-500">Idade: '+escaparHtml(idade==='-'?'Não informada':idade)+' <span class="text-slate-300">·</span> CPF: '+escaparHtml(a.cpf||'—')+'</span></td><td class="min-w-[250px] px-3 py-1.5 align-middle"><strong class="block text-xs font-extrabold leading-tight text-slate-800">'+escaparHtml(a.procedimento_nome||'Exame gastroenterológico')+'</strong><span class="mt-1 block text-[11px] leading-tight text-slate-500">'+escaparHtml(a.medico_nome||'Médico não informado')+(a.medico_crm?' <span class="whitespace-nowrap">· CRM '+escaparHtml(a.medico_crm)+'</span>':'')+'</span></td><td class="min-w-[125px] px-3 py-2 align-middle"><strong class="block text-[11px] font-extrabold text-slate-800">'+escaparHtml(turno.toLocaleUpperCase('pt-BR'))+'</strong><span class="mt-0 block text-[10px] leading-[1.05] text-slate-500">'+escaparHtml(horario)+'</span></td><td class="whitespace-nowrap px-3 py-3"><span class="inline-flex rounded-full border px-2.5 py-1 text-[10px] font-bold '+classeBadge+'">'+escaparHtml(rotulo)+'</span></td><td class="whitespace-nowrap px-2 py-1.5 align-middle"><div class="flex min-w-[142px] items-center gap-1.5">'+botaoLaudo+menuOpcoes+'</div></td></tr>';
            }).join('');
            lista.innerHTML='<div class="mb-5 mt-1 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-100 bg-emerald-50/50 px-4 py-3"><span class="text-lg font-extrabold tracking-tight text-emerald-950 sm:text-xl">'+registros.length+' '+(registros.length===1?'Exame Gastro na programação':'Exames Gastro na programação')+'</span><span class="text-xs text-slate-500">Fila assistencial · '+escaparHtml(gastroFormatarData(hojeISO))+'</span></div><div class="w-full overflow-x-auto rounded-xl border border-slate-200"><table class="w-full min-w-[980px] border-collapse text-left"><colgroup><col style="width:4%"><col style="width:25%"><col style="width:25%"><col style="width:14%"><col style="width:16%"><col style="width:16%"></colgroup><thead class="bg-slate-100"><tr><th class="px-2 py-2.5 text-[11px] font-extrabold uppercase tracking-wide text-slate-700">Nº</th><th class="px-2 py-2.5 text-[11px] font-extrabold uppercase tracking-wide text-slate-700">Paciente / dados</th><th class="px-3 py-2.5 text-[11px] font-extrabold uppercase tracking-wide text-slate-700">Exame / procedimento</th><th class="px-3 py-2.5 text-[11px] font-extrabold uppercase tracking-wide text-slate-700">Turno / horário</th><th class="px-3 py-2.5 text-[11px] font-extrabold uppercase tracking-wide text-slate-700">Situação</th><th class="px-2 py-2.5 text-[11px] font-extrabold uppercase tracking-wide text-slate-700">Ação</th></tr></thead><tbody>'+linhas+'</tbody></table></div><div class="border-t border-slate-100 bg-slate-50/60 px-4 py-3 text-[10px] text-slate-500">Exibindo '+registros.length+' de '+baseHoje.length+' exame(s) previstos para '+gastroFormatarData(hojeISO)+'.</div>';
        }
        async function gastroVoltarAgendaGastro(){
            const dataRetorno=document.getElementById('gastroFiltroData')?.value||new URLSearchParams(location.search).get('data')||gastroLaudoAtual?.data_prevista||dataLocalISOAgenda(new Date());
            const url=new URL(location.href);url.searchParams.delete('laudo');url.searchParams.set('data',dataRetorno);url.searchParams.set('atualizado','1');history.pushState({tela:'gastro',atualizado:true},'',url);
            document.getElementById('gastroEditorLaudo')?.classList.add('hidden');document.getElementById('gastroPainelPrincipal')?.classList.remove('hidden');document.getElementById('gastroAdminVinculos')?.classList.remove('hidden');document.getElementById('gastroFluxoTrabalho')?.classList.remove('hidden');
            await carregarGastro();
        }
        function gastroAtualizarMotivosAusencia(){
            const tipo=document.getElementById('gastroAusenciaResponsabilidade')?.value||'';
            const select=document.getElementById('gastroAusenciaMotivo');if(!select)return;
            const atual=select.value;
            const itens=cancelamentosCache.filter(x=>x.tipo===tipo||x.tipo==='AMBOS');
            select.innerHTML='<option value="">Selecione o motivo</option>'+itens.map(x=>'<option value="'+x.id_cancelamento+'">'+escaparHtml(x.motivo)+'</option>').join('');
            if(itens.some(x=>String(x.id_cancelamento)===atual))select.value=atual;
            gastroAlternarDetalheAusencia();
        }
        function gastroAlternarDetalheAusencia(){
            const motivo=document.getElementById('gastroAusenciaMotivo')?.value||'';
            const wrap=document.getElementById('gastroAusenciaOutroWrap'),detalhe=document.getElementById('gastroAusenciaOutro');
            if(!detalhe||!wrap)return;
            const outro=motivo==='16';wrap.classList.toggle('hidden',!outro);detalhe.required=outro;
            if(!outro)detalhe.value='';
        }
        async function gastroRegistrarAusencia(atendimentoId){
            const a=gastroAtendimentosCache.find(x=>x.id===atendimentoId);
            if(!a||a.data_prevista!==dataLocalISOAgenda(new Date())){exibirToast('A ausência só pode ser registrada para exames previstos para hoje.','erro');return;}
            if(perfilAtual?.role!=='administrador'&&a.profissional_responsavel_id!==profissionalGastroAtual){exibirToast('Você só pode registrar ausência nos exames vinculados ao seu CRM.','erro');return;}
            if(!['aguardando_bloco','agendado','confirmado'].includes(a.situacao)){exibirToast('Este exame não está em uma situação que permita registrar ausência.','erro');return;}
            try{
                await carregarCatalogoCancelamentos();
                if(!cancelamentosCache.length)throw new Error('Não foi possível carregar o catálogo de motivos.');
                document.getElementById('gastroAusenciaModal')?.remove();
                const modal=document.createElement('div');modal.id='gastroAusenciaModal';modal.className='fixed inset-0 z-[250] flex items-center justify-center overflow-y-auto bg-slate-950/55 p-3';
                modal.innerHTML='<div class="my-auto w-full max-w-lg overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl" role="dialog" aria-modal="true" aria-labelledby="gastroAusenciaTitulo"><header class="flex items-start justify-between gap-3 border-b border-rose-100 bg-rose-50/70 p-4"><div><p class="text-[10px] font-extrabold uppercase tracking-wider text-rose-800">Gastroenterologia · Registro assistencial</p><h3 id="gastroAusenciaTitulo" class="mt-1 text-lg font-extrabold text-slate-900">Registrar ausência</h3><p class="mt-1 text-xs text-slate-600">'+escaparHtml(a.nome_paciente||'Paciente')+' · '+gastroFormatarData(a.data_prevista)+'</p></div><button type="button" onclick="document.getElementById(\'gastroAusenciaModal\')?.remove()" class="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-600">Fechar</button></header><form class="space-y-4 p-4" onsubmit="gastroConfirmarAusencia(event,\''+atendimentoId+'\')"><div><label for="gastroAusenciaResponsabilidade" class="mb-1 block text-xs font-bold text-slate-700">Origem / Tipo *</label><select id="gastroAusenciaResponsabilidade" required onchange="gastroAtualizarMotivosAusencia()" class="h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm"><option value="">Selecione a classificação</option><option value="PACIENTE">Paciente</option><option value="EXTRA-PACIENTE">Extra-paciente</option></select></div><div><label for="gastroAusenciaMotivo" class="mb-1 block text-xs font-bold text-slate-700">Qual o motivo? *</label><select id="gastroAusenciaMotivo" required onchange="gastroAlternarDetalheAusencia()" class="h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm"><option value="">Selecione primeiro a origem/tipo</option></select></div><div id="gastroAusenciaOutroWrap" class="hidden"><label for="gastroAusenciaOutro" class="mb-1 block text-xs font-bold text-slate-700">Descreva o motivo *</label><textarea id="gastroAusenciaOutro" rows="3" class="w-full rounded-lg border border-slate-300 bg-white p-3 text-sm" placeholder="Descreva o motivo da ausência"></textarea></div><div class="flex flex-wrap justify-end gap-2 border-t border-slate-100 pt-3"><button type="button" onclick="document.getElementById(\'gastroAusenciaModal\')?.remove()" class="rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-xs font-bold text-slate-600">Cancelar</button><button id="gastroAusenciaSalvar" type="submit" class="rounded-lg bg-[#123C32] px-4 py-2.5 text-xs font-extrabold text-white hover:bg-[#1b5948]"><i class="fa-solid fa-check mr-1.5"></i>Salvar ausência</button></div></form></div>';
                document.body.appendChild(modal);
                modal.addEventListener('click',e=>{if(e.target===modal)modal.remove();});
            }catch(error){console.error('Falha ao abrir registro de ausência:',error);exibirToast(mensagemErroAmigavel(error,'Não foi possível abrir o registro de ausência.'),'erro');}
        }
        async function gastroConfirmarAusencia(event,atendimentoId){
            event.preventDefault();
            const tipo=document.getElementById('gastroAusenciaResponsabilidade')?.value||'';
            const motivo=Number(document.getElementById('gastroAusenciaMotivo')?.value||0);
            const detalhe=document.getElementById('gastroAusenciaOutro')?.value.trim()||'';
            if(!tipo||!motivo){exibirToast('Informe a origem e o motivo da ausência.','erro');return;}
            if(motivo===16&&!detalhe){exibirToast('Descreva o motivo quando selecionar Outro.','erro');return;}
            const botao=document.getElementById('gastroAusenciaSalvar');if(botao){botao.disabled=true;botao.innerHTML='<i class="fa-solid fa-spinner fa-spin mr-1.5"></i>Salvando...';}
            try{
                const {data,error}=await supabaseClient.rpc('gastro_registrar_ausencia',{
                    p_agendamento_id:atendimentoId,
                    p_id_cancelamento:motivo,
                    p_responsabilidade:tipo,
                    p_observacao:detalhe||null
                });
                if(error)throw error;
                if(!data?.sucesso)throw new Error(data?.mensagem||'Não foi possível registrar a ausência.');
                document.getElementById('gastroAusenciaModal')?.remove();
                exibirToast('Ausência registrada com motivo.','sucesso');
                await carregarGastro();
            }catch(error){
                console.error('Falha ao registrar ausência Gastro:',error);
                exibirToast(mensagemErroAmigavel(error,'Não foi possível registrar a ausência.'),'erro');
                if(botao){botao.disabled=false;botao.innerHTML='<i class="fa-solid fa-check mr-1.5"></i>Salvar ausência';}
            }
        }
        async function gastroImprimirAgendamento(registroId){
            const w=window.open('','_blank','width=900,height=700');
            if(!w){exibirToast('Permita a abertura de janelas para imprimir o comprovante.','erro');return;}
            w.document.open();w.document.write('<!doctype html><html><body style="font:14px Arial;padding:24px">Preparando comprovante...</body></html>');w.document.close();
            try{
                const {data:a,error:erroAg}=await supabaseClient.from('gastro_agendamentos').select('*').eq('id',registroId).single();
                if(erroAg)throw erroAg;if(!a)throw new Error('Agendamento não encontrado.');
                const {data:p,error:erroPaciente}=await supabaseClient.from('pacientes').select('id,nome_paciente,codigo_paciente,numero_cadastro_ambulatorio,nome_mae,telefone').eq('id',a.paciente_id).single();
                if(erroPaciente)throw erroPaciente;
                const esc=v=>escaparHtml(String(v??'').trim()||'—');
                const lerData=v=>{if(!v)return null;const t=String(v).slice(0,10);let m=t.match(/^(\d{4})-(\d{2})-(\d{2})$/);if(m)return new Date(+m[1],+m[2]-1,+m[3],12);m=t.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);return m?new Date(+m[3],+m[2]-1,+m[1],12):null;};
                const data=lerData(a.data_prevista);
                const dataExtensa=data&&!Number.isNaN(data.getTime())?data.toLocaleDateString('pt-BR',{day:'2-digit',month:'2-digit',year:'numeric',weekday:'long'}).toLocaleUpperCase('pt-BR'):'DATA NÃO INFORMADA';
                const turno=String(a.turno_atend||a.turno||'').trim().toLocaleUpperCase('pt-BR');
                const horario=String(a.horario||a.hora_agendamento||a.horario_atendimento||a.hora_atend||'').trim();
                const turnoHorario=[horario,turno].filter(Boolean).join(' · ')||'A DEFINIR';
                const medico=[a.medico_nome,a.medico_crm?'CRM '+a.medico_crm:''].filter(Boolean).join(' · ');
                const origem=a.dados_origem?.payload||a.dados_origem||{};
                const orientacao=String(a.orientacoes_preparo||a.orientacao_preparo||a.instrucoes_preparo||a.preparo_exame||origem.orientacoes_preparo||origem.orientacao_preparo||'').trim();
                const usuario=perfilAtual?.nickname||perfilAtual?.full_name||perfilAtual?.email||'Usuário autenticado';
                const prontuario=p.numero_cadastro_ambulatorio||a.prontuario_ambulatorio||'—';
                const html='<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Agendamento interno · CPAM</title><style>'+
                    '@page{size:A5 portrait;margin:8mm}*{box-sizing:border-box}html,body{margin:0;padding:0;background:#fff;color:#111827;font-family:Arial,"Segoe UI",sans-serif;-webkit-print-color-adjust:exact;print-color-adjust:exact}body{font-size:9pt;line-height:1.35}.ticket{width:100%;max-width:132mm;margin:0 auto}.topo{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,2fr) minmax(0,1fr);align-items:center;gap:4mm;padding:0 0 4mm;border-bottom:2px solid #1B5E20}.logo{display:block;width:auto;height:auto;max-width:32mm;max-height:12mm;object-fit:contain}.instituicao{min-width:0;text-align:center}.instituicao small{display:block;color:#1B5E20;font-size:6.2pt;font-weight:700;letter-spacing:1px;line-height:1.25}.logo-sespb{display:block;justify-self:end;width:auto;max-width:28.6mm;max-height:15.6mm;object-fit:contain}.titulo-documento{padding:3mm 0 1mm;text-align:left}.titulo-documento h1{margin:0;font-size:16pt;line-height:1.05;font-weight:800;letter-spacing:-.35px;color:#111827;text-align:left}.secao{padding:3.2mm 0;border-bottom:1px solid #e5e7eb}.grid-identificacao{display:grid;grid-template-columns:minmax(25mm,.8fr) minmax(0,2.2fr);gap:3mm}.grid-filiacao{display:grid;grid-template-columns:minmax(0,7fr) minmax(0,3fr);gap:4mm}.campo{min-width:0}.rotulo{display:block;margin-bottom:1mm;color:#6B7280;font-size:6.5pt;font-weight:700;letter-spacing:.65px;text-transform:uppercase}.valor{display:block;color:#111827;font-size:10pt;font-weight:650;line-height:1.25;overflow-wrap:anywhere}.prontuario{font-family:ui-monospace,SFMono-Regular,Consolas,monospace;font-size:11pt;font-weight:800;font-variant-numeric:tabular-nums}.nome{font-size:12pt;font-weight:800}.destaque{display:grid;grid-template-columns:1fr 1fr;gap:4mm;margin:4mm 0;padding:4mm 4mm 4mm 5mm;background:#F0FDF4;border-left:4px solid #1B5E20;border-radius:2mm;break-inside:avoid;page-break-inside:avoid}.destaque .valor{font-size:11pt;font-weight:800;line-height:1.25}.clinico{display:grid;gap:3mm;padding:3mm 0;border-bottom:1px solid #e5e7eb}.exame{font-size:11pt;font-weight:800}.preparo{margin-top:3mm;padding:3mm;border:1px solid #d1d5db;border-radius:2mm;break-inside:avoid;page-break-inside:avoid}.preparo .texto{white-space:pre-wrap;font-size:8.5pt;line-height:1.4;color:#1f2937}.rodape{display:flex;justify-content:space-between;align-items:flex-end;gap:4mm;margin-top:5mm;padding-top:2.5mm;border-top:1px solid #d1d5db;color:#6B7280;font-size:6.5pt}.rodape span:last-child{text-align:right}@media print{html,body{width:100%;height:auto}.ticket{max-width:none}.destaque,.preparo{break-inside:avoid;page-break-inside:avoid}}@media screen{body{padding:8mm;background:#f3f4f6}.ticket{padding:8mm;background:#fff;box-shadow:0 8px 30px rgba(15,23,42,.08);border-radius:3mm}}'+
                    '</style></head><body><main class="ticket"><header class="topo"><img class="logo" src="'+location.origin+'/LOGO-CPAM.svg" alt="Logo CPAM" onerror="this.style.display=\'none\'"><div class="instituicao"><small>COMPLEXO PEDIÁTRICO ARLINDA MARQUES</small><small>CPAM · BLOCO CIRÚRGICO</small></div><img class="logo-sespb" src="'+location.origin+'/SESPB.png" alt="Secretaria de Estado da Saúde da Paraíba" onerror="this.style.display=\'none\'"></header><section class="titulo-documento"><h1>AGENDAMENTO INTERNO</h1><p class="rotulo">Comprovante de agendamento de exame</p></section>'+
                    '<section class="secao grid-identificacao"><div class="campo"><span class="rotulo">Prontuário ambulatório</span><strong class="valor prontuario">'+esc(prontuario)+'</strong></div><div class="campo"><span class="rotulo">Nome do paciente</span><strong class="valor nome">'+esc(p.nome_paciente||a.nome_paciente)+'</strong></div></section>'+
                    '<section class="secao grid-filiacao"><div class="campo"><span class="rotulo">Nome da mãe</span><strong class="valor">'+esc(p.nome_mae)+'</strong></div><div class="campo"><span class="rotulo">Telefone</span><strong class="valor">'+esc(p.telefone||a.telefone)+'</strong></div></section>'+
                    '<section class="destaque"><div class="campo"><span class="rotulo">Data do exame</span><strong class="valor">'+esc(dataExtensa)+'</strong></div><div class="campo"><span class="rotulo">Turno e horário</span><strong class="valor">'+esc(turnoHorario)+'</strong></div></section>'+
                    '<section class="clinico"><div class="campo"><span class="rotulo">Médico solicitante / responsável</span><strong class="valor">'+esc(medico)+'</strong></div><div class="campo"><span class="rotulo">Procedimento / exame agendado</span><strong class="valor exame">'+esc(a.procedimento_nome)+'</strong></div></section>'+
                    (orientacao?'<section class="preparo"><span class="rotulo">Orientações de preparo</span><div class="texto">'+esc(orientacao)+'</div></section>':'')+
                    '<footer class="rodape"><span>Complexo Pediátrico Arlinda Marques · Ambulatório</span><span>Emitido por '+esc(usuario)+' em '+esc(new Date().toLocaleString('pt-BR'))+'</span></footer></main><script>window.addEventListener("load",()=>setTimeout(()=>window.print(),300));<\\/script></body></html>';
                w.document.open();w.document.write(html);w.document.close();
            }catch(error){console.error('Erro ao gerar comprovante do agendamento interno:',error);try{w.close();}catch(_){}exibirToast(mensagemErroAmigavel(error,'Não foi possível preparar o comprovante. Tente novamente.'),'erro');}
        }
        function gastroTipoDocumento(tipo){return({laudo:'Laudo do exame',evolucao:'Evolução médica',receituario:'Receituário',atestado:'Atestado',laudo_apac:'Laudo APAC',biopsias:'Biópsias'})[tipo]||tipo;}
        function gastroResumoConteudo(conteudo){
            if(!conteudo||typeof conteudo!=='object'||!Object.keys(conteudo).length)return '<span class="text-slate-400">Conteúdo ainda não preenchido.</span>';
            return '<dl class="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">'+Object.entries(conteudo).map(([k,v])=>'<div class="rounded-lg bg-slate-50 p-2"><dt class="text-[9px] font-bold uppercase text-slate-500">'+escaparHtml(k.replaceAll('_',' '))+'</dt><dd class="mt-1 whitespace-pre-wrap text-xs text-slate-700">'+escaparHtml(typeof v==='object'?JSON.stringify(v):String(v??'—'))+'</dd></div>').join('')+'</dl>';
        }
        function gastroSanitizarHTMLLegado(html){
            const permitido=new Set(['DIV','P','STRONG','B','EM','I','U','BR','UL','OL','LI','SPAN','TABLE','THEAD','TBODY','TR','TH','TD']);
            const doc=new DOMParser().parseFromString(String(html||''),'text/html');
            const copiar=no=>{
                if(no.nodeType===Node.TEXT_NODE)return document.createTextNode(no.textContent||'');
                if(no.nodeType!==Node.ELEMENT_NODE)return document.createDocumentFragment();
                const tag=no.tagName.toUpperCase(),alvo=permitido.has(tag)?document.createElement(tag.toLowerCase()):document.createDocumentFragment();
                Array.from(no.childNodes).forEach(filho=>alvo.appendChild(copiar(filho)));
                return alvo;
            };
            const caixa=document.createElement('div');
            Array.from(doc.body.childNodes).forEach(no=>caixa.appendChild(copiar(no)));
            return caixa.innerHTML;
        }
        async function gastroImprimirExameHistorico(registroId){
            if(!gastroPacienteProntuarioAtual){exibirToast('Abra o prontuário do paciente antes de imprimir.','erro');return;}
            const w=window.open('','_blank');if(!w||w.closed){exibirToast('Permita a abertura de janelas para visualizar a impressão.','erro');return;}
            w.document.open();w.document.write('<!doctype html><html lang="pt-BR"><body style="font:14px Arial;padding:24px">Preparando laudo...</body></html>');w.document.close();
            try{
                const [pr,hr]=await Promise.all([
                    supabaseClient.from('pacientes').select('id,nome_paciente,codigo_paciente,cpf,cns,data_nascimento,nome_mae,telefone,municipio').eq('id',gastroPacienteProntuarioAtual).single(),
                    supabaseClient.from('gastro_historico').select('*').eq('id',registroId).eq('paciente_id',gastroPacienteProntuarioAtual).single()
                ]);
                if(pr.error)throw pr.error;if(hr.error)throw hr.error;
                const p=pr.data,h=hr.data,esc=v=>escaparHtml(String(v??'').trim()||'Não informado'),dt=v=>v?gastroFormatarData(v):'Não informado';
                const valor=v=>String(v??'').trim()?esc(v):'<span class="vazio">Não informado</span>';
                const nomeExame=h.tipo_exame||h.nome_exame||h.procedimento||h.procedimento_nome||h.exame||h.tipo||h.titulo||'Exame não identificado';
                const limparCabecalhoLegado=html=>{
                    const doc=new DOMParser().parseFromString(String(html||''),'text/html');
                    const padrao=/^(?:PACIENTE|PRONTUÁRIO(?:\s+CPAM)?(?:\s+N[ºO°]+)?|EXAME|DATA\s+DO\s+EXAME|MÉDICO|CRM|INDICAÇÃO\s+CLÍNICA)\s*[:\-]?/i;
                    doc.body.querySelectorAll('p,li,tr,h1,h2,h3,h4,div').forEach(no=>{
                        if(no.querySelector('p,li,tr,h1,h2,h3,h4,div'))return;
                        const texto=(no.textContent||'').replace(/\u00a0/g,' ').trim();
                        if(padrao.test(texto)&&texto.length<320)no.remove();
                    });
                    doc.body.querySelectorAll('p,h1,h2,h3,h4').forEach(no=>{
                        if(/^LAUDO\s+DE\s+EXAME$/i.test((no.textContent||'').trim()))no.remove();
                    });
                    return doc.body.innerHTML.trim();
                };
                const laudoLimpo=limparCabecalhoLegado(h.laudo_html);
                const tecnica=(()=>{const el=document.createElement('div');el.innerHTML=laudoLimpo;const t=(el.textContent||'').replace(/\u00a0/g,' '),m=t.match(/t[eé]cnica\s*:?\s*([^\r\n]+)/i);return m?m[1].trim().replace(/[.;]\s*$/,''):'Não informada';})();
                const bloco=(rotulo,conteudo)=>'<section class="secao"><h2>'+rotulo+'</h2><div class="texto">'+(String(conteudo??'').trim()?gastroSanitizarHTMLLegado(conteudo):'<span class="vazio">Não informado</span>')+'</div></section>';
                const html='<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Laudo de '+esc(nomeExame)+' · '+esc(p.nome_paciente)+'</title><style>'+
                '@page{size:A4 portrait;margin:12mm 13mm}*{box-sizing:border-box}body{margin:0;color:#172b27;font:9.5pt/1.45 Arial,"Segoe UI",sans-serif;-webkit-print-color-adjust:exact;print-color-adjust:exact}.folha{max-width:184mm;margin:auto}.acoes{display:flex;justify-content:flex-end;margin-bottom:12px}.acoes button{border:0;border-radius:7px;background:#145447;color:#fff;padding:11px 16px;font-weight:700}.topo{display:grid;grid-template-columns:25mm minmax(0,1fr) 22mm;gap:4mm;align-items:center;padding-bottom:3mm;border-bottom:1px solid #cbd5e1}.logo{width:24mm;height:20mm;object-fit:contain}.instituicao{display:flex;flex-direction:column;gap:1mm;line-height:1.25}.instituicao strong{font-size:11pt;color:#123f36}.instituicao span{font-size:8pt}.sus{text-align:right}.sus img{width:18mm;height:15mm;object-fit:contain}.dados{margin:3mm 0;padding:2.5mm 3mm;background:#f7faf8;border:1px solid #e1e9e4;border-radius:2mm}.linha{display:grid;grid-template-columns:1fr 1fr;gap:1.8mm 4mm;margin:1.4mm 0}.linha.um{grid-template-columns:1fr}.campo{font-size:8.5pt;overflow-wrap:anywhere}.campo b{display:inline-block;min-width:34mm;margin-right:1.5mm;color:#344b42}.faixa{margin:3mm 0;padding:2.5mm 3mm;border-left:2mm solid #168267;background:#edf5f1;color:#145447;font-size:12pt;font-weight:800}.faixa small{display:block;margin-top:1mm;font-size:9pt;font-weight:700;color:#334b40}.metas{display:grid;grid-template-columns:1fr 1fr;gap:2mm 4mm;margin:3mm 0}.meta{padding:1.5mm 0;border-bottom:1px solid #e5ebe7;min-width:0;break-inside:avoid}.meta small{display:block;margin-bottom:1mm;color:#64748b;font-size:7pt;font-weight:800;letter-spacing:.25px}.meta strong{display:block;font-size:8.7pt;overflow-wrap:anywhere}.secao{margin:4mm 0;break-inside:auto;page-break-inside:auto}.secao h2{margin:0 0 2mm;padding-bottom:1.2mm;border-bottom:1px solid #d6e2dc;color:#145447;font-size:9pt}.texto{font-size:9pt;line-height:1.55;overflow-wrap:anywhere}.texto p{margin:0 0 2mm}.vazio{color:#64748b;font-style:italic}.assinatura{margin:12mm auto 3mm;max-width:80mm;text-align:center;break-inside:avoid}.assinatura div{border-top:1px solid #64748b;margin-bottom:2mm}.rodape{margin-top:6mm;padding-top:2mm;border-top:1px solid #cbd5e1;text-align:center;color:#64748b;font-size:7pt}.rodape strong{display:block;color:#145447}@media(max-width:600px){body{padding:10px}.acoes button{width:100%;min-height:44px}.topo{grid-template-columns:19mm minmax(0,1fr) 17mm;gap:2mm}.logo{width:18mm;height:17mm}.instituicao strong{font-size:9pt}.instituicao span{font-size:7pt}.sus img{width:15mm;height:13mm}.linha{grid-template-columns:1fr;gap:1mm}.metas{grid-template-columns:1fr 1fr}.campo,.meta strong{font-size:8pt}}@media print{.acoes{display:none!important}.folha{max-width:none}}'+
                '</style></head><body><main class="folha"><div class="acoes"><button onclick="window.print()" type="button">Salvar / Imprimir PDF</button></div><header class="topo"><img class="logo" src="'+location.origin+'/LOGO-CPAM.svg" alt="Logo CPAM"><div class="instituicao"><strong>COMPLEXO PEDIÁTRICO ARLINDA MARQUES</strong><span>CPAM - BLOCO CIRÚRGICO</span><span>Serviço Especializado em Gastroenterologia Pediátrica</span></div><div class="sus"><img src="'+location.origin+'/SUS.png" alt="SUS"></div></header><section class="dados"><div class="linha um"><div class="campo"><b>Paciente:</b> '+valor(p.nome_paciente)+'</div></div><div class="linha"><div class="campo"><b>Prontuário CPAM Nº:</b> '+valor(p.codigo_paciente)+'</div><div class="campo"><b>CPF:</b> '+valor(p.cpf)+'</div></div><div class="linha"><div class="campo"><b>Nascimento:</b> '+dt(p.data_nascimento)+'</div><div class="campo"><b>Cartão SUS:</b> '+valor(p.cns)+'</div></div><div class="linha"><div class="campo"><b>Nome da mãe:</b> '+valor(p.nome_mae)+'</div><div class="campo"><b>Telefone:</b> '+valor(p.telefone)+'</div></div><div class="linha um"><div class="campo"><b>Município:</b> '+valor(p.municipio)+'</div></div></section><div class="faixa">LAUDO DE EXAME<small>'+esc(nomeExame)+'</small></div><section class="metas"><div class="meta"><small>DATA DO EXAME</small><strong>'+dt(h.data_laudo)+'</strong></div><div class="meta"><small>MÉDICO RESPONSÁVEL</small><strong>'+valor(h.medico_nome)+'</strong></div><div class="meta"><small>CRM</small><strong>'+valor(h.medico_crm)+'</strong></div><div class="meta" style="grid-column:1/-1"><small>INDICAÇÃO CLÍNICA</small><strong>'+valor(h.indicacao_clinica)+'</strong></div></section><section class="secao"><h2>LAUDO DO EXAME</h2><div class="meta"><small>TÉCNICA</small><strong>'+esc(tecnica)+'</strong></div><div class="texto">'+(laudoLimpo?gastroSanitizarHTMLLegado(laudoLimpo):'<span class="vazio">Não informado</span>')+'</div></section>'+bloco('IMPRESSÃO DIAGNÓSTICA',h.impressao_diagnostica_html)+bloco('OBSERVAÇÃO',h.observacoes)+(h.urease?bloco('TESTE DA UREASE',h.urease):'')+'<section class="assinatura"><div></div><strong>'+valor(h.medico_nome)+'</strong><span>CRM '+valor(h.medico_crm)+'</span></section><footer class="rodape"><strong>COMPLEXO PEDIÁTRICO ARLINDA MARQUES</strong>Serviço Especializado em Gastroenterologia Pediátrica</footer></main></body></html>';
                w.document.open();w.document.write(html);w.document.close();
            }catch(error){console.error('Falha ao imprimir exame histórico:',error);try{w.close();}catch(_){}exibirToast(mensagemErroAmigavel(error,'Não foi possível preparar o laudo para impressão. Tente novamente.'),'erro');}
        }
        function gastroRenderizarLaudoHistorico(h,p={}){
            const data=gastroFormatarData(h.data_laudo),medico=[h.medico_nome,h.medico_crm?'CRM '+h.medico_crm:''].filter(Boolean).join(' · ');
            const esc=v=>escaparHtml(String(v??'').trim()||'Não informado');
            const campo=(rotulo,valor)=>'<div class="min-w-0 border-b border-slate-100 py-2"><span class="block text-[9px] font-extrabold uppercase tracking-wide text-slate-500">'+rotulo+'</span><strong class="mt-1 block break-words text-xs text-slate-800">'+esc(valor)+'</strong></div>';
            const tecnica=(()=>{const el=document.createElement('div');el.innerHTML=String(h.laudo_html||'');const t=(el.textContent||'').replace(/\u00a0/g,' '),m=t.match(/t[eé]cnica\s*:\s*([^\r\n]+)/i);return m?m[1].trim().replace(/[.;]\s*$/,''):'Não informada';})();
            const conteudo=(rotulo,html)=>'<section class="mt-4 rounded-xl border border-slate-200 bg-white p-3"><h5 class="mb-2 border-b border-slate-100 pb-2 text-[10px] font-extrabold uppercase tracking-wide text-emerald-900">'+rotulo+'</h5><div class="whitespace-pre-wrap break-words text-xs leading-relaxed text-slate-700">'+(String(html??'').trim()?gastroSanitizarHTMLLegado(html):'<span class="italic text-slate-500">Não informado</span>')+'</div></section>';
            return '<details class="rounded-xl border border-slate-200 bg-white p-3 shadow-sm"><summary class="cursor-pointer list-none"><div class="flex flex-wrap items-center justify-between gap-3"><div class="min-w-0 flex-1"><strong class="block text-sm font-extrabold text-slate-900">'+esc(h.tipo_exame||'Exame sem classificação')+'</strong><span class="mt-1 inline-flex items-center rounded-md border border-emerald-200 bg-emerald-50 px-2 py-1 text-[11px] font-bold text-emerald-900"><i class="fa-solid fa-calendar-day mr-1.5"></i>'+data+'</span><p class="mt-1 text-[10px] text-slate-500">'+esc(medico||'Médico não informado')+'</p></div><div class="flex flex-wrap items-center gap-2"><span class="rounded-full border border-slate-300 bg-slate-50 px-2 py-1 text-[9px] font-bold text-slate-600">Histórico · somente leitura</span><button type="button" data-exame-id="'+esc(h.id)+'" onclick="event.preventDefault();event.stopPropagation();gastroImprimirExameHistorico(this.dataset.exameId)" class="inline-flex min-h-10 items-center gap-2 rounded-lg bg-[#123C32] px-3 py-2 text-[11px] font-extrabold text-white"><i class="fa-solid fa-file-pdf"></i><span>Laudo / PDF</span></button></div></div></summary><div class="mt-4 border-t border-slate-200 pt-3"><header class="mb-3 flex items-center gap-3 rounded-lg border border-slate-100 bg-slate-50 p-3"><img src="LOGO-CPAM.svg" alt="Logo CPAM" class="h-12 w-12 object-contain"><div class="min-w-0 flex-1"><strong class="block text-[10px] font-extrabold text-emerald-950">COMPLEXO PEDIÁTRICO ARLINDA MARQUES</strong><span class="block text-[9px] text-slate-600">CPAM - BLOCO CIRÚRGICO</span><span class="block text-[9px] text-slate-600">Serviço Especializado em Gastroenterologia Pediátrica</span></div><img src="SUS.png" alt="SUS" class="h-9 w-12 object-contain"></header><div class="rounded-lg border border-slate-200 bg-slate-50 p-3"><div class="grid grid-cols-1 gap-x-4 sm:grid-cols-2"><div class="sm:col-span-2">'+campo('Paciente',p.nome_paciente||h.nome_paciente||'')+'</div>'+campo('Prontuário CPAM Nº',p.codigo_paciente||h.idpront_legado||'')+campoVITAI('CPF',p.cpf||'')+campoVITAI('Nascimento',p.data_nascimento?gastroFormatarData(p.data_nascimento):'')+campo('Cartão SUS',p.cns||'')+campo('Nome da mãe',p.nome_mae||'')+campoVITAI('Telefone',p.telefone||'')+campo('Município',p.municipio||'')+'</div></div><div class="mt-3 rounded-md border-l-4 border-emerald-700 bg-emerald-50 px-3 py-2 text-sm font-extrabold tracking-wide text-emerald-950">LAUDO DE EXAME</div><div class="mt-3 grid grid-cols-1 gap-x-4 sm:grid-cols-2">'+campo('Exame',h.tipo_exame||'')+campo('Indicação clínica',h.indicacao_clinica||'')+'</div>'+conteudo('LAUDO DO EXAME · TÉCNICA: '+esc(tecnica),h.laudo_html)+conteudo('IMPRESSÃO DIAGNÓSTICA',h.impressao_diagnostica_html)+conteudo('OBSERVAÇÃO',h.observacoes)+'</div></details>';
        }
        let gastroPacienteProntuarioAtual=null;
        async function gastroImprimirProntuario(){
          if(!gastroPacienteProntuarioAtual){exibirToast('Abra um prontuário antes de imprimir.','erro');return;}
          const w=window.open('','_blank');if(!w){exibirToast('Permita a abertura de janelas para imprimir.','erro');return;}
          w.document.open();w.document.write('<!doctype html><html><body style="font:14px Arial;padding:24px">Preparando prontuário...</body></html>');w.document.close();
          try{
            const id=gastroPacienteProntuarioAtual;
            const [pr,er,dr,hr]=await Promise.all([
              supabaseClient.from('pacientes').select('id,nome_paciente,codigo_paciente,cpf,cns,data_nascimento,nome_mae,telefone,municipio').eq('id',id).single(),
              supabaseClient.from('gastro_agendamentos').select('*').eq('paciente_id',id).order('data_prevista',{ascending:false}),
              supabaseClient.from('gastro_documentos').select('id,atendimento_id,tipo,titulo,conteudo,status,versao,criado_em,assinado_em,assinado_por').eq('paciente_id',id).order('criado_em',{ascending:false}),
              supabaseClient.from('gastro_historico').select('id,codigo_origem,idpront_legado,nome_paciente,tipo_exame,data_laudo,laudo_html,impressao_diagnostica_html,observacoes,indicacao_clinica,medico_nome,medico_crm,urease').eq('paciente_id',id).order('data_laudo',{ascending:false}).limit(500)
            ]);
            if(pr.error)throw pr.error;if(er.error)throw er.error;if(dr.error)throw dr.error;if(hr.error)throw hr.error;
            const p=pr.data,ex=er.data||[],docs=dr.data||[],hist=hr.data||[];let ads=[];
            if(docs.length){const a=await supabaseClient.from('gastro_adendos').select('id,documento_id,texto,justificativa,criado_em,criado_por').in('documento_id',docs.map(d=>d.id)).order('criado_em',{ascending:true});if(a.error)throw a.error;ads=a.data||[];}
            const esc=v=>escaparHtml(String(v??'').trim()||'Não informado'),dt=v=>v?gastroFormatarData(v):'Não informada';
            const field=(k,v)=>'<div class="campo"><b>'+esc(k)+':</b> '+esc(v)+'</div>';
            const block=(k,v)=>String(v??'').trim()?'<div class="bloco"><b>'+esc(k)+':</b><div>'+esc(v)+'</div></div>':'';
            const calcularIdade=(nasc,ref)=>{
              const ler=v=>{if(!v)return null;const t=String(v).trim();let a;if(/^\d{2}\/\d{2}\/\d{4}$/.test(t)){const z=t.split('/').map(Number);a=[z[2],z[1],z[0]];}else{const z=t.slice(0,10).split('-').map(Number);if(z.length!==3)return null;a=z;}const [y,m,d]=a;if(!y||m<1||m>12||d<1||d>31)return null;const x=new Date(Date.UTC(y,m-1,d));return x.getUTCFullYear()===y&&x.getUTCMonth()===m-1&&x.getUTCDate()===d?{y,m,d}:null;};
              const n=ler(nasc),r=ler(ref);if(!n||!r)return 'Não informada';let y=r.y-n.y,m=r.m-n.m;if(r.d<n.d)m--;if(m<0){y--;m+=12;}return y<0?'Não informada':y+' anos e '+m+' meses';
            };const idade=(nasc,ref)=>calcularIdade(nasc,ref);
            const cabecalhoLaudo=(h)=>'<header class="topo-laudo"><div class="marca"><img class="logo" src="'+location.origin+'/LOGO-CPAM.svg" alt="Complexo Pediátrico Arlinda Marques"></div><div class="instituicao"><span class="sobretitulo">COMPLEXO PEDIÁTRICO ARLINDA MARQUES</span><strong>Hospital Infantil Arlinda Marques</strong><span>Secretaria de Estado da Saúde da Paraíba</span><span>Gastroenterologia Pediátrica</span></div><div class="selo-sus"><b>SUS</b><span>Saúde pública</span></div></header><div class="faixa-identidade"><span>PRONTUÁRIO GASTROENTEROLÓGICO</span><span>DOCUMENTO CLÍNICO</span></div><section class="identificacao"><div class="paciente"><small>PACIENTE</small><strong>'+esc(p.nome_paciente)+'</strong></div><div class="dados"><div><small>DATA DO EXAME</small><b>'+dt(h.data_laudo)+'</b></div><div><small>PRONTUÁRIO CPAM</small><b>'+esc(p.codigo_paciente)+'</b></div><div><small>CARTÃO SUS</small><b>'+esc(p.cns)+'</b></div><div><small>NASCIMENTO</small><b>'+dt(p.data_nascimento)+'</b></div><div><small>IDADE NO EXAME</small><b>'+idade(p.data_nascimento,h.data_laudo)+'</b></div><div><small>NOME DA MÃE</small><b>'+esc(p.nome_mae)+'</b></div></div></section><h1 class="titulo-exame"><span>LAUDO DE EXAME</span>'+esc(h.tipo_exame||'EXAME GASTROENTEROLÓGICO')+'</h1>';
            const exames=ex.length?ex.map(a=>'<article class="registro"><h3>'+esc(a.procedimento_nome)+'</h3>'+field('Data',dt(a.data_prevista))+field('Situação',gastroStatusInfo(a.situacao)[0])+field('Médico',a.medico_nome||'Não informado')+field('CRM',a.medico_crm||'Não informado')+'</article>').join(''):'<p>Nenhum exame regulado encontrado.</p>';
            const documentos=docs.length?docs.map(d=>{const c=d.conteudo&&typeof d.conteudo==='object'?d.conteudo:{},ad=ads.filter(a=>a.documento_id===d.id);return '<article class="registro"><h3>'+esc(d.titulo||gastroTipoDocumento(d.tipo))+'</h3><p class="meta">'+esc(gastroTipoDocumento(d.tipo))+' · '+dt(d.criado_em)+' · '+(d.status==='finalizado'?'FINALIZADO':'RASCUNHO')+(d.assinado_em?' · Finalizado em '+dt(d.assinado_em):'')+(d.assinado_por?' · Responsável: '+esc(d.assinado_por):'')+'</p>'+Object.entries(c).map(([k,v])=>block(k,typeof v==='object'?JSON.stringify(v):v)).join('')+(ad.length?'<h4>Adendos (sem alterar o documento original)</h4>'+ad.map(a=>'<div class="adendo">'+block('Texto',a.texto)+block('Justificativa',a.justificativa)+'<p class="meta">Registrado em '+dt(a.criado_em)+'</p></div>').join(''):'')+'</article>';}).join(''):'<p>Ainda não existem documentos novos para este paciente.</p>';
            const historicos=hist.length?hist.map(h=>'<article class="laudo-pagina">'+cabecalhoLaudo(h)+(h.indicacao_clinica?'<section class="bloco"><h2>INDICAÇÃO CLÍNICA</h2><div>'+esc(h.indicacao_clinica)+'</div></section>':'<section class="bloco"><h2>INDICAÇÃO CLÍNICA</h2><div class="vazio">Não informada</div></section>')+(h.laudo_html?'<section class="bloco"><h2>ANÁLISE E DESCRIÇÃO DO EXAME</h2><div>'+gastroSanitizarHTMLLegado(h.laudo_html)+'</div></section>':'')+(h.impressao_diagnostica_html?'<section class="bloco diagnostico"><h2>IMPRESSÃO DIAGNÓSTICA</h2><div>'+gastroSanitizarHTMLLegado(h.impressao_diagnostica_html)+'</div></section>':'')+(h.urease?'<section class="bloco"><h2>TESTE DA UREASE</h2><div>'+esc(h.urease)+'</div></section>':'')+(h.observacoes?'<section class="bloco"><h2>OBSERVAÇÕES</h2><div>'+esc(h.observacoes)+'</div></section>':'')+'<section class="assinatura"><div class="linha-assinatura"></div><strong>'+esc(h.medico_nome||'Médico não informado')+'</strong>'+(h.medico_crm?'<span>CRM '+esc(h.medico_crm)+'</span>':'')+'<small>Identificação conforme registro histórico · somente leitura</small></section><footer class="rodape-laudo"><span>COMPLEXO PEDIÁTRICO ARLINDA MARQUES</span><span>Av. Santa Júlia, 35 · Torre · João Pessoa/PB · 58040-450</span><span>Telefone: (83) 99413-7196</span></footer></article>').join(''):'<p>Nenhum laudo histórico vinculado.</p>';
            const html='<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Prontuário Gastroenterológico</title><style>@page{size:A4 portrait;margin:10mm 11mm}*{box-sizing:border-box}body{margin:0;color:#171717;font:9pt/1.35 Arial,"Segoe UI",sans-serif;-webkit-print-color-adjust:exact;print-color-adjust:exact}.folha{max-width:188mm;margin:auto}.topo{display:grid;grid-template-columns:27mm 1fr 25mm;align-items:center;gap:4mm;padding-bottom:2.5mm;border-bottom:1px solid #cbd5e1}.logo{width:26mm;height:19mm;object-fit:contain}.instituicao{text-align:center;line-height:1.25}.instituicao strong{display:block;font-size:11pt}.instituicao span{display:block;font-size:8.6pt}.sus{text-align:center;font-size:17pt;font-weight:800;color:#1672a5}.auditoria{margin:0 0 2.5mm;padding:1.5mm 2mm;border:1px solid #d6a94d;background:#fffaf0;color:#674b12;font-size:7pt;line-height:1.25}.auditoria strong,.auditoria span{display:block}.identificacao{display:grid;grid-template-columns:1fr 1fr;gap:2mm 5mm;padding:3mm 0;border-bottom:1px solid #cbd5e1}.campo{display:inline-block;margin:1mm 3mm 1mm 0;font-size:8.5pt;overflow-wrap:anywhere}.titulo{text-align:center;margin:3mm 0;padding:2mm 0;border-block:1px solid #94a3b8;font-size:11pt}.secao{margin:4mm 0}.secao h2{font-size:10pt;border-bottom:1px solid #cbd5e1;padding-bottom:1mm}.registro{margin:2.5mm 0;padding:2.5mm;border:1px solid #cbd5e1;border-radius:2mm}.registro h3{font-size:9.5pt;margin:0 0 2mm}.registro h4{font-size:8.5pt}.bloco{margin:4mm 0;font-size:9pt;line-height:1.4;overflow-wrap:anywhere}.bloco b{display:block;margin-bottom:.8mm}.meta{font-size:7.3pt;color:#475569}.adendo{margin:2mm 0;padding:2mm;border-left:2px solid #b7791f;background:#fffbeb}.rodape{border-top:1px solid #cbd5e1;padding-top:2mm;margin-top:4mm;font-size:7pt;color:#475569}.laudo-pagina{break-before:page;page-break-before:always;break-inside:auto;page-break-inside:auto;padding:0;color:#1e293b}.topo-laudo{display:grid;grid-template-columns:29mm 1fr 23mm;align-items:center;gap:4mm;padding:0 0 3mm;border-bottom:1.2mm solid #145447}.marca{height:22mm;display:flex;align-items:center;justify-content:center}.logo{width:28mm;height:21mm;object-fit:contain}.instituicao{text-align:center;line-height:1.35;font-size:9pt;color:#334155}.instituicao strong{display:block;font-size:10.5pt;color:#123f36}.instituicao .sobretitulo{font-size:7pt;letter-spacing:1.1px;font-weight:800;color:#148064}.selo-sus{text-align:center;color:#145447}.selo-sus b{display:block;font-size:18pt;letter-spacing:-1px}.selo-sus span{font-size:6.5pt;text-transform:uppercase;letter-spacing:.6px}.faixa-identidade{display:flex;justify-content:space-between;gap:4mm;margin:2.5mm 0 3mm;padding:1.5mm 2.5mm;background:#eaf4f0;color:#145447;border-left:1mm solid #178267;font-size:6.8pt;font-weight:800;letter-spacing:.8px}.identificacao{padding:0 0 3mm;border-bottom:1px solid #cbd5e1}.paciente{padding:2mm 2.5mm;margin-bottom:2mm;background:#f4f8f6;border:1px solid #dce9e3;border-radius:2mm}.paciente small,.dados small{display:block;font-size:6.5pt;letter-spacing:.7px;color:#64748b;font-weight:800;margin-bottom:.7mm}.paciente strong{font-size:13pt;color:#123f36}.dados{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:2mm}.dados>div{padding:1.5mm 2mm;border-bottom:1px solid #e2e8f0;min-width:0}.dados b{font-size:8pt;color:#1e293b;overflow-wrap:anywhere}.titulo-exame{margin:3mm 0 5mm;padding:2.5mm 3mm;text-align:left;background:#145447;color:white;border-radius:1.5mm;font-size:13pt;line-height:1.2;text-transform:uppercase}.titulo-exame span{display:block;margin-bottom:1mm;color:#bce5d5;font-size:6.5pt;letter-spacing:1.2px}.bloco{margin:4mm 0;font-size:9pt;line-height:1.48;overflow-wrap:anywhere}.bloco h2{margin:0 0 1.5mm;padding-left:2mm;border-left:1mm solid #168267;color:#145447;font-size:8.5pt;letter-spacing:.6px}.bloco>div{padding-left:3mm}.bloco.diagnostico{padding:2.5mm 3mm;background:#f1f7f4;border:1px solid #dce9e3;border-radius:1.5mm}.bloco.diagnostico h2{border-color:#c08b43;color:#145447}.vazio{color:#64748b;font-style:italic}.assinatura{text-align:center;margin:15mm auto 9mm;max-width:82mm;line-height:1.45;color:#334155}.linha-assinatura{width:75mm;max-width:100%;margin:0 auto 1.5mm;border-top:1px solid #64748b}.assinatura strong,.assinatura span,.assinatura small{display:block}.assinatura strong{font-size:9pt}.assinatura span{font-size:8pt}.assinatura small{margin-top:1mm;color:#64748b;font-size:6.5pt}.rodape-laudo{display:flex;flex-direction:column;gap:.6mm;border-top:1px solid #145447;padding-top:2mm;margin-top:8mm;text-align:center;color:#64748b;font-size:6.7pt}.rodape-laudo span:first-child{color:#145447;font-weight:800;letter-spacing:.7px}@media print{.laudo-pagina{break-before:page;page-break-before:always}.laudo-pagina .bloco{break-inside:auto;page-break-inside:auto}.laudo-pagina .assinatura,.laudo-pagina .rodape-laudo{break-inside:avoid;page-break-inside:avoid}}</style></head><body><main class="folha"><header class="topo"><img class="logo" src="'+location.origin+'/LOGO-CPAM.svg" alt="Complexo Pediátrico Arlinda Marques"><div class="instituicao"><strong>COMPLEXO PEDIÁTRICO ARLINDA MARQUES</strong><span>Secretaria de Estado da Saúde da Paraíba</span><span>Hospital Infantil Arlinda Marques</span><span>Serviço Especializado em Gastroenterologia Pediátrica</span></div><div class="sus">SUS</div></header><section class="identificacao"><div style="grid-column:1/-1">'+field('Paciente',p.nome_paciente)+'</div>'+field('Prontuário CPAM Nº',p.codigo_paciente)+field('CPF',p.cpf)+field('Nascimento',dt(p.data_nascimento))+field('Cartão SUS',p.cns)+field('Nome da mãe',p.nome_mae)+field('Telefone',p.telefone)+field('Município',p.municipio)+'</section><h1 class="titulo">PRONTUÁRIO GASTROENTEROLÓGICO</h1><section class="secao"><h2>HISTÓRICO DE EXAMES REGULADOS ('+ex.length+')</h2>'+exames+'</section><section class="secao"><h2>DOCUMENTOS NOVOS DO SISTEMA ('+docs.length+')</h2>'+documentos+'</section><section class="secao"><h2>LAUDOS HISTÓRICOS IMPORTADOS ('+hist.length+')</h2>'+historicos+'</section><footer class="rodape">Bloco Cirúrgico · CPAM. Registros históricos importados identificados como somente leitura. A impressão não altera nem finaliza documentos.</footer></main><script>window.addEventListener("load",()=>setTimeout(()=>window.print(),350));<\/script></body></html>';
            w.document.open();w.document.write(html);w.document.close();
          }catch(error){console.error(error);try{w.close();}catch(_){}exibirToast(mensagemErroAmigavel(error,'Não foi possível preparar o documento para impressão. Tente novamente.'),'erro');}
        }
        async function gastroCarregarProntuarioAtual(pacienteId){
            const painel=document.getElementById('gastroProntuarioPaciente');document.getElementById('gastroListaPacientesRoute')?.classList.add('hidden');painel.classList.remove('hidden');painel.innerHTML='<div class="p-8 text-center text-sm text-slate-500"><i class="fa-solid fa-spinner fa-spin mr-2"></i>Carregando prontuário gastroenterológico...</div>';
            try{
                const [paciente,exames,documentos,historicos]=await Promise.all([
                    supabaseClient.from('pacientes').select('id,nome_paciente,codigo_paciente,cpf,cns,data_nascimento,nome_mae,telefone,municipio').eq('id',pacienteId).single(),
                    supabaseClient.from('gastro_agendamentos').select('*').eq('paciente_id',pacienteId).order('data_prevista',{ascending:false}),
                    supabaseClient.from('gastro_documentos').select('id,atendimento_id,tipo,titulo,conteudo,status,versao,criado_em,assinado_em,assinado_por').eq('paciente_id',pacienteId).order('criado_em',{ascending:false}),
                    supabaseClient.from('gastro_historico').select('id,codigo_origem,idpront_legado,nome_paciente,tipo_exame,data_laudo,laudo_html,impressao_diagnostica_html,observacoes,indicacao_clinica,medico_nome,medico_crm,urease').eq('paciente_id',pacienteId).order('data_laudo',{ascending:false}).limit(500)
                ]);
                if(paciente.error)throw paciente.error;if(exames.error)throw exames.error;if(documentos.error)throw documentos.error;if(historicos.error)throw historicos.error;
                const docs=documentos.data||[];let adendos=[];
                if(docs.length){const ar=await supabaseClient.from('gastro_adendos').select('id,documento_id,texto,justificativa,criado_em,criado_por').in('documento_id',docs.map(d=>d.id)).order('criado_em',{ascending:true});if(ar.error)throw ar.error;adendos=ar.data||[];}
                const p=paciente.data,listaExames=exames.data||[],listaHistorica=historicos.data||[];
                gastroPacienteProntuarioAtual=p.id;
                // O prontuário Gastro possui seu próprio objeto de paciente; não depender do modal do prontuário cirúrgico.
                window.cpamApacPacienteAtual=p;
                const menu=[['dados','Dados pessoais'],['laudo','Laudo'],['laudo_apac','Laudo APAC'],['evolucao','Evolução'],['atestado','Atestado'],['receituario','Receituário'],['biopsias','Biópsias']];
                const abas=menu.map(([id,nome])=>'<button type="button" role="tab" aria-selected="'+(id==='dados'?'true':'false')+'" data-gastro-prontuario-tab="'+id+'" onclick="gastroProntuarioAlternarAba(this.dataset.gastroProntuarioTab)" class="shrink-0 rounded-lg border px-3 py-2 text-[11px] font-extrabold transition '+(id==='dados'?'border-[#123C32] bg-[#123C32] text-white':'border-slate-200 bg-white text-slate-600 hover:bg-emerald-50')+'">'+nome+'</button>').join('');
                const cabecalho='<header class="sticky top-0 z-30 flex flex-wrap items-start justify-between gap-3 border-b border-slate-200 bg-white/95 p-4 shadow-sm backdrop-blur sm:p-5"><div><p class="text-[10px] font-extrabold uppercase tracking-[.16em] text-emerald-800">Prontuário gastroenterológico</p><h3 class="mt-1 text-lg font-extrabold text-slate-900">'+escaparHtml(p.nome_paciente)+'</h3><p class="mt-1 text-xs text-slate-500">Prontuário CPAM #'+escaparHtml(String(p.codigo_paciente||'—'))+' · CPF '+escaparHtml(p.cpf||'—')+'</p></div><div class="flex shrink-0 flex-wrap gap-2"><button id="gastroBtnImprimirProntuario" type="button" onclick="gastroImprimirProntuario()" class="inline-flex min-h-10 items-center justify-center gap-2 rounded-lg bg-[#123C32] px-3 py-2 text-xs font-extrabold text-white"><i class="fa-solid fa-print"></i>Imprimir</button><button type="button" onclick="gastroFecharProntuario()" class="inline-flex min-h-10 items-center justify-center rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-bold text-slate-600"><i class="fa-solid fa-arrow-left mr-1"></i>Voltar</button></div></header>';
                const navegacao='<nav role="tablist" aria-label="Seções do prontuário" class="sticky top-[88px] z-20 flex gap-2 overflow-x-auto border-b border-slate-200 bg-slate-50 p-3">'+abas+'</nav>';
                const dados='<section data-gastro-prontuario-pane="dados" class="space-y-4 p-4"><div class="grid grid-cols-2 gap-3 sm:grid-cols-4">'+[['Nascimento',gastroFormatarData(p.data_nascimento)],['Cartão SUS',p.cns||'—'],['Nome da mãe',p.nome_mae||'—'],['Telefone',p.telefone||'—'],['Município',p.municipio||'—']].map(x=>'<div class="rounded-lg border border-slate-100 bg-slate-50 p-3"><span class="text-[9px] font-bold uppercase text-slate-500">'+x[0]+'</span><strong class="mt-1 block break-words text-xs text-slate-800">'+escaparHtml(x[1])+'</strong></div>').join('')+'</div><section><div class="mb-3 flex items-center justify-between gap-3"><h4 class="text-sm font-extrabold text-slate-900"><i class="fa-solid fa-calendar-check mr-2 text-emerald-700"></i>Histórico de exames regulados</h4><span class="whitespace-nowrap text-[10px] font-semibold text-slate-500">'+listaExames.length+' registro(s)</span></div>'+(listaExames.length?'<div class="w-full overflow-x-auto rounded-xl border border-slate-200"><table class="w-full min-w-[760px] border-collapse text-left"><thead class="bg-slate-50"><tr><th class="whitespace-nowrap px-3 py-2.5 text-[9px] font-extrabold uppercase tracking-wide text-slate-500">Nº</th><th class="px-3 py-2.5 text-[9px] font-extrabold uppercase tracking-wide text-slate-500">Exame / procedimento</th><th class="whitespace-nowrap px-3 py-2.5 text-[9px] font-extrabold uppercase tracking-wide text-slate-500">Data</th><th class="px-3 py-2.5 text-[9px] font-extrabold uppercase tracking-wide text-slate-500">Médico</th><th class="whitespace-nowrap px-3 py-2.5 text-[9px] font-extrabold uppercase tracking-wide text-slate-500">Situação</th></tr></thead><tbody>'+listaExames.map((a,index)=>{const st=gastroStatusInfo(a.situacao);return '<tr class="border-b border-slate-100 last:border-0 hover:bg-slate-50/70"><td class="whitespace-nowrap px-3 py-2 text-[11px] font-bold text-slate-400">'+(index+1)+'</td><td class="min-w-[220px] px-3 py-2 text-xs font-extrabold leading-tight text-slate-800">'+escaparHtml(a.procedimento_nome||'Exame não informado')+'</td><td class="whitespace-nowrap px-3 py-2 text-[11px] font-extrabold text-slate-800">'+gastroFormatarData(a.data_prevista)+'</td><td class="min-w-[220px] px-3 py-2 text-[11px] leading-tight text-slate-700">'+escaparHtml(a.medico_nome||'Médico não informado')+(a.medico_crm?' · CRM '+escaparHtml(a.medico_crm):'')+'</td><td class="whitespace-nowrap px-3 py-2"><span class="inline-flex rounded-full border px-2.5 py-1 text-[10px] font-bold '+st[1]+'">'+escaparHtml(st[0])+'</span></td></tr>';}).join('')+'</tbody></table></div>':'<p class="rounded-xl border border-dashed border-slate-200 bg-slate-50 p-4 text-xs text-slate-500">Nenhum exame regulado encontrado.</p>')+'</section></section>';
                const panes=menu.slice(1).map(([id,nome])=>id==='laudo_apac'?'<section id="cpamProntuarioPaneApac" data-gastro-prontuario-pane="laudo_apac" class="hidden space-y-3 p-4"><div><p class="text-[10px] font-extrabold uppercase tracking-wide text-emerald-800">Prontuário · Laudo APAC</p><h4 class="mt-1 text-base font-extrabold text-slate-900">Laudo APAC</h4><p class="mt-1 text-xs text-slate-500">Formulário APAC e histórico de documentos do paciente.</p></div><div id="cpamApacConteudo"><div class="rounded-xl border border-slate-200 bg-slate-50 p-4 text-center text-xs text-slate-500">Selecione a aba para carregar os laudos APAC.</div></div></section>':'<section data-gastro-prontuario-pane="'+id+'" class="hidden space-y-3 p-4"><div><p class="text-[10px] font-extrabold uppercase tracking-wide text-emerald-800">Prontuário · '+nome+'</p><h4 class="mt-1 text-base font-extrabold text-slate-900">'+nome+'</h4></div>'+gastroRenderizarDocumentosProntuario(id,docs,adendos)+(id==='laudo'&&listaHistorica.length?'<div class="mt-5"><h5 class="mb-3 text-xs font-extrabold uppercase tracking-wide text-slate-600">Laudos históricos importados · '+listaHistorica.length+'</h5><div class="space-y-2">'+listaHistorica.map(gastroRenderizarLaudoHistorico).join('')+'</div></div>':'')+'</section>').join('');
                painel.innerHTML=cabecalho+navegacao+dados+panes;
                painel.scrollIntoView({behavior:'smooth',block:'start'});
            }catch(error){console.error(error);painel.innerHTML='<div class="p-6 text-sm font-semibold text-rose-700">Não foi possível abrir o prontuário: '+escaparHtml(error.message||'erro inesperado')+'</div>';}
        }
        function gastroAbrirProntuario(pacienteId){
            if(!pacienteId)return;
            document.getElementById('secGastro')?.classList.add('hidden');
            void abrirProntuarioUnico(pacienteId,true).catch(error=>{
                console.error('Falha ao abrir o prontuário pela Gastro:',error);
                exibirToast(mensagemErroAmigavel(error,'Não foi possível abrir o prontuário deste paciente.'),'erro');
            });
        }
        function gastroFecharProntuario(){
            definirRota('/gastroenterologia/pacientes',true);
            navegarSistema('gastroPacientes',false);
        }
        let cpamApacLoaderDireto=null;
        async function gastroCarregarModuloApacDireto(){
            if(typeof window.cpamLaudoApacAbrir==='function')return;
            if(cpamApacLoaderDireto)return cpamApacLoaderDireto;
            cpamApacLoaderDireto=(async()=>{
                const css=document.querySelector('link[data-cpam-apac-direto]');
                if(!css)await new Promise((resolve,reject)=>{const link=document.createElement('link');link.rel='stylesheet';link.href='/laudo-apac.css?v=20261222-prontuario-4';link.dataset.cpamApacDireto='1';const timer=setTimeout(()=>reject(new Error('O carregamento do estilo APAC excedeu 10 segundos.')),10000);link.onload=()=>{clearTimeout(timer);resolve()};link.onerror=()=>{clearTimeout(timer);link.remove();reject(new Error('Falha ao carregar o estilo APAC.'))};document.head.appendChild(link);});
                if(typeof window.cpamLaudoApacAbrir==='function')return;
                document.querySelectorAll('script[src*="/laudo-apac.js"]').forEach(s=>s.remove());
                await new Promise((resolve,reject)=>{
                    const script=document.createElement('script');script.src='/laudo-apac.js?v=20261222-prontuario-4';script.async=true;
                    const timer=setTimeout(()=>{script.remove();reject(new Error('O carregamento do módulo APAC excedeu 12 segundos.'));},12000);
                    script.onload=()=>{clearTimeout(timer);if(typeof window.cpamLaudoApacAbrir==='function')resolve();else reject(new Error('O arquivo APAC carregou, mas a função de abertura não foi registrada.'));};
                    script.onerror=()=>{clearTimeout(timer);reject(new Error('Não foi possível carregar laudo-apac.js.'));};
                    document.body.appendChild(script);
                });
            })().catch(error=>{cpamApacLoaderDireto=null;throw error;});
            return cpamApacLoaderDireto;
        }
        function gastroProntuarioAlternarAba(tipo){
            const raiz=document.getElementById('gastroProntuarioPaciente');if(!raiz)return;
            raiz.querySelectorAll('[data-gastro-prontuario-pane]').forEach(p=>p.classList.toggle('hidden',p.getAttribute('data-gastro-prontuario-pane')!==tipo));
            raiz.querySelectorAll('[data-gastro-prontuario-tab]').forEach(b=>{
                const ativo=b.getAttribute('data-gastro-prontuario-tab')===tipo;
                b.classList.toggle('bg-[#123C32]',ativo);b.classList.toggle('text-white',ativo);
                b.classList.toggle('border-[#123C32]',ativo);b.classList.toggle('bg-white',!ativo);
                b.classList.toggle('text-slate-600',!ativo);b.classList.toggle('border-slate-200',!ativo);
                b.setAttribute('aria-selected',ativo?'true':'false');
            });
            if(tipo==='laudo_apac'){
                const pane=document.getElementById('cpamProntuarioPaneApac'),conteudo=document.getElementById('cpamApacConteudo');
                if(pane&&conteudo&&pane.dataset.apacInicializado!=='sim'&&pane.dataset.apacInicializado!=='carregando'){
                    pane.dataset.apacInicializado='carregando';
                    (async()=>{
                        try{
                            if(!window.cpamApacPacienteAtual?.id)throw new Error('O prontuário não disponibilizou os dados do paciente para o Laudo APAC. Feche e abra o prontuário novamente.');
                            await gastroCarregarModuloApacDireto();
                            const abertura=window.cpamLaudoApacAbrir();
                            await Promise.race([abertura,new Promise((_,reject)=>setTimeout(()=>reject(new Error('O Laudo APAC demorou demais para responder. Tente novamente.')),20000))]);
                            if(conteudo.querySelector('.cpam-aih-loading'))throw new Error('A consulta dos laudos não foi concluída. Tente novamente.');
                            pane.dataset.apacInicializado=conteudo.querySelector('.cpam-aih-error')?'erro':'sim';
                        }catch(error){
                            console.error('Falha ao abrir Laudo APAC no prontuário:',error);pane.dataset.apacInicializado='erro';
                            conteudo.innerHTML='<div class="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800"><strong>Não foi possível abrir o Laudo APAC.</strong><p class="mt-1 text-xs">'+escaparHtml(error?.message||'Falha ao inicializar o módulo.')+'</p><button type="button" class="mt-3 rounded-lg border border-rose-300 bg-white px-3 py-2 text-xs font-bold" onclick="this.closest(\'section\').dataset.apacInicializado=\'\';gastroProntuarioAlternarAba(\'laudo_apac\')">Tentar novamente</button></div>';
                        }
                    })();
                }
            }
        }
        async function gastroImprimirDocumentoSalvo(documentoId,janela=null){
            if(!gastroPacienteProntuarioAtual){exibirToast('Abra o prontuário antes de imprimir o laudo.','erro');return;}
            const w=janela||window.open('','_blank');if(!w||w.closed){exibirToast('Permita a abertura de janelas para visualizar a impressão.','erro');return;}
            w.document.open();w.document.write('<!doctype html><html lang="pt-BR"><body style="font:14px Arial;padding:24px">Preparando laudo...</body></html>');w.document.close();
            try{
                const [pr,dr]=await Promise.all([
                    supabaseClient.from('pacientes').select('id,nome_paciente,codigo_paciente,cpf,cns,data_nascimento,nome_mae,telefone,municipio').eq('id',gastroPacienteProntuarioAtual).single(),
                    supabaseClient.from('gastro_documentos').select('id,atendimento_id,paciente_id,tipo,titulo,conteudo,status,versao,criado_em,atualizado_em,atualizado_por,assinado_em,assinado_por').eq('id',documentoId).eq('paciente_id',gastroPacienteProntuarioAtual).single()
                ]);
                if(pr.error)throw pr.error;if(dr.error)throw dr.error;
                const p=pr.data,d=dr.data,c=d.conteudo&&typeof d.conteudo==='object'?d.conteudo:{};
                const ar=await supabaseClient.from('gastro_agendamentos').select('procedimento_nome,data_prevista,medico_nome,medico_crm').eq('id',d.atendimento_id).maybeSingle();
                if(ar.error)throw ar.error;
                const a=ar.data||{},esc=v=>escaparHtml(String(v??'').trim()||'Não informado'),dt=v=>v?gastroFormatarData(v):'Não informado';
                const nomeExame=a.procedimento_nome||d.titulo||'Exame gastroenterológico';
                const safe=v=>escaparHtml(String(v??'').trim()||'Não informado');
                const rich=v=>String(v||'').trim()?gastroSanitizarRichHTML(String(v)):'';
                const line=v=>safe(v).replaceAll('\n','<br>');
                const sec=(title,body)=>body?'<section class="bloco"><h2>'+title+'</h2><div>'+body+'</div></section>':'';
                const dataExame=c.data_exame||a.data_prevista||'';
                const idadeNaData=(nasc,ref)=>{
                    const lerData=v=>{
                        if(!v)return null;
                        const t=String(v).trim();
                        let partes;
                        if(/^\d{2}\/\d{2}\/\d{4}$/.test(t)){const [dia,mes,ano]=t.split('/').map(Number);partes=[ano,mes,dia];}
                        else if(/^\d{4}-\d{2}-\d{2}/.test(t)){partes=t.slice(0,10).split('-').map(Number);}
                        else return null;
                        const [ano,mes,dia]=partes;
                        if(!ano||mes<1||mes>12||dia<1||dia>31)return null;
                        const data=new Date(Date.UTC(ano,mes-1,dia));
                        return data.getUTCFullYear()===ano&&data.getUTCMonth()===mes-1&&data.getUTCDate()===dia?{ano,mes,dia}:null;
                    };
                    const n=lerData(nasc),r=lerData(ref);
                    if(!n||!r)return 'Não informada';
                    if(Date.UTC(n.ano,n.mes-1,n.dia)>Date.UTC(r.ano,r.mes-1,r.dia))return 'Não informada';
                    let anos=r.ano-n.ano,meses=r.mes-n.mes;
                    if(r.dia<n.dia)meses--;
                    if(meses<0){anos--;meses+=12;}
                    return anos+' anos e '+meses+' meses';
                };
                const audit=c._auditoria_edicao||null,versao=Number(d.versao)||1;
                const blocoVersao='<div class="auditoria"><strong>VERSÃO '+versao+(audit?' · EDITADA':' · ORIGINAL')+'</strong>'+(audit?'<span>Esta versão foi editada por <b>'+safe(audit.editado_por)+'</b> em <b>'+safe(new Date(audit.editado_em).toLocaleString('pt-BR'))+'</b>. A versão anterior permanece preservada no prontuário.</span>':'<span>Documento original registrado em '+safe(dt(d.criado_em))+'.</span>')+'</div>';
                const indicacao=sec('INDICAÇÃO CLÍNICA',rich(c.indicacao_clinica||c.indicacao)||((a.medico_solicitante||'')?'<p><strong>Médico Solicitante:</strong> '+safe(a.medico_solicitante)+'</p>':''));
                const camposAnalise=c.campos_laudo&&typeof c.campos_laudo==='object'?c.campos_laudo:{};
                const rotulosAnalise={sedacao:'Considerações Gerais',qualidade_exame:'Qualidade do exame',esofago:'Esôfago',estomago:'Estômago',duodeno:'Duodeno',biopsias:'Biópsias',urease:'Teste da Urease',outros_procedimentos:'Outros procedimentos / intercorrências',inspecao_anal:'Inspeção anal',esfincter:'Esfíncter',preparo:'Preparo intestinal',progressao:'Progressão do aparelho',ceco:'Ceco',ileoterminal:'Íleo terminal',colon_direito:'Cólon direito',colon_transverso:'Cólon transverso',colon_esquerdo:'Cólon esquerdo',sigmoide:'Sigmoide',reto_anal:'Reto e canal anal',biopsias:'Biópsias',intervencoes:'Intervenções / intercorrências'};
                let analiseHtml='';
                const analiseUnica=camposAnalise.analise||c.analise||c.laudo;
                if(analiseUnica)analiseHtml+=rich(analiseUnica);
                else{
                    const fonte=Object.keys(camposAnalise).length?camposAnalise:c;
                    for(const [k,v] of Object.entries(fonte)){
                        if(!v||['indicacao_clinica','impressao_diagnostica','conclusao','observacao','observacoes','data_exame','medico_nome','medico_crm','medico_rqe','medico_especialidade','_auditoria_edicao','urease'].includes(k))continue;
                        const label=rotulosAnalise[k]||k.replace(/_/g,' ').replace(/^./,x=>x.toUpperCase());
                        analiseHtml+='<p><strong>'+safe(label)+':</strong> '+(typeof v==='string'&&v.includes('<')?rich(v):line(v))+'</p>';
                    }
                }
                const analise=sec('ANÁLISE',analiseHtml);
                const impressaoValor=c.impressao_diagnostica||c.conclusao||camposAnalise.conclusao||'';
                const impressaoHtml=String(impressaoValor||'').includes('<')?rich(impressaoValor):String(impressaoValor||'').split(/\n|;/).map(x=>x.trim()).filter(Boolean).map((x,i)=>'<p><strong>'+( /^\d+\s*[-.)]/.test(x)?safe(x):(i+1)+'- '+safe(x))+'</strong></p>').join('');
                const impressao=sec('IMPRESSÃO DIAGNÓSTICA',impressaoHtml);
                const cid10Impressao=c.cid10_codigo&&c.cid10_descricao?sec('CID-10',safe(c.cid10_codigo+' — '+c.cid10_descricao)):'';
                const ureaseTexto=String(c.urease||camposAnalise.urease||'').normalize('NFD').replace(/[\\u0300-\\u036f]/g,'').toLowerCase();
                const urease=sec('TESTE DA UREASE','<div class="urease"><span>('+(/positiv/.test(ureaseTexto)?'X':'&nbsp;')+') Positivo</span><span>('+(/negativ/.test(ureaseTexto)?'X':'&nbsp;')+') Negativo</span></div>');
                const observacao=sec('OBSERVAÇÃO',rich(c.observacao||c.observacoes));
                const conteudo=indicacao+analise+impressao+cid10Impressao+urease+observacao;
                const html='<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>'+esc(nomeExame)+'</title><style> @page{size:A4 portrait;margin:10mm 12mm} *{box-sizing:border-box} html,body{margin:0;padding:0;color:#1d302c;font-family:Arial,"Segoe UI",sans-serif} body{font-size:9pt;line-height:1.32;-webkit-print-color-adjust:exact;print-color-adjust:exact} .folha{width:100%;max-width:190mm;margin:0 auto} .acoes{display:flex;justify-content:flex-end;margin:0 0 5mm} .acoes button{border:0;border-radius:6px;background:#145447;color:#fff;padding:8px 13px;font-size:10pt;font-weight:700;cursor:pointer} .topo{display:grid;grid-template-columns:22mm 1fr 22mm;gap:3mm;align-items:center;padding:0 0 2.5mm;border-bottom:1px solid #cbd8d2} .logo{display:block;width:21mm;height:17mm;object-fit:contain} .instituicao{text-align:left;line-height:1.25;color:#183f36} .instituicao strong{display:block;font-size:10pt;letter-spacing:.12px} .instituicao span{display:block;margin-top:1px;font-size:7.2pt} .sus{display:flex;align-items:center;justify-content:flex-end} .sus img{display:block;width:21mm;max-height:16mm;object-fit:contain} .auditoria{margin:5mm 0 0;padding:1.5mm 0 0;border:0;border-top:1px solid #e5e7eb;background:transparent;color:#64748b;font-size:6.5pt;line-height:1.25}.auditoria strong,.auditoria span{display:inline}.auditoria strong{margin-right:2mm;color:#64748b;font-weight:600}.titulo{margin:3mm 0 2.5mm;padding:0 0 2mm;border:0;border-bottom:1px solid #dce6e1;background:#fff;color:#174b3e;text-align:left;font-size:12pt;font-weight:800;line-height:1.2;letter-spacing:.2px;text-transform:uppercase} .identificacao{display:block;margin:0 0 3mm;padding:2.5mm 3mm;border:1px solid #dce6e1;border-radius:2mm;background:#fff}.linha-dados{display:grid;gap:1.8mm 3mm;margin-top:1.5mm}.linha-dados.tres{grid-template-columns:repeat(3,minmax(0,1fr))}.linha-dados.duas{grid-template-columns:repeat(2,minmax(0,1fr))} .dado{min-width:0;line-height:1.18;overflow-wrap:anywhere} .dado.paciente{grid-column:1/-1} .dado.mae{margin-top:1.5mm} .dado small{display:block;margin-bottom:1px;color:#64756e;font-size:6.3pt;font-weight:800;letter-spacing:.35px;text-transform:uppercase} .dado strong{display:block;color:#203b33;font-size:8pt;font-weight:700} .bloco{margin:2.7mm 0;break-inside:avoid;page-break-inside:avoid} .bloco h2{margin:0 0 1.2mm;padding:0 0 .8mm;border-bottom:1px solid #dce6e1;color:#205b49;font-size:8pt;font-weight:800;letter-spacing:.35px;text-transform:uppercase} .bloco>div{font-size:8.7pt;line-height:1.38;overflow-wrap:anywhere} .bloco p{margin:0 0 1mm} .assinatura{width:72mm;margin:9mm auto 2mm;text-align:center;break-inside:avoid;page-break-inside:avoid;line-height:1.25} .assinatura .linha{border-top:1px solid #64756e;margin-bottom:1.5mm} .assinatura strong,.assinatura span{display:block;font-size:8pt} .rodape{position:relative;margin-top:3mm;padding-top:1.5mm;border-top:1px solid #dce6e1;text-align:center;color:#687970;font-size:6.5pt}.urease{display:flex;gap:8mm;font-size:8.5pt} @media screen{body{padding:10mm;background:#eef2ef}.folha{max-width:190mm;min-height:277mm;padding:8mm 10mm;background:#fff;box-shadow:0 2px 16px #193b2b18}} @media print{.acoes{display:none!important}html,body{width:100%;background:#fff}.folha{max-width:none;margin:0;padding:0;box-shadow:none}.topo,.titulo,.identificacao,.bloco,.assinatura{break-inside:avoid;page-break-inside:avoid}a{color:inherit;text-decoration:none}} </style></head><body><main class="folha"> <div class="acoes"><button type="button" onclick="window.print()">Imprimir / Salvar em PDF</button></div> <header class="topo"><img class="logo" src="'+location.origin+'/LOGO-CPAM.svg" alt="Complexo Pediátrico Arlinda Marques"><div class="instituicao"><strong>COMPLEXO PEDIÁTRICO ARLINDA MARQUES</strong><span>Secretaria de Estado da Saúde da Paraíba</span><span>Hospital Infantil Arlinda Marques</span><span>Serviço Especializado em Gastroenterologia Pediátrica</span></div><div class="sus"><img src="'+location.origin+'/SUS.png" alt="Sistema Único de Saúde"></div></header> <h1 class="titulo">'+esc(nomeExame.toUpperCase())+'</h1> <section class="identificacao"><div class="dado paciente"><small>Paciente</small><strong>'+esc(p.nome_paciente)+'</strong></div><div class="linha-dados tres"><div class="dado"><small>Data do Exame</small><strong>'+dt(dataExame)+'</strong></div><div class="dado"><small>Prontuário Nº</small><strong>'+safe(p.codigo_paciente)+'</strong></div><div class="dado"><small>CNS</small><strong>'+safe(p.cns)+'</strong></div></div><div class="linha-dados duas"><div class="dado"><small>Data de Nascimento</small><strong>'+dt(p.data_nascimento)+'</strong></div><div class="dado"><small>Idade</small><strong>'+safe(idadeNaData(p.data_nascimento,dataExame))+'</strong></div></div><div class="dado mae"><small>Nome da Mãe</small><strong>'+safe(p.nome_mae)+'</strong></div></section> '+conteudo+' <section class="assinatura"><div class="linha"></div><strong><i>'+safe(c.medico_nome||a.medico_nome)+'</i></strong><span><i>'+safe(c.medico_especialidade||'Gastroenterologia Pediátrica')+'</i></span><span><i>CRM '+safe(c.medico_crm||a.medico_crm)+' · RQE '+safe(c.medico_rqe)+'</i></span></section> <footer class="rodape">Complexo Pediátrico Arlinda Marques · Gastroenterologia Pediátrica · '+(d.status==='finalizado'?'Documento finalizado':'Cópia de documento em rascunho')+'</footer> '+blocoVersao+' </main></body></html>';
                w.document.open();w.document.write(html);w.document.close();
            }catch(error){console.error('Falha ao imprimir documento gastro:',error);try{w.close();}catch(_){}exibirToast(mensagemErroAmigavel(error,'Não foi possível preparar o laudo para impressão.'),'erro');}
        }
        function gastroRenderizarDocumentosProntuario(tipo,docs,adendos){
            const itens=docs.filter(d=>d.tipo===tipo);
            if(!itens.length)return '<div class="rounded-xl border border-dashed border-slate-200 bg-slate-50/70 p-6 text-center"><i class="fa-regular fa-folder-open text-2xl text-slate-300"></i><p class="mt-2 text-xs font-semibold text-slate-600">Nenhum '+escaparHtml(gastroTipoDocumento(tipo).toLowerCase())+' registrado.</p><p class="mt-1 text-[10px] text-slate-400">Os documentos deste tipo aparecerão aqui quando forem elaborados.</p></div>';
            return '<div class="space-y-3">'+itens.map(d=>{
                const ads=adendos.filter(a=>a.documento_id===d.id),auditoria=d.conteudo?._auditoria_edicao||null;
                const imprimir=tipo==='laudo'?'<button type="button" onclick="event.preventDefault();event.stopPropagation();gastroImprimirDocumentoSalvo(&quot;'+escaparHtml(d.id)+'&quot;)" class="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-[10px] font-extrabold text-emerald-900 hover:bg-emerald-100"><i class="fa-solid fa-print"></i>Imprimir</button>':'';
                return '<details class="rounded-xl border border-slate-200 bg-white p-3"><summary class="cursor-pointer list-none"><div class="flex flex-wrap items-center justify-between gap-2"><strong class="text-xs text-slate-800">'+escaparHtml(d.titulo||gastroTipoDocumento(d.tipo))+'</strong><div class="flex items-center gap-2">'+imprimir+'<span class="rounded-full border px-2 py-1 text-[9px] font-bold '+(d.status==='finalizado'?'border-emerald-200 bg-emerald-50 text-emerald-800':'border-amber-200 bg-amber-50 text-amber-800')+'">'+(d.status==='finalizado'?'Finalizado':'Rascunho')+'</span></div></div><p class="mt-1 text-[10px] text-slate-500">'+gastroFormatarData(d.criado_em)+' · Versão '+(Number(d.versao)||1)+(auditoria?' · Editada por '+escaparHtml(auditoria.editado_por)+' em '+gastroFormatarData(auditoria.editado_em):' · Original')+' · '+ads.length+' adendo(s)</p></summary>'+gastroResumoConteudo(d.conteudo)+(ads.length?'<div class="mt-3 border-t border-slate-100 pt-3"><p class="text-[10px] font-bold uppercase text-slate-500">Adendos</p>'+ads.map(a=>'<div class="mt-2 rounded-lg border border-amber-100 bg-amber-50/60 p-2"><p class="text-xs text-slate-700">'+escaparHtml(a.texto)+'</p><p class="mt-1 text-[10px] text-slate-500">Justificativa: '+escaparHtml(a.justificativa)+' · '+gastroFormatarData(a.criado_em)+'</p></div>').join('')+'</div>':'')+'</details>';
            }).join('')+'</div>';
        }
        let gastroLaudoAtual=null,gastroLaudoDocumento=null;
        const gastroModelosLaudo={
          eda:{titulo:'Endoscopia digestiva alta',campos:[['sedacao','Sedação / anestesia','Exame realizado sob sedação venosa e anestesia tópica com Xilocaína geléia, sob acompanhamento anestésico.'],['esofago','Esôfago','Mucosa de aspecto habitual, sem alterações endoscópicas significativas.'],['estomago','Estômago','Mucosa gástrica de aspecto habitual.'],['duodeno','Duodeno','Bulbo e segunda porção duodenal com aspecto habitual.'],['biopsias','Biópsias / materiais coletados','Biópsias de esôfago (proximal, médio e distal), estômago (antro e corpo) e duodeno (bulbo e segunda porção).'],['urease','Teste de urease',''],['outros_procedimentos','Outros procedimentos / intercorrências','']],impressao:'1- Esôfago Normal; 2- Estômago Normal; 3- Duodeno Normal'},
          colonoscopia:{titulo:'Colonoscopia',campos:[['sedacao','Sedação / anestesia','Exame realizado em decúbito lateral esquerdo sob sedação venosa e anestesia tópica com Xilocaína geléia, sob acompanhamento anestésico.'],['inspecao_anal','Inspeção anal','Inspeção anal sem alterações.'],['esfincter','Esfíncter anal','Esfíncter normotônico.'],['preparo','Preparo intestinal','Preparo intestinal adequado.'],['progressao','Progressão do exame','Exame progredido até o íleo terminal.'],['ileoterminal','Íleo terminal','Mucosa e padrão vascular preservados.'],['colon_direito','Cólon direito','Mucosa e padrão vascular preservados.'],['colon_transverso','Cólon transverso','Mucosa e padrão vascular preservados.'],['colon_esquerdo','Cólon esquerdo','Mucosa e padrão vascular preservados.'],['reto','Reto','Mucosa e padrão vascular preservados.'],['linha_pectinea','Linha pectínea','Linha pectínea sem alterações.'],['achados_adicionais','Achados adicionais','Ausência de divertículos, pólipos ou lesões vegetantes.'],['biopsias','Biópsias / materiais coletados','Biópsias de íleo terminal, cólon direito, transverso, esquerdo e reto.'],['limitacoes','Limitações do exame','A colonoscopia apresenta limitações para avaliação detalhada do canal anal.']],impressao:'COLONOSCOPIA TOTAL NORMAL'},
          retossigmoidoscopia:{titulo:'Retossigmoidoscopia',campos:[['sedacao','Sedação / anestesia','Exame realizado em decúbito lateral esquerdo sob sedação venosa e anestesia tópica com Xilocaína geléia, sob acompanhamento anestésico.'],['inspecao_anal','Inspeção anal','Inspeção anal sem alterações.'],['esfincter','Esfíncter anal','Esfíncter normotônico.'],['preparo','Preparo intestinal','Preparo intestinal adequado.'],['progressao','Progressão do exame','Exame progredido até o sigmoide.'],['sigmoide','Sigmoide','Mucosa e padrão vascular preservados.'],['reto','Reto','Mucosa e padrão vascular preservados.'],['achados_adicionais','Achados adicionais','Ausência de divertículos, pólipos ou lesões vegetantes.'],['biopsias','Biópsias / materiais coletados','Biópsias de sigmoide e reto.'],['limitacoes','Limitações do exame','A retossigmoidoscopia apresenta limitações para avaliação detalhada do canal anal.']],impressao:'COLONOSCOPIA TOTAL NORMAL'},
          enema:{titulo:'Enema opaco',campos:[['descricao_exame','Descrição do exame','TESTANDO ENEMA OPACO LAUDO']],impressao:'TESTE ENEMA OPACO IMP DIAG'},
          gastrostomia:{titulo:'Gastrostomia endoscópica',campos:[['sedacao','Sedação / anestesia','Exame realizado sob sedação venosa e anestesia tópica com Xilocaína geléia, sob acompanhamento anestésico.'],['esofago','Esôfago','Mucosa de aspecto habitual, sem alterações endoscópicas significativas.'],['estomago','Estômago','Mucosa gástrica de aspecto habitual.'],['duodeno','Duodeno','Bulbo e segunda porção duodenal com aspecto habitual.'],['biopsias','Biópsias / materiais coletados','Biópsias de esôfago (proximal, médio e distal), estômago (antro e corpo) e duodeno (bulbo e segunda porção).'],['procedimento','Descrição da gastrostomia','']],impressao:'1- Esôfago Normal; 2- Estômago Normal; 3- Duodeno Normal'}
        };
        function gastroIdentificarModeloLaudo(nome){const n=String(nome||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toUpperCase();if(/ENEMA/.test(n))return 'enema';if(/GASTRO(STOMIA|TOMIA)/.test(n))return 'gastrostomia';if(/RETOSSIGMO/.test(n))return 'retossigmoidoscopia';if(/COLONOSCOP/.test(n))return 'colonoscopia';return 'eda';}
        function gastroSanitizarRichHTML(html){const d=new DOMParser().parseFromString(String(html||''),'text/html'),ok=new Set(['B','STRONG','I','EM','U','BR','P','DIV','UL','OL','LI','SPAN']);const walk=n=>[...n.childNodes].forEach(x=>{if(x.nodeType===8){x.remove();return;}if(x.nodeType!==1)return;if(!ok.has(x.tagName)){x.replaceWith(...x.childNodes);return;}[...x.attributes].forEach(a=>x.removeAttribute(a.name));walk(x);});walk(d.body);return d.body.innerHTML;}
        function gastroAplicarNegrito(id,botao){const e=document.getElementById(id);if(!e||e.getAttribute('contenteditable')!=='true'||!botao)return;e.focus();const estavaAtivo=botao.getAttribute('aria-pressed')==='true';document.execCommand('bold',false,null);const ativo=!estavaAtivo;botao.classList.toggle('is-active',ativo);botao.setAttribute('aria-pressed',String(ativo));}
        function gastroEditorCampoHTML(id,label,valor,finalizado){return '<section class="rounded-xl border border-slate-200 bg-white p-3"><div class="mb-2 flex items-center justify-between gap-2"><label class="text-xs font-extrabold text-slate-700">'+label+'</label>'+(!finalizado?'<button type="button" aria-pressed="false" onclick="gastroAplicarNegrito(\'gastroLaudo_'+id+'\',this)" class="gastro-laudo-negrito rounded-lg border border-slate-300 bg-slate-50 px-3 py-1.5 text-xs font-extrabold transition-colors">B · Negrito</button>':'')+'</div><div id="gastroLaudo_'+id+'" data-laudo-campo="'+id+'" contenteditable="'+(!finalizado)+'" class="min-h-[70px] whitespace-pre-wrap rounded-lg border border-slate-200 bg-slate-50/60 px-3 py-2.5 text-sm leading-relaxed outline-none focus:border-emerald-600">'+gastroSanitizarRichHTML(valor||'')+'</div></section>';}
        function gastroLaudoLerConteudo(){const analise=gastroSanitizarRichHTML(document.getElementById('gastroLaudo_analise')?.innerHTML||'').trim();return {indicacao_clinica:document.getElementById('gastroLaudo_indicacao')?.value.trim()||'',campos_laudo:{analise},laudo:analise,impressao_diagnostica:gastroSanitizarRichHTML(document.getElementById('gastroLaudo_impressao')?.innerHTML||'').trim(),observacao:gastroSanitizarRichHTML(document.getElementById('gastroLaudo_observacao')?.innerHTML||'').trim(),data_exame:document.getElementById('gastroLaudo_data')?.value||'',medico_nome:gastroLaudoAtual?.medico_nome||'',medico_crm:gastroLaudoAtual?.medico_crm||'',...cpamCidCampoLer('gastroLaudoCid10')};}
        function gastroLaudoHTMLImpressao(c){const f=c.campos_laudo||{},analise=f.analise||c.laudo||'';return '<section class="bloco"><h2>ANÁLISE</h2><div class="valor">'+gastroSanitizarRichHTML(analise)+'</div></section>';}
        async function gastroAbrirEditorLaudo(atendimentoId){
          const dataRetorno=document.getElementById('gastroFiltroData')?.value||new URLSearchParams(location.search).get('data')||dataLocalISOAgenda(new Date()),urlLaudo=new URL(location.href);urlLaudo.searchParams.set('laudo',atendimentoId);urlLaudo.searchParams.set('data',dataRetorno);urlLaudo.searchParams.delete('atualizado');history.pushState({tela:'gastro',laudo:atendimentoId},'',urlLaudo);
          document.getElementById('gastroPainelPrincipal')?.classList.add('hidden');document.getElementById('gastroAdminVinculos')?.classList.add('hidden');document.getElementById('gastroFluxoTrabalho')?.classList.add('hidden');
          const painel=document.getElementById('gastroEditorLaudo');if(!painel)return;painel.classList.remove('hidden');painel.innerHTML='<div class="p-6 text-center text-sm text-slate-500"><i class="fa-solid fa-spinner fa-spin mr-2"></i>Carregando laudo...</div>';painel.scrollIntoView({behavior:'smooth',block:'start'});
          try{
            const [ar,dr,origem]=await Promise.all([supabaseClient.from('gastro_agendamentos').select('*').eq('id',atendimentoId).single(),supabaseClient.from('gastro_documentos').select('*').eq('atendimento_id',atendimentoId).eq('tipo','laudo').order('versao',{ascending:false}).order('criado_em',{ascending:false}).limit(1).maybeSingle(),supabaseClient.from('agendamentos_eletivos').select('dados_origem,orientacoes_preparo').eq('id',atendimentoId).single()]);
            if(ar.error)throw ar.error;if(dr.error)throw dr.error;if(origem.error)throw origem.error;
            const a=ar.data,dados=origem.data?.dados_origem||{},po=dados.payload||{};if(!a||['cancelado','nao_compareceu'].includes(a.situacao))throw new Error('Não é possível elaborar laudo para exame cancelado ou paciente ausente.');
            if(perfilAtual?.role!=='administrador'&&a.profissional_responsavel_id!==profissionalGastroAtual)throw new Error('Este exame não está vinculado ao CRM do seu login.');
            gastroLaudoAtual=a;gastroLaudoDocumento=dr.data||null;const finalizado=gastroLaudoDocumento?.status==='finalizado',c=gastroLaudoDocumento?.conteudo||{},m=gastroModelosLaudo[gastroIdentificarModeloLaudo(a.procedimento_nome)];
            const indicacao=dados.indicacao_clinica||po.indicacao_clinica||dados.observacao||po.observacao||c.indicacao_clinica||'',antigos={sedacao:c.sedacao,esofago:c.esofago,estomago:c.estomago,duodeno:c.duodeno,biopsias:c.biopsias,urease:c.urease,qualidade_exame:c.qualidade_exame,inspecao_anal:c.inspecao_anal,esfincter:c.esfincter,preparo:c.preparo,progressao:c.progressao,ileoterminal:c.ileoterminal,colon_direito:c.colon_direito,colon_transverso:c.colon_transverso,colon_esquerdo:c.colon_esquerdo,sigmoide:c.sigmoide,reto:c.reto_anal||c.reto,linha_pectinea:c.linha_pectinea,achados_adicionais:c.achados_adicionais,limitacoes:c.limitacoes,descricao_exame:c.descricao_exame,procedimento:c.procedimento};
            const campos=c.campos_laudo||Object.fromEntries(Object.entries(antigos).filter(([k,v])=>v).map(([k,v])=>[k,String(v).replace(/\n/g,'<br>')]));let analiseInicial=campos.analise||'';if(!analiseInicial){const partes=m.campos.map(([id,label,base])=>{const valor=campos[id]??base;return valor?'<p><strong>'+label+':</strong></p>'+String(valor).replace(/\n/g,'<br>'):'';}).filter(Boolean);analiseInicial=partes.join('');if(!analiseInicial&&c.laudo)analiseInicial=String(c.laudo).replace(/\n/g,'<br>');}const form=gastroEditorCampoHTML('analise','Análise',analiseInicial,finalizado);
            painel.innerHTML='<header class="flex flex-wrap items-start justify-between gap-3 border-b border-slate-200 p-4"><div><p class="text-[10px] font-extrabold uppercase tracking-wider text-emerald-800">Gastroenterologia · Documento clínico</p><h3 class="mt-1 text-lg font-extrabold text-slate-900">'+escaparHtml(a.procedimento_nome||m.titulo)+'</h3><p class="mt-1 text-xs text-slate-600">'+escaparHtml(a.nome_paciente||'Paciente')+' · Prontuário #'+escaparHtml(String(a.codigo_paciente||'—'))+'</p><p class="mt-1 text-[10px] text-slate-500">'+escaparHtml(a.procedimento_nome||'Exame gastroenterológico')+' · '+escaparHtml(a.medico_nome||'Médico não informado')+(a.medico_crm?' · CRM '+escaparHtml(a.medico_crm):'')+'</p></div><div class="flex gap-2"><span class="rounded-full border px-3 py-1.5 text-[10px] font-bold '+(finalizado?'border-emerald-200 bg-emerald-50 text-emerald-800':'border-amber-200 bg-amber-50 text-amber-800')+'">'+(finalizado?'Finalizado · bloqueado':'Rascunho')+'</span><button type="button" onclick="gastroVoltarAgendaGastro()" class="rounded-xl border border-slate-300 px-3 py-2 text-xs font-bold">Fechar</button></div></header><div class="space-y-4 p-4">'+(c._auditoria_edicao?'<div class="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-950"><strong>VERSÃO '+(Number(gastroLaudoDocumento?.versao)||1)+' · EM EDIÇÃO</strong><p class="mt-1">Criada para correção por '+escaparHtml(c._auditoria_edicao.editado_por)+' em '+escaparHtml(new Date(c._auditoria_edicao.editado_em).toLocaleString('pt-BR'))+'. A versão anterior permanece preservada.</p></div>':'')+'<div class="grid grid-cols-1 gap-3 sm:grid-cols-2"><div class="rounded-xl border border-slate-200 bg-slate-50 p-3"><span class="block text-[9px] font-extrabold uppercase tracking-wide text-slate-500">Data prevista</span><strong class="mt-1 block text-xs text-slate-800">'+gastroFormatarData(a.data_prevista)+'</strong></div><div><label class="mb-1 block text-xs font-bold" for="gastroLaudo_data">Data efetiva do exame *</label><input id="gastroLaudo_data" type="date" value="'+escaparHtml(c.data_exame||a.data_prevista||'')+'" '+(finalizado?'disabled':'')+' class="min-h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-xs"></div></div><div><label class="mb-1 block text-xs font-bold" for="gastroLaudo_indicacao">Indicação clínica</label><textarea id="gastroLaudo_indicacao" rows="3" readonly class="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs text-slate-700">'+escaparHtml(c.indicacao_clinica||indicacao||'Indicação clínica não informada no encaminhamento.')+'</textarea></div><div class="space-y-3"><div><h4 class="text-sm font-extrabold text-slate-800">Análise</h4><p class="mt-1 text-[10px] text-slate-500">Registre a descrição do exame em um único campo. Selecione o trecho desejado e use B · Negrito.</p></div>'+form+'</div><section class="rounded-xl border border-slate-200 bg-white p-3"><div class="mb-2 flex items-center justify-between"><label class="text-xs font-extrabold text-slate-700">Impressão diagnóstica *</label>'+(!finalizado?'<button type="button" onclick="gastroAplicarNegrito(\'gastroLaudo_impressao\')" class="rounded-lg border border-slate-300 bg-slate-50 px-3 py-1.5 text-xs font-extrabold">B · Negrito</button>':'')+'</div><div id="gastroLaudo_impressao" contenteditable="'+(!finalizado)+'" class="min-h-[64px] rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm">'+gastroSanitizarRichHTML(c.impressao_diagnostica||c.conclusao||m.impressao)+'</div></section>'+cpamCidCampoHTML('gastroLaudoCid10',c,finalizado)+'<section class="rounded-xl border border-slate-200 bg-white p-3"><div class="mb-2 flex items-center justify-between"><label class="text-xs font-extrabold text-slate-700">Observações</label>'+(!finalizado?'<button type="button" onclick="gastroAplicarNegrito(\'gastroLaudo_observacao\')" class="rounded-lg border border-slate-300 bg-slate-50 px-3 py-1.5 text-xs font-extrabold">B · Negrito</button>':'')+'</div><div id="gastroLaudo_observacao" contenteditable="'+(!finalizado)+'" class="min-h-[55px] rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm">'+gastroSanitizarRichHTML(c.observacao||'')+'</div></section>'+(finalizado?'<div class="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-950"><strong>VERSÃO '+(Number(gastroLaudoDocumento?.versao)||1)+' · FINALIZADA E PRESERVADA</strong><p class="mt-1">Esta versão não pode ser alterada. Para corrigir informações, crie uma nova versão. O histórico anterior será mantido e a nova impressão identificará quem editou e quando.</p><button type="button" onclick="gastroCriarNovaVersaoLaudo()" class="mt-2 rounded-lg bg-[#123C32] px-3 py-2 font-bold text-white">Criar nova versão para editar</button></div>':'')+'<div class="flex flex-wrap justify-end gap-2 border-t border-slate-100 pt-4">'+(finalizado?'<span class="mr-auto self-center text-[10px] text-slate-500">Documento preservado no prontuário.</span>':'<button type="button" onclick="gastroSalvarLaudoGenerico()" class="rounded-xl border border-slate-300 px-4 py-2.5 text-xs font-bold">Salvar rascunho</button><button type="button" onclick="gastroFinalizarLaudoGenerico()" class="rounded-xl bg-[#123C32] px-4 py-2.5 text-xs font-bold text-white">Finalizar laudo</button>')+'<button type="button" onclick="gastroImprimirLaudoGenerico()" class="rounded-xl border border-emerald-200 px-4 py-2.5 text-xs font-bold text-emerald-800"><i class="fa-solid fa-print mr-1"></i>Visualizar / imprimir</button></div></div>';
          }catch(error){painel.innerHTML='<div class="p-5 text-sm font-semibold text-rose-700">'+escaparHtml(error.message||'Falha ao abrir o laudo')+'</div>';}
        }
        async function gastroAuditarVersaoEditada(conteudo){
            const auditoria=conteudo?._auditoria_edicao;
            if(!auditoria)return conteudo;
            const {data:userData}=await supabaseClient.auth.getUser(),uid=userData?.user?.id||usuarioAtual?.id||null;
            let nome=userData?.user?.user_metadata?.full_name||userData?.user?.user_metadata?.name||userData?.user?.email||'';
            if(uid){const pr=await supabaseClient.from('user_profiles').select('full_name,nickname,email').eq('user_id',uid).maybeSingle();if(!pr.error&&pr.data)nome=pr.data.full_name||pr.data.nickname||pr.data.email||nome;}
            return {...conteudo,_auditoria_edicao:{...auditoria,editado_por:nome||auditoria.editado_por||'Usuário autenticado',editado_por_id:uid||auditoria.editado_por_id||null,editado_em:new Date().toISOString()}};
        }
        async function gastroCriarNovaVersaoLaudo(){
            if(!gastroLaudoDocumento||gastroLaudoDocumento.status!=='finalizado'||!gastroLaudoAtual)return;
            const confirmou=await confirmarDialogo({titulo:'Criar nova versão do laudo?',mensagem:'A versão atual permanecerá intacta no prontuário.',detalhes:'Será criada uma cópia editável identificada como nova versão. Ao salvar, o sistema registrará o nome do responsável e a data/hora da edição. A versão anterior continuará disponível para consulta e impressão.',tipo:'atencao',textoConfirmar:'Criar nova versão',textoCancelar:'Cancelar'});
            if(!confirmou)return;
            try{
                const {data:userData}=await supabaseClient.auth.getUser();
                const uid=userData?.user?.id||usuarioAtual?.id||null;
                let nomeEditor=userData?.user?.user_metadata?.full_name||userData?.user?.user_metadata?.name||userData?.user?.email||'';
                if(uid){const pr=await supabaseClient.from('user_profiles').select('full_name,nickname,email').eq('user_id',uid).maybeSingle();if(!pr.error&&pr.data)nomeEditor=pr.data.full_name||pr.data.nickname||pr.data.email||nomeEditor;}
                const agora=new Date().toISOString(),versao=(Number(gastroLaudoDocumento.versao)||1)+1;
                const conteudo={...(gastroLaudoDocumento.conteudo||{}),_auditoria_edicao:{versao_anterior:Number(gastroLaudoDocumento.versao)||1,editado_por:nomeEditor||'Usuário autenticado',editado_por_id:uid,editado_em:agora}};
                const r=await supabaseClient.from('gastro_documentos').insert({atendimento_id:gastroLaudoDocumento.atendimento_id,paciente_id:gastroLaudoDocumento.paciente_id,tipo:'laudo',titulo:gastroLaudoDocumento.titulo,conteudo,status:'rascunho',versao,criado_por:uid,atualizado_por:uid}).select().single();
                if(r.error)throw r.error;
                exibirToast('Nova versão criada. A versão anterior foi preservada.','sucesso');
                await gastroAbrirEditorLaudo(gastroLaudoAtual.id);
            }catch(error){console.error(error);exibirToast(mensagemErroAmigavel(error,'Não foi possível criar a nova versão do laudo.'),'erro');}
        }
        async function gastroSalvarLaudoGenerico(retornarAgenda=true){
            if(!gastroLaudoAtual)return null;
            const conteudo=gastroLaudoLerConteudo();
            if(!conteudo.data_exame||!Object.values(conteudo.campos_laudo||{}).some(v=>String(v||'').replace(/<[^>]*>/g,'').trim())||!String(conteudo.impressao_diagnostica||'').replace(/<[^>]*>/g,'').trim()){exibirToast('Preencha a data do exame, registre os achados observados e informe a impressão diagnóstica.','erro');return null;}
            const conteudoPreservado=await gastroAuditarVersaoEditada({...(gastroLaudoDocumento?.conteudo||{}),...conteudo});
            const payload={atendimento_id:gastroLaudoAtual.id,paciente_id:gastroLaudoAtual.paciente_id,tipo:'laudo',titulo:'Laudo · '+(gastroLaudoAtual.procedimento_nome||'Exame gastroenterológico'),conteudo:conteudoPreservado,status:'rascunho'};
            try{
                let resultado;
                if(gastroLaudoDocumento){
                    if(gastroLaudoDocumento.status!=='rascunho')throw new Error('Esta versão está finalizada e preservada. Use “Criar nova versão para editar”.');
                    resultado=await supabaseClient.from('gastro_documentos').update({titulo:payload.titulo,conteudo:payload.conteudo,atualizado_por:usuarioAtual?.id||null}).eq('id',gastroLaudoDocumento.id).eq('status','rascunho').select().single();
                }else resultado=await supabaseClient.from('gastro_documentos').insert({...payload,versao:1,criado_por:usuarioAtual?.id||null,atualizado_por:usuarioAtual?.id||null}).select().single();
                if(resultado.error)throw resultado.error;
                gastroLaudoDocumento=resultado.data;exibirToast('Rascunho do laudo salvo.','sucesso');if(retornarAgenda)await gastroVoltarAgendaGastro();return resultado.data;
            }catch(error){exibirToast(mensagemErroAmigavel(error,'Não foi possível salvar o rascunho do laudo.'),'erro');return null;}
        }
        async function gastroFinalizarLaudoGenerico(){
            const confirmou=await confirmarDialogo({titulo:'Finalizar laudo?',mensagem:'Confirma a finalização deste laudo?',detalhes:'Depois de finalizado, o documento ficará bloqueado. Correções posteriores serão feitas por adendo, preservando o conteúdo original.',tipo:'atencao',textoConfirmar:'Finalizar laudo',textoCancelar:'Revisar'});
            if(!confirmou)return;
            try{
                const salvo=await gastroSalvarLaudoGenerico(false);if(!salvo)return;
                const r=await supabaseClient.from('gastro_documentos').update({status:'finalizado',assinado_por:usuarioAtual?.id||null,assinado_em:new Date().toISOString()}).eq('id',gastroLaudoDocumento.id).eq('status','rascunho').select().single();
                if(r.error)throw r.error;
                exibirToast('Laudo finalizado e bloqueado.','sucesso');await gastroVoltarAgendaGastro();
            }catch(error){console.error(error);exibirToast(mensagemErroAmigavel(error,'Não foi possível finalizar o laudo.'),'erro');}
        }
        async function gastroImprimirLaudoGenerico(){
            if(!gastroLaudoAtual)return;
            const janela=window.open('','_blank');if(!janela){exibirToast('Permita a abertura de janelas para visualizar e imprimir o laudo.','erro');return;}
            try{
                let documento=gastroLaudoDocumento;
                if(!documento||documento.status!=='finalizado'){documento=await gastroSalvarLaudoGenerico(false);if(!documento)throw new Error('Salve o rascunho antes de imprimir.');}
                const anterior=gastroPacienteProntuarioAtual;
                gastroPacienteProntuarioAtual=gastroLaudoAtual.paciente_id;
                await gastroImprimirDocumentoSalvo(documento.id,janela);
                gastroPacienteProntuarioAtual=anterior;
            }catch(error){try{janela.close();}catch(_){}console.error(error);exibirToast(mensagemErroAmigavel(error,'Não foi possível preparar a impressão do laudo.'),'erro');}
        }
        
        let gastroEDAAtual=null,gastroEDADocumento=null;
        const gastroEDA_campos=[['indicacao_clinica','Indicação clínica'],['sedacao','Sedação / anestesia'],['qualidade_exame','Qualidade do exame'],['esofago','Esôfago'],['estomago','Estômago'],['duodeno','Duodeno'],['biopsias','Biópsias / materiais coletados'],['urease','Teste de urease'],['outros_procedimentos','Outros procedimentos / intercorrências'],['conclusao','Impressão diagnóstica / conclusão'],['observacoes','Observações / recomendações clínicas']];
        function gastroEDALerConteudo(){const c={};gastroEDA_campos.forEach(([id])=>c[id]=document.getElementById('gastroEDA_'+id)?.value.trim()||'');c.data_exame=document.getElementById('gastroEDA_data')?.value||'';c.medico_nome=gastroEDAAtual?.medico_nome||'';c.medico_crm=gastroEDAAtual?.medico_crm||'';Object.assign(c,cpamCidCampoLer('gastroEDACid10'));return c;}
        async function gastroAbrirEditorEDA(atendimentoId){
          const painel=document.getElementById('gastroEditorEDA');painel.classList.remove('hidden');painel.innerHTML='<div class="p-6 text-center text-sm text-slate-500">Carregando editor do laudo...</div>';painel.scrollIntoView({behavior:'smooth',block:'start'});
          try{
            const [ar,dr]=await Promise.all([supabaseClient.from('gastro_agendamentos').select('*').eq('id',atendimentoId).single(),supabaseClient.from('gastro_documentos').select('*').eq('atendimento_id',atendimentoId).eq('tipo','laudo').order('versao',{ascending:false}).order('criado_em',{ascending:false}).limit(1).maybeSingle()]);
            if(ar.error)throw ar.error;if(dr.error)throw dr.error;const a=ar.data;
            if(!a||a.situacao!=='realizado'||!/ENDOSCOPIA DIGESTIVA ALTA|\bEDA\b/i.test(a.procedimento_nome||''))throw new Error('O laudo EDA só pode ser iniciado para exame registrado como realizado.');
            gastroEDAAtual=a;gastroEDADocumento=dr.data||null;const finalizado=gastroEDADocumento?.status==='finalizado',c=gastroEDADocumento?.conteudo||{};
            painel.innerHTML='<header class="flex flex-wrap items-start justify-between gap-3 border-b border-slate-200 p-4"><div><p class="text-[10px] font-extrabold uppercase tracking-wider text-emerald-800">Gastroenterologia · Documento clínico</p><h3 class="mt-1 text-lg font-extrabold text-slate-900">Laudo de Endoscopia Digestiva Alta</h3><p class="mt-1 text-xs text-slate-500">'+escaparHtml(a.nome_paciente||'Paciente')+' · Prontuário #'+escaparHtml(String(a.codigo_paciente||'—'))+'</p><p class="mt-1 text-[10px] text-slate-500">Médico informado na Regulação: '+escaparHtml(a.medico_nome||'Não informado')+(a.medico_crm?' · CRM '+escaparHtml(a.medico_crm):'')+'</p></div><div class="flex gap-2"><span class="rounded-full border px-3 py-1.5 text-[10px] font-bold '+(finalizado?'border-emerald-200 bg-emerald-50 text-emerald-800':'border-amber-200 bg-amber-50 text-amber-800')+'">'+(finalizado?'Finalizado · imutável':'Rascunho')+'</span><button type="button" onclick="document.getElementById(\'gastroEditorEDA\').classList.add(\'hidden\')" class="rounded-xl border border-slate-300 px-3 py-2 text-xs font-bold">Fechar</button></div></header><div class="border-b border-emerald-100 bg-emerald-50/50 px-4 py-3"><button type="button" onclick="gastroImprimirLaudoEDA()" class="inline-flex min-h-11 items-center gap-2 rounded-xl bg-[#123C32] px-4 py-2.5 text-xs font-extrabold text-white shadow-sm hover:bg-[#1b5948]"><i class="fa-solid fa-print"></i> VISUALIZAR / IMPRIMIR LAUDO</button><span class="ml-3 text-[11px] text-slate-600">Abre a versão para impressão em folha A4.</span></div><div class="border-b border-slate-100 bg-slate-50 p-4"><label class="block text-xs font-bold" for="gastroEDA_data">Data efetiva do exame *</label><input id="gastroEDA_data" type="date" value="'+escaparHtml(c.data_exame||a.data_prevista||'')+'" '+(finalizado?'disabled':'')+' class="mt-1 min-h-10 rounded-lg border border-slate-300 bg-white px-3 text-xs"></div><form onsubmit="gastroSalvarRascunhoEDA(event)" class="space-y-4 p-4">'+(c._auditoria_edicao?'<div class="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-950"><strong>VERSÃO '+(Number(gastroEDADocumento?.versao)||1)+' · EM EDIÇÃO</strong><p class="mt-1">Editada por '+escaparHtml(c._auditoria_edicao.editado_por)+' em '+escaparHtml(new Date(c._auditoria_edicao.editado_em).toLocaleString('pt-BR'))+'. A versão anterior permanece preservada.</p></div>':'')+'<p class="rounded-xl border border-blue-100 bg-blue-50 p-3 text-xs text-blue-900"><strong>Sem achados automáticos:</strong> descreva o que foi observado. Se uma estrutura não foi avaliada, registre isso expressamente.</p><div class="grid grid-cols-1 gap-4 md:grid-cols-2">'+gastroEDA_campos.map(([id,label])=>'<div class="'+(['indicacao_clinica','esofago','estomago','duodeno','conclusao'].includes(id)?'md:col-span-2':'')+'"><label class="mb-1 block text-xs font-bold" for="gastroEDA_'+id+'">'+label+(['indicacao_clinica','esofago','estomago','duodeno','conclusao'].includes(id)?' *':'')+'</label><textarea id="gastroEDA_'+id+'" rows="'+(['esofago','estomago','duodeno','conclusao'].includes(id)?3:2)+'" '+(finalizado?'disabled':'')+' placeholder="Registre os achados efetivamente observados..." class="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-xs">'+escaparHtml(c[id]||'')+'</textarea></div>').join('')+'</div>'+cpamCidCampoHTML('gastroEDACid10',c,finalizado)+(finalizado?'<div class="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-950"><strong>VERSÃO '+(Number(gastroEDADocumento?.versao)||1)+' · FINALIZADA E PRESERVADA</strong><p class="mt-1">Para corrigir, crie uma nova versão. A versão atual continuará no histórico.</p><button type="button" onclick="gastroCriarNovaVersaoEspecial(\'eda\')" class="mt-2 rounded-lg bg-[#123C32] px-3 py-2 font-bold text-white">Criar nova versão para editar</button></div>':'')+'<div class="flex flex-wrap justify-end gap-2 border-t border-slate-100 pt-4">'+(finalizado?'<button type="button" onclick="gastroMostrarAdendoEDA()" class="rounded-xl bg-amber-600 px-4 py-2.5 text-xs font-bold text-white">Registrar adendo</button>':'<button type="button" onclick="gastroSalvarRascunhoEDA()" class="rounded-xl border border-slate-300 px-4 py-2.5 text-xs font-bold">Salvar rascunho</button><button type="button" onclick="gastroFinalizarLaudoEDA()" class="rounded-xl bg-[#123C32] px-4 py-2.5 text-xs font-bold text-white">Finalizar laudo</button>')+'<button type="button" onclick="gastroImprimirLaudoEDA()" class="rounded-xl border border-emerald-200 px-4 py-2.5 text-xs font-bold text-emerald-800">Visualizar / imprimir</button></div></form><div id="gastroEDAAdendo" class="hidden border-t border-amber-200 bg-amber-50 p-4"><h4 class="text-sm font-extrabold">Novo adendo</h4><label class="mt-2 block text-xs font-bold">Texto do adendo *</label><textarea id="gastroEDA_adendo_texto" rows="3" class="mt-1 w-full rounded-xl border border-slate-300 p-3 text-xs"></textarea><label class="mt-2 block text-xs font-bold">Justificativa *</label><textarea id="gastroEDA_adendo_just" rows="2" class="mt-1 w-full rounded-xl border border-slate-300 p-3 text-xs"></textarea><div class="mt-3 text-right"><button type="button" onclick="gastroSalvarAdendoEDA()" class="rounded-xl bg-amber-600 px-4 py-2.5 text-xs font-bold text-white">Salvar adendo</button></div></div>';
          }catch(error){painel.innerHTML='<div class="p-5 text-sm font-semibold text-rose-700">'+escaparHtml(error.message||'Falha ao abrir o editor')+'</div>';}
        }
        async function gastroCriarNovaVersaoEspecial(modelo){
          const eda=modelo==='eda',doc=eda?gastroEDADocumento:gastroColonDocumento,at=eda?gastroEDAAtual:gastroColonAtual;
          if(!doc||doc.status!=='finalizado'||!at)return;
          const confirmou=await confirmarDialogo({titulo:'Criar nova versão do laudo?',mensagem:'A versão finalizada atual será preservada sem alterações.',detalhes:'Será criada uma nova versão editável. A nova impressão identificará o responsável e a data/hora da edição, mantendo a versão anterior no prontuário.',tipo:'atencao',textoConfirmar:'Criar nova versão',textoCancelar:'Cancelar'});
          if(!confirmou)return;
          try{
            const {data:userData}=await supabaseClient.auth.getUser(),uid=userData?.user?.id||usuarioAtual?.id||null;
            let nomeEditor=userData?.user?.user_metadata?.full_name||userData?.user?.user_metadata?.name||'';
            if(uid){const pr=await supabaseClient.from('user_profiles').select('full_name,nickname,email').eq('user_id',uid).maybeSingle();if(!pr.error&&pr.data)nomeEditor=pr.data.full_name||pr.data.nickname||pr.data.email||nomeEditor;}
            const agora=new Date().toISOString(),versao=(Number(doc.versao)||1)+1,conteudo={...(doc.conteudo||{}),_auditoria_edicao:{versao_anterior:Number(doc.versao)||1,editado_por:nomeEditor||'Usuário autenticado',editado_por_id:uid,editado_em:agora}};
            const r=await supabaseClient.from('gastro_documentos').insert({atendimento_id:doc.atendimento_id,paciente_id:doc.paciente_id,tipo:'laudo',titulo:doc.titulo,conteudo,status:'rascunho',versao,criado_por:uid,atualizado_por:uid}).select().single();
            if(r.error)throw r.error;
            exibirToast('Nova versão criada. A anterior foi preservada.','sucesso');
            if(eda)await gastroAbrirEditorEDA(at.id);else await gastroAbrirEditorColon(at.id);
          }catch(error){console.error(error);exibirToast(mensagemErroAmigavel(error,'Não foi possível criar a nova versão.'),'erro');}
        }
        async function gastroSalvarRascunhoEDA(event){if(event?.preventDefault)event.preventDefault();if(!gastroEDAAtual)return;const conteudo=await gastroAuditarVersaoEditada({...(gastroEDADocumento?.conteudo||{}),...gastroEDALerConteudo()});const payload={atendimento_id:gastroEDAAtual.id,paciente_id:gastroEDAAtual.paciente_id,tipo:'laudo',titulo:'Laudo de Endoscopia Digestiva Alta',conteudo,status:'rascunho'};let r;if(gastroEDADocumento){if(gastroEDADocumento.status!=='rascunho')throw new Error('Versão finalizada preservada. Crie uma nova versão para editar.');r=await supabaseClient.from('gastro_documentos').update({titulo:payload.titulo,conteudo:payload.conteudo,atualizado_por:usuarioAtual?.id||null}).eq('id',gastroEDADocumento.id).eq('status','rascunho').select().single();}else r=await supabaseClient.from('gastro_documentos').insert({...payload,versao:1,criado_por:usuarioAtual?.id||null,atualizado_por:usuarioAtual?.id||null}).select().single();if(r.error){exibirToast(mensagemErroAmigavel(r.error,'Não foi possível salvar o documento. Confira os campos e tente novamente.'),'erro');throw r.error;}gastroEDADocumento=r.data;exibirToast('Rascunho salvo.','sucesso');return r.data;}
        async function gastroFinalizarLaudoEDA(){const c=gastroEDALerConteudo(),obrig=['data_exame','indicacao_clinica','esofago','estomago','duodeno','conclusao'];if(obrig.some(k=>!String(c[k]||'').trim())){exibirToast('Preencha data, indicação, esôfago, estômago, duodeno e conclusão. Se não avaliou uma estrutura, registre isso.','erro');return;}const confirmou=await confirmarDialogo({titulo:'Finalizar laudo?',mensagem:'Confirma a finalização deste laudo?',detalhes:'Após a finalização, o documento ficará bloqueado para edição. Se for necessária alguma correção, ela deverá ser registrada por meio de um adendo, preservando o histórico.',tipo:'atencao',textoConfirmar:'Finalizar laudo',textoCancelar:'Revisar documento'});if(!confirmou)return;try{await gastroSalvarRascunhoEDA();const r=await supabaseClient.from('gastro_documentos').update({status:'finalizado'}).eq('id',gastroEDADocumento.id).eq('status','rascunho').select().single();if(r.error)throw r.error;await gastroAbrirEditorEDA(gastroEDAAtual.id);exibirToast('Laudo finalizado e bloqueado.','sucesso');}catch(error){exibirToast(mensagemErroAmigavel(error,'Não foi possível finalizar o laudo. Confira os campos e tente novamente.'),'erro');}}
        function gastroMostrarAdendoEDA(){document.getElementById('gastroEDAAdendo')?.classList.remove('hidden');}
        async function gastroSalvarAdendoEDA(){const texto=document.getElementById('gastroEDA_adendo_texto')?.value.trim()||'',justificativa=document.getElementById('gastroEDA_adendo_just')?.value.trim()||'';if(!gastroEDADocumento||gastroEDADocumento.status!=='finalizado'||!texto||!justificativa){exibirToast('Informe o texto e a justificativa.','erro');return;}const {error}=await supabaseClient.from('gastro_adendos').insert({documento_id:gastroEDADocumento.id,texto,justificativa});if(error){exibirToast(mensagemErroAmigavel(error,'Não foi possível registrar o adendo. Confira os dados e tente novamente.'),'erro');return;}exibirToast('Adendo registrado; laudo original preservado.','sucesso');await gastroAbrirEditorEDA(gastroEDAAtual.id);}
        async function gastroImprimirLaudoEDA(){
          if(!gastroEDAAtual)return;
          const janela=window.open('','_blank');if(!janela){exibirToast('Permita a abertura de janelas para visualizar e imprimir o laudo.','erro');return;}
          try{
            let documento=gastroEDADocumento;
            if(!documento||documento.status!=='finalizado')documento=await gastroSalvarRascunhoEDA();
            if(!documento)throw new Error('Salve o rascunho antes de imprimir.');
            const anterior=gastroPacienteProntuarioAtual;
            gastroPacienteProntuarioAtual=gastroEDAAtual.paciente_id;
            await gastroImprimirDocumentoSalvo(documento.id,janela);
            gastroPacienteProntuarioAtual=anterior;
          }catch(error){try{janela.close();}catch(_){}console.error(error);exibirToast(mensagemErroAmigavel(error,'Não foi possível preparar a impressão do laudo.'),'erro');}
        }

        let gastroColonAtual=null,gastroColonDocumento=null;
        const gastroColon_campos=[['indicacao_clinica','Indicação clínica'],['preparo','Preparo intestinal / escala de Boston'],['progressao','Progressão do aparelho e alcance'],['ceco','Ceco e referências anatômicas'],['ileoterminal','Íleo terminal (se avaliado)'],['colon_direito','Cólon direito / ascendente'],['colon_transverso','Cólon transverso'],['colon_esquerdo','Cólon esquerdo / descendente'],['sigmoide','Sigmoide'],['reto_anal','Reto e canal anal'],['biopsias','Biópsias / materiais coletados'],['intervencoes','Polipectomias / intervenções / intercorrências'],['conclusao','Impressão diagnóstica / conclusão']];
        function gastroColonLerConteudo(){const c={};gastroColon_campos.forEach(([id])=>c[id]=document.getElementById('gastroColon_'+id)?.value.trim()||'');c.data_exame=document.getElementById('gastroColon_data')?.value||'';c.medico_nome=gastroColonAtual?.medico_nome||'';c.medico_crm=gastroColonAtual?.medico_crm||'';Object.assign(c,cpamCidCampoLer('gastroColonCid10'));return c;}
        async function gastroAbrirEditorColon(atendimentoId){
          const painel=document.getElementById('gastroEditorColon');painel.classList.remove('hidden');painel.innerHTML='<div class="p-6 text-center text-sm text-slate-500">Carregando editor do laudo...</div>';painel.scrollIntoView({behavior:'smooth',block:'start'});
          try{
            const [ar,dr]=await Promise.all([supabaseClient.from('gastro_agendamentos').select('*').eq('id',atendimentoId).single(),supabaseClient.from('gastro_documentos').select('*').eq('atendimento_id',atendimentoId).eq('tipo','laudo').order('versao',{ascending:false}).order('criado_em',{ascending:false}).limit(1).maybeSingle()]);
            if(ar.error)throw ar.error;if(dr.error)throw dr.error;const a=ar.data;
            if(!a||a.situacao!=='realizado'||!/ENDOSCOPIA DIGESTIVA ALTA|\bColonoscopia\b/i.test(a.procedimento_nome||''))throw new Error('O laudo Colonoscopia só pode ser iniciado para exame registrado como realizado.');
            gastroColonAtual=a;gastroColonDocumento=dr.data||null;const finalizado=gastroColonDocumento?.status==='finalizado',c=gastroColonDocumento?.conteudo||{};
            painel.innerHTML='<header class="flex flex-wrap items-start justify-between gap-3 border-b border-slate-200 p-4"><div><p class="text-[10px] font-extrabold uppercase tracking-wider text-emerald-800">Gastroenterologia · Documento clínico</p><h3 class="mt-1 text-lg font-extrabold text-slate-900">Laudo de Colonoscopia</h3><p class="mt-1 text-xs text-slate-500">'+escaparHtml(a.nome_paciente||'Paciente')+' · Prontuário #'+escaparHtml(String(a.codigo_paciente||'—'))+'</p><p class="mt-1 text-[10px] text-slate-500">Médico informado na Regulação: '+escaparHtml(a.medico_nome||'Não informado')+(a.medico_crm?' · CRM '+escaparHtml(a.medico_crm):'')+'</p></div><div class="flex gap-2"><span class="rounded-full border px-3 py-1.5 text-[10px] font-bold '+(finalizado?'border-emerald-200 bg-emerald-50 text-emerald-800':'border-amber-200 bg-amber-50 text-amber-800')+'">'+(finalizado?'Finalizado · imutável':'Rascunho')+'</span><button type="button" onclick="document.getElementById(\'gastroEditorColon\').classList.add(\'hidden\')" class="rounded-xl border border-slate-300 px-3 py-2 text-xs font-bold">Fechar</button></div></header><div class="border-b border-emerald-100 bg-emerald-50/50 px-4 py-3"><button type="button" onclick="gastroImprimirLaudoColonoscopia()" class="inline-flex min-h-11 items-center gap-2 rounded-xl bg-[#123C32] px-4 py-2.5 text-xs font-extrabold text-white shadow-sm hover:bg-[#1b5948]"><i class="fa-solid fa-print"></i> VISUALIZAR / IMPRIMIR LAUDO</button><span class="ml-3 text-[11px] text-slate-600">Abre a versão para impressão em folha A4.</span></div><div class="border-b border-slate-100 bg-slate-50 p-4"><label class="block text-xs font-bold" for="gastroColon_data">Data efetiva do exame *</label><input id="gastroColon_data" type="date" value="'+escaparHtml(c.data_exame||a.data_prevista||'')+'" '+(finalizado?'disabled':'')+' class="mt-1 min-h-10 rounded-lg border border-slate-300 bg-white px-3 text-xs"></div><form onsubmit="gastroSalvarRascunhoColonoscopia(event)" class="space-y-4 p-4">'+(c._auditoria_edicao?'<div class="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-950"><strong>VERSÃO '+(Number(gastroColonDocumento?.versao)||1)+' · EM EDIÇÃO</strong><p class="mt-1">Editada por '+escaparHtml(c._auditoria_edicao.editado_por)+' em '+escaparHtml(new Date(c._auditoria_edicao.editado_em).toLocaleString('pt-BR'))+'. A versão anterior permanece preservada.</p></div>':'')+'<p class="rounded-xl border border-blue-100 bg-blue-50 p-3 text-xs text-blue-900"><strong>Sem achados automáticos:</strong> descreva o que foi observado. Se uma estrutura não foi avaliada, registre isso expressamente.</p><div class="grid grid-cols-1 gap-4 md:grid-cols-2">'+gastroColon_campos.map(([id,label])=>'<div class="'+(['indicacao_clinica','esofago','estomago','duodeno','conclusao'].includes(id)?'md:col-span-2':'')+'"><label class="mb-1 block text-xs font-bold" for="gastroColon_'+id+'">'+label+(['indicacao_clinica','esofago','estomago','duodeno','conclusao'].includes(id)?' *':'')+'</label><textarea id="gastroColon_'+id+'" rows="'+(['esofago','estomago','duodeno','conclusao'].includes(id)?3:2)+'" '+(finalizado?'disabled':'')+' placeholder="Registre os achados efetivamente observados..." class="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-xs">'+escaparHtml(c[id]||'')+'</textarea></div>').join('')+'</div>'+cpamCidCampoHTML('gastroColonCid10',c,finalizado)+(finalizado?'<div class="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-950"><strong>VERSÃO '+(Number(gastroColonDocumento?.versao)||1)+' · FINALIZADA E PRESERVADA</strong><p class="mt-1">Para corrigir, crie uma nova versão. A versão atual continuará no histórico.</p><button type="button" onclick="gastroCriarNovaVersaoEspecial(\'colon\')" class="mt-2 rounded-lg bg-[#123C32] px-3 py-2 font-bold text-white">Criar nova versão para editar</button></div>':'')+'<div class="flex flex-wrap justify-end gap-2 border-t border-slate-100 pt-4">'+(finalizado?'<button type="button" onclick="gastroMostrarAdendoColonoscopia()" class="rounded-xl bg-amber-600 px-4 py-2.5 text-xs font-bold text-white">Registrar adendo</button>':'<button type="button" onclick="gastroSalvarRascunhoColonoscopia()" class="rounded-xl border border-slate-300 px-4 py-2.5 text-xs font-bold">Salvar rascunho</button><button type="button" onclick="gastroFinalizarLaudoColonoscopia()" class="rounded-xl bg-[#123C32] px-4 py-2.5 text-xs font-bold text-white">Finalizar laudo</button>')+'<button type="button" onclick="gastroImprimirLaudoColonoscopia()" class="rounded-xl border border-emerald-200 px-4 py-2.5 text-xs font-bold text-emerald-800">Visualizar / imprimir</button></div></form><div id="gastroColonAdendo" class="hidden border-t border-amber-200 bg-amber-50 p-4"><h4 class="text-sm font-extrabold">Novo adendo</h4><label class="mt-2 block text-xs font-bold">Texto do adendo *</label><textarea id="gastroColon_adendo_texto" rows="3" class="mt-1 w-full rounded-xl border border-slate-300 p-3 text-xs"></textarea><label class="mt-2 block text-xs font-bold">Justificativa *</label><textarea id="gastroColon_adendo_just" rows="2" class="mt-1 w-full rounded-xl border border-slate-300 p-3 text-xs"></textarea><div class="mt-3 text-right"><button type="button" onclick="gastroSalvarAdendoColonoscopia()" class="rounded-xl bg-amber-600 px-4 py-2.5 text-xs font-bold text-white">Salvar adendo</button></div></div>';
          }catch(error){painel.innerHTML='<div class="p-5 text-sm font-semibold text-rose-700">'+escaparHtml(error.message||'Falha ao abrir o editor')+'</div>';}
        }
        async function gastroSalvarRascunhoColonoscopia(event){if(event?.preventDefault)event.preventDefault();if(!gastroColonAtual)return;const conteudo=await gastroAuditarVersaoEditada({...(gastroColonDocumento?.conteudo||{}),...gastroColonLerConteudo()});const payload={atendimento_id:gastroColonAtual.id,paciente_id:gastroColonAtual.paciente_id,tipo:'laudo',titulo:'Laudo de Colonoscopia',conteudo,status:'rascunho'};let r;if(gastroColonDocumento){if(gastroColonDocumento.status!=='rascunho')throw new Error('Versão finalizada preservada. Crie uma nova versão para editar.');r=await supabaseClient.from('gastro_documentos').update({titulo:payload.titulo,conteudo:payload.conteudo,atualizado_por:usuarioAtual?.id||null}).eq('id',gastroColonDocumento.id).eq('status','rascunho').select().single();}else r=await supabaseClient.from('gastro_documentos').insert({...payload,versao:1,criado_por:usuarioAtual?.id||null,atualizado_por:usuarioAtual?.id||null}).select().single();if(r.error){exibirToast(mensagemErroAmigavel(r.error,'Não foi possível salvar o documento. Confira os campos e tente novamente.'),'erro');throw r.error;}gastroColonDocumento=r.data;exibirToast('Rascunho salvo.','sucesso');return r.data;}
        async function gastroFinalizarLaudoColonoscopia(){const c=gastroColonLerConteudo(),obrig=['data_exame','indicacao_clinica','preparo','progressao','ceco','colon_direito','colon_transverso','colon_esquerdo','sigmoide','reto_anal','conclusao'];if(obrig.some(k=>!String(c[k]||'').trim())){exibirToast('Preencha data, indicação, preparo, progressão, segmentos avaliados e conclusão. Se uma região não foi avaliada, registre isso.','erro');return;}const confirmou=await confirmarDialogo({titulo:'Finalizar laudo?',mensagem:'Confirma a finalização deste laudo?',detalhes:'Após a finalização, o documento ficará bloqueado para edição. Se for necessária alguma correção, ela deverá ser registrada por meio de um adendo, preservando o histórico.',tipo:'atencao',textoConfirmar:'Finalizar laudo',textoCancelar:'Revisar documento'});if(!confirmou)return;try{await gastroSalvarRascunhoColonoscopia();const r=await supabaseClient.from('gastro_documentos').update({status:'finalizado'}).eq('id',gastroColonDocumento.id).eq('status','rascunho').select().single();if(r.error)throw r.error;await gastroAbrirEditorColon(gastroColonAtual.id);exibirToast('Laudo finalizado e bloqueado.','sucesso');}catch(error){exibirToast(mensagemErroAmigavel(error,'Não foi possível finalizar o laudo. Confira os campos e tente novamente.'),'erro');}}
        function gastroMostrarAdendoColonoscopia(){document.getElementById('gastroColonAdendo')?.classList.remove('hidden');}
        async function gastroSalvarAdendoColonoscopia(){const texto=document.getElementById('gastroColon_adendo_texto')?.value.trim()||'',justificativa=document.getElementById('gastroColon_adendo_just')?.value.trim()||'';if(!gastroColonDocumento||gastroColonDocumento.status!=='finalizado'||!texto||!justificativa){exibirToast('Informe o texto e a justificativa.','erro');return;}const {error}=await supabaseClient.from('gastro_adendos').insert({documento_id:gastroColonDocumento.id,texto,justificativa});if(error){exibirToast(mensagemErroAmigavel(error,'Não foi possível registrar o adendo. Confira os dados e tente novamente.'),'erro');return;}exibirToast('Adendo registrado; laudo original preservado.','sucesso');await gastroAbrirEditorColon(gastroColonAtual.id);}
        async function gastroImprimirLaudoColonoscopia(){
            if(!gastroColonAtual)return;
            const janela=window.open('','_blank');if(!janela){exibirToast('Permita a abertura de janelas para visualizar e imprimir o laudo.','erro');return;}
            try{
                let documento=gastroColonDocumento;
                if(!documento||documento.status!=='finalizado')documento=await gastroSalvarRascunhoColonoscopia();
                if(!documento)throw new Error('Salve o rascunho antes de imprimir.');
                const anterior=gastroPacienteProntuarioAtual;
                gastroPacienteProntuarioAtual=gastroColonAtual.paciente_id;
                await gastroImprimirDocumentoSalvo(documento.id,janela);
                gastroPacienteProntuarioAtual=anterior;
            }catch(error){try{janela.close();}catch(_){}console.error(error);exibirToast(mensagemErroAmigavel(error,'Não foi possível preparar a impressão do laudo.'),'erro');}
        }
        async function gastroAbrirTodosDocumentos(){
            const painel=document.getElementById('gastroTodosDocumentos');painel.classList.remove('hidden');painel.innerHTML='<div class="p-6 text-center text-sm text-slate-500"><i class="fa-solid fa-spinner fa-spin mr-2"></i>Carregando documentos...</div>';
            try{
                const {data,error}=await supabaseClient.from('gastro_documentos').select('id,atendimento_id,paciente_id,tipo,titulo,status,versao,criado_em,assinado_em').order('criado_em',{ascending:false}).limit(500);
                if(error)throw error;gastroDocumentosCache=data||[];
                if(!gastroDocumentosCache.length){painel.innerHTML='<div class="p-8 text-center text-xs text-slate-500">Ainda não existem documentos gastroenterológicos finalizados ou em rascunho.</div>';return;}
                const ids=[...new Set(gastroDocumentosCache.map(d=>d.atendimento_id))];
                const {data:exames,error:erroExames}=await supabaseClient.from('gastro_agendamentos').select('id,paciente_id,nome_paciente,procedimento_nome,data_prevista').in('id',ids);
                if(erroExames)throw erroExames;const map=new Map((exames||[]).map(a=>[a.id,a]));
                painel.innerHTML='<div class="flex items-center justify-between border-b border-slate-200 p-4"><div><h3 class="text-sm font-extrabold text-slate-900">Todos os laudos e documentos</h3><p class="mt-1 text-xs text-slate-500">Documentos de todos os pacientes atendidos pela Gastroenterologia.</p></div><button type="button" onclick="document.getElementById(\'gastroTodosDocumentos\').classList.add(\'hidden\')" class="rounded-lg border border-slate-300 px-3 py-2 text-xs font-bold text-slate-600">Fechar</button></div><div class="divide-y divide-slate-100">'+gastroDocumentosCache.map(d=>{const a=map.get(d.atendimento_id)||{};return '<div class="flex flex-wrap items-center justify-between gap-3 p-4"><div><strong class="block text-xs text-slate-800">'+escaparHtml(d.titulo||gastroTipoDocumento(d.tipo))+'</strong><span class="mt-1 block text-[10px] text-slate-500">'+escaparHtml(a.nome_paciente||'Paciente')+' · '+escaparHtml(a.procedimento_nome||'Exame')+' · '+gastroFormatarData(d.criado_em)+'</span></div><div class="flex items-center gap-2"><span class="rounded-full border px-2 py-1 text-[9px] font-bold '+(d.status==='finalizado'?'border-emerald-200 bg-emerald-50 text-emerald-800':'border-amber-200 bg-amber-50 text-amber-800')+'">'+(d.status==='finalizado'?'Finalizado':'Rascunho')+'</span><button type="button" onclick="gastroAbrirProntuario(\''+(a.paciente_id||d.paciente_id)+'\')" class="rounded-lg border border-emerald-200 px-3 py-2 text-[10px] font-bold text-emerald-800">Abrir prontuário</button></div></div>';}).join('')+'</div>';
            }catch(error){painel.innerHTML='<p class="p-5 text-xs font-semibold text-rose-700">'+escaparHtml(error.message||'Falha ao consultar documentos')+'</p>';}
        }
        let gastroArquivoHistoricoOffset=0;
        async function gastroAbrirArquivoHistorico(){
            const painel=document.getElementById('gastroArquivoHistorico');painel.classList.remove('hidden');
            painel.innerHTML='<div class="p-6 text-center text-sm text-slate-500"><i class="fa-solid fa-spinner fa-spin mr-2"></i>Carregando arquivo histórico...</div>';
            gastroArquivoHistoricoOffset=0;await gastroPesquisarArquivoHistorico(true);painel.scrollIntoView({behavior:'smooth',block:'start'});
        }
        async function gastroPesquisarArquivoHistorico(reiniciar=true){
            const painel=document.getElementById('gastroArquivoHistorico');if(!painel)return;
            if(reiniciar){gastroArquivoHistoricoOffset=0;painel.innerHTML='<div class="p-4 text-center text-xs text-slate-500"><i class="fa-solid fa-spinner fa-spin mr-2"></i>Consultando arquivo...</div>';}
            const termo=(document.getElementById('gastroArquivoBusca')?.value||'').trim().replace(/[^0-9a-zA-ZÀ-ÿ .'-]/g,'').slice(0,80);
            const tipo=document.getElementById('gastroArquivoTipo')?.value||'';
            try{
                let q=supabaseClient.from('gastro_historico').select('id,paciente_id,codigo_origem,idpront_legado,nome_paciente,tipo_exame,data_laudo,laudo_html,impressao_diagnostica_html,observacoes,indicacao_clinica,medico_nome,medico_crm,urease',{count:'exact'}).order('data_laudo',{ascending:false}).range(gastroArquivoHistoricoOffset,gastroArquivoHistoricoOffset+99);
                if(tipo)q=q.eq('tipo_exame',tipo);
                if(termo){if(/^\d+$/.test(termo))q=q.or('nome_paciente.ilike.%'+termo+'%,idpront_legado.ilike.%'+termo+'%,medico_nome.ilike.%'+termo+'%,codigo_origem.eq.'+termo);else q=q.or('nome_paciente.ilike.%'+termo+'%,medico_nome.ilike.%'+termo+'%');}
                const {data,error,count}=await q;if(error)throw error;const itens=data||[],inicio=gastroArquivoHistoricoOffset;const pacienteIds=[...new Set(itens.map(x=>x.paciente_id).filter(Boolean))];let pacientesMap=new Map();if(pacienteIds.length){const pr=await supabaseClient.from('pacientes').select('id,nome_paciente,codigo_paciente,cpf,cns,data_nascimento,nome_mae,telefone,municipio').in('id',pacienteIds);if(pr.error){console.warn('Não foi possível complementar os dados pessoais dos laudos históricos:',pr.error);}else{pacientesMap=new Map((pr.data||[]).map(p=>[p.id,p]));}}
                const html=itens.map(h=>'<article class="rounded-xl border border-slate-200 p-3"><div class="flex flex-wrap items-start justify-between gap-3"><div><strong class="text-xs text-slate-800">'+escaparHtml(h.nome_paciente||'Paciente sem identificação no arquivo')+'</strong><p class="mt-1 text-[10px] text-slate-500">'+escaparHtml(h.tipo_exame||'Exame não identificado')+' · '+gastroFormatarData(h.data_laudo)+' · '+escaparHtml(h.medico_nome||'Médico não informado')+(h.medico_crm?' · CRM '+escaparHtml(h.medico_crm):'')+'</p><p class="mt-1 text-[9px] text-slate-400">Código legado '+escaparHtml(h.codigo_origem)+' · Prontuário legado '+escaparHtml(h.idpront_legado||'não informado')+'</p></div>'+(h.paciente_id?'<button type="button" onclick="gastroAbrirProntuario(\''+h.paciente_id+'\')" class="rounded-lg border border-emerald-300 bg-emerald-50 px-3 py-2 text-[10px] font-bold text-emerald-900">Abrir prontuário</button>':'<span class="rounded-full border border-amber-200 bg-amber-50 px-2 py-1 text-[9px] font-bold text-amber-800">Vínculo pendente</span>')+'</div><div class="mt-3">'+gastroRenderizarLaudoHistorico(h,pacientesMap.get(h.paciente_id)||{})+'</div></article>').join('');
                const cabecalho='<div class="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 p-4"><div><h3 class="text-sm font-extrabold text-slate-900">Arquivo histórico de laudos</h3><p class="mt-1 text-xs text-slate-500">Registros importados do sistema anterior, preservados em modo somente leitura · '+(count??0)+' ocorrência(s) no filtro</p></div><button type="button" onclick="document.getElementById(\'gastroArquivoHistorico\').classList.add(\'hidden\')" class="rounded-lg border border-slate-300 px-3 py-2 text-xs font-bold text-slate-600">Fechar</button></div>';
                const filtros='<div class="grid grid-cols-1 gap-2 border-b border-slate-100 p-4 sm:grid-cols-[1fr_240px_auto]"><input id="gastroArquivoBusca" value="'+escaparHtml(termo)+'" placeholder="Buscar paciente, médico ou código antigo..." class="min-h-10 rounded-xl border border-slate-300 px-3 text-xs"><select id="gastroArquivoTipo" class="min-h-10 rounded-xl border border-slate-300 bg-white px-3 text-xs"><option value="">Todos os tipos de exame</option>'+['ENDOSCOPIA DIGESTIVA ALTA','COLONOSCOPIA','RETOSSIGMOIDOSCOPIA','GASTROTOMIA ENDOSCOPICA'].map(t=>'<option value="'+t+'" '+(tipo===t?'selected':'')+'>'+t+'</option>').join('')+'</select><button type="button" onclick="gastroPesquisarArquivoHistorico(true)" class="min-h-10 rounded-xl bg-[#123C32] px-4 text-xs font-bold text-white"><i class="fa-solid fa-magnifying-glass mr-2"></i>Buscar</button></div>';
                const anterior=reiniciar?'':(painel.querySelector('[data-gastro-arquivo-lista]')?.innerHTML||'');
                const lista='<div data-gastro-arquivo-lista class="space-y-2 p-4">'+(anterior+html||'<p class="text-xs text-slate-500">Nenhum registro encontrado para os filtros informados.</p>')+'</div>';
                const proximo=(inicio+itens.length)<(count||0)?'<div class="border-t border-slate-100 p-4 text-center"><button type="button" onclick="gastroArquivoHistoricoOffset+=100;gastroPesquisarArquivoHistorico(false)" class="rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-bold text-slate-700">Carregar mais 100 registros</button></div>':'';
                painel.innerHTML=cabecalho+filtros+lista+proximo;gastroArquivoHistoricoOffset=inicio+itens.length;
            }catch(error){painel.innerHTML='<p class="p-5 text-xs font-semibold text-rose-700">'+escaparHtml(error.message||'Falha ao consultar o arquivo histórico')+'</p>';}
        }
        async function gastroCarregarVinculos(){
            const area=document.getElementById('gastroAdminVinculos');if(!area||perfilAtual?.role!=='administrador')return;area.classList.remove('hidden');
            const [usuarios,vinculos]=await Promise.all([supabaseClient.from('user_profiles').select('user_id,email,full_name,role,active').eq('active',true).order('full_name'),supabaseClient.from('gastro_profissional_acessos').select('id,user_id,profissional_id,ativo,criado_em').order('criado_em',{ascending:false})]);
            if(usuarios.error)throw usuarios.error;if(vinculos.error)throw vinculos.error;gastroUsuariosCache=usuarios.data||[];gastroVinculosCache=vinculos.data||[];
            const usuarioSelect=document.getElementById('gastroVinculoUsuario');if(usuarioSelect){const vinculados=new Set(gastroVinculosCache.map(v=>v.user_id));usuarioSelect.innerHTML='<option value="">Selecione o usuário do sistema</option>'+gastroUsuariosCache.filter(u=>!vinculados.has(u.user_id)).map(u=>'<option value="'+u.user_id+'">'+escaparHtml(u.full_name||u.email)+' · '+escaparHtml(u.role)+'</option>').join('');}
            const medicoSelect=document.getElementById('gastroVinculoMedico');if(medicoSelect)medicoSelect.innerHTML='<option value="">Selecione o profissional</option>'+gastroProfissionaisCache.map(p=>'<option value="'+p.id+'">'+escaparHtml(p.nome)+(p.crm?' · CRM '+escaparHtml(p.crm):'')+'</option>').join('');
            const lista=document.getElementById('gastroListaVinculos');if(lista){if(!gastroVinculosCache.length){lista.innerHTML='<p class="p-4 text-xs text-slate-500">Nenhum médico vinculado a usuário do sistema ainda.</p>';return;}const usuariosMap=new Map(gastroUsuariosCache.map(u=>[u.user_id,u])),medicosMap=new Map(gastroProfissionaisCache.map(p=>[p.id,p]));lista.innerHTML='<div class="overflow-x-auto"><table class="w-full min-w-[620px] text-left text-xs"><thead class="bg-slate-50 text-[10px] uppercase text-slate-500"><tr><th class="px-3 py-2">Usuário CPAM</th><th class="px-3 py-2">Profissional</th><th class="px-3 py-2">Acesso</th><th class="px-3 py-2 text-right">Ação</th></tr></thead><tbody class="divide-y divide-slate-100">'+gastroVinculosCache.map(v=>{const u=usuariosMap.get(v.user_id)||{},p=medicosMap.get(v.profissional_id)||{};return '<tr><td class="px-3 py-3"><strong>'+escaparHtml(u.full_name||u.email||'Usuário não localizado')+'</strong><span class="block mt-1 text-[10px] text-slate-500">'+escaparHtml(u.email||'')+'</span></td><td class="px-3 py-3">'+escaparHtml(p.nome||'Profissional não localizado')+(p.crm?' · CRM '+escaparHtml(p.crm):'')+'</td><td class="px-3 py-3"><span class="rounded-full border px-2 py-1 text-[10px] font-bold '+(v.ativo?'border-emerald-200 bg-emerald-50 text-emerald-800':'border-slate-200 bg-slate-100 text-slate-600')+'">'+(v.ativo?'Ativo':'Inativo')+'</span></td><td class="px-3 py-3 text-right"><button type="button" onclick="gastroAlternarVinculo(\''+v.id+'\','+(v.ativo?'false':'true')+')" class="rounded-lg border border-slate-300 bg-white px-3 py-2 text-[10px] font-bold text-slate-700 hover:bg-slate-50">'+(v.ativo?'Desativar':'Reativar')+'</button></td></tr>';}).join('')+'</tbody></table></div>';}
        }
        async function gastroSalvarVinculo(evento){
            evento.preventDefault();if(perfilAtual?.role!=='administrador')return;const userId=document.getElementById('gastroVinculoUsuario').value,profissionalId=document.getElementById('gastroVinculoMedico').value;
            if(!userId||!profissionalId){exibirToast('Selecione o usuário e o profissional para criar o vínculo.','erro');return;}
            const botao=document.getElementById('btnGastroSalvarVinculo');botao.disabled=true;botao.textContent='Salvando...';
            try{const {error}=await supabaseClient.from('gastro_profissional_acessos').insert({user_id:userId,profissional_id:profissionalId});if(error)throw error;exibirToast('Vínculo médico criado. O usuário já pode acessar todos os exames gastroenterológicos.','sucesso');document.getElementById('formGastroVinculo').reset();await gastroCarregarVinculos();}
            catch(error){exibirToast(mensagemErroAmigavel(error,'Não foi possível criar o vínculo médico. Confira os dados e tente novamente.'),'erro');}
            finally{botao.disabled=false;botao.innerHTML='<i class="fa-solid fa-link mr-2"></i>Vincular médico';}
        }
        async function gastroAlternarVinculo(id,ativo){
            if(perfilAtual?.role!=='administrador')return;
            try{const {error}=await supabaseClient.from('gastro_profissional_acessos').update({ativo:ativo}).eq('id',id);if(error)throw error;exibirToast(ativo?'Acesso médico reativado.':'Acesso médico desativado.','sucesso');await gastroCarregarVinculos();}
            catch(error){exibirToast(mensagemErroAmigavel(error,'Não foi possível atualizar o vínculo médico. Tente novamente.'),'erro');}
        }
        function gastroEhProcedimentoRegular(nome){
            const n=String(nome||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toUpperCase();
            return /(ENDOSCOPIA DIGESTIVA|COLONOSCOPIA|RETOSSIGMOIDOSCOPIA|GASTROSTOMIA ENDOSCOPICA|TROCA DE SONDA DE GASTROSTOMIA|DILATACAO DE ESOFAGO|TUBO DIGESTIVO)/.test(n);
        }

        function gastroLimparMedicoRegular(){
            const campo=document.getElementById('regularGastroMedico');
            if(campo)campo.value='';
            regularAtualizarNavegacaoData();
        }
        async function gastroAtualizarMedicoRegular(){
            const wrap=document.getElementById('regularGastroMedicoWrap'),campo=document.getElementById('regularGastroMedico');
            if(!wrap||!campo)return;
            wrap.classList.remove('hidden');campo.required=true;
            if(!gastroMedicosRegulacaoCache){
                campo.innerHTML='<option value="">Carregando médicos...</option>';
                try{
                    const {data,error}=await supabaseClient.from('profissionais').select('id,nome,crm,especialidade').eq('ativo',true).eq('grupo','Cirurgiao').order('nome');
                    if(error)throw error;
                    gastroMedicosRegulacaoCache=data||[];
                }catch(error){
                    console.error('Falha ao carregar médicos da Regulação:',error);
                    campo.innerHTML='<option value="">Falha ao carregar médicos</option>';
                    exibirToast('Não foi possível carregar os médicos ativos.','erro');return;
                }
            }
            const selecionado=campo.value;
            campo.innerHTML='<option value="">Selecione o médico responsável</option>'+gastroMedicosRegulacaoCache.map(p=>'<option value="'+p.id+'">'+escaparHtml(p.nome)+(p.crm?' · CRM '+escaparHtml(p.crm):'')+'</option>').join('');
            if(gastroMedicosRegulacaoCache.some(p=>p.id===selecionado))campo.value=selecionado;
            if(!gastroMedicosRegulacaoCache.length)campo.innerHTML='<option value="">Nenhum médico cirurgião ativo cadastrado</option>';
            regularAtualizarNavegacaoData();
        }

        // Cache de telas mantido somente em memória e isolado por usuário autenticado.
        let cpamCacheTelasUsuarioId=null;
        const cpamTelasInicializadas=new Map();
        const cpamScrollTelas=new Map();
        let cpamUltimoDestinoVisivel=null;
        function cpamTelasGarantirUsuario(){
            const id=usuarioAtual?.id||'sem-usuario';
            if(cpamCacheTelasUsuarioId!==id){cpamTelasInicializadas.clear();cpamScrollTelas.clear();cpamUltimoDestinoVisivel=null;cpamCacheTelasUsuarioId=id;}
            return id;
        }
        function cpamTelasExecutarUmaVez(chave,acao,tempoMinimo=500){
            const usuarioId=cpamTelasGarantirUsuario(),chaveCompleta=usuarioId+':'+chave;
            if(cpamTelasInicializadas.has(chaveCompleta))return cpamTelasInicializadas.get(chaveCompleta);
            const tarefa=cpamExecutarComLoading(acao,tempoMinimo);
            cpamTelasInicializadas.set(chaveCompleta,tarefa);
            tarefa.catch(erro=>{cpamTelasInicializadas.delete(chaveCompleta);console.error('Erro ao inicializar a tela '+chave+':',erro);});
            return tarefa;
        }

        function navegarSistema(destino,atualizarHistorico=true){
            // Módulos clínicos não bloqueiam o login nem a abertura do Acesso Rápido.
            // Carregá-los somente quando o usuário entrar em uma área que depende deles.
            window.__cpamDestinoSolicitado=destino;
            const destinosClinicosComModulos=['controleBiopsias','pendenciasBloco'];
            if(destinosClinicosComModulos.includes(destino)&&!window.__cpamModulosClinicosCarregados){
                if(!window.__cpamCarregamentoClinicoEmCurso){
                    window.__cpamCarregamentoClinicoEmCurso=cpamCarregarModulosClinicos().catch(erro=>{console.error('Falha ao carregar módulos clínicos sob demanda:',erro);exibirToast('Não foi possível carregar um recurso clínico. Tente novamente.','erro');return false;}).finally(()=>{window.__cpamCarregamentoClinicoEmCurso=null;});
                }
                const carregamento=window.__cpamCarregamentoClinicoEmCurso;
                if(carregamento){
                    const destinoSolicitado=destino;
                    void carregamento.then(resultado=>{if(resultado!==false&&window.__cpamModulosClinicosCarregados&&window.__cpamDestinoSolicitado===destinoSolicitado)navegarSistema(destinoSolicitado,atualizarHistorico);});
                    return;
                }
            }
            const cpamUsuarioCache=cpamTelasGarantirUsuario();
            const cpamAcompanharTarefa=(acao,tempoMinimo=500,subchave='')=>cpamTelasExecutarUmaVez(destino+(subchave?':'+subchave:''),acao,tempoMinimo);
            const podeEditar=perfilAtual&&(cpamTemCapacidade('coordenacao')||cpamTemCapacidade('cadastro'));
            const podeAdministrar=perfilAtual&&perfilAtual.role==='administrador';
            const moduloDestino=cpamModuloPorDestino(destino);
            if(moduloDestino&&!cpamTemModulo(moduloDestino)){exibirToast('Seu usuário não possui permissão para acessar esta área.','erro');fecharMenuLateral();return;}
            // A tela inicial deve ser exclusiva da rota /inicio. Oculte-a diretamente
            // também por estilo inline para evitar que regras de layout a mantenham visível.
            const secaoInicio=document.getElementById('secInicio');
            if(secaoInicio){
                if(destino==='inicio'){
                    secaoInicio.classList.remove('hidden');
                    secaoInicio.style.removeProperty('display');
                }else{
                    secaoInicio.classList.add('hidden');
                    secaoInicio.style.setProperty('display','none','important');
                }
            }
            if(['auditoria','usuarios','vinculosProfissionais'].includes(destino)&&!podeAdministrar){exibirToast('Acesso restrito ao perfil Administrador.','erro');return;}
            if(destino==='agendaProcedimentos'&&!cpamTemCapacidade('coordenacao')){exibirToast('A Agenda de procedimentos é exclusiva da Coordenação e Administração.','erro');return;}
            if(destino==='regularCirurgia'&&!(cpamTemCapacidade('regulacao')||cpamTemCapacidade('coordenacao'))){exibirToast('A tela Regular Cirurgia é exclusiva da Regulação, com acesso excepcional do Coordenador e Administrador.','erro');return;}
            if(destino==='pacientesRegulados'&&!(cpamTemCapacidade('regulacao')||cpamTemCapacidade('coordenacao'))){exibirToast('Pacientes Regulados é uma área exclusiva da Regulação, com acesso excepcional do Coordenador e Administrador.','erro');return;}
            if(['gastro','gastroPacientes'].includes(destino)&&!acessoGastroAtual){exibirToast('Seu usuário ainda não possui acesso à Gastroenterologia.','erro');return;}
            if(destino==='medicos'&&!podeEditar){exibirToast('Seu perfil não permite acessar os profissionais.','erro');return;}
            if(destino==='pesquisa'&&atualizarHistorico)definirRota('/pesquisar-paciente',false);
            if(destino==='novoPaciente'&&atualizarHistorico)definirRota('/pacientes/novo',false);
            const rotasDestino={'vinculosProfissionais':'/vinculos-profissionais','inicio':'/inicio','pacientesAgendadosHoje':'/pacientes-agendados-hoje','pendenciasBloco':'/pendencias-bloco','controleBiopsias':'/controle-biopsias','agendamentos':'/agendamentos-eletivos','regularCirurgia':'/regular-cirurgia','pacientesRegulados':'/pacientes-regulados','agendaProcedimentos':'/agenda-procedimentos','gastro':'/gastroenterologia','gastroPacientes':'/gastroenterologia/pacientes','cancelamentos':'/cancelamentos','dashboards':'/dashboards','auditoria':'/auditoria','usuarios':'/usuarios','novoUsuarioAdmin':'/usuarios/novo','medicos':'/profissionais','mapaCirurgico':'/mapa-cirurgico','uti':'/uti'};
            if(atualizarHistorico&&rotasDestino[destino])definirRota(rotasDestino[destino],false);
            if(destino!=='novoPaciente'&&location.hash.startsWith('#/pacientes/novo'))history.replaceState({tela:'app'},'',location.pathname+location.search);
            if(destino==='registro'&&!(podeEditar||cpamTemCapacidade('bloco'))){exibirToast('Seu usuário não possui permissão para registrar cirurgias.','erro');fecharMenuLateral();return;}
            if(['medicos','novoPaciente'].includes(destino)&&!podeEditar){exibirToast('Seu perfil não permite acessar esta função.','erro');fecharMenuLateral();return;}
            if(cpamUltimoDestinoVisivel==='regularCirurgia'&&destino!=='regularCirurgia'){
                // Ao sair da Regulação, limpar somente a busca por CPF/CNS.
                // Os dados do paciente já preenchidos no formulário permanecem intactos.
                const campoBuscaSISREG=document.getElementById('regularBuscaPaciente');
                if(sisregConsultaController){
                    const controllerBusca=sisregConsultaController;
                    sisregConsultaController=null;
                    if(sisregConsultaProgressTimer){clearInterval(sisregConsultaProgressTimer);sisregConsultaProgressTimer=null;}
                    if(!controllerBusca.signal.aborted)controllerBusca.abort();
                    const botaoBusca=document.getElementById('btnConsultarSISREG');
                    if(botaoBusca){botaoBusca.disabled=false;botaoBusca.innerHTML='<i class="fa-solid fa-magnifying-glass mr-2"></i>Buscar paciente';}
                }
                if(campoBuscaSISREG){campoBuscaSISREG.value='';campoBuscaSISREG.disabled=false;campoBuscaSISREG.classList.remove('border-rose-500','ring-1','ring-rose-300');campoBuscaSISREG.classList.add('border-emerald-300');campoBuscaSISREG.removeAttribute('aria-invalid');}
                const erroBuscaSISREG=document.getElementById('regularBuscaErro');
                if(erroBuscaSISREG){erroBuscaSISREG.textContent='';erroBuscaSISREG.classList.add('hidden');}
                const resultadoLocalSISREG=document.getElementById('sisregLocalResultado');
                if(resultadoLocalSISREG){resultadoLocalSISREG.innerHTML='';resultadoLocalSISREG.classList.add('hidden');}
                const resultadoSISREG=document.getElementById('regularResultadosSISREG');
                if(resultadoSISREG)resultadoSISREG.classList.add('hidden');
            }
            if(cpamUltimoDestinoVisivel&&cpamUltimoDestinoVisivel!==destino)cpamScrollTelas.set(cpamUsuarioCache+':'+cpamUltimoDestinoVisivel,window.scrollY);
            ['secInicio','secVinculosProfissionais','secFormulario','secProfissionais','secCadastroProfissional','secCadastroCirurgia','secConfirmacaoCirurgia','secDetalhesCirurgia','secPacientes','secHistoricoCirurgias','secCadastroPaciente','secAdmin','secAuditoria','secCancelamentos','secDashboards','secAgendamentosEletivos','secAgendaProcedimentos','secRegularCirurgia','secPacientesRegulados','secPacientesAgendadosHoje','secPendenciasBloco','secMapaCirurgico','secUTI','secGastro','secControleBiopsias','secLaudoApac','secOdontologia'].forEach(function(id){const el=document.getElementById(id);if(el){el.classList.add('hidden');el.style.setProperty('display','none','important');}});
            if(destino==='inicio'){(function(el){if(el){el.classList.remove('hidden');el.style.removeProperty('display');}})(document.getElementById('secInicio'));if(agendaEletivaRegistros.length)atualizarBadgesAcessoRapido();}
            else if(destino==='agendamentos'){(function(el){if(el){el.classList.remove('hidden');el.style.removeProperty('display');}})(document.getElementById('secAgendamentosEletivos'));cpamAcompanharTarefa(()=>inicializarAgendaEletiva());}
            else if(destino==='pacientesAgendadosHoje'){(function(el){if(el){el.classList.remove('hidden');el.style.removeProperty('display');}})(document.getElementById('secPacientesAgendadosHoje'));cpamExecutarComLoading(()=>inicializarPacientesAgendadosHoje(),0).catch(erro=>console.error('Erro ao atualizar as cirurgias do dia:',erro));}
            else if(destino==='pendenciasBloco'){(function(el){if(el){el.classList.remove('hidden');el.style.removeProperty('display');}})(document.getElementById('secPendenciasBloco'));pendenciasBlocoPagina=1;const tabela=document.getElementById('pendenciasBlocoTabela');if(tabela)tabela.innerHTML='<div class="py-8 text-center text-xs text-slate-500"><i class="fa-solid fa-spinner fa-spin mr-2"></i>Carregando pendências...</div>';void cpamExecutarComLoading(()=>carregarPendenciasBloco(),150).catch(erro=>{console.error('Falha ao iniciar Pendências do Bloco:',erro);const lista=document.getElementById('pendenciasBlocoTabela');if(lista)lista.innerHTML='<div class="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800"><strong>Não foi possível carregar as pendências.</strong><p class="mt-1 text-xs">'+escaparHtml(erro?.message||'Tente atualizar a tela.')+'</p></div>';});if(typeof window.cpamBiopsiasCarregarPendenciasBloco==='function')void window.cpamBiopsiasCarregarPendenciasBloco();}
            else if(destino==='controleBiopsias'){(function(el){if(el){el.classList.remove('hidden');el.style.removeProperty('display');}})(document.getElementById('secControleBiopsias'));cpamAcompanharTarefa(()=>window.cpamBiopsiasCarregar?.());}
            else if(destino==='mapaCirurgico'){(function(el){if(el){el.classList.remove('hidden');el.style.removeProperty('display');}})(document.getElementById('secMapaCirurgico'));cpamAcompanharTarefa(()=>mapaCirurgicoInicializar());}
            else if(destino==='uti'){(function(el){if(el){el.classList.remove('hidden');el.style.removeProperty('display');}})(document.getElementById('secUTI'));utiVisao='mensal';utiIrHoje();cpamExecutarComLoading(()=>utiCarregar(),150).catch(erro=>{console.error('Falha ao carregar Gestão de UTI:',erro);const el=document.getElementById('utiCalendario');if(el)el.innerHTML='<div class="rounded-xl border border-rose-200 bg-rose-50 p-4 text-xs text-rose-800">Não foi possível carregar a programação de UTI. '+escaparHtml(erro?.message||'Tente atualizar a tela.')+'</div>';});}
            else if(destino==='regularCirurgia'){(function(el){if(el){el.classList.remove('hidden');el.style.removeProperty('display');}})(document.getElementById('secRegularCirurgia'));cpamTelasExecutarUmaVez('regularCirurgia',()=>{inicializarFormularioRegular();regularAtualizarResumoProcedimento();},0);cpamTelasExecutarUmaVez('regularCirurgiaMedicos',()=>gastroAtualizarMedicoRegular(),0);if(!sisregStatusPromise){atualizarBadgeSISREG('verificando');void verificarStatusSISREG(true);}}
            else if(destino==='pacientesRegulados'){(function(el){if(el){el.classList.remove('hidden');el.style.removeProperty('display');}})(document.getElementById('secPacientesRegulados'));
                // Pacientes Regulados precisa consultar novamente ao entrar na tela.
                // Não usar o cache de inicialização única: ele pode devolver uma tarefa
                // já concluída sem substituir o placeholder inicial de carregamento.
                void cpamExecutarComLoading(()=>reguladosCarregar(),500).catch(erro=>{
                    console.error('Falha ao iniciar Pacientes Regulados:',erro);
                    const lista=document.getElementById('reguladosLista');
                    if(lista)lista.innerHTML='<div class="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800"><strong>Não foi possível iniciar a listagem.</strong><p class="mt-1 text-xs">'+escaparHtml(erro?.message||'Tente atualizar a tela.')+'</p></div>';
                });}
            else if(destino==='agendaProcedimentos'){(function(el){if(el){el.classList.remove('hidden');el.style.removeProperty('display');}})(document.getElementById('secAgendaProcedimentos'));cpamAcompanharTarefa(()=>agendaProcedimentosInicializar());}
            else if(destino==='gastro'){(function(el){if(el){el.classList.remove('hidden');el.style.removeProperty('display');}})(document.getElementById('secGastro'));document.getElementById('gastroPainelPrincipal').classList.remove('hidden');document.getElementById('gastroPesquisaPacientes').classList.add('hidden');document.getElementById('gastroProntuarioPaciente').classList.add('hidden');document.getElementById('gastroListaPacientesRoute').classList.remove('hidden');document.getElementById('gastroAdminVinculos').classList.remove('hidden');document.getElementById('gastroFluxoTrabalho').classList.remove('hidden');cpamAcompanharTarefa(()=>carregarGastro());const laudoRota=new URLSearchParams(location.search).get('laudo');if(laudoRota)cpamAcompanharTarefa(()=>gastroAbrirEditorLaudo(laudoRota));}
            else if(destino==='gastroPacientes'){(function(el){if(el){el.classList.remove('hidden');el.style.removeProperty('display');}})(document.getElementById('secGastro'));document.getElementById('gastroPainelPrincipal').classList.add('hidden');document.getElementById('gastroPesquisaPacientes').classList.remove('hidden');document.getElementById('gastroProntuarioPaciente').classList.add('hidden');document.getElementById('gastroListaPacientesRoute').classList.remove('hidden');document.getElementById('gastroEditorLaudo').classList.add('hidden');document.getElementById('gastroEditorEDA').classList.add('hidden');document.getElementById('gastroEditorColon').classList.add('hidden');document.getElementById('gastroTodosDocumentos').classList.add('hidden');document.getElementById('gastroArquivoHistorico').classList.add('hidden');document.getElementById('gastroAdminVinculos').classList.add('hidden');document.getElementById('gastroFluxoTrabalho').classList.add('hidden');cpamAcompanharTarefa(()=>gastroCarregarPacientesPesquisa());}
            else if(destino==='registro'){document.getElementById('secFormulario').classList.remove('hidden');}
            else if(destino==='medicos'){document.getElementById('secProfissionais').classList.remove('hidden');cpamAcompanharTarefa(()=>carregarProfissionais());}
            else if(destino==='pesquisa'){(function(el){if(el){el.classList.remove('hidden');el.style.removeProperty('display');}})(document.getElementById('secPacientes'));cpamExecutarComLoading(()=>carregarPacientes(),1000).catch(erro=>console.error('Erro ao carregar a pesquisa de pacientes:',erro));}
            else if(destino==='novoPaciente'){const telaCadastro=document.getElementById('secCadastroPaciente');if(telaCadastro){telaCadastro.classList.remove('hidden');telaCadastro.style.removeProperty('display');}pacienteHistoricoAtual=null;void abrirCadastroPaciente();}
            else if(destino==='cancelamentos'){(function(el){if(el){el.classList.remove('hidden');el.style.removeProperty('display');}})(document.getElementById('secCancelamentos'));cpamAcompanharTarefa(()=>carregarCancelamentos());}
            else if(destino==='dashboards'){(function(el){if(el){el.classList.remove('hidden');el.style.removeProperty('display');}})(document.getElementById('secDashboards'));cpamAcompanharTarefa(()=>carregarDashboard());}
            else if(destino==='auditoria'){(function(el){if(el){el.classList.remove('hidden');el.style.removeProperty('display');}})(document.getElementById('secAuditoria'));cpamAcompanharTarefa(()=>carregarAuditoria());}
            else if(destino==='usuarios'){(function(el){if(el){el.classList.remove('hidden');el.style.removeProperty('display');}})(document.getElementById('secAdmin'));cpamAcompanharTarefa(()=>Promise.all([carregarUsuarios(),cpamCarregarListaPermissoesAdmin()]));}
            else if(destino==='novoUsuarioAdmin'){document.getElementById('secAdminCriarUsuario').classList.remove('hidden');}
            else if(destino==='vinculosProfissionais'){(function(el){if(el){el.classList.remove('hidden');el.style.removeProperty('display');}})(document.getElementById('secVinculosProfissionais'));cpamAcompanharTarefa(()=>carregarVinculosProfissionais());}
            const btnPacientesReguladosPesquisa=document.getElementById('btnPacientesReguladosPesquisa');if(btnPacientesReguladosPesquisa)btnPacientesReguladosPesquisa.classList.toggle('hidden',!perfilAtual||!['administrador','regulacao','coordenacao'].includes(perfilAtual.role));
            document.querySelectorAll('#menuLateral [data-nav]').forEach(function(btn){const ativo=btn.getAttribute('data-nav')===destino;btn.classList.toggle('nav-ativo',ativo);btn.setAttribute('aria-current',ativo?'page':'false');});
            fecharMenuLateral();cpamUltimoDestinoVisivel=destino;const cpamChaveScrollDestino=cpamUsuarioCache+':'+destino;if(destino==='regularCirurgia'){// Ao entrar em um novo agendamento, sempre iniciar no topo; não reaproveitar a rolagem da visita anterior.
                cpamScrollTelas.delete(cpamChaveScrollDestino);window.scrollTo({top:0,behavior:'auto'});
            }else{const cpamScrollSalvo=cpamScrollTelas.get(cpamChaveScrollDestino);if(typeof cpamScrollSalvo==='number')window.scrollTo({top:cpamScrollSalvo,behavior:'auto'});else window.scrollTo({top:0,behavior:'smooth'});}
        }
        function alternarPainelUsuarios(){
            if(!perfilAtual||perfilAtual.role!=='administrador')return;
            navegarSistema('usuarios');
        }
        async function carregarUsuarios(){
            if(!perfilAtual||perfilAtual.role!=='administrador')return;
            cpamLoadingAtualizar(12,'Consultando usuários','Buscando contas e permissões cadastradas');
            const corpo=document.getElementById('gridUsuarios');
            corpo.innerHTML='<tr><td colspan="7" class="p-4 text-center text-slate-400">Carregando...</td></tr>';
            const {data,error}=await supabaseClient.from('user_profiles').select('user_id,email,full_name,nickname,cpf,institutional_function,role,active,approval_status,password_setup_required,created_at').order('created_at',{ascending:true});
            if(error){corpo.innerHTML='<tr><td colspan="7" class="p-4 text-center text-rose-600"></td></tr>';corpo.querySelector('td').textContent=error.message;return;}
            cpamLoadingAtualizar(88,'Organizando usuários','Montando a lista de contas e acessos');
            corpo.innerHTML=(data||[]).map(function(p){
                const opts=Object.keys(ROTULOS_PERFIL).map(function(role){return '<option value="'+role+'"'+(p.role===role?' selected':'')+'>'+ROTULOS_PERFIL[role]+'</option>';}).join('');
                return '<tr><td data-label="E-mail" class="cpam-user-email-cell p-3 font-medium break-all"><span class="cpam-user-email-value"><i class="fa-solid fa-envelope mr-2" aria-hidden="true"></i>'+escaparHtml(p.email||'E-mail não informado')+'</span></td><td data-label="Nome" class="p-3"><input id="nome-usuario-'+p.user_id+'" value="'+escaparHtml(p.full_name||'')+'" placeholder="Nome completo" class="w-full min-w-0 rounded-lg border border-slate-300 p-2 text-xs" maxlength="120"></td>'+
                    '<td data-label="CPF" class="p-3"><input id="cpf-usuario-'+p.user_id+'" value="'+escaparHtml(p.cpf||'')+'" placeholder="CPF" inputmode="numeric" class="w-full min-w-0 rounded-lg border border-slate-300 p-2 text-xs" maxlength="14"></td>'+
                    '<td data-label="Função no Arlinda" class="p-3"><input id="funcao-usuario-'+p.user_id+'" value="'+escaparHtml(p.institutional_function||'')+'" placeholder="Função no Arlinda" class="w-full min-w-0 rounded-lg border border-slate-300 p-2 text-xs" maxlength="120"></td>'+
                    '<td data-label="Perfil" class="p-3"><select id="role-'+p.user_id+'" class="w-full min-w-0 rounded-lg border border-slate-300 p-2 text-xs">'+opts+'</select></td>'+
                    '<td data-label="Autorização" class="p-3"><select id="approval-'+p.user_id+'" class="w-full min-w-0 rounded-lg border border-slate-300 p-2 text-xs"><option value="pending"'+(p.approval_status==='pending'?' selected':'')+'>Aguardando autorização</option><option value="active"'+(p.approval_status==='active'?' selected':'')+'>Autorizado</option><option value="blocked"'+(p.approval_status==='blocked'?' selected':'')+'>Suspenso</option></select></td>'+
                    '<td data-label="Ações" class="p-3"><div class="cpam-user-actions flex flex-wrap gap-2"><button onclick="salvarPerfilUsuario(&quot;'+p.user_id+'&quot;)" class="rounded-lg bg-teal-700 px-3 py-2 text-xs font-semibold text-white">Salvar</button>'+(p.password_setup_required?'<button onclick="gerarNovoLinkSenha(&quot;'+p.user_id+'&quot;)" class="rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-800"><i class="fa-solid fa-link mr-1"></i>Gerar novo link inicial</button>':'')+'<button onclick="enviarLinkRedefinicao(&quot;'+encodeURIComponent(p.email||'')+'&quot;)" class="rounded-lg border border-blue-200 bg-blue-50 px-3 py-2 text-xs font-semibold text-blue-800"><i class="fa-solid fa-key mr-1"></i>Redefinir senha</button></div></td></tr>';
            }).join('')||'<tr><td colspan="7" class="p-4 text-center text-slate-400">Nenhum usuário cadastrado.</td></tr>';
        }
        async function carregarVinculosProfissionais(){
            if(!perfilAtual||perfilAtual.role!=='administrador')return;
            cpamLoadingAtualizar(12,'Consultando vínculos','Buscando usuários e profissionais ativos');
            const alvo=document.getElementById('gridVinculosProfissionais');
            alvo.innerHTML='<div class="rounded-xl border border-dashed border-slate-300 p-6 text-center text-xs text-slate-500">Carregando usuários e profissionais...</div>';
            try{
                const [usuarios,profissionais]=await Promise.all([
                    supabaseClient.from('user_profiles').select('user_id,email,full_name,role,active,profissional_id').order('created_at',{ascending:true}),
                    supabaseClient.from('profissionais').select('id,nome,crm,especialidade,ativo').eq('ativo',true).not('crm','is',null).order('nome')
                ]);
                if(usuarios.error)throw usuarios.error;
                if(profissionais.error)throw profissionais.error;
                cpamLoadingAtualizar(82,'Organizando vínculos','Verificando disponibilidade dos profissionais');
                const listaProfissionais=(profissionais.data||[]).filter(p=>String(p.crm||'').trim());
                const usados=new Set((usuarios.data||[]).filter(u=>u.profissional_id).map(u=>u.profissional_id));
                alvo.innerHTML=(usuarios.data||[]).map(u=>{
                    const atual=listaProfissionais.find(p=>p.id===u.profissional_id);
                    const opcoes=['<option value="">Sem vínculo profissional</option>'].concat(listaProfissionais.map(p=>{
                        const ocupado=usados.has(p.id)&&p.id!==u.profissional_id;
                        return '<option value="'+escaparHtml(p.id)+'"'+(p.id===u.profissional_id?' selected':'')+(ocupado?' disabled':'')+'>'+escaparHtml(p.nome)+' · CRM '+escaparHtml(p.crm)+(p.especialidade?' · '+escaparHtml(p.especialidade):'')+(ocupado?' · já vinculado':'')+'</option>';
                    })).join('');
                    return '<article class="rounded-xl border border-slate-200 bg-white p-4 shadow-sm"><div class="flex flex-wrap items-start justify-between gap-2"><div class="min-w-0"><strong class="block break-all text-sm text-slate-800">'+escaparHtml(u.full_name||u.email)+'</strong><span class="mt-1 block break-all text-[11px] text-slate-500">'+escaparHtml(u.email)+'</span></div><span class="rounded-full border px-2 py-1 text-[9px] font-bold '+(u.active?'border-emerald-200 bg-emerald-50 text-emerald-700':'border-slate-200 bg-slate-100 text-slate-500')+'">'+(u.active?'Ativo':'Suspenso')+' · '+escaparHtml(ROTULOS_PERFIL[u.role]||u.role)+'</span></div><label class="mt-3 block text-[10px] font-extrabold uppercase tracking-wide text-slate-600" for="vinculo-prof-'+u.user_id+'">Profissional com CRM</label><div class="mt-1 flex flex-col gap-2 sm:flex-row"><select id="vinculo-prof-'+u.user_id+'" class="min-w-0 flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-xs text-slate-700">'+opcoes+'</select><button type="button" onclick="salvarVinculoProfissional(&quot;'+u.user_id+'&quot;)" class="rounded-lg bg-teal-700 px-4 py-2.5 text-xs font-bold text-white hover:bg-teal-800">Salvar vínculo</button></div>'+(atual?'<p class="mt-2 text-[10px] text-emerald-700"><i class="fa-solid fa-circle-check mr-1"></i>Vinculado a '+escaparHtml(atual.nome)+' · CRM '+escaparHtml(atual.crm)+'</p>':'<p class="mt-2 text-[10px] text-slate-400">Sem vínculo. Este usuário não poderá emitir receitas.</p>')+'</article>';
                }).join('')||'<div class="rounded-xl border border-dashed border-slate-300 p-6 text-center text-xs text-slate-500">Nenhuma conta cadastrada.</div>';
            }catch(e){
                console.error('Erro ao carregar vínculos profissionais:',e);
                alvo.innerHTML='<div class="rounded-xl border border-rose-200 bg-rose-50 p-4 text-xs text-rose-700">'+escaparHtml(mensagemErroAmigavel(e,'Não foi possível carregar os vínculos.'))+'</div>';
            }
        }
        async function salvarVinculoProfissional(userId){
            if(!perfilAtual||perfilAtual.role!=='administrador')return;
            const seletor=document.getElementById('vinculo-prof-'+userId);
            if(!seletor)return;
            const profissionalId=seletor.value||null;
            const botao=seletor.parentElement.querySelector('button');
            if(botao){botao.disabled=true;botao.textContent='Salvando...';}
            try{
                const {error}=await supabaseClient.from('user_profiles').update({profissional_id:profissionalId}).eq('user_id',userId);
                if(error)throw error;
                exibirToast(profissionalId?'Vínculo profissional salvo com sucesso.':'Vínculo profissional removido.','sucesso');
                await carregarVinculosProfissionais();
            }catch(e){
                console.error('Erro ao salvar vínculo profissional:',e);
                exibirToast(mensagemErroAmigavel(e,'Não foi possível salvar o vínculo. Verifique se o profissional possui CRM e está ativo.'),'erro');
                if(botao){botao.disabled=false;botao.textContent='Salvar vínculo';}
            }
        }
        function alternarAuditoria(){
            if(!perfilAtual||perfilAtual.role!=='administrador')return;
            navegarSistema('auditoria');
        }
        async function carregarAuditoria(){
            if(!perfilAtual||perfilAtual.role!=='administrador')return;
            cpamLoadingAtualizar(12,'Consultando auditoria','Buscando os registros recentes de atividade');
            const corpo=document.getElementById('gridAuditoria');
            corpo.innerHTML='<tr><td colspan="5" class="p-4 text-center text-slate-400">Carregando...</td></tr>';
            const {data,error}=await supabaseClient.from('audit_logs')
                .select('occurred_at,actor_email,action,record_id,changed_fields')
                .order('occurred_at',{ascending:false}).limit(100);
            if(error){corpo.innerHTML='<tr><td colspan="5" class="p-4 text-center text-rose-600"></td></tr>';corpo.querySelector('td').textContent=error.message;return;}
            cpamLoadingAtualizar(88,'Organizando auditoria','Montando a tabela de atividades');
            corpo.innerHTML=(data||[]).map(function(log){
                const dataHora=log.occurred_at?new Date(log.occurred_at).toLocaleString('pt-BR'):'-';
                const campos=(log.changed_fields||[]).join(', ')||'-';
                return '<tr><td class="p-3 whitespace-nowrap">'+escaparHtml(dataHora)+'</td><td class="p-3">'+escaparHtml(log.actor_email||'Sistema')+'</td>'+
                    '<td class="p-3 font-semibold">'+escaparHtml(log.action)+'</td><td class="p-3 font-mono">'+escaparHtml(log.record_id||'-')+'</td>'+
                    '<td class="p-3">'+escaparHtml(campos)+'</td></tr>';
            }).join('')||'<tr><td colspan="5" class="p-4 text-center text-slate-400">Nenhuma operação registrada ainda.</td></tr>';
            cpamLoadingAtualizar(95,'Auditoria pronta','Registros de atividade disponíveis');
        }
        async function enviarLinkRedefinicao(emailCodificado){if(!perfilAtual||perfilAtual.role!=='administrador')return;const email=decodeURIComponent(emailCodificado||'');if(!email)return;const {error}=await supabaseClient.auth.resetPasswordForEmail(email,{redirectTo:'https://cirurgiascpam.vercel.app/login?redefinir-senha=1'});if(error){exibirToast(mensagemErroAmigavel(error,'Não foi possível enviar o link de redefinição. Confira o e-mail e tente novamente.'),'erro');return;}exibirToast('Link de redefinição enviado para '+email+'.','sucesso');}
        async function salvarPerfilUsuario(id){
            if(!perfilAtual||perfilAtual.role!=='administrador')return;
            const botoes=Array.from(document.querySelectorAll('#gridUsuarios button'));
            const botao=botoes.find(b=>b.getAttribute('onclick')?.includes(id)&&b.textContent.includes('Salvar'));
            const role=document.getElementById('role-'+id).value;
            const approval_status=document.getElementById('approval-'+id).value;
            const full_name=document.getElementById('nome-usuario-'+id).value.trim();
            const cpf=(document.getElementById('cpf-usuario-'+id).value||'').replace(/\D/g,'');
            const institutional_function=document.getElementById('funcao-usuario-'+id).value.trim();
            if(botao){botao.disabled=true;botao.textContent='Salvando...';}
            try{
                const {data,error}=await supabaseClient.functions.invoke('cpam-admin-create-user',{
                    body:{action:'update_profile',user_id:id,role,approval_status,full_name,cpf,institutional_function}
                });
                if(error){let msg='Não foi possível salvar as alterações do usuário.';try{const r=await error.context?.json();if(r?.error)msg=r.error;}catch(_){}throw new Error(msg);}
                if(!data?.ok)throw new Error(data?.error||'Não foi possível salvar as alterações do usuário.');
                const active=approval_status==='active';
                exibirToast(active?'Usuário autorizado e alterações salvas.':'Alterações do usuário salvas.','sucesso');
                if(id===usuarioAtual.id&&(!active||role!=='administrador')){
                    await supabaseClient.auth.signOut();mostrarLogin();return;
                }
                if(id===usuarioAtual.id){
                    perfilAtual.full_name=full_name;
                    document.getElementById('usuarioEmail').textContent=full_name||usuarioAtual.email||perfilAtual.email;
                    document.getElementById('sidebarNomeUsuario').textContent=full_name||usuarioAtual.email||perfilAtual.email;
                }
                await carregarUsuarios();
            }catch(error){
                console.error('Erro ao salvar perfil do usuário:',error);
                exibirToast(error.message||'Não foi possível salvar as alterações do usuário.','erro');
            }finally{if(botao){botao.disabled=false;botao.textContent='Salvar';}}
        }
