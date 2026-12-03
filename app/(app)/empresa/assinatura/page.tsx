import { BotaoAjuda } from "@/components/ajuda/BotaoAjuda";
import { Aviso } from "@/components/ui/Aviso";
import { Cartao } from "@/components/ui/Cartao";
import { obterAssinaturaAtual, ofertaFundadorLigada, sincronizarAssinatura } from "@/lib/db/assinaturas";
import { planoPorId } from "@/lib/dominio/cobranca";
import { formatarReais } from "@/lib/dominio/planos";
import { criarClienteServidor } from "@/lib/supabase/servidor";
import { FormAssinar } from "./FormAssinar";
import { GerenciarAssinatura } from "./GerenciarAssinatura";

const data = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" }) : null);

function situacao(status: string, proximo: string | null): { texto: string; tom: "sucesso" | "info" | "alerta" | "neutro" } {
  if (status === "authorized") {
    return proximo && Date.parse(proximo) < Date.now()
      ? { texto: "Pagamento recusado — atualize o cartão no Mercado Pago. Você tem 7 dias antes de as obras ficarem só para consulta.", tom: "alerta" }
      : { texto: "Ativa", tom: "sucesso" };
  }
  if (status === "pending") return { texto: "Aguardando pagamento", tom: "info" };
  if (status === "paused") return { texto: "Pausada no Mercado Pago", tom: "alerta" };
  return { texto: "Cancelada", tom: "neutro" };
}

export default async function AssinaturaPage({ searchParams }: { searchParams: Promise<{ voltou?: string }> }) {
  const { voltou } = await searchParams;
  const supabase = await criarClienteServidor();
  let atual = await obterAssinaturaAtual(supabase);
  if (voltou === "1" && atual) {
    await sincronizarAssinatura(atual.mp_id);
    atual = await obterAssinaturaAtual(supabase);
  }
  const [{ data: auth }, fundador] = await Promise.all([supabase.auth.getUser(), ofertaFundadorLigada(supabase)]);
  const viva = atual && ["authorized", "paused"].includes(atual.status);
  const s = atual ? situacao(atual.status, atual.proximo_pagamento) : null;

  return (
    <div className="flex min-w-0 max-w-xl flex-col gap-4">
      <div className="flex items-start justify-between gap-2">
        <h1 className="text-titulo font-semibold text-primaria">Assinatura</h1>
        <BotaoAjuda tela="obras" />
      </div>
      {atual && s && (
        <Cartao className="flex flex-col gap-3">
          <p className="font-semibold text-primaria">
            {planoPorId(atual.plano)?.nome} · {atual.ciclo === "anual" ? "anual" : "mensal"} · {formatarReais(atual.valor)}
          </p>
          <Aviso tom={s.tom}>
            {s.texto}
            {atual.status === "cancelled" && atual.proximo_pagamento && Date.parse(atual.proximo_pagamento) > Date.now()
              ? ` — vale até ${data(atual.proximo_pagamento)}`
              : ""}
          </Aviso>
          {atual.status === "authorized" && atual.proximo_pagamento && (
            <p className="text-sm text-texto-suave">Próxima cobrança: {data(atual.proximo_pagamento)}</p>
          )}
          {atual.status !== "cancelled" && (
            <GerenciarAssinatura plano={atual.plano} ciclo={atual.ciclo} ativa={atual.status === "authorized"}
              validaAte={atual.status === "authorized" ? data(atual.proximo_pagamento) : null} />
          )}
        </Cartao>
      )}
      {!viva && (
        <Cartao>
          <FormAssinar emailInicial={auth.user?.email ?? ""} fundador={fundador} />
        </Cartao>
      )}
    </div>
  );
}
