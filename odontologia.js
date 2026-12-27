(function(){
'use strict';
const TABLE='cpam_avaliacoes_odontologicas';
let pacienteAtual=null, registroAtual=null, frame=null, pagina=null, modoImpressao=false, mensagemHandler=null, aguardandoEstado=null, frameReady=false, contextoPendente=null;
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const hoje=()=>{const d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');};
const dataBR=v=>{if(!v)return '—';const p=String(v).slice(0,10).split('-');return p.length===3?p[2]+'/'+p[1]+'/'+p[0]:v;};
function aviso(msg,tipo){const el=document.getElementById('cpamOdontoAviso');if(!el)return;el.textContent=msg;el.className='cpam-odonto-alert '+(tipo||'');el.hidden=false;window.clearTimeout(el._timer);el._timer=setTimeout(()=>{el.hidden=true;},6500);}
function pacienteResumo(p){return {id:p.id,nome_paciente:p.nome_paciente||'',codigo_paciente:p.codigo_paciente||null,numero_cadastro_ambulatorio:p.numero_cadastro_ambulatorio||'',data_nascimento:p.data_nascimento||'',cns:p.cns||'',cpf:p.cpf||''};}
function idade(data){if(!data)return '';const d=new Date(String(data).slice(0,10)+'T12:00:00');if(Number.isNaN(d.getTime()))return '';const n=new Date();let a=n.getFullYear()-d.getFullYear();if(n.getMonth()<d.getMonth()||(n.getMonth()===d.getMonth()&&n.getDate()<d.getDate()))a--;return a>=0?a+' anos':'';}
function dadosIniciais(p){return {paciente:p.nome_paciente||'',prontuario:p.numero_cadastro_ambulatorio||String(p.codigo_paciente||''),idade:idade(p.data_nascimento),data:hoje(),hora:new Date().toTimeString().slice(0,5)};}
function enviarContexto(dados,otherState,imprimir){if(!frame?.contentWindow)return;const payload={type:'cpam-odontologia-context',patient:pacienteResumo(pacienteAtual),state:dados||dadosIniciais(pacienteAtual),otherState:otherState||{},print:!!imprimir};if(!frameReady){contextoPendente=payload;return;}frame.contentWindow.postMessage(payload,location.origin);}
function pedirEstado(){return new Promise((resolve,reject)=>{if(!frame?.contentWindow)return reject(new Error('Formulário odontológico ainda não foi carregado.'));clearTimeout(aguardandoEstado?.timer);aguardandoEstado={resolve,reject,timer:setTimeout(()=>{aguardandoEstado=null;reject(new Error('O formulário não respondeu. Atualize a página e tente novamente.'));},8000)};frame.contentWindow.postMessage({type:'cpam-odontologia-get-state'},location.origin);});}
async function carregarHistorico(){
 const alvo=document.getElementById('cpamOdontoHistorico');if(!alvo||!pacienteAtual)return;
 alvo.innerHTML='<div class="cpam-odonto-muted">Carregando avaliações anteriores…</div>';
 const r=await supabaseClient.from(TABLE).select('id,data_documento,profissional_nome,status,criado_em,atualizado_em').eq('paciente_id',pacienteAtual.id).order('data_documento',{ascending:false}).order('criado_em',{ascending:false}).limit(100);
 if(r.error)throw r.error;
 const lista=r.data||[];
 if(!lista.length){alvo.innerHTML='<div class="cpam-odonto-empty"><i class="fa-regular fa-folder-open"></i><strong>Nenhuma avaliação odontológica registrada</strong><span>As avaliações salvas deste paciente aparecerão aqui.</span></div>';return;}
 alvo.innerHTML=lista.map(x=>'<button type="button" class="cpam-odonto-history-item" data-odonto-record="'+esc(x.id)+'"><span class="cpam-odonto-history-date">'+esc(dataBR(x.data_documento))+'</span><span class="cpam-odonto-history-main"><strong>'+esc(x.profissional_nome||'Profissional não informado')+'</strong><small>Registro '+esc(x.status==='finalizado'?'finalizado':'salvo')+' · '+esc(dataBR(x.criado_em))+'</small></span><i class="fa-solid fa-chevron-right" aria-hidden="true"></i></button>').join('');
 alvo.querySelectorAll('[data-odonto-record]').forEach(b=>b.addEventListener('click',()=>abrirRegistro(b.dataset.odontoRecord)));
}
function montarPagina(){
 const app=document.getElementById('appShell')||document.body;
 const host=app.querySelector('main')||app;
 let root=document.getElementById('secOdontologia');
 if(!root){root=document.createElement('section');root.id='secOdontologia';}
 if(root.parentElement!==host)host.appendChild(root);
 root.className='cpam-odonto-page';root.classList.remove('hidden');root.innerHTML='';
 const nome=esc(pacienteAtual.nome_paciente||'Paciente');
 const pront=esc(pacienteAtual.numero_cadastro_ambulatorio||pacienteAtual.codigo_paciente||'—');
 root.innerHTML='<div class="cpam-odonto-shell"><header class="cpam-odonto-header"><div class="cpam-odonto-brand"><img src="/ODONTO.webp" alt="Identidade visual do Serviço de Odontologia" onerror="this.style.display=\'none\'"><div><p>CPAM · Assistência especializada</p><h1>Odontologia</h1><span>Avaliação e acompanhamento odontológico do paciente</span></div></div><div class="cpam-odonto-actions"><button type="button" class="cpam-odonto-btn cpam-odonto-btn-light" id="cpamOdontoVoltar"><i class="fa-solid fa-arrow-left"></i> Voltar ao prontuário</button><button type="button" class="cpam-odonto-btn cpam-odonto-btn-primary" id="cpamOdontoNovo"><i class="fa-solid fa-plus"></i> Nova avaliação</button><button type="button" class="cpam-odonto-btn cpam-odonto-btn-primary" id="cpamOdontoSalvar"><i class="fa-solid fa-floppy-disk"></i> Salvar avaliação</button><button type="button" class="cpam-odonto-btn cpam-odonto-btn-light" id="cpamOdontoImprimir"><i class="fa-solid fa-print"></i> Imprimir</button></div></header><div class="cpam-odonto-patient"><div><small>PACIENTE</small><strong>'+nome+'</strong></div><div><small>PRONTUÁRIO</small><strong>'+pront+'</strong></div><div><small>DATA DE NASCIMENTO</small><strong>'+esc(dataBR(pacienteAtual.data_nascimento))+'</strong></div></div><div id="cpamOdontoAviso" class="cpam-odonto-alert" hidden></div><div class="cpam-odonto-content"><aside class="cpam-odonto-history"><div class="cpam-odonto-history-heading"><strong>Histórico odontológico</strong><span>Registros deste paciente</span></div><div id="cpamOdontoHistorico"></div></aside><main class="cpam-odonto-form"><iframe id="cpamOdontoFrame" title="Ficha de avaliação odontológica" src="/ficha-de-avaliacao-odontologica.html?embedded=1&v=20261226-odonto-layout-1"></iframe></main></div></div>';
 frame=document.getElementById('cpamOdontoFrame');frameReady=false;contextoPendente=null;
 document.getElementById('cpamOdontoSalvar').disabled=true;document.getElementById('cpamOdontoImprimir').disabled=true;
 frame.addEventListener('load',()=>{});
 document.getElementById('cpamOdontoVoltar').addEventListener('click',()=>window.cpamOdontologiaVoltar());
 document.getElementById('cpamOdontoNovo').addEventListener('click',()=>{registroAtual=null;const salvar=document.getElementById('cpamOdontoSalvar');if(salvar)salvar.innerHTML='<i class=\"fa-solid fa-floppy-disk\"></i> Salvar avaliação';enviarContexto(dadosIniciais(pacienteAtual),{},false);aviso('Nova avaliação pronta para preenchimento.','success');});
 document.getElementById('cpamOdontoSalvar').addEventListener('click',salvarAtual);
 document.getElementById('cpamOdontoImprimir').addEventListener('click',imprimirAtual);
 alvoHandler();
}
function alvoHandler(){
 if(mensagemHandler)window.removeEventListener('message',mensagemHandler);
 mensagemHandler=async e=>{
  if(e.origin!==location.origin||e.source!==frame?.contentWindow||!e.data)return;
  if(e.data.type==='cpam-odontologia-ready'){frameReady=true;document.getElementById('cpamOdontoSalvar')?.removeAttribute('disabled');document.getElementById('cpamOdontoImprimir')?.removeAttribute('disabled');if(contextoPendente){const pendente=contextoPendente;contextoPendente=null;frame.contentWindow.postMessage(pendente,location.origin);}else enviarContexto(registroAtual?.dados?.state||registroAtual?.dados||dadosIniciais(pacienteAtual),registroAtual?.dados?.otherState||{},modoImpressao);}
  if(e.data.type==='cpam-odontologia-state'&&aguardandoEstado){const a=aguardandoEstado;aguardandoEstado=null;clearTimeout(a.timer);a.resolve(e.data.payload||{});}
  if(e.data.type==='cpam-odontologia-print-request')imprimirAtual();
 };
 window.addEventListener('message',mensagemHandler);
}
async function abrirRegistro(id){
 try{const r=await supabaseClient.from(TABLE).select('*').eq('id',id).eq('paciente_id',pacienteAtual.id).single();if(r.error)throw r.error;registroAtual=r.data;const d=r.data.dados||{};enviarContexto(d.state||d,d.otherState||{},false);const b=document.getElementById('cpamOdontoSalvar');if(b)b.innerHTML='<i class="fa-solid fa-floppy-disk"></i> Atualizar avaliação';aviso('Avaliação anterior carregada.','success');}catch(e){console.error(e);aviso('Não foi possível abrir esta avaliação: '+(e.message||''),'error');}
}
async function salvarAtual(){
 const b=document.getElementById('cpamOdontoSalvar');if(b){b.disabled=true;b.innerHTML='<i class="fa-solid fa-spinner fa-spin"></i> Salvando…';}
 try{
  const payload=await pedirEstado();const state=payload.state||{};const data=state.data||hoje();
  const user=await supabaseClient.auth.getUser();const uid=user.data?.user?.id;if(!uid)throw new Error('Sessão não identificada. Entre novamente no sistema.');
  const dados={state,otherState:payload.otherState||{}};
  const base={paciente_id:pacienteAtual.id,data_documento:data,dados,snapshot_paciente:pacienteResumo(pacienteAtual),profissional_nome:String(state.profissional||'').trim(),atualizado_por:uid,atualizado_em:new Date().toISOString(),status:'rascunho'};
  let r;
  if(registroAtual?.id){r=await supabaseClient.from(TABLE).update(base).eq('id',registroAtual.id).eq('paciente_id',pacienteAtual.id).select('*').single();}
  else{r=await supabaseClient.from(TABLE).insert({...base,criado_por:uid}).select('*').single();}
  if(r.error)throw r.error;registroAtual=r.data;aviso('Avaliação odontológica salva no prontuário do paciente.','success');await carregarHistorico();if(b)b.innerHTML='<i class="fa-solid fa-floppy-disk"></i> Atualizar avaliação';
 }catch(e){console.error(e);aviso('Não foi possível salvar. '+(e.message||'Verifique sua permissão de acesso.'),'error');}
 finally{if(b)b.disabled=false;}
}
async function imprimirAtual(){
 const popup=window.open('about:blank','_blank');
 if(!popup){aviso('Permita a abertura de janelas para imprimir a avaliação.','error');return;}
 try{
  if(!registroAtual){await salvarAtual();if(!registroAtual){popup.close();return;}}
  const url='/pacientes/id/'+encodeURIComponent(pacienteAtual.id)+'/odontologia/imprimir/'+encodeURIComponent(registroAtual.id);
  popup.opener=null;popup.location.href=url;
 }catch(e){try{popup.close();}catch(_){}aviso('Não foi possível preparar a impressão: '+(e.message||''),'error');}
}
async function abrirImpressao(paciente,recordId){
 const rotaEsperada=location.pathname;
 pacienteAtual=paciente;modoImpressao=true;registroAtual=null;
 const app=document.getElementById('appShell')||document.body;
 let root=document.getElementById('secOdontologia');if(!root){root=document.createElement('section');root.id='secOdontologia';}
 if(root.parentElement!==document.body)document.body.appendChild(root);
 root.className='cpam-odonto-print-route';root.classList.remove('hidden');
 const r=await supabaseClient.from(TABLE).select('*').eq('id',recordId).eq('paciente_id',paciente.id).single();if(location.pathname!==rotaEsperada||!rotaEsperada.includes('/odontologia/imprimir/'))return;if(r.error)throw r.error;registroAtual=r.data;
 root.innerHTML='<iframe id="cpamOdontoPrintFrame" title="Impressão da avaliação odontológica" src="/ficha-de-avaliacao-odontologica.html?embedded=1&print=1&v=20261226-odonto-layout-1"></iframe>';
 frame=document.getElementById('cpamOdontoPrintFrame');frameReady=false;contextoPendente=null;alvoHandler();
 frame.addEventListener('load',()=>{});
}
function abrir(paciente,recordId,printMode){
 pacienteAtual=paciente;modoImpressao=!!printMode;
 if(modoImpressao){void abrirImpressao(paciente,recordId).catch(e=>{console.error(e);aviso('Não foi possível abrir a impressão: '+(e.message||''),'error');});return;}
 registroAtual=null;montarPagina();void carregarHistorico().catch(e=>{console.error(e);aviso('Não foi possível carregar o histórico odontológico.','error');});
}
window.cpamOdontologiaAbrir=abrir;
window.cpamOdontologiaDefinirRegistro=abrirRegistro;
window.cpamOdontologiaVoltar=function(){if(mensagemHandler)window.removeEventListener('message',mensagemHandler);const id=pacienteAtual?.id;if(id){try{sessionStorage.setItem('cpam_prontuario_aba_'+id,'dados');}catch(_){}window.location.href='/pacientes/id/'+encodeURIComponent(id);}else window.location.href='/pesquisar-paciente';};
})();
