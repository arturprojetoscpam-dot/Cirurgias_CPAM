(function(){
'use strict';
const TABLE='cpam_avaliacoes_odontologicas';
let pacienteAtual=null,registroAtual=null,frame=null,modoImpressao=false,mensagemHandler=null,aguardandoEstado=null,frameReady=false,contextoPendente=null;
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const hoje=()=>{const d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');};
const dataBR=v=>{if(!v)return '—';const p=String(v).slice(0,10).split('-');return p.length===3?p[2]+'/'+p[1]+'/'+p[0]:v;};
function aviso(msg,tipo){const el=document.getElementById('cpamOdontoAviso');if(!el)return;el.textContent=msg;el.className='cpam-odonto-alert '+(tipo||'');el.hidden=false;window.clearTimeout(el._timer);el._timer=setTimeout(()=>{el.hidden=true;},6500);}
function pacienteResumo(p){return {id:p.id,nome_paciente:p.nome_paciente||'',codigo_paciente:p.codigo_paciente||null,numero_cadastro_ambulatorio:p.numero_cadastro_ambulatorio||'',data_nascimento:p.data_nascimento||p.dt_nascimento||p.nascimento||p.dataNascimento||p.birth_date||p.data_nasc||'',cns:p.cns||'',cpf:p.cpf||''};}
const obterPerfil=()=>typeof window.cpamApacGetProfile==='function'?window.cpamApacGetProfile():null;
const podeCriar=()=>{const p=obterPerfil();return !!p&&['administrador','odontologista'].includes(String(p.role||'').trim().toLowerCase());};
async function carregarProfissionaisOdonto(){const r=await supabaseClient.from('profissionais').select('id,nome,crm,cbo,ativo').eq('ativo',true).eq('cbo','223288').order('nome');if(r.error)throw r.error;return r.data||[];}
function idade(nascimento,dataAvaliacao){if(!nascimento||!dataAvaliacao)return '';const n=new Date(String(nascimento).slice(0,10)+'T12:00:00'),d=new Date(String(dataAvaliacao).slice(0,10)+'T12:00:00');if(Number.isNaN(n.getTime())||Number.isNaN(d.getTime())||d<n)return '';let a=d.getFullYear()-n.getFullYear();if(d.getMonth()<n.getMonth()||(d.getMonth()===n.getMonth()&&d.getDate()<n.getDate()))a--;return a>=0?a+' anos':'';}
function dadosIniciais(p){return {paciente:p.nome_paciente||'',prontuario:p.numero_cadastro_ambulatorio||String(p.codigo_paciente||''),idade:idade(p.data_nascimento,hoje()),data:hoje(),hora:new Date().toTimeString().slice(0,5),profissional_id:obterPerfil()?.profissional_id||''};}
function enviarContexto(dados,otherState,imprimir,professionals){if(!frame?.contentWindow)return;const payload={type:'cpam-odontologia-context',patient:pacienteResumo(pacienteAtual),state:dados||dadosIniciais(pacienteAtual),otherState:otherState||{},professionals:professionals||[],print:!!imprimir};if(!frameReady){contextoPendente=payload;return;}frame.contentWindow.postMessage(payload,location.origin);}
function pedirEstado(){return new Promise((resolve,reject)=>{if(!frame?.contentWindow)return reject(new Error('Formulário odontológico ainda não foi carregado.'));clearTimeout(aguardandoEstado?.timer);aguardandoEstado={resolve,reject,timer:setTimeout(()=>{aguardandoEstado=null;reject(new Error('O formulário não respondeu. Atualize a página e tente novamente.'));},8000)};frame.contentWindow.postMessage({type:'cpam-odontologia-get-state'},location.origin);});}
function statusLabel(s){return s==='finalizado'?'Finalizada':'Rascunho';}
async function carregarHistorico(){
 const alvo=document.getElementById('cpamOdontoTabelaBody');if(!alvo||!pacienteAtual)return;
 alvo.innerHTML='<tr><td colspan="5" class="cpam-odonto-table-state">Carregando avaliações…</td></tr>';
 const r=await supabaseClient.from(TABLE).select('id,data_documento,profissional_nome,status,criado_em,atualizado_em').eq('paciente_id',pacienteAtual.id).order('data_documento',{ascending:false}).order('criado_em',{ascending:false}).limit(100);
 if(r.error)throw r.error;
 const lista=r.data||[];
 const novo=document.getElementById('cpamOdontoNovo');if(novo)novo.hidden=!podeCriar();
 const contador=document.getElementById('cpamOdontoTotal');if(contador)contador.textContent=lista.length+' '+(lista.length===1?'avaliação':'avaliações');
 if(!lista.length){alvo.innerHTML='<tr><td colspan="5"><div class="cpam-odonto-empty"><i class="fa-regular fa-folder-open"></i><strong>Nenhuma avaliação odontológica cadastrada</strong><span>Use “Nova avaliação” para iniciar o primeiro registro deste paciente.</span></div></td></tr>';return;}
 alvo.innerHTML=lista.map(x=>'<tr><td data-label="Data"><strong>'+esc(dataBR(x.data_documento))+'</strong></td><td data-label="Profissional">'+esc(x.profissional_nome||'Não informado')+'</td><td data-label="Situação"><span class="cpam-odonto-status '+(x.status==='finalizado'?'finalizado':'rascunho')+'">'+statusLabel(x.status)+'</span></td><td data-label="Atualização">'+esc(dataBR(x.atualizado_em||x.criado_em))+'</td><td data-label="Ações"><div class="cpam-odonto-row-actions"><button type="button" class="cpam-odonto-row-btn" data-open="'+esc(x.id)+'">Abrir</button><button type="button" class="cpam-odonto-row-btn secondary" data-print="'+esc(x.id)+'" aria-label="Imprimir avaliação de '+esc(dataBR(x.data_documento))+'"><i class="fa-solid fa-print"></i></button></div></td></tr>').join('');
 alvo.querySelectorAll('[data-open]').forEach(b=>b.addEventListener('click',()=>abrirRegistro(b.dataset.open)));
 alvo.querySelectorAll('[data-print]').forEach(b=>b.addEventListener('click',()=>imprimirRegistro(b.dataset.print)));
}
function mostrarLista(){
 const lista=document.getElementById('cpamOdontoListaView'),form=document.getElementById('cpamOdontoFormView');
 if(lista)lista.hidden=false;if(form)form.hidden=true;
 const novo=document.getElementById('cpamOdontoNovo');if(novo)novo.hidden=false;
}
function mostrarFormulario(titulo){
 const lista=document.getElementById('cpamOdontoListaView'),form=document.getElementById('cpamOdontoFormView');
 if(lista)lista.hidden=true;if(form)form.hidden=false;
 const novo=document.getElementById('cpamOdontoNovo');if(novo)novo.hidden=true;
 const t=document.getElementById('cpamOdontoFormTitle');if(t)t.textContent=titulo||'Nova avaliação odontológica';
}
function prepararFrame(){
 const host=document.getElementById('cpamOdontoFrameHost');if(!host)return;
 if(document.getElementById('cpamOdontoFrame'))return;
 host.innerHTML='<iframe id="cpamOdontoFrame" title="Ficha de avaliação odontológica" src="/ficha-de-avaliacao-odontologica.html?embedded=1&v=20261229-odonto-toolbar-scroll-1"></iframe>';
 frame=document.getElementById('cpamOdontoFrame');frameReady=false;contextoPendente=null;
 alvoHandler();
}
function montarPagina(){
 const app=document.getElementById('appShell')||document.body;const host=app.querySelector('main')||app;
 let root=document.getElementById('secOdontologia');if(!root){root=document.createElement('section');root.id='secOdontologia';}
 if(root.parentElement!==host)host.appendChild(root);
 root.className='cpam-odonto-page';root.classList.remove('hidden');root.innerHTML='';
 const nome=esc(pacienteAtual.nome_paciente||'Paciente');
 const pront=esc(pacienteAtual.numero_cadastro_ambulatorio||pacienteAtual.codigo_paciente||'—');
 root.innerHTML='<div class="cpam-odonto-shell">'+
 '<header class="cpam-odonto-header"><div class="cpam-odonto-brand"><img src="/ODONTO.webp" alt="Identidade visual do Serviço de Odontologia" onerror="this.style.display=\'none\'"><div><p>CPAM · Assistência especializada</p><h1>Odontologia</h1><span>Avaliações e acompanhamento odontológico</span></div></div><div class="cpam-odonto-actions"><button type="button" class="cpam-odonto-btn cpam-odonto-btn-light" id="cpamOdontoVoltar"><i class="fa-solid fa-arrow-left"></i> Voltar ao prontuário</button><button type="button" class="cpam-odonto-btn cpam-odonto-btn-primary" id="cpamOdontoNovo"><i class="fa-solid fa-plus"></i> Nova avaliação</button></div></header>'+
 '<section class="cpam-odonto-patient-card"><div class="cpam-odonto-patient-top"><div><span class="cpam-odonto-patient-kicker">NOME DO PACIENTE</span><h2 class="cpam-odonto-patient-name">'+nome+'</h2></div><span class="cpam-odonto-patient-badge"><i class="fa-solid fa-shield-heart"></i> Prontuário CPAM</span></div><div class="cpam-odonto-patient-grid"><div class="cpam-odonto-patient-field principal"><span>Prontuário</span><strong>'+pront+'</strong></div><div class="cpam-odonto-patient-field"><span>Data de nascimento</span><strong>'+esc(dataBR(pacienteAtual.data_nascimento))+'</strong></div><div class="cpam-odonto-patient-field"><span>Idade</span><strong>'+esc(idade(pacienteAtual.data_nascimento)||'—')+'</strong></div></div></section>'+
 '<div id="cpamOdontoAviso" class="cpam-odonto-alert" hidden></div>'+\n '<dialog id="cpamOdontoErroDialog" class="cpam-odonto-error-dialog" aria-labelledby="cpamOdontoErroTitulo" aria-describedby="cpamOdontoErroTexto"><div class="cpam-odonto-error-content"><span class="cpam-odonto-error-icon"><i class="fa-solid fa-circle-exclamation"></i></span><h2 id="cpamOdontoErroTitulo">Não foi possível salvar</h2><p id="cpamOdontoErroTexto"></p><div class="cpam-odonto-error-actions"><button type="button" class="cpam-odonto-btn cpam-odonto-btn-light" id="cpamOdontoErroFechar">Fechar</button><button type="button" class="cpam-odonto-btn cpam-odonto-btn-primary" id="cpamOdontoErroIrCampo" hidden>Ir para o campo</button></div></div></dialog>'+
 '<section id="cpamOdontoListaView" class="cpam-odonto-list-card"><div class="cpam-odonto-list-heading"><div><span class="cpam-odonto-kicker">PRONTUÁRIO ODONTOLÓGICO</span><h2>Avaliações registradas</h2><p>Histórico de avaliações deste paciente.</p></div><span id="cpamOdontoTotal" class="cpam-odonto-count">—</span></div><div class="cpam-odonto-table-wrap"><table class="cpam-odonto-table"><thead><tr><th>Data</th><th>Profissional responsável</th><th>Situação</th><th>Última atualização</th><th>Ações</th></tr></thead><tbody id="cpamOdontoTabelaBody"><tr><td colspan="5" class="cpam-odonto-table-state">Carregando avaliações…</td></tr></tbody></table></div></section>'+
 '<section id="cpamOdontoFormView" class="cpam-odonto-form-workspace" hidden><div class="cpam-odonto-form-toolbar"><div><span class="cpam-odonto-kicker">FICHA CLÍNICA</span><h2 id="cpamOdontoFormTitle">Nova avaliação odontológica</h2><p>Preencha os dados e salve como rascunho para continuar depois.</p></div><div class="cpam-odonto-form-actions"><button type="button" class="cpam-odonto-btn cpam-odonto-btn-primary" id="cpamOdontoSalvar" disabled><i class="fa-solid fa-floppy-disk"></i> Salvar rascunho</button><button type="button" class="cpam-odonto-btn cpam-odonto-btn-light" id="cpamOdontoCopiar" disabled><i class="fa-regular fa-copy"></i> Copiar resumo</button><button type="button" class="cpam-odonto-btn cpam-odonto-btn-light" id="cpamOdontoImprimir" disabled><i class="fa-solid fa-print"></i> Imprimir</button><button type="button" class="cpam-odonto-btn cpam-odonto-btn-cancel" id="cpamOdontoCancelar"><i class="fa-solid fa-xmark"></i> Cancelar</button></div></div><div class="cpam-odonto-form"><div id="cpamOdontoFrameHost"></div></div></section>'+
 '</div>';
 frame=null;frameReady=false;contextoPendente=null;registroAtual=null;
 document.getElementById('cpamOdontoVoltar').addEventListener('click',()=>window.cpamOdontologiaVoltar());
 const novoBtn=document.getElementById('cpamOdontoNovo');novoBtn.hidden=!podeCriar();novoBtn.addEventListener('click',iniciarNova);
 document.getElementById('cpamOdontoSalvar').addEventListener('click',()=>salvarAtual());
 document.getElementById('cpamOdontoCopiar').addEventListener('click',()=>{if(frame?.contentWindow)frame.contentWindow.postMessage({type:'cpam-odontologia-copy-request'},location.origin);});
 document.getElementById('cpamOdontoImprimir').addEventListener('click',imprimirAtual);
 document.getElementById('cpamOdontoCancelar').addEventListener('click',cancelarEdicao);\n document.getElementById('cpamOdontoErroFechar').addEventListener('click',()=>document.getElementById('cpamOdontoErroDialog')?.close());\n document.getElementById('cpamOdontoErroIrCampo').addEventListener('click',e=>{const campo=e.currentTarget.dataset.field;document.getElementById('cpamOdontoErroDialog')?.close();focarCampoOdonto(campo);});
 document.getElementById('cpamOdontoErroDialog').addEventListener('close',e=>{const campo=e.currentTarget.dataset.field;if(campo)focarCampoOdonto(campo);});
 alvoHandler();
}
function alvoHandler(){
 if(mensagemHandler)window.removeEventListener('message',mensagemHandler);
 mensagemHandler=async e=>{
  if(e.origin!==location.origin||e.source!==frame?.contentWindow||!e.data)return;
  if(e.data.type==='cpam-odontologia-ready'){
   frameReady=true;const botaoSalvar=document.getElementById('cpamOdontoSalvar');if(botaoSalvar&&(registroAtual?.status==='finalizado'||!podeCriar())){botaoSalvar.disabled=true;if(registroAtual?.status==='finalizado')botaoSalvar.textContent='Avaliação finalizada';}else botaoSalvar?.removeAttribute('disabled');document.getElementById('cpamOdontoImprimir')?.removeAttribute('disabled');
   document.getElementById('cpamOdontoCopiar')?.removeAttribute('disabled');
   if(contextoPendente){const pendente=contextoPendente;contextoPendente=null;frame.contentWindow.postMessage(pendente,location.origin);}
   else enviarContexto(registroAtual?.dados?.state||registroAtual?.dados||dadosIniciais(pacienteAtual),registroAtual?.dados?.otherState||{},modoImpressao);
  }
  if(e.data.type==='cpam-odontologia-frame-height'&&frame){const h=Number(e.data.height);if(Number.isFinite(h)&&h>=300&&h<=16000)frame.style.height=Math.ceil(h)+'px';}
  if(e.data.type==='cpam-odontologia-focus-field'&&e.data.fieldId)focarCampoOdonto(e.data.fieldId);
  if(e.data.type==='cpam-odontologia-state'&&aguardandoEstado){const a=aguardandoEstado;aguardandoEstado=null;clearTimeout(a.timer);a.resolve(e.data.payload||{});}
  if(e.data.type==='cpam-odontologia-print-request')imprimirAtual();
 };
 window.addEventListener('message',mensagemHandler);
}
async function iniciarNova(){
 if(!podeCriar()){aviso('Somente odontologistas e administradores podem criar avaliações.','error');return;}
 registroAtual=null;mostrarFormulario('Nova avaliação odontológica');prepararFrame();
 const titulo=document.getElementById('cpamOdontoFormTitle');if(titulo)titulo.textContent='Nova avaliação odontológica';
 try{const profissionais=await carregarProfissionaisOdonto();const state=dadosIniciais(pacienteAtual);const vinculado=profissionais.find(p=>p.id===state.profissional_id);state.profissional=vinculado?.nome||'';
 const payload={type:'cpam-odontologia-context',patient:pacienteResumo(pacienteAtual),state,otherState:{},professionals:profissionais,print:false};
 if(frameReady)frame.contentWindow.postMessage(payload,location.origin);else contextoPendente=payload;
 }catch(e){console.error(e);aviso('Não foi possível carregar os cirurgiões-dentistas cadastrados. '+(e.message||''),'error');}
}
async function abrirRegistro(id){
 try{
  const r=await supabaseClient.from(TABLE).select('*').eq('id',id).eq('paciente_id',pacienteAtual.id).single();if(r.error)throw r.error;
  registroAtual=r.data;mostrarFormulario(r.data.status==='finalizado'?'Avaliação odontológica · Finalizada':'Editar avaliação odontológica');prepararFrame();
  const d=r.data.dados||{};const professionals=podeCriar()&&r.data.status!=='finalizado'?await carregarProfissionaisOdonto():[];const payload={type:'cpam-odontologia-context',patient:pacienteResumo(pacienteAtual),state:d.state||d,otherState:d.otherState||{},professionals,print:false};
  if(frameReady)frame.contentWindow.postMessage(payload,location.origin);else contextoPendente=payload;
  const b=document.getElementById('cpamOdontoSalvar');if(b)b.innerHTML='<i class="fa-solid fa-floppy-disk"></i> Salvar rascunho';
  if(r.data.status==='finalizado'||!podeCriar()){if(b)b.disabled=true;aviso(r.data.status==='finalizado'?'Esta avaliação está finalizada e será aberta somente para consulta.':'Seu perfil permite consultar e imprimir, mas não criar ou editar avaliações.','success');}
 }catch(e){console.error(e);aviso('Não foi possível abrir esta avaliação: '+(e.message||''),'error');}
}
async function salvarAtual(){
 const b=document.getElementById('cpamOdontoSalvar');
 if(b?.dataset.saving==='1')return null;
 if(b){b.dataset.saving='1';b.disabled=true;b.innerHTML='<i class="fa-solid fa-spinner fa-spin"></i> Salvando…';}
 let campoErro=null;
 try{
  const payload=await pedirEstado();const state=payload.state||{};const data=state.data||hoje();
  if(!podeCriar()){campoErro=null;throw new Error('Somente odontologistas e administradores podem criar ou salvar avaliações.');}
  if(!state.profissional_id||!String(state.profissional||'').trim()){campoErro='profissional';throw new Error('Selecione o profissional responsável na lista de cirurgiões-dentistas.');}
  const user=await supabaseClient.auth.getUser();const uid=user.data?.user?.id;if(!uid)throw new Error('Sessão não identificada. Entre novamente no sistema.');
  const dados={state,otherState:payload.otherState||{}};
  const base={paciente_id:pacienteAtual.id,data_documento:data,dados,snapshot_paciente:pacienteResumo(pacienteAtual),profissional_nome:String(state.profissional||'').trim(),profissional_registro:String(state.profissional_id||''),atualizado_por:uid,atualizado_em:new Date().toISOString(),status:'rascunho'};
  let r;if(registroAtual?.id){r=await supabaseClient.from(TABLE).update(base).eq('id',registroAtual.id).eq('paciente_id',pacienteAtual.id).select('*').single();}
  else{r=await supabaseClient.from(TABLE).insert({...base,criado_por:uid}).select('*').single();}
  if(r.error){campoErro=identificarCampoErro(r.error);throw r.error;}
  registroAtual=r.data;
  if(b)b.innerHTML='<i class="fa-solid fa-check"></i> Salvo';
  aviso('Rascunho salvo no prontuário do paciente. Você poderá continuar depois.','success');
  try{await carregarHistorico();}catch(historyError){console.error('Rascunho salvo, mas o histórico não atualizou:',historyError);}
  return registroAtual;
 }catch(e){
  console.error(e);
  if(!campoErro)campoErro=identificarCampoErro(e);
  abrirModalErroSalvar('Não foi possível salvar a avaliação. '+(e?.message||'Verifique sua conexão e suas permissões.'),campoErro);
  return null;
 }finally{
  if(b){
   delete b.dataset.saving;
   if(registroAtual?.status==='finalizado'){b.disabled=true;b.innerHTML='<i class="fa-solid fa-lock"></i> Avaliação finalizada';}
   else{b.disabled=false;b.innerHTML='<i class="fa-solid fa-floppy-disk"></i> Salvar rascunho';}
  }
 }
}
function identificarCampoErro(error){
 const msg=String(error?.message||error?.details||error?.hint||'').toLowerCase();
 if(/profissional|cirurgião|dentista|cro/.test(msg))return 'profissional';
 if(/data_documento|data da avaliação/.test(msg))return 'data';
 if(/data_nascimento|idade/.test(msg))return 'idade';
 if(/prontuario|prontuário/.test(msg))return 'prontuario';
 if(/paciente_id|paciente/.test(msg))return 'paciente';
 return null;
}
function abrirModalErroSalvar(mensagem,campo){
 const dlg=document.getElementById('cpamOdontoErroDialog');
 const texto=document.getElementById('cpamOdontoErroTexto');
 const ir=document.getElementById('cpamOdontoErroIrCampo');
 if(texto)texto.textContent=mensagem;
 if(ir){ir.hidden=!campo;ir.dataset.field=campo||'';}if(dlg)dlg.dataset.field=campo||'';
 if(dlg&&typeof dlg.showModal==='function'){if(!dlg.open)dlg.showModal();}
 else{aviso(mensagem,'error');if(campo)focarCampoOdonto(campo);}
}
function focarCampoOdonto(campo){
 if(!campo||!frame?.contentWindow)return;
 frame.scrollIntoView({behavior:'smooth',block:'center'});
 frame.contentWindow.postMessage({type:'cpam-odontologia-focus-field',fieldId:campo},location.origin);
}
async function imprimirAtual(){
 const popup=window.open('about:blank','_blank');if(!popup){aviso('Permita a abertura de janelas para imprimir a avaliação.','error');return;}
 try{
  if(!registroAtual||registroAtual.status!=='finalizado'){if(podeCriar()){const salvo=await salvarAtual();if(!salvo){popup.close();return;}}else if(!registroAtual?.id){throw new Error('Não há avaliação salva para imprimir.');}}
  const url='/pacientes/id/'+encodeURIComponent(pacienteAtual.id)+'/odontologia/imprimir/'+encodeURIComponent(registroAtual.id);
  popup.opener=null;popup.location.href=url;
 }catch(e){try{popup.close();}catch(_){}aviso('Não foi possível preparar a impressão: '+(e.message||''),'error');}
}
async function imprimirRegistro(id){
 try{const popup=window.open('about:blank','_blank');if(!popup){aviso('Permita a abertura de janelas para imprimir.','error');return;}popup.opener=null;popup.location.href='/pacientes/id/'+encodeURIComponent(pacienteAtual.id)+'/odontologia/imprimir/'+encodeURIComponent(id);}catch(e){aviso('Não foi possível abrir a impressão.','error');}
}
function cancelarEdicao(){
 if(!window.confirm('Cancelar esta edição? As alterações que ainda não foram salvas serão descartadas.'))return;
 mostrarLista();void carregarHistorico().catch(e=>{console.error(e);aviso('Não foi possível atualizar a lista de avaliações.','error');});
}
async function abrirImpressao(paciente,recordId){
 const rotaEsperada=location.pathname;pacienteAtual=paciente;modoImpressao=true;registroAtual=null;
 let root=document.getElementById('secOdontologia');if(!root){root=document.createElement('section');root.id='secOdontologia';}
 if(root.parentElement!==document.body)document.body.appendChild(root);root.className='cpam-odonto-print-route';root.classList.remove('hidden');
 const r=await supabaseClient.from(TABLE).select('*').eq('id',recordId).eq('paciente_id',paciente.id).single();
 if(location.pathname!==rotaEsperada||!rotaEsperada.includes('/odontologia/imprimir/'))return;if(r.error)throw r.error;registroAtual=r.data;
 root.innerHTML='<iframe id="cpamOdontoPrintFrame" title="Impressão da avaliação odontológica" src="/ficha-de-avaliacao-odontologica.html?embedded=1&print=1&v=20261228-odonto-permissions-3"></iframe>';
 frame=document.getElementById('cpamOdontoPrintFrame');frameReady=false;contextoPendente=null;alvoHandler();
}
function abrir(paciente,recordId,printMode){
 pacienteAtual=paciente;modoImpressao=!!printMode;
 if(modoImpressao){void abrirImpressao(paciente,recordId).catch(e=>{console.error(e);aviso('Não foi possível abrir a impressão: '+(e.message||''),'error');});return;}
 registroAtual=null;montarPagina();void carregarHistorico().catch(e=>{console.error(e);aviso('Não foi possível carregar as avaliações odontológicas.','error');});
}
window.cpamOdontologiaAbrir=abrir;
window.cpamOdontologiaDefinirRegistro=abrirRegistro;
window.cpamOdontologiaVoltar=function(){if(mensagemHandler)window.removeEventListener('message',mensagemHandler);const id=pacienteAtual?.id;if(id){try{sessionStorage.setItem('cpam_prontuario_aba_'+id,'dados');}catch(_){}window.location.href='/pacientes/id/'+encodeURIComponent(id);}else window.location.href='/pesquisar-paciente';};
})();