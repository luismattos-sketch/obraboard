"use client";

import { useState, useTransition } from "react";
import { Aviso } from "@/components/ui/Aviso";
import { Botao } from "@/components/ui/Botao";
import { Cartao } from "@/components/ui/Cartao";
import type { ResultadoPreProgramacao } from "@/lib/db/preProgramacao";
import { textoEquipe } from "@/lib/dominio/equipePrevista";
import { numeroBR } from "@/lib/dominio/formato";
import type { Proposta } from "@/lib/dominio/preProgramacao";
import { resumoDias } from "@/lib/dominio/programacao";
import type { ResponsavelRef } from "@/lib/dominio/quadro";
import { aceitarPropostaAcao, preProgramarAcao } from "./acoesPreProgramacao";
import { textoMetaOtimista, type Desempenhos } from "@/lib/dominio/historicoResponsavel";
import { SeloHistorico } from "./SeloHistorico";

type ComErro = Proposta & { erro?: string };

function CartaoProposta({ p, responsaveis, desempenho, ocupado, travado, aoAceitar, aoEditar, aoDescartar }: {
  p: ComErro;
  responsaveis: ResponsavelRef[];
  desempenho: Desempenhos;
  ocupado: boolean;
  travado: boolean;
  aoAceitar: () => void;
  aoEditar: () => void;
  aoDescartar: () => void;
}) {
  const { dados: d, candidato: c } = p;
  const nome = d.responsavel_id ? responsaveis.find((r) => r.id === d.responsavel_id)?.nome : null;
  const comRestricao = c.restricoesAbertas.length > 0;
  const podeAceitar = !comRestricao && d.meta > 0;
  const otimista = nome && d.responsavel_id ? textoMetaOtimista(desempenho[d.responsavel_id], nome, d.meta, d.unidade) : null;
  return (
    <li className="flex flex-col gap-2 rounded-botao border border-borda p-3">
      <div className="text-sm text-texto">
        <p className="font-semibold">
          {d.descricao}
          {d.local ? <span className="font-normal text-texto-suave"> · {d.local}</span> : null}
        </p>
        <p className="text-xs text-texto-suave">
          {c.origem === "saldo" ? "Saldo da semana anterior" : c.codigo ? `Cronograma: ${c.codigo}` : "Do lookahead"}
          {c.limite !== null ? ` · ${c.origem === "saldo" ? "faltam" : "total do item"} ${numeroBR(c.limite)} ${d.unidade ?? ""}` : ""}
        </p>
        <p>
          Meta {d.meta > 0 ? `${numeroBR(d.meta)} ${d.unidade ?? ""}` : "—"} · {resumoDias(d.dias)} · {d.periodo === "diurno" ? "Diurno" : "Noturno"}
        </p>
        <p className="text-texto-suave">{textoEquipe(d.equipe) ?? "Equipe prevista: —"}</p>
        <p className="text-texto-suave">Responsável: {nome ?? "—"}</p>
      </div>
      {p.motivo && <p className="text-xs text-texto-suave">Por quê: {p.motivo}</p>}
      {otimista && <SeloHistorico rotulo="Meta otimista?" texto={otimista} />}
      {!p.dimensionada && <p className="text-xs text-texto-suave">A IA não dimensionou esta atividade. Complete em Editar.</p>}
      {comRestricao && (
        <Aviso tom="alerta">
          Restrição aberta: {c.restricoesAbertas.map((r) => r.descricao).join("; ")}. Revise e informe por que entra mesmo assim.
        </Aviso>
      )}
      {p.erro && <Aviso tom="perigo">{p.erro}</Aviso>}
      <div className="flex flex-wrap gap-2">
        {podeAceitar && (
          <Botao type="button" onClick={aoAceitar} carregando={ocupado} disabled={travado && !ocupado}>Aceitar</Botao>
        )}
        <Botao type="button" variante="secundario" onClick={aoEditar} disabled={travado}>{comRestricao ? "Revisar" : "Editar"}</Botao>
        <Botao type="button" variante="discreto" onClick={aoDescartar} disabled={travado}>Descartar</Botao>
      </div>
    </li>
  );
}

