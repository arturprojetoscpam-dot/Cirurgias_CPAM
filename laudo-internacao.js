(function(){
'use strict';
const T='cpam_laudos_internacao',A='cpam_laudos_internacao_adendos', $=id=>document.getElementById(id);
const esc=v=>String(v==null?'':v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const today=()=>{const d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');};
const br=v=>{if(!v)return '';const s=String(v).slice(0,10);return /^\d{4}-\d{2}-\d{2}$/.test(s)?s.slice(8,10)+'/'+s.slice(5,7)+'/'+s.slice(0,4):s;};
const pAtual=()=>{try{return pacienteHistoricoAtual||null;}catch(_){return window.pacienteHistoricoAtual||null;}};
const role=()=>{try{return String(perfilAtual?.role||'').toLowerCase();}catch(_){return String(window.perfilAtual?.role||'').toLowerCase();}};
const canEdit=()=>['administrador','coordenacao','bloco'].includes(role());
const nomeProf=()=>{try{return perfilAtual?.full_name||usuarioAtual?.user_metadata?.full_name||usuarioAtual?.email||perfilAtual?.email||'';}catch(_){return window.perfilAtual?.full_name||window.usuarioAtual?.user_metadata?.full_name||window.usuarioAtual?.email||'';}};
const aviso=(m,t)=>{try{if(typeof exibirToast==='function')return exibirToast(m,t||'erro');}catch(_){}return alert(m);};
const FIELD_IDS=['1','2','3','4','5','6','7','8','10','11','12_ddd','12_tel','13','14_ddd','14_tel','15','16','17','18','19','20','21','22','23','24','25','26','27','28','29','30','32','33','34','35','39','40','41','42','43','44','46','47','52','49','50','51'];
let modelText=null,frameDoc=null,currentDoc=null;
function defaults(p){
 const fone=String(p?.telefone||'').replace(/\D/g,''),d={'1':'COMPLEXO PEDIÁTRICO ARLINDA MARQUES','2':'2399318','3':'COMPLEXO PEDIÁTRICO ARLINDA MARQUES','4':'2399318','34':br(today())};
 if(!p)return d;
 Object.assign(d,{'5':p.nome_paciente||'','6':String(p.codigo_paciente||''),'7':p.cns||'','8':br(p.data_nascimento),'9':/^(m|masculino|1)$/i.test(p.sexo||'')?'M':/^(f|feminino|3)$/i.test(p.sexo||'')?'F':'','10':'','11':p.nome_mae||'','12_ddd':fone.length>=10?fone.slice(0,2):'','12_tel':fone.length>=10?fone.slice(2):fone,'13':'','14_ddd':'','14_tel':'','15':[p.endereco,p.numero,p.bairro].filter(Boolean).join(', '),'16':p.municipio||'','17':'','18':'','19':String(p.cep||'').replace(/\D/g,'')});
 return d;
}
async function loadModel(){if(modelText)return modelText;const r=await fetch('/laudo-internacao-modelo.html',{cache:'no-store'});if(!r.ok)throw Error('Não foi possível carregar o modelo original.');modelText=await r.text();if(!modelText.includes('id="sheet"')||!modelText.includes('595pt')||!modelText.includes('842pt'))throw Error('O arquivo do modelo original está incompleto.');return modelText;}
function parseModel(){
 const doc=new DOMParser().parseFromString(modelText,'text/html');doc.querySelector('.toolbar')?.remove();doc.querySelectorAll('script,[onclick]').forEach(el=>{if(el.tagName==='SCRIPT')el.remove();else el.removeAttribute('onclick');});
 const controls=Array.from(doc.querySelectorAll('.sheet .inp,.sheet .ta,.sheet .digit-group'));if(controls.length!==FIELD_IDS.length)throw Error('Estrutura do modelo divergente: '+controls.length+' campos editáveis encontrados.');
 controls.forEach((el,i)=>{el.dataset.field=FIELD_IDS[i];if(el.classList.contains('digit-group'))el.dataset.val='';else if(el.tagName==='TEXTAREA')el.textContent='';else{el.value='';el.setAttribute('value','');}});
 const ins=doc.querySelectorAll('.sheet .inp');ins[0].value='COMPLEXO PEDIÁTRICO ARLINDA MARQUES';ins[0].setAttribute('value',ins[0].value);ins[1].value='COMPLEXO PEDIÁTRICO ARLINDA MARQUES';ins[1].setAttribute('value',ins[1].value);
 const dg=doc.querySelectorAll('.sheet .digit-group');dg[0].dataset.val='2399318';dg[1].dataset.val='2399318';
 doc.querySelector('#sexo-m')?.replaceChildren();doc.querySelector('#sexo-f')?.replaceChildren();
 doc.querySelectorAll('.sheet .paren-click').forEach(el=>{const t=(el.textContent||'').replace(/\s+/g,' ').trim();
  if(el.querySelector('.pmark[data-grp="doc1"]')){el.dataset.optionGroup='31';el.dataset.optionValue=/CPF/.test(t)?'CPF':'CNS';}
  else if(el.querySelector('.pmark[data-grp="doc2"]')){el.dataset.optionGroup='48';el.dataset.optionValue=/CPF/.test(t)?'CPF':'CNS';}
  else if(el.querySelector('.pmark[data-grp="prev"]')){el.dataset.optionGroup='45';el.dataset.optionValue=t.replace(/[()]/g,'').trim();}
  else if(/^36\s*-/.test(t)){el.dataset.optionGroup='36';el.dataset.optionValue='X';}
  else if(/^37\s*-/.test(t)){el.dataset.optionGroup='37';el.dataset.optionValue='X';}
  else if(/^38\s*-/.test(t)){el.dataset.optionGroup='38';el.dataset.optionValue='X';}
 });
 const style=doc.createElement('style');style.textContent='@media screen{body{min-width:0}.sheet{transform-origin:top center;margin:10px auto 0}.inp:focus,.cell-inp:focus,.ta:focus{background:rgba(254,240,138,.55)}}';doc.head.appendChild(style);return doc;
}
function buildCells(doc){
 const sheet=doc.querySelector('#sheet');
 doc.querySelectorAll('.digit-group').forEach(grp=>{const x=parseFloat(grp.dataset.x),top=parseFloat(grp.dataset.top),h=parseFloat(grp.dataset.h),w=parseFloat(grp.dataset.w),len=parseInt(grp.dataset.len,10),step=w/len,val=grp.dataset.val||'';
  for(let i=0;i<len;i++){if(i){const tick=doc.createElement('div');tick.className='tick-line';tick.style.left=(x+i*step)+'pt';tick.style.top=top+'pt';tick.style.height=h+'pt';sheet.appendChild(tick);}
   const el=doc.createElement('input');el.type='text';el.maxLength=1;el.className='cell-inp';el.style.left=(x+i*step+.5)+'pt';el.style.top=(top-.5)+'pt';el.style.width=(step-1)+'pt';el.style.height=(h+.5)+'pt';el.style.fontFamily=grp.dataset.font;el.style.fontWeight=grp.dataset.weight;el.style.fontSize=grp.dataset.size;el.value=val[i]||'';el.setAttribute('value',el.value);el.dataset.grpId=x+'_'+top;el.dataset.idx=String(i);el.dataset.field=grp.dataset.field;
   el.addEventListener('input',()=>{if(el.value){const next=sheet.querySelector('.cell-inp[data-grp-id="'+el.dataset.grpId+'"][data-idx="'+(i+1)+'"]');if(next)next.focus();}});
   el.addEventListener('keydown',e=>{if(e.key==='Backspace'&&!el.value){const prev=sheet.querySelector('.cell-inp[data-grp-id="'+el.dataset.grpId+'"][data-idx="'+(i-1)+'"]');if(prev)prev.focus();}});
   el.addEventListener('paste',e=>{const v=(e.clipboardData||window.clipboardData).getData('text').replace(/\D/g,'');if(v.length>1){e.preventDefault();sheet.querySelectorAll('.cell-inp[data-grp-id="'+el.dataset.grpId+'"]').forEach((c,j)=>c.value=v[j]||'');}});
   sheet.appendChild(el);
  }
 });
 doc.querySelectorAll('.chk-box').forEach(el=>el.addEventListener('click',()=>{const m=el.id==='sexo-m';doc.querySelector('#sexo-m').textContent=m?'X':'';doc.querySelector('#sexo-f').textContent=m?'':'X';}));
 doc.querySelectorAll('.paren-click[data-option-group]').forEach(el=>el.addEventListener('click',()=>{const g=el.dataset.optionGroup,mark=el.querySelector('.pmark'),active=mark?.textContent==='X';doc.querySelectorAll('.paren-click[data-option-group="'+g+'"] .pmark').forEach(x=>x.textContent='');if(!active&&mark)mark.textContent='X';}));
}
function lockDoc(doc,locked){doc.querySelectorAll('.sheet .inp,.sheet .ta,.sheet .cell-inp').forEach(x=>x.readOnly=!!locked);doc.querySelectorAll('.sheet .chk-box,.sheet .paren-click').forEach(x=>x.style.pointerEvents=locked?'none':'');}
function setData(doc,data,locked){
 const d=Object.assign({},data||{});if(d.causa_externa&&!d['36']&&!d['37']&&!d['38']){const c=String(d.causa_externa).toLowerCase();if(c.includes('trânsito'))d['36']='X';else if(c.includes('típico'))d['37']='X';else if(c.includes('trajeto'))d['38']='X';}doc.querySelectorAll('.sheet .inp,.sheet .ta').forEach(el=>{const id=el.dataset.field;const value=d[id]??(id==='12_ddd'?d['12']:id==='14_ddd'?d['14']:id==='31'?d['31_documento']:id==='48'?d['48_documento']:'');el.value=value;if(el.tagName==='INPUT')el.setAttribute('value',value);else el.textContent=value;});
 doc.querySelectorAll('.digit-group').forEach(g=>{const key=g.dataset.x+'_'+g.dataset.top,v=String(d[g.dataset.field]||'').replace(/\D/g,'');doc.querySelectorAll('.cell-inp[data-grp-id="'+key+'"]').forEach((c,i)=>{c.value=v[i]||'';c.setAttribute('value',c.value);});});
 const sex=String(d['9']||'').toUpperCase();doc.querySelector('#sexo-m').textContent=['M','MASCULINO','1'].includes(sex)?'X':'';doc.querySelector('#sexo-f').textContent=['F','FEMININO','3'].includes(sex)?'X':'';
 doc.querySelectorAll('.paren-click[data-option-group]').forEach(el=>{const g=el.dataset.optionGroup,v=d[g]??(g==='31'?d['31_documento']:g==='48'?d['48_documento']:'');const mark=el.querySelector('.pmark');if(mark)mark.textContent=(String(v||'').toUpperCase()===String(el.dataset.optionValue||'').toUpperCase()||(['36','37','38'].includes(g)&&v==='X'))?'X':'';});
 lockDoc(doc,locked);
}
function readData(doc){
 const out={};doc.querySelectorAll('.sheet .inp,.sheet .ta').forEach(el=>out[el.dataset.field]=el.value||'');
 doc.querySelectorAll('.digit-group').forEach(g=>{const key=g.dataset.x+'_'+g.dataset.top;out[g.dataset.field]=Array.from(doc.querySelectorAll('.cell-inp[data-grp-id="'+key+'"]')).map(x=>x.value||'').join('');});
 out['9']=doc.querySelector('#sexo-m')?.textContent==='X'?'M':doc.querySelector('#sexo-f')?.textContent==='X'?'F':'';
 doc.querySelectorAll('.paren-click[data-option-group]').forEach(el=>{if(el.querySelector('.pmark')?.textContent==='X')out[el.dataset.optionGroup]=el.dataset.optionValue||'X';});
 return out;
}
function resizeFrame(){const frame=$('cpamAihFrame'),doc=frame?.contentDocument,sheet=doc?.querySelector('#sheet');if(!frame||!sheet)return;const width=frame.clientWidth||793,scale=Math.min(1,Math.max(.35,(width-16)/sheet.offsetWidth));sheet.style.transform='scale('+scale+')';doc.body.style.height=(sheet.offsetHeight*scale+24)+'px';frame.style.height=(sheet.offsetHeight*scale+24)+'px';}
function mountFrame(d,locked){
 const host=$('cpamAihFrameHost');if(!host)return;const frame=document.createElement('iframe');frame.id='cpamAihFrame';frame.className='cpam-aih-model-frame';frame.title='Modelo original do Laudo AIH';host.replaceChildren(frame);
 const doc=parseModel();buildCells(doc);setData(doc,d.dados||defaults(pAtual()),locked);frameDoc=doc;
 frame.addEventListener('load',()=>{frameDoc=frame.contentDocument;frameDoc.querySelectorAll('.cell-inp,.tick-line').forEach(x=>x.remove());buildCells(frameDoc);setData(frameDoc,d.dados||defaults(pAtual()),locked);resizeFrame();});frame.srcdoc='<!DOCTYPE html>'+doc.documentElement.outerHTML;
 if(window.ResizeObserver){const ro=new ResizeObserver(resizeFrame);ro.observe(host);}
}
async function authUser(){const r=await supabaseClient.auth.getUser();if(r.error)throw r.error;return r.data.user;}
function intro(){const p=pAtual();return '<div class="cpam-aih-intro"><span>CPAM · BLOCO CIRÚRGICO</span><h3>Laudo para Solicitação de Autorização de Internação Hospitalar</h3><p>Paciente: <strong>'+esc(p?.nome_paciente||'Paciente')+'</strong> · Prontuário Bloco '+esc(p?.codigo_paciente||'—')+'</p></div>';}
async function list(){
 const target=$('cpamAihConteudo'),p=pAtual();if(!target||!p?.id)return;target.innerHTML='<div class="cpam-aih-loading">Carregando laudos de internação...</div>';
 try{const r=await supabaseClient.from(T).select('id,data_documento,profissional_nome,status,criado_em').eq('paciente_id',p.id).order('criado_em',{ascending:false}).limit(200);if(r.error)throw r.error;const docs=r.data||[];
 const cards=docs.map(d=>'<article class="cpam-aih-document"><div><strong>'+esc(br(d.data_documento))+'</strong><span class="cpam-aih-status '+(d.status==='finalizado'?'done':'draft')+'">'+(d.status==='finalizado'?'FINALIZADO':'RASCUNHO')+'</span><p>'+esc(d.profissional_nome||'Profissional não identificado')+' · '+esc(br(d.criado_em))+'</p></div><div class="cpam-aih-actions"><button onclick="cpamAihAbrir(\''+d.id+'\')">Abrir</button>'+(d.status==='rascunho'&&canEdit()?'<button onclick="cpamAihEditar(\''+d.id+'\')">Editar</button>':'')+'<button onclick="cpamAihImprimir(\''+d.id+'\')">Imprimir</button></div></article>').join('');
 target.innerHTML='<div class="cpam-aih-toolbar"><div><h4>Laudos registrados</h4><p>'+docs.length+' documento(s) · Modelo original preservado após finalização.</p></div>'+(canEdit()?'<button class="cpam-aih-primary" onclick="cpamAihNovo()">+ Novo laudo</button>':'')+'</div>'+(cards||'<div class="cpam-aih-empty"><strong>Nenhum laudo de internação registrado</strong><p>Crie um rascunho para começar a preencher o formulário original.</p></div>');
 }catch(e){console.error(e);target.innerHTML='<div class="cpam-aih-error">Não foi possível carregar os laudos: '+esc(e.message||'Verifique as permissões.')+'</div>';}
}
async function getDoc(id){const r=await supabaseClient.from(T).select('*').eq('id',id).eq('paciente_id',pAtual()?.id).single();if(r.error)throw r.error;return r.data;}
function show(d,readOnly){
 currentDoc=d;const target=$('cpamAihConteudo'),final=d.status==='finalizado',locked=readOnly||final;if(!target)return;
 target.innerHTML=intro()+'<div class="cpam-aih-toolbar"><div><h4>'+(final?'Laudo original finalizado':'Preenchimento no formulário original')+'</h4><p>'+(final?'Documento original bloqueado. Complementos devem ser registrados em adendos.':'Preencha diretamente no modelo original; salve como rascunho ou finalize.')+'</p></div><div class="cpam-aih-actions"><button onclick="cpamAihVoltar()">Voltar</button><button onclick="cpamAihImprimir(\''+d.id+'\')">Imprimir / PDF</button></div></div><div class="cpam-aih-form"><div id="cpamAihFrameHost"></div></div>'+(final?'<div id="cpamAihAdendos" class="cpam-aih-adendos"><div class="cpam-aih-loading">Carregando adendos...</div></div>'+(canEdit()?'<div class="cpam-aih-document cpam-aih-adendo-create"><strong>Registrar adendo</strong><label for="cpamAihMotivoAdendo">Motivo do adendo</label><input id="cpamAihMotivoAdendo"><label for="cpamAihTextoAdendo">Texto do adendo</label><textarea id="cpamAihTextoAdendo" rows="4"></textarea><button class="cpam-aih-primary" onclick="cpamAihSalvarAdendo(\''+d.id+'\')">Salvar adendo</button></div>':''):(canEdit()?'<div class="cpam-aih-footer-actions"><button class="cpam-aih-secondary" onclick="cpamAihSalvar(false)">Salvar rascunho</button><button class="cpam-aih-primary" onclick="cpamAihSalvar(true)">Finalizar laudo</button></div>':'<p class="cpam-aih-muted">Seu perfil tem acesso de consulta. O documento está bloqueado para edição.</p>'));
 mountFrame(d,locked);if(final)loadAdendos(d.id);
}
window.cpamLaudoInternacaoAbrir=async function(){const p=pAtual();if(!p?.id){aviso('Abra primeiro o prontuário de um paciente.');return;}const pane=$('cpamProntuarioPaneInternacao');if(!pane){aviso('A aba Laudo de Internação não foi inicializada.');return;}try{await loadModel();pane.innerHTML=intro()+'<div id="cpamAihConteudo"></div>';await list();}catch(e){console.error(e);pane.innerHTML='<div class="cpam-aih-error">'+esc(e.message||'Não foi possível abrir o modelo original.')+'</div>';}}
window.cpamAihVoltar=list;
window.cpamAihNovo=async function(){if(!canEdit()){aviso('Seu perfil não possui permissão para elaborar laudo de internação.');return;}try{await loadModel();const p=pAtual(),u=await authUser();if(!p?.id||!u?.id)throw Error('Paciente ou usuário autenticado não identificado.');const snap={id:p.id,nome_paciente:p.nome_paciente||'',codigo_paciente:p.codigo_paciente||'',numero_cadastro_ambulatorio:p.numero_cadastro_ambulatorio||'',data_nascimento:p.data_nascimento||'',cns:p.cns||'',sexo:p.sexo||'',nome_mae:p.nome_mae||'',telefone:p.telefone||'',endereco:p.endereco||'',numero:p.numero||'',bairro:p.bairro||'',municipio:p.municipio||'',cep:p.cep||''};const r=await supabaseClient.from(T).insert({paciente_id:p.id,data_documento:today(),dados:defaults(p),snapshot_paciente:snap,profissional_nome:nomeProf(),status:'rascunho',criado_por:u.id}).select('*').single();if(r.error)throw r.error;show(r.data,false);}catch(e){console.error(e);aviso('Não foi possível criar o rascunho: '+(e.message||''));}}
window.cpamAihAbrir=async id=>{try{await loadModel();const d=await getDoc(id);show(d,d.status==='finalizado'||!canEdit());}catch(e){aviso('Não foi possível abrir o laudo: '+(e.message||''));}};
window.cpamAihEditar=async id=>{if(!canEdit())return;try{await loadModel();const d=await getDoc(id);if(d.status!=='rascunho')throw Error('Este documento já foi finalizado.');show(d,false);}catch(e){aviso('Não foi possível editar o rascunho: '+(e.message||''));}};
window.cpamAihSalvar=async finalizar=>{if(!canEdit())return;const id=currentDoc?.id;if(!id||!frameDoc){aviso('Rascunho não identificado.');return;}try{const u=await authUser(),payload={dados:readData(frameDoc),profissional_nome:nomeProf(),atualizado_por:u.id};if(finalizar){payload.status='finalizado';payload.finalizado_por=u.id;payload.finalizado_em=new Date().toISOString();}const r=await supabaseClient.from(T).update(payload).eq('id',id).eq('paciente_id',pAtual()?.id).eq('status','rascunho').select('*').single();if(r.error)throw r.error;aviso(finalizar?'Laudo finalizado. O modelo original foi preservado.':'Rascunho salvo com sucesso.','sucesso');show(r.data,finalizar);}catch(e){console.error(e);aviso('Não foi possível salvar o laudo: '+(e.message||''));}};
async function loadAdendos(id){const target=$('cpamAihAdendos');if(!target)return;try{const r=await supabaseClient.from(A).select('id,motivo,conteudo,profissional_nome,criado_em').eq('laudo_id',id).order('criado_em',{ascending:true});if(r.error)throw r.error;const cards=(r.data||[]).map((a,i)=>'<article class="cpam-aih-adendo"><div><strong>Adendo '+(i+1)+'</strong><span>'+esc(new Date(a.criado_em).toLocaleString('pt-BR'))+' · '+esc(a.profissional_nome||'Profissional não identificado')+'</span></div><p><b>Motivo:</b> '+esc(a.motivo)+'</p><p>'+esc(a.conteudo)+'</p><button onclick="cpamAihImprimirAdendo(\''+a.id+'\')">Imprimir adendo</button></article>').join('');target.innerHTML=cards||'<p class="cpam-aih-muted">Nenhum adendo registrado.</p>';}catch(e){target.innerHTML='<div class="cpam-aih-error">Não foi possível carregar os adendos: '+esc(e.message||'')+'</div>';}}
window.cpamAihSalvarAdendo=async id=>{if(!canEdit())return;const motivo=$('cpamAihMotivoAdendo')?.value?.trim(),conteudo=$('cpamAihTextoAdendo')?.value?.trim();if(!motivo||!conteudo){aviso('Preencha o motivo e o texto do adendo.');return;}try{const d=await getDoc(id);if(d.status!=='finalizado')throw Error('Adendos só podem ser registrados após a finalização.');const u=await authUser(),r=await supabaseClient.from(A).insert({laudo_id:id,motivo,conteudo,profissional_nome:nomeProf(),criado_por:u.id});if(r.error)throw r.error;aviso('Adendo registrado. O laudo original não foi alterado.','sucesso');loadAdendos(id);}catch(e){aviso('Não foi possível registrar o adendo: '+(e.message||''));}};
function printDocument(d,ad){
 const doc=parseModel(),sheet=doc.querySelector('#sheet'),controls=Array.from(sheet.querySelectorAll('.inp,.ta,.digit-group'));
 controls.forEach((el,i)=>{el.dataset.field=FIELD_IDS[i];if(el.classList.contains('digit-group'))el.dataset.val='';else if(el.tagName==='TEXTAREA')el.textContent='';else el.value='';});
 const vals=d.dados||{};sheet.querySelectorAll('.digit-group').forEach(g=>g.dataset.val=String(vals[g.dataset.field]||'').replace(/\D/g,''));
 sheet.querySelectorAll('.inp,.ta').forEach(el=>el.value=vals[el.dataset.field]??'');
 buildCells(doc);setData(doc,vals,true);
 const body=doc.body;body.innerHTML='';body.appendChild(sheet);
 if(ad){const page=doc.createElement('div');page.className='sheet';page.style.padding='42pt';page.style.boxSizing='border-box';page.style.fontFamily='Helvetica,Arial,sans-serif';page.innerHTML='<h2>ADENDO AO LAUDO DE INTERNAÇÃO</h2><p><b>Data:</b> '+esc(new Date(ad.criado_em).toLocaleString('pt-BR'))+'</p><p><b>Profissional:</b> '+esc(ad.profissional_nome||'')+'</p><p><b>Motivo:</b> '+esc(ad.motivo)+'</p><p>'+esc(ad.conteudo).replace(/\n/g,'<br>')+'</p>';body.appendChild(page);}
 const st=doc.createElement('style');st.textContent='@page{size:595pt 842pt;margin:0}body{display:block!important;background:#fff!important;margin:0!important;padding:0!important}.sheet{box-shadow:none!important;margin:0!important;page-break-after:always;break-after:page}.sheet:last-child{page-break-after:auto;break-after:auto}.inp:focus,.cell-inp:focus,.ta:focus{background:transparent!important}';doc.head.appendChild(st);return '<!DOCTYPE html>'+doc.documentElement.outerHTML;
}
function print(html){const w=window.open('','_blank');if(!w){aviso('Permita a abertura de janelas para imprimir.');return;}w.document.open();w.document.write(html);w.document.close();w.onload=()=>{w.focus();w.print();};}
window.cpamAihImprimir=async id=>{try{await loadModel();print(printDocument(await getDoc(id),null));}catch(e){aviso('Não foi possível imprimir: '+(e.message||''));}};
window.cpamAihImprimirAdendo=async id=>{try{await loadModel();const r=await supabaseClient.from(A).select('*').eq('id',id).single();if(r.error)throw r.error;print(printDocument(await getDoc(r.data.laudo_id),r.data));}catch(e){aviso('Não foi possível imprimir o adendo: '+(e.message||''));}};
})();