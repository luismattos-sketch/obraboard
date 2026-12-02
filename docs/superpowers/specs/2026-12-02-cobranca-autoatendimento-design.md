# Épico 7 — Cobrança por autoatendimento, teste de 30 dias e página de vendas

Data: 2026-12-02 · Origem: brainstorming com o Luis (sessões de 02/12) · Simulação de apoio: `docs/testes/2026-12-02-simulacao-planos/relatorio.md`

## Intenção

O Luis quer **encerrar a construção do app e focar na venda**. O épico 7 é o último bloco de código. O cliente
chega frio (posts no LinkedIn/Instagram, e-mails frios feitos por agentes), cria a conta, testa 30 dias com tudo
liberado, assina com cartão no Mercado Pago, e o app libera/limita sozinho — sem o Luis no meio.

Público: empreiteiras que servem indústria (montagem, manutenção, paradas); cliente-alvo é a **média** (3–5
contratos, tem planejador). Dor a atacar: **atraso da obra** e **registro/controle da obra**. "RDO" e "LPS" não
vão em títulos (RDO soa simplório; LPS é pouco conhecido) — aparecem só no detalhe.

## Metas

- Conta nova entra em **teste de 30 dias**, até 3 obras, tudo liberado (todas as IAs, logo), **sem cartão**.
- Assinatura automática no **Mercado Pago** (cartão), mensal ou anual, com preço de fundador.
- Fim do teste sem assinar, ou assinatura que caiu: obras ficam **só consulta** — nada é apagado.
- **Obra de exemplo** preenchida em toda conta nova, para o teste mostrar valor no primeiro minuto.
- **Página de vendas** em frentia.com.br que converte visitante frio em teste.

## Não-metas

- Sem plano grátis permanente (decidido: trocado pelo teste de 30 dias).
- Sem PIX/boleto/nota fiscal automáticos. Assinatura automática do MP é só cartão; quem não tem cartão vai para
  "fale conosco". Nota fiscal é com o contador do Luis.
- Sem anúncios (AdSense recusado: receita irrisória, aparece no quadro da TV/no link do fiscal, pesa no celular).
- Sem plano Empresa (>5 obras) por autoatendimento — "fale conosco" (WhatsApp/e-mail).
- Sem rosto/nome do Luis na página (decisão dele, por ora).
- Sem cálculo proporcional (pró-rata) na troca de plano.

## Anti-metas (seria fracasso mesmo funcionando)

- Cliente **perder dado** ou o campo parar de lançar no meio da semana por falha de cobrança.
- Cobrar errado (cobrar sem liberar, liberar sem cobrar por perda de aviso do MP).
- O Frentia ver ou guardar dados de cartão.

## Planos e preços (decididos)

| Plano | Obras ativas | Mensal | Mensal fundador* | Anual |
|---|---|---|---|---|
| Teste | até 3 | 30 dias grátis, sem cartão | — | — |
| 1 obra | 1 | R$ 149 | R$ 99 | 10× o mensal |
| 3 obras | até 3 | R$ 349 | R$ 249 | 10× o mensal |
| 5 obras | até 5 | R$ 499 | R$ 349 | 10× o mensal |
| Acima de 5 | — | fale conosco | — | — |

\* Preço de fundador: vale para quem assinar enquanto a oferta estiver ligada; fica **gravado na assinatura por 12
meses** (depois, preço cheio). A oferta é ligada/desligada por configuração do Luis.

Todos os planos pagos (e o teste) têm o mesmo conteúdo: logo da empresa no RDO, todas as IAs, tudo do app. Só muda o
número de obras ativas. Limites diários de IA por obra caem para **3/dia** na pré-programação e nas restrições
prováveis (hoje 10; pior caso medido ≈ R$ 210/obra/mês, uso normal ≈ R$ 5).

## Abordagens consideradas (cobrança)

