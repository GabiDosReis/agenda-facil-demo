# agenda_facil_demo# AgendaFácil

Sistema de **agendamento de consultas** para clínicas e consultórios. O paciente escolhe a clínica, o profissional e um horário livre, e a clínica organiza a agenda do dia, os horários de trabalho, os bloqueios e os lembretes.

Projeto integrador do curso Técnico em Informática (SENAC).

> **Esta é a versão de demonstração.** Ela roda só no navegador, sem PHP e sem banco de dados. Os dados de teste ficam guardados no navegador de cada visitante e não são compartilhados entre pessoas.

**Demonstração online:** https://agenda-facil-demo.gabihenriques04.workers.dev

## Como testar

| Quem | Como entrar |
|---|---|
| **Clínica** | Em **Entrar > Uso clínico**: `admin@clinica.com` / `admin123` |
| **Paciente** | Em **Criar conta > Uso pessoal**, cadastre um paciente de teste e entre com ele |

O aviso amarelo sobre "senha de exemplo" aparece de propósito: o sistema avisa quando a conta usa uma senha pública.

## O que o sistema faz

**Para o paciente**
- Escolhe a clínica, a especialidade, o profissional e o tipo de consulta (consulta ou retorno).
- Vê só os horários livres, que o sistema monta conforme a duração de cada tipo de consulta.
- Agenda, reagenda e cancela consultas, e entra na lista de espera quando não há vaga.
- Confirma ou cancela a presença pelo link do lembrete.

**Para a clínica**
- Cadastra profissionais, tipos de consulta e horários de trabalho (expediente).
- Vê a agenda do dia e registra presença (compareceu ou faltou).
- Cria bloqueios (férias, feriados, ausências) e acompanha a lista de espera.
- Envia lembretes pelo WhatsApp e acompanha relatórios, com taxa de faltas por profissional e por dia.

**Em geral**
- Telas separadas para uso pessoal e uso clínico.
- Recuperação e troca de senha, com aviso para senhas de exemplo.
- Tema claro e escuro.
- Versão de celular com menu lateral e barra de atalhos.
- Máscaras de CPF, CNPJ e telefone.

## Tecnologias

- **Front-end:** HTML, CSS e JavaScript puro, sem frameworks.
- **Back-end (versão completa):** PHP 8 com PDO, arquitetura MVP + DAO.
- **Banco de dados (versão completa):** MySQL / MariaDB, 13 tabelas com chaves estrangeiras.
- **Segurança:** senhas com bcrypt, sessões por token (só o hash é guardado), bloqueio por tentativas de login e confirmação de horário no servidor para evitar conflitos.
- **Fontes:** Fraunces, Lora e Source Serif 4 (licença OFL).

## Sobre esta versão

O arquivo `js/api.js` está com `USE_MOCK: true`. Isso faz o site usar uma API simulada (`js/mock.js`), guardada no navegador, no lugar do servidor PHP. Por isso a demonstração não precisa de hospedagem com PHP.

A **versão completa**, com a API em PHP e o banco MySQL, fica fora deste repositório. Ela usa as pastas `api/` e `database/` e roda em XAMPP ou em uma hospedagem PHP.

## Como rodar no seu computador

1. Baixe este repositório (**Code > Download ZIP**) e extraia.
2. Abra o `index.html` no navegador, ou use um servidor simples na pasta, por exemplo `python -m http.server 8000`, e acesse `http://localhost:8000`.

## Estrutura

```
index.html        Página inicial
pages/            Telas: acesso, login, cadastro, agendar, meus agendamentos, painel da clínica etc.
css/style.css     Estilos (tema claro e escuro, versão de celular)
js/main.js        Lógica das telas
js/api.js         Comunicação com a API
js/mock.js        API simulada usada na demonstração
img/              Logo e favicon
fonts/            Fontes do site
```

## Publicação

Esta demonstração é publicada no Cloudflare, ligado a este repositório pelo GitHub. Cada alteração enviada para a branch `main` gera um deploy novo.

## Licença e créditos

Projeto de estudo. As fontes Fraunces, Lora e Source Serif 4 seguem a licença SIL Open Font License. O texto da licença está na pasta `fonts/`.
