"use client";

import { useActionState, useState } from "react";
import { Botao } from "@/components/ui/Botao";
import { comoLevar } from "@/lib/dominio/ordemTelas";
import { formatarData } from "@/lib/dominio/formato";
import type { Periodo } from "@/lib/dominio/tipos";
import { irParaTurnoAcao } from "./acoesIrTurno";

const CAMPO =
  "min-h-10 rounded-botao border border-borda bg-superficie px-3 text-base text-texto focus-visible:outline-2 focus-visible:outline-operacional";

/**
 * "Levar para um turno" (17/12): a programação da semana é feita uma vez; aqui o planejador escolhe a data e o
 * período e abre (ou cria) esse turno com a atividade. Já vem com o dia sugerido (hoje ou o próximo dia dela);
 * um dia antes do programado, mesmo noutra semana, leva a atividade adiantada.
 */
export function BotaoIrTurno(p: {
  obraId: string;
  atividadeId: string;
  inicio: string;
  dias: number[];
  periodo: Periodo;
  /** Data já escolhida ao abrir. */
  sugerida: string;
  hoje: string;
  /** Último dia que dá para escolher (o último dia marcado da atividade). */
  ultima: string;
}) {
  const [aberto, setAberto] = useState(false);
  const [data, setData] = useState(p.sugerida);
  const [periodo, setPeriodo] = useState<Periodo>(p.periodo);
  const [estado, action, pendente] = useActionState(irParaTurnoAcao, null);
  const como = comoLevar({ inicio: p.inicio, dias: p.dias, periodoAtividade: p.periodo, data, periodo });

  if (!aberto) {
    return (
      <button
        type="button"
        onClick={() => setAberto(true)}
        className="rounded-botao text-sm font-semibold text-primaria hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-destaque"
      >
        Levar para um turno →
      </button>
    );
  }
  return (
    <form action={action} className="mt-1 flex basis-full flex-col items-start gap-2 rounded-botao border border-borda p-3">
      <input type="hidden" name="obra_id" value={p.obraId} />
      <input type="hidden" name="programacao_atividade_id" value={p.atividadeId} />
      <div className="flex flex-wrap items-end gap-3">
        <label className="flex flex-col gap-1 text-sm font-medium text-texto">
          Data
          <input type="date" name="data" required min={p.hoje} max={p.ultima} value={data} onChange={(e) => setData(e.target.value)} className={CAMPO} />
        </label>
        <label className="flex flex-col gap-1 text-sm font-medium text-texto">
          Período
          <select name="periodo" value={periodo} onChange={(e) => setPeriodo(e.target.value as Periodo)} className={CAMPO}>
            <option value="diurno">Diurno</option>
            <option value="noturno">Noturno</option>
          </select>
        </label>
      </div>
      {como.tipo === "adiantar" && (
        <p className="text-sm text-texto-suave">
          Vai adiantada: fica fora do PPC desse turno e o que for feito conta na semana de {formatarData(p.inicio).slice(0, 5)}.
        </p>
      )}
      {como.tipo === "atrasada" && <p className="text-sm text-texto-suave">Depois do dia programado: continua o que ficou para fazer.</p>}
      {como.tipo === "erro" && <p className="text-sm text-perigo">{como.erro}</p>}
      <div className="flex flex-wrap gap-2">
        <Botao type="submit" carregando={pendente} disabled={como.tipo === "erro"} className="min-h-10 px-4 text-sm">
          Abrir o turno
        </Botao>
        <Botao type="button" variante="discreto" className="min-h-10 px-2 text-sm" onClick={() => setAberto(false)}>
          Cancelar
        </Botao>
      </div>
      {estado?.erro && <p className="text-sm text-perigo">{estado.erro}</p>}
    </form>
  );
}
