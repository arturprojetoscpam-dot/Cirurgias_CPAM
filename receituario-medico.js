(function(){
'use strict';
let docs=[],current=null,linked=null,profs=[],kind='ambulatorial';
const $=id=>document.getElementById(id), esc=v=>String(v==null?'':v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const patient=()=>window.pacienteHistoricoAtual||null, admin=()=>window.perfilAtual?.role==='administrador';
const canRead=()=>!!window.perfilAtual&&['administrador','coordenacao','cadastro','consulta','bloco'].includes(window.perfilAtual.role);
const canWrite=()=>admin()||!!linked;
const dateBR=v=>v?String(v).slice(0,10).split('-').reverse().join('/'):'—';
const today=()=>{const d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');};
const say=(m,t)=>window.exibirToast?window.exibirToast(m,t||'erro'):alert(m);
const pane=()=>$('cpamProntuarioPaneReceituario');
const intro='<div class="cpam-prontuario-page-intro"><span>PRONTUÁRIO · DOCUMENTOS CLÍNICOS</span><h3>Receituário Médico</h3><p>Receitas ambulatoriais e prescrições hospitalares vinculadas ao prontuário.</p></div>';
async function loadDoctors(){
 linked=null;profs=[];
 const uid=window.usuarioAtual?.id||window.perfilAtual?.user_id;
 const u=await window.supabaseClient.from('user_profiles').select('profissional_id,active').eq('user_id',uid).maybeSingle();
 if(u.error)throw u.error;
 if(u.data?.active&&u.data.profissional_id){
  const p=await window.supabaseClient.from('profissionais').select('id,nome,crm,especialidade,ativo').eq('id',u.data.profissional_id).maybeSingle();
  if(p.error)throw p.error;
  if(p.data?.ativo&&String(p.data.crm||'').trim())linked=p.data;
 }
 if(admin()){
  const p=await window.supabaseClient.from('profissionais').select('id,nome,crm,especialidade').eq('ativo',true).not('crm','is',null).order('nome');
  if(p.error)throw p.error;profs=(p.data||[]).filter(x=>String(x.crm||'').trim());
 }
}
function patientBox(p){return '<div class="grid grid-cols-1 gap-2 rounded-xl border border-slate-200 bg-slate-50 p-3 sm:grid-cols-2 lg:grid-cols-4"><div class="sm:col-span-2"><small class="block text-[9px] font-bold uppercase text-slate-500">Paciente</small><strong class="text-sm">'+esc(p.nome_paciente)+'</strong></div><div><small class="block text-[9px] font-bold uppercase text-slate-500">Prontuário</small><strong class="text-xs">'+esc(p.codigo_paciente||p.numero_cadastro_ambulatorio||'—')+'</strong></div><div><small class="block text-[9px] font-bold uppercase text-slate-500">Nascimento</small><strong class="text-xs">'+esc(dateBR(p.data_nascimento))+'</strong></div><div><small class="block text-[9px] font-bold uppercase text-slate-500">Nome da mãe</small><strong class="text-xs">'+esc(p.nome_mae||'—')+'</strong></div><div><small class="block text-[9px] font-bold uppercase text-slate-500">CPF / CNS</small><strong class="text-xs">'+esc(p.cpf||'—')+' / '+esc(p.cns||'—')+'</strong></div></div>';}
async function open(){
 const a=pane(),p=patient();if(!a)return;
 if(!p?.id){a.innerHTML=intro+'<div class="cpam-prontuario-empty"><strong>Paciente não identificado</strong><p>Feche e abra novamente o prontuário.</p></div>';return;}
 if(!canRead()){a.innerHTML=intro+'<div class="cpam-prontuario-empty"><strong>Acesso não disponível</strong></div>';return;}
 a.innerHTML=intro+'<div class="cpam-evo-list-loading"><i class="fa-solid fa-spinner fa-spin"></i><span>Carregando receituários...</span></div>';
 try{
  await loadDoctors();
  const r=await window.supabaseClient.from('cpam_receituarios').select('*').eq('paciente_id',p.id).order('data_documento',{ascending:false}).order('criado_em',{ascending:false});
  if(r.error)throw r.error;docs=r.data||[];list();
 }catch(e){console.error(e);a.innerHTML=intro+'<div class="cpam-evo-list-error"><strong>Não foi possível carregar os receituários.</strong><p>'+esc(e.message)+'</p><button onclick="cpamReceituarioAbrir()" class="cpam-evo-action-view">Tentar novamente</button></div>';}
}
function list(){
 const a=pane(),p=patient();
 const create=canWrite()?'<div class="grid grid-cols-1 gap-3 sm:grid-cols-2"><button onclick="cpamReceituarioNovo(\'ambulatorial\')" class="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-left"><strong class="block text-sm">Receita ambulatorial</strong><small>Medicamentos para uso em casa</small></button><button onclick="cpamReceituarioNovo(\'hospitalar\')" class="rounded-xl border border-sky-200 bg-sky-50 p-4 text-left"><strong class="block text-sm">Prescrição hospitalar</strong><small>Medicamentos durante internação</small></button></div>':'<div class="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">Você pode consultar e imprimir. Para emitir receitas, solicite ao administrador o vínculo com seu cadastro profissional e CRM.</div>';
 const rows=docs.map(d=>'<article class="rounded-xl border border-slate-200 bg-white p-4"><div class="flex flex-wrap items-start justify-between gap-3"><div><div class="flex flex-wrap items-center gap-2"><strong class="text-sm">'+(d.tipo==='hospitalar'?'Prescrição hospitalar':'Receita ambulatorial')+'</strong><span class="rounded-full px-2 py-1 text-[9px] font-bold '+(d.status==='finalizado'?'bg-emerald-50 text-emerald-800':'bg-amber-50 text-amber-800')+'">'+(d.status==='finalizado'?'Finalizada':'Rascunho')+'</span></div><p class="mt-1 text-xs text-slate-500">'+esc(dateBR(d.data_documento))+' · '+esc(d.medico_nome)+' · CRM '+esc(d.medico_crm)+'</p><small class="text-slate-400">'+(d.itens||[]).length+' medicamento(s)</small></div><div class="flex flex-wrap gap-2"><button onclick="cpamReceituarioVer(\''+d.id+'\')" class="rounded-lg border px-3 py-2 text-xs">Abrir</button><button onclick="cpamReceituarioImprimir(\''+d.id+'\')" class="rounded-lg bg-[#123C32] px-3 py-2 text-xs font-bold text-white">Imprimir</button>'+(d.status==='rascunho'&&(admin()||d.criado_por===(window.usuarioAtual?.id))?'<button onclick="cpamReceituarioEditar(\''+d.id+'\')" class="rounded-lg border border-emerald-200 px-3 py-2 text-xs">Editar</button>':'')+'</div></div></article>').join('');
 a.innerHTML=intro+patientBox(p)+'<div class="mt-4 space-y-4">'+create+'<div class="flex items-center justify-between border-b pb-2"><strong class="text-sm">Histórico de receituários</strong><span class="text-xs text-slate-400">'+docs.length+' registro(s)</span></div>'+(rows?'<div class="space-y-3">'+rows+'</div>':'<div class="cpam-prontuario-empty"><i class="fa-regular fa-file-lines"></i><strong>Nenhum receituário registrado</strong><p>Os documentos emitidos aparecerão aqui.</p></div>')+'</div>';
}
const common=[['medicamento','Medicamento','Nome do medicamento'],['apresentacao','Apresentação / concentração','Ex.: solução, comprimido, mg/mL'],['dose','Dose','Dose prescrita'],['via','Via de administração','Ex.: oral, IV, IM'],['frequencia','Frequência / intervalo','Ex.: a cada 8 horas']];
function item(x={},i,locked){
 const extra=kind==='hospitalar'?[['horarios','Horários','Ex.: 06h, 14h e 22h'],['duracao','Duração / período','Ex.: enquanto internado'],['diluicao','Diluição / administração','Orientação de preparo']]:[['duracao','Duração','Ex.: 7 dias'],['quantidade','Quantidade','Quantidade a dispensar'],['orientacoes','Orientações ao paciente','Instruções adicionais']];
 return '<article class="cpam-rec-item rounded-xl border border-slate-200 p-3 sm:p-4"><div class="mb-3 flex justify-between"><strong class="text-xs text-emerald-900">Medicamento '+(i+1)+'</strong>'+(locked?'':'<button type="button" onclick="cpamReceituarioRemoverItem(this)" class="text-xs text-rose-700">Remover</button>')+'</div><div class="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">'+common.concat(extra).map(f=>'<label class="text-[10px] font-bold text-slate-600">'+f[2]+'<input data-rec="'+f[0]+'" value="'+esc(x[f[0]]||'')+'" placeholder="'+f[2]+'" '+(locked?'disabled':'')+' class="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2.5 text-xs font-normal"></label>').join('')+'</div></article>';
}
function doctor(d){
 if(!admin())return '<div class="rounded-xl bg-emerald-50 p-3 text-xs text-emerald-900"><strong>Profissional responsável</strong><p>'+esc(linked?.nome)+' · CRM '+esc(linked?.crm)+'</p></div>';
 return '<div class="grid grid-cols-1 gap-3 sm:grid-cols-2"><label class="sm:col-span-2 text-xs font-bold">Selecionar profissional<select id="recProf" onchange="cpamReceituarioSelecionarMedico()" class="mt-1 w-full rounded-lg border px-3 py-2.5"><option value="">Informar manualmente</option>'+profs.map(x=>'<option value="'+esc(x.id)+'" '+(d?.medico_profissional_id===x.id?'selected':'')+'>'+esc(x.nome)+' · CRM '+esc(x.crm)+'</option>').join('')+'</select></label><label class="text-xs font-bold">Nome do médico<input id="recNome" value="'+esc(d?.medico_nome||'')+'" class="mt-1 w-full rounded-lg border px-3 py-2.5"></label><label class="text-xs font-bold">CRM<input id="recCrm" value="'+esc(d?.medico_crm||'')+'" class="mt-1 w-full rounded-lg border px-3 py-2.5"></label></div>';
}
function form(type,d){
 current=d||null;kind=d?.tipo||type;
 const p=patient(),locked=d?.status==='finalizado';
 pane().innerHTML=intro+patientBox(p)+'<form class="mt-4 space-y-4" onsubmit="return false"><div class="flex flex-wrap items-center justify-between"><strong class="text-sm">'+(d?'Editar rascunho':kind==='hospitalar'?'Nova prescrição hospitalar':'Nova receita ambulatorial')+'</strong><span class="rounded-full bg-slate-100 px-3 py-1 text-[10px] font-bold">'+(kind==='hospitalar'?'HOSPITALAR':'AMBULATORIAL')+'</span></div><label class="block text-xs font-bold">Data do documento<input id="recData" type="date" value="'+esc(d?.data_documento||today())+'" '+(locked?'disabled':'')+' class="mt-1 w-full rounded-lg border px-3 py-2.5 sm:max-w-xs"></label><div class="flex flex-wrap items-center justify-between"><strong class="text-xs uppercase text-emerald-900">Medicamentos</strong>'+(locked?'':'<button type="button" onclick="cpamReceituarioAdicionarItem()" class="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-bold">+ Adicionar medicamento</button>')+'</div><div id="recItems" class="space-y-3">'+((d?.itens?.length?d.itens:[{}]).map((x,i)=>item(x,i,locked)).join(''))+'</div><label class="block text-xs font-bold">Observações gerais<textarea id="recObs" rows="3" '+(locked?'disabled':'')+' class="mt-1 w-full rounded-lg border px-3 py-2.5" placeholder="Observações complementares">'+esc(d?.observacoes||'')+'</textarea></label><section class="rounded-xl border p-3 sm:p-4"><h4 class="mb-3 text-xs font-extrabold uppercase text-emerald-900">Identificação médica</h4>'+doctor(d)+'</section><div class="flex flex-wrap justify-end gap-2 border-t pt-4"><button type="button" onclick="cpamReceituarioAbrir()" class="rounded-lg border px-4 py-2.5 text-xs">Voltar</button>'+(locked?'<button type="button" onclick="cpamReceituarioImprimir(\''+d.id+'\')" class="rounded-lg bg-[#123C32] px-4 py-2.5 text-xs font-bold text-white">Imprimir A4</button>':'<button type="button" onclick="cpamReceituarioSalvar(false)" class="rounded-lg border px-4 py-2.5 text-xs">Salvar rascunho</button><button type="button" onclick="cpamReceituarioSalvar(true)" class="rounded-lg bg-[#123C32] px-4 py-2.5 text-xs font-bold text-white">Salvar e finalizar</button>')+'</div></form>';
 if(admin()&&d?.medico_profissional_id)selectDoctor();
}
function selectDoctor(){const p=profs.find(x=>x.id===$('recProf')?.value);if(p){$('recNome').value=p.nome;$('recCrm').value=p.crm;}}
function readItems(){return Array.from(document.querySelectorAll('.cpam-rec-item')).map(c=>{const o={};c.querySelectorAll('[data-rec]').forEach(x=>o[x.dataset.rec]=x.value.trim());return o;}).filter(o=>Object.values(o).some(Boolean));}
async function save(finalize){
 const p=patient(),items=readItems(),prof=admin()?profs.find(x=>x.id===$('recProf')?.value):linked;
 const name=admin()?($('recNome')?.value.trim()||''):linked?.nome||'',crm=admin()?($('recCrm')?.value.trim()||''):linked?.crm||'';
 if(!canWrite()){say('Sua conta não possui vínculo ativo com profissional e CRM. Solicite ao administrador.');return;}
 if(!items.some(x=>x.medicamento)){say('Informe ao menos um medicamento.');return;}
 if(!name||!crm){say('Informe o nome do médico e o CRM.');return;}
 const payload={paciente_id:p.id,tipo:kind,data_documento:$('recData').value||today(),itens:items,observacoes:$('recObs').value.trim()||null,medico_profissional_id:admin()?(prof?.id||null):linked.id,medico_nome:name,medico_crm:crm,status:'rascunho'};
 try{
  let r=current?await window.supabaseClient.from('cpam_receituarios').update(payload).eq('id',current.id).eq('status','rascunho').select().single():await window.supabaseClient.from('cpam_receituarios').insert(payload).select().single();
  if(r.error)throw r.error;current=r.data;
  if(finalize){const f=await window.supabaseClient.from('cpam_receituarios').update({status:'finalizado'}).eq('id',r.data.id).eq('status','rascunho').select().single();if(f.error)throw f.error;current=f.data;say('Receituário finalizado e bloqueado para edição.','sucesso');await open();await view(current.id);}
  else{say('Rascunho salvo com sucesso.','sucesso');await open();}
 }catch(e){console.error(e);say(e.message||'Não foi possível salvar o receituário.');}
}
async function view(id){
 const r=await window.supabaseClient.from('cpam_receituarios').select('*').eq('id',id).eq('paciente_id',patient()?.id).single();if(r.error){say(r.error.message);return;}
 current=r.data;const d=r.data;
 pane().innerHTML=intro+patientBox(patient())+'<div class="mt-4 space-y-3"><div class="flex flex-wrap justify-between gap-2"><div><h4 class="font-extrabold">'+(d.tipo==='hospitalar'?'Prescrição hospitalar':'Receita ambulatorial')+'</h4><p class="mt-1 text-xs text-slate-500">'+esc(dateBR(d.data_documento))+' · '+esc(d.medico_nome)+' · CRM '+esc(d.medico_crm)+'</p></div><span class="text-xs font-bold">'+(d.status==='finalizado'?'FINALIZADA':'RASCUNHO')+'</span></div>'+(d.itens||[]).map((x,i)=>'<article class="rounded-xl border p-3"><strong class="text-sm">'+(i+1)+'. '+esc(x.medicamento)+'</strong><div class="mt-2 grid grid-cols-1 gap-2 text-xs sm:grid-cols-2 lg:grid-cols-3">'+Object.entries(x).filter(([k,v])=>k!=='medicamento'&&v).map(([k,v])=>'<div><small class="block uppercase text-slate-500">'+esc(k.replaceAll('_',' '))+'</small>'+esc(v)+'</div>').join('')+'</div></article>').join('')+(d.observacoes?'<p class="rounded-lg bg-slate-50 p-3 text-xs">'+esc(d.observacoes)+'</p>':'')+'<div class="flex justify-end gap-2"><button onclick="cpamReceituarioAbrir()" class="rounded-lg border px-4 py-2 text-xs">Voltar</button><button onclick="cpamReceituarioImprimir(\''+d.id+'\')" class="rounded-lg bg-[#123C32] px-4 py-2 text-xs font-bold text-white">Imprimir A4</button>'+(d.status==='rascunho'&&(admin()||d.criado_por===window.usuarioAtual?.id)?'<button onclick="cpamReceituarioEditar(\''+d.id+'\')" class="rounded-lg border px-4 py-2 text-xs">Editar</button>':'')+'</div></div>';
}
function printHtml(d,p){
 const labels={apresentacao:'Apresentação / concentração',dose:'Dose',via:'Via de administração',frequencia:'Frequência / intervalo',duracao:'Duração',quantidade:'Quantidade',orientacoes:'Orientações',horarios:'Horários',diluicao:'Diluição / administração'};
 const rows=(d.itens||[]).map((x,i)=>'<section class="med"><h2>'+(i+1)+'. '+esc(x.medicamento)+'</h2><div class="fields">'+Object.entries(x).filter(([k,v])=>k!=='medicamento'&&v).map(([k,v])=>'<div><small>'+esc(labels[k]||k.replaceAll('_',' '))+'</small><strong>'+esc(v)+'</strong></div>').join('')+'</div></section>').join('');
 return '<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>Receituário Médico</title><style>@page{size:A4 portrait;margin:13mm}*{box-sizing:border-box}body{font:10pt Arial;color:#26382e;margin:0}.head{display:grid;grid-template-columns:22mm 1fr 22mm;gap:4mm;align-items:center;border:1px solid #d9e4dc;border-top:3px solid #176b43;border-radius:3mm;padding:3mm}.logo{width:22mm;height:18mm;object-fit:contain}.inst{text-align:left}.inst b{display:block;font-size:10pt;color:#244b35}.inst span{display:block;font-size:8pt;margin-top:2mm;color:#176b43;font-weight:bold}.title{margin:6mm 0 4mm;text-align:left}.title h1{font-size:16pt;color:#244b35;margin:0}.title p{font-size:8pt;color:#64756a}.patient,.med,.notes{border:1px solid #d6e2d9;border-radius:2mm;padding:3mm;margin-bottom:3mm;break-inside:avoid}.patient{display:grid;grid-template-columns:2fr 1fr 1fr;gap:3mm;background:#f8fbf8}.patient small,.fields small{display:block;color:#52705d;font-size:7pt;font-weight:bold;text-transform:uppercase;margin-bottom:1mm}.patient strong,.fields strong{font-size:9pt;white-space:pre-wrap;overflow-wrap:anywhere}.med h2{font-size:10pt;color:#176b43;margin:0 0 3mm;border-bottom:1px solid #e5ece7;padding-bottom:2mm}.fields{display:grid;grid-template-columns:repeat(3,1fr);gap:3mm}.notes{white-space:pre-wrap}.foot{display:flex;gap:20mm;margin-top:18mm;break-inside:avoid}.sign{flex:2;text-align:center}.date{flex:1;text-align:center}.line{border-top:1px solid #607a68;padding-top:2mm;font-size:9pt}.muted{font-size:8pt;color:#64756a;margin-top:2mm}@media screen{body{max-width:184mm;margin:10mm auto;padding:10mm;box-shadow:0 3px 20px #ccd5ce}}@media(max-width:600px){.fields,.patient{grid-template-columns:1fr 1fr}.head{grid-template-columns:16mm 1fr 16mm}.logo{width:16mm;height:14mm}}</style></head><body><header class="head"><img class="logo" src="/logo-cpam.png" alt="Logo CPAM"><div class="inst"><b>COMPLEXO PEDIÁTRICO ARLINDA MARQUES</b><span>Bloco Cirúrgico | CPAM</span></div><img class="logo" src="/SESPB.png" alt="SESPB"></header><div class="title"><h1>RECEITUÁRIO MÉDICO</h1><p>'+(d.tipo==='hospitalar'?'Prescrição hospitalar':'Receita ambulatorial')+' · '+esc(dateBR(d.data_documento))+'</p></div><section class="patient"><div><small>Paciente</small><strong>'+esc(p.nome_paciente)+'</strong></div><div><small>Prontuário</small><strong>'+esc(p.codigo_paciente||p.numero_cadastro_ambulatorio||'—')+'</strong></div><div><small>Nascimento</small><strong>'+esc(dateBR(p.data_nascimento))+'</strong></div><div><small>Nome da mãe</small><strong>'+esc(p.nome_mae||'—')+'</strong></div><div><small>CPF</small><strong>'+esc(p.cpf||'—')+'</strong></div><div><small>CNS</small><strong>'+esc(p.cns||'—')+'</strong></div></section>'+rows+(d.observacoes?'<section class="notes"><b>Observações gerais</b><p>'+esc(d.observacoes)+'</p></section>':'')+'<footer class="foot"><div class="sign"><div class="line"><b>'+esc(d.medico_nome)+'</b><br>CRM '+esc(d.medico_crm)+'</div><div class="muted">Assinatura / Carimbo do Médico</div></div><div class="date"><div class="line">'+esc(dateBR(d.data_documento))+'</div><div class="muted">Data</div></div></footer></body></html>';
}
async function printDoc(id){
 let d=docs.find(x=>x.id===id);if(!d||d.id!==id){const r=await window.supabaseClient.from('cpam_receituarios').select('*').eq('id',id).eq('paciente_id',patient()?.id).single();if(r.error){say(r.error.message);return;}d=r.data;}
 const w=window.open('','_blank');if(!w){say('Permita a abertura de janelas para imprimir.');return;}w.document.open();w.document.write(printHtml(d,patient()));w.document.close();w.addEventListener('load',()=>{w.focus();w.print();},{once:true});
}
window.cpamReceituarioAbrir=open;
window.cpamReceituarioNovo=t=>{if(!canWrite()){say('Solicite ao administrador o vínculo com profissional e CRM.');return;}kind=t;form(t,null);};
window.cpamReceituarioEditar=id=>{const d=docs.find(x=>x.id===id);if(!d||d.status!=='rascunho'||(!admin()&&d.criado_por!==window.usuarioAtual?.id)){say('Este rascunho não está disponível para edição.');return;}form(d.tipo,d);};
window.cpamReceituarioAdicionarItem=()=>{const c=$('recItems');if(c)c.insertAdjacentHTML('beforeend',item({},c.children.length,false));};
window.cpamReceituarioRemoverItem=b=>b.closest('.cpam-rec-item')?.remove();
window.cpamReceituarioSelecionarMedico=selectDoctor;
window.cpamReceituarioSalvar=save;
window.cpamReceituarioVer=view;
window.cpamReceituarioImprimir=printDoc;
const old=window.cpamProntuarioAbrirTela;
if(typeof old==='function')window.cpamProntuarioAbrirTela=function(t){old(t);if(t==='receituario')void open();};
})();