"use client";

import { ERRO_IA_EXEMPLO } from "@/lib/dominio/obraExemplo";
import { Campo } from "@/components/ui/Campo";
import { SeloRestricao } from "./SeloRestricao";
import { useActionState, useEffect, useRef, useState } from "react";
import { Aviso } from "@/components/ui/Aviso";
import { Botao } from "@/components/ui/Botao";
import { Cartao } from "@/components/ui/Cartao";
import { numeroBR } from "@/lib/dominio/formato";
import { resumoDias, resumoEquipe, type AtividadeProgramada } from "@/lib/dominio/programacao";
import { agruparSequencias, proximoTurno } from "@/lib/dominio/sequencia";
import { textoEquipeDaAtividade } from "@/lib/dominio/equipePrevista";
import { contarSemResponsavel, textoSemResponsavel, type ResponsavelRef } from "@/lib/dominio/quadro";
import type { PendenteAnterior } from "@/lib/dominio/trazerSaldo";
import { programarSemanaAcao, removerAtividadeProgramadaAcao, type EstadoSemana } from "./acoes";
import { AvisoSaldoMudou } from "./AvisoSaldoMudou";
import { FormAtividadeProgramada } from "./FormAtividadeProgramada";
import { NaoConcluidasAnterior } from "./NaoConcluidasAnterior";
import { PreProgramacao } from "./PreProgramacao";
import type { Proposta } from "@/lib/dominio/preProgramacao";
import { atencaoPeloHistorico, textoCargaAcima, textoMetaOtimista, type Desempenhos } from "@/lib/dominio/historicoResponsavel";
import { SeloHistorico } from "./SeloHistorico";

type Comum = {
  semanaId: string;
  obraId: string;
  responsaveis: ResponsavelRef[];
  sugestoesFuncao: string[];
  /** Atividades da semana para "Mesma equipe de ..." (vazio quando o banco ainda não tem o campo). */
  outras?: AtividadeProgramada[];
};
type Trazida = { id: string; saldo: number };

function ItemRascunho({
  atividade: a,
  aoDuplicar,
  aoContinuar,
  saldoAtual,
  origemCronograma,
  desempenho,
  nestaSemana,
  ...comum
}: Comum & {
  atividade: AtividadeProgramada;
  aoDuplicar: () => void;
  aoContinuar: (() => void) | null;
  saldoAtual?: number;
  origemCronograma: string | null;
  desempenho: Desempenhos;
  /** Item 10.8: quantas atividades da semana têm o mesmo responsável. */
  nestaSemana: number;
}) {
  const { responsaveis } = comum;
  const nome = a.responsavel_id ? responsaveis.find((r) => r.id === a.responsavel_id)?.nome : null;
  const [editando, setEditando] = useState(false);
  const [estado, action, pendente] = useActionState<EstadoSemana, FormData>(removerAtividadeProgramadaAcao, null);
  if (editando) {
    return (
      <li className="py-3">
        <FormAtividadeProgramada {...comum} atividade={a} aoConcluir={() => setEditando(false)} />
      </li>
    );
  }
  return (
    <li className="flex flex-col gap-2 py-3">
      <div>
        <p className="font-semibold text-texto">{a.descricao}</p>
        <p className="text-sm text-texto-suave">
          Meta {numeroBR(a.meta)} {a.unidade ?? ""} · {resumoDias(a.dias)} · {a.periodo === "diurno" ? "Diurno" : "Noturno"}
          {a.local ? ` · ${a.local}` : ""}
        </p>
        <p className="text-sm text-texto-suave">
          {(a.mesma_equipe_de && textoEquipeDaAtividade(a, comum.outras ?? [])) || resumoEquipe(a.equipe)}
        </p>
        <p className="text-sm text-texto-suave">Responsável: {nome ?? "sem responsável"}</p>
        {origemCronograma && <p className="text-xs text-texto-suave">{origemCronograma}</p>}
        {a.justificativa_restricao && <SeloRestricao motivo={a.justificativa_restricao} />}
        {nome && a.responsavel_id && (() => {
          const meta = textoMetaOtimista(desempenho[a.responsavel_id], nome, a.meta, a.unidade);
          const carga = textoCargaAcima(desempenho[a.responsavel_id], nestaSemana);
          return (
            <>
              {meta && <SeloHistorico rotulo="Meta otimista?" texto={meta} />}
              {carga && <SeloHistorico rotulo="Carga acima do costume" texto={carga} />}
            </>
          );
        })()}
      </div>
      {saldoAtual !== undefined && <AvisoSaldoMudou atividade={a} saldoAtual={saldoAtual} />}
      <div className="flex flex-wrap gap-2">
        <Botao type="button" variante="secundario" className="min-h-10 px-3 text-sm" onClick={() => setEditando(true)}>
          Editar
        </Botao>
        <Botao type="button" variante="secundario" className="min-h-10 px-3 text-sm" onClick={aoDuplicar}>
          Duplicar
        </Botao>
        {aoContinuar && (
          <Botao type="button" variante="secundario" className="min-h-10 px-3 text-sm" onClick={aoContinuar}>
            Continuar no próximo turno
          </Botao>
        )}
        <form
          action={action}
          onSubmit={(e) => {
            if (!window.confirm("Apagar esta atividade da programação?")) e.preventDefault();
          }}
        >
          <input type="hidden" name="atividade_id" value={a.id} />
          <Botao type="submit" variante="secundario" className="min-h-10 px-3 text-sm" carregando={pendente}>
            Apagar
          </Botao>
        </form>
      </div>
      {estado && !estado.ok && <Aviso tom="alerta">{estado.erro}</Aviso>}
    </li>
  );
}

