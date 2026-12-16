"use client";

import { useState, useTransition } from "react";
import { Aviso } from "@/components/ui/Aviso";
import { classesBotao } from "@/components/ui/Botao";
import { planoPorId, valorAssinatura } from "@/lib/dominio/cobranca";
import { formatarReais, PLANOS, type Plano } from "@/lib/dominio/planos";
import { aplicarTroca, type EstadoTroca } from "@/lib/dominio/troca-plano";
import { cancelarAcao, trocarPlanoAcao } from "./acoes";

const DIA_MS = 86_400_000;

type Props = {
  estado: EstadoTroca;
  ciclo: string;
  ativa: boolean;
  fundador: boolean;
  proximoPagamento: string | null;
  /** Data da próxima cobrança já formatada (dd/mm/aaaa). */
  dataProxima: string | null;
  validaAte: string | null;
};

/** 7.8 Texto da confirmação antes de gravar a troca. */
function textoConfirmacao(p: Props, alvo: Plano["id"]): string {
  const novo = planoPorId(alvo)!;
  const t = aplicarTroca(p.estado, alvo, p.fundador, p.proximoPagamento, new Date());
  if (t.tipo === "subir") {
    const dias = p.proximoPagamento ? Math.max(Math.ceil((Date.parse(p.proximoPagamento) - Date.now()) / DIA_MS), 0) : 0;
    const preco = valorAssinatura(novo, "mensal", p.fundador);
    return `Subir para ${novo.nome} agora. Na próxima cobrança (${p.dataProxima}): ${formatarReais(preco)} + ${formatarReais(t.estado.ajuste)} da diferença dos ${dias} dias que faltam.`;
  }
  if (t.tipo === "descer") return `Mudar para ${novo.nome} em ${p.dataProxima}. Até lá você continua com ${planoPorId(p.estado.plano)!.nome}.`;
  return `Manter ${novo.nome}.`;
}

export function GerenciarAssinatura(p: Props) {
  const { estado, ciclo, ativa, dataProxima, validaAte } = p;
  const [confirmar, setConfirmar] = useState(false);
  const [alvo, setAlvo] = useState<Plano["id"] | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [pendente, iniciar] = useTransition();
  const rodar = (f: () => Promise<{ ok: boolean; erro?: string }>) =>
    iniciar(async () => {
      const r = await f();
      setErro(r.ok ? null : (r.erro ?? "Não foi possível salvar."));
      setConfirmar(false);
      setAlvo(null);
    });
  const proximo = estado.plano_proximo ? planoPorId(estado.plano_proximo) : null;

  return (
    <div className="flex flex-col gap-4">
      {ativa && ciclo === "mensal" && proximo && (
        <div className="flex flex-wrap items-center gap-2">
          <p className="text-sm">Muda para {proximo.nome} em {dataProxima}</p>
          <button type="button" className={classesBotao("secundario")} disabled={pendente}
            onClick={() => rodar(() => trocarPlanoAcao(estado.plano))}>Desistir da mudança</button>
        </div>
      )}
      {ativa && ciclo === "mensal" && (
        <label className="flex flex-col gap-1">
          <span className="font-semibold text-primaria">Trocar plano</span>
          <select value={alvo ?? estado.plano} disabled={pendente} onChange={(e) => setAlvo(e.target.value as Plano["id"])}
            className="min-h-11 rounded-botao border border-borda bg-superficie px-3 text-base">
            {PLANOS.map((pl) => <option key={pl.id} value={pl.id}>{pl.nome}</option>)}
          </select>
        </label>
      )}
      {alvo && alvo !== estado.plano && (
        <div className="flex flex-col gap-2">
          <p className="text-sm">{textoConfirmacao(p, alvo)}</p>
          <div className="flex flex-wrap gap-2">
            <button type="button" className={classesBotao("primario")} disabled={pendente} onClick={() => rodar(() => trocarPlanoAcao(alvo))}>Confirmar troca</button>
            <button type="button" className={classesBotao("secundario")} onClick={() => setAlvo(null)}>Voltar</button>
          </div>
        </div>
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