/** Item 10.7: a IA propõe a semana (saldo da anterior + Lookahead); o planejador aceita, edita ou descarta. */
export function PreProgramacao({ semanaId, responsaveis, naSemana, aoEditar, inicial, desempenho = {} }: {
  semanaId: string;
  /** Item 10.8: desempenho de cada responsável (selo "Meta otimista?"). */
  desempenho?: Desempenhos;
  responsaveis: ResponsavelRef[];
  /** O que já está no rascunho: proposta cuja origem já entrou some da lista. */
  naSemana: { cronograma_item_id?: string | null; trazida_de?: string | null }[];
  aoEditar: (p: Proposta) => void;
  /** Só para testes: resultado já carregado. */
  inicial?: ResultadoPreProgramacao;
}) {
  const [resultado, setResultado] = useState<ResultadoPreProgramacao | null>(inicial ?? null);
  const [lista, setLista] = useState<ComErro[]>(inicial?.propostas ?? []);
  const [aceitas, setAceitas] = useState(0);
  const [erro, setErro] = useState<string | null>(null);
  const [ocupada, setOcupada] = useState<string | null>(null);
  const [aceitandoTodas, setAceitandoTodas] = useState(false);
  const [gerando, iniciar] = useTransition();
  const travado = ocupada !== null || aceitandoTodas;

  const ligados = new Set(naSemana.flatMap((a) => (a.cronograma_item_id ? [a.cronograma_item_id] : [])));
  const trazidas = new Set(naSemana.flatMap((a) => (a.trazida_de ? [a.trazida_de] : [])));
  const entrou = (p: Proposta) =>
    (p.candidato.cronogramaItemId !== null && ligados.has(p.candidato.cronogramaItemId)) ||
    (p.candidato.trazidaDe !== null && trazidas.has(p.candidato.trazidaDe));
  const visiveis = lista.filter((p) => !entrou(p));
  const propostas = visiveis.filter((p) => p.incluir);
  const deFora = visiveis.filter((p) => !p.incluir);
  const aceitaveis = (l: ComErro[]) => l.filter((p) => p.incluir && !p.erro && p.candidato.restricoesAbertas.length === 0 && p.dados.meta > 0);

  const montar = () => {
    if (visiveis.length && !window.confirm("Montar de novo? As propostas que estão na tela e não foram aceitas somem.")) return;
    iniciar(async () => {
      let r: Awaited<ReturnType<typeof preProgramarAcao>>;
      try {
        r = await preProgramarAcao(semanaId);
      } catch {
        return setErro("Não deu para montar a pré-programação agora. Tente de novo em instantes.");
      }
      if (!r.ok) return setErro(r.erro);
      setErro(null);
      setResultado(r.dados);
      setLista(r.dados.propostas);
      setAceitas(0);
    });
  };

  const tirar = (chave: string) => setLista((l) => l.filter((x) => x.chave !== chave));

  const aceitar = async (p: ComErro) => {
    setOcupada(p.chave);
    let r: Awaited<ReturnType<typeof aceitarPropostaAcao>>;
    try {
      r = await aceitarPropostaAcao(
        semanaId,
        { cronogramaItemId: p.candidato.cronogramaItemId, trazidaDe: p.candidato.trazidaDe, saldo: p.candidato.limite },
        p.dados,
      );
    } catch {
      r = { ok: false, erro: "Sem conexão — tente de novo." };
    }
    setOcupada(null);
    if (!r.ok) {
      setLista((l) => l.map((x) => (x.chave === p.chave ? { ...x, erro: r.ok ? undefined : r.erro } : x)));
      return false;
    }
    tirar(p.chave);
    setAceitas((n) => n + 1);
    return true;
  };

  const aceitarTodas = async () => {
    setAceitandoTodas(true);
    try {
      // Uma de cada vez, numa cópia fixa da lista; para na primeira que der erro (ela mostra o erro).
      for (const p of aceitaveis(propostas)) {
        if (!(await aceitar(p))) break;
      }
    } finally {
      setAceitandoTodas(false);
    }
  };

  const cartao = (p: ComErro) => (
    <CartaoProposta key={p.chave} p={p} responsaveis={responsaveis} desempenho={desempenho} ocupado={ocupada === p.chave} travado={travado}
      aoAceitar={() => void aceitar(p)}
      aoEditar={() => { aoEditar(p); tirar(p.chave); }}
      aoDescartar={() => tirar(p.chave)} />
  );

  return (
    <Cartao className="flex flex-col gap-3">
      <div>
        <h2 className="text-lg font-semibold text-primaria">Pré-programação com IA</h2>
        <p className="text-sm text-texto-suave">
          A IA propõe meta, dias, equipe e responsável para o saldo da semana anterior e as atividades do Lookahead desta
          semana, olhando o histórico da obra. Nada entra sem o seu aceite.
        </p>
      </div>
      <div>
        <Botao type="button" variante="secundario" onClick={montar} carregando={gerando} disabled={travado}>
          Montar pré-programação
        </Botao>
      </div>
      {erro && <Aviso tom="alerta">{erro}</Aviso>}
      {resultado && (
        <div className="flex flex-col gap-3">
          {resultado.carga && <p className="text-sm text-texto">{resultado.carga}</p>}
          {resultado.observacao && <p className="text-sm text-texto-suave">{resultado.observacao}</p>}
          {resultado.total > resultado.analisados && (
            <p className="text-sm text-texto-suave">
              Analisadas {resultado.analisados} de {resultado.total} atividades (o saldo e as que começam primeiro).
            </p>
          )}
          {aceitas > 0 && (
            <p className="text-sm text-sucesso">{aceitas === 1 ? "1 atividade incluída na semana ✓" : `${aceitas} atividades incluídas na semana ✓`}</p>
          )}
          {propostas.length > 0 && (
            <div className="flex flex-col gap-2">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h3 className="font-semibold text-texto">Propostas ({propostas.length})</h3>
                {aceitaveis(propostas).length > 1 && (
                  <Botao type="button" variante="secundario" onClick={() => void aceitarTodas()} carregando={aceitandoTodas} disabled={travado && !aceitandoTodas}>
                    Aceitar todas
                  </Botao>
                )}
              </div>
              <ul className="flex flex-col gap-2">{propostas.map(cartao)}</ul>
            </div>
          )}
          {deFora.length > 0 && (
            <details className="flex flex-col gap-2">
              <summary className="cursor-pointer font-semibold text-texto">Ficaram de fora ({deFora.length})</summary>
              <ul className="mt-2 flex flex-col gap-2">{deFora.map(cartao)}</ul>
            </details>
          )}
          {visiveis.length === 0 && <p className="text-sm text-texto-suave">Nenhuma proposta pendente.</p>}
        </div>
      )}
    </Cartao>
  );
}
