(function(){
'use strict';
const T='cpam_laudos_apac',A='cpam_laudos_apac_adendos',$=id=>document.getElementById(id);
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const today=()=>{const d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')};
const br=v=>{if(!v)return '';const s=String(v).slice(0,10);return /^\d{4}-\d{2}-\d{2}$/.test(s)?s.slice(8,10)+'/'+s.slice(5,7)+'/'+s.slice(0,4):s};
const patient=()=>{try{return window.cpamApacPacienteAtual||pacienteHistoricoAtual||null}catch(_){return window.cpamApacPacienteAtual||window.pacienteHistoricoAtual||null}};
const role=()=>{try{return String(window.cpamApacGetProfile?.()?.role||'').trim().toLowerCase()}catch(_){return ''}};
const canEdit=()=>['administrador','coordenacao','bloco'].includes(role());
const professional=()=>{try{return perfilAtual?.full_name||usuarioAtual?.user_metadata?.full_name||usuarioAtual?.email||perfilAtual?.email||''}catch(_){return window.perfilAtual?.full_name||window.usuarioAtual?.email||''}};
const toast=(m,t)=>{try{if(typeof exibirToast==='function')return exibirToast(m,t||'erro')}catch(_){}alert(m)};
function modal({title='Atenção',message='',ok='Entendi',cancel='',danger=false,action=null}={}){const o=document.createElement('div');o.className='cpam-aih-modal-overlay';o.innerHTML='<section class="cpam-aih-modal" role="dialog" aria-modal="true"><div class="cpam-aih-modal-icon '+(danger?'danger':'')+'">'+(danger?'!':'✓')+'</div><h3>'+esc(title)+'</h3><p>'+esc(message)+'</p><div class="cpam-aih-modal-actions">'+(cancel?'<button class="cpam-aih-secondary" data-cancel>'+esc(cancel)+'</button>':'')+'<button class="'+(danger?'cpam-aih-danger':'cpam-aih-primary')+'" data-ok>'+esc(ok)+'</button></div></section>';document.body.appendChild(o);const close=()=>o.remove();o.querySelector('[data-cancel]')?.addEventListener('click',close);o.querySelector('[data-ok]').onclick=async()=>{const b=o.querySelector('[data-ok]');if(!action)return close();b.disabled=true;b.textContent='Aguarde...';try{await action(close);close()}catch(e){b.disabled=false;b.textContent=ok;modal({title:'Não foi possível concluir',message:e.message||'Tente novamente.'})}}}
let model='',modelPromise=null,frameDoc=null,current=null;
async function load(){if(model)return model;if(modelPromise)return modelPromise;modelPromise=(async()=>{const r=await fetch('/laudo-apac-modelo.html?v=20261221-03',{cache:'no-store'});if(!r.ok)throw Error('Não foi possível carregar o formulário APAC.');const html=await r.text();if(!html.includes('pg. 1/1')||!html.includes('class="folha-a4"')||!html.includes('Autorização de Procedimentos Ambulatoriais'))throw Error('O modelo APAC recebido está incompleto ou desatualizado.');model=html;return model})().catch(e=>{modelPromise=null;throw e});return modelPromise}
function controls(d){const texts=[...d.querySelectorAll('.folha-a4 input[type=text],.folha-a4 textarea')],checks=[...d.querySelectorAll('.folha-a4 input[type=checkbox]')];texts.forEach((e,i)=>{if(!e.dataset.apacKey)e.dataset.apacKey='t'+i});checks.forEach((e,i)=>{if(!e.dataset.apacKey)e.dataset.apacKey='c'+i});return {texts,checks}}
function setByLabel(d,label,value){const EventCtor=d.defaultView?.Event||Event;const box=[...d.querySelectorAll('.campo')].find(c=>(c.querySelector(':scope>label')?.textContent||'').replace(/\s+/g,' ').trim().toLowerCase().startsWith(label.toLowerCase()));const el=box?.querySelector('input[type=text],textarea');if(el){el.value=value||'';el.dispatchEvent(new EventCtor('input',{bubbles:true}))}return box}
function fillEstablishments(d){
  const sections=[...d.querySelectorAll('.secao-barra')];
  const solicitante=sections.find(x=>/Estabelecimento de Saúde \(Solicitante\)/i.test(x.textContent||''));
  const executante=sections.find(x=>/Estabelecimento de Saúde \(Executante\)/i.test(x.textContent||''));
  const cnesSolicitante=solicitante?.nextElementSibling?.querySelector('.pente-wrapper input');
  if(cnesSolicitante){cnesSolicitante.value='2399318';cnesSolicitante.dispatchEvent(new (d.defaultView?.Event||Event)('input',{bubbles:true}));}
  const linhaExecutante=executante?.nextElementSibling;
  const nomeExecutante=linhaExecutante?.querySelector('.campo input[type=text]');
  const cnesExecutante=linhaExecutante?.querySelector('.pente-wrapper input');
  const bx=window.cpamApacBiopsiaAtual||{};
  let nome='';
  if(bx.laboratorio==='CEDC')nome='CEDC - CENTRO ESPECIALIZADO DE DIAGNÓSTICO DO CÂNCER';
  else if(bx.laboratorio==='CEDAPP')nome='CEDAPP - LABORATÓRIO CEDAPP';
  else if(bx.laboratorio==='PARTICULAR')nome=String(bx.laboratorio_nome||'').trim();
  if(nomeExecutante){nomeExecutante.value=nome;nomeExecutante.dispatchEvent(new (d.defaultView?.Event||Event)('input',{bubbles:true}));}
  if(cnesExecutante){cnesExecutante.value='';cnesExecutante.dispatchEvent(new (d.defaultView?.Event||Event)('input',{bubbles:true}));}
}
function fillPatient(d,p){setByLabel(d,'Nome do Paciente',p.nome_paciente);setByLabel(d,'Nº do Prontuário',p.codigo_paciente);const cns=setByLabel(d,'Cartão Nacional de Saúde (CNS)',p.cns);const bday=[...d.querySelectorAll('.campo')].find(c=>(c.querySelector(':scope>label')?.textContent||'').trim()==='Data de Nascimento');if(bday){const a=br(p.data_nascimento).split('/');bday.querySelectorAll('input').forEach((e,i)=>e.value=a[i]||'')}const sx=String(p.sexo??p.sexo_paciente??p.genero??'').trim().toLowerCase();const sex=/^(m|masc|masculino|male|homem|1)$/.test(sx)?'M':/^(f|fem|feminino|female|mulher|2|3)$/.test(sx)?'F':'';d.querySelectorAll('.sexo-chk').forEach(e=>{e.checked=false});if(sex){const sc=d.querySelector('.sexo-chk[value="'+sex+'"]');if(sc)sc.checked=true;}setByLabel(d,'Nome da Mãe',p.nome_mae);const phone=String(p.telefone||'').replace(/\D/g,'').slice(0,11);const phoneInput=d.querySelector('.telefone-celular input');if(phoneInput){phoneInput.value=phone;phoneInput.dispatchEvent(new (d.defaultView?.Event||Event)('input',{bubbles:true}));}setByLabel(d,'Endereço (Rua, Nº, Bairro)',[p.endereco,p.numero,p.bairro].filter(Boolean).join(', '));setByLabel(d,'Município de Residência',p.municipio);setByLabel(d,'CEP',String(p.cep||'').replace(/\D/g,''))}
function read(d){const {texts,checks}=controls(d),o={_version:2,_texts:[],_checks:[]};texts.forEach((e,i)=>{const value=(e.value||'').toLocaleUpperCase('pt-BR');o[e.dataset.apacKey]=value;o._texts[i]=value});checks.forEach((e,i)=>{o[e.dataset.apacKey]=!!e.checked;o._checks[i]=!!e.checked});return o}
function write(d,data,locked){const {texts,checks}=controls(d);texts.forEach((e,i)=>{const value=Array.isArray(data?._texts)?data._texts[i]:data?.[e.dataset.apacKey];if(value!==undefined)e.value=value;e.readOnly=!!locked});checks.forEach((e,i)=>{const value=Array.isArray(data?._checks)?data._checks[i]:data?.[e.dataset.apacKey];if(value!==undefined)e.checked=!!value;e.disabled=!!locked});d.querySelectorAll('.pente-wrapper input').forEach(e=>e.dispatchEvent(new (d.defaultView?.Event||Event)('input',{bubbles:true})))}
function resize(){const f=$('cpamApacFrame'),d=f?.contentDocument,s=d?.querySelector('.folha-a4'),host=$('cpamApacFrameHost');if(!f||!s||!host)return;const mobile=window.matchMedia('(max-width:640px)').matches;host.style.overflowX=mobile?'auto':'hidden';f.style.width=mobile?'790px':'100%';const scale=mobile?1:Math.min(1,Math.max(.5,(f.clientWidth-12)/s.getBoundingClientRect().width));s.style.transformOrigin='top center';s.style.transform='scale('+scale+')';d.body.style.height=(s.offsetHeight*scale+20)+'px';f.style.height=(s.offsetHeight*scale+20)+'px';f.style.display='block'}
function mount(d,locked,isNew){const host=$('cpamApacFrameHost'),f=document.createElement('iframe');f.id='cpamApacFrame';f.className='cpam-apac-model-frame';f.title='Formulário original do Laudo APAC';host.replaceChildren(f);f.onload=()=>{frameDoc=f.contentDocument;fillPatient(frameDoc,d.snapshot_paciente||patient()||{});fillEstablishments(frameDoc);write(frameDoc,d.dados||{},locked);const focusStyle=frameDoc.createElement('style');focusStyle.textContent='@media screen{.folha-a4 input[type=text]:focus,.folha-a4 textarea:focus{background:rgba(254,240,138,.55)!important;outline:1px solid rgba(202,160,35,.55)!important;outline-offset:-1px}.folha-a4 .pente-wrapper:focus-within .pente-celulas span{background:rgba(254,240,138,.62)!important}.folha-a4 .campo input[type=text],.folha-a4 .campo textarea,.folha-a4 .campo-data input,.folha-a4 .pente-celulas span{font-size:15px!important}.folha-a4 .campo-sexo .sexo-opcao{font-size:12px!important}}';frameDoc.head.appendChild(focusStyle);resize();if(window.ResizeObserver)new ResizeObserver(resize).observe(host)};f.srcdoc=model}
async function user(){const r=await supabaseClient.auth.getUser();if(r.error)throw r.error;return r.data.user}
function snap(p){return {id:p.id,nome_paciente:p.nome_paciente||'',codigo_paciente:p.codigo_paciente||'',numero_cadastro_ambulatorio:p.numero_cadastro_ambulatorio||'',data_nascimento:p.data_nascimento||'',cns:p.cns||'',sexo:p.sexo||'',nome_mae:p.nome_mae||'',telefone:p.telefone||'',endereco:p.endereco||'',numero:p.numero||'',bairro:p.bairro||'',municipio:p.municipio||'',cep:p.cep||''}}
function intro(){const p=patient();return '<div class="cpam-apac-intro"><span>CPAM · BLOCO CIRÚRGICO</span><h3>Laudo APAC — Solicitação / Autorização</h3><div class="cpam-apac-patient-highlight"><span> PACIENTE </span><strong>'+esc(p?.nome_paciente||'Paciente')+'</strong></div><p class="cpam-apac-patient-record">Prontuário Bloco <strong>'+esc(p?.codigo_paciente||'—')+'</strong></p>'+(window.cpamApacModoRotaPaciente?'<button type="button" class="cpam-aih-secondary" onclick="window.cpamApacVoltarRotaPaciente?.()">Voltar ao prontuário</button>':(window.cpamApacModoCirurgia?'':'<button type="button" class="cpam-aih-secondary" onclick="cpamApacTrocarPaciente()">Trocar paciente</button>'))+'</div>'}
async function get(id){const r=await supabaseClient.from(T).select('*').eq('id',id).eq('paciente_id',patient()?.id).single();if(r.error)throw r.error;return r.data}
async function list(){
  let t=$('cpamApacConteudo');
  const p=patient();
  if(!t){
    const pane=$('cpamProntuarioPaneApac');
    if(pane){t=document.createElement('div');t.id='cpamApacConteudo';pane.replaceChildren(t)}
  }
  if(!t){throw new Error('O contêiner de conteúdo do Laudo APAC não foi montado.')}
  t.classList.remove('cpam-apac-editing');
  if(!p?.id){
    t.innerHTML='<div class="cpam-aih-error"><strong>Não foi possível identificar o paciente.</strong><p>Feche o prontuário, abra novamente o paciente e tente acessar o Laudo APAC.</p></div>';
    console.error('APAC: paciente atual sem identificador.',p);
    return;
  }
  const toolbar='<div class="cpam-aih-toolbar"><div><h4>Laudos APAC registrados</h4><p>Documentos vinculados a este paciente.</p></div>'+(canEdit()?'<button class="cpam-aih-primary" onclick="cpamApacNovo()">+ Novo laudo</button>':'')+'</div>';
  // A aba e sua barra de ações aparecem imediatamente; a consulta ao histórico
  // atualiza somente a área de resultados, sem bloquear a abertura da tela.
  t.innerHTML=intro()+toolbar+'<div id="cpamApacListaResultados" class="cpam-aih-loading">Consultando laudos APAC deste paciente...</div>';
  const resultados=$('cpamApacListaResultados');
  let timer;
  try{
    const consulta=supabaseClient.from(T).select('id,data_documento,profissional_nome,status,criado_em')
      .eq('paciente_id',p.id).order('criado_em',{ascending:false}).limit(200);
    const limite=new Promise((_,reject)=>{timer=setTimeout(()=>reject(new Error('A consulta dos laudos APAC não respondeu em 15 segundos. Verifique a conexão e as permissões da tabela de laudos.')),15000)});
    const r=await Promise.race([consulta,limite]);
    clearTimeout(timer);
    if(r.error)throw r.error;
    const docs=r.data||[];
    const cards=docs.map(d=>'<article class="cpam-aih-document"><div><strong>'+esc(br(d.data_documento))+'</strong><span class="cpam-aih-status '+(d.status==='finalizado'?'done':'draft')+'">'+(d.status==='finalizado'?'FINALIZADO':'RASCUNHO')+'</span><p>'+esc(d.profissional_nome||'Profissional não identificado')+' · '+esc(new Date(d.criado_em).toLocaleString('pt-BR'))+'</p></div><div class="cpam-aih-actions"><button onclick="cpamApacAbrir(\''+d.id+'\')">Abrir</button>'+(d.status==='rascunho'&&canEdit()?'<button onclick="cpamApacEditar(\''+d.id+'\')">Editar</button><button class="cpam-aih-delete" onclick="cpamApacExcluir(\''+d.id+'\')">Excluir rascunho</button>':'')+'<button onclick="cpamApacImprimir(\''+d.id+'\')">Imprimir</button></div></article>').join('');
    if(resultados)resultados.innerHTML=(cards||'<div class="cpam-aih-empty"><strong>Nenhum Laudo APAC registrado</strong><p>Crie um rascunho para preencher o formulário original.</p></div>');
  }catch(e){
    clearTimeout(timer);
    console.error('APAC: falha ao consultar laudos:',e);
    if(resultados)resultados.innerHTML='<div class="cpam-aih-error"><strong>Não foi possível carregar os laudos APAC.</strong><p>'+esc(e.message||'Verifique a conexão e as permissões de acesso.')+'</p><button class="cpam-aih-secondary" type="button" onclick="cpamLaudoApacAbrir()">Tentar novamente</button></div>';
  }
}
function show(d,locked,isNew=false){current=d;const t=$('cpamApacConteudo'),final=d.status==='finalizado';t.classList.toggle('cpam-apac-editing',!final&&canEdit());t.innerHTML=intro()+'<div class="cpam-aih-toolbar"><div><h4>'+(final?'Laudo APAC finalizado':'Preenchimento do formulário original')+'</h4><p>'+(final?'Documento bloqueado. Correções posteriores devem ser registradas em adendo.':'Preencha diretamente no formulário. Salve como rascunho ou finalize.')+'</p></div><div class="cpam-aih-actions">'+(window.cpamApacModoRotaPaciente?'<button type="button" onclick="window.cpamApacVoltarRotaPaciente?.()">Voltar ao prontuário</button>':(window.cpamApacModoCirurgia?'<button type="button" onclick="cpamApacVoltarCirurgia()">Voltar à cirurgia</button>':'<button type="button" onclick="cpamApacVoltar()">Voltar</button>'))+'<button class="cpam-aih-primary" onclick="cpamApacImprimir(\''+d.id+'\')">Salvar e imprimir</button></div></div><div class="cpam-aih-form"><div id="cpamApacFrameHost"></div></div>'+(final?'<div id="cpamApacAdendos" class="cpam-aih-adendos"></div>'+(canEdit()?'<div class="cpam-aih-document cpam-aih-adendo-create"><strong>Registrar adendo</strong><label>Motivo do adendo</label><input id="cpamApacMotivo"><label>Texto do adendo</label><textarea id="cpamApacTexto" rows="4"></textarea><button class="cpam-aih-primary" onclick="cpamApacSalvarAdendo(\''+d.id+'\')">Salvar adendo</button></div>':''):(canEdit()?'<div class="cpam-aih-footer-actions"><button class="cpam-aih-secondary" onclick="cpamApacSalvar(false)">Salvar rascunho</button><button class="cpam-aih-primary" onclick="cpamApacImprimir(\''+d.id+'\')">Salvar e imprimir</button><button class="cpam-aih-primary" onclick="cpamApacSalvar(true)">Finalizar laudo</button></div>':'<p class="cpam-aih-muted">Seu perfil tem acesso de consulta. O documento está bloqueado para edição.</p>'));mount(d,locked,isNew);if(final)loadAdendos(d.id)}

window.cpamLaudoApacAbrir=async()=>{
  const pane=$('cpamProntuarioPaneApac'),telaPropria=$('secLaudoApac');
  if(!pane&&!telaPropria)throw new Error('A tela do Laudo APAC não foi encontrada.');
  if(pane)pane.classList.remove('hidden');
  let t=$('cpamApacConteudo');
  if(!t){t=document.createElement('div');t.id='cpamApacConteudo';if(pane)pane.replaceChildren(t);else if(telaPropria)telaPropria.appendChild(t);}
  const p=patient();
  if(!p?.id){t.innerHTML='<div class="cpam-aih-error"><strong>Não foi possível identificar o paciente.</strong><p>Volte ao prontuário e abra novamente o Laudo APAC.</p></div>';console.error('APAC: paciente atual não identificado.',p);return;}
  $('cpamApacSelecaoPaciente')?.classList.add('hidden');
  await list();
}
let apacBuscaSeq=0;
window.cpamApacTelaInicializar=()=>{window.cpamApacPacienteAtual=null;$('cpamApacSelecaoPaciente')?.classList.remove('hidden');const box=$('cpamApacResultadosPaciente');if(box)box.innerHTML='<p class="rounded-xl bg-slate-50 p-4 text-center text-sm text-slate-500">Digite o nome, BE ou número de prontuário do paciente.</p>';const input=$('cpamApacBuscaPaciente');if(input)input.value='';const pane=$('cpamApacConteudo');if(pane)pane.innerHTML=''};
window.cpamApacPesquisarPaciente=async termo=>{const q=String(termo||'').trim(),box=$('cpamApacResultadosPaciente'),seq=++apacBuscaSeq;if(!box)return;if(q.length<2){box.innerHTML='<p class="rounded-xl bg-slate-50 p-4 text-center text-sm text-slate-500">Digite pelo menos 2 caracteres para pesquisar.</p>';return}box.innerHTML='<p class="p-4 text-center text-sm text-slate-500">Pesquisando pacientes...</p>';try{const safe=q.replace(/[%,()]/g,'').trim();let query=supabaseClient.from('pacientes').select('id,codigo_paciente,nome_paciente,data_nascimento,cns,nome_mae,sexo,telefone,municipio,endereco,bairro,cep,numero,numero_cadastro_ambulatorio,numero_be_vitai,cpf').order('nome_paciente',{ascending:true}).limit(25);if(/^\d+$/.test(safe)){query=query.or('numero_cadastro_ambulatorio.ilike.%'+safe+'%,numero_be_vitai.ilike.%'+safe+'%,cns.ilike.%'+safe+'%,cpf.ilike.%'+safe+'%,codigo_paciente.eq.'+Number(safe))}else{query=query.or('nome_paciente.ilike.%'+safe+'%,numero_cadastro_ambulatorio.ilike.%'+safe+'%,numero_be_vitai.ilike.%'+safe+'%,cns.ilike.%'+safe+'%,cpf.ilike.%'+safe+'%')}const r=await query;if(seq!==apacBuscaSeq)return;if(r.error)throw r.error;const rows=r.data||[];box.innerHTML=rows.map(p=>'<button type="button" class="mb-2 flex w-full flex-col gap-1 rounded-xl border border-slate-200 bg-white p-3 text-left hover:border-emerald-400 hover:bg-emerald-50" onclick="cpamApacSelecionarPaciente(\''+p.id+'\')"><strong class="text-slate-800">'+esc(p.nome_paciente||'Paciente')+'</strong><span class="text-xs text-slate-500">Prontuário '+esc(p.codigo_paciente||'—')+' · BE '+esc(p.numero_be_vitai||'—')+'</span></button>').join('')||'<p class="rounded-xl border border-slate-200 bg-slate-50 p-4 text-center text-sm text-slate-500">Nenhum paciente encontrado.</p>'}catch(e){if(seq!==apacBuscaSeq)return;console.error(e);box.innerHTML='<p class="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">Não foi possível pesquisar pacientes: '+esc(e.message||'Erro de consulta.')+'</p>'}};
window.cpamApacSelecionarPaciente=async id=>{try{const r=await supabaseClient.from('pacientes').select('id,codigo_paciente,nome_paciente,data_nascimento,cns,nome_mae,sexo,telefone,municipio,endereco,bairro,cep,numero,numero_cadastro_ambulatorio,numero_be_vitai,cpf').eq('id',id).single();if(r.error)throw r.error;window.cpamApacPacienteAtual=r.data;await window.cpamLaudoApacAbrir()}catch(e){toast('Não foi possível abrir o paciente selecionado: '+(e.message||''))}};
window.cpamApacTrocarPaciente=()=>{window.cpamApacPacienteAtual=null;$('cpamApacConteudo').innerHTML='';$('cpamApacSelecaoPaciente')?.classList.remove('hidden');const input=$('cpamApacBuscaPaciente');if(input)input.value='';const box=$('cpamApacResultadosPaciente');if(box)box.innerHTML='<p class="rounded-xl bg-slate-50 p-4 text-center text-sm text-slate-500">Digite o nome, BE ou número de prontuário do paciente.</p>'};

window.cpamApacVoltar=list;
window.cpamApacPrepararCirurgia=async(cirurgiaId,registro,biopsia)=>{
  if(!canEdit())throw Error('Seu perfil não possui permissão para elaborar Laudo APAC.');
  await load();window.cpamApacPacienteAtual=patient();window.cpamApacBiopsiaAtual=biopsia||{};window.cpamApacCirurgiaAtual=registro||null;
  const u=await user(),p=patient();if(!p?.id||!u?.id)throw Error('Paciente ou usuário autenticado não identificado.');
  const key='cpam_apac_cirurgia_'+cirurgiaId;let id=sessionStorage.getItem(key),doc=null;
  if(id){try{doc=await get(id)}catch(_){sessionStorage.removeItem(key);id=null}}
  if(doc&&doc.status==='rascunho'){
    const upd=await supabaseClient.from(T).update({snapshot_paciente:snap(p),profissional_nome:professional(),atualizado_por:u.id}).eq('id',doc.id).eq('paciente_id',p.id).eq('status','rascunho').select('*').single();
    if(upd.error)throw upd.error;doc=upd.data;show(doc,false,true);return doc.id;
  }
  if(doc&&doc.status==='finalizado'){show(doc,true,true);return doc.id}
  const created=await supabaseClient.from(T).insert({paciente_id:p.id,data_documento:today(),dados:{},snapshot_paciente:snap(p),profissional_nome:professional(),status:'rascunho',criado_por:u.id}).select('*').single();
  if(created.error)throw created.error;sessionStorage.setItem(key,String(created.data.id));show(created.data,false,true);return created.data.id;
};
window.cpamApacNovo=async()=>{if(!canEdit())return toast('Seu perfil não possui permissão para elaborar Laudo APAC.');try{await load();const p=patient(),u=await user();if(!p?.id||!u?.id)throw Error('Paciente ou usuário autenticado não identificado.');const r=await supabaseClient.from(T).insert({paciente_id:p.id,data_documento:today(),dados:{},snapshot_paciente:snap(p),profissional_nome:professional(),status:'rascunho',criado_por:u.id}).select('*').single();if(r.error)throw r.error;show(r.data,false,true);return r.data.id}catch(e){console.error(e);toast('Não foi possível criar o rascunho APAC: '+(e.message||''));throw e}};
window.cpamApacAbrir=async id=>{try{await load();const d=await get(id);show(d,d.status==='finalizado'||!canEdit())}catch(e){toast('Não foi possível abrir o Laudo APAC: '+(e.message||''))}};
window.cpamApacEditar=async id=>{if(!canEdit())return;try{await load();const d=await get(id);if(d.status!=='rascunho')throw Error('Este documento já foi finalizado.');show(d,false)}catch(e){toast('Não foi possível editar o rascunho APAC: '+(e.message||''))}};
async function persistDraft(id){if(!canEdit())throw Error('Perfil sem permissão para salvar o Laudo APAC.');if(!frameDoc)throw Error('Aguarde o carregamento completo do formulário.');const u=await user(),captured=read(frameDoc);if(captured._texts.length!==controls(frameDoc).texts.length||captured._checks.length!==controls(frameDoc).checks.length)throw Error('A leitura do formulário APAC ficou incompleta. Atualize a tela antes de salvar.');const r=await supabaseClient.from(T).update({dados:captured,snapshot_paciente:snap(patient()||{}),profissional_nome:professional(),atualizado_por:u.id}).eq('id',id).eq('paciente_id',patient()?.id).eq('status','rascunho').select('*').single();if(r.error)throw r.error;if(!r.data?.id)throw Error('O banco não confirmou o salvamento. Atualize a página e tente novamente.');const saved=r.data.dados||{};if(!Array.isArray(saved._texts)||saved._texts.length!==captured._texts.length||!Array.isArray(saved._checks)||saved._checks.length!==captured._checks.length)throw Error('O banco não confirmou todos os campos do formulário APAC. A impressão foi cancelada.');current=r.data;return r.data}
window.cpamApacSalvar=async finalize=>{if(!canEdit())return;const id=current?.id;if(!id||!frameDoc)return toast('Rascunho APAC não identificado.');if(finalize){modal({title:'Finalizar Laudo APAC?',message:'Confirma salvar e finalizar este laudo? Após a confirmação, o documento ficará bloqueado para edição e a impressão será aberta.',ok:'Finalizar e imprimir',cancel:'Cancelar',action:async close=>{const printWindow=window.open('about:blank','_blank');if(!printWindow)throw Error('Permita a abertura de janelas para finalizar e imprimir o Laudo APAC.');try{const u=await user(),existing=await get(id);if(existing.status!=='rascunho')throw Error('Este Laudo APAC não está mais como rascunho. Atualize o histórico antes de continuar.');const payload={dados:read(frameDoc),profissional_nome:professional(),atualizado_por:u.id,status:'finalizado',finalizado_por:u.id,finalizado_em:new Date().toISOString()};const r=await supabaseClient.from(T).update(payload).eq('id',id).eq('paciente_id',patient()?.id);if(r.error)throw r.error;const saved=await get(id);if(saved.status!=='finalizado')throw Error('O banco não confirmou a finalização do Laudo APAC.');current=saved;close();await printDoc(saved,null,printWindow,async()=>{current=null;frameDoc=null;if(window.cpamApacModoCirurgia)await window.cpamApacAbrir(id);else await list()})}catch(e){if(!printWindow.closed)printWindow.close();throw e}}});return}try{await persistDraft(id);modal({title:'Laudo APAC salvo',message:'As alterações foram gravadas. Você pode continuar preenchendo ou imprimir.'})}catch(e){console.error(e);toast('Não foi possível salvar o Laudo APAC: '+(e.message||'Verifique sua conexão e tente novamente.'))}};
window.cpamApacExcluir=async id=>{if(!canEdit())return;modal({title:'Excluir rascunho APAC?',message:'Somente rascunhos podem ser excluídos. Laudos finalizados são permanentes.',ok:'Excluir rascunho',cancel:'Cancelar',danger:true,action:async()=>{const r=await supabaseClient.from(T).delete().eq('id',id).eq('paciente_id',patient()?.id).eq('status','rascunho').select('id').single();if(r.error)throw r.error;await list();modal({title:'Rascunho excluído',message:'O rascunho APAC foi excluído.'})}})};
async function loadAdendos(id){const t=$('cpamApacAdendos');if(!t)return;try{const r=await supabaseClient.from(A).select('id,motivo,conteudo,profissional_nome,criado_em').eq('laudo_id',id).order('criado_em',{ascending:true});if(r.error)throw r.error;t.innerHTML=(r.data||[]).map((a,i)=>'<article class="cpam-aih-adendo"><div><strong>Adendo '+(i+1)+'</strong><span>'+esc(new Date(a.criado_em).toLocaleString('pt-BR'))+' · '+esc(a.profissional_nome||'Profissional não identificado')+'</span></div><p><b>Motivo:</b> '+esc(a.motivo)+'</p><p>'+esc(a.conteudo)+'</p><button onclick="cpamApacImprimirAdendo(\''+a.id+'\')">Imprimir adendo</button></article>').join('')||'<p class="cpam-aih-muted">Nenhum adendo registrado.</p>'}catch(e){t.innerHTML='<div class="cpam-aih-error">Não foi possível carregar os adendos: '+esc(e.message||'')+'</div>'}}
window.cpamApacSalvarAdendo=async id=>{if(!canEdit())return;const motivo=$('cpamApacMotivo')?.value.trim(),conteudo=$('cpamApacTexto')?.value.trim();if(!motivo||!conteudo)return toast('Preencha o motivo e o texto do adendo.');try{const d=await get(id);if(d.status!=='finalizado')throw Error('Adendos só podem ser registrados após a finalização.');const u=await user(),r=await supabaseClient.from(A).insert({laudo_id:id,motivo,conteudo,profissional_nome:professional(),criado_por:u.id});if(r.error)throw r.error;modal({title:'Adendo registrado',message:'O adendo foi registrado sem alterar o documento original.'});loadAdendos(id)}catch(e){toast('Não foi possível registrar o adendo: '+(e.message||''))}};
async function printDoc(d,ad,targetWindow=null,onReturn=null){
  const h=model||await load(),w=targetWindow||window.open('about:blank','_blank');
  if(!w||w.closed)throw Error('Não foi possível abrir a janela de impressão. Permita pop-ups para este site.');
  const dados=d.dados&&typeof d.dados==='object'?d.dados:{};
  const hasSavedContent=(Array.isArray(dados._texts)&&dados._texts.some(v=>String(v||'').trim()))||
    Object.keys(dados).some(k=>/^t\\d+$/.test(k)&&String(dados[k]||'').trim())||
    (Array.isArray(dados._checks)&&dados._checks.some(Boolean))||
    Object.keys(dados).some(k=>/^c\\d+$/.test(k)&&dados[k]===true);
  if(!hasSavedContent)throw Error('Este Laudo APAC ainda não possui campos preenchidos e salvos. Abra o rascunho, preencha e salve antes de imprimir.');
  const adHtml=ad?'<section style="page-break-before:always;padding:16mm;font-family:Arial"><h2>ADENDO AO LAUDO APAC</h2><p><b>Data:</b> '+esc(new Date(ad.criado_em).toLocaleString('pt-BR'))+'</p><p><b>Profissional:</b> '+esc(ad.profissional_nome||'')+'</p><p><b>Motivo:</b> '+esc(ad.motivo)+'</p><p>'+esc(ad.conteudo).replace(/\\n/g,'<br>')+'</p></section>':'';
  const doc=w.document;
  doc.open();doc.write(h.replace('</body>',adHtml+'</body>'));doc.close();
  // document.write em about:blank pode não emitir um novo evento load em todos os navegadores.
  // Aguarda o parser terminar e confirma a presença do formulário antes de restaurar os dados.
  if(doc.readyState!=='complete'){
    await new Promise(resolve=>{
      let finished=false;
      const done=()=>{if(finished)return;finished=true;doc.removeEventListener('readystatechange',check);resolve();};
      const check=()=>{if(doc.readyState==='complete')done();};
      doc.addEventListener('readystatechange',check);
      w.setTimeout(done,1500);
    });
  }
  await new Promise(resolve=>w.requestAnimationFrame(()=>w.requestAnimationFrame(resolve)));
  if(!doc.querySelector('.folha-a4'))throw Error('O formulário APAC não foi montado corretamente para impressão.');
  fillPatient(doc,d.snapshot_paciente||{});
  fillEstablishments(doc);
  const {texts,checks}=controls(doc);
  texts.forEach((e,i)=>{
    const value=Array.isArray(dados._texts)?dados._texts[i]:dados[e.dataset.apacKey];
    if(value!==undefined)e.value=String(value??'');
    e.readOnly=true;
    e.dispatchEvent(new w.Event('input',{bubbles:true}));
  });
  checks.forEach((e,i)=>{
    const value=Array.isArray(dados._checks)?dados._checks[i]:dados[e.dataset.apacKey];
    if(value!==undefined)e.checked=!!value;
    e.disabled=true;
    e.dispatchEvent(new w.Event('change',{bubbles:true}));
  });
  doc.querySelectorAll('.pente-wrapper input').forEach(e=>e.dispatchEvent(new w.Event('input',{bubbles:true})));
  const restored=texts.filter(e=>String(e.value||'').trim()).length+checks.filter(e=>e.checked).length;
  if(restored<1)throw Error('Os dados salvos não foram restaurados no formulário. A impressão foi cancelada para evitar um documento em branco.');
  if(onReturn)w.addEventListener('afterprint',()=>{try{onReturn()}catch(e){console.error(e)}},{once:true});
  w.addEventListener('afterprint',()=>{w.setTimeout(()=>{try{w.close()}catch(e){}},500)},{once:true});
  w.focus();w.print();
}
window.cpamApacImprimir=async id=>{const printWindow=window.open('about:blank','_blank');if(!printWindow)return toast('Permita a abertura de janelas para imprimir o Laudo APAC.');try{let d;if(current?.id===id&&current.status==='rascunho'&&canEdit()){if(!frameDoc)throw Error('Aguarde o carregamento completo do formulário antes de imprimir.');d=await persistDraft(id)}else d=await get(id);if(!d)throw Error('Laudo APAC não encontrado.');await printDoc(d,null,printWindow)}catch(e){if(!printWindow.closed)printWindow.close();console.error(e);toast('Não foi possível salvar e imprimir o Laudo APAC: '+(e.message||''))}};
window.cpamApacImprimirAdendo=async id=>{try{const r=await supabaseClient.from(A).select('*').eq('id',id).single();if(r.error)throw r.error;await printDoc(await get(r.data.laudo_id),r.data)}catch(e){toast('Não foi possível imprimir o adendo: '+(e.message||''))}};
})();