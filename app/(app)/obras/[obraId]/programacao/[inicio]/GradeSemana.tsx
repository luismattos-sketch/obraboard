import Link from "next/link";
import { SeloRestricao } from "./SeloRestricao";
import { BotaoIrTurno } from "./BotaoIrTurno";
import { textoEquipeDaAtividade } from "@/lib/dominio/equipePrevista";
import { formatarData, numeroBR, ROTULO_PERIODO } from "@/lib/dominio/formato";
import { acaoDoTurno } from "@/lib/dominio/ordemTelas";
import {
  dataDoDia,
  gradeSemana,
  resumoEquipe,
  ROTULO_DIAS,
  type AtividadeResumida,
  type DiaSemana,
  type Situacao,
} from "@/lib/dominio/programacao";
import type { ResponsavelRef } from "@/lib/dominio/quadro";
import { CAUSAS } from "@/lib/dominio/tipos";

// Quadradinho do dia planejado: a cor diz como a atividade está na semana.
const COR_DIA: Record<Situacao, string> = {
  cumprida: "border-sucesso bg-sucesso-clara text-texto",
  em_andamento: "border-alerta bg-alerta-clara text-texto",
  sem_execucao: "border-primaria/40 bg-primaria-clara text-texto",
};
const COR_AVANCO: Record<Situacao, string> = {
  cumprida: "font-medium text-sucesso",
  em_andamento: "text-texto",
  sem_execucao: "text-texto-suave",
};

export type TurnoDaAtividade = { programacao_atividade_id: string; turno_id: string; data: string };

/**
 * Plano da semana numa grade só: uma linha por atividade (nome, responsável e quanto já foi feito à esquerda;
 * um quadradinho com o efetivo em cada dia planejado) e o efetivo do dia no rodapé, nas mesmas colunas.
 */
export function GradeSemana({
  atividades,
  encerrada,
  responsaveis,
  obraId,
  inicio,
  hoje,
  turnos = [],
}: {
  atividades: AtividadeResumida[];
  encerrada: boolean;
  responsaveis: ResponsavelRef[];
  obraId: string;
  inicio: string;
  hoje: string;
  turnos?: TurnoDaAtividade[];
}) {
  const nomeDe = (id: string | null | undefined) => (id ? responsaveis.find((r) => r.id === id)?.nome ?? null : null);
  const grade = gradeSemana(atividades);
  const doisPeriodos = grade.periodos.length > 1;
  const colunas = { gridTemplateColumns: `minmax(0, 1fr) repeat(${grade.dias.length}, minmax(1.75rem, 2.5rem))` };

  return (
    <div className="flex flex-col">
      <div className="grid items-end gap-x-1 border-b border-borda pb-2" style={colunas}>
        <span className="text-xs font-semibold text-texto-suave">Atividade</span>
        {grade.dias.map((d) => {
          const data = dataDoDia(inicio, d);
          return (
            <span key={d} className={`text-center text-xs leading-tight ${data === hoje ? "font-bold text-primaria" : "font-semibold text-texto-suave"}`}>
              {ROTULO_DIAS[d]}
              <br />
              {formatarData(data).slice(0, 2)}
            </span>
          );
        })}
      </div>

      <ul className="divide-y divide-borda">
        {atividades.map((a) => {
          const un = a.unidade ? ` ${a.unidade}` : "";
          const efetivo = a.equipe.reduce((s, e) => s + e.quantidade, 0);
          const textoEquipe = (a.mesma_equipe_de && textoEquipeDaAtividade(a, atividades)) || resumoEquipe(a.equipe);
          const responsavel = nomeDe(a.responsavel_id);
          const acao = acaoDoTurno({
            inicio,
            hoje,
            dias: a.dias,
            encerrada,
            turnos: turnos.filter((t) => t.programacao_atividade_id === a.id),
          });
          return (
            <li key={a.id} className="grid items-start gap-x-1 py-2.5" style={colunas}>
              <div className="flex min-w-0 flex-col gap-0.5 pr-2">
                <p className="flex flex-wrap items-center gap-2 font-semibold text-texto">
                  {a.descricao}
                  {a.justificativa_restricao && <SeloRestricao motivo={a.justificativa_restricao} />}
                </p>
                <p className="text-sm text-texto-suave">
                  {[responsavel, textoEquipe, doisPeriodos ? ROTULO_PERIODO[a.periodo] : null].filter(Boolean).join(" · ")}
                </p>
                {/* Avanço e o atalho para o turno na mesma linha: o botão é pequeno e não pesa mais que o nome. */}
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                  <p className={`text-sm ${COR_AVANCO[a.situacao]}`}>
                    {a.situacao === "cumprida" ? "✓ " : ""}
                    {numeroBR(a.realizado)} de {numeroBR(a.meta)}
                    {un} feito
                  </p>
                  {(acao?.tipo === "ir" || acao?.tipo === "planejado") && (
                    // A programação é feita uma vez; daqui o planejador leva a atividade para o turno que quiser,
                    // inclusive adiantando (já vem com hoje ou o próximo dia dela).
                    <BotaoIrTurno
                      obraId={obraId}
                      atividadeId={a.id}
                      inicio={inicio}
                      dias={a.dias}
                      periodo={a.periodo}
                      sugerida={acao.data}
                      hoje={hoje}
                      ultima={dataDoDia(inicio, Math.max(...a.dias) as DiaSemana)}
                    />
                  )}
                  {acao?.tipo === "ver" && (
                    <Link href={`/obras/${obraId}/turnos/${acao.turnoId}`} className="text-sm font-semibold text-primaria hover:underline">
                      Ver o turno de {formatarData(acao.data).slice(0, 5)} →
                    </Link>
                  )}
                </div>
                {encerrada && a.causa && <p className="text-sm text-texto-suave">Causa: {CAUSAS[a.causa]}</p>}
              </div>
              {grade.dias.map((d) =>
                a.dias.includes(d) ? (
                  <span
                    key={d}
                    title={`${ROTULO_DIAS[d]} ${formatarData(dataDoDia(inicio, d)).slice(0, 5)} · ${ROTULO_PERIODO[a.periodo]}${textoEquipe ? ` · ${textoEquipe}` : ""}`}
                    aria-label={`${ROTULO_DIAS[d]}: ${efetivo > 0 ? `${efetivo} ${efetivo === 1 ? "pessoa" : "pessoas"}` : "planejado"}`}
                    className={`flex h-7 items-center justify-center rounded-md border text-sm font-semibold ${COR_DIA[a.situacao]}`}
                  >
                    {efetivo > 0 ? efetivo : "•"}
                  </span>
                ) : (
                  <span key={d} aria-hidden className="h-7" />
                ),
              )}
            </li>
          );
        })}
      </ul>

      {grade.periodos.map((p) => (
        <div key={p} className="grid items-center gap-x-1 border-t-2 border-borda py-2" style={colunas}>
          <span className="text-sm font-semibold text-texto">Efetivo do dia{doisPeriodos ? ` · ${ROTULO_PERIODO[p]}` : ""}</span>
          {grade.totais[p].map((t, i) => (
            <span key={grade.dias[i]} className="text-center text-sm font-semibold text-texto">{t === 0 ? "–" : t}</span>
          ))}
        </div>
      ))}
    </div>
  );
}
