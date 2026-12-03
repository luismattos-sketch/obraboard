"use client";

import { useState, useTransition } from "react";
import { Aviso } from "@/components/ui/Aviso";
import { classesBotao } from "@/components/ui/Botao";
import { PLANOS } from "@/lib/dominio/planos";
import { cancelarAcao, trocarPlanoAcao } from "./acoes";

export function GerenciarAssinatura({ plano, ciclo, ativa, validaAte }: { plano: string; ciclo: string; ativa: boolean; validaAte: string | null }) {
  const [confirmar, setConfirmar] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [pendente, iniciar] = useTransition();
  const rodar = (f: () => Promise<{ ok: boolean; erro?: string }>) =>
    iniciar(async () => {
      const r = await f();
      setErro(r.ok ? null : (r.erro ?? "Não foi possível salvar."));
      setConfirmar(false);
    });

  return (
    <div className="flex flex-col gap-4">
      {ativa && ciclo === "mensal" && (
        <label className="flex flex-col gap-1">
          <span className="font-semibold text-primaria">Trocar plano (vale na hora; o novo valor entra na próxima cobrança)</span>
          <select defaultValue={plano} disabled={pendente} onChange={(e) => rodar(() => trocarPlanoAcao(e.target.value))}
            className="min-h-11 rounded-botao border border-borda bg-superficie px-3 text-base">
            {PLANOS.map((p) => <option key={p.id} value={p.id}>{p.nome}</option>)}
          </select>
        </label>
      )}
      {confirmar ? (
        <div className="flex flex-col gap-2">
          <p className="text-sm">
            {validaAte ? `Sua assinatura vale até ${validaAte}. Depois disso, as obras ficam só para consulta.` : "A assinatura será cancelada agora."}
          </p>
          <div className="flex flex-wrap gap-2">
            <button type="button" className={classesBotao("perigo")} disabled={pendente} onClick={() => rodar(cancelarAcao)}>Confirmar cancelamento</button>
            <button type="button" className={classesBotao("secundario")} onClick={() => setConfirmar(false)}>Voltar</button>
          </div>
        </div>
      ) : (
        <button type="button" className={`${classesBotao("secundario")} self-start`} onClick={() => setConfirmar(true)}>Cancelar assinatura</button>
      )}
      {erro && <Aviso tom="perigo">{erro}</Aviso>}
    </div>
  );
}
