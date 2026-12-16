# 7.8 Troca de plano sem brecha — desenho curto

**Por quê:** hoje (7.2) a troca no mensal vale na hora e o novo valor só entra na próxima cobrança, sem diferença. Dá para pagar R$ 149 (1 obra), subir para 5, usar o mês e descer antes da próxima cobrança — todo mês. Fechar isso antes de ligar a cobrança real, sem atrapalhar quem precisa de mais uma obra hoje.

**Objetivo:** subir e descer no mesmo período passa a custar o que foi usado; cancelar depois de subir não deixa o plano maior de graça.
**Fora:** anual (segue só na renovação, pelo WhatsApp); devolução de dinheiro ao descer; pagamento avulso.
**Anti-objetivo:** cliente que sobe de verdade ter de esperar ou passar por outro checkout.

## Abordagens

1. Troca só pelo WhatsApp (tirar o botão, Luis troca no /admin) — zero brecha, trabalho manual.
2. **Escolhida:** diferença proporcional na próxima cobrança (como Stripe) — sobe na hora, desce agendado; usa só a preapproval e a sincronização que já existem.
3. Pagar a diferença na hora (Checkout Pro avulso) — mais seguro, mais um checkout e bem mais código (webhook de pagamento, trocas pendentes).

## Regras (aprovadas em 2026-12-15)

- **Subir vale na hora.** Diferença = (preço mensal novo − atual) × dias até `proximo_pagamento` ÷ dias do período (de `proximo_pagamento` − 1 mês até `proximo_pagamento`), arredondada em centavos. Soma num **ajuste** cobrado na próxima cobrança; subidas seguidas acumulam. Subir cancela uma descida agendada.
- **Descer fica agendado** para a próxima cobrança (`plano_proximo`); até lá vale o plano maior. Escolher de novo o plano atual = desistir da descida. Ajuste de subida anterior continua.
- **Valor na preapproval** = preço mensal de (`plano_proximo` ?? `plano`) + ajuste. Sempre calculado por uma função pura; a sincronização acerta o MP se diferir.
- **Depois da cobrança** (último pagamento do MP posterior a `troca_em`): ajuste = 0, `plano` = `plano_proximo` ?? `plano`, `plano_proximo` = null, `plano_pago` = `plano`, valor volta ao preço do plano.
- **Cancelada com ajuste não pago:** até `pago_ate` vale `plano_pago` (não o plano subido).
- **Fundador:** diferença e valores usam preço de fundador enquanto `fundador_ate` valer; a subida de preço ao vencer segue a regra atual, agora pela mesma função de valor.
- **Descer abaixo das obras ativas:** nada novo — a 7.1 já deixa as excedentes só para consulta e o cliente escolhe quais manter.

## Tela Assinatura (mensal)

```
1 obra · mensal · R$ 149
Próxima cobrança: 10/01 — R$ 449,00
  (R$ 349 do plano Até 3 obras + R$ 100,00 da diferença deste mês)
Muda para 1 obra em 10/01 [Desistir da mudança]      ← só com descida agendada
Trocar plano: [Até 3 obras ▾]
```
Escolher outro plano abre confirmação com o valor antes de gravar ("Subir para Até 3 obras agora. Na próxima cobrança (10/01): R$ 349 + R$ 100,00 da diferença dos 15 dias que faltam." / "Mudar para 1 obra em 10/01. Até lá você continua com Até 3 obras.").

## Banco

Migration nova (conferir o maior número em supabase/migrations): em `assinaturas`, `plano_proximo text` (mesmo check de plano), `ajuste numeric(10,2) not null default 0 check (ajuste >= 0)`, `troca_em timestamptz`, `plano_pago text` (preencher com `plano` nas existentes). Aplicar em dev e prod com OK do Luis.

## Riscos e primeiro passo

- A documentação do MP permite alterar `transaction_amount` sem limite citado; confirmar no sandbox (subir valor e voltar numa assinatura autorizada) antes do resto. Se falhar, parar e voltar ao Luis.
- Detectar "houve cobrança" por `summarized.last_charged_date` > `troca_em`.

## Fica para quem constrói

Nomes de funções, onde mora a confirmação na tela, formato do texto de Novidades. Mesmo PR: manual (`lib/ajuda/`), capturas, Novidades, backlog.
