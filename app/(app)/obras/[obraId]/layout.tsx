import type { ReactNode } from "react";
import { Aviso } from "@/components/ui/Aviso";
import { situacaoConta, type DadosConta } from "@/lib/dominio/conta";
import { AVISO_TESTE_TERMINADO } from "@/lib/db/mensagens";
import { criarClienteServidor } from "@/lib/supabase/servidor";

/** 7.1: obra pausada ou encerrada avisa no topo de todas as telas dela (o banco recusa lançamentos). */
export default async function LayoutObra({ children, params }: { children: ReactNode; params: Promise<{ obraId: string }> }) {
  const { obraId } = await params;
  const supabase = await criarClienteServidor();
  const [{ data: ativa }, { data: obra }, { data: emp }] = await Promise.all([
    supabase.rpc("obra_ativa", { p_obra: obraId }),
    supabase.from("obras").select("encerrada_em").eq("id", obraId).maybeSingle(),
    supabase.from("empresas").select("teste_ate, assinatura_obras, assinatura_ate, cortesia").limit(1),
  ]);
  const estado = emp?.[0] ? situacaoConta(emp[0] as DadosConta, new Date()).estado : null;
  const aviso =
    obra && ativa === false
      ? obra.encerrada_em
        ? "Obra encerrada: só para consulta. Reabra na lista de obras para voltar a lançar."
        : estado === "so_consulta"
          ? AVISO_TESTE_TERMINADO
          : "Obra pausada: só para consulta. Encerre outra obra para liberar a vaga, ou use \"Manter ativa\" na lista de obras."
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
