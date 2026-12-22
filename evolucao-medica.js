
(function(){
    'use strict';
    let cpamEvoDocumentoAtual=null;
    let cpamProntuarioBiopsiasCache=[];
    let cpamProntuarioBiopsiaSAMEAtual=null;
    let cpamEvoDocumentosCache=[];
    const cpamEvoPodeEditar=()=>!!perfilAtual&&['administrador','coordenacao','bloco'].includes(String(perfilAtual.role||'').trim().toLowerCase());
    const cpamEvoEsc=v=>String(v==null?'':v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
    const cpamEvoTagsPermitidas=new Set(['B','STRONG','I','EM','U','MARK','BR','P','DIV','UL','OL','LI']);
    function cpamEvoSanitizarHtml(valor){
        const doc=new DOMParser().parseFromString('<div>'+String(valor==null?'':valor)+'</div>','text/html');
        const raiz=doc.body.firstElementChild;
        const copiar=no=>{
            if(no.nodeType===Node.TEXT_NODE)return doc.createTextNode(no.nodeValue||'');
            if(no.nodeType!==Node.ELEMENT_NODE)return doc.createDocumentFragment();
            const tag=no.tagName.toUpperCase();
            if(tag==='SPAN'||tag==='FONT'){
                const cor=String(no.getAttribute('style')||'').match(/background-color\s*:\s*(#[0-9a-f]{6}|rgb\(255\s*,\s*242\s*,\s*168\))/i);
                if(cor){const marca=doc.createElement('mark');Array.from(no.childNodes).forEach(ch=>marca.appendChild(copiar(ch)));return marca;}
                const frag=doc.createDocumentFragment();Array.from(no.childNodes).forEach(ch=>frag.appendChild(copiar(ch)));return frag;
            }
            if(!cpamEvoTagsPermitidas.has(tag)){
                const frag=doc.createDocumentFragment();
                if(!['SCRIPT','STYLE','IFRAME','OBJECT','SVG','MATH'].includes(tag))Array.from(no.childNodes).forEach(ch=>frag.appendChild(copiar(ch)));
                return frag;
            }
            const el=doc.createElement(tag.toLowerCase());
            Array.from(no.childNodes).forEach(ch=>el.appendChild(copiar(ch)));
            return el;
        };
        const saida=doc.createElement('div');
        if(raiz)Array.from(raiz.childNodes).forEach(ch=>saida.appendChild(copiar(ch)));
        return saida.innerHTML;
    }
    function cpamEvoHtmlLegado(valor){
        const texto=String(valor==null?'':valor);
        return /<(?:\/?(?:b|strong|i|em|u|mark|br|p|div|ul|ol|li))\b[^>]*>/i.test(texto)?cpamEvoSanitizarHtml(texto):cpamEvoEsc(texto);
    }
    window.cpamEvoFormatar=function(comando,valor){
        const editor=document.getElementById('cpamEvoTexto');if(!editor)return;
        editor.focus();
        if(comando==='hiliteColor'){document.execCommand('styleWithCSS',false,true);document.execCommand('hiliteColor',false,valor||'#fff2a8');}
        else document.execCommand(comando,false,null);
    };

    const cpamEvoHoje=()=>{const d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');};
    const cpamEvoDataBR=v=>{if(!v)return '—';const p=String(v).slice(0,10).split('-');return p.length===3?p[2]+'/'+p[1]+'/'+p[0]:String(v);};
    const cpamEvoNomeMedico=()=>perfilAtual?.full_name||usuarioAtual?.user_metadata?.full_name||usuarioAtual?.email||perfilAtual?.email||'Profissional não identificado';
    const cpamEvoIdade=(nascimento,data)=>{try{const n=normalizarDataParaInput(nascimento)||String(nascimento||'').slice(0,10);const d=String(data||cpamEvoHoje()).slice(0,10);if(!/^\d{4}-\d{2}-\d{2}$/.test(n)||!/^\d{4}-\d{2}-\d{2}$/.test(d))return '';const a=n.split('-').map(Number),b=d.split('-').map(Number);let idade=b[0]-a[0];if(b[1]<a[1]||(b[1]===a[1]&&b[2]<a[2]))idade--;return idade>=0&&idade<=130?idade:'';}catch(_){return '';}}
    function cpamEvoDadosPaciente(p,d){
        if(!p)return '';
        d=d||{};
        const cir=(Array.isArray(todosRegistros)?todosRegistros:[]).find(x=>x.id===d.cirurgia_id);
        const codigo=typeof formatarCodigoPaciente==='function'?formatarCodigoPaciente(p.codigo_paciente):String(p.codigo_paciente||p.numero_cadastro_ambulatorio||'—');
        const cirurgia=cir?(cir.Procedimento1||'Procedimento')+' · '+cpamEvoDataBR(cir.Data_da_Cirurgia):'Não vinculada';
        const idade=d.idade==null?cpamEvoIdade(p.data_nascimento,d.data_documento||cpamEvoHoje()):d.idade;
        const campos=[['Prontuário interno (Bloco)',codigo],['Enfermaria',d.enfermaria||'—'],['Leito',d.leito||'—'],['Idade',idade===''?'—':idade+' anos'],['Peso',d.peso_kg==null?'—':d.peso_kg+' kg'],['Cirurgia vinculada',cirurgia]];
        return '<section class="cpam-evo-patient-card"><div class="cpam-evo-patient-top"><div><span class="cpam-evo-patient-kicker">NOME DO PACIENTE</span><h4 class="cpam-evo-patient-name">'+cpamEvoEsc(p.nome_paciente||'Paciente')+'</h4></div><span class="cpam-evo-patient-badge"><i class="fa-solid fa-shield-heart"></i> Prontuário CPAM</span></div><div class="cpam-evo-patient-grid">'+campos.map((x,i)=>'<div class="cpam-evo-patient-field '+(i===0?'principal':'')+(i===5?' surgery':'')+'"><span>'+cpamEvoEsc(x[0])+'</span><strong>'+cpamEvoEsc(x[1])+'</strong></div>').join('')+'</div></section>';
    }
    function cpamEvoPainel(){return document.getElementById('cpamEvolucaoPainel');}
    function cpamEvoPaciente(){return pacienteHistoricoAtual;}
    function cpamEvoAviso(msg,tipo){if(typeof exibirToast==='function')exibirToast(msg,tipo||'erro');else alert(msg);}
    function cpamEvoStatus(status){return '<span class="cpam-evo-status '+(status==='finalizado'?'finalizado':'rascunho')+'">'+(status==='finalizado'?'Finalizado':'Rascunho')+'</span>';}
    window.cpamAbrirPainelEvolucao=async function(){
        if(!perfilAtual||!['administrador','coordenacao','cadastro','consulta','bloco'].includes(perfilAtual.role)){cpamEvoAviso('Seu perfil não possui acesso às evoluções médicas.');return;}
        const paciente=cpamEvoPaciente();
        if(!paciente?.id){cpamEvoAviso('Abra primeiro o prontuário de um paciente.');return;}
        const painel=cpamEvoPainel();if(!painel){console.error('Painel de evolução não encontrado no prontuário.');cpamEvoAviso('A tela de evolução não foi inicializada. Atualize a página e tente novamente.');return;}painel.classList.remove('hidden');
        document.getElementById('cpamEvolucaoNomePaciente').textContent=paciente.nome_paciente||'Paciente';
        document.getElementById('cpamEvolucaoCodigoPaciente').textContent=typeof formatarCodigoPaciente==='function'?formatarCodigoPaciente(paciente.codigo_paciente):String(paciente.codigo_paciente||'—');
        document.getElementById('cpamEvolucaoNova').classList.toggle('hidden',!cpamEvoPodeEditar());
        if(typeof window.cpamProntuarioAbrirTela==='function')window.cpamProntuarioAbrirTela('evolucao');
        painel.scrollIntoView({behavior:'smooth',block:'start'});
        
    };
    window.cpamFecharPainelEvolucao=function(){cpamEvoDocumentoAtual=null;if(typeof window.cpamProntuarioAbrirTela==='function')window.cpamProntuarioAbrirTela('dados');};
    async function cpamEvoCarregarLista(){
        const alvo=document.getElementById('cpamEvolucaoConteudo'),paciente=cpamEvoPaciente();
        if(!alvo)return;
        if(!paciente?.id){alvo.innerHTML='<div class="cpam-evo-list-error"><strong>Não foi possível identificar o paciente.</strong><p>Feche o prontuário e abra novamente o cadastro do paciente para carregar as evoluções.</p></div>';return;}
        alvo.innerHTML='<div class="cpam-evo-list-loading"><i class="fa-solid fa-spinner fa-spin"></i><span>Carregando evoluções registradas...</span></div>';
        try{
            const r=await supabaseClient.from('cpam_evolucoes_medicas')
                .select('id,paciente_id,cirurgia_id,data_documento,enfermaria,leito,idade,peso_kg,evolucao,prescricao_itens,medico_nome,medico_crm,status,criado_em,atualizado_em,finalizado_em')
                .eq('paciente_id',paciente.id)
                .order('data_documento',{ascending:false})
                .order('criado_em',{ascending:false});
            if(r.error)throw r.error;
            cpamEvoDocumentosCache=(r.data||[]).sort((a,b)=>{
                const da=String(a.data_documento||a.criado_em||'');
                const db=String(b.data_documento||b.criado_em||'');
                return db.localeCompare(da);
            });
            const botaoNova=cpamEvoPodeEditar()
                ?'<button type="button" onclick="cpamEvoNovoDocumento()" class="cpam-evo-new-button"><i class="fa-solid fa-plus"></i><span>Nova evolução</span></button>'
                :'';
            if(!cpamEvoDocumentosCache.length){
                alvo.innerHTML='<div class="cpam-evo-list-toolbar"><div><h4>Histórico de evoluções</h4><p>Registros clínicos deste paciente</p></div>'+botaoNova+'</div><div class="cpam-evo-list-empty"><span class="cpam-evo-empty-icon"><i class="fa-regular fa-file-lines"></i></span><strong>Não há evoluções registradas no sistema.</strong><p>Quando uma evolução for criada, ela aparecerá nesta lista com a data e o nome do médico responsável.</p></div>';
                return;
            }
            const linhas=cpamEvoDocumentosCache.map(d=>{
                const medico=cpamEvoEsc(d.medico_nome||'Profissional não informado')+(d.medico_crm?' · CRM '+cpamEvoEsc(d.medico_crm):'');
                const status=cpamEvoStatus(d.status);
                const acoes='<div class="cpam-evo-table-actions"><button type="button" onclick="cpamEvoAbrirDocumento(\''+d.id+'\')" class="cpam-evo-action-view"><i class="fa-solid fa-eye"></i><span>Visualizar</span></button>'+(d.status==='rascunho'&&cpamEvoPodeEditar()?'<button type="button" onclick="cpamEvoEditarDocumento(\''+d.id+'\')" class="cpam-evo-action-edit"><i class="fa-solid fa-pen"></i><span>Editar</span></button>':'')+'<button type="button" onclick="cpamEvoImprimirPorId(\''+d.id+'\')" class="cpam-evo-action-print"><i class="fa-solid fa-print"></i><span>Imprimir</span></button></div>';
                return '<tr><td data-label="Data"><strong>'+cpamEvoEsc(cpamEvoDataBR(d.data_documento))+'</strong></td><td data-label="Médico"><span class="cpam-evo-doctor-name">'+medico+'</span></td><td data-label="Situação">'+status+'</td><td data-label="Ações">'+acoes+'</td></tr>';
            }).join('');
            alvo.innerHTML='<div class="cpam-evo-list-toolbar"><div><h4>Histórico de evoluções</h4><p>'+cpamEvoDocumentosCache.length+' registro(s), da mais recente para a mais antiga</p></div>'+botaoNova+'</div><div class="cpam-evo-table-wrap"><table class="cpam-evo-history-table"><thead><tr><th>Data</th><th>Médico responsável</th><th>Situação</th><th>Ações</th></tr></thead><tbody>'+linhas+'</tbody></table></div>';
        }catch(e){
            console.error('Falha ao carregar evoluções médicas:',e);
            alvo.innerHTML='<div class="cpam-evo-list-error"><strong>Não foi possível carregar as evoluções.</strong><p>'+cpamEvoEsc(e.message||'Verifique sua conexão e as permissões de acesso.')+'</p><button type="button" onclick="cpamEvoCarregarListaPublico()" class="cpam-evo-action-view"><i class="fa-solid fa-rotate"></i><span>Tentar novamente</span></button></div>';
        }
    }
    window.cpamEvoNovoDocumento=async function(){if(!cpamEvoPodeEditar()){cpamEvoAviso('Seu perfil não possui permissão para elaborar evolução médica.');return;}const anterior=(cpamEvoDocumentosCache||[]).find(x=>x&&x.id);if(!anterior){cpamEvoAbrirFormulario(null);return;}const importar=await confirmarDialogo({titulo:'Iniciar nova evolução',mensagem:'Existe uma evolução anterior registrada em '+cpamEvoDataBR(anterior.data_documento)+'. Deseja aproveitar os dados desse registro?',detalhes:'Ao importar, serão copiados o texto da evolução, os itens da prescrição, enfermaria, leito, idade, peso e cirurgia vinculada. A data será atualizada para hoje e o profissional será o usuário atual. O documento anterior permanecerá inalterado.',tipo:'confirmacao',textoConfirmar:'Importar evolução anterior',textoCancelar:'Começar em branco'});if(!importar){cpamEvoAbrirFormulario(null);return;}const hoje=cpamEvoHoje();const dados={data_documento:hoje,enfermaria:anterior.enfermaria||'',leito:anterior.leito||'',idade:anterior.idade??cpamEvoIdade(cpamEvoPaciente()?.data_nascimento,hoje),peso_kg:anterior.peso_kg??'',cirurgia_id:anterior.cirurgia_id||null,evolucao:anterior.evolucao||'',prescricao_itens:Array.isArray(anterior.prescricao_itens)?anterior.prescricao_itens.map(x=>({medicamento:x.medicamento||'',horario:x.horario||''})):[],medico_nome:cpamEvoNomeMedico(),medico_crm:''};cpamEvoAbrirFormulario(dados);};
    window.cpamEvoAbrirDocumento=async function(id){try{const r=await supabaseClient.from('cpam_evolucoes_medicas').select('*').eq('id',id).eq('paciente_id',cpamEvoPaciente()?.id).single();if(r.error)throw r.error;cpamEvoDocumentoAtual=r.data;cpamEvoRenderizarLeitura(r.data);}catch(e){cpamEvoAviso('Não foi possível abrir o documento: '+(e.message||''));}};
    window.cpamEvoEditarDocumento=async function(id){if(!cpamEvoPodeEditar())return;try{const r=await supabaseClient.from('cpam_evolucoes_medicas').select('*').eq('id',id).eq('paciente_id',cpamEvoPaciente()?.id).eq('status','rascunho').single();if(r.error)throw r.error;cpamEvoAbrirFormulario(r.data);}catch(e){cpamEvoAviso('Este documento não está disponível para edição: '+(e.message||''));}};
    function cpamEvoRenderizarLeitura(d){
        const alvo=document.getElementById('cpamEvolucaoConteudo');if(!alvo)return;
        const pres=(d.prescricao_itens||[]).filter(x=>x.medicamento||x.horario);
        alvo.innerHTML='<div class="space-y-4"><div class="flex flex-wrap items-center justify-between gap-2"><div><h4 class="text-sm font-extrabold text-slate-800">Documento clínico · '+cpamEvoDataBR(d.data_documento)+'</h4><p class="mt-1 text-xs text-slate-500">'+cpamEvoEsc(d.medico_nome)+' '+(d.medico_crm?'· CRM '+cpamEvoEsc(d.medico_crm):'')+'</p></div><div class="flex gap-2"><button type="button" onclick="cpamEvoCarregarListaPublico()" class="rounded-lg border border-slate-200 px-3 py-2 text-xs font-bold text-slate-700">Voltar</button><button type="button" onclick="cpamEvoImprimirPorId(\''+d.id+'\')" class="rounded-lg bg-[#123C32] px-3 py-2 text-xs font-bold text-white"><i class="fa-solid fa-print mr-1"></i>Imprimir A4</button>'+(d.status==='rascunho'&&cpamEvoPodeEditar()?'<button type="button" onclick="cpamEvoEditarDocumento(\''+d.id+'\')" class="rounded-lg border border-emerald-200 px-3 py-2 text-xs font-bold text-emerald-800">Editar rascunho</button>':'')+'</div></div>'+cpamEvoStatus(d.status)+cpamEvoDadosPaciente(cpamEvoPaciente(),d)+'<div class="grid grid-cols-2 gap-2 md:grid-cols-4">'+[['Enfermaria',d.enfermaria],['Leito',d.leito],['Idade',d.idade==null?'':d.idade+' anos'],['Peso',d.peso_kg==null?'':d.peso_kg+' kg']].map(x=>'<div class="rounded-lg bg-slate-50 p-3"><span class="block text-[9px] font-bold uppercase text-slate-500">'+x[0]+'</span><strong class="mt-1 block text-sm text-slate-800">'+cpamEvoEsc(x[1]||'—')+'</strong></div>').join('')+'</div><section class="rounded-xl border border-slate-200 p-4"><h5 class="mb-2 text-xs font-extrabold uppercase text-emerald-800">Evolução médica</h5><p class="whitespace-pre-wrap text-sm leading-relaxed text-slate-700">'+cpamEvoHtmlLegado(d.evolucao||'—')+'</p></section><section class="rounded-xl border border-slate-200 p-4"><h5 class="mb-2 text-xs font-extrabold uppercase text-emerald-800">Prescrição médica</h5>'+(pres.length?'<div class="space-y-2">'+pres.map(x=>'<div class="flex justify-between gap-3 border-b border-slate-100 pb-2 text-sm"><span class="whitespace-pre-wrap">'+cpamEvoEsc(x.medicamento)+'</span><strong class="shrink-0">'+cpamEvoEsc(x.horario)+'</strong></div>').join('')+'</div>':'<p class="text-sm text-slate-500">Nenhum item informado.</p>')+'</section></div>';
    }
    window.cpamEvoCarregarListaPublico=cpamEvoCarregarLista;
    function cpamEvoAbrirFormulario(d){
        cpamEvoDocumentoAtual=d?.id&&d.status==='rascunho'?d:null;
        const p=cpamEvoPaciente(),hoje=d?.data_documento||cpamEvoHoje(),pres=d?.prescricao_itens||[];
        const cirurgias=Array.isArray(todosRegistros)?todosRegistros:[];
        const opts=cirurgias.map(c=>'<option value="'+cpamEvoEsc(c.id)+'" '+(d?.cirurgia_id===c.id?'selected':'')+'>'+cpamEvoEsc(cpamEvoDataBR(c.Data_da_Cirurgia)+' · '+(c.Procedimento1||'Cirurgia'))+'</option>').join('');
        const alvo=document.getElementById('cpamEvolucaoConteudo');
        alvo.innerHTML='<div class="space-y-4"><div class="flex flex-wrap items-center justify-between gap-2"><div><h4 class="text-sm font-extrabold text-slate-800">'+(d?.id?'Editar rascunho':'Nova evolução médica')+'</h4><p class="mt-1 text-xs text-slate-500">Documento vinculado ao prontuário deste paciente.</p></div>'+cpamEvoStatus(d?.status||'rascunho')+'</div>'+cpamEvoDadosPaciente(p,d)+'<form id="cpamEvoForm" onsubmit="cpamEvoSalvar(false);return false" class="cpam-evo-form-layout space-y-5"><div class="cpam-evo-data-grid grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4"><div><label class="cpam-evo-label" for="cpamEvoData">Data de Evolução</label><input id="cpamEvoData" class="cpam-evo-input" type="date" required value="'+cpamEvoEsc(hoje)+'"></div><div><label class="cpam-evo-label" for="cpamEvoEnfermaria">Enfermaria</label><input id="cpamEvoEnfermaria" class="cpam-evo-input" value="'+cpamEvoEsc(d?.enfermaria||'')+'" placeholder="Enfermaria"></div><div><label class="cpam-evo-label" for="cpamEvoLeito">Leito</label><input id="cpamEvoLeito" class="cpam-evo-input" value="'+cpamEvoEsc(d?.leito||'')+'" placeholder="Leito"></div><div><label class="cpam-evo-label" for="cpamEvoIdade">Idade (anos)</label><input id="cpamEvoIdade" class="cpam-evo-input" type="number" min="0" max="130" value="'+cpamEvoEsc(d?.idade??cpamEvoIdade(p?.data_nascimento,hoje))+'"></div><div><label class="cpam-evo-label" for="cpamEvoPeso">Peso (kg)</label><input id="cpamEvoPeso" class="cpam-evo-input" type="number" min="0.1" step="0.01" value="'+cpamEvoEsc(d?.peso_kg??'')+'" placeholder="kg"></div><div class="sm:col-span-2 lg:col-span-3"><label class="cpam-evo-label" for="cpamEvoCirurgia">Vincular a uma cirurgia (opcional)</label><select id="cpamEvoCirurgia" class="cpam-evo-input"><option value="">Documento geral do prontuário</option>'+opts+'</select></div></div><div class="cpam-evo-field-block"><label class="cpam-evo-label" for="cpamEvoTexto">Evolução médica</label><div class="cpam-evo-toolbar" role="toolbar" aria-label="Formatação da evolução médica"><button type="button" title="Negrito" aria-label="Negrito" onmousedown="event.preventDefault()" onclick="cpamEvoFormatar(\'bold\')"><strong>B</strong></button><button type="button" title="Itálico" aria-label="Itálico" onmousedown="event.preventDefault()" onclick="cpamEvoFormatar(\'italic\')"><em>I</em></button><button type="button" title="Sublinhado" aria-label="Sublinhado" onmousedown="event.preventDefault()" onclick="cpamEvoFormatar(\'underline\')"><u>U</u></button><button type="button" title="Marca-texto" aria-label="Marca-texto amarelo" onmousedown="event.preventDefault()" onclick="cpamEvoFormatar(\'hiliteColor\',\'#fff2a8\')"><i class="fa-solid fa-highlighter"></i></button><span aria-hidden="true"></span><button type="button" title="Desfazer" aria-label="Desfazer" onmousedown="event.preventDefault()" onclick="cpamEvoFormatar(\'undo\')"><i class="fa-solid fa-rotate-left"></i></button><button type="button" title="Refazer" aria-label="Refazer" onmousedown="event.preventDefault()" onclick="cpamEvoFormatar(\'redo\')"><i class="fa-solid fa-rotate-right"></i></button></div><div id="cpamEvoTexto" class="cpam-evo-textarea cpam-evo-rich-editor" contenteditable="true" role="textbox" aria-multiline="true" data-placeholder="Registre a evolução clínica...">'+cpamEvoHtmlLegado(d?.evolucao||'')+'</div></div><section class="cpam-evo-prescription-section overflow-hidden rounded-xl border border-emerald-100"><div class="flex items-center justify-between gap-2 bg-[#e6f2ea] px-3 py-3"><h5 class="text-xs font-extrabold uppercase tracking-wide text-[#2b543d]">Prescrição médica</h5><span class="text-[10px] font-semibold text-[#456653]">Medicamento / orientação e horário</span></div><div class="cpam-evo-mobile-scroll"><table class="cpam-evo-prescricao"><thead><tr><th>Prescrição médica</th><th style="width:130px">Horário</th></tr></thead><tbody>'+Array.from({length:13},(_,i)=>{const x=pres[i]||{};return '<tr><td><input aria-label="Prescrição '+(i+1)+'" data-cpam-evo-med="'+i+'" value="'+cpamEvoEsc(x.medicamento||'')+'" placeholder="Medicamento / orientação" '+(d?.status==='finalizado'?'disabled':'')+'></td><td><input aria-label="Horário '+(i+1)+'" data-cpam-evo-hora="'+i+'" value="'+cpamEvoEsc(x.horario||'')+'" placeholder="Ex.: 08:00" '+(d?.status==='finalizado'?'disabled':'')+'></td></tr>';}).join('')+'</tbody></table></div></section><div class="grid grid-cols-1 gap-3 sm:grid-cols-2"><div><label class="cpam-evo-label" for="cpamEvoMedico">Médico responsável</label><input id="cpamEvoMedico" class="cpam-evo-input" value="'+cpamEvoEsc(d?.medico_nome||cpamEvoNomeMedico())+'" readonly></div><div><label class="cpam-evo-label" for="cpamEvoCrm">CRM</label><input id="cpamEvoCrm" class="cpam-evo-input" value="'+cpamEvoEsc(d?.medico_crm||'')+'" placeholder="CRM do profissional"></div></div><div class="flex flex-wrap justify-end gap-2 border-t border-slate-100 pt-4"><button type="button" onclick="cpamEvoCarregarListaPublico()" class="rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-xs font-bold text-slate-700">Cancelar</button><button type="button" onclick="cpamEvoImprimirAtual()" class="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-bold text-emerald-800"><i class="fa-solid fa-print mr-1"></i>Pré-visualizar / imprimir</button><button type="button" onclick="cpamEvoSalvar(false)" class="rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-xs font-bold text-slate-700">Salvar rascunho</button><button type="button" onclick="cpamEvoSalvar(true)" class="rounded-lg bg-[#123C32] px-4 py-2.5 text-xs font-bold text-white hover:bg-[#1b5948]">Finalizar documento</button></div></form></div>';
        const dt=document.getElementById('cpamEvoData');dt.addEventListener('change',()=>{const idade=document.getElementById('cpamEvoIdade');if(idade&&!idade.value)idade.value=cpamEvoIdade(p?.data_nascimento,dt.value);});
        const atualizarCabecalho=()=>{const card=alvo.querySelector('.cpam-evo-patient-card');if(card)card.outerHTML=cpamEvoDadosPaciente(p,cpamEvoLerFormulario());};
        ['cpamEvoEnfermaria','cpamEvoLeito','cpamEvoIdade','cpamEvoPeso','cpamEvoCirurgia'].forEach(id=>{const el=document.getElementById(id);if(el)el.addEventListener('input',atualizarCabecalho);});
        dt.addEventListener('change',atualizarCabecalho);
        const textoEvolucao=document.getElementById('cpamEvoTexto');
        if(textoEvolucao){textoEvolucao.addEventListener('keydown',e=>{if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='z'){e.preventDefault();document.execCommand(e.shiftKey?'redo':'undo');}});}
    }
    function cpamEvoLerFormulario(){
        const itens=[];for(let i=0;i<13;i++){const medicamento=document.querySelector('[data-cpam-evo-med="'+i+'"]')?.value.trim()||'',horario=document.querySelector('[data-cpam-evo-hora="'+i+'"]')?.value.trim()||'';if(medicamento||horario)itens.push({medicamento,horario});}
        const peso=document.getElementById('cpamEvoPeso')?.value.trim()||'';
        return {data_documento:document.getElementById('cpamEvoData')?.value||cpamEvoHoje(),enfermaria:document.getElementById('cpamEvoEnfermaria')?.value.trim()||null,leito:document.getElementById('cpamEvoLeito')?.value.trim()||null,idade:document.getElementById('cpamEvoIdade')?.value===''?null:Number(document.getElementById('cpamEvoIdade')?.value),peso_kg:peso?Number(peso):null,cirurgia_id:document.getElementById('cpamEvoCirurgia')?.value||null,evolucao:cpamEvoSanitizarHtml(document.getElementById('cpamEvoTexto')?.innerHTML||'').trim(),prescricao_itens:itens,medico_nome:document.getElementById('cpamEvoMedico')?.value.trim()||cpamEvoNomeMedico(),medico_crm:document.getElementById('cpamEvoCrm')?.value.trim()||null};
    }
    window.cpamEvoSalvar=async function(finalizar){
        if(!cpamEvoPodeEditar()){cpamEvoAviso('Seu perfil não possui permissão para salvar evoluções.');return;}
        const p=cpamEvoPaciente();if(!p?.id)return;
        const c=cpamEvoLerFormulario();
        if(!c.data_documento||!c.medico_nome){cpamEvoAviso('Informe a data e o profissional responsável.');return;}
        if(!c.evolucao&&!c.prescricao_itens.length){cpamEvoAviso('Preencha a evolução médica ou ao menos um item da prescrição.');return;}
        if(c.peso_kg!==null&&(!Number.isFinite(c.peso_kg)||c.peso_kg<=0)){cpamEvoAviso('Informe um peso válido em quilogramas.');return;}
        if(c.idade!==null&&(!Number.isInteger(c.idade)||c.idade<0||c.idade>130)){cpamEvoAviso('Informe uma idade válida.');return;}
        const auth=await supabaseClient.auth.getUser();const uid=auth.data?.user?.id||usuarioAtual?.id;
        const agora=new Date().toISOString();
        if(finalizar){const ok=typeof confirmarDialogo==='function'?await confirmarDialogo({titulo:'Finalizar evolução?',mensagem:'Confirma a finalização desta evolução e prescrição?',detalhes:'Após finalizar, o documento ficará bloqueado para edição. Será possível consultá-lo e imprimi-lo no histórico do paciente.',tipo:'atencao',textoConfirmar:'Finalizar documento',textoCancelar:'Revisar'}):confirm('Finalizar e bloquear este documento?');if(!ok)return;}
        const payload={cirurgia_id:c.cirurgia_id,data_documento:c.data_documento,enfermaria:c.enfermaria,leito:c.leito,idade:c.idade,peso_kg:c.peso_kg,evolucao:c.evolucao,prescricao_itens:c.prescricao_itens,medico_nome:c.medico_nome,medico_crm:c.medico_crm,atualizado_por:uid||null,atualizado_em:agora};
        try{
            let r;
            if(cpamEvoDocumentoAtual){if(cpamEvoDocumentoAtual.status!=='rascunho')throw new Error('Documento finalizado não pode ser alterado.');r=await supabaseClient.from('cpam_evolucoes_medicas').update(payload).eq('id',cpamEvoDocumentoAtual.id).eq('status','rascunho').select().single();}
            else r=await supabaseClient.from('cpam_evolucoes_medicas').insert({...payload,paciente_id:p.id}).select().single();
            if(r.error)throw r.error;cpamEvoDocumentoAtual=r.data;
            if(finalizar){
                const fin=await supabaseClient.from('cpam_evolucoes_medicas').update({status:'finalizado',finalizado_por:uid,finalizado_em:new Date().toISOString(),atualizado_por:uid,atualizado_em:new Date().toISOString()}).eq('id',r.data.id).eq('status','rascunho').select().single();
                if(fin.error)throw fin.error;cpamEvoDocumentoAtual=fin.data;cpamEvoAviso('Documento finalizado e bloqueado.','sucesso');cpamEvoRenderizarLeitura(fin.data);
            }else{await cpamEvoCarregarLista();await confirmarDialogo({titulo:'Rascunho salvo',mensagem:'A evolução foi salva como rascunho e já está disponível no histórico do paciente.',detalhes:'Você poderá reabrir este documento para continuar a edição. A evolução anterior permanece preservada.',tipo:'confirmacao',textoConfirmar:'Entendi',textoCancelar:'Fechar'});}
        }catch(e){console.error('Falha ao salvar evolução médica:',e);cpamEvoAviso('Não foi possível salvar a evolução: '+(e.message||'verifique sua conexão e permissão.'));}
    };
    function cpamEvoHtmlImpressao(d,paciente){
        const esc=cpamEvoEsc,rows=(d.prescricao_itens||[]).filter(x=>x.medicamento||x.horario);
        const cir=(Array.isArray(todosRegistros)?todosRegistros:[]).find(x=>x.id===d.cirurgia_id);
        const campo=(label,value)=>'<div class="patient-field"><span class="field-label">'+label+'</span><strong>'+esc(value||'—')+'</strong></div>';
        const prescriptions=Array.from({length:Math.max(4,rows.length+4)},(_,i)=>{const x=rows[i]||{};return '<tr><td>'+esc(x.medicamento||'')+'</td><td>'+esc(x.horario||'')+'</td></tr>';}).join('');
        return '<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Evolução Médica e Prescrição Médica</title><style>@page{size:A4 portrait;margin:8mm 10mm 8mm}*{box-sizing:border-box}body{font-family:Segoe UI,Roboto,Arial,sans-serif;color:#000;font-size:9pt;line-height:1.32;margin:0;background:#fff}.page{width:100%;margin:0 auto}.top{display:grid;width:100%;grid-template-columns:22mm minmax(0,1fr) 22mm;gap:3mm;align-items:center;padding:2mm 3mm;border:1px solid #d7e5da;border-top:1.2mm solid #176B43;border-radius:2mm;background:#fff;margin-bottom:2.5mm}.logo{width:19mm;height:14mm;object-fit:contain;display:block}.institution{text-align:left;color:#176B43;letter-spacing:.2px;line-height:1.35}.institution strong{display:block;font-size:9.5pt;font-weight:800}.institution span{display:block;color:#176B43;font-size:7.5pt;font-weight:800}.doc-title{margin:0 0 2mm;text-align:left}.doc-title h1{font-size:13pt;margin:0;color:#176B43;font-weight:800}.doc-title p{font-size:7.5pt;margin:.5mm 0 0;color:#000}.banner{background:#176B43;color:#fff;padding:2.5mm 3mm;border-radius:2mm;font-size:9pt;font-weight:800;text-transform:uppercase;margin-bottom:3mm;letter-spacing:.35px}.patient{border:1px solid #cbd5e1;background:#f8fafc;padding:2mm 2.5mm;margin-bottom:2mm;border-radius:2mm;break-inside:avoid}.patient .patient-name-label{display:block;font-size:7pt;font-weight:800;letter-spacing:.5pt;color:#64748b;margin-bottom:1mm}.patient>strong{display:block;font-size:14pt;font-weight:850;color:#123c32;margin:0 0 1.5mm;line-height:1.12;overflow-wrap:anywhere}.pgrid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:1mm 2mm}.pgrid span{display:block;font-size:7pt;color:#64748b;font-weight:700}.pgrid b{display:block;font-size:8pt;color:#000;font-weight:700;line-height:1.18;overflow-wrap:anywhere}.section{border:1px solid #a7c9b3;border-radius:2mm;overflow:hidden;margin-bottom:2mm;break-inside:auto}.section h2{break-after:avoid}.prescription thead{display:table-header-group}.section h2{background:#e6f2ea;border-bottom:1px solid #a7c9b3;padding:1.5mm 2.5mm;margin:0;color:#176B43;font-size:8.5pt;text-transform:uppercase;letter-spacing:.4px}.section-body{padding:2.5mm 3mm;white-space:pre-wrap;overflow-wrap:anywhere;min-height:0;color:#000;font-size:9.2pt;line-height:1.35}.prescription{width:100%;border-collapse:collapse}.prescription th{background:#e6f2ea;color:#176B43;font-size:7.5pt;text-transform:uppercase;text-align:left;padding:1.5mm 2.5mm}.prescription td{height:6mm;border-bottom:1px solid #d4e6da;padding:1mm 2.5mm;vertical-align:top;white-space:pre-wrap;overflow-wrap:anywhere;color:#000}.prescription td:last-child,.prescription th:last-child{width:30mm;border-left:1px solid #a7c9b3}.footer{display:grid;grid-template-columns:2fr 1fr;align-items:start;gap:8mm;margin-top:4mm;break-inside:avoid}.signature{min-width:0;text-align:center}.date{min-width:0;text-align:center}.line{border-top:1px solid #000;padding-top:2mm;font-size:8pt;font-weight:700;text-transform:uppercase;color:#000;min-height:8mm}.date-rule{height:0;border-top:1px solid #000;width:100%}.date-clearance{height:20mm;min-height:20mm;display:flex;align-items:flex-end;justify-content:center}.date-value{font-size:10.5pt;font-weight:800;color:#000;line-height:1.18}.signature-rule{height:0;border-top:1px solid #000;width:100%}.signature-clearance{height:20mm;min-height:20mm}.signature-name{border-top:0;padding-top:0;font-size:12pt;font-weight:800;color:#000;line-height:1.25}.signature-crm{font-size:9.5pt;font-weight:800;color:#000;line-height:1.15;margin-top:.5mm}.signature-specialty{font-size:8.5pt;font-weight:600;color:#000;line-height:1.15;margin-top:.5mm}.date .line{font-size:12pt;font-weight:800;text-transform:none;color:#000;min-height:8mm}.signature-label{display:block;font-size:8pt;font-weight:400;color:#000;line-height:1.15;margin-top:.5mm}.date>span{display:block;font-size:8.4pt!important;line-height:1.3;margin-top:1.5mm;color:#000}.meta{font-size:7pt;color:#000;text-align:right;margin-top:1.5mm}@media print{html,body{width:100%;margin:0;background:#fff;-webkit-print-color-adjust:exact;print-color-adjust:exact}.top{position:static;width:100%;height:auto;background:#fff;break-inside:avoid}.patient-field,.section,.footer{break-inside:avoid}.section-body{orphans:3;widows:3}.section,.patient-field,.banner,.section h2,.prescription th{ -webkit-print-color-adjust:exact;print-color-adjust:exact}}@media screen{body{background:#eef3ef;padding:12px}.page{max-width:184mm;background:#fff;padding:6mm 8mm;box-shadow:0 4px 20px rgba(45,82,61,.08)}}@media(max-width:620px){.top{grid-template-columns:18mm minmax(0,1fr) 18mm;gap:2mm}.logo{width:18mm;height:14mm}.patient-grid{grid-template-columns:1fr 1fr}.patient-field.full{grid-column:1/-1}}<style>.print-toolbar{display:flex;justify-content:center;gap:10px;padding:12px;margin:0 auto 12px}.print-button{display:inline-flex;align-items:center;justify-content:center;gap:9px;min-height:44px;padding:11px 22px;border:0;border-radius:10px;background:#176B43;color:#fff;font:700 13px Segoe UI,Arial,sans-serif;cursor:pointer;box-shadow:0 2px 5px rgba(0,0,0,.12)}.print-button:hover{background:#125637}.print-button:focus-visible{outline:3px solid #86efac;outline-offset:2px}@media print{.print-toolbar{display:none!important}}</style></head><body><div class="print-toolbar"><button class="print-button" type="button" onclick="window.focus();window.print()"><span aria-hidden="true">🖨</span> Imprimir evolução</button></div><main class="page"><header class="top institution-card"><img class="logo" src="/logo-cpam.png" alt="Logo CPAM"><div class="institution"><strong>COMPLEXO PEDIÁTRICO ARLINDA MARQUES</strong><span>Bloco Cirúrgico | CPAM</span></div><img class="logo" src="/SESPB.png" alt="Secretaria de Estado da Saúde da Paraíba"></header><div class="doc-title"><h1>Evolução Médica e Prescrição Médica</h1><p>Registro clínico vinculado ao prontuário do paciente</p></div><section class="patient"><span class="patient-name-label">NOME DO PACIENTE</span><strong>'+esc(paciente?.nome_paciente||'—')+'</strong><div class="pgrid">'+[['Prontuário interno (Bloco)',typeof formatarCodigoPaciente==='function'?formatarCodigoPaciente(paciente?.codigo_paciente):paciente?.codigo_paciente],['Enfermaria',d.enfermaria],['Leito',d.leito],['Idade',d.idade==null?'':d.idade+' anos'],['Peso',d.peso_kg==null?'':d.peso_kg+' kg'],['Cirurgia vinculada',cir?(cir.Procedimento1||'Procedimento')+' · '+cpamEvoDataBR(cir.Data_da_Cirurgia):'Não vinculada']].map(x=>'<div><span>'+esc(x[0])+'</span><b>'+esc(x[1]||'—')+'</b></div>').join('')+'</div></section><section class="section"><h2>Evolução Médica</h2><div class="section-body">'+cpamEvoHtmlLegado(d.evolucao||'')+'</div></section><section class="section"><h2>Prescrição Médica · Horário</h2><table class="prescription"><thead><tr><th>Prescrição médica</th><th>Horário</th></tr></thead><tbody>'+prescriptions+'</tbody></table></section><footer class="footer"><div class="signature"><div class="signature-clearance" aria-hidden="true"></div><div class="signature-rule"></div><div class="signature-name">'+esc(d.medico_nome)+'</div><div class="signature-crm">'+(d.medico_crm?'CRM '+esc(d.medico_crm):'CRM não informado')+'</div><div class="signature-specialty">'+esc(d.medico_especialidade||d.medico_especialidade_nome||d.especialidade||'')+'</div><span class="signature-label">Assinatura / Carimbo do Médico</span></div><div class="date"><div class="date-clearance"><div class="date-value">'+cpamEvoDataBR(d.data_documento)+'</div></div><div class="date-rule"></div><span>Data de Evolução</span></div></footer><div class="meta">Documento '+(d.status==='finalizado'?'finalizado':'rascunho')+' · Gerado pelo Cirurgias_CPAM</div></main></body></html>';
    }
    window.cpamEvoImprimirPorId=async function(id){try{const r=await supabaseClient.from('cpam_evolucoes_medicas').select('*').eq('id',id).eq('paciente_id',cpamEvoPaciente()?.id).single();if(r.error)throw r.error;cpamEvoAbrirJanelaImpressao(r.data);}catch(e){cpamEvoAviso('Não foi possível preparar a impressão: '+(e.message||''));}};
    window.cpamEvoImprimirAtual=function(){try{const d=cpamEvoLerFormulario();d.status=cpamEvoDocumentoAtual?.status||'rascunho';cpamEvoAbrirJanelaImpressao(d);}catch(e){cpamEvoAviso('Não foi possível preparar a impressão.');}};
    function cpamEvoAbrirJanelaImpressao(d){const w=window.open('','_blank');if(!w){cpamEvoAviso('Permita a abertura de janelas para imprimir o documento.');return;}w.document.open();w.document.write(cpamEvoHtmlImpressao(d,cpamEvoPaciente()));w.document.close();w.focus();}
    const cpamProntuarioMenu=[
        ['cirurgias','Cirurgias','fa-list-check'],
        ['checklists','Checklist Cirurgia Segura','fa-clipboard-check'],
        ['agendadas','Cirurgias agendadas','fa-calendar-check'],
        ['dados','Dados pessoais','fa-user'],
        ['descricao','Descrição Cirúrgica','fa-file-lines'],
        ['apac','Laudo APAC','fa-file-medical'],
        ['internacao','Laudo de Internação','fa-hospital'],
        ['gastro','Laudos Gastro','fa-file-waveform'],
        ['evolucao','Evolução','fa-notes-medical'],
        ['receituario','Receituário','fa-prescription'],
        ['resumoAlta','Resumo de alta','fa-file-circle-check'],
        ['atestado','Atestado','fa-file-signature'],
        ['biopsias','Histórico de biópsias','fa-microscope']
    ];
    async function cpamProntuarioRenderizarAgendadas(){
        const alvo=document.getElementById('cpamProntuarioPaneAgendadas'),paciente=cpamEvoPaciente();
        if(!alvo||!paciente?.id)return;
        alvo.innerHTML='<div class="cpam-evo-list-loading"><i class="fa-solid fa-spinner fa-spin"></i><span>Consultando cirurgias agendadas...</span></div>';
        try{
            const r=await supabaseClient.from('agendamentos_eletivos').select('*').eq('paciente_id',paciente.id).order('data_prevista',{ascending:true}).limit(300);
            if(r.error)throw r.error;
            const hoje=cpamEvoHoje();
            const ativos=(r.data||[]).filter(a=>!['realizada','realizado','finalizado','concluido','concluído','cancelada','cancelado'].includes(String(a.situacao||a.status||'').toLowerCase()));
            const futuros=ativos.filter(a=>String(a.data_prevista||'').slice(0,10)>=hoje);
            const anteriores=ativos.filter(a=>!a.data_prevista||String(a.data_prevista).slice(0,10)<hoje);
            const esc=cpamEvoEsc;
            const card=a=>{
                const data=cpamEvoDataBR(a.data_prevista),turno=a.turno_cirurgico||a.turno_atend||'Turno a definir';
                const local=a.local||'Local a definir',situacao=a.situacao||a.status||'Agendada';
                return '<article class="cpam-prontuario-document-card"><div class="flex flex-wrap items-start justify-between gap-3"><div class="min-w-0"><strong class="block text-sm font-extrabold text-slate-900">'+esc(a.procedimento_nome||a.procedimento||'Procedimento cirúrgico')+'</strong><p class="mt-1 text-xs font-semibold text-slate-600"><i class="fa-regular fa-calendar mr-1 text-emerald-700"></i>'+esc(data)+'</p></div><span class="rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[10px] font-extrabold text-emerald-800">'+esc(situacao.replace(/_/g,' ').toUpperCase())+'</span></div><div class="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2"><div class="rounded-lg bg-slate-50 p-3"><span class="block text-[9px] font-bold uppercase text-slate-500">Turno</span><strong class="mt-1 block text-xs text-slate-800">'+esc(turno)+'</strong></div><div class="rounded-lg bg-slate-50 p-3"><span class="block text-[9px] font-bold uppercase text-slate-500">Local</span><strong class="mt-1 block text-xs text-slate-800">'+esc(local)+'</strong></div></div>'+(a.observacao_bloco?'<p class="mt-3 whitespace-pre-wrap text-xs text-slate-600">'+esc(a.observacao_bloco)+'</p>':'')+'</article>';
            };
            const secao=(titulo,lista,vazio)=>'<section class="mt-4"><div class="mb-3"><h4 class="text-sm font-extrabold text-slate-800">'+titulo+'</h4><p class="mt-1 text-xs text-slate-500">'+lista.length+' registro(s)</p></div>'+(lista.length?'<div class="grid grid-cols-1 gap-3 lg:grid-cols-2">'+lista.map(card).join('')+'</div>':'<div class="cpam-prontuario-empty"><i class="fa-regular fa-calendar-xmark"></i><strong>'+vazio+'</strong></div>')+'</section>';
            alvo.innerHTML='<div class="cpam-prontuario-page-intro"><span>PRONTUÁRIO · REGULAÇÃO CIRÚRGICA</span><h3>Cirurgias agendadas</h3><p>Consulte os procedimentos encaminhados para agendamento e acompanhe as datas e informações do Bloco Cirúrgico.</p></div>'+secao('Próximas cirurgias',futuros,'Nenhuma cirurgia futura agendada.')+secao('Aguardando definição ou com data anterior',anteriores,'Nenhuma cirurgia nesta situação.');
        }catch(error){
            console.error('Falha ao carregar cirurgias agendadas do prontuário:',error);
            alvo.innerHTML='<div class="cpam-evo-list-error"><strong>Não foi possível carregar as cirurgias agendadas.</strong><p>'+cpamEvoEsc(error.message||'Verifique as permissões de acesso e tente novamente.')+'</p><button type="button" onclick="cpamProntuarioRenderizarAgendadasPublico()" class="cpam-evo-action-view"><i class="fa-solid fa-rotate"></i><span>Tentar novamente</span></button></div>';
        }
    }
    window.cpamProntuarioRenderizarAgendadasPublico=cpamProntuarioRenderizarAgendadas;
    function cpamProntuarioPodeEditarBiopsia(){
        return !!(typeof cpamTemCapacidade==='function'&&(cpamTemCapacidade('bloco')||cpamTemCapacidade('coordenacao')));
    }
    function cpamProntuarioPodeReceberBiopsiaSAME(){
        return !!(typeof cpamTemCapacidade==='function'&&cpamTemCapacidade('same')&&
          !(cpamTemCapacidade('bloco')||cpamTemCapacidade('coordenacao')));
    }
    function cpamProntuarioDataHoraLocalInput(){
        const d=new Date(Date.now()-new Date().getTimezoneOffset()*60000);
        return d.toISOString().slice(0,16);
    }
    function cpamProntuarioDataHoraBR(valor){
        if(!valor)return '—';
        const d=new Date(valor);
        return Number.isNaN(d.getTime())?'—':d.toLocaleString('pt-BR',{timeZone:'America/Fortaleza'});
    }
    function cpamProntuarioFecharModalBiopsia(){
        const modal=document.getElementById('cpamProntuarioModalEditarBiopsia');
        if(modal)modal.classList.add('hidden');
        document.body.classList.remove('overflow-hidden');
    }
    function cpamProntuarioAbrirEdicaoBiopsia(id){
        const registro=cpamProntuarioBiopsiasCache.find(x=>String(x.id)===String(id));
        if(!registro||!cpamProntuarioPodeEditarBiopsia())return;
        const modal=document.getElementById('cpamProntuarioModalEditarBiopsia');
        if(!modal)return;
        const enviado=!!registro.enviado_em;
        document.getElementById('cpamProntuarioBiopsiaId').value=registro.id;
        document.getElementById('cpamProntuarioBiopsiaPeca').value=registro.peca_retirada||'';
        document.getElementById('cpamProntuarioBiopsiaLaboratorio').value=registro.laboratorio||'';
        document.getElementById('cpamProntuarioBiopsiaObservacao').value=registro.observacao_bloco||'';
        document.getElementById('cpamProntuarioBiopsiaPeca').disabled=enviado;
        document.getElementById('cpamProntuarioBiopsiaLaboratorio').disabled=enviado;
        document.getElementById('cpamProntuarioBiopsiaAvisoEnviada').classList.toggle('hidden',!enviado);
        modal.classList.remove('hidden');document.body.classList.add('overflow-hidden');
        if(!enviado)document.getElementById('cpamProntuarioBiopsiaPeca').focus();
    }
    async function cpamProntuarioSalvarEdicaoBiopsia(evento){
        if(evento)evento.preventDefault();
        if(!cpamProntuarioPodeEditarBiopsia())return;
        const id=document.getElementById('cpamProntuarioBiopsiaId')?.value;
        const registro=cpamProntuarioBiopsiasCache.find(x=>String(x.id)===String(id));
        if(!id||!registro){cpamEvoAviso('Não foi possível localizar a biópsia selecionada.');return;}
        const observacao=String(document.getElementById('cpamProntuarioBiopsiaObservacao')?.value||'').trim();
        const payload={observacao_bloco:observacao||null};
        if(!registro.enviado_em){
            const peca=String(document.getElementById('cpamProntuarioBiopsiaPeca')?.value||'').trim();
            const laboratorio=document.getElementById('cpamProntuarioBiopsiaLaboratorio')?.value||'';
            if(!peca){cpamEvoAviso('Informe a descrição da peça retirada.');return;}
            if(!['CEDC','CEDAPP'].includes(laboratorio)){cpamEvoAviso('Selecione o laboratório de destino.');return;}
            payload.peca_retirada=peca;payload.laboratorio=laboratorio;
        }
        const botao=document.getElementById('cpamProntuarioBiopsiaSalvar');
        if(botao){botao.disabled=true;botao.innerHTML='<i class="fa-solid fa-spinner fa-spin"></i> Salvando...';}
        try{
            const resposta=await supabaseClient.from('cpam_biopsias').update(payload).eq('id',id).select('id,peca_retirada,laboratorio,enviado_em,observacao_bloco').maybeSingle();
            if(resposta.error)throw resposta.error;
            if(!resposta.data)throw new Error('O registro não foi atualizado. Ele pode já ter sido enviado ou você não possui permissão para editá-lo.');
            const indice=cpamProntuarioBiopsiasCache.findIndex(x=>String(x.id)===String(id));
            if(indice>=0)cpamProntuarioBiopsiasCache[indice]={...cpamProntuarioBiopsiasCache[indice],...resposta.data};
            cpamProntuarioFecharModalBiopsia();
            cpamEvoAviso('Dados da biópsia atualizados com sucesso.');
            await cpamProntuarioRenderizarBiopsias();
        }catch(error){
            console.error('Falha ao editar biópsia no prontuário:',error);
            cpamEvoAviso('Não foi possível salvar as alterações: '+(error.message||'Verifique sua conexão e tente novamente.'));
        }finally{
            if(botao){botao.disabled=false;botao.innerHTML='<i class="fa-solid fa-floppy-disk"></i> Salvar alterações';}
        }
    }
    window.cpamProntuarioEditarBiopsia=cpamProntuarioAbrirEdicaoBiopsia;
    window.cpamProntuarioFecharModalBiopsia=cpamProntuarioFecharModalBiopsia;
    window.cpamProntuarioSalvarEdicaoBiopsia=cpamProntuarioSalvarEdicaoBiopsia;
    async function cpamProntuarioAbrirRecebimentoBiopsiaSAME(id){
        if(!cpamProntuarioPodeReceberBiopsiaSAME()){cpamEvoAviso('Somente o acesso autorizado do SAME pode confirmar este recebimento.');return;}
        const registro=cpamProntuarioBiopsiasCache.find(x=>String(x.id)===String(id));
        if(!registro||registro.laboratorio!=='CEDC'||!registro.enviado_em||registro.entregue_same_em){cpamEvoAviso('Esta biópsia não está disponível para recebimento pelo SAME.');return;}
        cpamProntuarioBiopsiaSAMEAtual=String(id);
        document.getElementById('cpamProntuarioSAMEData').value=cpamProntuarioDataHoraLocalInput();
        document.getElementById('cpamProntuarioSAMEDestinatario').value='';
        document.getElementById('cpamProntuarioSAMEObservacao').value='';
        document.getElementById('cpamProntuarioSAMEDocumento').value='';
        document.getElementById('cpamProntuarioSAMEPaciente').textContent=cpamEvoPaciente()?.nome_paciente||'Paciente';
        document.getElementById('cpamProntuarioSAMEDetalhe').textContent=registro.peca_retirada||'Peça não informada';
        document.getElementById('cpamProntuarioSAMEResponsavel').value='Identificado automaticamente pela conta conectada';
        try{
            const auth=await supabaseClient.auth.getUser();
            if(auth.data?.user?.id){
                const perfil=await supabaseClient.from('user_profiles').select('full_name,email').eq('user_id',auth.data.user.id).maybeSingle();
                if(!perfil.error&&perfil.data)document.getElementById('cpamProntuarioSAMEResponsavel').value=perfil.data.full_name||perfil.data.email||'Usuário conectado';
            }
        }catch(error){console.warn('Não foi possível consultar o usuário SAME:',error);}
        document.getElementById('cpamProntuarioModalRecebimentoSAME').classList.remove('hidden');
        document.body.classList.add('overflow-hidden');
    }
    function cpamProntuarioFecharRecebimentoBiopsiaSAME(){
        document.getElementById('cpamProntuarioModalRecebimentoSAME')?.classList.add('hidden');
        document.body.classList.remove('overflow-hidden');
        cpamProntuarioBiopsiaSAMEAtual=null;
    }
    async function cpamProntuarioSalvarRecebimentoBiopsiaSAME(){
        if(!cpamProntuarioPodeReceberBiopsiaSAME()||!cpamProntuarioBiopsiaSAMEAtual)return;
        const registro=cpamProntuarioBiopsiasCache.find(x=>String(x.id)===String(cpamProntuarioBiopsiaSAMEAtual));
        const campoData=document.getElementById('cpamProntuarioSAMEData');
        const destinatario=String(document.getElementById('cpamProntuarioSAMEDestinatario')?.value||'').trim();
        const arquivo=document.getElementById('cpamProntuarioSAMEDocumento')?.files?.[0];
        if(!registro||!campoData?.value){cpamEvoAviso('Informe a data e hora da entrega.');return;}
        if(!destinatario){cpamEvoAviso('Informe a quem a peça foi entregue.');document.getElementById('cpamProntuarioSAMEDestinatario')?.focus();return;}
        if(!arquivo){cpamEvoAviso('Anexe o documento comprobatório da entrega.');return;}
        const tipos=['application/pdf','application/msword','application/vnd.openxmlformats-officedocument.wordprocessingml.document'];
        const extensao=String(arquivo.name||'').split('.').pop().toLowerCase();
        if(!tipos.includes(arquivo.type)&&!['pdf','doc','docx'].includes(extensao)){cpamEvoAviso('Anexe um documento PDF, DOC ou DOCX.');return;}
        if(arquivo.size>15*1024*1024){cpamEvoAviso('O documento deve ter no máximo 15 MB.');return;}
        const mime=tipos.includes(arquivo.type)?arquivo.type:({pdf:tipos[0],doc:tipos[1],docx:tipos[2]}[extensao]);
        const dataEntrega=new Date(campoData.value);
        if(Number.isNaN(dataEntrega.getTime())){cpamEvoAviso('A data e hora informadas são inválidas.');return;}
        const botao=document.getElementById('cpamProntuarioSAMESalvar');
        if(botao){botao.disabled=true;botao.innerHTML='<i class="fa-solid fa-spinner fa-spin"></i> Registrando...';}
        const nomeArquivo=arquivo.name.normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-zA-Z0-9._-]/g,'_').slice(-100);
        const caminho=cpamProntuarioBiopsiaSAMEAtual+'/'+Date.now()+'-'+nomeArquivo;
        try{
            const upload=await supabaseClient.storage.from('cpam-biopsias-same').upload(caminho,arquivo,{contentType:mime,upsert:false});
            if(upload.error)throw upload.error;
            const atualizacao=await supabaseClient.from('cpam_biopsias').update({
                entregue_same_em:dataEntrega.toISOString(),
                entregue_same_destinatario:destinatario,
                entregue_same_documento_path:caminho,
                entregue_same_observacao:String(document.getElementById('cpamProntuarioSAMEObservacao')?.value||'').trim()||null
            }).eq('id',cpamProntuarioBiopsiaSAMEAtual).select('id').single();
            if(atualizacao.error){await supabaseClient.storage.from('cpam-biopsias-same').remove([caminho]);throw atualizacao.error;}
            cpamProntuarioFecharRecebimentoBiopsiaSAME();
            cpamEvoAviso('Entrega do SAME registrada com documento e destinatário.');
            await cpamProntuarioRenderizarBiopsias();
        }catch(error){
            console.error('Falha ao registrar entrega pelo SAME:',error);
            cpamEvoAviso('Não foi possível concluir a entrega: '+(error.message||'Verifique os dados e tente novamente.'));
        }finally{
            if(botao){botao.disabled=false;botao.innerHTML='<i class="fa-solid fa-file-circle-check"></i> Confirmar entrega';}
        }
    }
    async function cpamProntuarioAbrirDocumentoBiopsia(id){
        const registro=cpamProntuarioBiopsiasCache.find(x=>String(x.id)===String(id));
        if(!registro?.entregue_same_documento_path){cpamEvoAviso('Não há documento anexado a esta entrega.');return;}
        const resposta=await supabaseClient.storage.from('cpam-biopsias-same').createSignedUrl(registro.entregue_same_documento_path,300);
        if(resposta.error){cpamEvoAviso('Não foi possível abrir o documento: '+resposta.error.message);return;}
        window.open(resposta.data.signedUrl,'_blank','noopener');
    }
    window.cpamProntuarioAbrirRecebimentoBiopsiaSAME=cpamProntuarioAbrirRecebimentoBiopsiaSAME;
    window.cpamProntuarioFecharRecebimentoBiopsiaSAME=cpamProntuarioFecharRecebimentoBiopsiaSAME;
    window.cpamProntuarioSalvarRecebimentoBiopsiaSAME=cpamProntuarioSalvarRecebimentoBiopsiaSAME;
    window.cpamProntuarioAbrirDocumentoBiopsia=cpamProntuarioAbrirDocumentoBiopsia;
    async function cpamProntuarioRenderizarBiopsias(){
        const alvo=document.getElementById('cpamProntuarioPaneBiopsias'),paciente=cpamEvoPaciente();if(!alvo)return;
        if(!paciente?.id){alvo.innerHTML='<div class="cpam-prontuario-empty"><strong>Paciente não identificado</strong></div>';return;}
        alvo.innerHTML='<div class="cpam-evo-list-loading"><i class="fa-solid fa-spinner fa-spin"></i><span>Carregando histórico de biópsias...</span></div>';
        try{
            const resposta=await supabaseClient.from('cpam_biopsias').select('id,cirurgia_id,paciente_id,peca_retirada,laboratorio,observacao_bloco,solicitado_em,solicitado_por_nome,enviado_em,enviado_por_nome,entregue_same_em,entregue_same_por_nome,entregue_same_destinatario,entregue_same_documento_path,entregue_same_observacao,entregue_bloco_em,entregue_bloco_por_nome,documento_pendente,documento_pendencia_descricao').eq('paciente_id',paciente.id).order('solicitado_em',{ascending:false});
            if(resposta.error)throw resposta.error;
            cpamProntuarioBiopsiasCache=resposta.data||[];
            const porCirurgia=new Map(cpamProntuarioBiopsiasCache.map(x=>[String(x.cirurgia_id),x]));
            const cirurgias=(Array.isArray(todosRegistros)?todosRegistros:[]).filter(r=>r.biopsia_encaminhada===true||r.NEC_BIOPSIA===true||['SIM','TRUE','1','S'].includes(String(r.biopsia_encaminhada??r.NEC_BIOPSIA??'').trim().toUpperCase()));
            const itens=cirurgias.map(r=>({r,b:porCirurgia.get(String(r.id))||null}));
            const idsIncluidos=new Set(itens.filter(x=>x.b).map(x=>String(x.b.id)));
            cpamProntuarioBiopsiasCache.filter(b=>!idsIncluidos.has(String(b.id))).forEach(b=>itens.push({r:null,b}));
            const cards=itens.map(({r,b})=>{
                const peca=b?.peca_retirada||r?.ESP_PEÇA_BIOP||'Descrição da peça não informada no registro.';
                const laboratorio=b?.laboratorio==='CEDC'?'CEDC · Centro Especializado de Diagnóstico do Câncer':b?.laboratorio==='CEDAPP'?'CEDAPP · Laboratório CEDAPP':'Laboratório não informado';
                const status=!b?'Solicitação não localizada':b.documento_pendente?'Pendência documental':!b.enviado_em?'Aguardando envio':b.laboratorio==='CEDC'&&!b.entregue_same_em?'Aguardando recebimento do SAME':b.laboratorio==='CEDAPP'&&!b.entregue_bloco_em?'Aguardando entrega do Bloco':'Concluída';
                const dataCirurgia=r?.Data_da_Cirurgia||b?.solicitado_em;
                const titulo=r?.Procedimento1||'Biópsia vinculada à cirurgia';
                const editar=b&&cpamProntuarioPodeEditarBiopsia()?'<button type="button" class="cpam-evo-action-edit mt-3" onclick="cpamProntuarioEditarBiopsia(\''+cpamEvoEsc(b.id)+'\')"><i class="fa-solid fa-pen-to-square"></i><span>Editar biópsia</span></button>':'';
                const receber=b&&cpamProntuarioPodeReceberBiopsiaSAME()&&b.laboratorio==='CEDC'&&b.enviado_em&&!b.entregue_same_em?'<button type="button" class="mt-3 inline-flex min-h-9 items-center gap-2 rounded-lg bg-violet-700 px-3 py-2 text-[11px] font-bold text-white" onclick="cpamProntuarioAbrirRecebimentoBiopsiaSAME(\''+cpamEvoEsc(b.id)+'\')"><i class="fa-solid fa-file-circle-check"></i>Registrar entrega do SAME</button>':'';
                const documento=b?.entregue_same_documento_path?'<button type="button" class="mt-2 inline-flex min-h-8 items-center gap-2 rounded-lg border border-violet-300 bg-white px-3 py-1.5 text-[10px] font-bold text-violet-900" onclick="cpamProntuarioAbrirDocumentoBiopsia(\''+cpamEvoEsc(b.id)+'\')"><i class="fa-solid fa-file-pdf"></i>Ver documento da entrega</button>':'';
                const etapa=(rotulo,data,nome)=>'<div class="rounded-lg border border-slate-100 px-3 py-2"><strong class="block text-[10px] text-slate-700">'+rotulo+'</strong><span class="mt-1 block text-[10px] text-slate-500">'+cpamEvoEsc(cpamProntuarioDataHoraBR(data))+'</span>'+(nome?'<span class="mt-0.5 block text-[10px] text-slate-500">por '+cpamEvoEsc(nome)+'</span>':'')+'</div>';
                const entregaSAME=b?.entregue_same_em?'<div class="mt-3 rounded-lg border border-violet-200 bg-violet-50/60 p-3"><strong class="block text-[10px] font-extrabold text-violet-950"><i class="fa-solid fa-circle-check mr-1"></i>Entrega registrada pelo SAME</strong><p class="mt-1 text-[11px] text-slate-700">Data: '+cpamEvoEsc(cpamProntuarioDataHoraBR(b.entregue_same_em))+'</p><p class="mt-1 text-[11px] text-slate-700">Entregue a: <strong>'+cpamEvoEsc(b.entregue_same_destinatario||'Não informado')+'</strong></p><p class="mt-1 text-[10px] text-slate-500">Registrado por: '+cpamEvoEsc(b.entregue_same_por_nome||'Usuário SAME')+'</p>'+(b.entregue_same_observacao?'<p class="mt-2 border-t border-violet-200 pt-2 text-[11px] text-slate-700"><strong>Observação:</strong> '+cpamEvoEsc(b.entregue_same_observacao)+'</p>':'')+document+'</div>':'';
                return '<article class="cpam-prontuario-document-card"><div class="flex flex-wrap items-center justify-between gap-2"><strong>'+cpamEvoEsc(titulo)+'</strong><span class="cpam-prontuario-tag">'+cpamEvoEsc(status)+'</span></div><p class="mt-2 text-xs text-slate-500">'+cpamEvoEsc(cpamEvoDataBR(dataCirurgia))+' · '+cpamEvoEsc(r?.Medico||'Médico não informado')+'</p><div class="mt-3 rounded-lg bg-slate-50 p-3"><span class="block text-[9px] font-extrabold uppercase tracking-wide text-slate-500">Peça retirada</span><p class="mt-1 whitespace-pre-wrap text-sm text-slate-800">'+cpamEvoEsc(peca)+'</p><span class="mt-3 block text-[9px] font-extrabold uppercase tracking-wide text-slate-500">Laboratório de destino</span><p class="mt-1 text-xs font-semibold text-slate-800">'+cpamEvoEsc(laboratorio)+'</p>'+(b?.observacao_bloco?'<p class="mt-2 whitespace-pre-wrap text-[11px] text-slate-700"><strong>Observação do Bloco:</strong> '+cpamEvoEsc(b.observacao_bloco)+'</p>':'')+'</div>'+(b?'<div class="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-3">'+etapa('1. Solicitada',b.solicitado_em,b.solicitado_por_nome)+etapa('2. Enviada ao laboratório',b.enviado_em,b.enviado_por_nome)+etapa('3. Entrega',b.laboratorio==='CEDC'?b.entregue_same_em:b.entregue_bloco_em,b.laboratorio==='CEDC'?b.entregue_same_por_nome:b.entregue_bloco_por_nome)+'</div>':'')+entregaSAME+'<div class="mt-3 flex flex-wrap gap-2">'+editar+receber+'</div></article>';
            }).join('');
            const modalEdicao='<div id="cpamProntuarioModalEditarBiopsia" class="hidden fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/50 p-3" role="dialog" aria-modal="true" aria-labelledby="cpamProntuarioBiopsiaTitulo"><form class="w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl" onsubmit="cpamProntuarioSalvarEdicaoBiopsia(event)"><div class="flex items-start justify-between gap-3"><div><h4 id="cpamProntuarioBiopsiaTitulo" class="text-base font-extrabold text-slate-900">Editar biópsia</h4><p class="mt-1 text-xs text-slate-500">A edição é feita no histórico do prontuário. Após o envio, peça e laboratório ficam bloqueados; a observação do Bloco continua editável.</p></div><button type="button" onclick="cpamProntuarioFecharModalBiopsia()" class="rounded-lg p-2 text-slate-500 hover:bg-slate-100" aria-label="Fechar"><i class="fa-solid fa-xmark"></i></button></div><input type="hidden" id="cpamProntuarioBiopsiaId"><div id="cpamProntuarioBiopsiaAvisoEnviada" class="hidden mt-3 rounded-lg border border-amber-200 bg-amber-50 p-3 text-[11px] text-amber-900">Esta peça já foi enviada. A identificação e o laboratório estão bloqueados para preservar o rastreamento.</div><label class="mt-4 block"><span class="cpam-evo-label">Descrição da peça retirada</span><textarea id="cpamProntuarioBiopsiaPeca" class="cpam-evo-textarea" rows="3" required placeholder="Descreva a peça retirada"></textarea></label><label class="mt-4 block"><span class="cpam-evo-label">Laboratório de destino</span><select id="cpamProntuarioBiopsiaLaboratorio" class="cpam-evo-input" required><option value="">Selecione o laboratório</option><option value="CEDC">CEDC · Centro Especializado de Diagnóstico do Câncer</option><option value="CEDAPP">CEDAPP · Laboratório CEDAPP</option></select></label><label class="mt-4 block"><span class="cpam-evo-label">Observação do Bloco</span><textarea id="cpamProntuarioBiopsiaObservacao" class="cpam-evo-textarea" rows="3" placeholder="Informação complementar do Bloco"></textarea></label><div class="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end"><button type="button" onclick="cpamProntuarioFecharModalBiopsia()" class="min-h-10 rounded-lg border border-slate-300 px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50">Cancelar</button><button id="cpamProntuarioBiopsiaSalvar" type="submit" class="min-h-10 rounded-lg bg-[#176B43] px-4 py-2 text-xs font-bold text-white hover:bg-[#125537]"><i class="fa-solid fa-floppy-disk"></i> Salvar alterações</button></div></form></div>';
            const modalSAME='<div id="cpamProntuarioModalRecebimentoSAME" class="hidden fixed inset-0 z-[101] flex items-center justify-center bg-slate-950/50 p-3" role="dialog" aria-modal="true" aria-labelledby="cpamProntuarioSAMETitulo"><form class="w-full max-w-xl max-h-[90vh] overflow-y-auto rounded-2xl border border-violet-200 bg-white shadow-2xl" onsubmit="event.preventDefault();cpamProntuarioSalvarRecebimentoBiopsiaSAME()"><header class="flex items-start gap-3 border-b border-violet-100 bg-violet-50/70 p-4"><span class="flex h-10 w-10 items-center justify-center rounded-xl bg-white text-lg text-violet-800"><i class="fa-solid fa-file-circle-check"></i></span><div class="min-w-0 flex-1"><h4 id="cpamProntuarioSAMETitulo" class="text-sm font-extrabold text-slate-900">Registrar entrega do SAME</h4><p id="cpamProntuarioSAMEPaciente" class="mt-1 text-xs font-bold text-violet-900"></p><p id="cpamProntuarioSAMEDetalhe" class="mt-0.5 text-[10px] text-slate-600"></p></div><button type="button" onclick="cpamProntuarioFecharRecebimentoBiopsiaSAME()" class="rounded-lg p-2 text-slate-500 hover:bg-white" aria-label="Fechar"><i class="fa-solid fa-xmark"></i></button></header><div class="space-y-3 p-4"><label class="block"><span class="mb-1 block text-xs font-bold text-slate-700">Data e hora da entrega *</span><input id="cpamProntuarioSAMEData" type="datetime-local" required class="min-h-11 w-full rounded-xl border border-slate-300 px-3 text-xs"></label><label class="block"><span class="mb-1 block text-xs font-bold text-slate-700">Entregue a *</span><input id="cpamProntuarioSAMEDestinatario" type="text" required maxlength="180" class="min-h-11 w-full rounded-xl border border-slate-300 px-3 text-xs" placeholder="Nome da pessoa que recebeu a peça"></label><label class="block"><span class="mb-1 block text-xs font-bold text-slate-700">Registrado por</span><input id="cpamProntuarioSAMEResponsavel" type="text" readonly class="min-h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs"></label><label class="block"><span class="mb-1 block text-xs font-bold text-slate-700">Documento comprobatório *</span><input id="cpamProntuarioSAMEDocumento" type="file" accept=".pdf,.doc,.docx,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document" required class="block min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs"><span class="mt-1 block text-[10px] text-slate-500">PDF, DOC ou DOCX · máximo de 15 MB.</span></label><label class="block"><span class="mb-1 block text-xs font-bold text-slate-700">Observação</span><textarea id="cpamProntuarioSAMEObservacao" rows="3" class="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-xs" placeholder="Observação livre sobre a entrega..."></textarea></label></div><footer class="flex flex-col-reverse gap-2 border-t border-slate-100 bg-slate-50 px-4 py-3 sm:flex-row sm:justify-end"><button type="button" onclick="cpamProntuarioFecharRecebimentoBiopsiaSAME()" class="min-h-10 rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-bold">Cancelar</button><button id="cpamProntuarioSAMESalvar" type="submit" class="min-h-10 rounded-lg bg-violet-700 px-4 py-2 text-xs font-bold text-white"><i class="fa-solid fa-file-circle-check"></i> Confirmar entrega</button></footer></form></div>';
            alvo.innerHTML='<div class="cpam-prontuario-page-intro"><span>PRONTUÁRIO · EXAMES E PROCEDIMENTOS</span><h3>Histórico de biópsias</h3><p>Consulte o rastreamento da peça, edite os dados permitidos e registre a entrega pelo SAME neste histórico.</p></div>'+(cards?'<div class="grid grid-cols-1 gap-3 lg:grid-cols-2">'+cards+'</div>':'<div class="cpam-prontuario-empty"><i class="fa-solid fa-microscope"></i><strong>Nenhuma biópsia identificada</strong><p>Quando houver cirurgia com encaminhamento de biópsia registrado, ela aparecerá nesta tela.</p></div>')+modalEdicao+modalSAME;
        }catch(error){
            console.error('Falha ao carregar biópsias do prontuário:',error);
            alvo.innerHTML='<div class="cpam-evo-list-error"><strong>Não foi possível carregar as biópsias.</strong><p>'+cpamEvoEsc(error.message||'Tente novamente mais tarde.')+'</p></div>';
        }
    }
    function cpamProntuarioRenderizarDescricoes(){
        const alvo=document.getElementById('cpamProntuarioPaneDescricao'),paciente=cpamEvoPaciente();
        if(!alvo)return;
        if(!paciente?.id){
            alvo.innerHTML='<div class="cpam-prontuario-empty"><strong>Paciente não identificado</strong><p>Feche o prontuário e abra novamente o cadastro do paciente.</p></div>';
            return;
        }
        alvo.innerHTML='<div class="cpam-prontuario-page-intro"><span>PRONTUÁRIO · REGISTRO OPERATÓRIO</span><h3>Descrição Cirúrgica</h3><p>Documentos registrados para este paciente, com ou sem vínculo a uma cirurgia.</p></div>'+
            '<div class="cpam-prontuario-document-card space-y-4">'+
              '<div class="flex flex-wrap items-center justify-between gap-3"><div><h4 class="text-sm font-bold text-slate-800">Descrições registradas</h4><p class="mt-1 text-xs text-slate-500">Consulte e imprima os documentos cirúrgicos deste paciente.</p></div>'+
              (['administrador','coordenacao','bloco'].includes(String(perfilAtual?.role||'').toLowerCase())?'<button type="button" onclick="abrirNovaDescricaoCirurgica()" class="inline-flex items-center gap-2 rounded-lg bg-[#065F46] px-4 py-2.5 text-xs font-bold text-white hover:bg-[#064E3B]"><i class="fa-solid fa-plus"></i>Nova descrição</button>':'')+
              '</div><div class="overflow-x-auto"><table class="w-full min-w-[620px] text-left text-xs"><thead class="bg-slate-100 text-[10px] uppercase tracking-wide text-slate-600"><tr><th class="p-3">Data</th><th class="p-3">Procedimento</th><th class="p-3">Vínculo com cirurgia</th><th class="p-3">Cirurgião</th><th class="p-3 text-center">Ações</th></tr></thead><tbody id="gridDescricoesCirurgicas" class="divide-y divide-slate-100"><tr><td colspan="5" class="p-6 text-center text-slate-400">Carregando documentos...</td></tr></tbody></table></div></div>';
        if(typeof window.carregarDescricoesCirurgicas==='function')window.carregarDescricoesCirurgicas(paciente.id);
    }
    async function cpamProntuarioRenderizarGastro(){
        const alvo=document.getElementById('cpamProntuarioPaneGastro'),paciente=cpamEvoPaciente();
        if(!alvo||!paciente?.id)return;
        alvo.innerHTML='<div class="cpam-evo-list-loading"><i class="fa-solid fa-spinner fa-spin"></i><span>Carregando laudos gastroenterológicos...</span></div>';
        try{
            const [docs,historico,agenda]=await Promise.all([
                supabaseClient.from('gastro_documentos').select('id,atendimento_id,tipo,titulo,status,versao,criado_em,assinado_em,conteudo').eq('paciente_id',paciente.id).eq('tipo','laudo').order('criado_em',{ascending:false}).limit(200),
                supabaseClient.from('gastro_historico').select('id,tipo_exame,data_laudo,medico_nome,medico_crm,urease,codigo_origem,idpront_legado,impressao_diagnostica_html').eq('paciente_id',paciente.id).order('data_laudo',{ascending:false}).limit(500),
                supabaseClient.from('gastro_agendamentos').select('*').eq('paciente_id',paciente.id).order('data_prevista',{ascending:false}).limit(200)
            ]);
            if(docs.error)throw docs.error;if(historico.error)throw historico.error;if(agenda.error)throw agenda.error;
            const documentos=docs.data||[],exames=historico.data||[],agendamentos=agenda.data||[];
            const esc=cpamEvoEsc, data=x=>cpamEvoEsc(cpamEvoDataBR(x));
            const statusFinal=d=>String(d.status||'').toLowerCase()==='finalizado';
            const docsFinalizados=documentos.filter(statusFinal),docsRascunho=documentos.filter(d=>!statusFinal(d));
            const linhaDoc=d=>'<article class="cpam-prontuario-document-card flex flex-wrap items-center justify-between gap-3"><div class="min-w-0"><strong class="block text-sm text-slate-800">'+esc(d.titulo||'Laudo Gastro')+'</strong><p class="mt-1 text-xs text-slate-500">'+data(d.assinado_em||d.criado_em)+' · Versão '+esc(d.versao??1)+'</p><span class="mt-2 inline-flex rounded-full border px-2 py-1 text-[10px] font-bold '+(statusFinal(d)?'border-emerald-200 bg-emerald-50 text-emerald-800':'border-amber-200 bg-amber-50 text-amber-800')+'">'+(statusFinal(d)?'FINALIZADO':'RASCUNHO')+'</span></div><div class="flex flex-wrap gap-2"><button type="button" onclick="gastroImprimirDocumentoSalvo(\''+String(d.id).replace(/[^a-zA-Z0-9_-]/g,'')+'\')" class="cpam-gastro-print-action"><i class="fa-solid fa-print"></i> Imprimir</button>'+(statusFinal(d)?'<span class="self-center text-[10px] text-slate-500">Documento preservado</span>':'<button type="button" onclick="gastroAbrirEditorLaudo(\''+String(d.atendimento_id||'').replace(/[^a-zA-Z0-9_-]/g,'')+'\')" class="cpam-gastro-print-action"><i class="fa-solid fa-pen"></i> Editar rascunho</button>')+'</div></article>';
            const cartaoHistorico=e=>'<article class="cpam-prontuario-document-card space-y-3"><div class="flex flex-wrap items-start justify-between gap-3"><div class="min-w-0"><span class="mb-2 inline-flex items-center rounded-md border border-slate-300 bg-slate-50 px-2 py-1 text-[9px] font-extrabold tracking-wider text-slate-600">SISTEMA ANTIGO</span><h5 class="text-sm font-extrabold text-slate-900">'+esc(e.tipo_exame||'Exame Gastro')+'</h5><p class="mt-1 text-xs text-slate-500">'+data(e.data_laudo)+' · '+esc(e.medico_nome||'Médico não informado')+(e.medico_crm?' · CRM '+esc(e.medico_crm):'')+'</p><p class="mt-1 text-[10px] text-slate-400">Registro histórico importado'+(e.idpront_legado?' · Prontuário antigo '+esc(e.idpront_legado):'')+'</p></div><button type="button" onclick="gastroImprimirExameHistorico(\''+String(e.id).replace(/[^a-zA-Z0-9_-]/g,'')+'\')" class="cpam-gastro-print-action"><i class="fa-solid fa-print"></i> Imprimir</button></div><div class="rounded-xl border border-slate-100 bg-slate-50/70 p-3"><label for="cpamUrease_'+esc(e.id)+'" class="mb-1 block text-xs font-bold text-slate-700">Resposta do teste da urease</label><div class="flex flex-wrap gap-2"><select id="cpamUrease_'+esc(e.id)+'" class="min-h-10 min-w-[180px] flex-1 rounded-lg border border-slate-300 bg-white px-3 text-xs"><option value="">'+(e.urease?'Manter resposta atual':'Selecionar resultado')+'</option><option value="Positivo" '+(/^positiv/i.test(String(e.urease||''))?'selected':'')+'>Positivo</option><option value="Negativo" '+(/^negativ/i.test(String(e.urease||''))?'selected':'')+'>Negativo</option></select><button type="button" onclick="cpamGastroSalvarUreaseLegado(\''+String(e.id).replace(/[^a-zA-Z0-9_-]/g,'')+'\')" class="min-h-10 rounded-lg bg-[#123C32] px-4 text-xs font-bold text-white"><i class="fa-solid fa-floppy-disk mr-1"></i>Salvar resposta</button></div><p class="mt-2 text-[10px] text-slate-500">Ao salvar, a resposta também será incorporada à impressão diagnóstica, sem apagar o texto original.</p></div></article>';
            const agendaPendente=agendamentos.filter(a=>!['realizado','realizada','finalizado','concluido','concluído','cancelado','cancelada','ausente','falta'].includes(String(a.status||'').toLowerCase()));
            const secao=(titulo,sub,html,vazio)=>'<section class="cpam-prontuario-document-card mt-4"><div class="mb-3"><h4 class="text-sm font-extrabold text-slate-800">'+titulo+'</h4><p class="mt-1 text-xs text-slate-500">'+sub+'</p></div>'+(html||'<p class="rounded-xl border border-dashed border-slate-200 p-4 text-center text-xs text-slate-500">'+vazio+'</p>')+'</section>';
            const cab='<div class="cpam-prontuario-page-intro"><div><span>PRONTUÁRIO · GASTROENTEROLOGIA</span><h3>Laudos Gastro</h3><p>Laudos concluídos, registros históricos e exames ainda agendados.</p></div><button type="button" onclick="cpamProntuarioImprimirGastro()" class="cpam-gastro-print-action"><i class="fa-solid fa-print"></i> Imprimir Laudos Gastro</button></div>';
            const realizados=docsFinalizados.map(linhaDoc).join('')+exames.map(cartaoHistorico).join('');
            const agHtml=agendaPendente.map(a=>'<article class="cpam-prontuario-document-card flex flex-wrap items-center justify-between gap-3"><div><strong class="text-sm text-slate-800">'+esc(a.procedimento_nome||a.tipo_exame||'Exame Gastro')+'</strong><p class="mt-1 text-xs text-slate-500">'+data(a.data_prevista)+' · '+esc(a.medico_nome||'Médico não informado')+'</p></div><span class="rounded-full border border-blue-200 bg-blue-50 px-2 py-1 text-[10px] font-bold text-blue-800">'+esc(a.status||'AGENDADO')+'</span></article>').join('');
            const rascunhos=docsRascunho.map(linhaDoc).join('');
            alvo.innerHTML=cab+
                secao('Laudos realizados','Documentos finalizados e laudos históricos, com os mais recentes primeiro.',realizados,'Nenhum laudo concluído ou histórico foi encontrado.')+
                secao('Exames agendados','Procedimentos ainda não concluídos.',agHtml,'Não há exames pendentes ou agendados.')+
                (rascunhos?secao('Rascunhos em elaboração','Documentos que ainda podem ser editados.',rascunhos,''):'');
        }catch(error){
            console.error('Falha ao carregar laudos Gastro do prontuário:',error);
            alvo.innerHTML='<div class="cpam-evo-list-error"><strong>Não foi possível carregar os laudos Gastro.</strong><p>'+cpamEvoEsc(error.message||'Verifique as permissões de acesso e tente novamente.')+'</p><button type="button" onclick="cpamProntuarioRenderizarGastroPublico()" class="cpam-evo-action-view"><i class="fa-solid fa-rotate"></i><span>Tentar novamente</span></button></div>';
        }
    }
    window.cpamGastroSalvarUreaseLegado=async function(id){
        const paciente=cpamEvoPaciente(),campo=document.getElementById('cpamUrease_'+id),resultado=String(campo?.value||'').trim();
        if(!paciente?.id||!id||!['Positivo','Negativo'].includes(resultado)){cpamEvoAviso('Selecione Positivo ou Negativo para salvar o teste da urease.');return;}
        const botao=campo.parentElement.querySelector('button');if(botao){botao.disabled=true;botao.textContent='Salvando...';}
        try{
            const atual=await supabaseClient.from('gastro_historico').select('id,impressao_diagnostica_html,urease').eq('id',id).eq('paciente_id',paciente.id).single();
            if(atual.error)throw atual.error;
            const original=String(atual.data.impressao_diagnostica_html||'');
            const semUrease=original.replace(/<p[^>]*>\s*<strong>\s*TESTE DA UREASE\s*:?\s*<\/strong>[\s\S]*?<\/p>/gi,'').replace(/<div[^>]*data-cpam-urease="1"[^>]*>[\s\S]*?<\/div>/gi,'').trim();
            const impressao=(semUrease?semUrease+'\n':'')+'<div data-cpam-urease="1"><p><strong>TESTE DA UREASE:</strong> '+resultado.toUpperCase()+'</p></div>';
            const salvo=await supabaseClient.from('gastro_historico').update({urease:resultado,impressao_diagnostica_html:impressao}).eq('id',id).eq('paciente_id',paciente.id).select('id').single();
            if(salvo.error)throw salvo.error;
            cpamEvoAviso('Resposta da urease salva. A impressão diagnóstica e a impressão do laudo foram atualizadas.');
            await cpamProntuarioRenderizarGastro();
        }catch(error){console.error('Falha ao atualizar urease do laudo legado:',error);cpamEvoAviso('Não foi possível salvar a resposta da urease: '+(error.message||'verifique sua permissão e tente novamente.'));if(botao){botao.disabled=false;botao.innerHTML='<i class="fa-solid fa-floppy-disk mr-1"></i>Salvar resposta';}}
    };
    window.cpamProntuarioImprimirGastro=async function(){
        const paciente=cpamEvoPaciente();
        if(!paciente?.id){cpamEvoAviso('Abra primeiro o prontuário de um paciente.');return;}
        const w=window.open('','_blank');
        if(!w){cpamEvoAviso('Permita a abertura de janelas para imprimir os Laudos Gastro.');return;}
        w.document.open();w.document.write('<!doctype html><html lang="pt-BR"><body style="font:14px Arial;padding:24px;color:#334155">Preparando impressão dos Laudos Gastro...</body></html>');w.document.close();
        try{
            const [docs,historico]=await Promise.all([
                supabaseClient.from('gastro_documentos').select('id,tipo,titulo,status,versao,criado_em,assinado_em').eq('paciente_id',paciente.id).order('criado_em',{ascending:false}).limit(200),
                supabaseClient.from('gastro_historico').select('id,tipo_exame,data_laudo,medico_nome,medico_crm').eq('paciente_id',paciente.id).order('data_laudo',{ascending:false}).limit(200)
            ]);
            if(docs.error)throw docs.error;if(historico.error)throw historico.error;
            const documentos=docs.data||[],exames=historico.data||[],esc=cpamEvoEsc;
            const linhasDocs=documentos.map(d=>'<tr><td>'+esc(d.titulo||d.tipo||'Documento Gastro')+'</td><td>'+esc(cpamEvoDataBR(d.assinado_em||d.criado_em))+'</td><td>'+esc(d.status||'—')+'</td><td>'+esc(d.versao??'—')+'</td></tr>').join('');
            const linhasExames=exames.map(e=>'<tr><td>'+esc(e.tipo_exame||'Exame Gastro')+'</td><td>'+esc(cpamEvoDataBR(e.data_laudo))+'</td><td>'+esc(e.medico_nome||'Não informado')+(e.medico_crm?' · CRM '+esc(e.medico_crm):'')+'</td></tr>').join('');
            const codigo=typeof formatarCodigoPaciente==='function'?formatarCodigoPaciente(paciente.codigo_paciente):String(paciente.codigo_paciente||'—');
            const tabela=(titulo,cabecalho,linhas,vazio)=>'<section><h2>'+titulo+'</h2>'+(linhas?'<table><thead><tr>'+cabecalho.map(x=>'<th>'+x+'</th>').join('')+'</tr></thead><tbody>'+linhas+'</tbody></table>':'<p class="vazio">'+vazio+'</p>')+'</section>';
            const html='<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>Laudos Gastro · '+esc(paciente.nome_paciente)+'</title><style>@page{size:A4 portrait;margin:14mm}*{box-sizing:border-box}body{font:9.5pt/1.45 Arial,sans-serif;color:#24352e;margin:0}.acoes{display:flex;justify-content:flex-end;margin-bottom:12px}.acoes button{background:#145447;color:#fff;border:0;border-radius:7px;padding:10px 16px;font-weight:700}.topo{display:grid;grid-template-columns:24mm 1fr 22mm;gap:5mm;align-items:center;border-bottom:1px solid #cbd5e1;padding-bottom:4mm}.topo img{width:22mm;height:19mm;object-fit:contain}.topo .sus{width:20mm;justify-self:end}.instituicao strong{display:block;color:#123f36;font-size:11pt}.instituicao span{display:block;font-size:8pt}.titulo{margin:7mm 0 2mm;color:#145447;font-size:15pt}.sub{margin:0 0 5mm;color:#64748b;font-size:8pt}.paciente{display:grid;grid-template-columns:1fr 1fr;gap:3mm 6mm;background:#f5f8f6;border:1px solid #dce7e0;border-radius:6px;padding:4mm;margin-bottom:6mm}.paciente .nome{grid-column:1/-1;font-size:12pt;font-weight:700}.paciente strong{display:block;color:#64748b;font-size:7pt;text-transform:uppercase}.paciente span{font-size:9pt}section{margin:6mm 0}h2{font-size:10pt;color:#145447;border-bottom:1px solid #cbded3;padding-bottom:2mm}table{width:100%;border-collapse:collapse;font-size:8.5pt}th{background:#edf5f1;color:#145447;text-align:left;font-size:7.5pt}th,td{border:1px solid #dbe4df;padding:7px;vertical-align:top}tr{break-inside:avoid}.vazio{color:#64748b;font-style:italic}.rodape{margin-top:10mm;padding-top:3mm;border-top:1px solid #cbd5e1;text-align:center;color:#64748b;font-size:7pt}@media print{.acoes{display:none!important}body{print-color-adjust:exact;-webkit-print-color-adjust:exact}}</style></head><body><div class="acoes"><button onclick="window.focus();window.print()">Salvar / Imprimir PDF</button></div><header class="topo"><img src="'+window.location.origin+'/logo-cpam.png" alt="CPAM"><div class="instituicao"><strong>COMPLEXO PEDIÁTRICO ARLINDA MARQUES</strong><span>CPAM · BLOCO CIRÚRGICO</span><span>Serviço Especializado em Gastroenterologia Pediátrica</span></div><img class="sus" src="'+window.location.origin+'/SUS.png" alt="SUS"></header><h1 class="titulo">PRONTUÁRIO · LAUDOS GASTRO</h1><p class="sub">Documentos e exames gastroenterológicos vinculados ao paciente</p><div class="paciente"><div class="nome">'+esc(paciente.nome_paciente||'Não informado')+'</div><div><strong>Prontuário CPAM Nº</strong><span>'+esc(codigo)+'</span></div><div><strong>Cartão SUS (CNS)</strong><span>'+esc(paciente.cns||'Não informado')+'</span></div><div><strong>Nascimento</strong><span>'+esc(cpamEvoDataBR(paciente.data_nascimento))+'</span></div><div><strong>CPF</strong><span>'+esc(paciente.cpf||'Não informado')+'</span></div><div><strong>Nome da mãe</strong><span>'+esc(paciente.nome_mae||'Não informado')+'</span></div></div>'+tabela('DOCUMENTOS GASTROENTEROLÓGICOS',['Documento','Data','Situação','Versão'],linhasDocs,'Nenhum documento gastroenterológico registrado.')+tabela('LAUDOS E EXAMES HISTÓRICOS',['Exame','Data','Médico responsável'],linhasExames,'Nenhum exame histórico registrado.')+'<footer class="rodape">Complexo Pediátrico Arlinda Marques · Serviço Especializado em Gastroenterologia Pediátrica<br>Impressão de consulta · Não altera nem finaliza documentos.</footer></body></html>';
            w.document.open();w.document.write(html);w.document.close();
            w.addEventListener('load',()=>setTimeout(()=>{w.focus();w.print();},350),{once:true});
        }catch(error){console.error('Falha ao imprimir Laudos Gastro do prontuário:',error);try{w.close();}catch(_){}cpamEvoAviso('Não foi possível preparar a impressão: '+(error.message||'verifique os dados e tente novamente.'));}
    };
    window.cpamProntuarioRenderizarGastroPublico=cpamProntuarioRenderizarGastro;
    window.cpamProntuarioAbrirTela=function(tipo){
        let raiz=document.getElementById('cpamProntuarioPages');
        if(!raiz&&typeof cpamInicializarProntuario==='function'){cpamInicializarProntuario();raiz=document.getElementById('cpamProntuarioPages');}
        if(!raiz){console.error('CPAM: não foi possível montar as abas do prontuário.');return;}
        const valido=cpamProntuarioMenu.some(x=>x[0]===tipo)?tipo:'dados';try{const pacienteAtual=cpamEvoPaciente();if(pacienteAtual?.id)sessionStorage.setItem('cpam_prontuario_aba_'+pacienteAtual.id,valido);}catch(_){} 
        raiz.querySelectorAll('[data-cpam-prontuario-pane]').forEach(p=>p.classList.toggle('hidden',p.dataset.cpamProntuarioPane!==valido));
        raiz.querySelectorAll('[data-cpam-prontuario-tab]').forEach(b=>{
            const ativo=b.dataset.cpamProntuarioTab===valido;
            b.classList.toggle('cpam-prontuario-tab-active',ativo);
            b.setAttribute('aria-selected',ativo?'true':'false');
        });
        if(valido==='evolucao'){
            const painelEvolucao=cpamEvoPainel();if(painelEvolucao)painelEvolucao.classList.remove('hidden');
            if(!perfilAtual||!['administrador','coordenacao','cadastro','consulta','bloco'].includes(perfilAtual.role)){cpamEvoAviso('Seu perfil não possui acesso às evoluções médicas.');window.cpamProntuarioAbrirTela('dados');return;}
            const paciente=cpamEvoPaciente();
            if(!paciente?.id){cpamEvoAviso('Abra primeiro o prontuário de um paciente.');window.cpamProntuarioAbrirTela('dados');return;}
            const nome=document.getElementById('cpamEvolucaoNomePaciente'),codigo=document.getElementById('cpamEvolucaoCodigoPaciente'),nova=document.getElementById('cpamEvolucaoNova');
            if(nome)nome.textContent=paciente.nome_paciente||'Paciente';
            if(codigo)codigo.textContent=typeof formatarCodigoPaciente==='function'?formatarCodigoPaciente(paciente.codigo_paciente):String(paciente.codigo_paciente||'—');
            if(nova)nova.classList.toggle('hidden',!cpamEvoPodeEditar());
            cpamEvoCarregarLista();
        }
        if(valido==='agendadas')cpamProntuarioRenderizarAgendadas();
        if(valido==='checklists'&&typeof window.cpamChecklistRenderizarHistorico==='function')window.cpamChecklistRenderizarHistorico();
        if(valido==='gastro')cpamProntuarioRenderizarGastro();
        if(valido==='biopsias')cpamProntuarioRenderizarBiopsias();
        if(valido==='descricao')cpamProntuarioRenderizarDescricoes();
        if(valido==='internacao'&&typeof window.cpamLaudoInternacaoAbrir==='function')window.cpamLaudoInternacaoAbrir();
        if(valido==='apac'){
            const alvo=document.getElementById('cpamProntuarioPaneApac');
            if(alvo)alvo.innerHTML='<div class="cpam-evo-list-loading"><i class="fa-solid fa-spinner fa-spin"></i><span>Preparando o módulo Laudo APAC...</span></div>';
            void (async()=>{
                try{
                    // O prontuário cirúrgico carrega somente o módulo APAC. Não aguardar
                    // checklist, evolução, receituário ou outros módulos não relacionados.
                    if(typeof window.cpamLaudoApacAbrir!=='function'){
                        if(!window.__cpamLaudoApacScriptPromise){
                            window.__cpamLaudoApacScriptPromise=new Promise((resolve,reject)=>{
                                const css='/laudo-apac.css?v=20261222-apac-historico-8';
                                if(!document.querySelector('link[data-cpam-apac-style="1"]')){
                                    const style=document.createElement('link');style.rel='stylesheet';style.href=css;style.dataset.cpamApacStyle='1';document.head.appendChild(style);
                                }
                                const src='/laudo-apac.js?v=20261222-apac-historico-8';
                                const anterior=document.querySelector('script[data-cpam-apac-module="1"]');
                                if(anterior&&typeof window.cpamLaudoApacAbrir==='function'){resolve();return;}
                                const script=document.createElement('script');
                                script.src=src;script.async=true;script.dataset.cpamApacModule='1';
                                const timer=setTimeout(()=>{script.remove();reject(new Error('Tempo esgotado ao carregar o arquivo laudo-apac.js.'));},12000);
                                script.onload=()=>{clearTimeout(timer);if(typeof window.cpamLaudoApacAbrir!=='function'){reject(new Error('O arquivo APAC foi carregado, mas não registrou a função de abertura.'));return;}resolve();};
                                script.onerror=()=>{clearTimeout(timer);script.remove();reject(new Error('Falha ao baixar /laudo-apac.js.'));};
                                document.body.appendChild(script);
                            }).catch(error=>{window.__cpamLaudoApacScriptPromise=null;throw error;});
                        }
                        await window.__cpamLaudoApacScriptPromise;
                    }
                    if(typeof window.cpamLaudoApacAbrir!=='function')throw new Error('O módulo APAC não disponibilizou a função de abertura.');
                    await window.cpamLaudoApacAbrir();
                }catch(error){
                    console.error('CPAM: falha ao abrir a aba Laudo APAC:',error);
                    if(alvo)alvo.innerHTML='<div class="cpam-evo-list-error"><strong>Não foi possível abrir o Laudo APAC.</strong><p>'+cpamEvoEsc(error.message||'Falha ao inicializar o módulo.')+'</p><p>Os documentos já salvos foram preservados. Você pode tentar novamente nesta mesma aba.</p><button type="button" class="mt-3 rounded-lg border border-rose-300 bg-white px-3 py-2 text-xs font-bold" onclick="window.cpamProntuarioAbrirTela(\'apac\')">Tentar novamente</button></div>';
                }
            })();
        }
        if(valido==='receituario'){
            const alvo=document.getElementById('cpamProntuarioPaneReceituario');
            if(typeof window.cpamReceituarioAbrir==='function'){
                void window.cpamReceituarioAbrir();
            }else if(alvo){
                alvo.innerHTML='<div class="cpam-prontuario-page-intro"><span>PRONTUÁRIO · DOCUMENTOS CLÍNICOS</span><h3>Receituário Médico</h3></div><div class="cpam-evo-list-error"><strong>O módulo de receituário não foi carregado.</strong><p>Recarregue o prontuário. Os documentos já salvos permanecem preservados.</p></div>';
            }
        }
        if(['atestado','resumoAlta'].includes(valido)){
            const nomes={atestado:'Atestado',resumoAlta:'Resumo de alta'};
            const textos={atestado:'Área de atestados médicos.',resumoAlta:'Área para reunir as informações clínicas essenciais da internação e da alta do paciente.'};
            const alvo=document.getElementById('cpamProntuarioPane'+valido.charAt(0).toUpperCase()+valido.slice(1));
            if(alvo&&!alvo.dataset.ready){alvo.innerHTML='<div class="cpam-prontuario-page-intro"><span>PRONTUÁRIO · DOCUMENTOS CLÍNICOS</span><h3>'+nomes[valido]+'</h3><p>'+textos[valido]+'</p></div><div class="cpam-prontuario-empty"><i class="fa-regular fa-folder-open"></i><strong>Área ainda não integrada</strong><p>Esta seção ainda não possui formulário de gravação integrado ao prontuário.</p></div>';alvo.dataset.ready='1';}
        }
    };
    function cpamProntuarioVincularNavegacao(nav){
        if(!nav||nav.dataset.cpamProntuarioEventsBound==='1')return;
        nav.addEventListener('click',function(evento){
            const botao=evento.target.closest('[data-cpam-prontuario-tab]');
            if(!botao||!nav.contains(botao))return;
            if(typeof window.cpamProntuarioAbrirTela==='function')window.cpamProntuarioAbrirTela(botao.dataset.cpamProntuarioTab);
        });
        nav.dataset.cpamProntuarioEventsBound='1';
    }
    function cpamInicializarProntuario(){
        const h=document.getElementById('secHistoricoCirurgias');if(!h)return false;
        const cab=h.firstElementChild;
        if(cab){
            cab.classList.add('cpam-patient-record-header');
            cab.classList.add('cpam-prontuario-heading');
            const titulo=cab.querySelector('h2');if(titulo){titulo.classList.add('cpam-patient-record-kicker');titulo.innerHTML='<i class="fa-solid fa-folder-open mr-2 text-emerald-700"></i>Prontuário do paciente';}
            const nome=cab.querySelector('#tituloPacienteHistorico');if(nome){nome.classList.add('cpam-patient-record-name');nome.classList.add('cpam-prontuario-patient-context');}
            const meta=cab.querySelector('#subtituloPacienteHistorico');if(meta)meta.classList.add('cpam-patient-record-meta');
        }
        const nav=document.getElementById('cpamProntuarioNav');if(!nav)return false;
        cpamProntuarioVincularNavegacao(nav);
        nav.setAttribute('role','tablist');nav.setAttribute('aria-label','Seções do prontuário');
        const idsMenu=cpamProntuarioMenu.map(item=>item[0]);
        const idsAtuais=Array.from(nav.querySelectorAll('[data-cpam-prontuario-tab]')).map(b=>b.dataset.cpamProntuarioTab);
        if(idsAtuais.length!==idsMenu.length||idsMenu.some((id,i)=>idsAtuais[i]!==id)){
            nav.innerHTML='';
            cpamProntuarioMenu.forEach(([id,nome,icone])=>{
                const b=document.createElement('button');b.type='button';b.className='cpam-prontuario-tab';b.dataset.cpamProntuarioTab=id;b.setAttribute('role','tab');b.setAttribute('aria-selected','false');b.innerHTML='<i class="fa-solid '+icone+'" aria-hidden="true"></i><span>'+nome+'</span>';nav.appendChild(b);
            });
        }
        let layout=document.getElementById('cpamProntuarioPages');
        if(!layout){
            const grid=h.querySelector('.grid.grid-cols-1.items-start');
            if(!grid)return false;
            const pacientePane=grid.children[0],cirurgiasPane=grid.children[1];
            if(!pacientePane||!cirurgiasPane)return false;
            const painel=document.createElement('section');painel.id='cpamEvolucaoPainel';painel.className='hidden cpam-evo-card p-4 sm:p-6';
            painel.innerHTML='<div class="mb-5 flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4"><div><p class="text-[10px] font-extrabold uppercase tracking-wider text-emerald-800">CPAM · Bloco Cirúrgico</p><h3 class="mt-1 text-lg font-extrabold text-slate-900">Evolução médica e prescrição</h3><p class="mt-1 text-sm text-slate-500"><strong id="cpamEvolucaoNomePaciente"></strong><span class="mx-1 text-slate-300">·</span>Prontuário <strong id="cpamEvolucaoCodigoPaciente"></strong></p></div><div class="flex flex-wrap gap-2"><button type="button" id="cpamEvolucaoNova" onclick="cpamEvoNovoDocumento()" class="hidden rounded-lg bg-[#123C32] px-4 py-2.5 text-xs font-bold text-white hover:bg-[#1b5948]"><i class="fa-solid fa-plus mr-1"></i>Nova evolução</button></div></div><div id="cpamEvolucaoConteudo"></div>';
            layout=document.createElement('div');layout.id='cpamProntuarioPages';layout.className='space-y-4';
            const paginas=document.createElement('div');paginas.className='min-w-0';
            const conteudos={dados:pacientePane,cirurgias:cirurgiasPane,evolucao:painel};
            cpamProntuarioMenu.forEach(([id])=>{
                const pane=document.createElement('section');pane.className='hidden cpam-prontuario-pane';pane.dataset.cpamProntuarioPane=id;pane.id='cpamProntuarioPane'+id.charAt(0).toUpperCase()+id.slice(1);
                if(conteudos[id])pane.appendChild(conteudos[id]);
                paginas.appendChild(pane);
            });
            layout.appendChild(nav);layout.appendChild(paginas);grid.replaceWith(layout);
        }else{
            if(nav.parentElement!==layout)layout.insertBefore(nav,layout.firstChild);
            const paginas=layout.querySelector(':scope > div');
            if(paginas){
                // Garante um painel para CADA aba do menu, inclusive quando o layout
                // já existia antes da inclusão de uma nova seção (como o Laudo APAC).
                idsMenu.forEach(id=>{
                    let pane=paginas.querySelector('[data-cpam-prontuario-pane="'+id+'"]');
                    if(!pane){
                        pane=document.createElement('section');
                        pane.className='hidden cpam-prontuario-pane';
                        pane.dataset.cpamProntuarioPane=id;
                        pane.id='cpamProntuarioPane'+id.charAt(0).toUpperCase()+id.slice(1);
                    }
                    paginas.appendChild(pane);
                });
            }
        }
        const paginas=layout.querySelector(':scope > div');
        if(!paginas)return false;
        const abas=Array.from(nav.querySelectorAll('[data-cpam-prontuario-tab]'));
        if(abas.length!==idsMenu.length)return false;
        abas.forEach(b=>{b.classList.remove('cpam-prontuario-tab-active');b.setAttribute('aria-selected','false');});
        nav.scrollLeft=0;
        if(typeof window.cpamProntuarioAbrirTela==='function')window.cpamProntuarioAbrirTela('cirurgias');
        nav.scrollLeft=0;
        return true;
    }
    // A montagem do prontuário NÃO deve ocorrer no carregamento global da página.
    // Em um F5, o módulo é avaliado antes da restauração da sessão e da rota do paciente.
    // A montagem antecipada reorganizava o DOM vazio e fazia a abertura seguir um fluxo
    // diferente daquele usado ao entrar normalmente no prontuário.
    // O único ponto de montagem é abrirProntuarioUnico(), depois de carregar o paciente.
    window.cpamInicializarProntuario=cpamInicializarProntuario;

})();