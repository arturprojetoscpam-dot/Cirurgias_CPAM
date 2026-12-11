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

  function podeSame() {
    return !!(typeof cpamTemCapacidade === 'function' && cpamTemCapacidade('same'));
  }

  function formatarData(valor, apenasData) {
    if (!valor) return '—';
    const bruto = String(valor);
    const data = apenasData && /^\\d{4}-\\d{2}-\\d{2}$/.test(bruto) ? new Date(bruto + 'T12:00:00') : new Date(valor);
    if (Number.isNaN(data.getTime())) return '—';
    return data.toLocaleString('pt-BR', {
      timeZone: 'America/Fortaleza',
      ...(apenasData ? { day: '2-digit', month: '2-digit', year: 'numeric' } :
        { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' })
    });
  }

  function etapaInfo(data, responsavel) {
    const pessoa = responsavel ? '<span class="mt-0.5 block text-[9px] text-slate-500">por ' + escapeHtml(responsavel) + '</span>' : '';
    return '<span class="mt-1 block text-[10px] text-slate-500">' + escapeHtml(formatarData(data)) + '</span>' + pessoa;
  }

    function laboratorioLabel(valor) {
    return valor === 'CEDC'
      ? 'CEDC · Centro Especializado de Diagnóstico do Câncer'
      : 'CEDAPP · Laboratório CEDAPP';
  }

  function statusRegistro(r) {
    if (r.documento_pendente) return { label: 'PENDÊNCIA DOCUMENTAL', css: 'border-amber-200 bg-amber-50 text-amber-900' };
    if (r.laboratorio === 'CEDC' && !r.entregue_same_em) return { label: r.enviado_em ? 'AGUARDANDO RECEBIMENTO DO SAME' : 'AGUARDANDO SAME · ENVIO NÃO REGISTRADO', css: 'border-violet-200 bg-violet-50 text-violet-900' };
    if (r.laboratorio === 'CEDC' && r.entregue_same_em && !r.enviado_em) return { label: 'ENTREGUE PELO SAME · ENVIO NÃO REGISTRADO', css: 'border-amber-200 bg-amber-50 text-amber-900' };
    if (!r.enviado_em) return { label: 'AGUARDANDO ENVIO', css: 'border-blue-200 bg-blue-50 text-blue-900' };
    if (r.laboratorio === 'CEDAPP' && !r.entregue_bloco_em) return { label: 'AGUARDANDO ENTREGA DO BLOCO', css: 'border-orange-200 bg-orange-50 text-orange-900' };
    return { label: 'CONCLUÍDA', css: 'border-emerald-200 bg-emerald-50 text-emerald-900' };
  }

  function dataEntrega(r) {
    return r.laboratorio === 'CEDC' ? r.entregue_same_em : r.entregue_bloco_em;
  }

  function botoesAcoes(r) {
    const acoes = [];
    if (podeBloco()) {
      acoes.push('<button type="button" onclick="cpamBiopsiasAbrirProntuario(\'' + r.id + '\')" class="inline-flex min-h-9 items-center justify-center gap-2 rounded-lg border border-emerald-300 bg-emerald-50 px-3 py-2 text-[11px] font-bold text-emerald-900 hover:bg-emerald-100"><i class="fa-solid fa-folder-open"></i>Editar no prontuário</button>');
    }
    if (podeBloco() && !r.enviado_em) {
      acoes.push('<button type="button" onclick="cpamBiopsiasMarcarEnviada(\'' + r.id + '\')" class="inline-flex min-h-9 items-center justify-center gap-2 rounded-lg bg-[#176B43] px-3 py-2 text-[11px] font-bold text-white hover:bg-[#125537]"><i class="fa-solid fa-truck-fast"></i>Registrar envio</button>');
    }
    if (podeBloco() && r.enviado_em && r.laboratorio === 'CEDAPP' && !r.entregue_bloco_em) {
      acoes.push('<button type="button" onclick="cpamBiopsiasRegistrarEntrega(\'' + r.id + '\')" class="inline-flex min-h-9 items-center justify-center gap-2 rounded-lg bg-[#176B43] px-3 py-2 text-[11px] font-bold text-white hover:bg-[#125537]"><i class="fa-solid fa-circle-check"></i>Confirmar entrega</button>');
    }
    if (podeSame() && r.laboratorio === 'CEDC' && !r.entregue_same_em) {
      acoes.push('<button type="button" onclick="cpamBiopsiasAbrirRecebimentoSame(\'' + r.id + '\')" class="inline-flex min-h-10 items-center justify-center gap-2 rounded-lg bg-violet-700 px-3 py-2.5 text-[11px] font-extrabold text-white hover:bg-violet-800"><i class="fa-solid fa-file-circle-check"></i>Recebimento do SAME</button>');
    }
    if (podeBloco() && !r.documento_pendente) {
      acoes.push('<button type="button" onclick="cpamBiopsiasAbrirFormularioPendencia(\'' + r.id + '\')" class="inline-flex min-h-9 items-center justify-center gap-2 rounded-lg border border-amber-300 bg-white px-3 py-2 text-[11px] font-bold text-amber-800 hover:bg-amber-50"><i class="fa-solid fa-file-circle-exclamation"></i>Pendência documental</button>');
    } else if (podeBloco() && r.documento_pendente) {
      acoes.push('<button type="button" onclick="cpamBiopsiasRegularizarDocumento(\'' + r.id + '\')" class="inline-flex min-h-9 items-center justify-center gap-2 rounded-lg border border-emerald-300 bg-emerald-50 px-3 py-2 text-[11px] font-bold text-emerald-800 hover:bg-emerald-100"><i class="fa-solid fa-file-circle-check"></i>Regularizar documento</button>');
    }
    return acoes.length ? acoes.join('') : '<span class="text-[10px] text-slate-400">Sem ação pendente para este acesso.</span>';
  }

  function cartao(r) {
    const status = statusRegistro(r);
    const entrega = dataEntrega(r);
    const docBox = r.documento_pendente
      ? '<div class="mt-3 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-950"><strong><i class="fa-solid fa-file-circle-exclamation mr-1"></i>Documento pendente</strong><p class="mt-1 whitespace-pre-wrap">' + escapeHtml(r.documento_pendencia_descricao) + '</p></div>'
      : '';
    return '<article class="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">' +
      '<div class="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">' +
      '<div class="min-w-0"><div class="flex flex-wrap items-center gap-2"><h3 class="text-sm font-extrabold text-slate-900">' + escapeHtml(r.paciente_nome || 'Paciente não identificado') + '</h3><span class="rounded-md bg-slate-100 px-2 py-1 text-[10px] font-bold text-slate-600">' + escapeHtml(r.paciente_codigo ? 'Prontuário #' + r.paciente_codigo : 'Sem prontuário') + '</span></div>' +
      '<p class="mt-1 text-[11px] text-slate-500">' + escapeHtml(r.procedimento || 'Procedimento não informado') + ' · ' + escapeHtml(formatarData(r.data_cirurgia, true)) + '</p></div>' +
      '<span class="inline-flex w-fit shrink-0 rounded-full border px-2.5 py-1 text-[9px] font-extrabold ' + status.css + '">' + status.label + '</span></div>' +
      '<div class="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">' +
      '<div class="rounded-xl bg-slate-50 p-3"><span class="block text-[9px] font-extrabold uppercase tracking-wide text-slate-500">Peça retirada</span><p class="mt-1 whitespace-pre-wrap text-xs font-semibold text-slate-900">' + escapeHtml(r.peca_retirada) + '</p></div>' +
      '<div class="rounded-xl bg-slate-50 p-3"><span class="block text-[9px] font-extrabold uppercase tracking-wide text-slate-500">Laboratório de destino</span><p class="mt-1 text-xs font-semibold text-slate-900">' + escapeHtml(laboratorioLabel(r.laboratorio)) + '</p></div></div>' +
      '<div class="mt-3 grid grid-cols-1 gap-2 text-[10px] sm:grid-cols-3">' +
      '<div class="rounded-lg border border-slate-100 px-3 py-2"><strong class="block text-slate-700">1. Solicitado pelo Bloco</strong>' + etapaInfo(r.solicitado_em,r.solicitado_por_nome) + '</div>' +
      '<div class="rounded-lg border border-slate-100 px-3 py-2"><strong class="block text-slate-700">2. Enviado ao laboratório</strong>' + etapaInfo(r.enviado_em,r.enviado_por_nome) + '</div>' +
      '<div class="rounded-lg border border-slate-100 px-3 py-2"><strong class="block text-slate-700">' + (r.laboratorio === 'CEDC' ? '3. Entregue pelo SAME' : '3. Entregue pelo Bloco') + '</strong>' + etapaInfo(entrega,r.laboratorio === 'CEDC' ? r.entregue_same_por_nome : r.entregue_bloco_por_nome) + '</div></div>' +
      (r.observacao_bloco ? '<div class="mt-3 rounded-lg border border-emerald-100 bg-emerald-50/60 p-3"><strong class="block text-[9px] font-extrabold uppercase tracking-wide text-emerald-900">Observação do Bloco</strong><p class="mt-1 whitespace-pre-wrap text-xs text-slate-800">' + escapeHtml(r.observacao_bloco) + '</p></div>' : '') +
      (r.entregue_same_em ? '<div class="mt-3 rounded-lg border border-violet-200 bg-violet-50/60 p-3"><strong class="block text-[10px] font-extrabold text-violet-950"><i class="fa-solid fa-file-circle-check mr-1"></i>Recebimento registrado pelo SAME</strong>' + etapaInfo(r.entregue_same_em,r.entregue_same_por_nome) + '<p class="mt-1 text-[10px] text-slate-700">Entregue a: <strong>' + escapeHtml(r.entregue_same_destinatario || 'Não informado') + '</strong></p>' + (r.entregue_same_documento_path ? '<button type="button" onclick="cpamBiopsiasAbrirDocumento(\'' + r.id + '\')" class="mt-2 inline-flex min-h-8 items-center gap-2 rounded-lg border border-violet-300 bg-white px-3 py-1.5 text-[10px] font-bold text-violet-900"><i class="fa-solid fa-file-pdf"></i>Ver documento</button>' : '') + (r.entregue_same_observacao ? '<p class="mt-2 border-t border-violet-200 pt-2 text-[11px] text-slate-700"><strong>Observação:</strong> ' + escapeHtml(r.entregue_same_observacao) + '</p>' : '') + '</div>' : '') +
      docBox + '<div class="mt-3 flex flex-wrap gap-2">' + botoesAcoes(r) + '</div>' + '</article>';
  }

  function linhaTabela(r, i) {
    const status = statusRegistro(r);
    const entrega = dataEntrega(r);
    return '<tr class="border-b border-slate-100 last:border-0 align-top hover:bg-slate-50/70">' +
      '<td class="px-3 py-3"><strong class="block text-xs text-slate-900">' + escapeHtml(r.paciente_nome || 'Paciente não identificado') + '</strong><span class="mt-1 block text-[10px] text-slate-500">' + escapeHtml(r.paciente_codigo ? '#' + r.paciente_codigo : 'Sem prontuário') + '</span><span class="mt-1 block text-[10px] text-slate-500">' + escapeHtml(r.procedimento || '—') + '</span></td>' +
      '<td class="min-w-[170px] px-3 py-3 text-xs text-slate-800 whitespace-pre-wrap">' + escapeHtml(r.peca_retirada) + '</td>' +
      '<td class="min-w-[240px] px-3 py-3 text-[11px] font-semibold text-slate-700">' + escapeHtml(laboratorioLabel(r.laboratorio)) + '</td>' +
      '<td class="whitespace-nowrap px-3 py-3 text-[10px] text-slate-600">' + etapaInfo(r.solicitado_em,r.solicitado_por_nome) + '</td>' +
      '<td class="whitespace-nowrap px-3 py-3 text-[10px] text-slate-600">' + etapaInfo(r.enviado_em,r.enviado_por_nome) + '</td>' +
      '<td class="whitespace-nowrap px-3 py-3 text-[10px] text-slate-600">' + etapaInfo(entrega,r.laboratorio === 'CEDC' ? r.entregue_same_por_nome : r.entregue_bloco_por_nome) + '</td>' +
      '<td class="px-3 py-3"><span class="inline-flex rounded-full border px-2 py-1 text-[9px] font-extrabold ' + status.css + '">' + status.label + '</span>' + (r.observacao_bloco ? '<p class="mt-2 max-w-[220px] whitespace-pre-wrap text-[10px] text-slate-600">Bloco: ' + escapeHtml(r.observacao_bloco) + '</p>' : '') + (r.entregue_same_em ? '<p class="mt-2 text-[10px] font-semibold text-violet-800">Recebido pelo SAME</p>' + (r.entregue_same_documento_path ? '<button type="button" onclick="cpamBiopsiasAbrirDocumento(\'' + r.id + '\')" class="mt-1 text-[10px] font-bold text-violet-800 underline">Ver documento</button>' : '') : '') + '</td>' +
      '<td class="min-w-[220px] px-3 py-3"><div class="flex flex-wrap gap-1.5">' + botoesAcoes(r) + '</div></td></tr>';
  }

  function filtrarRegistros() {
    const filtro = document.getElementById('cpamBiopsiasFiltro')?.value || 'todas';
    const busca = (document.getElementById('cpamBiopsiasBusca')?.value || '').trim().toLocaleLowerCase('pt-BR');
    return registros.filter(r => {
      const status = statusRegistro(r);
      const entregue = !!dataEntrega(r);
      const passaFiltro =
        filtro === 'todas' ||
        (filtro === 'envio' && !r.enviado_em && !(r.laboratorio === 'CEDC' && r.entregue_same_em)) ||
        (filtro === 'entrega' && ((r.laboratorio === 'CEDC' && !entregue) || (r.laboratorio === 'CEDAPP' && !!r.enviado_em && !entregue))) ||
        (filtro === 'concluidas' && !!entregue) ||
        (filtro === 'documentos' && !!r.documento_pendente);
      const texto = [r.paciente_nome, r.paciente_codigo, r.procedimento, r.peca_retirada, r.laboratorio, status.label, r.documento_pendencia_descricao].join(' ').toLocaleLowerCase('pt-BR');
      return passaFiltro && (!busca || texto.includes(busca));
    });
  }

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
    if (!lista.length) {
      box.innerHTML = '<div class="rounded-xl border border-dashed border-slate-300 bg-slate-50 px-4 py-12 text-center"><i class="fa-solid fa-microscope text-2xl text-slate-400"></i><p class="mt-3 text-sm font-bold text-slate-800">Nenhuma biópsia encontrada</p><p class="mt-1 text-xs text-slate-500">As solicitações aparecem aqui após a resposta da cirurgia com biópsia.</p></div>';
      return;
    }
    box.innerHTML = '<div class="space-y-3 md:hidden">' + lista.map(cartao).join('') + '</div>' +
      '<div class="hidden overflow-x-auto rounded-xl border border-slate-200 md:block"><table class="w-full min-w-[1120px] text-left"><thead class="bg-slate-50 text-[9px] font-extrabold uppercase tracking-wide text-slate-500"><tr><th class="px-3 py-3">Paciente / procedimento</th><th class="px-3 py-3">Peça retirada</th><th class="px-3 py-3">Laboratório</th><th class="px-3 py-3">Solicitado</th><th class="px-3 py-3">Enviado</th><th class="px-3 py-3">Entrega</th><th class="px-3 py-3">Situação</th><th class="px-3 py-3">Ações</th></tr></thead><tbody>' + lista.map(linhaTabela).join('') + '</tbody></table></div>';
  }

  async function buscar(filtroDocumentos) {
    let consulta = supabaseClient
      .from('cpam_biopsias')
      .select('id,cirurgia_id,paciente_id,paciente_nome,paciente_codigo,data_cirurgia,procedimento,peca_retirada,laboratorio,observacao_bloco,solicitado_em,solicitado_por,solicitado_por_nome,enviado_em,enviado_por,enviado_por_nome,entregue_same_em,entregue_same_por,entregue_same_por_nome,entregue_same_destinatario,entregue_same_documento_path,entregue_same_observacao,entregue_bloco_em,entregue_bloco_por,entregue_bloco_por_nome,documento_pendente,documento_pendencia_descricao,documento_pendencia_em,documento_pendencia_por,documento_pendencia_por_nome,documento_regularizado_em,documento_regularizado_por,documento_regularizado_por_nome,created_at,updated_at')
      .order('solicitado_em', { ascending: false });
    if (filtroDocumentos) consulta = consulta.eq('documento_pendente', true);
    const { data, error } = await consulta;
    if (error) throw error;
    return data || [];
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
      .select('id,cirurgia_id,paciente_id,peca_retirada,laboratorio,enviado_em,entregue_same_em,entregue_bloco_em,documento_pendente')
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
    if (!['CEDC', 'CEDAPP'].includes(payload.laboratorio)) throw new Error('Selecione o laboratório de destino.');
    const existente = await obterPorCirurgia(dados.cirurgia_id);
    if (existente && !podeBloco()) return existente;
    const { data, error } = await supabaseClient.from('cpam_biopsias')
      .upsert(payload, { onConflict: 'cirurgia_id' }).select('id').single();
    if (error) throw error;
    return data;
  }

  async function confirmar(titulo, mensagem, detalhes) {
    if (typeof confirmarDialogo !== 'function') return false;
    return confirmarDialogo({ titulo, mensagem, detalhes, tipo: 'confirmacao', textoConfirmar: 'Confirmar', textoCancelar: 'Voltar' });
  }

  async function marcarEnviada(id) {
    const r = registros.find(x => x.id === id);
    if (!r || !podeBloco() || r.enviado_em) return;
    if (!await confirmar('Confirmar envio', 'Confirma que esta peça foi enviada ao laboratório?', laboratorioLabel(r.laboratorio))) return;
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
    if (!await confirmar('Confirmar entrega', 'Confirma que a biópsia foi entregue ao destino responsável?', responsavel + ' · ' + laboratorioLabel(r.laboratorio))) return;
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
      preencher('cpamBiopsiasSAMEDocumento', '');
      const paciente = document.getElementById('cpamBiopsiasSAMEPaciente');
      const detalhe = document.getElementById('cpamBiopsiasSAMEDetalhe');
      if (paciente) paciente.textContent = r.paciente_nome || 'Paciente não identificado';
      if (detalhe) detalhe.textContent = (r.peca_retirada || '') + ' · ' + laboratorioLabel(r.laboratorio) + (!r.enviado_em ? ' · ATENÇÃO: envio ao laboratório não registrado no sistema; a entrega pode ser confirmada normalmente.' : '');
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
    const campoData = document.getElementById('cpamBiopsiasSAMEData');
    const destinatario = String(document.getElementById('cpamBiopsiasSAMEDestinatario')?.value || '').trim();
    const campoArquivo = document.getElementById('cpamBiopsiasSAMEDocumento');
    const arquivo = campoArquivo?.files?.[0];
    if (!r || !campoData?.value) { exibirToast('Informe a data e hora do recebimento.', 'aviso'); return; }
    if (!destinatario) { exibirToast('Informe a quem a peça foi entregue.', 'aviso'); document.getElementById('cpamBiopsiasSAMEDestinatario')?.focus(); return; }
    if (!arquivo) { exibirToast('Anexe o documento comprobatório do recebimento pelo SAME.', 'aviso'); campoArquivo?.focus(); return; }
    const tipos = ['application/pdf','application/msword','application/vnd.openxmlformats-officedocument.wordprocessingml.document'];
    const extensao = String(arquivo.name || '').split('.').pop().toLowerCase();
    if (!tipos.includes(arquivo.type) && !['pdf','doc','docx'].includes(extensao)) { exibirToast('Anexe um documento PDF, DOC ou DOCX.', 'aviso'); return; }
    const mimeArquivo = tipos.includes(arquivo.type) ? arquivo.type : ({pdf:'application/pdf',doc:'application/msword',docx:'application/vnd.openxmlformats-officedocument.wordprocessingml.document'}[extensao]);
    if (arquivo.size > 15 * 1024 * 1024) { exibirToast('O documento deve ter no máximo 15 MB.', 'aviso'); return; }
    const dataEntrega = new Date(campoData.value);
    if (Number.isNaN(dataEntrega.getTime())) { exibirToast('A data e hora informadas são inválidas.', 'aviso'); return; }
    const btn = document.getElementById('cpamBiopsiasSAMESalvar');
    if (btn) { btn.disabled = true; btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin mr-2"></i>Registrando...'; }
    const caminho = biopsiaSameAtual + '/' + Date.now() + '-' + arquivo.name.normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-zA-Z0-9._-]/g,'_').slice(-100);
    try {
      const { error: erroUpload } = await supabaseClient.storage.from('cpam-biopsias-same').upload(caminho, arquivo, { contentType: mimeArquivo, upsert: false });
      if (erroUpload) throw erroUpload;
      const { error } = await supabaseClient.from('cpam_biopsias').update({
        entregue_same_em: dataEntrega.toISOString(),
        entregue_same_destinatario: destinatario,
        entregue_same_documento_path: caminho,
        entregue_same_observacao: [!r.enviado_em ? 'ATENÇÃO: entrega registrada sem lançamento prévio do envio ao laboratório no sistema.' : '', String(document.getElementById('cpamBiopsiasSAMEObservacao')?.value || '').trim()].filter(Boolean).join('\n\n') || null
      }).eq('id', biopsiaSameAtual).select('id').single();
      if (error) {
        await supabaseClient.storage.from('cpam-biopsias-same').remove([caminho]);
        throw error;
      }
      exibirToast('Recebimento pelo SAME registrado com documento.', 'sucesso');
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
  window.cpamBiopsiasAplicarFiltro = renderizar;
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
