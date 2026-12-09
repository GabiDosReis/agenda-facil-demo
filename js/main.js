// LÓGICA DE TODAS AS TELAS. Cada página HTML tem <body data-page="nome">, e no final deste arquivo escolhemos a função certa para ela.
/* AgendaFácil: lógica das páginas. Cada página define <body data-page="nome"> */
// Atalho: $('#id') acha o primeiro elemento da página com aquele seletor CSS.
const $ = (s, r = document) => r.querySelector(s);
// Segurança: troca <, >, & e aspas por códigos HTML antes de pôr textos de usuários na tela (evita injeção de código, o XSS).
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
// Nomes dos dias da semana (índice 0 = domingo).
const DIAS = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];
// Texto e cor de cada situação da consulta.
const STATUS = { agendado: ['Agendado', ''], concluido: ['Concluído', 'ok'], cancelado: ['Cancelado', 'cancelado'], faltou: ['Faltou', 'cancelado'] };
// Devolve a data de amanhã no formato AAAA-MM-DD.
const amanha = () => { const d = new Date(Date.now() + 864e5); return new Date(d - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10); };
// Devolve a data de hoje no formato AAAA-MM-DD.
const hoje = () => new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10);
// Converte '2026-11-10' em '10/11/2026'.
const fmtDia = (d) => d.split('-').reverse().join('/');
// Monta o texto de um período de bloqueio (ex.: '10/11/2026 até 15/11/2026').
const fmtPeriodo = (b) => {
  // Início e fim da consulta; mostra o fim só como hora quando é no mesmo dia.
  const i = b.inicio, f = b.fim;
  // Início: só a data se o bloqueio começa à meia-noite; senão, data e hora.
  const ini = i.endsWith('T00:00') ? fmtDia(i.slice(0, 10)) : fmtData(i);
  let fim;
  // Fim à meia-noite significa 'dia inteiro': mostra o dia anterior.
  if (f.endsWith('T00:00')) { const d = new Date(f.slice(0, 10) + 'T12:00'); d.setDate(d.getDate() - 1); fim = fmtDia(d.toISOString().slice(0, 10)); }
  else fim = fmtData(f);
  // Se começa e termina no mesmo dia, mostra uma vez só.
  return ini === fim ? ini : `${ini} até ${fim}`;
};
// Converte '2026-11-10T08:40' em '10/11/2026 às 08:40'.
const fmtData = (iso) => { const [d, h] = iso.split('T'); const [y, m, dd] = d.split('-'); return `${dd}/${m}/${y} às ${h.slice(0, 5)}`; };
// Cria a etiqueta colorida com a situação da consulta.
const badge = (st) => `<span class="badge ${STATUS[st][1]}">${STATUS[st][0]}</span>`;

// Guarda o temporizador da mensagem flutuante.
let tAviso;
// Mostra uma mensagem flutuante por 4 segundos.
function aviso(msg) {
  // Se a página não tem o quadro de aviso, usa alert.
  const el = $('#aviso'); if (!el) return alert(msg);
  // Escreve a mensagem e mostra o quadro.
  el.textContent = msg; el.style.display = 'block';
  // Esconde o quadro depois de 4 segundos.
  clearTimeout(tAviso); tAviso = setTimeout(() => (el.style.display = 'none'), 4000);
}
// Protege a tela: se não há login (ou o perfil é outro), redireciona.
function exigirLogin(perfil) {
  // Pega o usuário guardado no navegador.
  const u = usuarioLogado();
  // Sem login: vai para a tela de login.
  if (!u) { location.href = base() + 'pages/login.html'; return null; }
  // Perfil errado: vai para a tela do seu perfil.
  if (perfil && u.perfil !== perfil) { location.href = base() + (u.perfil === 'admin_clinica' ? 'pages/painel.html' : 'pages/agendar.html'); return null; }
  // Devolve o usuário.
  return u;
}
// Desenha a barra do topo conforme quem está logado.
// ===== TEMA CLARO/ESCURO, LOGO E NOME =====
// Nome do produto exibido na barra do topo e no rodapé (mude aqui para trocar o nome no site inteiro).
const NOME_PRODUTO = 'AgendaFácil';
// Desenho (SVG) do logo: um calendário com um 'certo' dentro.
const LOGO_SVG = `<img src="${base()}img/logo-icone-branco.png" alt="" width="28" height="26">`;
// Desenhos da lua (ativar escuro) e do sol (voltar ao claro).
const ICONE_LUA = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/></svg>';
// Ícone do tema (sol) em SVG, usado no botão de alternar tema.
const ICONE_SOL = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>';
// Lê a escolha salva (ou, se não houver, a preferência do aparelho) e devolve 'claro' ou 'escuro'.
function temaAtual() {
  // Lê o tema salvo no navegador; se não houver, segue a preferência do sistema.
  try { const t = localStorage.getItem('af_tema'); if (t) return t; } catch (e) {}
  return window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches ? 'escuro' : 'claro';
}
// Aplica o tema: escreve data-tema na tag <html> (o CSS troca as cores a partir disso).
function aplicarTema(t, suave) {
  const h = document.documentElement;
  // Troca clicada pelo usuário: liga por meio segundo as transições de cor para tudo mudar junto, sem 'degraus'.
  if (suave && h.getAttribute('data-tema') !== t) { h.classList.add('troca-tema'); clearTimeout(aplicarTema.fim); aplicarTema.fim = setTimeout(() => h.classList.remove('troca-tema'), 550); }
  h.setAttribute('data-tema', t);
  // A barra do navegador/app acompanha o tema.
  const m = document.querySelector('meta[name=theme-color]'); if (m) m.setAttribute('content', t === 'escuro' ? '#14223A' : '#1D5FCC');
}
// Aplica o tema logo ao carregar o script, antes de a página aparecer (evita piscar branco).
aplicarTema(temaAtual());

// ===== MÁSCARAS DOS CAMPOS (CPF, CNPJ e telefone) =====
// Formata os dígitos digitados conforme o molde (cada # é um dígito).
function formatar(valor, molde) {
  // Aplica um molde (ex.: ###.###.###-##) aos dígitos digitados.
  const d = valor.replace(/\D/g, ''); let r = '', i = 0;
  for (const c of molde) { if (i >= d.length) break; if (c === '#') r += d[i++]; else r += c; }
  return r;
}
// Telefone: (00) 0000-0000 com 10 dígitos ou (00) 00000-0000 com 11.
function formatarTel(v) { const d = v.replace(/\D/g, '').slice(0, 11); return formatar(d, d.length > 10 ? '(##) #####-####' : '(##) ####-####'); }
// Liga as máscaras nos campos que existirem na página.
function ativarMascaras() {
  // Regras de máscara por campo (CPF, CNPJ, telefone, CEP etc.), aplicadas enquanto a pessoa digita.
  const regras = { cpf: (v) => formatar(v.slice(0, 14), '###.###.###-##'), cnpj: (v) => formatar(v.slice(0, 18), '##.###.###/####-##'), tel: formatarTel, telc: formatarTel };
  Object.keys(regras).forEach((id) => {
    const el = document.getElementById(id); if (!el) return;
    el.setAttribute('inputmode', 'numeric'); if (id.startsWith('tel')) el.setAttribute('placeholder', '(00) 00000-0000');
    el.addEventListener('input', () => { el.value = regras[id](el.value); });
  });
}

