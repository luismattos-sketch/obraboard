# Painel de administração (contas) — design curto

Data: 2026-12-02

## Por quê
O Luis quer acompanhar e controlar as contas do Frentia pela própria conta (luismattos@gmail.com):
ver quem está usando de verdade, perceber novos cadastros e agir em cada conta — por exemplo,
dar cortesia a um amigo — sem ir ao painel do Supabase.

## Objetivos
- Página `/admin` visível e acessível **só** para o administrador.
- Lista de todas as contas (cada usuário = uma empresa, papel "dono") com: **nome da empresa**,
  **e-mail cadastrado**, data de cadastro, situação (teste com dias restantes / assinante N obras /
  cortesia / só consulta), **último uso**, nº de obras abertas.
- Ordenada pelos cadastros mais novos.
- Resumo no topo: novos (7 dias), usando (7 dias), em teste, pagantes, cortesia.
- Ações por conta: **ligar/desligar cortesia** e **estender teste por N dias**.

## Não-objetivos
- Bloqueio de conta → backlog (item novo, sem decisão sobre o que bloquear: entrada e/ou links públicos).
- Aviso por e-mail de novo cadastro (o app não envia e-mail próprio hoje) — próximo passo se fizer falta.
- Mexer em assinatura do Mercado Pago pelo painel.
- Vários administradores / equipe de suporte.

## Antiobjetivos
- Qualquer caminho em que um cliente consiga ver dados de outro, ou em que esconder o menu seja a única proteção.

## Abordagens consideradas
- **A — administrador por e-mail em variável de ambiente (escolhida pelo Luis).** `ADMIN_EMAILS` na
  Vercel; checagem no servidor em cada página e ação; leitura com o cliente de serviço
  (`criarClienteAdmin`). Não toca RLS. Trocar admin = mudar env.
- B — flag de admin no banco com políticas RLS liberando tudo: preparado para equipe, mas mexe nas
  regras de todas as tabelas; risco de vazamento alto para um ganho que não existe hoje.
- C — só o painel do Supabase: zero código, mas sem "último uso" nem botões; é o que já não atende.

## Decisões (do Luis)
- Abordagem A.
- Mostrar nome da empresa e e-mail.
- Bloqueio fica para depois (backlog).

## Decisões minhas (corrigíveis)
- **Último uso = último lançamento**, não último login (sessão fica salva por semanas). Fonte: o mais
  recente `updated_at` entre turnos, semanas (programação) e atividades (lançamento no campo) das obras da empresa; sem nenhum → "nunca".
  O login (`last_sign_in_at`) pode aparecer como informação secundária.
- "Usando (7 dias)" = contas com último uso nos últimos 7 dias.
- Estender teste: `teste_ate = max(agora, teste_ate) + N dias`; botões rápidos 7 / 30 dias.
- Não-admin que abre `/admin` recebe 404 (`notFound()`), não "acesso negado".
- Link "Administração" no menu lateral só aparece para o admin.
- E-mail vem de `auth.users` via Admin API (`auth.admin.listUsers`), cruzado com `membros`.
- Sem migration, se as consultas couberem com o cliente de serviço (volume pequeno de contas).
- Manual/Novidades: não entram — a página não existe para o usuário comum.
- Bloqueio entra em `docs/backlog.md` (seção Épico 7 ou Demais) e na planilha "Backlog Frentia".

## Para o construtor decidir
- Layout exato da tabela no celular (cartões em vez de tabela é aceitável).
- Se a contagem de "último uso" vira uma RPC/view (aí com migration) por desempenho.
- Comparação do e-mail sem diferenciar maiúsculas; lista no env separada por vírgula.