- **A — Assinatura com checkout do próprio Mercado Pago (escolhida).** O cliente vai à página do MP, digita o
  cartão lá; o MP cobra sozinho e avisa o Frentia (webhook). O Frentia nunca toca no cartão. Checagem periódica
  confere as assinaturas no MP caso um aviso se perca. Contra: o cliente sai do app por um instante.
- B — Formulário de cartão dentro do Frentia (checkout transparente). Melhor experiência, mas mais código e mais
  casos de erro (recusa, 3DS) tratados por nós. Pouco ganho agora.
- C — Cobrança avulsa mensal com lembrete (aceita PIX/boleto). Não é automática; descartada pelo Luis.

Registrado também: eu recomendei cobrança manual nos primeiros ~10 clientes; o Luis decidiu que a cobrança é
automática desde o início (inegociável).

## Situação da conta (regras)

Estados da empresa: **em teste** → **assinante** → (**carência**) → **só consulta**; também **só consulta** direto
quando o teste acaba sem assinatura.

- **Em teste:** 30 dias a partir da criação da empresa; até 3 obras ativas; aviso discreto "faltam N dias" e
  botão "Assinar". Contas que já existem hoje (antes do épico) começam um teste de 30 dias na data em que o épico
  for ao ar.
- **Assinante:** limite = obras do plano. Criar obra além do limite é bloqueado com convite a mudar de plano ou
  encerrar uma obra.
- **Carência:** cobrança recusada → 7 dias com aviso no topo ("atualize o cartão"), tudo funcionando. O MP tenta
  de novo sozinho nesse período.
- **Só consulta:** vê e baixa tudo (RDOs, relatórios, histórico, quadro); não lança nada novo (planejador, link
  do campo, TV mostram "Obra pausada — fale com o planejador"). Ao assinar, volta tudo na hora.
- **Excesso de obras** (ex.: teste com 3 obras, assina o plano de 1): o cliente escolhe quais ficam ativas; as
  demais ficam só consulta até ele encerrar alguma ou subir de plano.
- **Encerrar obra (novo):** obra arquivada, só consulta, fora do limite. Pode reabrir se houver vaga no plano.
- **Troca de plano:** vale na hora; novo valor na próxima cobrança; sem pró-rata.
- **Cancelamento:** vale até o fim do período pago; depois, só consulta.
- Quem assina/troca/cancela: membro da empresa (hoje todo membro tem papel `dono`).

## Obra de exemplo

Toda conta nova ganha uma obra de exemplo já preenchida: montagem industrial fictícia com ~3 semanas de histórico
(programações, PPC, efetivo/HH, paradas por causa, extras com ciência, restrições, quadro, Relatório da Obra),
datas relativas ao dia da criação. Marcada como exemplo, **não conta no limite**, removível com um toque, rótulo
visível "Obra de exemplo". Contas existentes não ganham (ou ganham por botão — decisão do construtor).

## Página de vendas (frentia.com.br)

Visitante frio, no celular, vindo de post ou e-mail. Estrutura proposta e aceita:

1. Título na dor: obra industrial no prazo e tudo registrado (texto final a definir na execução).
2. Três dores curtas (atraso descoberto tarde; hora parada/extra sem registro = prejuízo; planilha e WhatsApp não
   mostram quem travou o quê).
3. Como funciona em 3 passos com **telas reais** (das capturas automáticas do manual).
4. Para quem: empreiteiras de montagem, manutenção e paradas.
5. Preços (tabela acima, com fundador e anual).
6. Confiança sem rosto: "sem cartão", "cancele quando quiser", "seus dados são seus — baixe tudo em PDF",
   "fale com a gente pelo WhatsApp".
7. Perguntas frequentes e botão "Testar 30 dias grátis" repetido.

"Feito com Frentia · frentia.com.br" discreto no rodapé do RDO durante o teste.

## Ordem de entrega (um item por vez, cada um com manual, capturas e Novidades)