// Monta o topo do site: menu de computador, gaveta lateral e barra inferior do celular.
function renderTopo() {
  // Usuário e prefixos dos links.
  const u = usuarioLogado(), b = base(), p = b + 'pages/';
  // Links do menu comuns a todos.
  let menu = `<a class="link" href="${b}index.html">Início</a><a class="link" href="${p}recursos.html">Recursos</a>`;
  // Visitante e paciente veem 'Para clínicas'; só o visitante vê também 'Para pacientes' (páginas de apresentação do produto).
  if (!u || u.perfil !== 'admin_clinica') menu += `<a class="link" href="${p}para-clinicas.html">Para clínicas</a>`;
  if (!u) menu += `<a class="link" href="${p}para-pacientes.html">Para pacientes</a>`;
  // Botões da direita para quem não está logado (Entrar e Criar conta).
  let acoes = `<a class="link" href="${p}acesso.html?acao=entrar">Entrar</a><a class="btn peq pilula" href="${p}acesso.html?acao=criar">Criar conta</a>`;
  // Paciente: acrescenta Agendar e Meus agendamentos, e troca os botões pelo Sair.
  // Quem está logado também vê o atalho 'Alterar senha'.
  const alterar = u ? `<a class="link" href="${p}alterar-senha.html">Alterar senha</a>` : '';
  // Links do menu mudam conforme o perfil de quem está logado (paciente ou clínica).
  if (u && u.perfil === 'paciente') { menu += `<a class="link" href="${p}agendar.html">Agendar</a><a class="link" href="${p}meus-agendamentos.html">Meus agendamentos</a>`; acoes = '<button class="btn sec peq pilula" id="sair">Sair</button>'; }
  // Administrador: acrescenta o Painel da clínica e o botão Sair.
  if (u && u.perfil === 'admin_clinica') { menu += `<a class="link" href="${p}painel.html">Painel da clínica</a>`; acoes = '<button class="btn sec peq pilula" id="sair">Sair</button>'; }
  // Acrescenta 'Alterar senha' ao menu de quem está logado.
  menu += alterar;
  // ===== VERSÃO CELULAR: botão de menu, menu lateral (gaveta) e barra de atalhos embaixo =====
  // Desenhos pequenos (SVG) usados na gaveta e na barra de baixo.
  const ic = (d) => `<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
  // Conjunto de ícones SVG usados no menu e na barra inferior.
  const I = {
    casa: ic('<path d="M3 11l9-8 9 8"/><path d="M5 10v10h14V10"/>'), recursos: ic('<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>'),
    entrar: ic('<path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4"/><path d="M10 17l5-5-5-5M15 12H3"/>'), criar: ic('<circle cx="9" cy="8" r="4"/><path d="M2 21c0-4 3-6 7-6s7 2 7 6M19 8v6M16 11h6"/>'),
    agendar: ic('<rect x="3" y="4.5" width="18" height="16.5" rx="3"/><path d="M3 9.5h18M8 2.5v4M16 2.5v4"/>'), meus: ic('<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>'),
    painel: ic('<rect x="3" y="3" width="8" height="10" rx="1.5"/><rect x="13" y="3" width="8" height="6" rx="1.5"/><rect x="13" y="11" width="8" height="10" rx="1.5"/><rect x="3" y="15" width="8" height="6" rx="1.5"/>'), senha: ic('<circle cx="8" cy="15" r="4"/><path d="M11 12l9-9M16 7l3 3"/>'),
    fechar: ic('<path d="M5 5l14 14M19 5L5 19"/>'), menu: ic('<path d="M4 6h16M4 12h16M4 18h16"/>')
  };
  // Links da gaveta: os mesmos do menu do PC (a classe 'link' vira 'gaveta-link').
  const linksGaveta = menu.replace(/class="link"/g, 'class="gaveta-link"');
  // Botões da gaveta: Entrar e Criar conta (visitante) ou Sair (logado).
  const acoesGaveta = u ? '<button type="button" class="btn sec pilula" data-sair>Sair</button>'
    // Botões de entrar e criar conta quando não há ninguém logado.
    : `<a class="btn pilula" href="${p}acesso.html?acao=criar">Criar conta</a><a class="btn sec pilula" href="${p}acesso.html?acao=entrar">Entrar</a>`;
  // Atalhos da barra de baixo (os destinos principais de cada tipo de pessoa).
  const item = (href, icone, texto) => `<a class="baixo-item" href="${href}">${icone}<span>${texto}</span></a>`;
  // Monta os atalhos da barra inferior conforme o perfil.
  let baixo = item(b + 'index.html', I.casa, 'Início');
  if (!u) baixo += item(p + 'recursos.html', I.recursos, 'Recursos') + item(p + 'acesso.html?acao=entrar', I.entrar, 'Entrar') + item(p + 'acesso.html?acao=criar', I.criar, 'Criar conta');
  else if (u.perfil === 'paciente') baixo += item(p + 'agendar.html', I.agendar, 'Agendar') + item(p + 'meus-agendamentos.html', I.meus, 'Meus') + item(p + 'alterar-senha.html', I.senha, 'Senha');
  else baixo += item(p + 'painel.html', I.painel, 'Painel') + item(p + 'alterar-senha.html', I.senha, 'Senha');
  // Escreve a barra no elemento #topo (PC) e, junto, o botão de menu, a gaveta, o fundo escuro e a barra de baixo (celular).
  $('#topo').innerHTML = `<nav aria-label="Principal"><a class="marca" href="${b}index.html">${LOGO_SVG}${NOME_PRODUTO}</a><div class="menu">${menu}</div>${u ? '<div class="sino-box" id="sinoBox"></div>' : ''}<div class="acoes"><button type="button" class="tema" id="tema"></button>${acoes}</div><button type="button" class="btn-menu" id="btnMenu" aria-label="Abrir menu" aria-expanded="false" aria-controls="gaveta">${I.menu}</button></nav>`
    // Junta tudo no #topo: cabeçalho, véu escuro, gaveta lateral e barra inferior.
    + `<div class="veu" id="veu"></div><aside class="gaveta" id="gaveta" aria-label="Menu lateral"><div class="gaveta-topo"><a class="marca" href="${b}index.html">${LOGO_SVG}${NOME_PRODUTO}</a><button type="button" class="gaveta-fechar" id="gavetaFechar" aria-label="Fechar menu">${I.fechar}</button></div><div class="gaveta-links" role="navigation" aria-label="Menu">${linksGaveta}</div><div class="gaveta-acoes">${acoesGaveta}</div><button type="button" class="gaveta-tema" id="temaG"></button></aside>`
    + `<div class="barra-baixo" role="navigation" aria-label="Atalhos">${baixo}</div>`;
  // Botões de tema (o do topo, no PC, e o da gaveta, no celular): mostram lua ou sol e alternam ao clicar, salvando a escolha.
  const bt = $('#tema'), bg = $('#temaG');
  // Tema escuro/claro: troca o ícone, grava a escolha e aplica no atributo data-tema.
  const pintar = () => { const e = temaAtual() === 'escuro'; bt.innerHTML = e ? ICONE_SOL : ICONE_LUA; bt.title = e ? 'Usar tema claro' : 'Usar tema escuro'; bt.setAttribute('aria-label', bt.title); bg.innerHTML = (e ? ICONE_SOL : ICONE_LUA) + `<span>${e ? 'Usar tema claro' : 'Usar tema escuro'}</span>`; };
  const alternar = () => { const n = temaAtual() === 'escuro' ? 'claro' : 'escuro'; try { localStorage.setItem('af_tema', n); } catch (e) {} aplicarTema(n, true); pintar(); };
  bt.onclick = alternar; bg.onclick = alternar;
  pintar();
  // Gaveta: abre pelo botão de menu; fecha no X, no fundo escuro, na tecla Esc, ao tocar num link ou ao voltar para tela grande.
  const gav = $('#gaveta'), veu = $('#veu'), bm = $('#btnMenu');
  // Abre e fecha a gaveta lateral (menu do celular).
  const abrirGaveta = () => { gav.classList.add('aberta'); veu.classList.add('aberta'); bm.setAttribute('aria-expanded', 'true'); document.body.classList.add('sem-rolagem'); $('#gavetaFechar').focus(); };
  const fecharGaveta = () => { if (!gav.classList.contains('aberta')) return; gav.classList.remove('aberta'); veu.classList.remove('aberta'); bm.setAttribute('aria-expanded', 'false'); document.body.classList.remove('sem-rolagem'); bm.focus(); };
  // Liga os cliques: botão do menu, véu escuro e botão de fechar.
  bm.onclick = abrirGaveta; veu.onclick = fecharGaveta; $('#gavetaFechar').onclick = fecharGaveta;
  gav.querySelectorAll('a').forEach((a) => a.addEventListener('click', () => { gav.classList.remove('aberta'); veu.classList.remove('aberta'); document.body.classList.remove('sem-rolagem'); }));
  // Esc e o aumento da tela também fecham a gaveta.
  document.addEventListener('keydown', (ev) => { if (ev.key === 'Escape') fecharGaveta(); });
  window.addEventListener('resize', () => { if (window.innerWidth > 700) fecharGaveta(); });
  // Faixa de aviso: aparece quando a pessoa entrou com uma senha de exemplo (conhecida por todos).
  const antigo = document.getElementById('avisoSenha'); if (antigo) antigo.remove();
  // Se a conta usa senha de exemplo, mostra uma faixa pedindo a troca de senha.
  if (u && u.trocar_senha && location.pathname.indexOf('alterar-senha') < 0) {
    const faixa = document.createElement('div'); faixa.id = 'avisoSenha'; faixa.className = 'faixa-aviso'; faixa.setAttribute('role', 'alert');
    faixa.innerHTML = `Você está usando uma senha de exemplo, que é pública. <a href="${p}alterar-senha.html">Troque agora</a>.`;
    $('#topo').insertAdjacentElement('afterend', faixa);
  }
  // Marca o link da página atual.
  document.querySelectorAll('.topo a.link').forEach((a) => { if (a.pathname === location.pathname) a.setAttribute('aria-current', 'page'); });
  // Gaveta e barra de baixo: marca a página atual (compara também o ?acao= da tela de acesso).
  document.querySelectorAll('.topo a.gaveta-link, .topo a.baixo-item').forEach((a) => { if (a.pathname === location.pathname && a.search === location.search) a.setAttribute('aria-current', 'page'); });
  // Liga o botão Sair (do topo no PC e da gaveta no celular), se existirem.
  document.querySelectorAll('#sair, [data-sair]').forEach((s) => { s.onclick = () => sair(); });
}
// Desenha o rodapé em todas as páginas.
function renderRodape() {
  // Prefixos dos links e criação do elemento <footer>.
  const b = base(), p = b + 'pages/', el = document.createElement('footer');
  // Aplica o estilo do rodapé.
  el.className = 'rodape';
  // Conteúdo do rodapé.
  el.innerHTML = `<div>${NOME_PRODUTO} · Projeto Integrador</div><nav class="pilulas" aria-label="Rodapé"><a href="${b}index.html">Início</a><a href="${p}recursos.html">Recursos</a><a href="${p}para-clinicas.html">Para clínicas</a><a href="${p}para-pacientes.html">Para pacientes</a><a href="${p}privacidade.html">Privacidade</a></nav>`;
  // Insere o rodapé no fim da página.
  document.body.insertBefore(el, $('#aviso'));
}
// Envolve uma função para mostrar na tela qualquer erro que ela lançar (em vez de falhar em silêncio).
const seguro = (fn) => async (...a) => { try { await fn(...a); } catch (e) { aviso(e.message); } };

/* ---------- Login ---------- */
// TELA DE LOGIN: o usuário escolhe uma aba, 'Uso pessoal' (paciente) ou 'Uso clínico' (clínica).
// TELA DE ESCOLHA DE ACESSO: dois cartões grandes (paciente ou consultório). O endereço traz ?acao=entrar ou ?acao=criar.
function pgAcesso() {
  // Lê a ação pedida (padrão: entrar).
  const criar = new URLSearchParams(location.search).get('acao') === 'criar';
  // Ajusta os textos conforme a ação.
  $('#tituloAcesso').textContent = criar ? 'Criar conta: quem é você?' : 'Entrar: quem é você?';
  // Texto da tela de acesso muda entre "criar conta" e "entrar".
  $('#subAcesso').textContent = criar ? 'Escolha o tipo de conta que você quer criar.' : 'Escolha o tipo de conta que você já tem.';
  // Aponta cada cartão para a tela certa: criar conta (cadastro) ou entrar (login).
  $('#cartaoPaciente').href = criar ? 'cadastro.html' : 'login.html';
  $('#cartaoClinica').href = criar ? 'cadastro-clinica.html' : 'login.html?tipo=clinica';
  // Texto dos botões dos cartões.
  $('#botPaciente').textContent = criar ? 'Criar conta de paciente' : 'Entrar como paciente';
  $('#botClinica').textContent = criar ? 'Cadastrar meu consultório' : 'Entrar como consultório';
}
// TELA 'ESQUECI MINHA SENHA': pede o link de redefinição por e-mail (a resposta é sempre a mesma, por segurança).
function pgEsqueci() {
  // Esqueci a senha: envia o e-mail para a API e mostra sempre a mesma mensagem (não revela se o e-mail existe).
  $('#form').onsubmit = seguro(async (ev) => {
    ev.preventDefault(); $('#erro').textContent = ''; $('#ok').textContent = '';
    const email = $('#email').value.trim();
    if (!email) { $('#erro').textContent = 'Informe o e-mail da conta.'; return; }
    try {
      const r = await api.post('/auth/esqueci-senha', { email });
      $('#ok').textContent = r.mensagem || 'Se este e-mail tiver cadastro, enviamos um link para redefinir a senha.';
    } catch (e) { $('#erro').textContent = e.message; }
  });
}
// TELA 'CRIAR NOVA SENHA': abre pelo link do e-mail (?token=...) e grava a senha nova.
function pgRedefinir() {
  // Código do link.
  const token = new URLSearchParams(location.search).get('token') || '';
  // Redefinir senha: confere se o token do link tem o formato correto (64 caracteres hexadecimais).
  if (!/^[a-f0-9]{64}$/.test(token)) { $('#form').innerHTML = '<p class="erro">Link inválido. Peça um novo em <a href="esqueci-senha.html">Esqueci minha senha</a>.</p>'; return; }
  // Valida a senha nova (mínimo 8 e confirmação igual) e envia para a API.
  $('#form').onsubmit = seguro(async (ev) => {
    ev.preventDefault(); $('#erro').textContent = '';
    const senha = $('#senha').value;
    if (senha.length < 8) { $('#erro').textContent = 'A senha precisa ter pelo menos 8 caracteres.'; return; }
    if (senha !== $('#senha2').value) { $('#erro').textContent = 'As senhas não são iguais.'; return; }
    try {
      await api.post('/auth/redefinir-senha', { token, senha });
      aviso('Senha alterada! Entre com a senha nova.'); setTimeout(() => (location.href = 'acesso.html?acao=entrar'), 1200);
    } catch (e) { $('#erro').textContent = e.message; }
  });
}
// TELA 'ALTERAR SENHA': quem está logado troca a própria senha.
function pgAlterarSenha() {
  // Precisa estar logado (paciente ou clínica).
  if (!exigirLogin()) return;
  // Alterar senha: valida a nova senha e envia com a senha atual.
  $('#form').onsubmit = seguro(async (ev) => {
    ev.preventDefault(); $('#erro').textContent = '';
    const nova = $('#senha').value;
    if (nova.length < 8) { $('#erro').textContent = 'A nova senha precisa ter pelo menos 8 caracteres.'; return; }
    if (nova !== $('#senha2').value) { $('#erro').textContent = 'As senhas novas não são iguais.'; return; }
    try {
      const r = await api.post('/auth/alterar-senha', { senha_atual: $('#atual').value, nova_senha: nova });
      // O servidor encerra os outros logins e devolve um token novo para este.
      sessionStorage.setItem('af_token', r.token);
      // Já trocou: remove o aviso de 'senha de exemplo'.
      const u = usuarioLogado(); if (u) { u.trocar_senha = false; sessionStorage.setItem('af_user', JSON.stringify(u)); }
      aviso('Senha alterada!'); setTimeout(() => (location.href = u && u.perfil === 'admin_clinica' ? 'painel.html' : 'agendar.html'), 1000);
    } catch (e) { $('#erro').textContent = e.message; }
  });
}
// Login: ajusta textos conforme o tipo de acesso (paciente ou clínica).
function pgLogin() {
  // Parâmetros da URL (?tipo=clinica abre já na aba da clínica; ?novo=1 vem depois de criar a conta).
  const q = new URLSearchParams(location.search);
  // Aba atual: 'paciente' (padrão) ou 'clinica'.
  let tipo = q.get('tipo') === 'clinica' ? 'clinica' : 'paciente';
  // Textos de cada aba.
  const textos = {
    paciente: { h1: 'Bem-vindo de volta', sub: 'Entre para agendar e acompanhar suas consultas.',
      link: 'Novo por aqui? <a href="cadastro.html">Criar conta</a>', dica: '' },
    clinica: { h1: 'Acesso da clínica', sub: 'Entre para gerenciar agenda, profissionais e lembretes.',
      link: 'Sua clínica ainda não tem conta? <a href="cadastro-clinica.html">Cadastrar clínica</a>', dica: '' },
  };
  // Troca a aba: destaca o botão escolhido e atualiza títulos, link de cadastro e dica.
  function aplicar(t) {
    tipo = t;
    // Marca qual aba está selecionada (leitores de tela e visual).
    document.querySelectorAll('#tabPaciente,#tabClinica').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.tipo === t)));
    // Atualiza os textos da tela.
    $('#tituloLogin').textContent = textos[t].h1; $('#subLogin').textContent = textos[t].sub;
    $('#linkCadastro').innerHTML = textos[t].link; $('#dicaLogin').textContent = textos[t].dica;
    // Limpa mensagens antigas e mantém a escolha no endereço (se recarregar a página, continua na mesma aba).
    $('#erro').textContent = '';
    history.replaceState(null, '', t === 'clinica' ? '?tipo=clinica' : location.pathname);
  }
  // Clique nas abas.
  document.querySelectorAll('#tabPaciente,#tabClinica').forEach((b) => { b.onclick = () => aplicar(b.dataset.tipo); });
  // Aviso depois de criar a conta (paciente ou clínica).
  if (q.get('novo')) $('#info').textContent = tipo === 'clinica' ? 'Clínica cadastrada! Entre com o e-mail e a senha do responsável.' : 'Conta criada! Entre com seu e-mail e senha.';
  // Abre já na aba certa.
  aplicar(tipo);
  // Quando o formulário é enviado...
  $('#form').onsubmit = async (ev) => {
    // ...impede o envio normal da página e limpa o erro.
    ev.preventDefault(); $('#erro').textContent = '';
    // Tenta entrar.
    try {
      // Envia e-mail, senha e a aba escolhida ao servidor (ele recusa se a conta for do outro tipo).
      const r = await api.post('/auth/login', { email: $('#email').value.trim(), senha: $('#senha').value, tipo });
      // Guarda token e dados do usuário no navegador.
      sessionStorage.setItem('af_token', r.token); sessionStorage.setItem('af_user', JSON.stringify(r.usuario));
      // Vai para o painel (administrador) ou para agendar (paciente).
      location.href = r.usuario.perfil === 'admin_clinica' ? 'painel.html' : 'agendar.html';
    // Se der erro (senha errada, aba errada...), mostra a mensagem.
    } catch (e) { $('#erro').textContent = e.message; }
  };
}
/* ---------- Cadastro ---------- */
// TELA DE CADASTRO do paciente.
function pgCadastro() {
  // Quando o formulário é enviado...
  $('#form').onsubmit = async (ev) => {
    // ...impede o envio normal e limpa o erro.
    ev.preventDefault(); const erro = $('#erro'); erro.textContent = '';
    // Valida: o plano precisa estar escolhido.
    const plano = document.querySelector('input[name=plano]:checked'); if (!plano) { document.querySelector('.planos-escolha').scrollIntoView({ block: 'center' }); return (erro.textContent = 'Escolha o plano: Consultório ou Clínica.'); }
    // Valida: senha com no mínimo 8 caracteres.
    if ($('#senha').value.length < 8) return (erro.textContent = 'A senha precisa ter pelo menos 8 caracteres.');
    // Valida: as duas senhas iguais.
    if ($('#senha').value !== $('#senha2').value) return (erro.textContent = 'As senhas não conferem.');
    // Valida: aceite da política de privacidade.
    if (!$('#lgpd').checked) return (erro.textContent = 'Aceite a política de privacidade para continuar.');
    // Tenta criar a conta.
    try {
      // Envia os dados ao servidor.
      await api.post('/auth/cadastro', { nome: $('#nome').value.trim(), telefone: $('#tel').value.trim(), email: $('#email').value.trim(), senha: $('#senha').value, aceite_lgpd: true });
      // Vai para o login com aviso de conta criada.
      location.href = 'login.html?novo=1';
    // Mostra a mensagem de erro.
    } catch (e) { erro.textContent = e.message; }
  };
}
/* ---------- Cadastro de clínica ---------- */
// TELA DE CADASTRO da clínica (cria a clínica e o administrador que usará o painel).
function pgCadastroClinica() {
  // Plano que veio escolhido da página de planos (?plano=consultorio ou ?plano=clinica).
  const pre = new URLSearchParams(location.search).get('plano'), marcado = pre && document.querySelector(`input[name=plano][value="${pre}"]`); if (marcado) marcado.checked = true;
  // Quando o formulário é enviado...
  $('#form').onsubmit = async (ev) => {
    // ...impede o envio normal e limpa o erro.
    ev.preventDefault(); const erro = $('#erro'); erro.textContent = '';
    // Valida: o plano precisa estar escolhido.
    const plano = document.querySelector('input[name=plano]:checked');
    if (!plano) { document.querySelector('.planos-escolha').scrollIntoView({ block: 'center' }); return (erro.textContent = 'Escolha o plano: Consultório ou Clínica.'); }
    // Valida: senha com no mínimo 8 caracteres.
    if ($('#senha').value.length < 8) return (erro.textContent = 'A senha precisa ter pelo menos 8 caracteres.');
    // Valida: as duas senhas iguais.
    if ($('#senha').value !== $('#senha2').value) return (erro.textContent = 'As senhas não conferem.');
    // Valida: aceite da política de privacidade.
    if (!$('#lgpd').checked) return (erro.textContent = 'Aceite a política de privacidade para continuar.');
    // Tenta criar a clínica.
    try {
      // Envia os dados ao servidor (o CNPJ e os demais campos são validados lá também).
      await api.post('/auth/cadastro-clinica', { plano: plano.value, clinica: $('#clinica').value.trim(), cnpj: $('#cnpj').value.trim(), telefone: $('#telc').value.trim(), endereco: $('#endereco').value.trim(),
        // Dados do cadastro do paciente enviados à API.
        nome: $('#nome').value.trim(), email: $('#email').value.trim(), senha: $('#senha').value, aceite_lgpd: true });
      // Vai para o login da clínica com aviso de sucesso.
      location.href = 'login.html?tipo=clinica&novo=1';
    // Mostra a mensagem de erro.
    } catch (e) { erro.textContent = e.message; }
  };
}
/* ---------- Agendar ---------- */
// TELA DE AGENDAR (e de REAGENDAR, quando a URL tem ?reagendar=número).
async function pgAgendar() {
  // Só paciente logado.
  if (!exigirLogin('paciente')) return;
  // Lê os parâmetros da URL.
  const q = new URLSearchParams(location.search);
  // Se existir, estamos reagendando uma consulta.
  const reagId = q.get('reagendar');
  // Busca clínicas e especialidades (e, ao reagendar, as consultas do paciente) ao mesmo tempo.
  const [clinicas, esps, minhas] = await Promise.all([api.get('/clinicas'), api.get('/especialidades'), reagId ? api.get('/agendamentos/meus') : Promise.resolve([])]);
  // Consulta que está sendo reagendada (null = agendamento novo).
  let alvo = null;   // consulta que está sendo reagendada
  // Modo reagendar:
  if (reagId) {
    // Procura a consulta entre as do paciente.
    alvo = minhas.find((a) => String(a.id) === reagId && a.status === 'agendado');
    // Não achou: avisa e volta.
    if (!alvo) { aviso('Consulta não encontrada.'); setTimeout(() => (location.href = 'meus-agendamentos.html'), 1200); return; }
    // Ajusta títulos e botão.
    $('#tituloAg').textContent = 'Reagendar consulta';
    // Texto do botão de confirmar.
    $('#confirmar').textContent = 'Confirmar novo horário';
    // Esconde o convênio (não muda no reagendamento).
    $('#convenio').hidden = true; $('label[for=convenio]').hidden = true;
    // Trava especialidade e profissional (continuam os mesmos).
    $('#esp').disabled = true; $('#prof').disabled = true;
  }
  // Clínica inicial: a da consulta (reagendando), a da URL, a última escolhida ou a primeira da lista.
  let clinicaId = alvo ? +alvo.clinica_id : (+q.get('clinica') || +sessionStorage.getItem('af_clinica') || 0);
  // Escolhe a clínica: a da URL, a anterior ou a primeira da lista.
  if (!alvo && !clinicas.some((c) => c.id === clinicaId)) clinicaId = clinicas.length ? clinicas[0].id : 0;
  // Nenhuma clínica com horários: avisa e para.
  if (!clinicaId) { document.querySelector('main .card').innerHTML = '<p class="msg">Ainda não há clínicas com horários disponíveis. Volte mais tarde.</p>'; return; }
  // Seletor de clínica: só aparece se houver mais de uma e não for reagendamento (a consulta continua na mesma clínica).
  const listaClin = clinicas.some((c) => c.id === clinicaId) ? clinicas : clinicas.concat([{ id: clinicaId, nome: alvo.clinica }]);
  // Preenche o seletor de clínica; some quando há apenas uma.
  $('#clin').innerHTML = listaClin.map((c) => `<option value="${c.id}" ${c.id === clinicaId ? 'selected' : ''}>${esc(c.nome)}${c.endereco ? ' · ' + esc(c.endereco) : ''}</option>`).join('');
  $('#boxClinica').hidden = listaClin.length < 2 || !!alvo;
  // Pedaço de endereço que diz ao servidor de qual clínica são os dados.
  const cq = () => `clinica_id=${clinicaId}`;
  // Quais tipos de consulta são retorno (id -> verdadeiro).
  const tiposRet = {};
  // Tipo de consulta inicial (o da consulta ou o da URL); o primeiro da clínica se não houver.
  let tipoIni = alvo ? +alvo.tipo_consulta_id : (+q.get('tipo') || 0);
  // Profissional inicial (o da consulta ou o da URL).
  let profIni = alvo ? alvo.profissional_id : (+q.get('prof') || null);
  // Busca os tipos de consulta da clínica escolhida e desenha os botões de escolha.
  async function carregarTipos() {
    // Carrega os tipos de consulta da clínica e marca o primeiro (ou o escolhido).
    const tipos = await api.get(`/tipos-consulta?${cq()}`);
    tipos.forEach((t) => { tiposRet[t.id] = !!t.eh_retorno; });
    const marcado = tipos.some((t) => t.id === tipoIni) ? tipoIni : (tipos.length ? tipos[0].id : 0);
    tipoIni = 0;
    $('#tipos').innerHTML = tipos.length ? tipos.map((t) => `<label class="opcao"><input type="radio" name="tipo" value="${t.id}" ${t.id === marcado ? 'checked' : ''} ${alvo ? 'disabled' : ''}>${esc(t.nome)}<small>${t.duracao_min} min</small></label>`).join('') : '<p class="msg">Esta clínica ainda não tem tipos de consulta.</p>';
  }
  // Preenche o seletor de especialidades.
  $('#esp').innerHTML = '<option value="">Todas</option>' + esps.map((e) => `<option value="${e.id}">${esc(e.nome)}</option>`).join('');
  // Data vinda da URL (ex.: do botão 'Agendar agora' da lista de espera).
  const dataQ = q.get('data');
  // Não permite datas passadas e já preenche a data.
  $('#data').min = hoje(); $('#data').value = dataQ && dataQ >= hoje() ? dataQ : hoje();
  // Horário escolhido pelo paciente.
  let hora = null;
  // Devolve o tipo de consulta marcado.
  const tipo = () => { const r = $('input[name=tipo]:checked'); return r ? r.value : ''; };
  // Busca e mostra os horários livres.
  // Número da última busca de horários (para ignorar respostas antigas que chegam atrasadas).
  let buscaAtual = 0;
  // Busca e mostra os horários livres do profissional na data escolhida.
  async function carregarHorarios() {
    // Limpa a escolha anterior e desabilita o botão.
    hora = null; $('#confirmar').disabled = true; $('#espera').innerHTML = '';
    // Elementos e valores escolhidos.
    const box = $('#horarios'), prof = $('#prof').value, data = $('#data').value;
    // Falta escolher profissional ou data.
    if (!prof || !data) { box.innerHTML = '<p class="msg">Escolha o profissional e a data.</p>'; return; }
    // Marca esta busca como a mais recente (respostas de buscas antigas são ignoradas).
    const minha = ++buscaAtual;
    // Mostra 'Buscando horários…'.
    box.innerHTML = '<p class="msg">Buscando horários…</p>';
    // Pede ao servidor os horários livres. Se falhar, mostra o motivo no lugar de 'Buscando horários…' (antes a tela ficava presa).
    let hs;
    // Evita resposta antiga sobrepor a nova: só desenha se for a busca mais recente.
    try { hs = await api.get(`/horarios?${cq()}&profissional_id=${prof}&tipo_consulta_id=${tipo()}&data=${data}`); }
    catch (e) { if (minha === buscaAtual) box.innerHTML = `<p class="msg" role="alert">Não foi possível carregar os horários: ${esc(e.message)}</p>`; return; }
    // Chegou uma busca mais nova enquanto esta rodava: descarta esta resposta.
    if (minha !== buscaAtual) return;
    // Desenha um botão por horário (ou avisa que não há; se for hoje, explica que o dia já está no fim).
    box.innerHTML = hs.length ? hs.map((h) => `<button type="button" class="horario" aria-pressed="false">${esc(h)}</button>`).join('')
      : `<p class="msg">${data === hoje() ? 'Não há mais horários livres hoje. Escolha outra data ou outro profissional.' : 'Sem horários livres nesta data. Tente outro dia ou outro profissional.'}</p>`;
    // Sem horários: oferece entrar na lista de espera.
    if (!hs.length && !alvo) $('#espera').innerHTML = '<p class="msg">Quer ser avisado se um horário vagar neste dia?</p><button class="btn sec" id="bEspera" type="button">Avisar-me se vagar</button>';
  }
  // Busca e mostra os profissionais do tipo e da especialidade escolhidos.
  async function carregarProfs() {
    // Pede ao servidor a lista.
    const ps = tipo() ? await api.get(`/profissionais?${cq()}&tipo_consulta_id=${tipo()}&especialidade_id=${$('#esp').value}`) : [];
    // Preenche o seletor (ou avisa que não há profissional).
    $('#prof').innerHTML = ps.length ? ps.map((p) => `<option value="${p.id}">${esc(p.nome)} · ${esc(p.especialidade)}${p.unidade ? ' · ' + esc(p.unidade) : ''}</option>`).join('') : '<option value="">Nenhum profissional disponível</option>';
    // Seleciona o profissional inicial, uma única vez.
    if (profIni) { $('#prof').value = String(profIni); profIni = null; }
    // Em seguida, carrega os horários.
    await carregarHorarios();
  }
  // Convênios aceitos pela clínica: o paciente escolhe da lista em vez de escrever.
  async function carregarConvenios() {
    const lista = await api.get(`/convenios?${cq()}`);
    $('#convenio').innerHTML = '<option value="Particular">Particular</option>' + lista.map((c) => `<option value="${esc(c.nome)}">${esc(c.nome)}</option>`).join('');
    await atualizarRetorno();
  }
  // Retorno pelo convênio só vale depois do prazo (30 dias): mostra o aviso e não deixa escolher data antes.
  async function atualizarRetorno() {
    const av = $('#avisoRetorno'), r = $('input[name=tipo]:checked'), cv = $('#convenio').value;
    av.hidden = true; $('#data').min = hoje();
    if (alvo || !r || cv === 'Particular' || !tiposRet[r.value]) return;
    const inf = await api.get(`/agendamentos/retorno?${cq()}&convenio=${encodeURIComponent(cv)}`);
    if (!inf.restrito) return;
    const [y, m, d] = (inf.a_partir_de || '').split('-');
    av.textContent = inf.a_partir_de ? `Pelo convênio ${cv}, o retorno só pode ser marcado a partir de ${d}/${m}/${y} (${inf.dias} dias após a última consulta).` : `Pelo convênio ${cv}, os retornos precisam ter ${inf.dias} dias de intervalo entre si.`;
    av.hidden = false;
    if (inf.a_partir_de && inf.a_partir_de > hoje()) { $('#data').min = inf.a_partir_de; if ($('#data').value && $('#data').value < inf.a_partir_de) { $('#data').value = inf.a_partir_de; await carregarHorarios(); } }
  }
  $('#convenio').onchange = seguro(atualizarRetorno);
  // Mudou tipo ou especialidade: recarrega profissionais.
  // (os botões de tipo são redesenhados quando a clínica muda, por isso o evento fica na caixa que os contém)
  $('#tipos').onchange = $('#esp').onchange = seguro(async () => { await atualizarRetorno(); await carregarProfs(); });
  // Mudou a clínica: guarda a escolha, recarrega os tipos e, em seguida, os profissionais.
  $('#clin').onchange = seguro(async () => { clinicaId = +$('#clin').value; try { sessionStorage.setItem('af_clinica', clinicaId); } catch (e) {} await carregarTipos(); await carregarConvenios(); await carregarProfs(); });
  // Mudou profissional ou data: recarrega horários.
  $('#prof').onchange = $('#data').onchange = seguro(carregarHorarios);
  // Clique em um horário:
  $('#horarios').onclick = (ev) => {
    // Acha o botão clicado.
    const b = ev.target.closest('.horario'); if (!b) return;
    // Desmarca os outros.
    document.querySelectorAll('.horario').forEach((x) => x.setAttribute('aria-pressed', 'false'));
    // Marca este, guarda a hora e habilita o botão de confirmar.
    b.setAttribute('aria-pressed', 'true'); hora = b.textContent; $('#confirmar').disabled = false;
  };
  // Clique em 'Avisar-me se vagar':
  $('#espera').onclick = seguro(async (ev) => {
    // Só reage a esse botão.
    if (!ev.target.closest('#bEspera')) return;
    // Pede ao servidor para entrar na lista de espera.
    await api.post('/lista-espera', { clinica_id: clinicaId, profissional_id: +$('#prof').value, tipo_consulta_id: +tipo(), data: $('#data').value });
    // Confirma ao paciente.
    $('#espera').innerHTML = '<p><strong>Pronto! Se um horário vagar, avisamos você em "Meus agendamentos".</strong></p>';
  });
  // Clique em Confirmar:
  $('#confirmar').onclick = seguro(async () => {
    // Monta o horário no formato AAAA-MM-DDTHH:MM.
    const inicio = `${$('#data').value}T${hora}`;
    // Tenta salvar.
    try {
      // Reagendando: troca o horário da consulta.
      if (alvo) await api.patch(`/agendamentos/${alvo.id}/reagendar`, { inicio });
      // Agendamento novo: cria a consulta.
      else await api.post('/agendamentos', { clinica_id: clinicaId, profissional_id: +$('#prof').value, tipo_consulta_id: +tipo(), inicio, convenio: $('#convenio').value || 'Particular' });
      // Avisa e vai para 'Meus agendamentos'.
      aviso(alvo ? 'Consulta reagendada!' : 'Consulta agendada!'); setTimeout(() => (location.href = 'meus-agendamentos.html'), 800);
    // Se o horário foi ocupado ou deu erro, avisa e atualiza os horários.
    } catch (e) { aviso(e.message); await carregarHorarios(); }
  });
  // Carrega os tipos e os profissionais ao abrir a tela.
  await carregarTipos();
  if (!alvo) await carregarConvenios();
  // Carrega os profissionais ao abrir a página.
  await carregarProfs();
}
/* ---------- Meus agendamentos ---------- */
// TELA 'MEUS AGENDAMENTOS'.
// ============ CALENDÁRIO MENSAL (usado no painel da clínica, em Meus agendamentos e na página inicial) ============
// Nomes completos dos meses para o título do calendário.
const MES_LONGO = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];
// Desenha um calendário de mês dentro de 'host'. cfg.buscar(ano, mes) devolve as consultas do mês; cfg.rotulo(item) é o texto de cada marca;
// cfg.aoEscolher(data) é chamado ao clicar num dia; cfg.detalhe(data, itens) (opcional) devolve o HTML mostrado abaixo do calendário.
function montarCalendario(host, cfg) {
  // Estado do calendário: mês mostrado, dia escolhido e consultas carregadas.
  const hj = hoje();
  const est = { ano: +hj.slice(0, 4), mes: +hj.slice(5, 7) - 1, sel: cfg.selecionado || null, itens: [] };
  // Número de consultas e marcas visíveis por dia.
  const MAX = 2;
  // Busca as consultas do mês atual do calendário e desenha.
  async function carregar() {
    // Pede os dados (se falhar, mostra o calendário vazio e o aviso).
    try { est.itens = await cfg.buscar(est.ano, est.mes + 1); } catch (e) { est.itens = []; aviso(e.message); }
    desenhar();
  }
  // Agrupa as consultas por dia (chave AAAA-MM-DD).
  const porDia = () => { const m = {}; est.itens.forEach((a) => (m[a.inicio.slice(0, 10)] = m[a.inicio.slice(0, 10)] || []).push(a)); return m; };
  // Monta o HTML do mês.
  function desenhar() {
    // Primeiro dia do mês, quantos dias ele tem e em que dia da semana começa.
    const ini = new Date(est.ano, est.mes, 1), total = new Date(est.ano, est.mes + 1, 0).getDate(), vazios = ini.getDay();
    // Consultas por dia.
    const m = porDia();
    // Células em branco antes do dia 1.
    let cel = '<span class="cal-vazio"></span>'.repeat(vazios);
    // Uma célula por dia do mês.
    for (let d = 1; d <= total; d++) {
      // Data completa e consultas do dia (as canceladas aparecem riscadas).
      const data = `${est.ano}-${String(est.mes + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`, lista = m[data] || [];
      // Marcas coloridas (até MAX) e o contador de quantas ficaram de fora.
      const marcas = lista.slice(0, MAX).map((a) => `<i class="cal-it ${a.status}">${esc(cfg.rotulo(a))}</i>`).join('');
      const mais = lista.length > MAX ? `<i class="cal-mais">+${lista.length - MAX}</i>` : '';
      // Botão do dia (destaca hoje e o dia escolhido; o contador aparece só no celular).
      cel += `<button type="button" class="cal-dia${data === hj ? ' hoje' : ''}${data === est.sel ? ' sel' : ''}${lista.length ? ' tem' : ''}" data-dia="${data}" aria-label="${d} de ${MES_LONGO[est.mes]}${lista.length ? ', ' + lista.length + ' consulta(s)' : ''}"><b>${d}</b>${marcas}${mais}${lista.length ? `<em class="cal-n">${lista.length}</em>` : ''}</button>`;
    }
    // Cabeçalho com mês, setas e botão Hoje; depois os dias da semana e a grade.
    host.innerHTML = `<div class="cal"><div class="cal-topo"><button type="button" class="btn sec peq" data-mv="-1" aria-label="Mês anterior">‹</button><h3 aria-live="polite">${MES_LONGO[est.mes]} de ${est.ano}</h3><button type="button" class="btn sec peq" data-mv="1" aria-label="Próximo mês">›</button><button type="button" class="btn sec peq" data-mv="0">Hoje</button></div>`
      + `<div class="cal-sem">${DIAS.map((x) => `<span>${x.slice(0, 3)}</span>`).join('')}</div><div class="cal-grade">${cel}</div>`
      + `<p class="cal-leg"><i class="cal-it agendado">Agendada</i><i class="cal-it concluido">Concluída</i><i class="cal-it faltou">Faltou</i><i class="cal-it cancelado">Cancelada</i></p>`
      + `<div class="cal-det" aria-live="polite">${est.sel && cfg.detalhe ? cfg.detalhe(est.sel, m[est.sel] || []) : ''}</div></div>`;
  }
  // Cliques: trocar de mês, voltar para hoje ou escolher um dia.
  host.onclick = (ev) => {
    const mv = ev.target.closest('[data-mv]'), dia = ev.target.closest('[data-dia]');
    if (mv) {
      // Seta: anda um mês; 'Hoje' volta ao mês atual.
      const n = +mv.dataset.mv;
      if (n === 0) { est.ano = +hj.slice(0, 4); est.mes = +hj.slice(5, 7) - 1; } else { est.mes += n; if (est.mes < 0) { est.mes = 11; est.ano--; } if (est.mes > 11) { est.mes = 0; est.ano++; } }
      carregar();
    } else if (dia) {
      // Dia: guarda a escolha, redesenha e avisa quem usa o calendário.
      est.sel = dia.dataset.dia; desenhar(); if (cfg.aoEscolher) cfg.aoEscolher(est.sel);
    }
  };
  // Primeira carga; devolve a função para recarregar (opcionalmente já escolhendo um dia).
  carregar();
  return { recarregar: (sel) => { if (sel) { est.sel = sel; est.ano = +sel.slice(0, 4); est.mes = +sel.slice(5, 7) - 1; } return carregar(); } };
}

// ============ SINO DE AVISOS DO PACIENTE ============
// Transforma as consultas e a lista de espera em avisos (sem precisar de nada novo no servidor).
function gerarAvisos(as, es) {
  // Agora, em milissegundos.
  const agora = Date.now(), lista = [];
  // Consultas agendadas que acontecem nos próximos 7 dias.
  as.filter((a) => a.status === 'agendado').forEach((a) => {
    // Início da consulta como data local (o texto não tem fuso).
    const ini = new Date(a.inicio.replace('T', ' ').replace(/-/g, '/')).getTime(), horas = (ini - agora) / 36e5;
    // Só consultas futuras em até 7 dias.
    if (horas <= 0 || horas > 168) return;
    // Hora e dia em palavras.
    const hora = a.inicio.slice(11, 16), dias = Math.floor((new Date(a.inicio.slice(0, 10) + 'T00:00:00') - new Date(hoje() + 'T00:00:00')) / 864e5);
    const quando = dias === 0 ? 'hoje' : dias === 1 ? 'amanhã' : `em ${dias} dias`;
    // Texto com a situação da confirmação.
    lista.push({ id: `c-${a.id}-${dias}`, urgente: horas <= 48, consulta: true, tag: `consulta-${a.id}`, titulo: `Consulta ${quando}, às ${hora}`, texto: `${a.profissional} · ${a.clinica || ''}${a.confirmado ? ' · presença confirmada' : ' · ainda não confirmada'}`, quando: ini });
  });
  // Vagas liberadas na lista de espera.
  es.filter((e) => e.status === 'vaga').forEach((e) => lista.push({ id: `v-${e.id}`, urgente: true, titulo: 'Vaga liberada!', texto: `${e.profissional || 'Profissional'} · ${fmtDia(e.data)}. Agende antes que outra pessoa pegue.`, quando: agora, link: 'agendar.html' }));
  // Mais urgentes e mais próximas primeiro.
  return lista.sort((x, y) => x.quando - y.quando);
}
// ===== NOTIFICAÇÕES (barra do celular e do computador) =====
// Mostra uma notificação do sistema. Usa o service worker (único jeito que funciona no Android e no app instalado) e, se ele não existir, a notificação comum.
async function notificar(titulo, texto, url, tag) {
  const op = { body: texto, icon: base() + 'img/icon-192.png', badge: base() + 'img/icon-192.png', tag: tag || undefined, data: { url: url || 'index.html' }, vibrate: [120, 60, 120] };
  try { const reg = await navigator.serviceWorker.ready; await reg.showNotification(titulo, op); return; } catch (e) {}
  try { new Notification(titulo, op); } catch (e) {}
}
// Converte a chave pública (base64 seguro para URL) no formato que o navegador pede.
function chaveParaBytes(b64) { const p = '='.repeat((4 - b64.length % 4) % 4), r = atob((b64 + p).replace(/-/g, '+').replace(/_/g, '/')); return Uint8Array.from(r, (c) => c.charCodeAt(0)); }
// O navegador consegue receber push? (precisa de service worker, PushManager e Notification; no iPhone só pelo app instalado)
const pushSuportado = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
// Este aparelho já está inscrito no push do servidor?
async function pushInscrito() {
  if (!pushSuportado() || Notification.permission !== 'granted' || CONFIG.USE_MOCK) return false;
  try { const reg = await navigator.serviceWorker.ready; return !!(await reg.pushManager.getSubscription()); } catch (e) { return false; }
}
// Pede permissão e inscreve este aparelho no push (só por clique do usuário, como exigem os navegadores).
async function ativarPush() {
  if (!('Notification' in window)) throw new Error('Este navegador não mostra notificações. No iPhone, use "Adicionar à Tela de Início" e abra o app por lá.');
  const perm = await Notification.requestPermission();
  if (perm !== 'granted') throw new Error('Permissão negada. Libere as notificações nas configurações do navegador para este site.');
  // Na demonstração (sem servidor) só vale com o site aberto.
  if (CONFIG.USE_MOCK) return;
  if (!pushSuportado()) throw new Error('Este navegador não recebe notificações com o site fechado. Os avisos aparecem enquanto o site estiver aberto.');
  const reg = await navigator.serviceWorker.ready, chave = (await api.get('/push/chave')).chave;
  let sub = await reg.pushManager.getSubscription();
  // Inscrição feita com outra chave do servidor: refaz.
  if (sub) { try { await sub.unsubscribe(); } catch (e) {} sub = null; }
  sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: chaveParaBytes(chave) });
  await api.post('/push/inscrever', sub.toJSON());
}
// Desenha o sino na barra do topo (paciente e clínica) e liga o painel de avisos e as notificações.
async function montarSino() {
  // Só para quem está logado e se o espaço do sino existe.
  const u = usuarioLogado(), box = $('#sinoBox'); if (!u || !box) return;
  const admin = u.perfil === 'admin_clinica';
  // Busca os avisos: do paciente (consultas e lista de espera) ou da clínica (consultas de hoje). Se falhar, não mostra o sino.
  let avisos = [];
  try {
    if (admin) {
      const as = await api.get(`/clinica/agenda?data=${hoje()}`);
      avisos = as.filter((a) => a.status === 'agendado').map((a) => ({ id: `h-${a.id}`, consulta: true, tag: `consulta-${a.id}`, urgente: false, titulo: `Hoje às ${a.inicio.slice(11, 16)}`, texto: `${a.paciente} · ${a.profissional}`, link: 'painel.html', quando: new Date(a.inicio.replace('T', ' ').replace(/-/g, '/')).getTime() }))
        .filter((a) => a.quando > Date.now()).sort((x, y) => x.quando - y.quando);
    } else { const [as, es] = await Promise.all([api.get('/agendamentos/meus'), api.get('/lista-espera')]); avisos = gerarAvisos(as, es); }
  } catch (e) { return; }
  // Guarda no navegador quais avisos já foram vistos e quais já viraram notificação do sistema.
  const chave = (n) => `af_${n}_${u.id}`;
  const ler = (n) => { try { return JSON.parse(localStorage.getItem(chave(n)) || '[]'); } catch (e) { return []; } };
  const gravar = (n, v) => { try { localStorage.setItem(chave(n), JSON.stringify(v.slice(-200))); } catch (e) {} };
  // Calcula quantos avisos ainda não foram vistos (a clínica não conta: a lista é só consulta).
  const naoVistos = () => admin ? 0 : avisos.filter((a) => !ler('vistos').includes(a.id)).length;
  // Link base das páginas (funciona na página inicial e dentro de /pages).
  const p = base() + 'pages/';
  let inscrito = await pushInscrito();
  // Desenha o botão e o painel.
  function desenhar() {
    const n = naoVistos(), perm = 'Notification' in window ? Notification.permission : 'unsupported';
    let rodape;
    if (perm === 'denied') rodape = '<small class="msg">Notificações bloqueadas. Libere nas configurações do navegador (cadeado ao lado do endereço) para receber o aviso 2 horas antes da consulta.</small>';
    else if (perm === 'granted' && (inscrito || CONFIG.USE_MOCK)) rodape = `<small class="msg">✓ Notificações ativas neste aparelho: você recebe o aviso 2 horas antes de cada consulta${CONFIG.USE_MOCK ? ' (na demonstração, com o site aberto)' : ''}.</small> <button type="button" class="btn sec peq" id="sinoTeste">Enviar teste</button>`;
    else if (perm === 'unsupported') rodape = '<small class="msg">Este navegador não mostra notificações. No iPhone, use "Adicionar à Tela de Início" e abra o app por lá.</small>';
    else rodape = '<button type="button" class="btn sec peq" id="sinoNav">Ativar notificações</button> <small class="msg">Avisamos 2 horas antes da consulta, na barra de notificações do celular e do computador.</small>';
    box.innerHTML = `<button type="button" class="sino" id="sinoBtn" aria-label="Avisos${n ? ': ' + n + ' novo(s)' : ''}" aria-expanded="false" aria-controls="sinoPainel"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.7 21a2 2 0 0 1-3.4 0"/></svg>${n ? `<span class="sino-n">${n}</span>` : ''}</button>`
      + `<div class="sino-painel" id="sinoPainel" hidden><h3>${admin ? 'Próximas consultas de hoje' : 'Avisos'}</h3>${avisos.length ? avisos.map((a) => `<a class="sino-item${a.urgente ? ' urg' : ''}" href="${p}${a.link || 'meus-agendamentos.html'}"><b>${esc(a.titulo)}</b><span>${esc(a.texto)}</span></a>`).join('') : `<p class="msg">${admin ? 'Nenhuma consulta pendente para hoje.' : 'Nenhum aviso por enquanto. Quando você tiver consulta marcada, ela aparece aqui.'}</p>`}`
      + `<div class="sino-rodape">${rodape}</div></div>`;
    // Abre e fecha o painel; ao abrir, marca tudo como visto.
    const btn = $('#sinoBtn'), pn = $('#sinoPainel');
    btn.onclick = (ev) => {
      ev.stopPropagation();
      const abrir = pn.hidden; pn.hidden = !abrir; btn.setAttribute('aria-expanded', String(abrir));
      if (abrir) { gravar('vistos', avisos.map((a) => a.id)); const bn = btn.querySelector('.sino-n'); if (bn) bn.remove(); }
    };
    // O painel não fecha quando se clica nos botões dele.
    pn.onclick = (ev) => ev.stopPropagation();
    // Ativar: pede a permissão e inscreve o aparelho.
    const nb = $('#sinoNav'); if (nb) nb.onclick = async () => {
      try { await ativarPush(); inscrito = await pushInscrito(); aviso('Notificações ativadas!'); } catch (e) { aviso(e.message || 'Não foi possível ativar as notificações.'); }
      desenhar(); $('#sinoPainel').hidden = false; $('#sinoBtn').setAttribute('aria-expanded', 'true'); avisarNavegador(); agendarLocais();
    };
    // Teste: manda uma notificação agora (pelo servidor quando há push; direto, na demonstração).
    const nt = $('#sinoTeste'); if (nt) nt.onclick = async () => {
      try { if (CONFIG.USE_MOCK) await notificar('AgendaFácil: notificações ativas', 'Pronto! Você vai receber o aviso das consultas 2 horas antes.', 'index.html', 'teste'); else { await api.post('/push/teste', {}); aviso('Teste enviado: a notificação chega em instantes.'); } } catch (e) { aviso(e.message); }
    };
  }
  // Mostra no sistema os avisos novos do paciente (uma única vez cada) quando a permissão foi dada.
  function avisarNavegador() {
    if (admin || !('Notification' in window) || Notification.permission !== 'granted') return;
    const feitos = ler('notif');
    avisos.filter((a) => a.urgente && !feitos.includes(a.id) && !(a.consulta && a.quando - Date.now() <= 2 * 36e5)).slice(0, 3).forEach((a) => { notificar(a.titulo, a.texto, 'pages/' + (a.link || 'meus-agendamentos.html'), a.tag); feitos.push(a.id); });
    gravar('notif', feitos);
  }
  // Aviso de 2 horas antes feito pelo próprio site, para quando ele está aberto (o push do servidor cuida do site fechado).
  const timers = [];
  function agendarLocais() {
    timers.splice(0).forEach(clearTimeout);
    if (!('Notification' in window) || Notification.permission !== 'granted' || inscrito) return;
    const feitos = ler('n2h');
    avisos.filter((a) => a.consulta).forEach((a) => {
      const falta = a.quando - Date.now(), espera = falta - 2 * 36e5;
      if (falta <= 0 || espera > 12 * 36e5 || feitos.includes(a.id)) return;
      const disparar = () => { notificar(a.titulo.replace(/^Hoje|^Consulta (hoje|amanhã|em \d+ dias)/, 'Consulta em 2 horas'), a.texto, 'pages/' + (a.link || 'meus-agendamentos.html'), a.tag); gravar('n2h', ler('n2h').concat(a.id)); };
      if (espera <= 0) disparar(); else timers.push(setTimeout(disparar, espera));
    });
  }
  // Fecha o painel ao clicar fora ou apertar Esc.
  document.addEventListener('click', (ev) => { const pn = $('#sinoPainel'); if (pn && !pn.hidden && !ev.target.closest('#sinoBox')) { pn.hidden = true; $('#sinoBtn').setAttribute('aria-expanded', 'false'); } });
  document.addEventListener('keydown', (ev) => { const pn = $('#sinoPainel'); if (ev.key === 'Escape' && pn && !pn.hidden) { pn.hidden = true; $('#sinoBtn').focus(); } });
  desenhar(); avisarNavegador(); agendarLocais();
}

// ============ ANIMAÇÃO DE ENTRADA AO ROLAR A PÁGINA ============
// Faz blocos aparecerem suavemente quando entram na tela (não faz nada se a pessoa pediu menos movimento).
function ativarRevelar() {
  // Navegadores sem IntersectionObserver mostram tudo direto. ('Reduzir movimento' mantém o aparecer suave; o CSS só tira o deslize.)
  if (!('IntersectionObserver' in window)) return;
  // Observador: ao aparecer na tela, tira a classe que esconde e para de observar.
  const ob = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('rev-ok'); ob.unobserve(e.target); } }), { threshold: 0.12 });
  // Blocos que entram com animação; os que já estão visíveis no topo não são escondidos.
  document.querySelectorAll('.linha-img, .pit-card, .pit-sec > *, .sim, .home-passo, .home-cal, .grade3 > .card').forEach((el, i) => {
    if (el.getBoundingClientRect().top < innerHeight * 0.9) return;
    el.classList.add('rev'); el.style.setProperty('--rev-atraso', ((i % 4) * 70) + 'ms'); ob.observe(el);
  });
}

