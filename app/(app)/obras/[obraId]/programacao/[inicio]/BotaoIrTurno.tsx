"use client";

import { useActionState } from "react";
import { Botao } from "@/components/ui/Botao";
import type { Periodo } from "@/lib/dominio/tipos";
import { irParaTurnoAcao } from "./acoesIrTurno";

/** "Ir para o turno de hoje" / "Preparar o turno de seg 21/12": abre o turno do dia com a atividade (cria o turno se ainda não existe). */
export function BotaoIrTurno({ obraId, data, periodo, atividadeId, rotulo }: { obraId: string; data: string; periodo: Periodo; atividadeId: string; rotulo: string }) {
  const [estado, action, pendente] = useActionState(irParaTurnoAcao, null);
  return (
    <form action={action} className="flex flex-col items-start gap-1">
      <input type="hidden" name="obra_id" value={obraId} />
      <input type="hidden" name="data" value={data} />
      <input type="hidden" name="periodo" value={periodo} />
      <input type="hidden" name="programacao_atividade_id" value={atividadeId} />
      <Botao type="submit" variante="secundario" carregando={pendente} className="min-h-9 px-3 text-sm">
        {rotulo}
      </Botao>
      {estado?.erro && <p className="text-sm text-perigo">{estado.erro}</p>}
    </form>
  );
}
