"use client";

import { useId, useRef, useState, useTransition } from "react";
import { Aviso } from "@/components/ui/Aviso";
import { Botao } from "@/components/ui/Botao";
import { Campo } from "@/components/ui/Campo";
import type { ResultadoSugestoes } from "@/lib/db/restricoesProvaveis";
import { formatarData } from "@/lib/dominio/formato";
import type { Sugestao } from "@/lib/dominio/restricoesProvaveis";
import { CAUSAS, type Causa } from "@/lib/dominio/tipos";
import { aceitarSugestaoAcao, sugerirRestricoesAcao } from "./acoesSugestoes";

const diaMes = (iso: string) => formatarData(iso).slice(0, 5);
type Rascunho = Sugestao & { erro?: string };

function CartaoSugestao({ s, lista, aoMudar, aoAceitar, aoDescartar, ocupado, travado }: {
  s: Rascunho; lista: string; ocupado: boolean; travado: boolean;
  aoMudar: (campos: Partial<Sugestao>) => void; aoAceitar: () => void; aoDescartar: () => void;
}) {
  const [editando, setEditando] = useState(false);
  // Abriu por erro, fica aberto enquanto a pessoa corrige (limpar o erro ao digitar não fecha os campos).
  if (s.erro && !editando) setEditando(true);
  const aberto = editando || !!s.erro;
  return (
    <li className="flex flex-col gap-2 rounded-botao border border-borda p-3">
      {aberto ? (
        <>
          <label className="flex flex-col gap-1 text-sm font-medium text-texto">
            Tipo
            <select value={s.tipo} onChange={(e) => aoMudar({ tipo: e.target.value as Causa })}
              className="min-h-12 rounded-botao border border-borda bg-white px-3 font-normal">
              {(Object.keys(CAUSAS) as Causa[]).map((c) => <option key={c} value={c}>{CAUSAS[c]}</option>)}
            </select>
          </label>
          <Campo rotulo="Descrição" maxLength={300} value={s.descricao} onChange={(e) => aoMudar({ descricao: e.target.value })} />
          <Campo rotulo="Responsável" maxLength={100} list={lista} value={s.responsavel} onChange={(e) => aoMudar({ responsavel: e.target.value })} />
          <Campo rotulo="Prazo (opcional)" type="date" value={s.prazo ?? ""} onChange={(e) => aoMudar({ prazo: e.target.value || null })} />
        </>
      ) : (
        <div className="text-sm text-texto">
          <p>
            <span className="font-semibold">{CAUSAS[s.tipo]}</span> · {s.descricao}
          </p>
          <p className="text-texto-suave">
            Responsável: {s.responsavel || "—"}{s.prazo ? ` · prazo ${diaMes(s.prazo)}` : ""}
          </p>
        </div>
      )}
      {s.motivo && <p className="text-xs text-texto-suave">Por quê: {s.motivo}</p>}
      {s.erro && <Aviso tom="perigo">{s.erro}</Aviso>}
      <div className="flex flex-wrap gap-2">
        <Botao type="button" onClick={aoAceitar} carregando={ocupado} disabled={travado && !ocupado}>Aceitar</Botao>
        {!aberto && <Botao type="button" variante="secundario" onClick={() => setEditando(true)} disabled={travado}>Editar</Botao>}
        <Botao type="button" variante="discreto" onClick={aoDescartar} disabled={travado}>Descartar</Botao>
      </div>
    </li>
  );
}