// ============ PÁGINA INICIAL ============
// Calendário de demonstração da página inicial (consultas inventadas só para ilustrar) e lista de avisos de exemplo.
function pgInicio() {
  // Espaço do calendário de exemplo; se a página não o tiver, não faz nada.
  const host = $('#homeCal'); if (!host) return;
  // Gera consultas fictícias no mês mostrado: dias úteis em um padrão fixo (nada vem do servidor).
  const nomes = ['Maria', 'João', 'Ana', 'Pedro', 'Carla'], st = ['agendado', 'agendado', 'concluido', 'agendado', 'faltou'];
  const ex = (ano, mes) => { const l = [], t = new Date(ano, mes, 0).getDate(), h = hoje(); for (let d = 1; d <= t; d++) { const dt = new Date(ano, mes - 1, d), w = dt.getDay(); if (w === 0 || w === 6) continue; const n = (d * 7 + w) % 4; for (let k = 0; k < n; k++) { const data = `${ano}-${String(mes).padStart(2, '0')}-${String(d).padStart(2, '0')}`; const s = data < h ? (st[(d + k) % 5] === 'agendado' ? 'concluido' : st[(d + k) % 5]) : 'agendado'; l.push({ inicio: `${data}T${String(8 + k * 2).padStart(2, '0')}:00`, status: s, nome: nomes[(d + k) % 5] }); } } return l; };
  // Monta o calendário de exemplo (clicar num dia mostra o resumo do dia).
  montarCalendario(host, { buscar: async (a, m) => ex(a, m), rotulo: (a) => `${a.inicio.slice(11, 16)} ${a.nome}`, detalhe: (data, it) => `<p class="msg"><b>${fmtDia(data)}</b>: ${it.length ? it.length + ' consulta(s) de exemplo.' : 'nenhuma consulta de exemplo.'}</p>` });
}

