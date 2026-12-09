// API FALSA para desenvolver o front-end sem o servidor PHP (USE_MOCK = true em api.js). Guarda tudo no localStorage do navegador.
/* API FALSA para desenvolver o front-end sem back-end. Apague quando o servidor real estiver pronto.
   Atenção: guarda tudo no localStorage e senha em texto puro. Só para testes! */
// Nome sob o qual o 'banco de dados' falso fica guardado no navegador.
const DB_KEY = 'af_mock_db';
// Carrega o banco falso; se ainda não existir, cria um com dados de exemplo.
function dbLoad() {
  // Tenta ler o banco já guardado.
  let d = JSON.parse(localStorage.getItem(DB_KEY) || 'null');
  // Se existe, devolve.
  if (d) return d;
  // Auxiliar: cria expedientes de segunda a sexta para os profissionais informados.
  const dias = (ids, ini, fim) => ids.flatMap(p => [1, 2, 3, 4, 5].map(dia => ({ profissional_id: p, dia_semana: dia, hora_inicio: ini, hora_fim: fim })));
  // Banco inicial de exemplo: especialidades, tipos, profissionais e um administrador.
  d = {
    // Dados iniciais do banco falso: especialidades, tipos, profissionais, expedientes e usuários de teste.
    seq: 100,
    especialidades: [{ id: 1, nome: 'Clínica geral' }, { id: 2, nome: 'Dermatologia' }, { id: 3, nome: 'Cardiologia' }],
    tipos: [{ id: 1, nome: 'Consulta normal', duracao_min: 40, eh_retorno: 0, valor: 150 }, { id: 2, nome: 'Retorno', duracao_min: 20, eh_retorno: 1, valor: 80 }],
    profissionais: [
      { id: 1, nome: 'Dr. Carlos', especialidade_id: 1, registro_profissional: 'CRM-XX 00000', ativo: 1, tipo_ids: [1, 2] },
      { id: 2, nome: 'Dra. Ana', especialidade_id: 1, registro_profissional: 'CRM-XX 11111', ativo: 1, tipo_ids: [1, 2] },
      { id: 3, nome: 'Dr. Paulo', especialidade_id: 2, registro_profissional: 'CRM-XX 22222', ativo: 1, tipo_ids: [1, 2] }],
    expedientes: [], agendamentos: [],
    // Usuários de teste (senhas de exemplo públicas, só para a demonstração).
    usuarios: [{ id: 1, nome: 'Secretaria', email: 'admin@clinica.com', senha: 'admin123', perfil: 'admin_clinica' }],
  };
  // Define os horários de trabalho dos três profissionais.
  d.expedientes = [...dias([1], '08:00', '12:00'), ...dias([1], '14:00', '18:00'), ...dias([2], '09:00', '13:00'), ...dias([3], '09:00', '12:00')]
    .map((e, i) => ({ id: i + 1, ...e }));
  // Devolve o banco criado.
  return d;
}
// Grava o banco falso no navegador.
const dbSave = (d) => localStorage.setItem(DB_KEY, JSON.stringify(d));
// Converte 'HH:MM' em minutos desde a meia-noite.
const min = (hhmm) => { const [h, m] = hhmm.split(':').map(Number); return h * 60 + m; };
// Converte minutos em 'HH:MM'.
const hhmm = (n) => String(Math.floor(n / 60)).padStart(2, '0') + ':' + String(n % 60).padStart(2, '0');
// Cria um erro com mensagem e código HTTP.
const erro = (msg, status = 400) => { const e = new Error(msg); e.status = status; return e; };

// ===== Convênios (mesmas regras do servidor) =====
// Convênios da clínica; bancos antigos, guardados antes desta função existir, ganham os de exemplo.
const convenios = (d) => d.convenios || (d.convenios = [{ id: 1, nome: 'Unimed', dias_retorno: 30, ativo: 1 }, { id: 2, nome: 'Amil', dias_retorno: 30, ativo: 1 }, { id: 3, nome: 'Bradesco Saúde', dias_retorno: 30, ativo: 1 }]);
// Particular (ou vazio) não tem restrição.
const ehParticular = (n) => !n || String(n).trim().toLowerCase() === 'particular';
// Data AAAA-MM-DD no formato brasileiro.
const br = (data) => data.split('-').reverse().join('/');
// Soma dias a uma data AAAA-MM-DD.
const somaDias = (data, n) => { const t = new Date(data + 'T12:00'); t.setDate(t.getDate() + n); return t.getFullYear() + '-' + String(t.getMonth() + 1).padStart(2, '0') + '-' + String(t.getDate()).padStart(2, '0'); };
// Diferença em dias entre duas datas (a - b).
const difDias = (a, b) => Math.round((new Date(a + 'T12:00') - new Date(b + 'T12:00')) / 86400000);
// Datas das outras consultas do paciente pelo mesmo convênio que ainda valem (agendadas ou concluídas).
const datasConvenio = (d, pacienteId, convenio, exceto = 0) => d.agendamentos
  .filter(a => a.paciente_id === pacienteId && a.id !== exceto && ['agendado', 'concluido'].includes(a.status) && String(a.convenio || '').toLowerCase() === convenio.toLowerCase())
  .map(a => a.inicio.slice(0, 10));
// Regra do retorno por convênio: só aceita nova consulta depois de N dias (padrão 30). Lança erro 422 se violar.
function conferirRetorno(datas, nova, dias, convenio) {
  if (dias <= 0 || !datas.length) return;
  let pior = null;
  datas.forEach((o) => { const dif = difDias(nova, o); if (Math.abs(dif) >= dias) return; if (!pior || Math.abs(dif) < pior.dist) pior = { dist: Math.abs(dif), antes: dif >= 0, ref: o }; });
  if (!pior) return;
  if (pior.antes) throw erro(`Pelo convênio ${convenio}, o retorno só pode ser marcado ${dias} dias depois da consulta de ${br(pior.ref)}. Escolha uma data a partir de ${br(somaDias(pior.ref, dias))} ou agende como Particular.`, 422);
  throw erro(`Você já tem uma consulta pelo convênio ${convenio} em ${br(pior.ref)}. O convênio exige ${dias} dias entre as consultas: escolha uma data com esse intervalo.`, 422);
}

