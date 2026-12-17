"use client";

import { useState, useTransition } from "react";
import { Selo } from "@/components/ui/Selo";
import { rotuloSituacao, rotuloUltimoUso, type ContaAdmin } from "@/lib/dominio/admin";
import type { Tom } from "@/lib/dominio/tipos";
import { definirCortesiaAcao, estenderTesteAcao, liberarObraExemploAcao } from "./acoes";

const TOM: Record<string, Tom> = { teste: "info", assinante: "sucesso", cortesia: "sucesso", so_consulta: "alerta" };
const data = (iso: string) => new Date(iso).toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" });
const botao =
  "inline-flex min-h-9 items-center rounded-botao border border-operacional px-3 text-sm font-semibold text-primaria hover:bg-primaria-clara disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-operacional";

export function ContasAdmin({ contas, agoraIso }: { contas: ContaAdmin[]; agoraIso: string }) {
  const agora = new Date(agoraIso);
  if (contas.length === 0) return <p className="text-texto-suave">Nenhuma conta ainda.</p>;
  return (
    <ul className="flex flex-col gap-2">
      {contas.map((c) => <LinhaConta key={c.userId} c={c} agora={agora} />)}
    </ul>
  );
}

function LinhaConta({ c, agora }: { c: ContaAdmin; agora: Date }) {
  const [pendente, iniciar] = useTransition();
  const [erro, setErro] = useState<string | null>(null);

  function agir(fn: () => Promise<{ ok: boolean; erro?: string }>) {
    setErro(null);
    iniciar(async () => {
      const r = await fn();
      if (!r.ok) setErro(r.erro ?? "Não foi possível salvar.");
    });
  }
  const empresaId = c.empresaId;

  return (
    <li className="flex flex-col gap-3 rounded-cartao border border-borda bg-superficie p-4 shadow-sm md:flex-row md:flex-wrap md:items-center md:gap-x-4">
      {/* Nome, e-mail e datas têm largura mínima: os botões quebram para a linha de baixo antes de espremer este bloco. */}
      <div className="min-w-0 md:min-w-64 md:grow md:basis-64">
        <p className="font-semibold break-words text-primaria">{c.empresa}</p>
        <p className="text-sm break-all text-texto">{c.email}</p>
        <p className="text-xs text-texto-suave">
          Cadastro {data(c.cadastro)}{c.ultimoLogin ? ` · último login ${data(c.ultimoLogin)}` : " · nunca entrou"}
        </p>
      </div>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm md:w-72 md:shrink-0">
        {c.situacao && <Selo tom={TOM[c.situacao.estado]}>{rotuloSituacao(c.situacao)}</Selo>}
        <span>Uso: <strong>{rotuloUltimoUso(c.ultimoUso, agora)}</strong></span>
        <span>{c.obrasAbertas} {c.obrasAbertas === 1 ? "obra" : "obras"}</span>
        {c.exemplo === "tem" && <span className="text-texto-suave">com exemplo</span>}
        {c.exemplo === "pendente" && <span className="text-texto-suave">exemplo na próxima entrada</span>}
      </div>
      {empresaId && (
        <div className="flex flex-wrap gap-2 md:grow md:justify-end">
          <button type="button" className={botao} disabled={pendente}
            onClick={() => {
              if (c.cortesia && !confirm(`Tirar a cortesia de ${c.empresa}?`)) return;
              agir(() => definirCortesiaAcao(empresaId, !c.cortesia));
            }}>
            {c.cortesia ? "Tirar cortesia" : "Dar cortesia"}
          </button>
          <button type="button" className={botao} disabled={pendente} onClick={() => agir(() => estenderTesteAcao(empresaId, 7))}>
            +7 dias de teste
          </button>
          <button type="button" className={botao} disabled={pendente} onClick={() => agir(() => estenderTesteAcao(empresaId, 30))}>
            +30 dias de teste
          </button>
          {c.exemplo === "nao" && (
            <button type="button" className={botao} disabled={pendente}
              onClick={() => {
                if (!confirm(`Dar a obra de exemplo para ${c.empresa}? Ela aparece na próxima vez que a conta entrar.`)) return;
                agir(() => liberarObraExemploAcao(empresaId));
              }}>
              Dar obra de exemplo
            </button>
          )}
        </div>
      )}
      {erro && <p role="alert" className="text-sm text-perigo md:basis-full">{erro}</p>}
    </li>
  );
}