async function pgMeus() {
  // Só paciente logado.
  if (!exigirLogin('paciente')) return;
  // Consultas já carregadas (o calendário usa esta lista) e o calendário.
  let todas = [], cal = null;
  // Busca e desenha as consultas e a lista de espera.
  async function listar() {
    // Busca as duas listas ao mesmo tempo.
    const [as, es] = await Promise.all([api.get('/agendamentos/meus'), api.get('/lista-espera')]);
    // Guarda a lista e (re)desenha o calendário com ela.
    todas = as;
    if (!cal) cal = montarCalendario($('#calBox'), { buscar: async (a, m) => todas.filter((x) => x.inicio.startsWith(`${a}-${String(m).padStart(2, '0')}`)),
      rotulo: (a) => `${a.inicio.slice(11, 16)} ${a.profissional}`,
      // Resumo do dia escolhido, logo abaixo do calendário.
      detalhe: (data, it) => `<p><b>${fmtDia(data)}</b></p>` + (it.length ? it.map((a) => `<p>${badge(a.status)} ${esc(a.inicio.slice(11, 16))} · ${esc(a.profissional)} · ${esc(a.tipo)}</p>`).join('') : '<p class="msg">Nenhuma consulta neste dia.</p>') });
    else cal.recarregar();
    // Desenha um cartão por consulta (com Reagendar e Cancelar quando agendada).
    $('#lista').innerHTML = as.length ? as.map((a) => `<article class="card"><p>${badge(a.status)} ${a.confirmado && a.status === 'agendado' ? '<span class="badge ok">Confirmada</span>' : ''}</p><h3>${esc(fmtData(a.inicio))}</h3><p>${esc(a.tipo)} · ${esc(a.profissional)}<br><span class="msg">${esc(a.convenio)}</span></p>${a.status === 'agendado' ? `<a class="btn sec peq" href="agendar.html?reagendar=${a.id}">Reagendar</a> <button class="btn perigo peq" data-id="${a.id}">Cancelar consulta</button>` : ''}</article>`).join('')
      : '<p class="msg">Você ainda não tem consultas. <a href="agendar.html">Agendar agora</a></p>';
    // Desenha a lista de espera (com 'Agendar agora' quando a vaga foi liberada).
    $('#espera').innerHTML = es.length ? '<h2>Lista de espera</h2><div class="grade3">' + es.map((e) => `<article class="card ${e.status === 'vaga' ? 'fundo' : ''}"><p>${e.status === 'vaga' ? '<span class="badge ok">Vaga liberada!</span>' : '<span class="badge">Aguardando vaga</span>'}</p><h3>${esc(fmtDia(e.data))}</h3><p>${esc(e.tipo)} · ${esc(e.profissional)}</p>${e.status === 'vaga' ? `<a class="btn peq" href="agendar.html?clinica=${e.clinica_id || ''}&prof=${e.profissional_id}&tipo=${e.tipo_consulta_id}&data=${esc(e.data)}">Agendar agora</a> ` : ''}<button class="btn perigo peq" data-sair="${e.id}">Sair da lista</button></article>`).join('') + '</div>' : '';
  }
  // Clique em Cancelar consulta:
  $('#lista').onclick = seguro(async (ev) => {
    // Acha o botão e pede confirmação.
    const b = ev.target.closest('[data-id]'); if (!b || !confirm('Cancelar esta consulta?')) return;
    // Cancela no servidor e atualiza a tela.
    await api.patch(`/agendamentos/${b.dataset.id}/cancelar`); aviso('Consulta cancelada.'); await listar();
  });
  // Clique em Sair da lista:
  $('#espera').onclick = seguro(async (ev) => {
    // Acha o botão.
    const b = ev.target.closest('[data-sair]'); if (!b) return;
    // Remove o pedido e atualiza.
    await api.del(`/lista-espera/${b.dataset.sair}`); aviso('Você saiu da lista de espera.'); await listar();
  });
  // Desenha as listas ao abrir a tela.
  await listar();
}
/* ---------- Painel da clínica ---------- */
// ============ GRÁFICOS DA ABA INDICADORES (SVG desenhado à mão, sem bibliotecas) ============
// Nomes curtos dos meses e dos dias da semana.
const MES_CURTO = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
// Texto de uma porcentagem (ou '—' quando não há dados).
const fmtPct = (x) => (x === null || x === undefined ? '—' : x.toFixed(1).replace('.', ',') + '%');
// 'AAAA-MM' vira 'mmm/AA' (ex.: 2026-12 vira dez/26).
const rotuloMes = (m) => MES_CURTO[+m.slice(5, 7) - 1] + '/' + m.slice(2, 4);
// Medidas comuns dos gráficos: largura, altura e margens (viewBox; o SVG se ajusta à tela).
const GW = 480, GH = 240, GE = 40, GD = 12, GT = 16, GB = 34;
// Arredonda o topo da escala para um número "redondo" (ex.: 17 vira 20) e define o passo das linhas de grade.
function escala(maximo) { const topo = Math.max(4, Math.ceil(maximo / 4) * 4); return topo; }
// Desenha as linhas de grade e os números do eixo vertical (0 até o topo).
function grade(topo, sufixo) {
  // Quatro divisões iguais.
  let h = '';
  for (let i = 0; i <= 4; i++) {
    // Altura da linha e valor escrito.
    const y = GH - GB - (i * (GH - GB - GT)) / 4, v = (topo * i) / 4;
    h += `<line class="g-grade" x1="${GE}" x2="${GW - GD}" y1="${y}" y2="${y}"/><text x="${GE - 6}" y="${y + 4}" text-anchor="end">${Number.isInteger(v) ? v : v.toFixed(1)}${sufixo || ''}</text>`;
  }
  // Devolve o trecho de SVG.
  return h;
}
// Gráfico de barras. series = [{nome, classe, valores}]; várias séries ficam lado a lado em cada rótulo.
function graficoBarras(rotulos, series, descricao, sufixo) {
  // Maior valor define a escala.
  const topo = escala(Math.max(0, ...series.flatMap((s) => s.valores)));
  // Largura de cada grupo e de cada barra.
  const grupo = (GW - GE - GD) / rotulos.length, barra = Math.min(34, (grupo * 0.74) / series.length);
  // Com muitos meses (24 ou 60), mostra só alguns rótulos para o eixo não ficar apertado.
  const passo = Math.ceil(rotulos.length / 12);
  // Altura útil do gráfico.
  const util = GH - GB - GT;
  // Desenha as barras de cada rótulo, com dica (title) ao passar o mouse.
  let b = '';
  rotulos.forEach((r, i) => {
    // Início do grupo, centralizado.
    const x0 = GE + i * grupo + (grupo - barra * series.length) / 2;
    series.forEach((se, j) => {
      // Altura proporcional ao valor.
      const v = se.valores[i], h = (v / topo) * util, x = x0 + j * barra, y = GH - GB - h;
      b += `<rect class="${se.classe}" x="${x}" y="${y}" width="${barra - 2}" height="${h}" rx="3"><title>${esc(r)} · ${esc(se.nome)}: ${v}${sufixo || ''}</title></rect>`;
      // Valor escrito acima da barra (só quando cabe).
      if (v > 0 && series.length <= 2 && rotulos.length <= 12) b += `<text class="g-valor" x="${x + (barra - 2) / 2}" y="${y - 4}" text-anchor="middle">${v}</text>`;
    });
    // Rótulo do eixo horizontal (só de tantos em tantos, quando há muitos).
    if (i % passo === 0) b += `<text x="${GE + i * grupo + grupo / 2}" y="${GH - 12}" text-anchor="middle">${esc(r)}</text>`;
  });
  // Junta grade e barras em um SVG acessível.
  return `<svg class="grafico" viewBox="0 0 ${GW} ${GH}" role="img" aria-label="${esc(descricao)}">${grade(topo, sufixo)}${b}</svg>`;
}
// Gráfico de linha (valores em %; null = sem dados naquele mês, a linha quebra).
function graficoLinha(rotulos, valores, descricao) {
  // Escala até o maior valor (mínimo 10%).
  const topo = escala(Math.max(10, ...valores.map((v) => v || 0)));
  // Posição de cada ponto.
  const grupo = (GW - GE - GD) / rotulos.length, util = GH - GB - GT;
  const pts = valores.map((v, i) => (v === null ? null : [GE + i * grupo + grupo / 2, GH - GB - (v / topo) * util]));
  // Monta os trechos contínuos da linha (quebra onde não há dados).
  let d = '', ant = false;
  pts.forEach((p) => { if (!p) { ant = false; return; } d += (ant ? ' L' : ' M') + p[0] + ' ' + p[1]; ant = true; });
  // Pontos, valores e rótulos.
  let b = `<path class="g-linha" d="${d.trim()}"/>`;
  // Com muitos meses, mostra só alguns rótulos e valores.
  const passo = Math.ceil(rotulos.length / 12), poucos = rotulos.length <= 12;
  pts.forEach((p, i) => {
    // Rótulo do mês.
    if (i % passo === 0) b += `<text x="${GE + i * grupo + grupo / 2}" y="${GH - 12}" text-anchor="middle">${esc(rotulos[i])}</text>`;
    // Ponto e valor, se houver dados.
    if (p) b += `<circle class="g-ponto" cx="${p[0]}" cy="${p[1]}" r="${poucos ? 4.5 : 2.5}"><title>${esc(rotulos[i])}: ${fmtPct(valores[i])}</title></circle>${poucos ? `<text class="g-valor" x="${p[0]}" y="${p[1] - 10}" text-anchor="middle">${valores[i].toFixed(0)}%</text>` : ''}`;
  });
  // SVG final.
  return `<svg class="grafico" viewBox="0 0 ${GW} ${GH}" role="img" aria-label="${esc(descricao)}">${grade(topo, '%')}${b}</svg>`;
}

