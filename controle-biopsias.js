/* Controle de Biópsias — CPAM
 * Fluxo operacional sem polling: atualização somente ao abrir a tela ou por ação do usuário.
 */
(function () {
  'use strict';

  let registros = [];
  let carregando = false;
  let biopsiaPendenciaAtual = null;
  let biopsiaSameAtual = null;

  function escapeHtml(valor) {
    if (typeof escaparHtml === 'function') return escaparHtml(valor == null ? '' : String(valor));
    return String(valor == null ? '' : valor).replace(/[&<>"']/g, c => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    }[c]));
  }

  function podeBloco() {
    return !!(typeof cpamTemCapacidade === 'function' &&
      (cpamTemCapacidade('bloco') || cpamTemCapacidade('coordenacao')));
  }

  function podeEditarDadosBiopsia() {
    return !!(typeof cpamTemCapacidade === 'function' &&
      (cpamTemCapacidade('cadastro') || cpamTemCapacidade('bloco') || cpamTemCapacidade('coordenacao')));
  }

  function podeSame() {
    return !!(typeof cpamTemCapacidade === 'function' && cpamTemCapacidade('same'));
  }

  function formatarData(valor, apenasData) {
    if (!valor) return '—';
    const bruto = String(valor);
    const data = apenasData && /^\d{4}-\d{2}-\d{2}$/.test(bruto) ? new Date(bruto + 'T12:00:00') : new Date(valor);
    if (Number.isNaN(data.getTime())) return '—';
    return data.toLocaleString('pt-BR', {
      timeZone: 'America/Fortaleza',
      ...(apenasData ? { day: '2-digit', month: '2-digit', year: 'numeric' } :
        { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' })
    });
  }

  function formatarCPF(valor) {
    const numeros = String(valor || '').replace(/\D/g, '');
    return numeros.length === 11 ? numeros.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, '$1.$2.$3-$4') : (numeros || 'CPF não cadastrado');
  }

  function interpretarDataNascimento(valor) {
    if (!valor) return null;
    const bruto = String(valor).trim();
    let ano, mes, dia;
    let partes = bruto.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (partes) {
      ano = Number(partes[1]); mes = Number(partes[2]); dia = Number(partes[3]);
    } else {
      partes = bruto.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
      if (!partes) return null;
      dia = Number(partes[1]); mes = Number(partes[2]); ano = Number(partes[3]);
    }
    const data = new Date(ano, mes - 1, dia, 12, 0, 0);
    if (data.getFullYear() !== ano || data.getMonth() !== mes - 1 || data.getDate() !== dia) return null;
    return data;
  }

  function formatarNascimento(valor) {
    const data = interpretarDataNascimento(valor);
    if (!data) return '—';
    return data.toLocaleDateString('pt-BR');
  }

  function calcularIdade(valor) {
    const nascimento = interpretarDataNascimento(valor);
    if (!nascimento) return null;
    const hoje = new Date();
    let idade = hoje.getFullYear() - nascimento.getFullYear();
    const aniversarioAindaNaoChegou = hoje.getMonth() < nascimento.getMonth() ||
      (hoje.getMonth() === nascimento.getMonth() && hoje.getDate() < nascimento.getDate());
    if (aniversarioAindaNaoChegou) idade--;
    return idade >= 0 && idade < 130 ? idade : null;
  }

  function formatarTelefone(valor) {
    const numeros = String(valor || '').replace(/\D/g, '');
    if (!numeros) return 'Não informado';
    const local = numeros.length > 11 && numeros.startsWith('55') ? numeros.slice(2) : numeros;
    if (local.length === 11) return local.replace(/(\d{2})(\d{5})(\d{4})/, '($1) $2-$3');
    if (local.length === 10) return local.replace(/(\d{2})(\d{4})(\d{4})/, '($1) $2-$3');
    return String(valor).trim() || 'Não informado';
  }

  function etapaInfo(data, responsavel) {
    const pessoa = responsavel ? '<span class="mt-0.5 block text-[9px] text-slate-500">por ' + escapeHtml(responsavel) + '</span>' : '';
    return '<span class="mt-1 block text-[10px] text-slate-500">' + escapeHtml(formatarData(data)) + '</span>' + pessoa;
  }

    function laboratorioLabel(valor, nome) {
    if (valor === 'CEDC') return 'CEDC · Centro Especializado de Diagnóstico do Câncer';
    if (valor === 'PARTICULAR') return 'Particular · ' + (String(nome || '').trim() || 'Laboratório não informado');
    return 'CEDAPP · Laboratório CEDAPP';
  }

  function laboratorioBadge(valor, nome) {
    const classe = valor === 'CEDC'
      ? 'border-orange-300 bg-orange-100 text-orange-900'
      : valor === 'PARTICULAR'
        ? 'border-blue-300 bg-blue-100 text-blue-900'
        : 'border-emerald-300 bg-emerald-100 text-emerald-900';
    return '<span class="inline-flex max-w-full items-center rounded-md border px-2.5 py-1.5 text-[9px] font-extrabold leading-snug ' + classe + '">' + escapeHtml(laboratorioLabel(valor, nome)) + '</span>';
  }

  function statusRegistro(r) {
    if (r.documento_pendente) return { label: 'DOCUMENTAÇÃO PENDENTE', css: 'border-amber-200 bg-amber-50 text-amber-900' };
    if (r.laboratorio === 'CEDC' && r.entregue_same_em) return { label: 'LAUDO ENTREGUE', css: 'border-emerald-200 bg-emerald-50 text-emerald-900' };
    if (r.enviado_em) return { label: 'PEÇA ENVIADA PARA O LABORATÓRIO', css: 'border-blue-200 bg-blue-50 text-blue-900' };
    return { label: 'PEÇA NÃO ENVIADA', css: 'border-slate-200 bg-slate-50 text-slate-700' };
  }

  function dataEntrega(r) {
    if (r.laboratorio === 'CEDC') return r.entregue_same_em;
    if (r.laboratorio === 'CEDAPP') return r.entregue_bloco_em;
    return null;
  }

  // Aplica a pesquisa e a situação selecionada na própria lista carregada.
  // Mantém os filtros locais, sem realizar novas consultas ao Supabase.
  function filtrarRegistros() {
    const busca = String(document.getElementById('cpamBiopsiasBusca')?.value || '')
      .trim().toLocaleLowerCase('pt-BR');
    const filtro = String(document.getElementById('cpamBiopsiasFiltro')?.value || 'todas');
    return registros.filter(r => {
      const texto = [
        r.paciente_nome, r.paciente_codigo, r.peca_retirada,
        r.laboratorio, r.laboratorio_nome, r.procedimento, r.documento_pendencia_descricao
      ].filter(Boolean).join(' ').toLocaleLowerCase('pt-BR');
      if (busca && !texto.includes(busca)) return false;
      const entrega = dataEntrega(r);
      if (filtro === 'documentos') return !!r.documento_pendente;
      if (filtro === 'envio') return !r.enviado_em && !(r.laboratorio === 'CEDC' && r.entregue_same_em);
      if (filtro === 'entrega') return r.laboratorio !== 'PARTICULAR' && (r.laboratorio === 'CEDC' || !!r.enviado_em) && !entrega;
      if (filtro === 'concluidas') return !!r.enviado_em && !!entrega && !r.documento_pendente;
      return true;
    }).sort((a, b) => String(a.paciente_nome || '').localeCompare(String(b.paciente_nome || ''), 'pt-BR', { sensitivity: 'base' }));
  }

  function botoesAcoes(r) {
    const acoes = [];
    const neutro = 'inline-flex min-h-9 items-center justify-center gap-2 rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-[11px] font-semibold text-slate-700 transition hover:bg-slate-100';
    const concluido = 'inline-flex min-h-9 items-center justify-center gap-2 rounded-lg border border-green-700 bg-green-700 px-3 py-2 text-[11px] font-semibold text-white';
    const alerta = 'inline-flex min-h-9 items-center justify-center gap-2 rounded-lg border border-amber-300 bg-amber-100 px-3 py-2 text-[11px] font-semibold text-amber-900';
    if (podeBloco()) {
      acoes.push('<button type="button" onclick="cpamBiopsiasAbrirProntuario(\'' + r.id + '\')" class="' + neutro + '"><i class="fa-solid fa-folder-open"></i>Editar no prontuário</button>');
    }
    if (r.enviado_em) {
      acoes.push('<span class="' + concluido + '"><i class="fa-solid fa-circle-check"></i>Envio registrado</span>');
    } else if (podeBloco()) {
      acoes.push('<button type="button" onclick="cpamBiopsiasMarcarEnviada(\'' + r.id + '\')" class="' + neutro + '"><i class="fa-solid fa-truck-fast"></i>Registrar envio</button>');
    }
    if (r.laboratorio === 'CEDC') {
      if (r.entregue_same_em) {
        acoes.push('<span class="' + concluido + '"><i class="fa-solid fa-circle-check"></i>Recebimento do SAME concluído</span>');
      } else if (podeSame()) {
        acoes.push('<button type="button" onclick="cpamBiopsiasAbrirRecebimentoSame(\'' + r.id + '\')" class="' + neutro + '"><i class="fa-solid fa-file-circle-check"></i>Recebimento do SAME</button>');
      }
    } else if (r.laboratorio === 'CEDAPP') {
      if (r.entregue_bloco_em) {
        acoes.push('<span class="' + concluido + '"><i class="fa-solid fa-circle-check"></i>Entrega confirmada</span>');
      } else if (podeBloco() && r.enviado_em) {
        acoes.push('<button type="button" onclick="cpamBiopsiasRegistrarEntrega(\'' + r.id + '\')" class="' + neutro + '"><i class="fa-solid fa-box-check"></i>Confirmar entrega</button>');
      }
    }
    if (r.documento_pendente) {
      if (podeBloco()) acoes.push('<button type="button" onclick="cpamBiopsiasRegularizarDocumento(\'' + r.id + '\')" class="' + alerta + '"><i class="fa-solid fa-file-circle-check"></i>Regularizar documento</button>');
      else acoes.push('<span class="' + alerta + '"><i class="fa-solid fa-file-circle-exclamation"></i>Pendência documental ativa</span>');
    } else if (podeBloco()) {
      acoes.push('<button type="button" onclick="cpamBiopsiasAbrirFormularioPendencia(\'' + r.id + '\')" class="' + neutro + '"><i class="fa-solid fa-file-circle-exclamation"></i>Pendência documental</button>');
    }
    return acoes.join('');
  }

  function cartao(r) {
    const status = statusRegistro(r);
    const entrega = dataEntrega(r);
    const docBox = r.documento_pendente
      ? '<div class="mt-3 rounded-lg border border-amber-200 bg-amber-50/70 px-3 py-2.5 text-xs text-amber-950"><strong class="flex items-center gap-2"><i class="fa-solid fa-file-circle-exclamation"></i>Documento pendente</strong><p class="mt-1 whitespace-pre-wrap">' + escapeHtml(r.documento_pendencia_descricao) + '</p></div>'
      : '';
    const historico = '<div class="grid grid-cols-1 gap-2 xl:grid-cols-3">' +
      '<div class="rounded-lg bg-slate-50 px-3 py-2"><span class="block text-[9px] font-bold uppercase tracking-wide text-slate-500">Solicitação</span>' + etapaInfo(r.solicitado_em,r.solicitado_por_nome) + '</div>' +
      '<div class="rounded-lg bg-slate-50 px-3 py-2"><span class="block text-[9px] font-bold uppercase tracking-wide text-slate-500">Envio</span>' + etapaInfo(r.enviado_em,r.enviado_por_nome) + '</div>' +
      '<div class="rounded-lg bg-slate-50 px-3 py-2"><span class="block text-[9px] font-bold uppercase tracking-wide text-slate-500">' + (r.laboratorio === 'CEDC' ? 'Recebimento SAME' : r.laboratorio === 'CEDAPP' ? 'Entrega Bloco' : 'Destino particular') + '</span>' + etapaInfo(entrega,r.laboratorio === 'CEDC' ? r.entregue_same_por_nome : r.entregue_bloco_por_nome) + '</div></div>';
    const observacoes = (r.observacao_bloco ? '<p class="mt-3 whitespace-pre-wrap text-xs text-slate-700"><strong>Observação do Bloco:</strong> ' + escapeHtml(r.observacao_bloco) + '</p>' : '') +
      (r.entregue_same_em ? '<div class="mt-3 rounded-lg border border-violet-100 bg-violet-50/60 p-3"><strong class="text-xs text-violet-950"><i class="fa-solid fa-file-circle-check mr-1"></i>Recebimento registrado pelo SAME</strong><p class="mt-1 text-[11px] text-slate-700">' + formatarData(r.entregue_same_em) + ' · Entregue a: ' + escapeHtml(r.entregue_same_destinatario || 'Não informado') + '</p>' + (r.entregue_same_documento_path ? '<button type="button" onclick="cpamBiopsiasAbrirDocumento(&quot;' + r.id + '&quot;)" class="mt-2 text-[11px] font-bold text-violet-800 underline">Ver documento</button>' : '') + (r.entregue_same_observacao ? '<p class="mt-2 border-t border-violet-100 pt-2 text-[11px] text-slate-700">' + escapeHtml(r.entregue_same_observacao) + '</p>' : '') + '</div>' : '');
    const textoObservacoes = [r.observacao_bloco ? 'Observação do Bloco: ' + r.observacao_bloco : '', r.entregue_same_observacao ? 'Observação do SAME: ' + r.entregue_same_observacao : ''].filter(Boolean).join('\\n');
    const historicoCard = '<section class="min-w-0 rounded-lg border border-slate-200 bg-white p-3"><div class="flex flex-wrap items-center justify-between gap-2"><p class="text-[10px] font-bold uppercase tracking-wide text-slate-600">Histórico e observações</p><span class="inline-flex min-h-8 items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-[10px] font-semibold text-slate-700"><i class="fa-solid fa-clock-rotate-left"></i>Consultar histórico completo</span></div><div class="mt-3">' + historico + observacoes + '</div><p class="mt-3 whitespace-pre-wrap border-t border-slate-100 pt-2 text-[10px] leading-relaxed text-slate-600">' + (textoObservacoes ? escapeHtml(textoObservacoes) : 'Sem observações adicionais.') + '</p></section>';
    const corLaboratorio = r.laboratorio === 'CEDC' ? 'border-amber-200 bg-amber-50 text-amber-900' : r.laboratorio === 'PARTICULAR' ? 'border-blue-200 bg-blue-50 text-blue-900' : 'border-emerald-200 bg-emerald-50 text-emerald-900';
    const laboratorioCard = '<div class="min-w-0 rounded-lg border px-3 py-2.5 shadow-sm ' + corLaboratorio + '"><span class="block text-[9px] font-bold uppercase tracking-wide opacity-75">Laboratório de destino</span><div class="mt-1 text-xs font-extrabold leading-snug">' + escapeHtml(laboratorioLabel(r.laboratorio, r.laboratorio_nome)) + '</div></div>'
    const statusCard = '<div class="min-w-0 h-full rounded-lg border-2 px-3 py-2.5 shadow-sm ' + status.css + '"><span class="block text-[10px] font-extrabold uppercase tracking-wide opacity-90">Status</span><span class="mt-1 block text-[11px] font-extrabold leading-snug">' + status.label + '</span></div>';
    return '<article class="cpam-biopsia-card min-w-0 rounded-xl border border-slate-200 bg-white p-3.5 shadow-sm transition hover:border-slate-300 sm:p-4">' +
      '<div class="grid grid-cols-1 gap-3 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(0,1.25fr)] lg:gap-x-4 lg:gap-y-3">' +
      '<section class="min-w-0 lg:py-1"><p class="text-[10px] font-bold uppercase tracking-wide text-slate-500">Dados do paciente</p><h3 class="mt-1 break-words text-lg font-bold leading-snug text-slate-900">' + escapeHtml(r.paciente_nome || 'Paciente não identificado') + '</h3><p class="mt-1.5 text-[11px] font-medium text-slate-600">' + escapeHtml(r.paciente_codigo ? 'Prontuário #' + r.paciente_codigo : 'Sem prontuário') + '</p><p class="mt-1 text-[11px] font-semibold text-slate-700">CPF: ' + escapeHtml(formatarCPF(r.paciente_cpf)) + '</p><p class="mt-1 text-[11px] text-slate-600">Nascimento: <strong class="font-semibold text-slate-800">' + escapeHtml(formatarNascimento(r.paciente_data_nascimento || r.data_nascimento || r.nascimento || r.birthDate)) + (calcularIdade(r.paciente_data_nascimento || r.data_nascimento || r.nascimento || r.birthDate) !== null ? ' (' + calcularIdade(r.paciente_data_nascimento || r.data_nascimento || r.nascimento || r.birthDate) + ' anos)' : '') + '</strong></p><p class="mt-1 text-[11px] text-slate-600">Telefone: <strong class="font-semibold text-slate-800">' + escapeHtml(formatarTelefone(r.paciente_telefone || r.telefone || r.celular || r.contato)) + '</strong></p></section>' +
      '<section class="min-w-0 border-t border-slate-100 pt-3 lg:border-l lg:border-t-0 lg:py-1 lg:pl-4"><p class="text-[10px] font-bold uppercase tracking-wide text-slate-500">Dados da biópsia</p><p class="mt-1 text-sm font-bold text-slate-900">Cirurgia: ' + escapeHtml(formatarData(r.data_cirurgia, true)) + '</p><p class="mt-1 text-[11px] text-slate-500">Solicitação: ' + escapeHtml(formatarData(r.solicitado_em)) + '</p><div class="mt-2"><span class="block text-[9px] font-bold uppercase tracking-wide text-slate-500">Procedimento</span><p class="mt-1 break-words text-xs leading-relaxed text-slate-700">' + escapeHtml(r.procedimento || 'Procedimento não informado') + '</p></div><div class="mt-2"><span class="block text-[9px] font-bold uppercase tracking-wide text-slate-500">Peça retirada</span><p class="mt-1 break-words text-xs font-semibold text-slate-800">' + escapeHtml(r.peca_retirada || 'Não informada') + '</p></div></section>' +
      '<div class="min-w-0 border-t border-slate-100 pt-3 lg:border-l lg:border-t-0 lg:py-1 lg:pl-4">' + historicoCard + '</div>' +
      '<div class="min-w-0 lg:col-span-2">' + laboratorioCard + '</div>' +
      '<div class="min-w-0 border-t border-slate-100 pt-3 lg:border-t-0 lg:pt-0">' + statusCard + '</div>' +
      '</div>' + docBox +
      '<div class="cpam-biopsia-action-row">' + botoesAcoes(r) + '</div></article>';
  }
  function linhaTabela(r, i) {
    const status = statusRegistro(r);
    const entrega = dataEntrega(r);
    const historico = '<div class="grid grid-cols-3 gap-3 text-[10px]">' +
      '<div><span class="block font-bold uppercase tracking-wide text-slate-500">Solicitação</span>' + etapaInfo(r.solicitado_em,r.solicitado_por_nome) + '</div>' +
      '<div><span class="block font-bold uppercase tracking-wide text-slate-500">Envio</span>' + etapaInfo(r.enviado_em,r.enviado_por_nome) + '</div>' +
      '<div><span class="block font-bold uppercase tracking-wide text-slate-500">' + (r.laboratorio === 'CEDC' ? 'Recebimento SAME' : 'Entrega Bloco') + '</span>' + etapaInfo(entrega,r.laboratorio === 'CEDC' ? r.entregue_same_por_nome : r.entregue_bloco_por_nome) + '</div></div>';
    const extra = (r.observacao_bloco ? '<p class="mt-3 text-xs text-slate-600"><strong>Observação do Bloco:</strong> ' + escapeHtml(r.observacao_bloco) + '</p>' : '') +
      (r.documento_pendente ? '<p class="mt-2 text-xs text-amber-800"><strong>Documento pendente:</strong> ' + escapeHtml(r.documento_pendencia_descricao) + '</p>' : '') +
      (r.entregue_same_em ? '<p class="mt-2 text-xs text-violet-800">Recebido pelo SAME · ' + escapeHtml(r.entregue_same_destinatario || 'Destinatário não informado') + (r.entregue_same_documento_path ? ' · <button type="button" onclick="cpamBiopsiasAbrirDocumento(\'' + r.id + '\')" class="font-bold underline">Ver documento</button>' : '') + '</p>' + (r.entregue_same_observacao ? '<p class="mt-1 text-xs text-slate-600">' + escapeHtml(r.entregue_same_observacao) + '</p>' : '') : '');
    return '<article class="border-b border-slate-100 px-4 py-4 last:border-b-0 hover:bg-slate-50/60">' +
      '<div class="grid grid-cols-[minmax(190px,1.25fr)_minmax(150px,1fr)_minmax(175px,1fr)_minmax(245px,1.45fr)] items-start gap-5">' +
      '<div class="min-w-0"><h3 class="text-base font-extrabold leading-snug text-slate-950">' + escapeHtml(r.paciente_nome || 'Paciente não identificado') + '</h3><p class="mt-1.5 text-[11px] font-medium text-slate-600">' + escapeHtml(r.paciente_codigo ? 'Prontuário #' + r.paciente_codigo : 'Sem prontuário') + ' · ' + escapeHtml(formatarData(r.data_cirurgia, true)) + '</p><p class="mt-1 text-[11px] font-semibold text-slate-700">CPF: ' + escapeHtml(formatarCPF(r.paciente_cpf)) + '</p><p class="mt-2 text-xs text-slate-700">' + escapeHtml(r.procedimento || 'Procedimento não informado') + '</p></div>' +
      '<div class="min-w-0"><p class="text-[9px] font-bold uppercase tracking-wider text-slate-400">Peça retirada</p><p class="mt-1 break-words text-xs font-semibold text-slate-800">' + escapeHtml(r.peca_retirada) + '</p></div>' +
      '<div class="min-w-0 flex flex-col items-start gap-1.5"><span class="inline-flex max-w-full items-center rounded-md border px-2.5 py-1.5 text-[9px] font-extrabold leading-snug ' + status.css + '">' + status.label + '</span>' + laboratorioBadge(r.laboratorio) + '<p class="mt-2 text-[10px] text-slate-500">' + (r.enviado_em ? 'Envio: ' + escapeHtml(formatarData(r.enviado_em)) : 'Envio ainda não registrado') + '</p><p class="mt-1 text-[10px] text-slate-500">' + (entrega ? 'Entrega: ' + escapeHtml(formatarData(entrega)) : 'Entrega ainda não registrada') + '</p></div>' +
      '<div class="flex min-w-0 flex-col items-start gap-2"><div class="flex flex-wrap gap-1.5">' + botoesAcoes(r) + '</div><details class="w-full border-t border-slate-100 pt-2"><summary class="cursor-pointer text-[10px] font-semibold text-slate-500 hover:text-emerald-800">Histórico e observações</summary><div class="mt-3">' + historico + extra + '</div></details></div>' +
      '</div></article>';
  }
  let paginaAtual = 1;
  let itensPorPagina = 10;

  function renderizar() {
    const box = document.getElementById('cpamBiopsiasLista');
    if (!box) return;
    const lista = filtrarRegistros();
    const total = document.getElementById('cpamBiopsiasTotal');
    const envio = document.getElementById('cpamBiopsiasAguardandoEnvio');
    const entrega = document.getElementById('cpamBiopsiasAguardandoEntrega');
    const documentos = document.getElementById('cpamBiopsiasPendenciasTotal');
    if (total) total.textContent = String(registros.length);
    if (envio) envio.textContent = String(registros.filter(r => !r.enviado_em && !(r.laboratorio === 'CEDC' && r.entregue_same_em)).length);
    if (entrega) entrega.textContent = String(registros.filter(r => (r.laboratorio === 'CEDC' || r.enviado_em) && !dataEntrega(r)).length);
    if (documentos) documentos.textContent = String(registros.filter(r => r.documento_pendente).length);
    const filtroAtual = String(document.getElementById('cpamBiopsiasFiltro')?.value || 'todas');
    document.querySelectorAll('#cpamBiopsiasKpis [data-biopsia-kpi]').forEach(card => {
      card.setAttribute('aria-pressed', card.getAttribute('data-biopsia-kpi') === filtroAtual ? 'true' : 'false');
    });
    const paginas = Math.max(1, Math.ceil(lista.length / itensPorPagina));
    paginaAtual = Math.min(paginaAtual, paginas);
    const inicio = (paginaAtual - 1) * itensPorPagina;
    const pagina = lista.slice(inicio, inicio + itensPorPagina);
    if (!lista.length) {
      box.innerHTML = '<div class="rounded-xl border border-dashed border-slate-300 bg-slate-50 px-4 py-12 text-center"><i class="fa-solid fa-microscope text-2xl text-slate-400"></i><p class="mt-3 text-sm font-bold text-slate-800">Nenhuma biópsia encontrada</p><p class="mt-1 text-xs text-slate-500">As solicitações aparecem aqui após a resposta da cirurgia com biópsia.</p></div>';
      return;
    }
    const numeros = [];
    const primeiro = Math.max(1, Math.min(paginaAtual - 2, paginas - 4));
    for (let p = primeiro; p <= Math.min(paginas, primeiro + 4); p++) numeros.push(p);
    const paginacao = '<div class="cpam-biopsia-pagination"><div class="flex flex-wrap items-center gap-3"><span>Mostrando <strong class="text-slate-800">' + (inicio + 1) + ' a ' + Math.min(inicio + pagina.length, lista.length) + ' de ' + lista.length + '</strong> registros</span><label class="flex items-center gap-2">Por página <select class="cpam-biopsia-page-size" aria-label="Registros por página" onchange="cpamBiopsiasAlterarTamanho(this.value)"><option value="10"' + (itensPorPagina === 10 ? ' selected' : '') + '>10</option><option value="15"' + (itensPorPagina === 15 ? ' selected' : '') + '>15</option><option value="25"' + (itensPorPagina === 25 ? ' selected' : '') + '>25</option></select></label></div><div class="cpam-biopsia-pagination-controls"><button type="button" class="cpam-biopsia-page" onclick="cpamBiopsiasMudarPagina(' + (paginaAtual - 1) + ')" ' + (paginaAtual === 1 ? 'disabled' : '') + '>Anterior</button>' + numeros.map(p => '<button type="button" class="cpam-biopsia-page" onclick="cpamBiopsiasMudarPagina(' + p + ')" ' + (p === paginaAtual ? 'aria-current="page"' : '') + '>' + p + '</button>').join('') + '<button type="button" class="cpam-biopsia-page" onclick="cpamBiopsiasMudarPagina(' + (paginaAtual + 1) + ')" ' + (paginaAtual === paginas ? 'disabled' : '') + '>Próxima</button></div></div>';
    box.innerHTML = '<div class="space-y-3">' + pagina.map(cartao).join('') + '</div>' + paginacao;
  }

  function mudarPagina(pagina) {
    paginaAtual = Math.max(1, Number(pagina) || 1);
    renderizar();
  }

  function alterarTamanho(valor) {
    itensPorPagina = [10, 15, 25].includes(Number(valor)) ? Number(valor) : 10;
    paginaAtual = 1;
    renderizar();
  }

  function filtrarKpi(filtro) {
    const select = document.getElementById('cpamBiopsiasFiltro');
    const busca = document.getElementById('cpamBiopsiasBusca');
    if (select) select.value = ['envio', 'entrega', 'documentos'].includes(filtro) ? filtro : 'todas';
    if (busca) busca.value = '';
    paginaAtual = 1;
    renderizar();
    document.getElementById('cpamBiopsiasLista')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  async function buscar(filtroDocumentos) {
    let consulta = supabaseClient
      .from('cpam_biopsias')
      .select('id,cirurgia_id,paciente_id,paciente_nome,paciente_codigo,data_cirurgia,procedimento,peca_retirada,laboratorio,observacao_bloco,solicitado_em,solicitado_por,solicitado_por_nome,enviado_em,enviado_por,enviado_por_nome,entregue_same_em,entregue_same_por,entregue_same_por_nome,entregue_same_destinatario,entregue_same_documento_path,entregue_same_observacao,entregue_bloco_em,entregue_bloco_por,entregue_bloco_por_nome,documento_pendente,documento_pendencia_descricao,documento_pendencia_em,documento_pendencia_por,documento_pendencia_por_nome,documento_regularizado_em,documento_regularizado_por,documento_regularizado_por_nome,created_at,updated_at')
      .order('solicitado_em', { ascending: false });
    if (filtroDocumentos) consulta = consulta.eq('documento_pendente', true);
    const { data, error } = await consulta;
    if (error) throw error;
    const lista = data || [];
    const pacienteIds = [...new Set(lista.map(r => r.paciente_id).filter(Boolean))];
    if (pacienteIds.length) {
      const { data: pacientes, error: erroPacientes } = await supabaseClient
        .from('pacientes').select('id,cpf,data_nascimento,telefone').in('id', pacienteIds);
      if (erroPacientes) throw erroPacientes;
      const dadosPorPaciente = new Map((pacientes || []).map(p => [String(p.id), p]));
      lista.forEach(r => {
        const paciente = dadosPorPaciente.get(String(r.paciente_id)) || {};
        r.paciente_cpf = paciente.cpf || null;
        r.paciente_data_nascimento = paciente.data_nascimento || paciente.nascimento || paciente.birthDate || null;
        r.paciente_telefone = paciente.telefone || paciente.celular || paciente.contato || null;
      });
    }
    return lista;
  }

  async function carregar() {
    const box = document.getElementById('cpamBiopsiasLista');
    if (!box || carregando) return;
    carregando = true;
    box.innerHTML = '<div class="py-12 text-center text-xs text-slate-500"><i class="fa-solid fa-spinner fa-spin mr-2"></i>Carregando controle de biópsias...</div>';
    try {
      registros = await buscar(false);
      renderizar();
    } catch (error) {
      console.error('Falha ao carregar controle de biópsias:', error);
      box.innerHTML = '<div class="rounded-xl border border-rose-200 bg-rose-50 p-5 text-sm text-rose-800">Não foi possível carregar o controle de biópsias. ' + escapeHtml(error.message || '') + '</div>';
    } finally {
      carregando = false;
    }
  }

  async function carregarPendenciasBloco() {
    const box = document.getElementById('cpamBiopsiasPendenciasBloco');
    const total = document.getElementById('cpamBiopsiasPendenciasBlocoTotal');
    if (!box) return;
    box.innerHTML = '<div class="py-5 text-center text-xs text-slate-500"><i class="fa-solid fa-spinner fa-spin mr-2"></i>Consultando pendências documentais...</div>';
    try {
      const lista = await buscar(true);
      if (total) total.textContent = String(lista.length);
      if (!lista.length) {
        box.innerHTML = '<div class="rounded-xl border border-dashed border-emerald-200 bg-emerald-50/50 p-5 text-center"><i class="fa-solid fa-circle-check text-xl text-emerald-600"></i><p class="mt-2 text-xs font-bold text-slate-800">Nenhuma pendência documental de biópsia</p></div>';
        return;
      }
      box.innerHTML = '<div class="space-y-2">' + lista.map(r =>
        '<article class="flex flex-col gap-2 rounded-xl border border-amber-200 bg-amber-50/50 p-3 sm:flex-row sm:items-center sm:justify-between">' +
        '<div class="min-w-0"><strong class="block text-xs text-slate-900">' + escapeHtml(r.paciente_nome || 'Paciente não identificado') + '</strong><span class="mt-1 block text-[10px] text-slate-600">' + escapeHtml(r.peca_retirada) + ' · ' + escapeHtml(r.laboratorio) + '</span><p class="mt-1 whitespace-pre-wrap text-[11px] text-amber-950">' + escapeHtml(r.documento_pendencia_descricao) + '</p></div>' +
        '<button type="button" onclick="cpamBiopsiasAbrirPendenciasDocumentos()" class="inline-flex min-h-9 shrink-0 items-center justify-center gap-2 rounded-lg border border-amber-300 bg-white px-3 py-2 text-[11px] font-bold text-amber-900 hover:bg-amber-100"><i class="fa-solid fa-arrow-up-right-from-square"></i>Abrir controle</button></article>'
      ).join('') + '</div>';
    } catch (error) {
      console.error('Falha ao carregar pendências documentais:', error);
      box.innerHTML = '<p class="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800">Não foi possível consultar as pendências: ' + escapeHtml(error.message || '') + '</p>';
    }
  }

  async function obterPorCirurgia(cirurgiaId) {
    if (!cirurgiaId) return null;
    const { data, error } = await supabaseClient.from('cpam_biopsias')
      .select('id,cirurgia_id,paciente_id,peca_retirada,laboratorio,laboratorio_nome,enviado_em,entregue_same_em,entregue_bloco_em,documento_pendente')
      .eq('cirurgia_id', cirurgiaId).maybeSingle();
    if (error) throw error;
    return data || null;
  }

  async function salvarSolicitacao(dados) {
    if (!dados || !dados.cirurgia_id || !dados.paciente_id) throw new Error('Não foi possível vincular a solicitação à cirurgia e ao paciente.');
    const payload = {
      cirurgia_id: dados.cirurgia_id,
      paciente_id: dados.paciente_id,
      paciente_nome: String(dados.paciente_nome || '').trim(),
      paciente_codigo: dados.paciente_codigo ? String(dados.paciente_codigo) : null,
      data_cirurgia: dados.data_cirurgia || null,
      procedimento: String(dados.procedimento || '').trim() || null,
      peca_retirada: String(dados.peca_retirada || '').trim(),
      laboratorio: dados.laboratorio
    };
    if (!payload.peca_retirada) throw new Error('Descreva a peça retirada para registrar a solicitação.');
    if (!['CEDC', 'CEDAPP', 'PARTICULAR'].includes(payload.laboratorio)) throw new Error('Selecione o laboratório de destino.');
    payload.laboratorio_nome = payload.laboratorio === 'PARTICULAR' ? String(dados.laboratorio_nome || '').trim() : null;
    if (payload.laboratorio === 'PARTICULAR' && !payload.laboratorio_nome) throw new Error('Informe o nome do laboratório particular.');

    const existente = await obterPorCirurgia(dados.cirurgia_id);
    if (existente) {
      if (!podeEditarDadosBiopsia()) throw new Error('Já existe uma solicitação de biópsia vinculada a esta cirurgia, mas seu perfil não tem permissão para alterá-la. Os dados existentes foram preservados.');
      if (existente.enviado_em) throw new Error('A biópsia já foi enviada ao laboratório e seus dados não podem mais ser alterados.');
      const { data, error } = await supabaseClient.from('cpam_biopsias')
        .update(payload).eq('id', existente.id).select('id').single();
      if (error) throw error;
      if (!data?.id) throw new Error('A solicitação de biópsia não foi confirmada pelo banco de dados.');
      return data;
    }

    const { data, error } = await supabaseClient.from('cpam_biopsias')
      .insert(payload).select('id').single();
    if (error) throw error;
    if (!data?.id) throw new Error('A solicitação de biópsia não foi confirmada pelo banco de dados.');
    return data;
  }

  async function confirmar(titulo, mensagem, detalhes) {
    if (typeof confirmarDialogo !== 'function') return false;
    return confirmarDialogo({ titulo, mensagem, detalhes, tipo: 'confirmacao', textoConfirmar: 'Confirmar', textoCancelar: 'Voltar' });
  }

  async function marcarEnviada(id) {
    const r = registros.find(x => x.id === id);
    if (!r || !podeBloco() || r.enviado_em) return;
    if (!await confirmar('Confirmar envio', 'Confirma que esta peça foi enviada ao laboratório?', laboratorioLabel(r.laboratorio, r.laboratorio_nome))) return;
    const { error } = await supabaseClient.from('cpam_biopsias').update({ enviado_em: new Date().toISOString() }).eq('id', id);
    if (error) { exibirToast('Não foi possível registrar o envio: ' + error.message, 'erro'); return; }
    exibirToast('Envio registrado com sucesso.', 'sucesso');
    await carregar();
    await carregarPendenciasBloco();
  }

  async function registrarEntrega(id) {
    const r = registros.find(x => x.id === id);
    if (!r) return;
    const same = r.laboratorio === 'CEDC';
    if (same) { abrirRecebimentoSame(id); return; }
    if (!podeBloco() || !r.enviado_em || r.entregue_bloco_em) return;
    const responsavel = same ? 'SAME' : 'Bloco Cirúrgico';
    if (!await confirmar('Confirmar entrega', 'Confirma que a biópsia foi entregue ao destino responsável?', responsavel + ' · ' + laboratorioLabel(r.laboratorio, r.laboratorio_nome))) return;
    const campo = same ? 'entregue_same_em' : 'entregue_bloco_em';
    const { error } = await supabaseClient.from('cpam_biopsias').update({ [campo]: new Date().toISOString() }).eq('id', id);
    if (error) { exibirToast('Não foi possível registrar a entrega: ' + error.message, 'erro'); return; }
    exibirToast('Entrega registrada com sucesso.', 'sucesso');
    await carregar();
    await carregarPendenciasBloco();
  }


  function dataHoraLocalInput(valor) {
    const d = valor ? new Date(valor) : new Date();
    const local = new Date(d.getTime() - d.getTimezoneOffset() * 60000);
    return local.toISOString().slice(0,16);
  }

  async function abrirProntuarioBiopsia(id) {
    const r = registros.find(x => String(x.id) === String(id));
    if (!r?.paciente_id) { exibirToast('Não foi possível identificar o paciente desta biópsia.', 'erro'); return; }
    const abrir = window.abrirProntuarioUnico || window.abrirHistoricoPaciente;
    if (typeof abrir !== 'function') { exibirToast('Não foi possível abrir o prontuário. Atualize a página e tente novamente.', 'erro'); return; }
    try {
      document.getElementById('secControleBiopsias')?.classList.add('hidden');
      await abrir.call(window, r.paciente_id);
      if (typeof window.cpamProntuarioAbrirTela === 'function') {
        window.cpamProntuarioAbrirTela('biopsias');
      } else {
        exibirToast('O prontuário foi aberto, mas a aba Histórico de biópsias não ficou disponível.', 'aviso');
      }
    } catch (error) {
      console.error('Falha ao abrir prontuário da biópsia:', error);
      exibirToast('Não foi possível abrir o prontuário: ' + (error.message || ''), 'erro');
    }
  }

  async function abrirRecebimentoSame(id) {
    try {
      if (!podeSame()) {
        exibirToast('Seu usuário não possui a permissão SAME para registrar recebimentos.', 'erro');
        return;
      }
      const r = registros.find(x => String(x.id) === String(id));
      if (!r || r.laboratorio !== 'CEDC' || r.entregue_same_em) {
        exibirToast('Esta biópsia não está disponível para recebimento pelo SAME.', 'aviso');
        return;
      }
      const modal = document.getElementById('cpamBiopsiasModalSAME');
      if (!modal) {
        exibirToast('Não foi possível localizar o formulário de recebimento do SAME. Atualize a página.', 'erro');
        return;
      }
      // Retira o modal de qualquer contêiner oculto/recortado da tela e o coloca no nível do documento.
      if (modal.parentElement !== document.body) document.body.appendChild(modal);
      biopsiaSameAtual = r.id;
      const preencher = (idCampo, valor) => {
        const campo = document.getElementById(idCampo);
        if (campo) campo.value = valor;
        return campo;
      };
      preencher('cpamBiopsiasSAMEData', dataHoraLocalInput());
      preencher('cpamBiopsiasSAMEDestinatario', '');
      preencher('cpamBiopsiasSAMEObservacao', '');
      const paciente = document.getElementById('cpamBiopsiasSAMEPaciente');
      const detalhe = document.getElementById('cpamBiopsiasSAMEDetalhe');
      if (paciente) paciente.textContent = r.paciente_nome || 'Paciente não identificado';
      if (detalhe) detalhe.textContent = (r.peca_retirada || '') + ' · ' + laboratorioLabel(r.laboratorio, r.laboratorio_nome) + (!r.enviado_em ? ' · ATENÇÃO: envio ao laboratório não registrado no sistema; a entrega pode ser confirmada normalmente.' : '');
      preencher('cpamBiopsiasSAMEResponsavel', 'Usuário conectado');
      modal.classList.remove('hidden');
      modal.setAttribute('aria-hidden', 'false');
      try {
        const { data } = await supabaseClient.auth.getUser();
        if (data?.user?.id) {
          const { data: perfil, error } = await supabaseClient.from('user_profiles').select('full_name,email').eq('user_id', data.user.id).maybeSingle();
          if (error) throw error;
          const campoResponsavel = document.getElementById('cpamBiopsiasSAMEResponsavel');
          if (campoResponsavel && perfil) campoResponsavel.value = perfil.full_name || perfil.email || 'Usuário conectado';
        }
      } catch (e) {
        console.warn('Não foi possível carregar o nome do responsável SAME:', e);
      }
    } catch (error) {
      console.error('Falha ao abrir formulário de recebimento SAME:', error);
      exibirToast('Não foi possível abrir o formulário do SAME: ' + (error.message || 'erro inesperado'), 'erro');
    }
  }

  function fecharRecebimentoSame() {
    document.getElementById('cpamBiopsiasModalSAME')?.classList.add('hidden');
    biopsiaSameAtual = null;
  }

  async function salvarRecebimentoSame() {
    if (!podeSame() || !biopsiaSameAtual) return;
    const r = registros.find(x => x.id === biopsiaSameAtual);
    if (!r || r.laboratorio !== 'CEDC') { exibirToast('O SAME só pode registrar o recebimento de biópsias destinadas ao CEDC.', 'erro'); fecharRecebimentoSame(); return; }
    const campoData = document.getElementById('cpamBiopsiasSAMEData');
    const destinatario = String(document.getElementById('cpamBiopsiasSAMEDestinatario')?.value || '').trim();
    const dataEntrega = new Date(campoData.value);
    if (Number.isNaN(dataEntrega.getTime())) { exibirToast('A data e hora informadas são inválidas.', 'aviso'); return; }
    const btn = document.getElementById('cpamBiopsiasSAMESalvar');
    if (btn) { btn.disabled = true; btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin mr-2"></i>Registrando...'; }
    try {
      const { error } = await supabaseClient.from('cpam_biopsias').update({
        entregue_same_em: dataEntrega.toISOString(),
        entregue_same_destinatario: destinatario,
        entregue_same_documento_path: null,
        entregue_same_observacao: [!r.enviado_em ? 'ATENÇÃO: entrega registrada sem lançamento prévio do envio ao laboratório no sistema.' : '', String(document.getElementById('cpamBiopsiasSAMEObservacao')?.value || '').trim()].filter(Boolean).join('\n\n') || null
      }).eq('id', biopsiaSameAtual).select('id').single();
      if (error) throw error;
      exibirToast('Recebimento pelo SAME registrado.', 'sucesso');
      fecharRecebimentoSame();
      await carregar();
      await carregarPendenciasBloco();
    } catch (error) {
      console.error('Falha ao registrar recebimento SAME:', error);
      exibirToast('Não foi possível registrar o recebimento: ' + (error.message || 'Erro inesperado'), 'erro');
    } finally {
      if (btn) { btn.disabled = false; btn.innerHTML = '<i class="fa-solid fa-file-circle-check mr-2"></i>Confirmar recebimento'; }
    }
  }

  async function abrirDocumento(id) {
    const r = registros.find(x => x.id === id);
    if (!r?.entregue_same_documento_path) return;
    const { data, error } = await supabaseClient.storage.from('cpam-biopsias-same').createSignedUrl(r.entregue_same_documento_path, 300);
    if (error) { exibirToast('Não foi possível abrir o documento: ' + error.message, 'erro'); return; }
    window.open(data.signedUrl, '_blank', 'noopener');
  }

  function abrirFormularioPendencia(id) {
    if (!podeBloco()) return;
    biopsiaPendenciaAtual = id;
    const registro = registros.find(x => x.id === id);
    const campo = document.getElementById('cpamBiopsiasModalDocumento');
    const modal = document.getElementById('cpamBiopsiasModalPendencia');
    if (campo) campo.value = registro?.documento_pendente ? (registro.documento_pendencia_descricao || '') : '';
    if (modal) modal.classList.remove('hidden');
    if (campo) campo.focus();
  }

  function fecharFormularioPendencia() {
    const modal = document.getElementById('cpamBiopsiasModalPendencia');
    if (modal) modal.classList.add('hidden');
    biopsiaPendenciaAtual = null;
  }

  async function salvarPendenciaModal() {
    if (!podeBloco() || !biopsiaPendenciaAtual) return;
    const campo = document.getElementById('cpamBiopsiasModalDocumento');
    const descricao = String(campo?.value || '').trim();
    if (!descricao) { exibirToast('Descreva qual documento está pendente.', 'aviso'); campo?.focus(); return; }
    const { error } = await supabaseClient.from('cpam_biopsias')
      .update({ documento_pendente: true, documento_pendencia_descricao: descricao }).eq('id', biopsiaPendenciaAtual);
    if (error) { exibirToast('Não foi possível registrar a pendência: ' + error.message, 'erro'); return; }
    exibirToast('Pendência documental registrada.', 'sucesso');
    fecharFormularioPendencia();
    await carregar();
    await carregarPendenciasBloco();
  }

  async function regularizarDocumento(id) {
    if (!podeBloco()) return;
    if (!await confirmar('Regularizar documento', 'Confirma que a documentação desta biópsia foi regularizada?', 'A pendência será encerrada e a data da regularização ficará registrada.')) return;
    const { error } = await supabaseClient.from('cpam_biopsias')
      .update({ documento_pendente: false }).eq('id', id);
    if (error) { exibirToast('Não foi possível regularizar a documentação: ' + error.message, 'erro'); return; }
    exibirToast('Documentação regularizada.', 'sucesso');
    await carregar();
    await carregarPendenciasBloco();
  }

  function abrirPendenciasDocumentos() {
    const filtro = document.getElementById('cpamBiopsiasFiltro');
    if (filtro) filtro.value = 'documentos';
    if (typeof navegarSistema === 'function') navegarSistema('controleBiopsias');
    void carregar();
    renderizar();
  }

  window.cpamBiopsiasObterPorCirurgia = obterPorCirurgia;
  window.cpamBiopsiasSalvarSolicitacao = salvarSolicitacao;
  window.cpamBiopsiasCarregar = carregar;
  window.cpamBiopsiasCarregarPendenciasBloco = carregarPendenciasBloco;
  window.cpamBiopsiasAplicarFiltro = function(){ paginaAtual = 1; renderizar(); };
  window.cpamBiopsiasMudarPagina = mudarPagina;
  window.cpamBiopsiasAlterarTamanho = alterarTamanho;
  window.cpamBiopsiasFiltrarKpi = filtrarKpi;
  window.cpamBiopsiasMarcarEnviada = marcarEnviada;
  window.cpamBiopsiasRegistrarEntrega = registrarEntrega;
  window.cpamBiopsiasAbrirRecebimentoSame = abrirRecebimentoSame;
  window.cpamBiopsiasFecharRecebimentoSame = fecharRecebimentoSame;
  window.cpamBiopsiasSalvarRecebimentoSame = salvarRecebimentoSame;
  window.cpamBiopsiasAbrirFormularioPendencia = abrirFormularioPendencia;
  window.cpamBiopsiasAbrirProntuario = abrirProntuarioBiopsia;
  window.cpamBiopsiasAbrirDocumento = abrirDocumento;
  window.cpamBiopsiasFecharFormularioPendencia = fecharFormularioPendencia;
  window.cpamBiopsiasSalvarPendenciaModal = salvarPendenciaModal;
  window.cpamBiopsiasRegularizarDocumento = regularizarDocumento;
  window.cpamBiopsiasAbrirPendenciasDocumentos = abrirPendenciasDocumentos;
})();
