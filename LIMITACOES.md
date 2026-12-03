# Limitações e pontos que precisam do seu teste

Lista honesta do que **não foi verificado** ou **não existe**. Ao testar, anote o que falhar e me envie a mensagem de erro.

## 1. O que NUNCA foi executado de verdade
| Item | Situação | Como testar |
|---|---|---|
| **MySQL/MariaDB real** | Todo o código foi testado com SQLite (esquema equivalente escrito à mão) e com o modo demonstração (mock). Nunca rodou em MySQL. Pode haver diferença de sintaxe ou de tipo. | Importe `agendafacil_apresentacao.sql` no XAMPP e rode `php tools\testar_banco.php http://localhost/agendafacil/api` |
| `database/atualizar_banco.sql` | Nunca executado. Usa `ADD COLUMN IF NOT EXISTS` (MariaDB 10.0.2+). Não cria a chave estrangeira profissional→unidade (um banco atualizado fica com 18 chaves em vez de 19; o teste avisa, não falha). | Rode num banco copiado de uma versão anterior |
| Esquemas `.sql` completos | Conferidos por leitura e por script, não importados em MySQL | Importar no phpMyAdmin |
| **Simulador em CustomTkinter** (`simulador_agendafacil`) | A conta (`calculo.py`) tem testes; a **janela nunca foi aberta** | Rodar `executar.bat` |
| **Instalador .exe** | Não foi gerado (não há como compilar aqui) | Gerar no seu Windows com PyInstaller |
| E-mail de verdade (`mail()`) | Só testado em modo `log`. Pode cair no spam ou ser bloqueado pela hospedagem | Trocar para `email` e enviar para você mesmo |
| WhatsApp Cloud API | Código existe, nunca testado com conta real | Só se for contratar a API da Meta |
| Hospedagem real (HTTPS, `.htaccess`, cron) | Guia escrito, nunca seguido numa hospedagem | Seguir `docs/hospedagem.md` |

## 2. Funcionalidades incompletas por decisão
- **Ocupação da agenda** não desconta bloqueios (férias, feriados): clínica com muitos bloqueios aparece com ocupação menor do que a real.
- **Reaproveitamento da lista de espera** não é medido nos Indicadores.
- **Várias unidades é básico**: a unidade fica no profissional, aparece na lista de profissionais, ao agendar e na página pública. Não há agenda, relatório ou filtro por unidade.
- **Planos**: limites e preços (R$ 79 / R$ 149 / rede) são **sugestões**; não existe cobrança, nota nem troca de plano pela tela (troca-se direto no banco). No modo demonstração os limites são fixos no código.
- **Importação por CSV**: só profissionais. Pacientes não podem ser importados, pois cada conta precisa de senha própria e consentimento (LGPD).
- **Lembretes** continuam sendo disparados pelo botão do painel ou pelo cron; sem cron configurado nada sai sozinho.
- **QR code** do perfil público: não implementado (só copiar o link).
- **Pagamentos online, prontuário e teleconsulta**: não existem.

## 2b. Novidades da última rodada (calendário, avisos, animações, CPF)
- **Calendário:** só visão de mês (sem semana, sem arrastar consulta para remarcar). O painel mostra todos os profissionais juntos, sem filtro por profissional. Dia com muitas consultas mostra 2 marcas e "+N".
- **Rota nova `GET /clinica/agenda-mes`:** testada em SQLite e no modo demonstração, **não em MySQL real** (o `testar_banco.php` agora confere, rode-o).
- **Calendário da página inicial:** consultas inventadas, só ilustração.
- **Sino de avisos:** os avisos são calculados no navegador a partir das consultas (próximos 7 dias, confirmação e vaga liberada). Não há aviso quando o site está fechado, nem push no celular. O "visto" fica salvo só naquele navegador. A notificação do navegador depende da permissão da pessoa e do aparelho (em alguns celulares não funciona). Quem já recebe lembrete por e-mail ou WhatsApp continua dependendo da configuração descrita em `docs/lembretes-whatsapp.md`.
- **Google Agenda:** não foi integrado (nem o botão "Adicionar ao Google Agenda" nem o arquivo .ics).
- **Animações:** conferidas em navegador automatizado (computador e celular simulados, tema claro e escuro no painel). A fluidez em celular real e em aparelhos fracos eu não consigo avaliar. Quem ativa "reduzir movimento" no sistema não vê as animações.
- **CPF:** removido do cadastro do paciente, da API e dos textos. A coluna `cpf` continua no banco (vazia nas contas novas). Contas antigas de demonstração ainda têm CPF gravado.

## 2c. Política de privacidade (versão 2.0)
- É um **modelo bem completo, mas não é parecer jurídico**. Eu não sou advogado e não posso garantir conformidade legal. Antes de usar com clientes reais, um profissional de direito deve revisar, principalmente: os papéis de controlador e operador, as bases legais, a guarda dos dados e o foro.
- Os campos **[entre colchetes]** (razão social, CNPJ, endereço, encarregado/DPO, e-mail, hospedagem, foro, prazo de backup) precisam ser preenchidos por vocês. Remova também o aviso azul do topo depois da revisão.
- **A política promete direitos que o sistema ainda não faz sozinho**: não existe botão para o titular exportar ou excluir os dados. Hoje isso seria feito manualmente (pedido por e-mail e ajuste no banco). Precisa existir uma pessoa e um procedimento para responder em até 15 dias.
- O texto afirma que sessões expiram, que há limite de tentativas de login e que as senhas são criptografadas: isso é verdade no código atual. Já "registros de acesso por 6 meses" depende da hospedagem, confirme com ela.
- Também seria prudente ter **Termos de uso** (não existem ainda) e um contrato entre o AgendaFácil e cada clínica definindo as responsabilidades de cada lado.

## 3. Dados e números que são hipótese
- O histórico de 5 anos do modo demonstração é **fictício** (gerado por código). Não use como prova de resultado.
- O simulador de ganho assume uma redução de faltas de **30%**: é hipótese a validar com clínicas reais, e os valores de exemplo (consulta, faltas) também.
- Promessas comerciais da página "Para clínicas" (teste de 30 dias sem cobrança, ajuda humana na configuração, migração) só valem se a equipe conseguir cumprir.
- Os pits e flashcards não foram revisados por nenhuma pessoa de fora.

## 4. Antes de divulgar de verdade
- Trocar o e-mail e o telefone **de exemplo** (`CONTATO` em `js/main.js`).
- `DEPOIMENTOS` está vazio: a seção fica escondida. Só preencher com depoimento real e autorizado.
- A página pública da clínica mostra nome, endereço, telefone, descrição e profissionais **sem login**; a clínica deve estar ciente.
- Os CSV exportados trazem nome e telefone de pacientes: cuidado com LGPD (guardar e compartilhar com critério).
- Política de privacidade e termos de uso devem ser revisados por quem entende de LGPD.

## 5. Visual e publicação
- Conferido em navegador automatizado: tema claro, computador e celular. O tema escuro só foi visto em parte; outros navegadores e celulares reais não.
- O site no Cloudflare usa somente o pacote demonstração (`USE_MOCK` ligado, dados no navegador). Se a página publicada não refletir a versão nova, pode ser cache ou pasta/repositório errado: não foi possível confirmar daqui.

## 6. Como me avisar
Para cada falha, me mande: (1) o que clicou, (2) a mensagem na tela ou no console do navegador (F12), (3) a linha `FALHA` do `testar_banco.php`. Com isso corrijo sem alterar a interface do site.