// Baixa uma planilha CSV (separador ';' e acentos corretos para abrir direto no Excel brasileiro).
function baixarCSV(nome, linhas) {
  // Protege contra "injeção de fórmula" no Excel: texto que começa com = + - @ ganha um apóstrofo na frente.
  const celula = (v) => { let t = v === null || v === undefined ? '' : String(v); if (/^[=+@-]/.test(t) && isNaN(Number(t))) t = "'" + t; return '"' + t.replace(/"/g, '""') + '"'; };
  // Números decimais usam vírgula, como o Excel brasileiro espera.
  const texto = linhas.map((l) => l.map((v) => (typeof v === 'number' && !Number.isInteger(v) ? celula(String(v).replace('.', ',')) : celula(v))).join(';')).join('\r\n');
  // O BOM (﻿) faz o Excel reconhecer os acentos.
  const url = URL.createObjectURL(new Blob(['﻿' + texto], { type: 'text/csv;charset=utf-8' }));
  // Cria um link temporário e clica nele para baixar.
  const a = document.createElement('a'); a.href = url; a.download = nome; document.body.appendChild(a); a.click(); a.remove(); URL.revokeObjectURL(url);
}

// Remove acentos e deixa em minúsculas, para comparar nomes (ex.: "Clínica geral" = "clinica geral").
const normaliza = (t) => String(t || '').normalize('NFD').replace(/[̀-ͯ]/g, '').trim().toLowerCase();
// Lê um texto CSV (separador ; ou ,) e devolve uma lista de linhas, cada uma com a lista de colunas. Aceita aspas.
function lerCSV(texto) {
  // Descobre o separador pela primeira linha.
  const prim = texto.split(/\r?\n/)[0] || ''; const sep = (prim.match(/;/g) || []).length >= (prim.match(/,/g) || []).length ? ';' : ',';
  const linhas = []; let lin = [], cel = '', asp = false;
  for (let i = 0; i < texto.length; i++) {
    const c = texto[i];
    if (asp) { if (c === '"' && texto[i + 1] === '"') { cel += '"'; i++; } else if (c === '"') asp = false; else cel += c; }
    else if (c === '"') asp = true;
    else if (c === sep) { lin.push(cel); cel = ''; }
    else if (c === '\n' || c === '\r') { if (c === '\r' && texto[i + 1] === '\n') i++; lin.push(cel); cel = ''; if (lin.some((x) => x.trim())) linhas.push(lin); lin = []; }
    else cel += c;
  }
  lin.push(cel); if (lin.some((x) => x.trim())) linhas.push(lin);
  return linhas.map((l) => l.map((x) => x.trim()));
}
// Importa profissionais de uma planilha: cada linha vira um cadastro (nome; especialidade; registro; unidade).
async function importarProfissionais(texto, ctx) {
  // Ignora a linha de títulos, se houver (primeira coluna "nome").
  let linhas = lerCSV(texto); if (linhas.length && normaliza(linhas[0][0]) === 'nome') linhas = linhas.slice(1);
  let ok = 0; const erros = [];
  const tipoIds = ctx.tipos.map((t) => t.id);
  // Uma linha por vez (o servidor confere o limite do plano a cada profissional).
  for (const [n, l] of linhas.entries()) {
    const nome = l[0] || '', esp = ctx.esps.find((e) => normaliza(e.nome) === normaliza(l[1])), uni = l[3] ? ctx.unis.find((u) => normaliza(u.nome) === normaliza(l[3])) : null;
    // Confere os dados antes de enviar.
    if (nome.length < 3) { erros.push(`Linha ${n + 1}: nome muito curto.`); continue; }
    if (!esp) { erros.push(`Linha ${n + 1} (${nome}): especialidade "${l[1] || ''}" não existe.`); continue; }
    if (l[3] && !uni) { erros.push(`Linha ${n + 1} (${nome}): unidade "${l[3]}" não existe.`); continue; }
    try { await api.post('/clinica/profissionais', { nome, especialidade_id: esp.id, registro_profissional: l[2] || '', unidade_id: uni ? uni.id : null, tipo_ids: tipoIds }); ok++; }
    catch (e) { erros.push(`Linha ${n + 1} (${nome}): ${e.message}`); }
  }
  return { ok, erros };
}

// PAINEL DA CLÍNICA (abas).
async function pgPainel() {
  // Só administrador logado.
  if (!exigirLogin('admin_clinica')) return;
  // Cada aba tem uma função que busca os dados e desenha a tabela.
  const abas = {
    // Aba AGENDA DO DIA.
    agenda: async () => {
      // Busca as consultas do dia.
      const as = await api.get(`/clinica/agenda?data=${$('#dataAgenda').value}`);
      // Guarda a lista para o botão de exportar.
      abas._agenda = as;
      // Calendário do mês: criado na primeira vez; depois só é atualizado (mantendo o dia escolhido).
      const dia = $('#dataAgenda').value;
      if (!abas._cal) abas._cal = montarCalendario($('#calBox'), { selecionado: dia,
        // Consultas do mês pedido (uma única chamada).
        buscar: (a, m) => api.get(`/clinica/agenda-mes?mes=${a}-${String(m).padStart(2, '0')}`),
        // Texto de cada marca: hora e primeiro nome do paciente.
        rotulo: (a) => `${a.inicio.slice(11, 16)} ${(a.paciente || '').split(' ')[0]}`,
        // Clicar num dia abre a agenda daquele dia logo abaixo.
        aoEscolher: (data) => { $('#dataAgenda').value = data; seguro(abas.agenda)(); $('#agendaBox').scrollIntoView({ behavior: 'smooth', block: 'nearest' }); } });
      else abas._cal.recarregar(dia);
      // Agrupa por profissional.
      const por = {}; as.forEach((a) => (por[a.profissional] = por[a.profissional] || []).push(a));
      // Nomes dos profissionais que têm consultas.
      const nomes = Object.keys(por);
      // Escolhe os botões de cada consulta.
      const acoes = (a) => {
        // Cancelada: sem botões.
        if (a.status === 'cancelado') return '';
        // Já começou: botões Compareceu e Faltou.
        if (a.pode_registrar_presenca) return `<button class="btn sec peq" data-pres="${a.id}" data-st="concluido">Compareceu</button> <button class="btn perigo peq" data-pres="${a.id}" data-st="faltou">Faltou</button>`;
        // Ainda vai acontecer: botões Reagendar e Cancelar.
        if (a.status === 'agendado') return `<button class="btn sec peq" data-reag="${a.id}" data-prof="${a.profissional_id}" data-tipo="${a.tipo_consulta_id}">Reagendar</button> <button class="btn perigo peq" data-cancelar="${a.id}">Cancelar</button>`;
        // Nenhum botão.
        return '';
      };
      // Desenha uma coluna por profissional, com um bloco por consulta.
      $('#agendaBox').innerHTML = nomes.length ? '<div class="colunas">' + nomes.map((n) => `<section><h3>${esc(n)}</h3>${por[n].map((a) => `<div class="bloco ${a.status === 'cancelado' ? 'cancelado' : a.status === 'faltou' ? 'faltou' : ''}"><strong>${esc(a.inicio.slice(11, 16))}–${esc(a.fim.slice(11, 16))}</strong> ${esc(a.paciente)}<br>${esc(a.tipo)} ${badge(a.status)} ${a.confirmado && a.status === 'agendado' ? '<span class="badge ok">Confirmada</span>' : ''}<div style="margin-top:.4rem">${acoes(a)}</div><div data-reag-box="${a.id}" hidden></div></div>`).join('')}</section>`).join('') + '</div>'
        : '<p class="msg">Nenhuma consulta neste dia.</p>';
    },
    // Aba PROFISSIONAIS.
    profissionais: async () => {
      // Busca profissionais, especialidades, tipos e unidades.
      const [ps, esps, tipos, unis] = await Promise.all([api.get('/clinica/profissionais'), api.get('/especialidades'), api.get('/clinica/tipos-consulta'), api.get('/clinica/unidades')]);
      // Seletor de unidade de cada linha (vazio = sem unidade).
      const selUni = (p) => `<select data-unid="${p.id}" aria-label="Unidade de ${esc(p.nome)}"><option value="">—</option>${unis.map((u) => `<option value="${u.id}" ${u.id === p.unidade_id ? 'selected' : ''}>${esc(u.nome)}</option>`).join('')}</select>`;
      // Desenha a tabela.
      $('#tbProf').innerHTML = ps.map((p) => `<tr><td>${esc(p.nome)}</td><td>${esc(p.especialidade)}</td><td>${esc(p.registro_profissional)}</td><td>${selUni(p)}</td><td><span class="badge ${p.ativo ? 'ok' : 'inativo'}">${p.ativo ? 'Ativo' : 'Inativo'}</span></td><td><button class="btn sec peq" data-ativo="${p.id}" data-v="${p.ativo ? 0 : 1}">${p.ativo ? 'Desativar' : 'Ativar'}</button></td></tr>`).join('');
      // Trocar a unidade de um profissional.
      document.querySelectorAll('[data-unid]').forEach((sel) => (sel.onchange = seguro(async () => { await api.patch(`/clinica/profissionais/${sel.dataset.unid}/unidade`, { unidade_id: sel.value ? +sel.value : null }); aviso('Unidade atualizada.'); })));
      // Preenche o seletor de especialidades e o de unidades do formulário.
      $('#pEsp').innerHTML = esps.map((e) => `<option value="${e.id}">${esc(e.nome)}</option>`).join('');
      $('#pUni').innerHTML = '<option value="">Nenhuma</option>' + unis.map((u) => `<option value="${u.id}">${esc(u.nome)}</option>`).join('');
      // Guarda as listas para a importação por planilha.
      abas._imp = { esps, tipos, unis };
      // Cria as caixas de marcar dos tipos de consulta.
      $('#pTipos').innerHTML = tipos.map((t) => `<label class="check"><input type="checkbox" value="${t.id}" checked>${esc(t.nome)}</label>`).join('');
    },
    // Aba TIPOS DE CONSULTA.
    tipos: async () => {
      // Busca os tipos.
      const ts = await api.get('/clinica/tipos-consulta');
      // Desenha a tabela.
      $('#tbTipos').innerHTML = ts.map((t) => `<tr><td>${esc(t.nome)}</td><td>${t.duracao_min} min</td><td>${t.eh_retorno ? 'Sim' : 'Não'}</td><td>${+t.valor ? 'R$ ' + (+t.valor).toLocaleString('pt-BR', { minimumFractionDigits: 2 }) : '—'}</td></tr>`).join('');
      // Convênios aceitos pela clínica.
      await abas.convenios();
    },
    // Convênios aceitos: tabela com o prazo de retorno e botões de ligar/desligar.
    convenios: async () => {
      const cs = await api.get('/clinica/convenios');
      $('#tbConv').innerHTML = cs.length ? cs.map((c) => `<tr><td>${esc(c.nome)}</td><td><input type="number" min="0" max="365" value="${c.dias_retorno}" data-cdias="${c.id}" aria-label="Dias entre consultas de ${esc(c.nome)}" style="max-width:90px"></td><td><span class="badge ${c.ativo ? 'ok' : ''}">${c.ativo ? 'Aceito' : 'Desligado'}</span></td><td><button class="btn sec peq" data-cativo="${c.id}" data-val="${c.ativo ? 0 : 1}">${c.ativo ? 'Desligar' : 'Ligar'}</button></td></tr>`).join('') : '<tr><td colspan="4">Nenhum convênio cadastrado: os pacientes só poderão agendar como Particular.</td></tr>';
    },
    // Aba EXPEDIENTES (horários de trabalho).
    expedientes: async () => {
      // Na primeira vez, preenche o seletor de profissionais.
      if (!$('#eProf').options.length) { const ps = await api.get('/clinica/profissionais'); $('#eProf').innerHTML = ps.map((p) => `<option value="${p.id}">${esc(p.nome)}</option>`).join(''); }
      // Busca os expedientes do profissional escolhido.
      const es = await api.get(`/clinica/expedientes?profissional_id=${$('#eProf').value}`);
      // Desenha a tabela.
      $('#tbExp').innerHTML = es.length ? es.map((e) => `<tr><td>${DIAS[e.dia_semana]}</td><td>${esc(e.hora_inicio.slice(0, 5))}–${esc(e.hora_fim.slice(0, 5))}</td><td><button class="btn perigo peq" data-rem="${e.id}">Remover</button></td></tr>`).join('') : '<tr><td colspan="3" class="msg">Nenhum horário cadastrado. Este profissional não aparece para os pacientes.</td></tr>';
    },
    // Aba LEMBRETES.
    lembretes: async () => {
      // Busca as consultas agendadas da data escolhida.
      const as = (await api.get(`/clinica/agenda?data=${$('#dataLemb').value}`)).filter((a) => a.status === 'agendado');
      // Desenha a tabela com a situação de cada lembrete.
      $('#tbLemb').innerHTML = as.length ? as.map((a) => `<tr><td>${esc(a.paciente)}<br><span class="msg">${esc(a.telefone)}</span></td><td>${esc(a.inicio.slice(11, 16))}</td><td>${esc(a.profissional)}</td><td>${a.confirmado ? '<span class="badge ok">Confirmada</span>' : a.lembrete_enviado ? '<span class="badge">Lembrete enviado</span>' : '<span class="badge inativo">Pendente</span>'}</td><td><button class="btn sec peq" data-lemb="${a.id}">${a.lembrete_enviado ? 'Reenviar' : 'Enviar lembrete'}</button></td></tr>`).join('')
        : '<tr><td colspan="5" class="msg">Nenhuma consulta agendada nesta data.</td></tr>';
    },
    // Aba BLOQUEIOS (férias, feriados, ausências).
    bloqueios: async () => {
      // Na primeira vez, preenche o seletor de profissionais.
      if ($('#bProf').options.length < 2) {
        // Busca os profissionais.
        const ps = await api.get('/clinica/profissionais');
        // Opção 'Toda a clínica' mais os profissionais.
        $('#bProf').innerHTML = '<option value="">Toda a clínica</option>' + ps.map((p) => `<option value="${p.id}">${esc(p.nome)}</option>`).join('');
      }
      // Busca os bloqueios.
      const bs = await api.get('/clinica/bloqueios');
      // Desenha a tabela.
      $('#tbBloq').innerHTML = bs.length ? bs.map((b) => `<tr><td>${esc(b.profissional)}</td><td>${esc(fmtPeriodo(b))}</td><td>${esc(b.motivo)}</td><td><button class="btn perigo peq" data-rembloq="${b.id}">Remover</button></td></tr>`).join('')
        : '<tr><td colspan="4" class="msg">Nenhum bloqueio cadastrado.</td></tr>';
    },
    // Aba LISTA DE ESPERA.
    espera: async () => {
      // Busca quem está esperando.
      const es = await api.get('/clinica/lista-espera');
      // Desenha a tabela.
      $('#tbEspera').innerHTML = es.length ? es.map((e) => `<tr><td>${esc(e.paciente)}<br><span class="msg">${esc(e.telefone)}</span></td><td>${esc(fmtDia(e.data))}</td><td>${esc(e.profissional)}</td><td>${esc(e.tipo)}</td><td>${e.status === 'vaga' ? '<span class="badge ok">Vaga liberada</span>' : '<span class="badge">Aguardando</span>'}</td></tr>`).join('')
        : '<tr><td colspan="5" class="msg">Ninguém na lista de espera.</td></tr>';
    },
    // Aba RELATÓRIOS.
    relatorios: async () => {
      // Busca os números do período escolhido.
      const r = await api.get(`/clinica/relatorio?de=${$('#rDe').value}&ate=${$('#rAte').value}`);
      // Guarda o relatório para o botão de exportar.
      abas._rel = r;
      // Formata a porcentagem (ou '—' quando não há dados).
      const pct = (x) => (x === null ? '—' : x.toFixed(1).replace('.', ',') + '%');
      // Totais gerais.
      const t = r.totais;
      // Monta o cabeçalho das tabelas.
      const cab = (p) => `<thead><tr><th>${p}</th><th>Total</th><th>Atendidas</th><th>Faltas</th><th>Canceladas</th><th>Futuras</th><th>Taxa de faltas</th></tr></thead>`;
      // Monta uma linha de tabela.
      const tr = (nome, l) => `<tr><td>${esc(nome)}</td><td>${l.total}</td><td>${l.atendidas}</td><td>${l.faltas}</td><td>${l.canceladas}</td><td>${l.futuras}</td><td>${pct(l.taxa_faltas)}</td></tr>`;
      // Linha mostrada quando não há consultas.
      const vazio = '<tr><td colspan="7" class="msg">Sem consultas no período.</td></tr>';
      // Desenha os cartões de totais e as duas tabelas (por profissional e por dia).
      $('#relBox').innerHTML = '<div class="grade3">' + [['Consultas', t.total], ['Atendidas', t.atendidas], ['Faltas', t.faltas], ['Canceladas', t.canceladas], ['Taxa de faltas', pct(t.taxa_faltas)]].map(([n, v]) => `<div class="card fundo"><h2 style="margin:0">${v}</h2><p style="margin:0">${n}</p></div>`).join('') + '</div>'
        + `<h3>Por profissional</h3><div class="card tabela"><table>${cab('Profissional')}<tbody>${r.por_profissional.map((l) => tr(l.profissional, l)).join('') || vazio}</tbody></table></div>`
        + `<h3>Por dia</h3><div class="card tabela"><table>${cab('Dia')}<tbody>${r.por_dia.map((l) => tr(fmtDia(l.dia), l)).join('') || vazio}</tbody></table></div>`
        + '<p class="msg">Taxa de faltas = faltas ÷ (atendidas + faltas). Consultas passadas sem registro contam como atendidas, por isso marque as faltas na Agenda do dia.</p>';
    },
    // Aba INDICADORES: gráficos reais da clínica.
    indicadores: async () => {
      // Período escolhido (6, 12, 24 ou 60 meses); guarda para a próxima abertura da aba.
      const per = abas.indPeriodo || 6; abas.indPeriodo = per;
      // Busca os números prontos (calculados no servidor).
      const r = await api.get('/clinica/indicadores?meses=' + per);
      // Rótulos dos meses, mês atual, mês anterior e fidelidade.
      const meses = r.meses.map((m) => rotuloMes(m.mes)), a = r.atual, ant = r.meses.length > 1 ? r.meses[r.meses.length - 2] : null, f = r.fidelidade;
      const periodoTxt = per === 6 ? 'nos últimos 6 meses' : `nos últimos ${per} meses`;
      // Dias da semana de segunda a sábado (domingo só aparece se houver consultas).
      const ordem = [1, 2, 3, 4, 5, 6].concat(r.por_dia_semana[0] > 0 || r.faltas_dia[0].total > 0 ? [0] : []), nomesDia = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
      // Cartões com os números principais do mês atual.
      const kpi = (titulo, valor, nota) => `<div class="card kpi"><span class="kpi-t">${titulo}</span><strong class="kpi-v">${valor}</strong><span class="msg">${nota}</span></div>`;
      // Horas e minutos escritos de forma legível.
      const horasTxt = (min) => (min / 60).toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + ' h';
      // Barra de progresso simples (valor em %, limitado a 100 para desenhar).
      const barra = (pc) => `<div class="sim-trilho" aria-hidden="true"><i style="width:${Math.min(100, Math.max(2, pc || 0))}%"></i></div>`;
      // Comparativo mês a mês: contagens variam em %, taxas variam em pontos percentuais. menorMelhor = queda é boa.
      const linhaComp = (nome, x, y, tipo, menorMelhor) => {
        let txt = '—', cls = '';
        if (ant && x !== null && y !== null) {
          // Diferença bruta e texto conforme o tipo.
          const dif = x - y;
          if (tipo === 'taxa') txt = (dif > 0 ? '▲ +' : dif < 0 ? '▼ ' : '= ') + dif.toFixed(1).replace('.', ',') + ' p.p.';
          else if (y > 0) txt = (dif > 0 ? '▲ +' : dif < 0 ? '▼ ' : '= ') + (dif * 100 / y).toFixed(0) + '%';
          else txt = dif > 0 ? '▲ novo' : '=';
          cls = dif === 0 ? '' : ((dif > 0) !== !!menorMelhor ? 'ok' : 'ruim');
        }
        const fmt = (v) => (v === null ? '—' : tipo === 'taxa' ? fmtPct(v) : tipo === 'reais' ? reais(v) : v);
        return `<tr><td>${nome}</td><td>${fmt(x)}</td><td>${ant ? fmt(y) : '—'}</td><td class="var ${cls}">${txt}</td></tr>`;
      };
      // Quanto falta para a meta (se houver).
      const m = r.meta;
      const metaHtml = `<div class="card"><h3>Meta mensal de consultas</h3>`
        + (m ? `<p><strong>${m.realizado}</strong> de ${m.meta} consultas atendidas neste mês (${fmtPct(m.pct)}). ${m.falta ? `Faltam ${m.falta}.` : 'Meta atingida!'}</p>${barra(m.pct)}` : '<p class="msg">Defina uma meta de consultas atendidas por mês para acompanhar o quanto falta.</p>')
        + `<form id="fMeta" class="linha" style="align-items:end"><div><label for="metaVal">${m ? 'Alterar a meta' : 'Meta do mês (consultas)'}</label><input id="metaVal" type="number" min="0" max="100000" step="1" value="${m ? m.meta : ''}" placeholder="Ex.: 80"></div><div><button class="btn" type="submit">Salvar meta</button></div></form></div>`;
      // Desenha a aba inteira.
      $('#indBox').innerHTML =
        (r.demo ? '<p class="msg faixa-demo">Dados de demonstração: o histórico dos meses anteriores é fictício. Na versão completa, tudo vem das consultas reais da clínica.</p>' : '')
        // Barra de controle: período e exportação.
        + `<div class="ind-barra"><div class="ind-per" role="group" aria-label="Período">${[6, 12, 24, 60].map((n) => `<button type="button" class="btn sec peq" data-per="${n}" aria-pressed="${n === per}">${n} meses</button>`).join('')}</div>`
        + `<div class="ind-per"><button type="button" class="btn sec peq" id="expInd">Exportar indicadores (CSV)</button></div></div>`
        // Cartões do mês.
        + '<div class="grade4">'
        + kpi('Pacientes novos no mês', a.novos, 'primeira consulta na clínica')
        + kpi('Pacientes que voltaram no mês', a.recorrentes, 'já tinham consultado antes')
        + kpi('Taxa de retorno do mês', fmtPct(a.taxa_retorno), 'voltaram ÷ (novos + voltaram)')
        + kpi('Pacientes fiéis', fmtPct(f.taxa), `${f.com_retorno} de ${f.pacientes} já voltaram pelo menos uma vez`)
        + kpi('Receita do mês', reais(a.receita), 'soma do valor das consultas atendidas')
        + kpi('Cancelamentos no mês', fmtPct(a.taxa_cancelamento), `${a.canceladas} de ${a.marcadas} consultas marcadas`)
        + kpi('Ocupação da agenda', fmtPct(r.ocupacao.geral), `horários usados ÷ disponíveis ${periodoTxt}`)
        + kpi('Antecedência média', r.antecedencia.media_dias === null ? '—' : String(r.antecedencia.media_dias).replace('.', ',') + ' dias', 'entre marcar e consultar')
        + '</div>'
        + '<div class="grade2">' + metaHtml
        // Comparativo mês a mês.
        + `<div class="card"><h3>Comparativo: este mês x mês anterior</h3><div class="tabela"><table><thead><tr><th>Indicador</th><th>${rotuloMes(a.mes)}</th><th>${ant ? rotuloMes(ant.mes) : '—'}</th><th>Variação</th></tr></thead><tbody>`
        + linhaComp('Pacientes novos', a.novos, ant && ant.novos, 'n') + linhaComp('Pacientes que voltaram', a.recorrentes, ant && ant.recorrentes, 'n')
        + linhaComp('Consultas atendidas', a.atendidas, ant && ant.atendidas, 'n') + linhaComp('Faltas', a.faltas, ant && ant.faltas, 'n', true)
        + linhaComp('Taxa de faltas', a.taxa_faltas, ant && ant.taxa_faltas, 'taxa', true) + linhaComp('Taxa de cancelamento', a.taxa_cancelamento, ant && ant.taxa_cancelamento, 'taxa', true)
        + linhaComp('Receita', a.receita, ant && ant.receita, 'reais') + '</tbody></table></div></div></div>'
        // Gráficos por mês.
        + '<div class="grade2">'
        + `<div class="card"><h3>Pacientes novos x que voltaram</h3><p class="legenda"><span class="sw g-a"></span>Novos <span class="sw g-b"></span>Voltaram</p>${graficoBarras(meses, [{ nome: 'Novos', classe: 'g-a', valores: r.meses.map((x) => x.novos) }, { nome: 'Voltaram', classe: 'g-b', valores: r.meses.map((x) => x.recorrentes) }], 'Pacientes novos e que voltaram por mês')}</div>`
        + `<div class="card"><h3>Taxa de retorno por mês</h3><p class="legenda">Quanto da agenda é de pacientes que já conhecem a clínica</p>${graficoLinha(meses, r.meses.map((x) => x.taxa_retorno), 'Taxa de retorno de pacientes por mês')}</div>`
        + `<div class="card"><h3>Taxa de faltas por mês</h3><p class="legenda">Faltas ÷ (atendidas + faltas). Menor é melhor</p>${graficoLinha(meses, r.meses.map((x) => x.taxa_faltas), 'Taxa de faltas por mês')}</div>`
        + `<div class="card"><h3>Taxa de cancelamentos por mês</h3><p class="legenda">Canceladas ÷ marcadas. A reutilização do horário pela lista de espera ainda não é medida</p>${graficoLinha(meses, r.meses.map((x) => x.taxa_cancelamento), 'Taxa de cancelamentos por mês')}</div>`
        + `<div class="card"><h3>Consultas atendidas por mês</h3><p class="legenda">Volume de atendimentos</p>${graficoBarras(meses, [{ nome: 'Atendidas', classe: 'g-a', valores: r.meses.map((x) => x.atendidas) }], 'Consultas atendidas por mês')}</div>`
        + `<div class="card"><h3>Receita por mês</h3><p class="legenda">Valor dos tipos de consulta atendidos, em R$ mil</p>${graficoBarras(meses, [{ nome: 'Receita (R$ mil)', classe: 'g-b', valores: r.meses.map((x) => Math.round(x.receita / 100) / 10) }], 'Receita por mês em reais mil')}</div>`
        + `<div class="card"><h3>Dias da semana mais movimentados</h3><p class="legenda">Consultas atendidas ${periodoTxt}</p>${graficoBarras(ordem.map((d) => nomesDia[d]), [{ nome: 'Consultas', classe: 'g-b', valores: ordem.map((d) => r.por_dia_semana[d]) }], 'Consultas por dia da semana')}</div>`
        + `<div class="card"><h3>Horários mais procurados</h3><p class="legenda">Consultas atendidas por hora de início</p>${graficoBarras(r.por_hora.map((h) => h.hora + 'h'), [{ nome: 'Consultas', classe: 'g-a', valores: r.por_hora.map((h) => h.total) }], 'Consultas por horário')}</div>`
        + `<div class="card"><h3>Faltas por dia da semana</h3><p class="legenda">Taxa de faltas de cada dia ${periodoTxt}</p>${graficoBarras(ordem.map((d) => nomesDia[d]), [{ nome: 'Faltas', classe: 'g-b', valores: ordem.map((d) => r.faltas_dia[d].taxa || 0) }], 'Taxa de faltas por dia da semana', '%')}</div>`
        + `<div class="card"><h3>Antecedência do agendamento</h3><p class="legenda">Quantos dias antes o paciente marca</p>${graficoBarras(['Mesmo dia', '1-2 dias', '3-7 dias', '8-15 dias', '16+ dias'], [{ nome: 'Consultas', classe: 'g-a', valores: r.antecedencia.faixas }], 'Antecedência do agendamento')}</div>`
        + '</div>'
        // Tabelas: ocupação, faltas por profissional e receita por convênio.
        + '<div class="grade2">'
        + `<div class="card"><h3>Ocupação da agenda por profissional</h3><p class="legenda">Horas atendidas ÷ horas de expediente ${periodoTxt}. Não desconta bloqueios (férias e feriados)</p><div class="tabela"><table><thead><tr><th>Profissional</th><th>Ocupação</th><th>Horas</th></tr></thead><tbody>`
        + (r.ocupacao.profissionais.length ? r.ocupacao.profissionais.map((o) => `<tr><td>${esc(o.nome)}</td><td>${fmtPct(o.taxa)}${barra(o.taxa)}</td><td>${horasTxt(o.usado_min)} de ${horasTxt(o.disponivel_min)}</td></tr>`).join('') : '<tr><td colspan="3" class="msg">Cadastre expedientes para calcular a ocupação.</td></tr>') + '</tbody></table></div></div>'
        + `<div class="card"><h3>Faltas por profissional</h3><p class="legenda">Faltas ÷ (atendidas + faltas) ${periodoTxt}</p><div class="tabela"><table><thead><tr><th>Profissional</th><th>Faltas</th><th>Taxa</th></tr></thead><tbody>`
        + (r.faltas_prof.length ? r.faltas_prof.map((o) => `<tr><td>${esc(o.nome)}</td><td>${o.faltas} de ${o.atendidas + o.faltas}</td><td>${fmtPct(o.taxa)}</td></tr>`).join('') : '<tr><td colspan="3" class="msg">Sem consultas no período.</td></tr>') + '</tbody></table></div></div>'
        + `<div class="card"><h3>Receita por convênio ou particular</h3><p class="legenda">Total ${periodoTxt}: ${reais(r.receita.total)}</p><div class="tabela"><table><thead><tr><th>Convênio</th><th>Consultas</th><th>Receita</th></tr></thead><tbody>`
        + (r.receita.por_convenio.length ? r.receita.por_convenio.map((c) => `<tr><td>${esc(c.convenio)}</td><td>${c.consultas}</td><td>${reais(c.receita)}</td></tr>`).join('') : '<tr><td colspan="3" class="msg">Sem consultas atendidas no período.</td></tr>') + '</tbody></table></div><p class="msg">Informe o valor em Tipos de consulta para a receita aparecer.</p></div>'
        // Pacientes inativos.
        + `<div class="card"><h3>Pacientes inativos</h3><p class="legenda">Sem consulta há mais de 6 meses e sem retorno marcado: ${r.inativos.total}${r.inativos.total > 100 ? ' (mostrando os 100 mais antigos)' : ''}</p><div class="tabela"><table><thead><tr><th>Paciente</th><th>Contato</th><th>Última visita</th></tr></thead><tbody>`
        + (r.inativos.lista.length ? r.inativos.lista.slice(0, 20).map((i) => `<tr><td>${esc(i.nome)}</td><td>${esc(i.telefone)}<br><span class="msg">${esc(i.email)}</span></td><td>${esc(fmtDia(i.ultima_visita))}<br><span class="msg">há ${i.meses_sem_voltar} meses</span></td></tr>`).join('') : '<tr><td colspan="3" class="msg">Nenhum paciente inativo.</td></tr>')
        + `</tbody></table></div>${r.inativos.total > 20 ? '<p class="msg">Mostrando 20; o CSV traz a lista completa.</p>' : ''}<button type="button" class="btn sec peq" id="expInat" ${r.inativos.total ? '' : 'disabled'}>Exportar lista (CSV)</button></div>`
        + '</div>';
      // Botões de período: guardam a escolha e recarregam a aba.
      document.querySelectorAll('[data-per]').forEach((bt) => (bt.onclick = seguro(async () => { abas.indPeriodo = +bt.dataset.per; await abas.indicadores(); })));
      // Salvar meta mensal.
      $('#fMeta').onsubmit = seguro(async (ev) => { ev.preventDefault(); await api.patch('/clinica/meta', { meta_mensal: +$('#metaVal').value || 0 }); aviso('Meta salva.'); await abas.indicadores(); });
      // Exportar indicadores por mês para planilha.
      $('#expInd').onclick = () => baixarCSV(`indicadores_${per}_meses.csv`, [['Mês', 'Pacientes novos', 'Pacientes que voltaram', 'Consultas atendidas', 'Faltas', 'Taxa de faltas (%)', 'Canceladas', 'Taxa de cancelamento (%)', 'Receita (R$)']]
        .concat(r.meses.map((x) => [x.mes, x.novos, x.recorrentes, x.atendidas, x.faltas, x.taxa_faltas, x.canceladas, x.taxa_cancelamento, x.receita])));
      // Exportar a lista de pacientes inativos.
      $('#expInat').onclick = () => baixarCSV('pacientes_inativos.csv', [['Paciente', 'Telefone', 'E-mail', 'Última visita', 'Meses sem voltar']].concat(r.inativos.lista.map((i) => [i.nome, i.telefone, i.email, i.ultima_visita, i.meses_sem_voltar])));
    },
    // Aba PERFIL E PLANO: página pública, unidades e plano da clínica.
    perfil: async () => {
      // Busca perfil (descrição, plano, uso) e unidades.
      const [r, unis] = await Promise.all([api.get('/clinica/perfil'), api.get('/clinica/unidades')]);
      // Endereço completo da página pública (para copiar e divulgar).
      const url = new URL(base() + 'pages/clinica.html?id=' + r.clinica_id, location.href).href, pl = r.plano;
      // Texto "usados de limite" (sem limite aparece como 'sem limite').
      const lim = (usado, max) => `${usado} de ${max === null ? 'sem limite' : max}`;
      $('#perfilBox').innerHTML = '<div class="grade2">'
        + `<div class="card"><h3>Plano atual: ${esc(pl.rotulo)}</h3><p>Profissionais ativos: <strong>${lim(r.uso.profissionais, pl.max_profissionais)}</strong><br>Unidades: <strong>${lim(r.uso.unidades, pl.max_unidades)}</strong>${pl.preco ? `<br>Valor sugerido: R$ ${pl.preco}/mês` : ''}</p><p class="msg">Para mudar de plano, fale com a equipe do AgendaFácil. A cobrança ainda não é automática.</p></div>`
        + `<div class="card"><h3>Página pública da clínica</h3><p class="msg">Qualquer pessoa com o link vê o nome, o endereço, a descrição e os profissionais, e pode ir direto para o agendamento.</p><label for="pubUrl">Link para divulgar</label><input id="pubUrl" readonly value="${esc(url)}"><p style="display:flex;gap:.5rem;flex-wrap:wrap"><button type="button" class="btn sec peq" id="pubCopiar">Copiar link</button><a class="btn sec peq" href="${esc(url)}" target="_blank" rel="noopener">Abrir página</a></p></div>`
        + `<div class="card"><h3>Descrição da clínica</h3><form id="fDesc"><label for="descTxt">Texto da página pública (até 300 caracteres)</label><textarea id="descTxt" maxlength="300" rows="4" style="width:100%">${esc(r.descricao || '')}</textarea><button class="btn" style="margin-top:.8rem">Salvar descrição</button></form></div>`
        + `<div class="card"><h3>Unidades</h3><div class="tabela"><table><thead><tr><th>Nome</th><th>Endereço</th></tr></thead><tbody>${unis.length ? unis.map((u) => `<tr><td>${esc(u.nome)}</td><td>${esc(u.endereco || '—')}</td></tr>`).join('') : '<tr><td colspan="2" class="msg">Nenhuma unidade. Sem unidades, a clínica funciona como um único local.</td></tr>'}</tbody></table></div><form id="fUni"><div class="linha"><div><label for="uNome">Nome da unidade</label><input id="uNome" required></div><div><label for="uEnd">Endereço</label><input id="uEnd"></div></div><button class="btn" style="margin-top:.8rem">Adicionar unidade</button></form><p class="msg">Depois, escolha a unidade de cada profissional na aba Profissionais.</p></div>`
        + '</div>';
      // Copiar o link para a área de transferência.
      $('#pubCopiar').onclick = seguro(async () => { await navigator.clipboard.writeText(url); aviso('Link copiado.'); });
      // Salvar a descrição.
      $('#fDesc').onsubmit = seguro(async (ev) => { ev.preventDefault(); await api.patch('/clinica/perfil', { descricao: $('#descTxt').value.trim() }); aviso('Descrição salva.'); });
      // Adicionar unidade (o servidor recusa se passar do limite do plano).
      $('#fUni').onsubmit = seguro(async (ev) => { ev.preventDefault(); await api.post('/clinica/unidades', { nome: $('#uNome').value.trim(), endereco: $('#uEnd').value.trim() }); aviso('Unidade adicionada.'); await abas.perfil(); });
    },
  };
  // Troca de aba.
  function abrir(nome) {
    // Marca a aba escolhida.
    document.querySelectorAll('.tabs button').forEach((b) => b.setAttribute('aria-selected', b.dataset.aba === nome));
    // Mostra só a seção da aba escolhida.
    document.querySelectorAll('[data-painel]').forEach((s) => (s.hidden = s.dataset.painel !== nome));
    // Carrega os dados da aba.
    seguro(abas[nome])();
  }
  // Clique em uma aba chama abrir().
  document.querySelectorAll('.tabs button').forEach((b) => (b.onclick = () => abrir(b.dataset.aba)));
  // Valores iniciais: data da agenda é hoje; a dos lembretes é amanhã.
  $('#dataAgenda').value = hoje(); $('#dataAgenda').onchange = seguro(abas.agenda); $('#dataLemb').value = amanha(); $('#dataLemb').onchange = seguro(abas.lembretes); $('#eProf').onchange = seguro(abas.expedientes);
  // Relatório: do dia 1º do mês até hoje; bloqueios: não aceita datas passadas.
  $('#rDe').value = hoje().slice(0, 8) + '01'; $('#rAte').value = hoje(); $('#bIni').min = $('#bFim').min = hoje();
  // Exportar a agenda do dia para planilha.
  $('#expAgenda').onclick = () => baixarCSV(`agenda_${$('#dataAgenda').value}.csv`, [['Início', 'Fim', 'Profissional', 'Paciente', 'Telefone', 'Tipo', 'Status']].concat((abas._agenda || []).map((a) => [a.inicio.replace('T', ' ').slice(0, 16), a.fim.replace('T', ' ').slice(0, 16), a.profissional, a.paciente, a.telefone, a.tipo, a.status])));
  // Exportar o relatório do período.
  $('#expRel').onclick = () => { const r = abas._rel; if (!r) { aviso('Gere o relatório primeiro.'); return; } const l = (n, x) => [n, x.total, x.atendidas, x.faltas, x.canceladas, x.futuras, x.taxa_faltas]; baixarCSV(`relatorio_${$('#rDe').value}_${$('#rAte').value}.csv`, [['Grupo', 'Total', 'Atendidas', 'Faltas', 'Canceladas', 'Futuras', 'Taxa de faltas (%)'], l('TOTAL', r.totais)].concat(r.por_profissional.map((x) => l('Profissional: ' + x.profissional, x)), r.por_dia.map((x) => l('Dia: ' + x.dia, x)))); };
  // Modelo de planilha para importar profissionais.
  $('#impModelo').onclick = () => baixarCSV('modelo_profissionais.csv', [['nome', 'especialidade', 'registro', 'unidade'], ['Dra. Exemplo Silva', 'Clínica geral', 'CRM-XX 12345', ''], ['Dr. Exemplo Souza', 'Dermatologia', 'CRM-XX 54321', 'Unidade Centro']]);
  // Escolher o arquivo CSV: importa e mostra o resultado.
  $('#impArq').onchange = seguro(async (ev) => {
    const arq = ev.target.files[0]; if (!arq) return;
    // Garante que as listas (especialidades, tipos e unidades) foram carregadas.
    if (!abas._imp) await abas.profissionais();
    const r = await importarProfissionais(await arq.text(), abas._imp);
    $('#impRes').innerHTML = `<p><strong>${r.ok} profissional(is) importado(s).</strong>${r.erros.length ? ` ${r.erros.length} linha(s) com problema:` : ''}</p>${r.erros.length ? '<ul>' + r.erros.map((e) => `<li>${esc(e)}</li>`).join('') + '</ul>' : ''}`;
    // Limpa o campo de arquivo e atualiza a tabela.
    ev.target.value = ''; await abas.profissionais();
  });
  // Preenche o seletor de dias da semana.
  $('#DIAopts').innerHTML = DIAS.map((d, i) => `<option value="${i}">${d}</option>`).join('');
  // Um único ouvinte de cliques para todos os botões do painel (cada botão traz um data-... que diz o que fazer).
  document.body.onclick = seguro(async (ev) => {
    // Elemento clicado.
    const t = ev.target;
    // Cancelar consulta (a clínica cancela).
    if (t.dataset.cancelar && confirm('Cancelar esta consulta?')) { await api.patch(`/agendamentos/${t.dataset.cancelar}/cancelar`); await abas.agenda(); }
    // Ativar ou desativar profissional.
    if (t.dataset.ativo) { await api.patch(`/clinica/profissionais/${t.dataset.ativo}`, { ativo: +t.dataset.v }); await abas.profissionais(); }
    // Remover expediente.
    if (t.dataset.rem && confirm('Remover este horário?')) { await api.del(`/clinica/expedientes/${t.dataset.rem}`); await abas.expedientes(); }
    // Enviar lembrete de uma consulta.
    if (t.dataset.lemb) {
      // Pede ao servidor para enviar (ou gerar o link do WhatsApp).
      const r = await api.post(`/clinica/agendamentos/${t.dataset.lemb}/lembrete`, {});
      // Modo link: troca o botão por 'Abrir WhatsApp' com a mensagem pronta.
      if (r.modo === 'link') t.parentElement.innerHTML = `<a class="btn peq" href="${esc(r.link)}" target="_blank" rel="noopener">Abrir WhatsApp</a>`;
      // Outros modos: o servidor já enviou.
      else { aviso('Lembrete enviado.'); await abas.lembretes(); }
    }
    // Enviar todos os lembretes pendentes do dia.
    if (t.dataset.todos !== undefined) {
      // Pede ao servidor para enviar a todos.
      const r = await api.post('/clinica/lembretes/enviar', { data: $('#dataLemb').value });
      // Mostra quantos foram enviados e quantos falharam.
      aviso(`Enviados: ${r.enviados}. Falhas: ${r.falhas}.`); await abas.lembretes();
    }
    // Registrar presença (Compareceu ou Faltou).
    if (t.dataset.pres) { await api.patch(`/clinica/agendamentos/${t.dataset.pres}/status`, { status: t.dataset.st }); aviso('Presença registrada.'); await abas.agenda(); }
    // Reagendar: abre ou fecha a caixa de escolha de nova data.
    if (t.dataset.reag) {
      // Acha a caixa dessa consulta.
      const box = document.querySelector(`[data-reag-box="${t.dataset.reag}"]`);
      // Alterna entre mostrar e esconder.
      box.hidden = !box.hidden;
      // Ao abrir...
      if (!box.hidden) {
        // Guarda profissional e tipo na caixa.
        box.dataset.prof = t.dataset.prof; box.dataset.tipo = t.dataset.tipo;
        // Cria o campo de data e o espaço dos horários.
        box.innerHTML = `<label for="rd${t.dataset.reag}">Nova data</label><input id="rd${t.dataset.reag}" type="date" min="${hoje()}" value="${$('#dataAgenda').value}" data-reag-data="1"><div class="horarios" style="margin-top:.5rem"></div>`;
        // Busca os horários da data escolhida.
        await slotsReag(box);
      }
    }
    // Clique em um novo horário: reagenda a consulta.
    if (t.dataset.novo) { await api.patch(`/agendamentos/${t.dataset.id}/reagendar`, { inicio: t.dataset.novo }); aviso('Consulta reagendada.'); await abas.agenda(); }
    // Remover bloqueio.
    if (t.dataset.rembloq && confirm('Remover este bloqueio?')) { await api.del(`/clinica/bloqueios/${t.dataset.rembloq}`); await abas.bloqueios(); }
    // Gerar relatório.
    if (t.dataset.gerar !== undefined) await abas.relatorios();
  });
  // Formulário NOVO PROFISSIONAL:
  $('#fProf').onsubmit = seguro(async (ev) => {
    // Impede o envio normal da página.
    ev.preventDefault();
    // Envia ao servidor.
    await api.post('/clinica/profissionais', { nome: $('#pNome').value.trim(), especialidade_id: +$('#pEsp').value, registro_profissional: $('#pReg').value.trim(), unidade_id: +$('#pUni').value || null, tipo_ids: [...document.querySelectorAll('#pTipos input:checked')].map((i) => +i.value) });
    // Limpa o formulário, avisa e atualiza a tabela.
    ev.target.reset(); aviso('Profissional salvo.'); await abas.profissionais();
  });
  // Formulário NOVO CONVÊNIO:
  $('#fConv').onsubmit = seguro(async (ev) => {
    ev.preventDefault();
    await api.post('/clinica/convenios', { nome: $('#cNome').value.trim(), dias_retorno: +$('#cDias').value });
    ev.target.reset(); $('#cDias').value = 30; aviso('Convênio salvo.'); await abas.convenios();
  });
  // Mudou os dias de um convênio: salva. Clicou em Ligar/Desligar: troca a situação.
  $('#tbConv').onchange = seguro(async (ev) => { const i = ev.target.closest('[data-cdias]'); if (!i) return; await api.patch(`/clinica/convenios/${i.dataset.cdias}`, { dias_retorno: +i.value }); aviso('Prazo atualizado.'); });
  $('#tbConv').onclick = seguro(async (ev) => { const b = ev.target.closest('[data-cativo]'); if (!b) return; await api.patch(`/clinica/convenios/${b.dataset.cativo}`, { ativo: +b.dataset.val }); await abas.convenios(); });
  // Formulário NOVO TIPO DE CONSULTA:
  $('#fTipo').onsubmit = seguro(async (ev) => {
    // Impede o envio normal da página.
    ev.preventDefault();
    // Envia ao servidor.
    await api.post('/clinica/tipos-consulta', { nome: $('#tNome').value.trim(), duracao_min: +$('#tDur').value, eh_retorno: $('#tRet').checked ? 1 : 0, valor: $('#tValor').value.replace(',', '.') });
    // Limpa o formulário, avisa e atualiza a tabela.
    ev.target.reset(); aviso('Tipo de consulta salvo.'); await abas.tipos();
  });
  // Formulário NOVO EXPEDIENTE:
  $('#fExp').onsubmit = seguro(async (ev) => {
    // Impede o envio normal da página.
    ev.preventDefault();
    // O fim precisa ser depois do início.
    if ($('#eFim').value <= $('#eIni').value) return aviso('O horário final precisa ser depois do inicial.');
    // Envia ao servidor.
    await api.post('/clinica/expedientes', { profissional_id: +$('#eProf').value, dia_semana: +$('#DIAopts').value, hora_inicio: $('#eIni').value, hora_fim: $('#eFim').value });
    // Avisa e atualiza a tabela.
    aviso('Horário adicionado.'); await abas.expedientes();
  });
  // Busca e mostra os horários para reagendar uma consulta (na agenda do dia).
  async function slotsReag(box) {
    // Lê a data escolhida e localiza os elementos da caixa.
    const data = box.querySelector('input').value, alvo = box.querySelector('.horarios'), id = box.dataset.reagBox;
    // Sem data: limpa.
    if (!data) { alvo.innerHTML = ''; return; }
    // Mostra 'Buscando horários…'.
    alvo.innerHTML = '<p class="msg">Buscando horários…</p>';
    // Pede ao servidor os horários livres.
    const hs = await api.get(`/horarios?profissional_id=${box.dataset.prof}&tipo_consulta_id=${box.dataset.tipo}&data=${data}`);
    // Desenha um botão por horário.
    alvo.innerHTML = hs.length ? hs.map((h) => `<button type="button" class="horario" data-id="${id}" data-novo="${data}T${esc(h)}">${esc(h)}</button>`).join('') : '<p class="msg">Sem horários livres nesta data.</p>';
  }
  // Quando a data da caixa de reagendamento muda, busca os horários de novo.
  document.body.onchange = seguro(async (ev) => { if (ev.target.dataset.reagData !== undefined) await slotsReag(ev.target.closest('[data-reag-box]')); });
  // Formulário NOVO BLOQUEIO:
  $('#fBloq').onsubmit = seguro(async (ev) => {
    // Impede o envio normal da página.
    ev.preventDefault();
    // Envia ao servidor (sem data final, vale só a data inicial).
    const r = await api.post('/clinica/bloqueios', { profissional_id: $('#bProf').value ? +$('#bProf').value : null, data_inicio: $('#bIni').value, hora_inicio: $('#bHIni').value, data_fim: $('#bFim').value || $('#bIni').value, hora_fim: $('#bHFim').value, motivo: $('#bMotivo').value.trim() });
    // Limpa o formulário.
    ev.target.reset();
    // Se já havia consultas marcadas no período, avisa quantas.
    $('#bAviso').textContent = r.conflitos ? `Bloqueio salvo. Atenção: ${r.conflitos} consulta(s) já marcada(s) nesse período. Reagende ou cancele pela Agenda do dia.` : '';
    // Avisa e atualiza a tabela.
    aviso('Bloqueio salvo.'); await abas.bloqueios();
  });
  // Abre a primeira aba ao carregar o painel.
  abrir('agenda');
}

/* ---------- Confirmar ou cancelar pelo link do lembrete (página pública) ---------- */
// PÁGINA PÚBLICA do link do lembrete (sem login): o paciente confirma ou cancela.
async function pgConfirmar() {
  // Lê o código do link (?t=...).
  const token = new URLSearchParams(location.search).get('t') || '';
  // Áreas da tela.
  const dados = $('#dados'), acoes = $('#acoes');
  // Busca e mostra a consulta (com uma mensagem opcional).
  async function mostrar(msg) {
    // Limpa os botões.
    acoes.innerHTML = '';
    // Vai guardar a consulta.
    let a;
    // Pede ao servidor os dados da consulta pelo código.
    try { a = await api.get(`/lembretes/${encodeURIComponent(token)}`); }
    // Código inválido ou vencido: mostra o erro.
    catch (e) { dados.innerHTML = `<p class="erro">${esc(e.message)}</p>`; return; }
    // Mostra primeiro nome, data, tipo, profissional e situação.
    dados.innerHTML = `<p>Olá, ${esc(a.paciente)}!</p><h2>${esc(fmtData(a.inicio))}</h2><p>${esc(a.tipo)} · ${esc(a.profissional)}</p><p>${badge(a.status)} ${a.confirmado && a.status === 'agendado' ? '<span class="badge ok">Confirmada</span>' : ''}</p>${msg ? `<p><strong>${esc(msg)}</strong></p>` : ''}`;
    // Se não está mais agendada, não mostra botões.
    if (a.status !== 'agendado') return;
    // A consulta ainda vai acontecer?
    const futura = new Date(a.inicio) > new Date();
    // Se já passou, sem botões.
    if (!futura) return;
    // Botão Confirmar (só se ainda não confirmou).
    if (!a.confirmado) acoes.innerHTML += '<button class="btn pilula" id="bConf">Confirmar presença</button>';
    // Botão Cancelar.
    acoes.innerHTML += '<button class="btn perigo pilula" id="bCanc">Cancelar consulta</button>';
    // Confirmar: envia ao servidor e mostra mensagem.
    const bc = $('#bConf'); if (bc) bc.onclick = seguro(async () => { await api.post(`/lembretes/${token}/confirmar`, {}); await mostrar('Presença confirmada. Até lá!'); });
    // Cancelar: pede confirmação, cancela e mostra mensagem.
    $('#bCanc').onclick = seguro(async () => { if (!confirm('Cancelar esta consulta?')) return; await api.post(`/lembretes/${token}/cancelar`, {}); await mostrar('Consulta cancelada. O horário foi liberado.'); });
  }
  // Mostra a consulta ao abrir a página.
  await mostrar('');
}

// ATALHOS DE ROLAGEM (páginas Início e Recursos): ao clicar, o bloco de destino pisca, para o clique sempre ter efeito visível
// (principalmente quando a página não tem mais para onde rolar, como no atalho 'Segurança').
function ativarAtalhos() {
  // Rolagem suave até a seção clicada e destaque temporário.
  document.querySelectorAll('.pilulas.sep a[href^="#"]').forEach((a) => {
    a.addEventListener('click', () => {
      // Bloco de destino (a seção com o id do link).
      const alvo = document.getElementById(a.getAttribute('href').slice(1)); if (!alvo) return;
      // Reinicia a animação (tira e põe a classe) e remove depois de 1,6 s.
      alvo.classList.remove('destaque'); void alvo.offsetWidth; alvo.classList.add('destaque');
      setTimeout(() => alvo.classList.remove('destaque'), 1600);
    });
  });
}

// BOTÃO "MOSTRAR SENHA" (olhinho): coloca, em todo campo de senha, um botão com ícone de olho que alterna entre esconder (●●●) e mostrar o texto.
// Desenhos (SVG) dos dois estados: olho aberto = "clique para mostrar"; olho riscado = "clique para ocultar".
const OLHO_ABERTO = '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8S1 12 1 12z"/><circle cx="12" cy="12" r="3"/></svg>';
// Ícone de olho cortado, usado quando a senha está visível.
const OLHO_RISCADO = '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M17.94 17.94A10.9 10.9 0 0 1 12 20C5 20 1 12 1 12a18.5 18.5 0 0 1 5.06-5.94M9.9 4.24A9.1 9.1 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19M14.12 14.12a3 3 0 1 1-4.24-4.24"/><line x1="1" y1="1" x2="23" y2="23"/></svg>';
// Coloca um botão "mostrar senha" em todos os campos de senha.
function ativarMostrarSenha() {
  document.querySelectorAll('input[type="password"]').forEach((campo) => {
    // Cria uma 'caixa' ao redor do campo, para posicionar o botão dentro dele (à direita).
    const caixa = document.createElement('span'); caixa.className = 'campo-senha';
    campo.parentNode.insertBefore(caixa, campo); caixa.appendChild(campo);
    // Cria o botão (type=button para não enviar o formulário ao clicar).
    const bt = document.createElement('button'); bt.type = 'button'; bt.className = 'ver-senha';
    bt.innerHTML = OLHO_ABERTO; bt.title = 'Mostrar senha'; bt.setAttribute('aria-label', 'Mostrar senha'); bt.setAttribute('aria-pressed', 'false');
    // Função que deixa o botão no estado "senha escondida" ou "senha visível".
    const marcar = (visivel) => {
      campo.type = visivel ? 'text' : 'password';
      bt.innerHTML = visivel ? OLHO_RISCADO : OLHO_ABERTO;
      bt.title = visivel ? 'Ocultar senha' : 'Mostrar senha';
      bt.setAttribute('aria-label', bt.title);
      bt.setAttribute('aria-pressed', String(visivel));
    };
    // Ao clicar: alterna o estado e mantém o cursor no campo, para continuar digitando.
    bt.onclick = () => { marcar(campo.type === 'password'); campo.focus(); };
    caixa.appendChild(bt);
    // Segurança: se o formulário for enviado com a senha visível, volta a escondê-la.
    if (campo.form) campo.form.addEventListener('submit', () => marcar(false));
  });
}

// ===== PÁGINAS DE VENDA (PIT) =====
// Contato mostrado no fim da página 'Para clínicas'. TROQUE pelos dados reais da equipe antes de apresentar.
const CONTATO = { email: 'contato@agendafacil.exemplo', telefone: '(00) 00000-0000' };
// Depoimentos de clientes (só mostre com autorização). Lista vazia = seção escondida. Formato: { nome: 'Dra. Ana', clinica: 'Clínica X', texto: '...' }
const DEPOIMENTOS = [];

// Cenários do simulador: nome e % de redução das faltas.
const CENARIOS_SIM = [['Conservador', 15], ['Realista', 30], ['Otimista', 45]];
// Campos do simulador: chave, rótulo, valor inicial, unidade e dica opcional.
const CAMPOS_SIM = [
  ['consultas', 'Consultas por mês', 300, 'consultas', ''],
  ['valor', 'Valor médio da consulta', 150, 'R$', ''],
  ['faltas', 'Taxa de faltas hoje', 15, '%', ''],
  ['reducao', 'Redução esperada das faltas', 30, '%', 'hipótese a validar com os números da sua clínica'],
  ['minutos', 'Minutos de telefone por agendamento', 5, 'min', ''],
  ['online', 'Agendamentos feitos sozinhos pelo paciente', 50, '%', ''],
  ['hora', 'Custo da hora da recepção', 20, 'R$', ''],
  ['mensalidade', 'Mensalidade do AgendaFácil', 149, 'R$', 'valor sugerido, a combinar']
];
// Limita um número entre mínimo e máximo.
const limitar = (v, a, b) => Math.min(b, Math.max(a, v));
// Lê um número digitado (aceita vírgula e R$); texto inválido ou negativo vira 0.
const lerNum = (t) => { const n = parseFloat(String(t).replace(/[^\d,.-]/g, '').replace(/\.(?=\d{3}\b)/g, '').replace(',', '.')); return isFinite(n) && n > 0 ? n : 0; };
// Escreve um número no padrão brasileiro (ex.: 1.250,5).
const nBR = (v, casas = 0) => v.toLocaleString('pt-BR', { minimumFractionDigits: casas, maximumFractionDigits: casas });
// Escreve um valor em reais (ex.: R$ 2.025).
const reais = (v) => 'R$ ' + nBR(Math.round(v));
// Faz as contas do simulador com os números informados.
function calcSim(p) {
  const faltas = limitar(p.faltas, 0, 100) / 100, red = limitar(p.reducao, 0, 100) / 100, onl = limitar(p.online, 0, 100) / 100;
  // Consultas recuperadas por mês = consultas × faltas × redução.
  const recup = p.consultas * faltas * red;
  // Receita extra por mês e em 12 meses.
  const mes = recup * p.valor, ano = mes * 12;
  // Horas de telefone liberadas por mês e quanto isso vale em tempo da equipe.
  const horas = p.consultas * onl * p.minutos / 60;
  // Retorno sobre a mensalidade (vazio se a mensalidade for 0) e consultas para a mensalidade se pagar.
  const retorno = p.mensalidade > 0 ? mes / p.mensalidade : null;
  const equilibrio = p.mensalidade > 0 && p.valor > 0 ? Math.max(1, Math.ceil(p.mensalidade / p.valor)) : null;
  return { recup, mes, ano, horas, tempo: horas * p.hora, retorno, equilibrio, liquidoAno: (mes - p.mensalidade) * 12, faltasHoje: p.consultas * faltas };
}
// Desenha o simulador dentro de #simBox e liga os campos.
function montarSimulador() {
  const box = $('#simBox');
  // Formulário à esquerda e resultados à direita.
  box.innerHTML = `<div class="sim"><div class="sim-form"><div class="sim-cen" id="simCen" role="group" aria-label="Cenários">${CENARIOS_SIM.map(([n, r]) => `<button type="button" class="btn sec peq" data-red="${r}">${n} (${r}%)</button>`).join('')}</div>`
    + CAMPOS_SIM.map(([k, rot, ini, un, dica]) => `<label for="sim_${k}">${rot}${dica ? ` <span class="msg">(${dica})</span>` : ''}</label><div class="sim-linha"><input id="sim_${k}" inputmode="decimal" value="${ini}" autocomplete="off"><span class="msg">${un}</span></div>`).join('')
    + `</div><div class="sim-res"><div class="sim-grande"><small>Receita recuperada em 12 meses com menos faltas</small><strong id="sAno"></strong><span id="sLiq"></span></div>`
    + `<div class="sim-cards"><div class="pit-card"><small>Consultas recuperadas por mês</small><strong id="sRec"></strong><span class="msg" id="sRecD"></span></div><div class="pit-card"><small>Receita extra por mês</small><strong id="sMes"></strong><span class="msg">antes de descontar a mensalidade</span></div><div class="pit-card"><small>Retorno sobre a mensalidade</small><strong id="sRoi"></strong><span class="msg" id="sRoiD"></span></div><div class="pit-card"><small>Horas liberadas por mês</small><strong id="sHor"></strong><span class="msg" id="sHorD"></span></div></div>`
    + `<div class="pit-card"><h3>Ganho líquido em 12 meses, por cenário</h3><div id="simGraf"></div></div>`
    + `<details class="pit-duvida"><summary>Como calculamos</summary><p>Consultas recuperadas = consultas × taxa de faltas × redução. Receita extra = recuperadas × valor da consulta. Horas liberadas = consultas × % feitas pelo paciente × minutos ÷ 60. O tempo liberado não entra no retorno.</p></details>`
    + `<p class="msg">Estimativa feita com os números informados, sem garantia de resultado. A redução de faltas depende de cada clínica e deve ser medida na sua clínica.`
    + `<p><button type="button" class="btn sec" id="simCopiar">Copiar resumo</button></p></div></div>`;
  // Lê todos os campos e devolve as premissas.
  const ler = () => Object.fromEntries(CAMPOS_SIM.map(([k]) => [k, lerNum($('#sim_' + k).value)]));
  // Atualiza todos os números e o gráfico.
  const atualizar = () => {
    const p = ler(), r = calcSim(p);
    $('#sAno').textContent = reais(r.ano);
    $('#sLiq').textContent = `Depois de pagar 12 mensalidades (${reais(p.mensalidade * 12)}): ${reais(r.liquidoAno)}.`;
    $('#sRec').textContent = nBR(r.recup, r.recup < 10 ? 1 : 0);
    $('#sRecD').textContent = `de ${nBR(r.faltasHoje)} faltas por mês`;
    $('#sMes').textContent = reais(r.mes);
    $('#sRoi').textContent = r.retorno === null ? '—' : nBR(r.retorno, 1) + 'x';
    $('#sRoiD').textContent = r.equilibrio === null ? '' : `a mensalidade se paga com ${r.equilibrio} consulta(s) recuperada(s) por mês`;
    $('#sHor').textContent = nBR(r.horas, 1);
    $('#sHorD').textContent = `equivale a ${reais(r.tempo)} por mês de tempo da equipe`;
    // Marca o botão do cenário que bate com a redução digitada.
    document.querySelectorAll('#simCen button').forEach((b) => b.setAttribute('aria-pressed', String(Math.round(p.reducao) === +b.dataset.red)));
    // Gráfico de barras HTML: um cenário por linha, com a largura proporcional ao ganho.
    const vals = CENARIOS_SIM.map(([n, red]) => [n, red, calcSim({ ...p, reducao: red }).liquidoAno]);
    const max = Math.max(1, ...vals.map((v) => Math.abs(v[2])));
    $('#simGraf').innerHTML = vals.map(([n, red, v]) => `<div class="sim-barra"><span>${n} (${red}%)</span><div class="sim-trilho"><i class="${v < 0 ? 'neg' : ''}" style="width:${Math.max(2, Math.abs(v) / max * 100)}%"></i></div><b>${reais(v)}</b></div>`).join('');
  };
  // Qualquer digitação recalcula.
  box.addEventListener('input', atualizar);
  // Botões de cenário preenchem a redução de faltas.
  $('#simCen').onclick = (ev) => { const b = ev.target.closest('button'); if (!b) return; $('#sim_reducao').value = b.dataset.red; atualizar(); };
  // Copiar resumo para a área de transferência.
  $('#simCopiar').onclick = seguro(async () => {
    const p = ler(), r = calcSim(p);
    const txt = `Simulação AgendaFácil\nConsultas por mês: ${nBR(p.consultas)} | Valor médio: ${reais(p.valor)} | Faltas: ${nBR(p.faltas)}% | Redução esperada: ${nBR(p.reducao)}%\nConsultas recuperadas por mês: ${nBR(r.recup, 1)}\nReceita extra por mês: ${reais(r.mes)}\nReceita extra em 12 meses: ${reais(r.ano)}\nDepois de 12 mensalidades: ${reais(r.liquidoAno)}\nHoras liberadas por mês: ${nBR(r.horas, 1)}\nEstimativa sem garantia de resultado.`;
    await navigator.clipboard.writeText(txt); aviso('Resumo copiado.');
  });
  atualizar();
}
// Página 'Para clínicas': liga o simulador, o contato e, se houver, os depoimentos.
function pgPitClinicas() {
  // Desenha o simulador de ganho.
  montarSimulador();
  // Escreve o contato (troque os dados em CONTATO).
  $('#contatoBox').innerHTML = `Contato: <a href="mailto:${esc(CONTATO.email)}">${esc(CONTATO.email)}</a> · ${esc(CONTATO.telefone)}`;
  // Depoimentos: só aparecem se a lista tiver itens.
  if (DEPOIMENTOS.length) {
    $('#depBox').innerHTML = DEPOIMENTOS.map((d) => `<div class="pit-card"><p>“${esc(d.texto)}”</p><p class="msg">${esc(d.nome)} · ${esc(d.clinica)}</p></div>`).join('');
    $('#depoimentos').hidden = false;
  }
}
// Página 'Para pacientes': é só conteúdo, não precisa de lógica.
function pgPitPacientes() {}

// Página pública da clínica (pages/clinica.html?id=N): qualquer pessoa com o link vê, sem login.
async function pgClinicaPublica() {
  // Número da clínica na URL.
  const id = +new URLSearchParams(location.search).get('id'), box = $('#perfilPub');
  // Sem número válido, avisa.
  if (!id) { box.innerHTML = '<h1>Clínica não encontrada</h1><p class="lead">O link está incompleto.</p>'; return; }
  try {
    const c = await api.get(`/clinicas/${id}/perfil`);
    // Título da aba com o nome da clínica.
    document.title = c.nome + ' · AgendaFácil';
    // Lista de profissionais (com unidade, quando houver).
    const profs = c.profissionais.length ? '<div class="grade3" style="text-align:left">' + c.profissionais.map((p) => `<div class="pit-card"><h3>${esc(p.nome)}</h3><p>${esc(p.especialidade)}${p.unidade ? ' · ' + esc(p.unidade) : ''}</p></div>`).join('') + '</div>' : '<p class="msg">Os profissionais aparecerão aqui quando tiverem horários cadastrados.</p>';
    const unis = c.unidades.length ? '<h2>Unidades</h2><div class="grade3" style="text-align:left">' + c.unidades.map((u) => `<div class="pit-card"><h3>${esc(u.nome)}</h3><p>${esc(u.endereco || '')}</p></div>`).join('') + '</div>' : '';
    box.style.maxWidth = '980px';
    box.innerHTML = `<p class="pit-selo">Agende online</p><h1>${esc(c.nome)}</h1>${c.descricao ? `<p class="lead">${esc(c.descricao)}</p>` : ''}<p>${c.endereco ? esc(c.endereco) : ''}${c.endereco && c.telefone ? ' · ' : ''}${c.telefone ? esc(c.telefone) : ''}</p><p class="pit-acoes"><a class="btn pilula" href="agendar.html?clinica=${c.id}">Agendar consulta</a></p>${unis}<h2 style="margin-top:2rem">Profissionais</h2>${profs}`;
  } catch (e) { box.innerHTML = `<h1>Clínica não encontrada</h1><p class="lead">${esc(e.message)}</p>`; }
}

// Quando a página termina de carregar...
document.addEventListener('DOMContentLoaded', () => {
  // Quem já está logado não precisa ver login/cadastro: vai direto para a própria tela.
  const logado = usuarioLogado();
  // Quem já está logado é levado direto ao painel ou à tela de agendar.
  const pagina = document.body.dataset.page;
  const temSessao = logado && sessionStorage.getItem('af_token');
  // Login e acesso: quem já está logado vai direto para a própria tela.
  // Os cadastros NÃO redirecionam: quem quer cadastrar uma clínica (ou criar conta) estando logado em outra conta
  // vê um aviso com a opção de sair, em vez de ser mandado para a agenda sem explicação.
  const cadastroBloqueado = temSessao && ((pagina === 'cadastro-clinica') || (pagina === 'cadastro' && logado.perfil === 'admin_clinica') || (pagina === 'cadastro' && logado.perfil === 'paciente'));
  if (temSessao && ['acesso', 'login'].includes(pagina)) {
    location.replace(logado.perfil === 'admin_clinica' ? base() + 'pages/painel.html' : base() + 'pages/agendar.html'); return;
  }
  // ...liga os atalhos de rolagem (se a página tiver)...
  ativarAtalhos();
  // ...as máscaras de CPF, CNPJ e telefone...
  ativarMascaras();
  // ...e o botão 'Mostrar senha' nos campos de senha.
  ativarMostrarSenha();
  // ...desenha a barra do topo e o rodapé...
  renderTopo(); renderRodape();
  // ...liga o sino de avisos do paciente e as animações de entrada...
  montarSino(); ativarRevelar();
  // ...escolhe a função da tela pelo data-page do <body>...
  const pg = { inicio: pgInicio, esqueci: pgEsqueci, redefinir: pgRedefinir, 'alterar-senha': pgAlterarSenha, acesso: pgAcesso, login: pgLogin, cadastro: pgCadastro, 'cadastro-clinica': pgCadastroClinica, agendar: pgAgendar, meus: pgMeus, painel: pgPainel, confirmar: pgConfirmar, 'pit-clinicas': pgPitClinicas, 'pit-pacientes': pgPitPacientes, 'clinica-publica': pgClinicaPublica }[document.body.dataset.page];
  // ...e executa (mostrando qualquer erro na tela).
  if (cadastroBloqueado) { avisoJaLogado(logado, pagina); return; }
  if (pg) seguro(pg)();
});

// Tela de aviso dos cadastros quando já existe alguém logado neste navegador.
function avisoJaLogado(u, pagina) {
  const caixa = document.querySelector('.estreito') || document.querySelector('main');
  const tipo = u.perfil === 'admin_clinica' ? 'a clínica' : 'paciente';
  const casa = u.perfil === 'admin_clinica' ? base() + 'pages/painel.html' : base() + 'pages/agendar.html';
  const oQue = pagina === 'cadastro-clinica' ? 'cadastrar uma clínica' : 'criar uma conta de paciente';
  caixa.innerHTML = `<h1>Você já está conectado</h1>
    <div class="card"><p>Você entrou como <b>${esc(u.nome || u.email || '')}</b> (${esc(tipo)}). Para ${oQue}, saia desta conta primeiro.</p>
    <p style="display:flex;gap:.6rem;flex-wrap:wrap;margin-top:1rem"><button class="btn pilula" id="sairCadastrar" type="button">Sair e ${pagina === 'cadastro-clinica' ? 'cadastrar clínica' : 'criar conta'}</button>
    <a class="btn sec pilula" href="${casa}">${u.perfil === 'admin_clinica' ? 'Voltar ao painel' : 'Voltar para agendar'}</a></p></div>`;
  $('#sairCadastrar').onclick = () => { sair(false); location.reload(); };
}
