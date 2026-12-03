import Link from "next/link";
import type { SituacaoConta } from "@/lib/dominio/conta";
import { Aviso } from "@/components/ui/Aviso";

/** 7.1: faixa no topo do app com a situação da conta (nada para assinante/cortesia). */
export function FaixaConta({ situacao }: { situacao: SituacaoConta | null }) {
  if (!situacao) return null;
  if (situacao.estado === "teste") {
    const d = situacao.diasRestantes ?? 0;
    return (
      <div className="mb-4">
        <Aviso tom="info">
          Teste grátis: faltam {d} {d === 1 ? "dia" : "dias"}. Até {situacao.limite} obras ativas.{" "}
          <Link href="/empresa/assinatura" className="font-semibold underline">Assinar</Link>
        </Aviso>
      </div>
    );
  }
  if (situacao.estado === "so_consulta") {
    return (
      <div className="mb-4">
        <Aviso tom="alerta">
          Sua conta está só para consulta. Você ainda vê e baixa tudo.{" "}
          <Link href="/empresa/assinatura" className="font-semibold underline">Assinar</Link>
        </Aviso>
      </div>
    );
  }
  return null;
}