1. **7.1 Situação da conta** — teste de 30 dias, limites de obras, só consulta, encerrar obra (sem cobrança ainda).
2. **7.2 Assinatura Mercado Pago** — planos, fundador, anual, webhook + checagem periódica, carência, troca e
   cancelamento.
3. **7.3 Logo da empresa no RDO** (antigo 7.6) + "Feito com Frentia" no teste.
4. **7.4 Obra de exemplo.**
5. **7.5 Página de vendas.**

## Restrições

- Next.js desta versão difere do conhecido — ler `node_modules/next/dist/docs/` antes de codar.
- Nunca `localStorage`/`sessionStorage`; estado oficial no Supabase.
- Migrations: conferir o maior número em `supabase/migrations` antes de criar; aplicar em dev e prod com OK do
  Luis (`npx supabase db query --remote=<ref> --yes -f`).
- Variáveis na Vercel via Bash (PowerShell põe BOM). Credenciais do MP (acesso + segredo do webhook) como env.
- Agendamento reaproveita o padrão do pg_cron de lembretes (segredo no Vault).
- Atualizar Vercel ao fim de cada item. Termo "Responsável", nunca "encarregado"; evitar "pleito".
- Termos de uso/privacidade precisam citar a assinatura, o teste e o que acontece com os dados no "só consulta".

## Decisões minhas após a revisão (Luis pode corrigir)

- **Assinatura por cliente no MP** (não plano pré-cadastrado): cada assinatura guarda valor e data; ao completar 12
  meses de fundador, a checagem periódica atualiza o valor para o cheio pela API do MP (avisar o cliente antes).
- **Oferta de fundador** ligada/desligada numa tabela de configuração no Supabase (não env). Quem cancela e reassina
  com a oferta desligada paga o preço cheio.
- **Links públicos no só consulta:** link do campo e lançamentos bloqueados; quadro da TV mostra "Obra pausada";
  link do fiscal (`/c/`) continua permitindo **dar ciência** em extras já registrados (é registro do cliente sobre o
  passado e protege os dois lados).
- **Contas existentes:** todas começam teste de 30 dias no lançamento; há um estado **cortesia** (sem limite, sem
  cobrança) que o Luis liga manualmente para a conta dele de demonstração/uso próprio.
- **Excesso de obras sem escolha:** até o cliente escolher, ficam ativas as N obras com lançamento mais recente; ele
  pode trocar a qualquer momento.
- **Obra de exemplo:** comporta-se como obra normal (aparece no quadro, segue o estado da conta), só não conta no
  limite.

## Decididos com o Luis após a revisão

- **Anual:** cancelamento com reembolso integral em até 7 dias da primeira cobrança (art. 49 do CDC); depois, sem
  reembolso, vale até o fim do ano pago. Troca de plano no anual só na renovação (antes disso, "fale conosco").
  Mensal: troca vale na hora, sem pró-rata.
- **Conta Mercado Pago:** o Luis tem conta PF. Credenciais de teste (sandbox) são pré-requisito do 7.2; 7.1 e
  7.3–7.5 não dependem do MP. Ver alerta PF × PJ abaixo.

## Alerta: conta PF × PJ (fora do código)

Assinaturas ficam presas à conta MP que as criou: trocar de PF para PJ depois obriga cada cliente a assinar de novo.
Cliente empresa costuma exigir nota fiscal. Recomendação: decidir PF ou PJ **antes** de lançar a cobrança (falar
com contador; desenvolvimento de software provavelmente não cabe no MEI).

## Deixado ao construtor

Modelo de dados (onde guardar plano, estado, datas e o vínculo com a assinatura do MP); forma de bloquear
lançamentos no só consulta (servidor/RLS, não só esconder botões); detalhes da API de assinaturas do MP
(planos pré-cadastrados ou assinatura por cliente, ciclo anual); como gerar a obra de exemplo (provavelmente
reaproveitando dados das capturas do manual); textos finais da página de vendas.