/** Item 10.6: a IA sugere restrições prováveis para as semanas do Lookahead; o planejador aceita ou descarta. */
export function SugestoesRestricoes({ obraId, semanas, responsaveis, inicial }: {
  obraId: string;
  semanas: number;
  responsaveis: string[];
  /** Só para testes: resultado já carregado. */
  inicial?: ResultadoSugestoes;
}) {
  const lista = useId();
  const [resultado, setResultado] = useState<ResultadoSugestoes | null>(inicial ?? null);
  const [pendentes, setPendentes] = useState<Rascunho[]>(inicial?.sugestoes ?? []);
  const [criadas, setCriadas] = useState<Record<string, number>>({});
  const [erro, setErro] = useState<string | null>(null);
  const [ocupadas, setOcupadas] = useState<Set<string>>(new Set());
  const [gerando, iniciar] = useTransition();
  const [aceitandoTodas, setAceitandoTodas] = useState(false);
  const atuais = useRef(pendentes);
  atuais.current = pendentes;
  // Enquanto uma restrição é gravada, o painel inteiro fica travado (evita aceitar duas vezes ou descartar no meio).
  const travado = ocupadas.size > 0 || aceitandoTodas;

  const sugerir = () => {
    if (pendentes.length && !window.confirm("Gerar sugestões novas? As que estão na tela e não foram aceitas somem.")) return;
    iniciar(async () => {
      let r: Awaited<ReturnType<typeof sugerirRestricoesAcao>>;
      try {
        r = await sugerirRestricoesAcao(obraId, semanas);
      } catch {
        return setErro("Não deu para sugerir agora. Tente de novo em instantes.");
      }
      if (!r.ok) return setErro(r.erro);
      setErro(null);
      setResultado(r.dados);
      setPendentes(r.dados.sugestoes);
      setCriadas({});
    });
  };

  const mudar = (chave: string, campos: Partial<Rascunho>) =>
    setPendentes((l) => l.map((s) => (s.chave === chave ? { ...s, ...campos } : s)));

  const aceitar = async (s: Rascunho) => {
    setOcupadas((o) => new Set(o).add(s.chave));
    let r: Awaited<ReturnType<typeof aceitarSugestaoAcao>>;
    try {
      r = await aceitarSugestaoAcao(obraId, s.item_id, { tipo: s.tipo, descricao: s.descricao, responsavel: s.responsavel, prazo: s.prazo });
    } catch {
      r = { ok: false, erro: "Sem conexão — tente de novo." };
    }
    setOcupadas((o) => { const n = new Set(o); n.delete(s.chave); return n; });
    if (!r.ok) {
      mudar(s.chave, { erro: r.erro });
      return false;
    }
    setPendentes((l) => l.filter((x) => x.chave !== s.chave));
    setCriadas((c) => ({ ...c, [s.item_id]: (c[s.item_id] ?? 0) + 1 }));
    return true;
  };
  const aceitarTodas = async (itemId: string) => {
    setAceitandoTodas(true);
    try {
      // Lê a lista atual a cada passo; para na primeira que der erro (ela fica aberta para corrigir).
      for (;;) {
        const proxima = atuais.current.find((x) => x.item_id === itemId && !x.erro);
        if (!proxima || !(await aceitar(proxima))) break;
      }
    } finally {
      setAceitandoTodas(false);
    }
  };

  const comSugestao = resultado ? resultado.itens.filter((i) => pendentes.some((s) => s.item_id === i.id) || criadas[i.id]) : [];

  return (
    <section aria-labelledby="titulo-sugestoes" className="flex flex-col gap-3">
      <h2 id="titulo-sugestoes" className="sr-only">Restrições prováveis</h2>
      <div>
        <Botao type="button" variante="secundario" onClick={sugerir} carregando={gerando} disabled={travado}>Sugerir restrições com IA</Botao>
      </div>
      {erro && <Aviso tom="alerta">{erro}</Aviso>}
      {resultado && (
        <div className="flex flex-col gap-3">
          {resultado.total > resultado.analisadas && (
            <p className="text-sm text-texto-suave">
              Analisadas {resultado.analisadas} de {resultado.total} atividades (as que começam primeiro).
            </p>
          )}
          {resultado.sugestoes.length === 0 && <p className="text-sm text-texto-suave">Nenhuma restrição provável encontrada.</p>}
          <datalist id={lista}>{responsaveis.map((r) => <option key={r} value={r} />)}</datalist>
          {comSugestao.map((i) => {
            const minhas = pendentes.filter((s) => s.item_id === i.id);
            return (
              <div key={i.id} className="flex flex-col gap-2 rounded-botao border border-borda bg-superficie p-3">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <h3 className="font-semibold text-texto">
                    {i.descricao} <span className="text-sm font-normal text-texto-suave">· começa {diaMes(i.inicio)}</span>
                  </h3>
                  {minhas.length > 1 && (
                    <Botao type="button" variante="secundario" onClick={() => aceitarTodas(i.id)} disabled={travado}>
                      Aceitar todas
                    </Botao>
                  )}
                </div>
                {criadas[i.id] ? (
                  <p className="text-sm text-sucesso">
                    {criadas[i.id] === 1 ? "Restrição criada ✓" : `${criadas[i.id]} restrições criadas ✓`}
                  </p>
                ) : null}
                <ul className="flex flex-col gap-2">
                  {minhas.map((s) => (
                    <CartaoSugestao key={s.chave} s={s} lista={lista} ocupado={ocupadas.has(s.chave)} travado={travado}
                      aoMudar={(c) => mudar(s.chave, { ...c, erro: undefined })}
                      aoAceitar={() => void aceitar(s)}
                      aoDescartar={() => setPendentes((l) => l.filter((x) => x.chave !== s.chave))} />
                  ))}
                </ul>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
