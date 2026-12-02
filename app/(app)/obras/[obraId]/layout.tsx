import type { ReactNode } from "react";
import { Aviso } from "@/components/ui/Aviso";
import { criarClienteServidor } from "@/lib/supabase/servidor";

/** 7.1: obra pausada ou encerrada avisa no topo de todas as telas dela (o banco recusa lançamentos). */
export default async function LayoutObra({ children, params }: { children: ReactNode; params: Promise<{ obraId: string }> }) {
  const { obraId } = await params;
  const supabase = await criarClienteServidor();
  const [{ data: ativa }, { data: obra }] = await Promise.all([
    supabase.rpc("obra_ativa", { p_obra: obraId }),
    supabase.from("obras").select("encerrada_em").eq("id", obraId).maybeSingle(),
  ]);
  const aviso =
    obra && ativa === false
      ? obra.encerrada_em
        ? "Obra encerrada: só para consulta. Reabra na lista de obras para voltar a lançar."
        : "Obra pausada: só para consulta. Assine, mude de plano ou encerre outra obra para voltar a lançar."
      : null;
  return (
    <>
      {aviso && (
        <div className="mb-4">
          <Aviso tom="alerta">{aviso}</Aviso>
        </div>
      )}
      {children}
    </>
  );
}
