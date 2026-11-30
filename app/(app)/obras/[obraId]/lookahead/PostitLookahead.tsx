"use client";

import { useEffect, useRef, useState, type ComponentProps } from "react";
import type { CorPostit } from "@/lib/dominio/cronograma";
import { CLASSE_POSTIT, ROTULO_POSTIT } from "./coresPostit";
import { formatarData, numeroBR } from "@/lib/dominio/formato";
import { ItemLookahead } from "./ItemLookahead";

const diaMes = (iso: string) => formatarData(iso).slice(0, 5);

type Props = ComponentProps<typeof ItemLookahead> & {
  cor: CorPostit;
  coluna: number;
  span: number;
  antes: boolean;
  depois: boolean;
};

/** Post-it do quadro do lookahead; ao tocar, abre os detalhes (restrições, levar, editar). */
export function PostitLookahead({ cor, coluna, span, antes, depois, ...detalhe }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  // Detalhes só montam com a janela aberta (não duplicam textos nem formulários na página).
  const [aberto, setAberto] = useState(false);
  useEffect(() => {
    if (aberto && !ref.current?.open) ref.current?.showModal();
  }, [aberto]);
  const { item } = detalhe;
  const extra = [item.codigo, item.quantidade !== null ? `${numeroBR(item.quantidade)} ${item.unidade ?? ""}`.trim() : null]
    .filter(Boolean).join(" · ");
  const marcas = [
    detalhe.semanasLevadas.length > 0 && cor !== "levado" ? "já na semana" : null,
    item.origem === "manual" ? "manual" : null,
    item.removido_em ? "saiu do cronograma" : null,
    detalhe.mudou ? "mudou" : null,
  ].filter(Boolean);
  return (
    <div style={{ gridColumn: `${coluna + 1} / span ${span}` }} className="min-w-0">
      <button
        type="button"
        onClick={() => setAberto(true)}
        className={`flex h-full w-full min-w-0 flex-col gap-1 rounded-sm border-l-4 p-2 text-left text-sm shadow-[1px_2px_4px_rgba(0,0,0,0.18)] transition hover:-translate-y-0.5 hover:shadow-[2px_4px_8px_rgba(0,0,0,0.22)] ${CLASSE_POSTIT[cor]}`}
      >
        <span className="line-clamp-3 font-semibold text-texto">{item.descricao}</span>
        {extra && <span className="truncate text-xs text-texto-suave">{extra}</span>}
        <span className="flex flex-wrap justify-between gap-x-2 text-xs text-texto">
          <span className="font-semibold">{ROTULO_POSTIT[cor]}{marcas.length > 0 ? ` · ${marcas.join(" · ")}` : ""}</span>
          {(antes || depois) && (
            <span className="text-texto-suave">
              {antes ? `◀ desde ${diaMes(item.inicio)}` : ""}{antes && depois ? " " : ""}{depois ? `até ${diaMes(item.fim)} ▶` : ""}
            </span>
          )}
        </span>
      </button>
      <dialog
        ref={ref}
        aria-label={item.descricao}
        onClose={() => setAberto(false)}
        onClick={(e) => { if (e.target === e.currentTarget) e.currentTarget.close(); }}
        className="m-auto w-[min(40rem,calc(100vw-2rem))] rounded-cartao bg-transparent p-0 backdrop:bg-black/40"
      >
        {aberto && <div className="flex flex-col gap-2 rounded-cartao bg-fundo p-3">
          <div className="flex justify-end">
            <button type="button" onClick={() => ref.current?.close()} className="rounded-botao px-3 py-1 text-sm font-semibold text-primaria hover:bg-primaria-clara">
              Voltar ao quadro
            </button>
          </div>
          <ItemLookahead {...detalhe} />
        </div>}
      </dialog>
    </div>
  );
}
