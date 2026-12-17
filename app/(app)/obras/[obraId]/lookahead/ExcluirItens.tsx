"use client";

import { useMemo, useState, useTransition } from "react";
import { Aviso } from "@/components/ui/Aviso";
import { Botao } from "@/components/ui/Botao";
import { formatarData } from "@/lib/dominio/formato";
import { excluirItensAcao } from "./acoes";

type Item = { id: string; codigo: string | null; descricao: string; inicio: string; fim: string };

const diaMes = (iso: string) => formatarData(iso).slice(0, 5);
const normalizar = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
const periodo = (i: Item) => (i.inicio === i.fim ? diaMes(i.inicio) : `${diaMes(i.inicio)} – ${diaMes(i.fim)}`);

/** Tira do lookahead o que veio do cronograma e não é atividade (grupos, marcos) e traz de volta. */
export function ExcluirItens({
  obraId,
  itens,
  grupos,
  excluidos,
}: {
  obraId: string;
  /** Importados que estão no lookahead. */
  itens: Item[];
  /** Ids dos importados que são grupos (têm subitens). */
  grupos: string[];
  excluidos: Item[];
}) {
  const [aberto, setAberto] = useState(false);
  const [filtro, setFiltro] = useState("");
  const [marcados, setMarcados] = useState<Set<string>>(new Set());
  const [msg, setMsg] = useState<{ ok: boolean; texto: string } | null>(null);
  const [pendente, iniciar] = useTransition();

  const visiveis = useMemo(() => {
    const f = normalizar(filtro.trim());
    return f ? itens.filter((i) => normalizar(`${i.codigo ?? ""} ${i.descricao}`).includes(f)) : itens;
  }, [itens, filtro]);

  function enviar(ids: string[], excluir: boolean) {
    setMsg(null);
    iniciar(async () => {
      const r = await excluirItensAcao(obraId, ids, excluir);
      setMsg(r.ok ? { ok: true, texto: r.dados } : { ok: false, texto: r.erro });
      if (r.ok) setMarcados(new Set());
    });
  }

  const alternar = (id: string) =>
    setMarcados((m) => {
      const n = new Set(m);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });
  const todosVisiveis = visiveis.length > 0 && visiveis.every((i) => marcados.has(i.id));

  if (itens.length === 0 && excluidos.length === 0) return null;

  return (
    <div className="flex flex-col gap-2">
      {grupos.length > 0 && (
        <Aviso tom="alerta">
          <span className="flex flex-wrap items-center gap-2">
            <span>
              {grupos.length === 1 ? "1 item do cronograma é um grupo" : `${grupos.length} itens do cronograma são grupos`} (têm subitens), não atividades.
            </span>
            <Botao type="button" variante="secundario" carregando={pendente}
              onClick={() => { if (confirm(`Tirar ${grupos.length === 1 ? "o grupo" : `os ${grupos.length} grupos`} do lookahead? Eles ficam em "Excluídos" e não voltam ao reimportar.`)) enviar(grupos, true); }}>
              {grupos.length === 1 ? "Excluir o grupo" : `Excluir os ${grupos.length} grupos`}
            </Botao>
          </span>
        </Aviso>
      )}
      {msg && <Aviso tom={msg.ok ? "sucesso" : "perigo"}>{msg.texto}</Aviso>}

      {!aberto ? (
        itens.length > 0 && (
          <div>
            <Botao type="button" variante="discreto" onClick={() => setAberto(true)}>Excluir itens do cronograma</Botao>
          </div>
        )
      ) : (
        <div className="flex flex-col gap-2 rounded-botao border border-borda p-3">
          <p className="text-sm text-texto-suave">
            Marque o que não é atividade (marcos, grupos, linhas de controle) e exclua. O item sai do quadro, não volta ao reimportar e fica em &quot;Excluídos&quot; para trazer de volta.
          </p>
          <input type="search" value={filtro} onChange={(e) => setFiltro(e.target.value)}
            placeholder="Filtrar por código ou nome" aria-label="Filtrar itens"
            className="min-h-12 rounded-botao border border-borda bg-white px-3 text-sm" />
          <label className="flex items-center gap-2 text-sm font-semibold">
            <input type="checkbox" checked={todosVisiveis} disabled={visiveis.length === 0}
              onChange={() => setMarcados((m) => {
                const n = new Set(m);
                for (const i of visiveis) {
                  if (todosVisiveis) n.delete(i.id);
                  else n.add(i.id);
                }
                return n;
              })} />
            Marcar {filtro.trim() ? "os filtrados" : "todos"} ({visiveis.length})
          </label>
          <ul className="max-h-80 overflow-y-auto rounded-botao border border-borda text-sm">
            {visiveis.map((i) => (
              <li key={i.id} className="border-b border-borda last:border-b-0">
                <label className="flex items-start gap-2 px-2 py-1.5">
                  <input type="checkbox" checked={marcados.has(i.id)} onChange={() => alternar(i.id)} className="mt-1" />
                  <span className="min-w-0">
                    <span className="font-semibold">{i.descricao}</span>
                    <span className="block text-xs text-texto-suave">{[i.codigo, periodo(i)].filter(Boolean).join(" · ")}</span>
                  </span>
                </label>
              </li>
            ))}
            {visiveis.length === 0 && <li className="px-2 py-1.5 text-texto-suave">Nada com esse filtro.</li>}
          </ul>
          <div className="flex flex-wrap gap-2">
            <Botao type="button" variante="perigo" carregando={pendente} disabled={marcados.size === 0}
              onClick={() => enviar([...marcados], true)}>
              Excluir {marcados.size === 1 ? "1 item" : `${marcados.size} itens`}
            </Botao>
            <Botao type="button" variante="discreto" onClick={() => { setAberto(false); setMarcados(new Set()); setFiltro(""); }}>
              Fechar
            </Botao>
          </div>
        </div>
      )}

      {excluidos.length > 0 && (
        <details className="text-sm">
          <summary className="cursor-pointer text-primaria">Excluídos ({excluidos.length})</summary>
          <ul className="mt-1 max-h-80 overflow-y-auto rounded-botao border border-borda">
            {excluidos.map((i) => (
              <li key={i.id} className="flex items-center justify-between gap-2 border-b border-borda px-2 py-1.5 last:border-b-0">
                <span className="min-w-0">
                  <span className="font-semibold">{i.descricao}</span>
                  <span className="block text-xs text-texto-suave">{[i.codigo, periodo(i)].filter(Boolean).join(" · ")}</span>
                </span>
                <button type="button" disabled={pendente} onClick={() => enviar([i.id], false)}
                  className="shrink-0 rounded-botao px-2 py-1 font-semibold text-primaria hover:bg-primaria-clara disabled:opacity-60">
                  Trazer de volta
                </button>
              </li>
            ))}
          </ul>
          {excluidos.length > 1 && (
            <button type="button" disabled={pendente} onClick={() => enviar(excluidos.map((i) => i.id), false)}
              className="mt-1 rounded-botao px-2 py-1 font-semibold text-primaria hover:bg-primaria-clara disabled:opacity-60">
              Trazer todos de volta
            </button>
          )}
        </details>
      )}
    </div>
  );
}