// Mesma regra do servidor: gera os horários livres de um profissional num dia.
function horariosLivres(d, profId, tipoId, data) {
  // Busca o tipo de consulta (para saber a duração).
  const tipo = d.tipos.find(t => t.id === tipoId);
  // Tipo inexistente: sem horários.
  if (!tipo) return [];
  // Dia da semana da data (0 = domingo).
  const dow = new Date(data + 'T00:00').getDay();
  // Intervalos das consultas já agendadas desse profissional nesse dia.
  const ocupados = d.agendamentos.filter(a => a.profissional_id === profId && a.status === 'agendado' && a.inicio.startsWith(data))
    .map(a => [min(a.inicio.slice(11)), min(a.fim.slice(11))]);
  // Bloqueios (férias, feriados...) do profissional ou da clínica inteira que tocam esse dia.
  const bloqs = (d.bloqueios || []).filter(b => (b.profissional_id === null || b.profissional_id === profId) && b.inicio < data + 'T23:59' && b.fim > data + 'T00:00');
  // Momento atual e lista dos horários livres.
  const agora = new Date(), livres = [];
  // Para cada expediente do dia...
  d.expedientes.filter(e => e.profissional_id === profId && e.dia_semana === dow).forEach(e => {
    // ...testa horários de passo em passo enquanto a consulta couber.
    for (let t = min(e.hora_inicio); t + tipo.duracao_min <= min(e.hora_fim); t += CONFIG.PASSO_MIN) {
      // Fim da consulta se começar em t.
      const fim = t + tipo.duracao_min;
      // Pula horários que já passaram.
      if (new Date(data + 'T' + hhmm(t)) < agora) continue;                  // RN06
      // Pula horários dentro de um bloqueio.
      if (bloqs.some(b => b.inicio < data + 'T' + hhmm(fim) && b.fim > data + 'T' + hhmm(t))) continue;
      // Pula horários que se sobrepõem a outra consulta.
      if (ocupados.some(([i, f]) => t < f && i < fim)) continue;             // RN09
      // Horário livre: guarda.
      livres.push(hhmm(t));
    }
  });
  // Remove repetidos e ordena.
  return [...new Set(livres)].sort();
}