/** "Sequência · 120 m — Diurno Seg–Sex 60 · Luis / Noturno Seg–Sex 60 · Alberto" */
export function textoSequencia(g: AtividadeProgramada[], responsaveis: ResponsavelRef[]): string {
  const total = g.reduce((s, a) => s + a.meta, 0);
  const partes = g.map((a) => {
    const nome = responsaveis.find((r) => r.id === a.responsavel_id)?.nome;
    return `${a.periodo === "diurno" ? "Diurno" : "Noturno"} ${resumoDias(a.dias)} ${numeroBR(a.meta)}${nome ? ` · ${nome}` : ""}`;
  });
  return `Sequência · ${numeroBR(total)} ${g[0].unidade ?? ""} — ${partes.join(" / ")}`;
}

export function ListaRascunho({
  atividades,
  pendentes,
  saldosAtuais,
  doCronograma,
  codigosCronograma,
  iaLigada = false,
  iaExemplo = false,
  desempenho = {},
  mesmaEquipe = false,
  ...semOutras
}: Comum & {
  atividades: AtividadeProgramada[];
  pendentes: PendenteAnterior[];
  saldosAtuais: Record<string, number>;
  /** Item 5.1: abre o formulário preenchido com o item do lookahead (?item=). */
  doCronograma?: { item: { id: string; codigo: string | null; restricoesAbertas?: { descricao: string; responsavel: string }[] }; modelo: AtividadeProgramada };
  /** Item 5.1: código do cronograma de cada item ligado (null = item manual). */
  codigosCronograma: Record<string, string | null>;
  /** Item 10.7: mostra a pré-programação com IA. */
  iaLigada?: boolean;
  /** 7.4: obra de exemplo — no lugar da pré-programação, a frase de que a IA não funciona nela. */
  iaExemplo?: boolean;
  /** Item 10.8: desempenho de cada responsável nas últimas semanas encerradas. */
  desempenho?: Desempenhos;
  /** O banco já tem o campo "mesma_equipe_de" (migração 20261219). */
  mesmaEquipe?: boolean;
}) {
  const comum: Comum = { ...semOutras, outras: mesmaEquipe ? atividades : [] };
  const { semanaId } = comum;
  const semResponsavel = textoSemResponsavel(contarSemResponsavel(atividades));
  const [estado, action, pendente] = useActionState<EstadoSemana, FormData>(programarSemanaAcao, null);
  // "Duplicar": copia a atividade para o formulário de inclusão (a key remonta o formulário com a cópia).
  // "Continuar no próximo turno" (item 19): a mesma cópia, no turno seguinte e vinculada à original.
  // "Trazer" (item 1.6): cópia da atividade da semana anterior, com meta = saldo e a origem guardada.
  const [copia, setCopia] = useState<{
    atividade: AtividadeProgramada;
    n: number;
    continuaDe: AtividadeProgramada | null;
    trazidaDe: Trazida | null;
    cronogramaItem?: { id: string; codigo: string | null; restricoesAbertas?: { descricao: string; responsavel: string }[] };
  } | null>(() =>
    doCronograma ? { atividade: doCronograma.modelo, n: 0, continuaDe: null, trazidaDe: null, cronogramaItem: doCronograma.item } : null,
  );
  const novaRef = useRef<HTMLDivElement>(null);
  // Só ao chegar do lookahead (o objeto muda a cada render do servidor; o id não).
  const itemLevadoId = doCronograma?.item.id;
  useEffect(() => {
    if (itemLevadoId) novaRef.current?.scrollIntoView({ block: "start" });
  }, [itemLevadoId]);
  const duplicar = (a: AtividadeProgramada, continuaDe: AtividadeProgramada | null = null, trazidaDe: Trazida | null = null) => {
    setCopia((c) => ({ atividade: a, n: (c?.n ?? 0) + 1, continuaDe, trazidaDe }));
    novaRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };
  const continuar = (a: AtividadeProgramada) => {
    const p = proximoTurno(a);
    return p ? () => duplicar({ ...a, ...p }, a) : null;
  };
  // Item 10.7: "Editar"/"Revisar" uma proposta da IA abre o formulário preenchido, com a origem guardada.
  const editarProposta = (p: Proposta) => {
    const c = p.candidato;
    setCopia((atual) => ({
      atividade: { id: "", ordem: 0, causa: null, ...p.dados },
      n: (atual?.n ?? 0) + 1,
      continuaDe: null,
      trazidaDe: c.trazidaDe ? { id: c.trazidaDe, saldo: c.limite ?? p.dados.meta } : null,
      cronogramaItem: c.cronogramaItemId ? { id: c.cronogramaItemId, codigo: c.codigo, restricoesAbertas: c.restricoesAbertas } : undefined,
    }));
    novaRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };
  const porResponsavel = new Map<string, number>();
  for (const a of atividades) if (a.responsavel_id) porResponsavel.set(a.responsavel_id, (porResponsavel.get(a.responsavel_id) ?? 0) + 1);
  const atencao = atencaoPeloHistorico(
    desempenho,
    atividades,
    Object.fromEntries(comum.responsaveis.map((r) => [r.id, r.nome])),
  );
  const trazidas = new Set(atividades.flatMap((a) => (a.trazida_de ? [a.trazida_de] : [])));
  const trazer = (p: PendenteAnterior) => duplicar({ ...p.origem, meta: p.saldo, continua_de: null }, null, { id: p.origem.id, saldo: p.saldo });
  const item = (a: AtividadeProgramada) => (
    <ItemRascunho
      key={a.id}
      {...comum}
      atividade={a}
      aoDuplicar={() => duplicar(a)}
      aoContinuar={continuar(a)}
      saldoAtual={saldosAtuais[a.id]}
      desempenho={desempenho}
      nestaSemana={a.responsavel_id ? (porResponsavel.get(a.responsavel_id) ?? 0) : 0}
      origemCronograma={!a.cronograma_item_id ? null : codigosCronograma[a.cronograma_item_id] ? `Cronograma: ${codigosCronograma[a.cronograma_item_id]}` : "Do lookahead"}
    />
  );
  return (
    <div className="flex flex-col gap-4">
      {atencao.length > 0 && (
        <Cartao className="flex flex-col gap-2 border-alerta">
          <h2 className="text-lg font-semibold text-primaria">Atenção pelo histórico</h2>
          <ul className="flex flex-col gap-2 text-sm">
            {atencao.map((x) => (
              <li key={x.responsavel_id}>
                <strong className="text-texto">{x.nome}</strong>
                {x.textos.map((t) => (
                  <span key={t} className="block text-texto-suave">{t}</span>
                ))}
              </li>
            ))}
          </ul>
          <p className="text-xs text-texto-suave">
            Números das últimas semanas encerradas desta obra. É só um aviso: a meta é você quem decide.
          </p>
        </Cartao>
      )}
      {iaExemplo && <p className="text-sm text-texto-suave">{ERRO_IA_EXEMPLO}</p>}
      {iaLigada && (
        <PreProgramacao semanaId={semanaId} responsaveis={comum.responsaveis} naSemana={atividades} aoEditar={editarProposta} desempenho={desempenho} />
      )}
      <NaoConcluidasAnterior pendentes={pendentes} trazidas={trazidas} responsaveis={comum.responsaveis} aoTrazer={trazer} />
      <Cartao className="flex flex-col gap-3">
        <h2 className="text-lg font-semibold text-primaria">Atividades da semana</h2>
        {atividades.length === 0 ? (
          <p className="text-texto-suave">Nenhuma atividade ainda. Inclua o que a equipe vai se comprometer a entregar.</p>
        ) : (
          <ul className="divide-y divide-borda">
            {agruparSequencias(atividades).map((g) =>
              g.length === 1 ? (
                item(g[0])
              ) : (
                <li key={g[0].id} className="py-3">
                  <p className="text-sm font-semibold text-operacional">{textoSequencia(g, comum.responsaveis)}</p>
                  <ul className="ml-3 divide-y divide-borda border-l-2 border-operacional pl-3">{g.map(item)}</ul>
                </li>
              ),
            )}
          </ul>
        )}
      </Cartao>

      <div ref={novaRef} className="scroll-mt-4">
        <Cartao>
          <h2 className="mb-3 text-lg font-semibold text-primaria">
            {copia?.cronogramaItem
              ? "Do lookahead"
              : copia?.trazidaDe
              ? "Trazida da semana anterior"
              : copia?.continuaDe
                ? "Próximo turno da sequência"
                : copia
                  ? "Nova atividade (cópia)"
                  : "Nova atividade"}
          </h2>
          <FormAtividadeProgramada
            key={copia ? `copia-${copia.n}` : "nova"}
            {...comum}
            modelo={copia?.atividade}
            continuaDe={copia?.continuaDe ?? undefined}
            trazidaDe={copia?.trazidaDe ?? undefined}
            cronogramaItem={copia?.cronogramaItem}
            aoConcluir={copia ? () => setCopia(null) : undefined}
          />
        </Cartao>
      </div>

      {/* "Programar semana" só aparece quando há o que programar. */}
      {atividades.length > 0 && (
      <form
        action={action}
        className="flex flex-col gap-2"
        onSubmit={(e) => {
          const n = atividades.length;
          const msg = `Programar a semana com ${n} atividade${n === 1 ? "" : "s"}? Depois disso a lista, as metas e a equipe ficam travadas.`;
          if (!window.confirm(msg)) e.preventDefault();
        }}
      >
        <input type="hidden" name="semana_id" value={semanaId} />
        {semResponsavel && <Aviso tom="info">{semResponsavel}</Aviso>}
        <Botao type="submit" variante="destaque" carregando={pendente}>
          Programar semana
        </Botao>
        <p className="text-sm text-texto-suave">
          Ao programar, a lista, as metas e a equipe ficam travadas e o app guarda a foto oficial do compromisso.
        </p>
        {estado && !estado.ok && <Aviso tom="alerta">{estado.erro}</Aviso>}
        {estado && !estado.ok && estado.pendentes?.length ? (
          <div className="flex flex-col gap-2 rounded-botao border border-alerta bg-alerta-clara p-3">
            <ul className="list-disc pl-5 text-sm">
              {estado.pendentes.map((p) => <li key={p.id}><strong>{p.descricao}</strong>: {p.restricoes.join("; ")}</li>)}
            </ul>
            <Campo rotulo="Por que entram mesmo assim?" name="motivo_restricao" maxLength={300} required
              placeholder="Ex.: cliente confirmou as liberações para segunda" />
            <Botao type="submit" variante="destaque" carregando={pendente}>Programar com o motivo</Botao>
          </div>
        ) : null}
      </form>
      )}
    </div>
  );
}
