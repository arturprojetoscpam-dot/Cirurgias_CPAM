(function(){
'use strict';
let docs=[],current=null,linked=null,profs=[],kind='ambulatorial',institution=null;
const $=id=>document.getElementById(id),esc=v=>String(v==null?'':v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const patient=()=>pacienteHistoricoAtual||null,admin=()=>perfilAtual?.role==='administrador';
const canRead=()=>!!perfilAtual&&['administrador','coordenacao','cadastro','consulta','bloco'].includes(perfilAtual.role);
const canWrite=()=>admin()||!!linked;
const dateBR=v=>v?String(v).slice(0,10).split('-').reverse().join('/'):'—';
const today=()=>{const d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');};
const say=(m,t)=>window.exibirToast?window.exibirToast(m,t||'erro'):alert(m);
const pane=()=>$('cpamProntuarioPaneReceituario');
function setRoute(section,detail){const p=patient();if(!p?.id)return;const parts=['paciente',encodeURIComponent(p.id),'receituario',section];if(detail)parts.push(encodeURIComponent(detail));const next=location.pathname+location.search+'#'+parts.join('/');if(location.href!==new URL(next,location.href).href)history.pushState({cpamReceituario:true},'',next);}
function routeFromHash(){const m=location.hash.match(/^#paciente\/([^/]+)\/receituario(?:\/([^/]+))?(?:\/([^/]+))?/);if(!m||decodeURIComponent(m[1])!==String(patient()?.id||''))return;const section=m[2]||'lista',detail=m[3]?decodeURIComponent(m[3]):'';if(section==='novo'&&['ambulatorial','hospitalar','controle_especial'].includes(detail))form(detail,null);else if(section==='editar'&&detail)window.cpamReceituarioEditar(detail);else if(section==='documento'&&detail)void view(detail);else if(section==='lista')void open();}

const typeName=t=>t==='controle_especial'?'Receituário de Controle Especial':t==='hospitalar'?'Prescrição hospitalar':'Receita médica';
const intro='<div class="cpam-prontuario-page-intro"><span>PRONTUÁRIO · DOCUMENTOS CLÍNICOS</span><h3>Receituário Médico</h3><p>Escolha o modelo e escreva a receita de forma simples, como no papel.</p></div>';
async function loadDoctors(){
 linked=null;profs=[];
 const uid=usuarioAtual?.id||perfilAtual?.user_id;
 const u=await supabaseClient.from('user_profiles').select('profissional_id,active').eq('user_id',uid).maybeSingle();
 if(u.error)throw u.error;
 if(u.data?.active&&u.data.profissional_id){
  const p=await supabaseClient.from('profissionais').select('id,nome,crm,especialidade,ativo').eq('id',u.data.profissional_id).maybeSingle();
  if(p.error)throw p.error;
  if(p.data?.ativo&&String(p.data.crm||'').trim())linked=p.data;
 }
 if(admin()){
  const p=await supabaseClient.from('profissionais').select('id,nome,crm,especialidade').eq('ativo',true).not('crm','is',null).order('nome');
  if(p.error)throw p.error;profs=(p.data||[]).filter(x=>String(x.crm||'').trim());
 }
 const cfg=await supabaseClient.from('configuracoes_instituicao').select('id,nome_instituicao,endereco,telefone,cnpj_cnes,cidade_uf').eq('ativo',true).order('atualizado_em',{ascending:false}).limit(1).maybeSingle();
 if(!cfg.error)institution=cfg.data||null;
}
function patientBox(p){return '<div class="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5"><div class="text-[9px] font-bold uppercase tracking-wide text-slate-500">Paciente</div><strong class="block text-sm text-slate-900">'+esc(p.nome_paciente)+'</strong><div class="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-slate-600"><span>Prontuário: '+esc(p.codigo_paciente||p.numero_cadastro_ambulatorio||'—')+'</span><span>Nascimento: '+esc(dateBR(p.data_nascimento))+'</span>'+(p.cpf?'<span>CPF: '+esc(p.cpf)+'</span>':'')+'</div></div>';}
async function open(){
 const a=pane(),p=patient();if(!a)return;
 if(!p?.id){a.innerHTML=intro+'<div class="cpam-prontuario-empty"><strong>Paciente não identificado</strong><p>Feche e abra novamente o prontuário.</p></div>';return;}
 if(!canRead()){a.innerHTML=intro+'<div class="cpam-prontuario-empty"><strong>Acesso não disponível</strong></div>';return;}
 a.innerHTML=intro+'<div class="cpam-evo-list-loading"><i class="fa-solid fa-spinner fa-spin"></i><span>Carregando receituários...</span></div>';
 try{
  await loadDoctors();
  const r=await supabaseClient.from('cpam_receituarios').select('*').eq('paciente_id',p.id).order('data_documento',{ascending:false}).order('criado_em',{ascending:false});
  if(r.error)throw r.error;docs=r.data||[];list();
 }catch(e){console.error(e);a.innerHTML=intro+'<div class="cpam-evo-list-error"><strong>Não foi possível carregar os receituários.</strong><p>'+esc(e.message)+'</p><button onclick="cpamReceituarioAbrir()" class="cpam-evo-action-view">Tentar novamente</button></div>';}
}
function configPanel(){
 if(!admin())return '';
 return '<details class="rounded-xl border border-slate-200 bg-white p-3"><summary class="cursor-pointer text-xs font-bold text-slate-700"><i class="fa-solid fa-gear mr-2 text-emerald-800"></i>Configurar cabeçalho e endereço</summary><div class="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2"><label class="text-xs font-semibold sm:col-span-2">Endereço institucional<input id="recEnderecoCfg" value="'+esc(institution?.endereco||'')+'" placeholder="Endereço completo" class="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm font-normal"></label><label class="text-xs font-semibold">CNES ou CNPJ (opcional)<input id="recCnesCfg" value="'+esc(institution?.cnpj_cnes||'')+'" placeholder="CNES / CNPJ" class="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm font-normal"></label><label class="text-xs font-semibold">Cidade / UF<input id="recCidadeCfg" value="'+esc(institution?.cidade_uf||'João Pessoa - PB')+'" placeholder="Cidade - UF" class="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm font-normal"></label><div class="sm:col-span-2"><button type="button" onclick="cpamReceituarioSalvarEndereco()" class="rounded-lg bg-[#123C32] px-4 py-2.5 text-xs font-bold text-white">Salvar dados do cabeçalho</button><p class="mt-2 text-[10px] text-slate-500">As alterações serão usadas nas próximas impressões.</p></div></div></details>';
}
function list(){
 const a=pane(),p=patient();setRoute('lista');
 const create=canWrite()?'<div class="space-y-2"><strong class="block text-xs text-slate-700">Qual receituário deseja emitir?</strong><div class="grid grid-cols-1 gap-3 sm:grid-cols-3"><button type="button" onclick="cpamReceituarioNovo(\'ambulatorial\')" class="group relative overflow-hidden rounded-xl border border-slate-200 bg-white p-4 pl-6 text-left shadow-sm transition hover:-translate-y-0.5 hover:shadow-md"><span class="absolute inset-y-0 left-0 w-2 bg-emerald-600"></span><strong class="block text-base font-extrabold text-slate-900"><i class="fa-solid fa-prescription-bottle-medical mr-2 text-emerald-700"></i>Receita comum</strong><small class="mt-1 block text-xs text-slate-600">Medicamentos de uso ambulatorial</small><span class="mt-3 inline-flex items-center text-xs font-bold text-emerald-800">Escolher modelo <i class="fa-solid fa-arrow-right ml-2"></i></span></button><button type="button" onclick="cpamReceituarioNovo(\'controle_especial\')" class="group relative overflow-hidden rounded-xl border border-slate-200 bg-white p-4 pl-6 text-left shadow-sm transition hover:-translate-y-0.5 hover:shadow-md"><span class="absolute inset-y-0 left-0 w-2 bg-violet-700"></span><strong class="block text-base font-extrabold text-slate-900"><i class="fa-solid fa-file-medical mr-2 text-violet-700"></i>Controle especial</strong><small class="mt-1 block text-xs text-slate-600">Receituário em duas vias</small><span class="mt-3 inline-flex items-center text-xs font-bold text-violet-800">Escolher modelo <i class="fa-solid fa-arrow-right ml-2"></i></span></button><button type="button" onclick="cpamReceituarioNovo(\'hospitalar\')" class="group relative overflow-hidden rounded-xl border border-slate-200 bg-white p-4 pl-6 text-left shadow-sm transition hover:-translate-y-0.5 hover:shadow-md"><span class="absolute inset-y-0 left-0 w-2 bg-sky-700"></span><strong class="block text-base font-extrabold text-slate-900"><i class="fa-solid fa-hospital mr-2 text-sky-700"></i>Prescrição hospitalar</strong><small class="mt-1 block text-xs text-slate-600">Medicamentos durante internação</small><span class="mt-3 inline-flex items-center text-xs font-bold text-sky-800">Escolher modelo <i class="fa-solid fa-arrow-right ml-2"></i></span></button></div></div>:'<div class="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">Você pode consultar e imprimir. Para emitir receitas, solicite ao administrador o vínculo com seu cadastro profissional e CRM.</div>';
 const rows=docs.map(d=>'<article class="rounded-xl border border-slate-200 bg-white p-3"><div class="flex flex-wrap items-center justify-between gap-2"><div><strong class="text-sm">'+esc(typeName(d.tipo))+'</strong><p class="mt-1 text-xs text-slate-500">'+esc(dateBR(d.data_documento))+' · '+esc(d.medico_nome)+' · CRM '+esc(d.medico_crm)+'</p><span class="text-[10px] font-bold '+(d.status==='finalizado'?'text-emerald-700':'text-amber-700')+'">'+(d.status==='finalizado'?'Finalizada':'Rascunho')+'</span></div><div class="flex flex-wrap gap-2"><button onclick="cpamReceituarioVer(\''+d.id+'\')" class="rounded-lg border px-3 py-2 text-xs">Abrir</button><button onclick="cpamReceituarioImprimir(\''+d.id+'\')" class="rounded-lg bg-[#123C32] px-3 py-2 text-xs font-bold text-white">Imprimir</button>'+(d.status==='rascunho'&&(admin()||d.criado_por===(usuarioAtual?.id))?'<button onclick="cpamReceituarioEditar(\''+d.id+'\')" class="rounded-lg border border-emerald-200 px-3 py-2 text-xs">Editar</button>':'')+'</div></div></article>').join('');
 a.innerHTML=intro+patientBox(p)+'<div class="mt-4 space-y-4">'+configPanel()+create+'<div class="flex items-center justify-between border-b pb-2"><strong class="text-sm">Histórico</strong><span class="text-xs text-slate-400">'+docs.length+' registro(s)</span></div>'+(rows?'<div class="space-y-2">'+rows+'</div>':'<div class="cpam-prontuario-empty"><i class="fa-regular fa-file-lines"></i><strong>Nenhum receituário registrado</strong><p>Os documentos emitidos aparecerão aqui.</p></div>')+'</div>';
}
function legacyText(x){
 const keys=['apresentacao','dose','via','frequencia','horarios','duracao','diluicao','orientacoes'];
 return keys.filter(k=>x[k]).map(k=>x[k]).join(' · ');
}
function item(x={},i,locked){
 const directions=x.orientacoes||legacyText(x);
 return '<article class="cpam-rec-item rounded-xl border border-slate-200 bg-white p-3"><div class="mb-2 flex items-center justify-between"><strong class="text-base font-extrabold tracking-tight text-emerald-950">Medicamento '+(i+1)+'</strong>'+(locked?'':'<button type="button" onclick="cpamReceituarioRemoverItem(this)" class="text-xs font-semibold text-rose-700">Remover</button>')+'</div><div class="grid grid-cols-1 gap-2 sm:grid-cols-[1fr_150px]"><label class="text-[10px] font-bold text-slate-600">Nome do medicamento<input data-rec="medicamento" value="'+esc(x.medicamento||'')+'" placeholder="Nome do medicamento" '+(locked?'disabled':'')+' class="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm font-normal"></label><label class="text-[10px] font-bold text-slate-600">Quantidade<input data-rec="quantidade" value="'+esc(x.quantidade||'')+'" placeholder="Ex.: 1 caixa" '+(locked?'disabled':'')+' class="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm font-normal"></label></div><label class="mt-2 block text-[10px] font-bold text-slate-600">Orientações de uso<textarea data-rec="orientacoes" rows="2" placeholder="Escreva como o paciente deverá utilizar o medicamento..." '+(locked?'disabled':'')+' class="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm font-normal">'+esc(directions)+'</textarea></label></article>';
}
function doctor(d){
 if(!admin())return '<div class="rounded-xl bg-emerald-50 p-3 text-xs text-emerald-900"><strong>Profissional responsável</strong><p>'+esc(linked?.nome)+' · CRM '+esc(linked?.crm)+'</p></div>';
 return '<div class="grid grid-cols-1 gap-2 sm:grid-cols-2"><label class="sm:col-span-2 text-xs font-bold">Médico<select id="recProf" onchange="cpamReceituarioSelecionarMedico()" class="mt-1 w-full rounded-lg border px-3 py-2.5"><option value="">Digitar nome e CRM</option>'+profs.map(x=>'<option value="'+esc(x.id)+'" '+(d?.medico_profissional_id===x.id?'selected':'')+'>'+esc(x.nome)+' · CRM '+esc(x.crm)+'</option>').join('')+'</select></label><label class="text-xs font-bold">Nome<input id="recNome" value="'+esc(d?.medico_nome||'')+'" class="mt-1 w-full rounded-lg border px-3 py-2.5"></label><label class="text-xs font-bold">CRM<input id="recCrm" value="'+esc(d?.medico_crm||'')+'" class="mt-1 w-full rounded-lg border px-3 py-2.5"></label></div>';
}
function commonFields(d,p){const saved=d?.dados_complementares||{};return '<label class="block text-xs font-semibold">CPF do paciente (opcional)<input id="recPacienteDocumento" value="'+esc(saved.documento_paciente||p.cpf||'')+'" placeholder="Informe o CPF se não constar no cadastro" class="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm font-normal"></label>';}
function controlFields(d,p){
 const saved=d?.dados_complementares||{};
 const address=saved.endereco_paciente||[p.endereco,p.numero,p.bairro,p.municipio,p.cep].filter(Boolean).join(', ');
 const doc=saved.documento_paciente||p.cpf||'';
 return '<section class="rounded-xl border border-violet-200 bg-violet-50/50 p-3 space-y-2"><strong class="block text-xs text-violet-950">Dados exigidos no controle especial</strong><label class="block text-xs font-semibold">Endereço completo do paciente<input id="recPacienteEndereco" value="'+esc(address)+'" placeholder="Rua, número, bairro, cidade e CEP" class="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm font-normal"></label><label class="block text-xs font-semibold">CPF ou passaporte<input id="recPacienteDocumento" value="'+esc(doc)+'" placeholder="CPF ou passaporte" class="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm font-normal"></label><p class="text-[10px] text-violet-900">Confira os dados antes de finalizar. O modelo oficial exige identificação e endereço do paciente.</p></section>';
}
function form(type,d){
 current=d||null;kind=d?.tipo||type;
 const p=patient(),locked=d?.status==='finalizado';setRoute(d?'editar':'novo',d?.id||kind);
 const label=kind==='controle_especial'?'Receituário de Controle Especial':kind==='hospitalar'?'Prescrição hospitalar':'Receita médica';
 pane().innerHTML=intro+patientBox(p)+'<form class="mt-4 space-y-3" onsubmit="return false"><div class="flex flex-wrap items-center justify-between gap-2"><strong class="text-sm">'+(d?'Editar rascunho':'Nova receita')+'</strong><span class="rounded-full bg-slate-100 px-3 py-1 text-[10px] font-bold">'+esc(label)+'</span></div><label class="block text-xs font-bold">Data<input id="recData" type="date" value="'+esc(d?.data_documento||today())+'" '+(locked?'disabled':'')+' class="mt-1 w-full rounded-lg border px-3 py-2.5 sm:max-w-xs"></label>'+(kind==='controle_especial'?controlFields(d,p):kind==='ambulatorial'?commonFields(d,p):'')+'<div class="flex items-center justify-between gap-2"><strong class="text-xs text-slate-800">Medicamentos e orientações</strong></div><div id="recItems" class="space-y-3">'+((d?.itens?.length?d.itens:[{}]).map((x,i)=>item(x,i,locked)).join(''))+'</div>'+(locked?'':'<button type="button" onclick="cpamReceituarioAdicionarItem()" class="flex w-full items-center justify-center gap-2 rounded-xl border-2 border-dashed border-emerald-400 bg-emerald-50 px-4 py-3.5 text-sm font-extrabold text-emerald-900 hover:bg-emerald-100"><i class="fa-solid fa-circle-plus text-lg"></i> Adicionar medicamento</button>')+'<label class="block text-xs font-bold">Observações (opcional)<textarea id="recObs" rows="2" '+(locked?'disabled':'')+' class="mt-1 w-full rounded-lg border px-3 py-2.5 text-sm font-normal" placeholder="Observações adicionais, se necessário">'+esc(d?.observacoes||'')+'</textarea></label><section class="rounded-xl border border-slate-200 p-3"><h4 class="mb-2 text-xs font-extrabold uppercase text-emerald-900">Identificação do médico</h4>'+doctor(d)+'</section><div class="flex flex-wrap justify-end gap-2 border-t pt-3"><button type="button" onclick="cpamReceituarioAbrir()" class="rounded-lg border px-4 py-2.5 text-xs">Voltar</button>'+(locked?'<button type="button" onclick="cpamReceituarioImprimir(\''+d.id+'\')" class="rounded-lg bg-[#123C32] px-4 py-2.5 text-xs font-bold text-white">Imprimir</button>':'<button type="button" onclick="cpamReceituarioSalvar(false)" class="rounded-lg border px-4 py-2.5 text-xs">Salvar rascunho</button><button type="button" onclick="cpamReceituarioSalvar(true)" class="rounded-lg bg-[#123C32] px-4 py-2.5 text-xs font-bold text-white">Finalizar e imprimir</button>')+'</div></form>';
 if(admin()&&d?.medico_profissional_id)selectDoctor();
}
function selectDoctor(){const p=profs.find(x=>x.id===$('recProf')?.value);if(p){$('recNome').value=p.nome;$('recCrm').value=p.crm;}}
function readItems(){return Array.from(document.querySelectorAll('.cpam-rec-item')).map(c=>{const o={};c.querySelectorAll('[data-rec]').forEach(x=>o[x.dataset.rec]=x.value.trim());return o;}).filter(o=>Object.values(o).some(Boolean));}
async function save(finalize){
 const p=patient(),items=readItems(),prof=admin()?profs.find(x=>x.id===$('recProf')?.value):linked;
 const name=admin()?($('recNome')?.value.trim()||''):linked?.nome||'',crm=admin()?($('recCrm')?.value.trim()||''):linked?.crm||'';
 if(!canWrite()){say('Sua conta não possui vínculo ativo com profissional e CRM. Solicite ao administrador.');return;}
 if(!items.some(x=>x.medicamento)){say('Informe o nome de pelo menos um medicamento.');return;}
 if(items.some(x=>!x.orientacoes)){say('Preencha as orientações de uso de cada medicamento.');return;}
 if(!name||!crm){say('Informe o nome do médico e o CRM.');return;}
 const dados_complementares={documento_paciente:$('recPacienteDocumento')?.value.trim()||p.cpf||''};
 if(kind==='controle_especial'){dados_complementares.endereco_paciente=$('recPacienteEndereco')?.value.trim()||'';if(!dados_complementares.endereco_paciente||!dados_complementares.documento_paciente){say('No controle especial, informe o endereço completo e o CPF ou passaporte do paciente.');return;}}
 const printWindow=finalize?window.open('about:blank','_blank'):null;
 const payload={paciente_id:p.id,tipo:kind,data_documento:$('recData').value||today(),itens,observacoes:$('recObs').value.trim()||null,dados_complementares,medico_profissional_id:admin()?(prof?.id||null):linked.id,medico_nome:name,medico_crm:crm,status:finalize?'finalizado':'rascunho'};
 try{
  let r=current?await supabaseClient.from('cpam_receituarios').update(payload).eq('id',current.id).eq('status','rascunho').select().maybeSingle():await supabaseClient.from('cpam_receituarios').insert(payload).select().single();
  if(r.error)throw r.error;if(!r.data)throw new Error('Nenhum registro foi atualizado. O rascunho pode ter sido finalizado em outra sessão. Atualize a tela e tente novamente.');current=r.data;
  if(finalize){say('Receituário finalizado.','sucesso');if(printWindow){await printDoc(current.id,printWindow);}else{say('O documento foi salvo, mas o navegador bloqueou a janela de impressão. Use o botão Imprimir no histórico.');}await open();}
  else{say('Rascunho salvo com sucesso.','sucesso');await open();}
 }catch(e){if(printWindow&&!printWindow.closed)printWindow.close();console.error('Falha ao salvar receituário:',e);say(e.message||'Não foi possível salvar o receituário.');}
}
async function view(id){
 setRoute('documento',id);
 const r=await supabaseClient.from('cpam_receituarios').select('*').eq('id',id).eq('paciente_id',patient()?.id).single();if(r.error){say(r.error.message);return;}
 current=r.data;const d=r.data;
 pane().innerHTML=intro+patientBox(patient())+'<div class="mt-4 space-y-3"><div class="flex flex-wrap justify-between gap-2"><div><h4 class="font-extrabold">'+esc(typeName(d.tipo))+'</h4><p class="mt-1 text-xs text-slate-500">'+esc(dateBR(d.data_documento))+' · '+esc(d.medico_nome)+' · CRM '+esc(d.medico_crm)+'</p></div><span class="text-xs font-bold">'+(d.status==='finalizado'?'FINALIZADA':'RASCUNHO')+'</span></div>'+(d.itens||[]).map((x,i)=>'<article class="rounded-xl border p-3"><strong class="text-sm">'+(i+1)+') '+esc(x.medicamento)+' '+(x.quantidade?'('+esc(x.quantidade)+')':'')+'</strong><p class="mt-1 whitespace-pre-wrap text-sm">'+esc(x.orientacoes||legacyText(x))+'</p></article>').join('')+(d.observacoes?'<p class="rounded-lg bg-slate-50 p-3 text-xs">'+esc(d.observacoes)+'</p>':'')+'<div class="flex justify-end gap-2"><button onclick="cpamReceituarioAbrir()" class="rounded-lg border px-4 py-2 text-xs">Voltar</button><button onclick="cpamReceituarioImprimir(\''+d.id+'\')" class="rounded-lg bg-[#123C32] px-4 py-2 text-xs font-bold text-white">Imprimir</button>'+(d.status==='rascunho'&&(admin()||d.criado_por===usuarioAtual?.id)?'<button onclick="cpamReceituarioEditar(\''+d.id+'\')" class="rounded-lg border px-4 py-2 text-xs">Editar</button>':'')+'</div></div>';
}
function parseLocalDate(value){if(!value)return null;const s=String(value).trim();let y,m,d;if(/^\\d{4}-\\d{2}-\\d{2}/.test(s)){[y,m,d]=s.slice(0,10).split('-').map(Number);}else if(/^\\d{2}\\/\\d{2}\\/\\d{4}$/.test(s)){[d,m,y]=s.split('/').map(Number);}else return null;const date=new Date(y,m-1,d,12);return date.getFullYear()===y&&date.getMonth()===m-1&&date.getDate()===d?date:null;}
function ageAt(birth,at){const b=parseLocalDate(birth),d=parseLocalDate(at||today());if(!b||!d||b>d)return '—';let years=d.getFullYear()-b.getFullYear(),months=d.getMonth()-b.getMonth();if(d.getDate()<b.getDate())months--;if(months<0){years--;months+=12;}if(years>0)return years+' ano(s)'+(months?' e '+months+' mês(es)':'');const total=Math.max(0,(d.getFullYear()-b.getFullYear())*12+(d.getMonth()-b.getMonth())-(d.getDate()<b.getDate()?1:0));return total+' mês(es)';}
function medicineLines(d){
 return (d.itens||[]).map((x,i)=>'<div class="rx-item"><p class="rx-name"><b>'+(i+1)+') '+esc(x.medicamento)+'</b>'+(x.quantidade?'<span class="dots"></span><b>('+esc(x.quantidade)+')</b>':'')+'</p><p class="rx-directions">'+esc(x.orientacoes||legacyText(x))+'</p></div>').join('');
}
function onePrintCopy(d,p,via){
 return '<section class="copy"><div class="head"><img class="logo" src="/logo-cpam.png"><div class="inst"><b>'+esc(institution?.nome_instituicao||'COMPLEXO PEDIÁTRICO ARLINDA MARQUES').toUpperCase()+'</b><span>IDENTIFICAÇÃO DO EMITENTE · CPAM · BLOCO CIRÚRGICO</span><span>'+esc(institution?.endereco||'')+(institution?.cnpj_cnes?' · CNES/CNPJ '+esc(institution.cnpj_cnes):'')+'</span><span>'+esc(institution?.cidade_uf||'João Pessoa - PB')+(institution?.telefone?' · '+esc(institution.telefone):'')+'</span></div><img class="logo" src="/SESPB.png"></div><h1>'+esc(typeName(d.tipo).toUpperCase())+'</h1>'+(via?'<div class="via">'+via+'</div>':'')+'<div class="patient"><p><b>Nome:</b> '+esc(p.nome_paciente)+'</p><p><b>Idade:</b> '+esc(ageAt(p.data_nascimento,d.data_documento))+' · <b>Nascimento:</b> '+esc(dateBR(p.data_nascimento))+'</p><p><b>Endereço:</b> '+esc(d.dados_complementares?.endereco_paciente||[p.endereco,p.numero,p.bairro,p.municipio,p.cep].filter(Boolean).join(', ')||'')+'</p><p><b>CPF / Passaporte:</b> '+esc(d.dados_complementares?.documento_paciente||p.cpf||'')+'</p></div><div class="prescription">'+medicineLines(d)+'</div>'+(d.observacoes?'<div class="obs">'+esc(d.observacoes)+'</div>':'')+'<div class="bottom-date">'+esc(institution?.cidade_uf||'João Pessoa - PB')+', '+esc(dateBR(d.data_documento))+'</div><div class="signature"><div class="sign-line"><b>'+esc(d.medico_nome)+'</b><br>CRM '+esc(d.medico_crm)+' / PB<br><span>Assinatura do prescritor</span></div></div>'+(d.tipo==='controle_especial'?'<div class="buyer"><b>IDENTIFICAÇÃO DO COMPRADOR</b><p>Nome completo: ______________________________________________</p><p>CPF / Passaporte: _____________________________________________</p><p>Endereço completo: ___________________________________________</p><p>Cidade: __________________________ UF: ______ Telefone: __________________</p><small>Campos para preenchimento pela farmácia, quando aplicável.</small></div>':'')+'</section>';
}
function printHtml(d,p){
 const copies=d.tipo==='controle_especial'?onePrintCopy(d,p,'1ª VIA — FARMÁCIA')+onePrintCopy(d,p,'2ª VIA — PACIENTE'):onePrintCopy(d,p,'');
 return '<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>'+esc(typeName(d.tipo))+'</title><style>@page{size:A4 portrait;margin:12mm}*{box-sizing:border-box}body{font:11pt Arial,sans-serif;color:#111;margin:0}.copy{min-height:0;position:relative;page-break-after:always;padding-bottom:0}.copy:last-child{page-break-after:auto}.head{display:grid;grid-template-columns:24mm 1fr 22mm;gap:4mm;align-items:center;border:1px solid #d9e4dc;border-top:3px solid #176b43;border-radius:3mm;padding:3mm}.logo{width:24mm;height:19mm;object-fit:contain}.inst b{display:block;font-size:11pt;color:#153d2a}.inst span{display:block;font-size:8pt;margin-top:2mm;color:#333}.head img:last-child{width:21mm}.copy h1{font-size:18pt;margin:7mm 0 5mm;color:#111}.via{font-size:9pt;font-weight:bold;text-align:right;margin-top:-3mm;margin-bottom:3mm}.patient{margin-bottom:7mm;line-height:1.4}.patient p{margin:1mm 0}.patient p:first-child{font-size:12pt}.prescription{min-height:0}.rx-item{margin:0 0 8mm;break-inside:avoid}.rx-name{display:flex;align-items:baseline;gap:2px;margin:0 0 2mm;font-size:11pt}.dots{flex:0 1 45mm;border-bottom:1px dotted #222;min-width:8mm}.rx-directions{margin:0 0 0 5mm;white-space:pre-wrap;line-height:1.5;font-size:11pt}.obs{margin-top:6mm;white-space:pre-wrap}.bottom-date{text-align:right;margin-top:9mm;font-size:9pt}.signature{position:relative;display:flex;justify-content:center;margin-top:12mm}.sign-line{width:90mm;border-top:1px solid #111;text-align:center;padding-top:2mm;font-size:11pt;line-height:1.4}.sign-line span{font-size:9pt}.copy+.copy{page-break-before:always}.copy+.copy .head{margin-top:0}@media screen{body{max-width:186mm;margin:10mm auto;padding:10mm;box-shadow:0 2px 18px #ccd5ce}}@media print{.copy{break-after:page}.copy:last-child{break-after:auto}}</style></head><body>'+copies+'</body></html>';
}
async function printDoc(id,existingWindow){
 let d=docs.find(x=>x.id===id);if(!d||d.id!==id){const r=await supabaseClient.from('cpam_receituarios').select('*').eq('id',id).eq('paciente_id',patient()?.id).single();if(r.error){say(r.error.message);return;}d=r.data;}
 const w=existingWindow||window.open('','_blank');if(!w){say('Permita a abertura de janelas para imprimir.');return;}let printed=false;const doPrint=()=>{if(printed)return;printed=true;try{w.focus();w.print();}catch(e){console.warn('Impressão aguardando carregamento:',e);}};w.onload=doPrint;w.document.open();w.document.write(printHtml(d,patient()));w.document.close();setTimeout(doPrint,800);
}
async function saveAddress(){
 if(!admin())return;
 const address=$('recEnderecoCfg')?.value.trim();if(!address){say('Informe o endereço institucional.');return;}
 const values={endereco:address,cnpj_cnes:$('recCnesCfg')?.value.trim()||null,cidade_uf:$('recCidadeCfg')?.value.trim()||'João Pessoa - PB',atualizado_em:new Date().toISOString()};
 try{
  if(institution?.id){const r=await supabaseClient.from('configuracoes_instituicao').update(values).eq('id',institution.id).select().single();if(r.error)throw r.error;institution=r.data;}
  else{const r=await supabaseClient.from('configuracoes_instituicao').insert({...values,nome_instituicao:'Complexo Pediátrico Arlinda Marques',ativo:true}).select().single();if(r.error)throw r.error;institution=r.data;}
  say('Endereço do cabeçalho atualizado.','sucesso');list();
 }catch(e){console.error(e);say(e.message||'Não foi possível atualizar o endereço.');}
}
window.cpamReceituarioAbrir=open;
window.addEventListener('popstate',routeFromHash);
window.addEventListener('hashchange',routeFromHash);
window.cpamReceituarioNovo=t=>{if(!canWrite()){say('Solicite ao administrador o vínculo com profissional e CRM.');return;}kind=t;form(t,null);};
window.cpamReceituarioEditar=id=>{const d=docs.find(x=>x.id===id);if(!d||d.status!=='rascunho'||(!admin()&&d.criado_por!==usuarioAtual?.id)){say('Este rascunho não está disponível para edição.');return;}form(d.tipo,d);};
window.cpamReceituarioAdicionarItem=()=>{const c=$('recItems');if(c)c.insertAdjacentHTML('beforeend',item({},c.children.length,false));};
window.cpamReceituarioRemoverItem=b=>b.closest('.cpam-rec-item')?.remove();
window.cpamReceituarioSelecionarMedico=selectDoctor;
window.cpamReceituarioSalvar=save;
window.cpamReceituarioVer=view;
window.cpamReceituarioImprimir=printDoc;
window.cpamReceituarioSalvarEndereco=saveAddress;
const old=window.cpamProntuarioAbrirTela;
if(typeof old==='function')window.cpamProntuarioAbrirTela=function(t){old(t);if(t==='receituario')void open();};
})();