// ---- Indicadores (mock) ----
// Formata uma data como 'AAAA-MM-DD HH:MM:SS' (hora local), igual ao banco.
function fmtSql(dt) {
  // Completa com zero à esquerda.
  const z = (n) => String(n).padStart(2, '0');
  // Monta o texto.
  return `${dt.getFullYear()}-${z(dt.getMonth() + 1)}-${z(dt.getDate())} ${z(dt.getHours())}:${z(dt.getMinutes())}:00`;
}
// Gera um histórico FICTÍCIO de 60 meses (só para a demonstração): pacientes novos, retornos, faltas, cancelamentos, convênios e pacientes que pararam de voltar.
function historicoDemo(profissionais, tipos) {
  // Sequência fixa de "sorte" (sem aleatório, para o resultado ser sempre o mesmo), convênios, antecedências e nomes.
  const sorte = [3, 7, 1, 9, 5, 2, 8, 4, 6, 0], convenios = ['Particular', 'Unimed', 'Particular', 'Amil', 'Particular'], antec = [0, 1, 2, 3, 5, 7, 10, 14, 20];
  const nomes = ['Ana', 'Bruno', 'Carla', 'Diego', 'Elisa', 'Fábio', 'Gisele', 'Hugo', 'Isabela', 'João', 'Karina', 'Lucas', 'Marina', 'Nelson', 'Olívia', 'Pedro'];
  const horas = [8, 9, 9, 10, 10, 11, 14, 15, 16];
  // Profissionais e valores usados (se não houver, usa um padrão).
  const profs = (profissionais || []).length ? profissionais.map((p) => ({ id: p.id, nome: p.nome })) : [{ id: 1, nome: 'Dr. Carlos' }];
  const vNormal = ((tipos || []).find((t) => !t.eh_retorno) || {}).valor || 150, vRet = ((tipos || []).find((t) => t.eh_retorno) || {}).valor || 80;
  const linhas = []; let pid = 2000, n = 0; const entrada = {};
  // Do mês mais antigo (59 meses atrás) até o atual; cada mês é gerado 3 vezes (3 ondas de pacientes) para o volume lembrar uma clínica com 3 profissionais.
  for (let k = 59; k >= 0; k--) for (let onda = 0; onda < 3; onda++) {
    const base = new Date(new Date().getFullYear(), new Date().getMonth() - k, 1);
    // Pacientes novos crescem devagar com o tempo (de 3 para cerca de 12 por mês).
    const novos = 3 + Math.floor((59 - k) / 6) + ((k + onda) % 3 === 0 ? 1 : 0);
    const lista = [];
    for (let i = 0; i < novos; i++) { ++pid; entrada[pid] = k; lista.push([pid, 0]); }
    // Só voltam pacientes que entraram há menos de 14 meses; os mais antigos viram "inativos".
    for (let q = 2001; q <= pid; q++) if (entrada[q] > k && entrada[q] - k < 14 && sorte[(q + k + onda) % 10] < 3) lista.push([q, 1]);
    lista.forEach(([p, ret], i) => {
      // Dia útil do mês (no mês atual, as consultas entram como concluídas mesmo em dias ainda por vir, para o gráfico não ficar vazio no começo do mês).
      let dia = 1 + ((i * 5 + k * 3) % 27), dt = new Date(base.getFullYear(), base.getMonth(), dia);
      while (dt.getDay() === 0 || dt.getDay() === 6) dt = new Date(dt.getFullYear(), dt.getMonth(), ++dia);
      dt.setHours(horas[(i + n++) % horas.length], 0, 0, 0);
      const fim = new Date(dt.getTime() + (ret ? 20 : 40) * 60000), pr = profs[(p + k) % profs.length];
      // Antecedência: o paciente marcou alguns dias antes.
      const cri = new Date(dt.getTime() - antec[(p + i) % antec.length] * 86400000); cri.setHours(8, 0, 0, 0);
      // Faltas diminuem com o tempo (de ~20% para ~8%), como exemplo de melhoria.
      const faltou = sorte[(i * 3 + k) % 10] < (k >= 30 ? 2 : k >= 12 ? 1.5 : 0.8);
      const cancelou = !faltou && sorte[(i + k * 7) % 10] === 0;
      linhas.push({ id: n, paciente_id: p, profissional_id: pr.id, profissional: pr.nome, paciente: nomes[p % nomes.length] + ' ' + p, paciente_email: 'paciente' + p + '@exemplo.com', paciente_telefone: '(11) 90000-' + String(p).padStart(4, '0'),
        inicio: fmtSql(dt), fim: fmtSql(fim), status: faltou ? 'faltou' : cancelou ? 'cancelado' : 'concluido', convenio: convenios[(p + k) % convenios.length], criado_em: fmtSql(cri), valor: ret ? vRet : vNormal });
    });
  }
  return linhas;
}
// Cálculo dos indicadores (cópia em JavaScript da regra de Model/Indicadores.php).
function calcIndicadores(linhas, agoraDate, nMeses, expedientes, meta) {
  nMeses = nMeses || 6; expedientes = expedientes || [];
  // Data/hora de agora, hoje e lista dos meses (do mais antigo ao atual).
  const agora = fmtSql(agoraDate), hoje = agora.slice(0, 10), meses = {};
  for (let i = nMeses - 1; i >= 0; i--) {
    const chave = fmtSql(new Date(agoraDate.getFullYear(), agoraDate.getMonth() - i, 1)).slice(0, 7);
    meses[chave] = { mes: chave, novos: 0, recorrentes: 0, atendidas: 0, faltas: 0, canceladas: 0, marcadas: 0, receita: 0 };
  }
  const inicioJanela = Object.keys(meses)[0] + '-01';
  // Atendida = concluída, ou agendada que já terminou. Porcentagem com 1 casa, ou null sem base.
  const atendida = (l) => l.status === 'concluido' || (l.status === 'agendado' && l.fim <= agora);
  const pct = (a, b) => (b > 0 ? Math.round(a * 1000 / b) / 10 : null);
  // Dia da semana (0 = domingo) e diferença em dias entre duas datas AAAA-MM-DD.
  const dow = (s) => new Date(s.slice(0, 10) + 'T12:00:00').getDay();
  const difDias = (a, b) => Math.floor((Date.parse(a.slice(0, 10) + 'T12:00:00Z') - Date.parse(b.slice(0, 10) + 'T12:00:00Z')) / 86400000);
  const ordem = linhas.slice().sort((a, b) => (a.inicio < b.inicio ? -1 : 1));
  // 1ª passada (todo o histórico): 1ª visita, total e última visita de cada paciente, e quem tem consulta futura.
  const primeiro = {}, visitas = {}, ultima = {}, futuro = {}, dados = {};
  ordem.forEach((l) => {
    const p = l.paciente_id; dados[p] = { nome: l.paciente || '', email: l.paciente_email || '', telefone: l.paciente_telefone || '' };
    if (l.status === 'agendado' && l.inicio > agora) futuro[p] = true;
    if (!atendida(l)) return;
    if (!(p in primeiro)) primeiro[p] = l.inicio.slice(0, 7);
    visitas[p] = (visitas[p] || 0) + 1; ultima[p] = l.inicio.slice(0, 10);
  });
  // 2ª passada: números da janela.
  const visto = {}, semana = [0, 0, 0, 0, 0, 0, 0], horas = {}, sFaltas = [0, 0, 0, 0, 0, 0, 0], sTotal = [0, 0, 0, 0, 0, 0, 0];
  const porProf = {}, usado = {}, conv = {}, ant = [0, 0, 0, 0, 0]; let somaAnt = 0, nAnt = 0, canTotal = 0, todas = 0, receita = 0;
  ordem.forEach((l) => {
    const m = l.inicio.slice(0, 7); if (!meses[m]) return;
    meses[m].marcadas++; todas++;
    if (l.status === 'cancelado') { meses[m].canceladas++; canTotal++; return; }
    const dia = dow(l.inicio), pr = l.profissional_id;
    if (!porProf[pr]) porProf[pr] = { nome: l.profissional || '', atendidas: 0, faltas: 0 };
    // Antecedência em dias (só consultas não canceladas).
    if (l.criado_em) { const dd = Math.max(0, difDias(l.inicio, l.criado_em)); ant[dd === 0 ? 0 : dd <= 2 ? 1 : dd <= 7 ? 2 : dd <= 15 ? 3 : 4]++; somaAnt += dd; nAnt++; }
    const minutos = (Date.parse(l.fim.replace(' ', 'T')) - Date.parse(l.inicio.replace(' ', 'T'))) / 60000;
    if (l.status === 'faltou') { meses[m].faltas++; sFaltas[dia]++; sTotal[dia]++; porProf[pr].faltas++; usado[pr] = (usado[pr] || 0) + minutos; return; }
    if (!atendida(l)) return;
    meses[m].atendidas++; semana[dia]++; sTotal[dia]++; porProf[pr].atendidas++; usado[pr] = (usado[pr] || 0) + minutos;
    const h = +l.inicio.slice(11, 13); horas[h] = (horas[h] || 0) + 1;
    const v = +l.valor || 0; meses[m].receita += v; receita += v;
    const c = (l.convenio || '').trim() || 'Particular'; if (!conv[c]) conv[c] = { convenio: c, consultas: 0, receita: 0 }; conv[c].consultas++; conv[c].receita += v;
    const chave = m + '|' + l.paciente_id; if (visto[chave]) return; visto[chave] = true;
    if (primeiro[l.paciente_id] === m) meses[m].novos++; else meses[m].recorrentes++;
  });
  // Taxas de cada mês.
  const serie = Object.values(meses).map((x) => ({ ...x, receita: Math.round(x.receita * 100) / 100, taxa_faltas: pct(x.faltas, x.atendidas + x.faltas), taxa_retorno: pct(x.recorrentes, x.novos + x.recorrentes), taxa_cancelamento: pct(x.canceladas, x.marcadas) }));
  // Faltas por dia da semana e por profissional (maior taxa primeiro).
  const faltasDia = sTotal.map((t, d) => ({ faltas: sFaltas[d], total: t, taxa: pct(sFaltas[d], t) }));
  const faltasProf = Object.values(porProf).map((x) => ({ ...x, taxa: pct(x.faltas, x.atendidas + x.faltas) })).sort((a, b) => (b.taxa ?? -1) - (a.taxa ?? -1));
  // Ocupação: minutos usados ÷ minutos de expediente, do início da janela até hoje (não desconta bloqueios).
  const dispo = {}, nomes = {};
  expedientes.forEach((e) => {
    nomes[e.profissional_id] = e.profissional || '';
    const min = (+e.hora_fim.slice(0, 2) * 60 + +e.hora_fim.slice(3, 5)) - (+e.hora_inicio.slice(0, 2) * 60 + +e.hora_inicio.slice(3, 5));
    let nn = 0; for (let d = new Date(inicioJanela + 'T12:00:00'); fmtSql(d).slice(0, 10) <= hoje; d.setDate(d.getDate() + 1)) if (d.getDay() === +e.dia_semana) nn++;
    dispo[e.profissional_id] = (dispo[e.profissional_id] || 0) + min * nn;
  });
  let uTot = 0, dTot = 0;
  const ocup = Object.keys(dispo).map((k) => { const um = usado[k] || 0; uTot += um; dTot += dispo[k]; return { nome: nomes[k] || (porProf[k] || {}).nome || '', usado_min: Math.round(um), disponivel_min: dispo[k], taxa: pct(um, dispo[k]) }; }).sort((a, b) => (b.taxa ?? -1) - (a.taxa ?? -1));
  // Inativos: última visita há mais de 6 meses e sem consulta futura.
  const lim = new Date(agoraDate.getFullYear(), agoraDate.getMonth() - 6, agoraDate.getDate()); const limite = fmtSql(lim).slice(0, 10);
  const inativos = Object.keys(ultima).filter((p) => ultima[p] < limite && !futuro[p]).map((p) => {
    const a = new Date(ultima[p] + 'T12:00:00'), b = new Date(hoje + 'T12:00:00');
    let mm = (b.getFullYear() - a.getFullYear()) * 12 + b.getMonth() - a.getMonth(); if (b.getDate() < a.getDate()) mm--;
    return { ...dados[p], ultima_visita: ultima[p], meses_sem_voltar: mm };
  }).sort((a, b) => (a.ultima_visita < b.ultima_visita ? -1 : 1));
  const convenios = Object.values(conv).map((c) => ({ ...c, receita: Math.round(c.receita * 100) / 100 })).sort((a, b) => b.receita - a.receita);
  const total = Object.keys(visitas).length, fieis = Object.values(visitas).filter((v) => v >= 2).length, atual = serie[serie.length - 1];
  return {
    periodo: nMeses, meses: serie, atual, fidelidade: { pacientes: total, com_retorno: fieis, taxa: pct(fieis, total) }, por_dia_semana: semana,
    por_hora: Object.keys(horas).map(Number).sort((a, b) => a - b).map((h) => ({ hora: h, total: horas[h] })),
    faltas_dia: faltasDia, faltas_prof: faltasProf, ocupacao: { geral: pct(uTot, dTot), profissionais: ocup },
    antecedencia: { media_dias: nAnt ? Math.round(somaAnt / nAnt * 10) / 10 : null, faixas: ant, total: nAnt },
    cancelamentos: { total: canTotal, marcadas: todas, taxa: pct(canTotal, todas) },
    receita: { total: Math.round(receita * 100) / 100, por_convenio: convenios }, inativos: { total: inativos.length, lista: inativos.slice(0, 100) },
    meta: meta ? { meta: +meta, realizado: atual.atendidas, falta: Math.max(0, meta - atual.atendidas), pct: pct(atual.atendidas, +meta) } : null
  };
}

