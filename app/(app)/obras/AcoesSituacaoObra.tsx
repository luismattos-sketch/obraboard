"use client";

import { useState, useTransition } from "react";
import { classesBotao } from "@/components/ui/Botao";
import type { ObraSituacao } from "@/lib/db/conta";
import { encerrarObraAcao, manterObraAtivaAcao, reabrirObraAcao } from "./acoes";

/** 7.1: encerrar / reabrir / manter ativa, com confirmação no encerrar. */
export function AcoesSituacaoObra({ obra }: { obra: ObraSituacao }) {
  const [confirmar, setConfirmar] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [pendente, iniciar] = useTransition();
  const rodar = (f: (id: string) => Promise<{ ok: boolean; erro?: string }>) =>
    iniciar(async () => {
      const r = await f(obra.id);
      setErro(r.ok ? null : (r.erro ?? "Não foi possível salvar."));
      setConfirmar(false);
    });
  const botao = classesBotao("secundario");

  return (
    <div className="mt-3 flex flex-col gap-2">
      <div className="flex flex-wrap gap-2">
        {obra.encerrada ? (
          <button type="button" className={botao} disabled={pendente} onClick={() => rodar(reabrirObraAcao)}>Reabrir</button>
        ) : confirmar ? (
          <>
            <button type="button" className={classesBotao("perigo")} disabled={pendente} onClick={() => rodar(encerrarObraAcao)}>
              Confirmar encerramento
            </button>
            <button type="button" className={botao} onClick={() => setConfirmar(false)}>Cancelar</button>
          </>
        ) : (
          <button type="button" className={botao} onClick={() => setConfirmar(true)}>Encerrar obra</button>
        )}
        {!obra.encerrada && !obra.ativa && (
          <button type="button" className={botao} disabled={pendente} onClick={() => rodar(manterObraAtivaAcao)}>Manter ativa</button>
        )}
      </div>
      {confirmar && <p className="text-sm text-texto-suave">A obra fica guardada só para consulta e libera uma vaga.</p>}
      {erro && <p role="alert" className="text-sm text-perigo">{erro}</p>}
    </div>
  );
}
