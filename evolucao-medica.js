    function cpamInicializarProntuario(){
        if(document.getElementById('cpamProntuarioPages'))return;
        const h=document.getElementById('secHistoricoCirurgias');if(!h){console.warn('CPAM: seção de prontuário ainda não está disponível.');return;}
        const cab=h.firstElementChild;
        if(cab){
            cab.classList.add('cpam-prontuario-heading');
            const titulo=cab.querySelector('h2');if(titulo)titulo.innerHTML='<i class="fa-solid fa-folder-open mr-2 text-emerald-700"></i>Prontuário do paciente';
        }
        const grid=h.querySelector('.grid.grid-cols-1.items-start');
        if(!grid){console.error('CPAM: estrutura de dados e cirurgias não encontrada para inicializar o prontuário.');return;}
        const pacientePane=grid.children[0],cirurgiasPane=grid.children[1];
        if(!pacientePane||!cirurgiasPane){console.error('CPAM: painéis do prontuário incompletos.');return;}
        const painel=document.createElement('section');painel.id='cpamEvolucaoPainel';painel.className='hidden cpam-evo-card p-4 sm:p-6';
        painel.innerHTML='<div class="mb-5 flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4"><div><p class="text-[10px] font-extrabold uppercase tracking-wider text-emerald-800">CPAM · Bloco Cirúrgico</p><h3 class="mt-1 text-lg font-extrabold text-slate-900">Evolução médica e prescrição</h3><p class="mt-1 text-sm text-slate-500"><strong id="cpamEvolucaoNomePaciente"></strong><span class="mx-1 text-slate-300">·</span>Prontuário <strong id="cpamEvolucaoCodigoPaciente"></strong></p></div><div class="flex flex-wrap gap-2"><button type="button" id="cpamEvolucaoNova" onclick="cpamEvoNovoDocumento()" class="hidden rounded-lg bg-[#123C32] px-4 py-2.5 text-xs font-bold text-white hover:bg-[#1b5948]"><i class="fa-solid fa-plus mr-1"></i>Nova evolução</button></div></div><div id="cpamEvolucaoConteudo"></div>';
        const layout=document.createElement('div');layout.id='cpamProntuarioPages';layout.className='space-y-4';
        let nav=document.getElementById('cpamProntuarioNav');
        if(!nav){
            nav=document.createElement('nav');nav.id='cpamProntuarioNav';nav.className='cpam-prontuario-nav';nav.setAttribute('role','tablist');nav.setAttribute('aria-label','Seções do prontuário');
            cpamProntuarioMenu.forEach(([id,nome,icone])=>{
                const b=document.createElement('button');b.type='button';b.className='cpam-prontuario-tab';b.dataset.cpamProntuarioTab=id;b.setAttribute('role','tab');b.setAttribute('aria-selected','false');b.innerHTML='<i class="fa-solid '+icone+'" aria-hidden="true"></i><span>'+nome+'</span>';b.addEventListener('click',()=>window.cpamProntuarioAbrirTela(id));nav.appendChild(b);
            }
    if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',cpamInicializarProntuario,{once:true});
    else cpamInicializarProntuario();
        }
        const paginas=document.createElement('div');paginas.className='min-w-0';
        const criarPane=(id,conteudo)=>{const p=document.createElement('section');p.className='hidden cpam-prontuario-pane';p.dataset.cpamProntuarioPane=id;p.id='cpamProntuarioPane'+id.charAt(0).toUpperCase()+id.slice(1);if(conteudo)p.appendChild(conteudo);paginas.appendChild(p);return p;};
        criarPane('dados',pacientePane);
        criarPane('apac');
        criarPane('gastro');
        criarPane('evolucao',painel);
        criarPane('atestado');
        criarPane('receituario');
        criarPane('biopsias');
        criarPane('cirurgias',cirurgiasPane);
        criarPane('descricao');
        layout.appendChild(nav);layout.appendChild(paginas);
        grid.replaceWith(layout);
        window.cpamProntuarioAbrirTela('dados');
        const pacienteTitulo=document.getElementById('tituloPacienteHistorico');
        if(pacienteTitulo)pacienteTitulo.classList.add('cpam-prontuario-patient-context');
    });