// Nome da unidade de um profissional (ou null).
function unidNome(d, id) { const u = (d.unidades || []).find(x => x.id === +id); return u ? u.nome : null; }
// Limite do plano 'Clínica' (10 profissionais ativos): recusa com erro 403 como o servidor.
// Planos (mesmos limites do servidor): Consultório 2 profissionais/1 unidade; Clínica 10/3.
const PLANOS = { consultorio: { codigo: 'consultorio', rotulo: 'Consultório', max_profissionais: 2, max_unidades: 1, preco: 79 }, clinica: { codigo: 'clinica', rotulo: 'Clínica', max_profissionais: 10, max_unidades: 3, preco: 149 } };
const planoDe = (d) => PLANOS[d.plano] || PLANOS.clinica;
function limiteProf(d) { const pl = planoDe(d); if (d.profissionais.filter(p => p.ativo).length >= pl.max_profissionais) throw erro(`O plano ${pl.rotulo} permite até ${pl.max_profissionais} profissionais ativos.`, 403); }
// Faz o papel do servidor: recebe método, caminho e corpo e devolve a resposta.
async function mockRequest(method, fullPath, body) {
  // Carrega o banco falso.
  const d = dbLoad();
  // Separa o caminho dos parâmetros da URL.
  const [path, qs] = fullPath.split('?');
  // Converte os parâmetros em objeto.
  const q = Object.fromEntries(new URLSearchParams(qs || ''));
  // Descobre quem está logado pelo token.
  const user = d.usuarios.find(u => 'mock-' + u.id === sessionStorage.getItem('af_token'));
  // Exige login (e perfil), como no servidor.
  const exigir = (perfil) => { if (!user) throw erro('Faça login para continuar.', 401); if (perfil && user.perfil !== perfil) throw erro('Sem permissão.', 403); };
  // Auxiliares para buscar nomes.
  const nomeProf = (id) => (d.profissionais.find(p => p.id === id) || {}).nome;
  // Atalho que devolve o nome do tipo de consulta pelo id.
  const nomeTipo = (id) => (d.tipos.find(t => t.id === id) || {}).nome;
  // Guarda trechos capturados nos caminhos (ex.: o número do id).
  let m;

  // Login: confere e-mail e senha.
  if (method === 'POST' && path === '/auth/login') {
    // Limite de tentativas (igual ao servidor): 5 erros no mesmo e-mail bloqueiam por 15 minutos.
    d.tent = d.tent || {}; const t = d.tent[body.email] || { falhas: 0, ate: 0 };
    // Simula o bloqueio de login: após 5 erros, trava por 15 minutos.
    if (t.ate > Date.now()) throw erro('Muitas tentativas de login. Tente novamente em ' + Math.ceil((t.ate - Date.now()) / 60000) + ' minutos.', 429);
    // Procura o usuário.
    const u = d.usuarios.find(x => x.email === body.email && x.senha === body.senha);
    // Não achou: conta o erro e responde 401 (ou 429 se acabou de bloquear).
    if (!u) {
      t.falhas++; if (t.falhas >= 5) t.ate = Date.now() + 15 * 60000; d.tent[body.email] = t; dbSave(d);
      if (t.falhas >= 5) throw erro('Você errou a senha 5 vezes. Login bloqueado por 15 minutos.', 429);
      throw erro('E-mail ou senha incorretos. ' + (5 - t.falhas === 1 ? 'Resta 1 tentativa' : 'Restam ' + (5 - t.falhas) + ' tentativas') + ' antes do bloqueio.', 401);
    }
    // Senha correta: zera os erros.
    delete d.tent[body.email]; dbSave(d);
    // Aba escolhida no login: a conta precisa ser do tipo escolhido.
    if (body.tipo === 'paciente' && u.perfil !== 'paciente') throw erro('Esta conta é de uma clínica. Use a aba "Uso clínico".', 403);
    // Confere se o tipo de acesso escolhido combina com o perfil da conta.
    if (body.tipo === 'clinica' && u.perfil !== 'admin_clinica') throw erro('Esta conta é de paciente. Use a aba "Uso pessoal".', 403);
    // Devolve o token e os dados do usuário.
    return { token: 'mock-' + u.id, usuario: { id: u.id, nome: u.nome, perfil: u.perfil, trocar_senha: ['admin123', 'paciente123', 'clinica123'].includes(body.senha) } };
  }
  // Cadastro de paciente.
  if (method === 'POST' && path === '/auth/cadastro') {
    // Cadastro do paciente: exige aceite da política e e-mail ainda não usado.
    if (!body.aceite_lgpd) throw erro('É necessário aceitar a política de privacidade.');
    if (d.usuarios.some(x => x.email === body.email)) throw erro('Já existe uma conta com este e-mail.', 409);
    d.usuarios.push({ id: ++d.seq, nome: body.nome, email: body.email, senha: body.senha, telefone: body.telefone, perfil: 'paciente' });
    dbSave(d); return { ok: true };
  }
  // Cadastro de clínica (cria o administrador; a clínica de exemplo é a única que os pacientes enxergam).
  if (method === 'POST' && path === '/auth/cadastro-clinica') {
    // Cadastro da clínica: mesmas validações e cria o administrador.
    if (!PLANOS[body.plano]) throw erro('Escolha o plano: Consultório ou Clínica.');
    if (!body.aceite_lgpd) throw erro('É necessário aceitar a política de privacidade.');
    if (d.usuarios.some(x => x.email === body.email)) throw erro('Já existe uma conta com este e-mail.', 409);
    d.plano = body.plano;
    d.usuarios.push({ id: ++d.seq, nome: body.nome, email: body.email, senha: body.senha, perfil: 'admin_clinica', clinica: body.clinica });
    dbSave(d); return { ok: true };
  }
  // Clínicas disponíveis para o paciente (na API falsa são duas, só para testar o seletor; os dados são os mesmos).
  if (method === 'GET' && path === '/clinicas') { exigir(); return [{ id: 1, nome: 'Clínica Exemplo', endereco: 'Rua das Flores, 100' }, { id: 2, nome: 'Clínica Vida Saudável', endereco: 'Av. Brasil, 500' }]; }
  // Esqueci minha senha: resposta sempre igual.
  if (method === 'POST' && path === '/auth/esqueci-senha') return { ok: true, mensagem: 'Se este e-mail tiver cadastro, enviamos um link para redefinir a senha.' };
  // Redefinir senha com o código do link (na API falsa vale qualquer código de 64 caracteres).
  if (method === 'POST' && path === '/auth/redefinir-senha') {
    // Redefinição de senha simulada: valida o token e o tamanho da senha nova.
    if (!/^[a-f0-9]{64}$/.test(body.token || '')) throw erro('Link inválido ou vencido. Peça um novo em "Esqueci minha senha".', 400);
    if ((body.senha || '').length < 8) throw erro('A senha precisa ter pelo menos 8 caracteres.');
    return { ok: true };
  }
  // Alterar a própria senha.
  if (method === 'POST' && path === '/auth/alterar-senha') {
    // Alterar senha: confere a senha atual e grava a nova.
    exigir(); const me = d.usuarios.find(x => x.id === user.id);
    if (!me || me.senha !== body.senha_atual) throw erro('A senha atual está incorreta.', 403);
    if ((body.nova_senha || '').length < 8) throw erro('A senha precisa ter pelo menos 8 caracteres.');
    me.senha = body.nova_senha; dbSave(d); return { ok: true, token: 'mock-' + me.id };
  }
  // Lista de especialidades.
  if (method === 'GET' && path === '/especialidades') return d.especialidades;
  // Lista de tipos de consulta.
  if (method === 'GET' && path === '/tipos-consulta') return d.tipos;
  // Profissionais ativos e com expediente, com filtros.
  if (method === 'GET' && path === '/profissionais') {
    // Lista profissionais com filtro opcional por especialidade e tipo de consulta.
    exigir();
    return d.profissionais.filter(p => p.ativo && d.expedientes.some(e => e.profissional_id === p.id)       // RN20
      && (!q.especialidade_id || p.especialidade_id === +q.especialidade_id)
      && (!q.tipo_consulta_id || p.tipo_ids.includes(+q.tipo_consulta_id)))
      .map(p => ({ ...p, especialidade: d.especialidades.find(e => e.id === p.especialidade_id).nome, unidade: unidNome(d, p.unidade_id) }));
  }
  // Perfil público da clínica (sem login).
  if (method === 'GET' && (m = path.match(/^\/clinicas\/(\d+)\/perfil$/))) {
    return { id: +m[1], nome: 'Clínica Exemplo', endereco: 'Rua das Flores, 100', telefone: '(11) 3000-0000', descricao: d.descricao || null, unidades: d.unidades || [],
      profissionais: d.profissionais.filter(p => p.ativo && d.expedientes.some(e => e.profissional_id === p.id)).map(p => ({ nome: p.nome, especialidade: d.especialidades.find(e => e.id === p.especialidade_id).nome, unidade: unidNome(d, p.unidade_id) })) };
  }
  // Horários livres.
  if (method === 'GET' && path === '/horarios') { exigir(); return horariosLivres(d, +q.profissional_id, +q.tipo_consulta_id, q.data); }
  // Criar agendamento (confere de novo se o horário está livre).
  if (method === 'POST' && path === '/agendamentos') {
    // Agendar: só paciente; recusa se o horário já foi ocupado (erro 409).
    exigir('paciente');
    const tipo = d.tipos.find(t => t.id === body.tipo_consulta_id);
    const [data, hora] = body.inicio.split('T');
    // O convênio precisa ser um dos cadastrados pela clínica (ou Particular): o paciente escolhe, não escreve.
    let convenio = 'Particular', dias = 0;
    if (!ehParticular(body.convenio)) {
      const cv = convenios(d).find(c => c.ativo && c.nome.toLowerCase() === String(body.convenio).trim().toLowerCase());
      if (!cv) throw erro('Convênio não aceito por esta clínica. Escolha um da lista ou Particular.');
      convenio = cv.nome; dias = cv.dias_retorno;
    }
    if (!horariosLivres(d, body.profissional_id, body.tipo_consulta_id, data).includes(hora))   // RN21
      throw erro('Este horário acabou de ser ocupado. Escolha outro.', 409);
    // Retorno por convênio: o convênio só aceita de 30 em 30 dias (ou o intervalo cadastrado).
    if (tipo.eh_retorno && dias > 0) conferirRetorno(datasConvenio(d, user.id, convenio), data, dias, convenio);
    const fim = data + 'T' + hhmm(min(hora) + tipo.duracao_min);
    d.agendamentos.push({ id: ++d.seq, paciente_id: user.id, profissional_id: body.profissional_id, tipo_consulta_id: tipo.id, inicio: body.inicio, fim, status: 'agendado', convenio });
    dbSave(d); return { ok: true };
  }
  // Consultas do paciente.
  if (method === 'GET' && path === '/agendamentos/meus') {
    // Lista os agendamentos do paciente logado, do mais recente ao mais antigo.
    exigir('paciente');
    return d.agendamentos.filter(a => a.paciente_id === user.id).sort((a, b) => b.inicio.localeCompare(a.inicio))
      .map(a => ({ ...a, confirmado: !!a.confirmado_em, clinica_id: 1, clinica: 'Clínica Exemplo', profissional: nomeProf(a.profissional_id), tipo: nomeTipo(a.tipo_consulta_id) }));
  }
  // Cancelar consulta.
  if ((m = path.match(/^\/agendamentos\/(\d+)\/cancelar$/)) && method === 'PATCH') {
    // Cancelar: localiza o agendamento e muda o status.
    exigir(); const a = d.agendamentos.find(x => x.id === +m[1]);
    if (!a) throw erro('Agendamento não encontrado.', 404);
    a.status = 'cancelado'; dbSave(d); return { ok: true };                                      // RN14
  }
  // Agenda do dia da clínica.
  if (method === 'GET' && path === '/clinica/agenda') {
    // Agenda do dia da clínica, ordenada por horário.
    exigir('admin_clinica');
    return d.agendamentos.filter(a => a.inicio.startsWith(q.data)).sort((a, b) => a.inicio.localeCompare(b.inicio))
      .map(a => ({ ...a, profissional: nomeProf(a.profissional_id), tipo: nomeTipo(a.tipo_consulta_id), paciente: (d.usuarios.find(u => u.id === a.paciente_id) || {}).nome, telefone: (d.usuarios.find(u => u.id === a.paciente_id) || {}).telefone || '', confirmado: !!a.confirmado_em, lembrete_enviado: !!a.lembrete_em }));
  }
  // Agenda do mês da clínica (calendário do painel): mesmas linhas da agenda do dia.
  if (method === 'GET' && path === '/clinica/agenda-mes') {
    exigir('admin_clinica');
    if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(q.mes || '')) throw erro('Informe um mês válido (AAAA-MM).');
    return d.agendamentos.filter(a => a.inicio.startsWith(q.mes)).sort((a, b) => a.inicio.localeCompare(b.inicio))
      .map(a => ({ ...a, profissional: nomeProf(a.profissional_id), tipo: nomeTipo(a.tipo_consulta_id), paciente: (d.usuarios.find(u => u.id === a.paciente_id) || {}).nome, confirmado: !!a.confirmado_em }));
  }
  // Listar e criar profissionais.
  if (path === '/clinica/profissionais') {
    // Profissionais da clínica: listar (GET) e cadastrar (POST).
    exigir('admin_clinica');
    if (method === 'GET') return d.profissionais.map(p => ({ ...p, especialidade: d.especialidades.find(e => e.id === p.especialidade_id).nome, unidade: unidNome(d, p.unidade_id) }));
    if (method === 'POST') { limiteProf(d); if (body.unidade_id && !(d.unidades || []).some(u => u.id === +body.unidade_id)) throw erro('Unidade não encontrada.', 404); d.profissionais.push({ id: ++d.seq, ativo: 1, ...body, unidade_id: body.unidade_id || null }); dbSave(d); return { ok: true }; }
  }
  // Ativar ou desativar profissional.
  if ((m = path.match(/^\/clinica\/profissionais\/(\d+)$/)) && method === 'PATCH') {
    exigir('admin_clinica'); if (body.ativo) limiteProf(d); Object.assign(d.profissionais.find(p => p.id === +m[1]), body); dbSave(d); return { ok: true };
  }
  // Ligar um profissional a uma unidade.
  if ((m = path.match(/^\/clinica\/profissionais\/(\d+)\/unidade$/)) && method === 'PATCH') {
    exigir('admin_clinica'); if (body.unidade_id && !(d.unidades || []).some(u => u.id === +body.unidade_id)) throw erro('Unidade não encontrada.', 404);
    d.profissionais.find(p => p.id === +m[1]).unidade_id = body.unidade_id || null; dbSave(d); return { ok: true };
  }
  // Perfil e plano da clínica.
  if (path === '/clinica/perfil') {
    exigir('admin_clinica');
    if (method === 'PATCH') { d.descricao = String(body.descricao || '').slice(0, 300); dbSave(d); return { ok: true }; }
    return { clinica_id: 1, descricao: d.descricao || null, plano: planoDe(d), uso: { profissionais: d.profissionais.filter(p => p.ativo).length, unidades: (d.unidades || []).length } };
  }
  // Unidades da clínica (o plano 'Clínica' permite 3).
  if (path === '/clinica/unidades') {
    exigir('admin_clinica'); d.unidades = d.unidades || [];
    if (method === 'GET') return d.unidades;
    if (method === 'POST') { if (d.unidades.length >= planoDe(d).max_unidades) throw erro(`O plano ${planoDe(d).rotulo} permite até ${planoDe(d).max_unidades} unidade(s).`, 403); d.unidades.push({ id: ++d.seq, nome: body.nome, endereco: body.endereco || '' }); dbSave(d); return { ok: true }; }
  }
  // Convênios aceitos pela clínica: o paciente vê os ativos; a clínica cadastra e liga/desliga.
  if (method === 'GET' && path === '/convenios') { exigir(); return convenios(d).filter(c => c.ativo).map(c => ({ id: c.id, nome: c.nome, dias_retorno: c.dias_retorno, ativo: true })); }
  if (path === '/clinica/convenios') {
    exigir('admin_clinica');
    if (method === 'GET') return convenios(d).map(c => ({ ...c, ativo: !!c.ativo }));
    if (method === 'POST') {
      const nome = String(body.nome || '').trim(); const dias = body.dias_retorno === undefined || body.dias_retorno === '' ? 30 : Number(body.dias_retorno);
      if (nome.length < 2) throw erro('Informe o nome do convênio.');
      if (ehParticular(nome)) throw erro('"Particular" já existe para todos os pacientes. Cadastre só os convênios.');
      if (!Number.isInteger(dias) || dias < 0 || dias > 365) throw erro('O intervalo deve ficar entre 0 e 365 dias.');
      if (convenios(d).some(c => c.nome.toLowerCase() === nome.toLowerCase())) throw erro('Esse convênio já está cadastrado.', 409);
      d.convenios.push({ id: ++d.seq, nome, dias_retorno: dias, ativo: 1 }); dbSave(d); return { ok: true };
    }
  }
  if ((m = path.match(/^\/clinica\/convenios\/(\d+)$/)) && method === 'PATCH') {
    exigir('admin_clinica'); const c = convenios(d).find(x => x.id === +m[1]); if (!c) throw erro('Convênio não encontrado.', 404);
    if ('dias_retorno' in body) { const n = Number(body.dias_retorno); if (!Number.isInteger(n) || n < 0 || n > 365) throw erro('O intervalo deve ficar entre 0 e 365 dias.'); c.dias_retorno = n; }
    if ('ativo' in body) c.ativo = body.ativo ? 1 : 0;
    dbSave(d); return { ok: true };
  }
  // A partir de que dia um retorno pelo convênio é aceito (só ajuda a tela; quem decide é o agendamento).
  if (method === 'GET' && path === '/agendamentos/retorno') {
    exigir('paciente');
    if (ehParticular(q.convenio)) return { restrito: false, dias: 0, a_partir_de: null };
    const cv = convenios(d).find(c => c.ativo && c.nome.toLowerCase() === String(q.convenio).toLowerCase()); if (!cv) throw erro('Convênio não aceito por esta clínica.');
    const datas = datasConvenio(d, user.id, cv.nome);
    return { restrito: cv.dias_retorno > 0, dias: cv.dias_retorno, a_partir_de: datas.length && cv.dias_retorno > 0 ? somaDias(datas.sort().pop(), cv.dias_retorno) : null };
  }
  // Listar e criar tipos de consulta.
  if (path === '/clinica/tipos-consulta') {
    // Tipos de consulta da clínica: listar e cadastrar.
    exigir('admin_clinica');
    if (method === 'GET') return d.tipos;
    if (method === 'POST') { d.tipos.push({ id: ++d.seq, ...body }); dbSave(d); return { ok: true }; }
  }
  // Listar e criar expedientes.
  if (path === '/clinica/expedientes') {
    // Expedientes (horários de trabalho): listar e cadastrar.
    exigir('admin_clinica');
    if (method === 'GET') return d.expedientes.filter(e => e.profissional_id === +q.profissional_id).sort((a, b) => a.dia_semana - b.dia_semana || a.hora_inicio.localeCompare(b.hora_inicio));
    if (method === 'POST') { d.expedientes.push({ id: ++d.seq, ...body }); dbSave(d); return { ok: true }; }
  }
  // Remover expediente.
  if ((m = path.match(/^\/clinica\/expedientes\/(\d+)$/)) && method === 'DELETE') {
    // Remove um expediente pelo id.
    exigir('admin_clinica'); d.expedientes = d.expedientes.filter(e => e.id !== +m[1]); dbSave(d); return { ok: true };
  }
  // ===== ROTAS EXTRAS DA DEMONSTRAÇÃO (lista de espera, bloqueios, relatório, lembretes, presença e reagendar) =====
  // Nome do paciente e telefone (auxiliar).
  const pac = (id) => d.usuarios.find(u => u.id === id) || {};
  // Entrar na lista de espera.
  if (method === 'POST' && path === '/lista-espera') {
    // Lista de espera: o paciente entra na fila de um profissional e dia.
    exigir('paciente'); d.espera = d.espera || [];
    d.espera.push({ id: ++d.seq, paciente_id: user.id, profissional_id: body.profissional_id, tipo_consulta_id: body.tipo_consulta_id, data: body.data, status: 'aguardando' });
    dbSave(d); return { ok: true };
  }
  // Lista de espera do paciente.
  if (method === 'GET' && path === '/lista-espera') {
    // Lista de espera do próprio paciente.
    exigir('paciente');
    return (d.espera || []).filter(e => e.paciente_id === user.id).map(e => ({ ...e, clinica_id: 1, profissional: nomeProf(e.profissional_id), tipo: nomeTipo(e.tipo_consulta_id) }));
  }
  // Sair da lista de espera.
  if ((m = path.match(/^\/lista-espera\/(\d+)$/)) && method === 'DELETE') { exigir('paciente'); d.espera = (d.espera || []).filter(e => e.id !== +m[1]); dbSave(d); return { ok: true }; }
  // Lista de espera vista pela clínica.
  if (method === 'GET' && path === '/clinica/lista-espera') {
    // Lista de espera vista pela clínica, com nome e telefone do paciente.
    exigir('admin_clinica');
    return (d.espera || []).map(e => ({ ...e, paciente: pac(e.paciente_id).nome, telefone: pac(e.paciente_id).telefone || '', profissional: nomeProf(e.profissional_id), tipo: nomeTipo(e.tipo_consulta_id) }));
  }
  // Bloqueios: listar, criar e remover.
  if (method === 'GET' && path === '/clinica/bloqueios') {
    // Lista os bloqueios (períodos sem atendimento).
    exigir('admin_clinica');
    return (d.bloqueios || []).map(b => ({ ...b, profissional: b.profissional_id ? nomeProf(b.profissional_id) : 'Toda a clínica' }));
  }
  // Cria bloqueio: calcula início e fim, recusa período inválido e avisa sobre conflitos.
  if (method === 'POST' && path === '/clinica/bloqueios') {
    exigir('admin_clinica'); d.bloqueios = d.bloqueios || [];
    const fimDia = new Date((body.data_fim || body.data_inicio) + 'T12:00'); fimDia.setDate(fimDia.getDate() + 1);
    const inicio = body.data_inicio + 'T' + (body.hora_inicio || '00:00');
    const fim = body.hora_fim ? (body.data_fim || body.data_inicio) + 'T' + body.hora_fim : fimDia.toISOString().slice(0, 10) + 'T00:00';
    if (fim <= inicio) throw erro('O fim do bloqueio deve ser depois do início.', 400);
    d.bloqueios.push({ id: ++d.seq, profissional_id: body.profissional_id || null, inicio, fim, motivo: body.motivo || '' });
    const conflitos = d.agendamentos.filter(a => a.status === 'agendado' && (!body.profissional_id || a.profissional_id === body.profissional_id) && a.inicio < fim && a.fim > inicio).length;
    dbSave(d); return { ok: true, conflitos };
  }
  // Remove um bloqueio pelo id.
  if ((m = path.match(/^\/clinica\/bloqueios\/(\d+)$/)) && method === 'DELETE') { exigir('admin_clinica'); d.bloqueios = (d.bloqueios || []).filter(b => b.id !== +m[1]); dbSave(d); return { ok: true }; }
  // Presença: compareceu ou faltou.
  if ((m = path.match(/^\/clinica\/agendamentos\/(\d+)\/status$/)) && method === 'PATCH') {
    // Registrar presença: a clínica marca a consulta como concluída ou faltou.
    exigir('admin_clinica'); const a = d.agendamentos.find(x => x.id === +m[1]); if (!a) throw erro('Agendamento não encontrado.', 404);
    a.status = body.status; dbSave(d); return { ok: true };
  }
  // Reagendar (paciente ou clínica): confere o horário e move a consulta.
  if ((m = path.match(/^\/agendamentos\/(\d+)\/reagendar$/)) && method === 'PATCH') {
    // Reagendar: confere se o novo horário está livre e atualiza data e hora.
    exigir(); const a = d.agendamentos.find(x => x.id === +m[1]); if (!a) throw erro('Agendamento não encontrado.', 404);
    const tipo = d.tipos.find(t => t.id === a.tipo_consulta_id); const [data, hora] = body.inicio.split('T');
    // Retorno por convênio: o novo dia também respeita o intervalo (convênio antigo não cadastrado usa 30 dias).
    if (tipo.eh_retorno && !ehParticular(a.convenio)) { const cv = convenios(d).find(c => c.nome.toLowerCase() === String(a.convenio).toLowerCase()); conferirRetorno(datasConvenio(d, a.paciente_id, a.convenio, a.id), data, cv ? cv.dias_retorno : 30, a.convenio); }
    a.status = 'cancelado';   // libera o horário antigo para a conferência
    const livre = horariosLivres(d, a.profissional_id, a.tipo_consulta_id, data).includes(hora);
    if (!livre) { a.status = 'agendado'; throw erro('Este horário acabou de ser ocupado. Escolha outro.', 409); }
    a.status = 'agendado'; a.inicio = body.inicio; a.fim = data + 'T' + hhmm(min(hora) + tipo.duracao_min); a.confirmado_em = null; a.lembrete_em = null;
    dbSave(d); return { ok: true };
  }
  // Lembrete de uma consulta: na demonstração gera o link do WhatsApp com a mensagem pronta.
  if ((m = path.match(/^\/clinica\/agendamentos\/(\d+)\/lembrete$/)) && method === 'POST') {
    // Lembrete de um agendamento: grava o envio e monta a mensagem.
    exigir('admin_clinica'); const a = d.agendamentos.find(x => x.id === +m[1]); if (!a) throw erro('Agendamento não encontrado.', 404);
    a.lembrete_em = new Date().toISOString(); dbSave(d);
    const msg = `Olá, ${(pac(a.paciente_id).nome || '').split(' ')[0]}! Lembrete da sua consulta em ${a.inicio.slice(8, 10)}/${a.inicio.slice(5, 7)} às ${a.inicio.slice(11, 16)}. Confirme: ${location.origin}${location.pathname.replace(/pages\/.*$/, '')}pages/confirmar.html?t=mock-${a.id}`;
    return { modo: 'link', link: 'https://wa.me/55' + String(pac(a.paciente_id).telefone || '').replace(/\D/g, '') + '?text=' + encodeURIComponent(msg) };
  }
  // Enviar todos os lembretes pendentes do dia.
  if (method === 'POST' && path === '/clinica/lembretes/enviar') {
    // Lembretes do dia: marca todos os agendamentos do dia e conta os envios.
    exigir('admin_clinica'); let n = 0;
    d.agendamentos.filter(a => a.status === 'agendado' && a.inicio.startsWith(body.data) && !a.lembrete_em && !a.confirmado_em).forEach(a => { a.lembrete_em = new Date().toISOString(); n++; });
    dbSave(d); return { enviados: n, falhas: 0 };
  }
  // Página pública do link do lembrete: ver, confirmar e cancelar (o código na demonstração é 'mock-' + número da consulta).
  if ((m = path.match(/^\/lembretes\/mock-(\d+)(\/confirmar|\/cancelar)?$/))) {
    // Link do lembrete: o paciente confirma ou cancela sem fazer login.
    const a = d.agendamentos.find(x => x.id === +m[1]); if (!a) throw erro('Link inválido ou vencido.', 404);
    if (method === 'POST' && m[2] === '/confirmar') { a.confirmado_em = new Date().toISOString(); dbSave(d); return { ok: true }; }
    if (method === 'POST' && m[2] === '/cancelar') { a.status = 'cancelado'; dbSave(d); return { ok: true }; }
    return { paciente: (pac(a.paciente_id).nome || '').split(' ')[0], inicio: a.inicio, status: a.status, confirmado: !!a.confirmado_em, profissional: nomeProf(a.profissional_id), tipo: nomeTipo(a.tipo_consulta_id) };
  }
  // Indicadores completos (mesma regra do PHP, em Model/Indicadores.php), no período pedido em ?meses= (6, 12, 24 ou 60).
  if (method === 'GET' && path === '/clinica/indicadores') {
    // Só a clínica vê os indicadores.
    exigir('admin_clinica');
    // Período válido: 6, 12, 24 ou 60 (outro valor vira 6).
    const meses = [6, 12, 24, 60].includes(+q.meses) ? +q.meses : 6;
    // Consultas reais do mock (com canceladas e valor do tipo) + histórico de demonstração.
    const reais = d.agendamentos.map(a => { const t = d.tipos.find(x => x.id === a.tipo_consulta_id) || {}; const pr = d.profissionais.find(x => x.id === a.profissional_id) || {}; const pc = d.usuarios.find(x => x.id === a.paciente_id) || {};
      return { id: a.id, paciente_id: a.paciente_id, profissional_id: a.profissional_id, profissional: pr.nome || '', paciente: pc.nome || '', paciente_email: pc.email || '', paciente_telefone: pc.telefone || '', inicio: a.inicio.replace('T', ' '), fim: a.fim.replace('T', ' '), status: a.status, convenio: a.convenio || 'Particular', criado_em: a.criado_em || a.inicio.replace('T', ' '), valor: +t.valor || 0 }; });
    // Horários de trabalho com o nome do profissional (para a ocupação).
    const exp = d.expedientes.map(e => ({ ...e, profissional: (d.profissionais.find(p => p.id === e.profissional_id) || {}).nome || '' }));
    // Devolve o cálculo e avisa o front-end que há dados de demonstração.
    return { ...calcIndicadores(historicoDemo(d.profissionais, d.tipos).concat(reais), new Date(), meses, exp, d.meta), demo: true };
  }
  // Meta mensal de consultas da clínica (vazio ou 0 apaga).
  if (method === 'PATCH' && path === '/clinica/meta') { exigir('admin_clinica'); d.meta = +body.meta_mensal > 0 ? Math.round(+body.meta_mensal) : null; dbSave(d); return { ok: true }; }
  // Relatório do período: totais, por profissional e por dia.
  if (method === 'GET' && path === '/clinica/relatorio') {
    // Relatório: totais de atendidas, faltas, canceladas e futuras por período.
    exigir('admin_clinica');
    const agora = new Date().toISOString().slice(0, 16);
    const lista = d.agendamentos.filter(a => a.inicio.slice(0, 10) >= q.de && a.inicio.slice(0, 10) <= q.ate);
    // Função que conta cada tipo de situação em uma lista de agendamentos.
    const conta = (as) => {
      const faltas = as.filter(a => a.status === 'faltou').length, canceladas = as.filter(a => a.status === 'cancelado').length;
      const futuras = as.filter(a => a.status === 'agendado' && a.inicio > agora).length;
      const atendidas = as.filter(a => a.status === 'concluido' || (a.status === 'agendado' && a.inicio <= agora)).length;
      return { total: as.length, atendidas, faltas, canceladas, futuras, taxa_faltas: atendidas + faltas ? faltas / (atendidas + faltas) * 100 : null };
    };
    // Agrupa a contagem por profissional e por dia.
    const agrupa = (chave) => [...new Set(lista.map(chave))].sort().map(k => ({ k, ...conta(lista.filter(a => chave(a) === k)) }));
    return { totais: conta(lista), por_profissional: agrupa(a => a.profissional_id).map(l => ({ ...l, profissional: nomeProf(l.k) })), por_dia: agrupa(a => a.inicio.slice(0, 10)).map(l => ({ ...l, dia: l.k })) };
  }
  // Nenhuma rota serviu: erro 404. (Lembretes, bloqueios, lista de espera e relatórios não existem na API falsa.)
  throw erro('Rota não encontrada: ' + method + ' ' + path, 404);
}
