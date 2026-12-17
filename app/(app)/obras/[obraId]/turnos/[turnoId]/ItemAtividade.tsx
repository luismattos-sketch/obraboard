"use client";

import { textoEquipeDaAtividade } from "@/lib/dominio/equipePrevista";
import { qtdComUnidade } from "@/lib/dominio/plural";
import { useActionState, useEffect, useState } from "react";
import { Aviso } from "@/components/ui/Aviso";
import { Botao } from "@/components/ui/Botao";
import type { Atividade } from "@/lib/db/atividades";
import { Selo } from "@/components/ui/Selo";
import type { StatusSemana } from "@/lib/dominio/programacao";
import { seloDaAtividade } from "@/lib/dominio/foraDoDia";
import type { ResponsavelRef } from "@/lib/dominio/quadro";
import { MenuResponsavel } from "@/components/responsaveis/MenuResponsavel";
import {
  confirmarAtividadeAcao,
  definirResponsavelAcao,
  editarAtividadeAcao,
  moverAtividadeAcao,
  removerAtividadeAcao,
  type EstadoAcao,
} from "./acoes";
import { FormAtividade } from "./FormAtividade";

function BotaoAcao({
  acao,
  atividadeId,
  direcao,
  rotulo,
  children,
  variante = "secundario",
  desabilitado,
  confirmar,
  aoErro,
}: {
  acao: (p: EstadoAcao, f: FormData) => Promise<EstadoAcao>;
  atividadeId: string;
  direcao?: "cima" | "baixo";
  rotulo: string;
  children: React.ReactNode;
  variante?: "primario" | "secundario" | "perigo" | "discreto";
  desabilitado?: boolean;
  confirmar?: string;
  aoErro: (mensagem: string) => void;
}) {
  const [estado, action, pendente] = useActionState<EstadoAcao, FormData>(acao, null);
  useEffect(() => {
    if (estado && !estado.ok) aoErro(estado.erro);
  }, [estado, aoErro]);
  return (
    <form
      action={action}
      onSubmit={(e) => {
        if (confirmar && !window.confirm(confirmar)) e.preventDefault();
      }}
    >
      <input type="hidden" name="atividade_id" value={atividadeId} />
      {direcao && <input type="hidden" name="direcao" value={direcao} />}
      <Botao
        type="submit"
        variante={variante}
        aria-label={rotulo}
        disabled={desabilitado || pendente}
        className="min-h-10 px-3 text-sm"
      >
        {children}
      </Botao>
    </form>
  );
}

export function ItemAtividade({
  atividade: a,
  primeira,
  ultima,
  semanaStatus = null,
  obraId,
  responsaveis,
  planejado = false,
  sugestoesFuncao = [],
  todas = [],
}: {
  atividade: Atividade;
  /** Atividades do turno ("mesma equipe de ..."). */
  todas?: Atividade[];
  primeira: boolean;
  ultima: boolean;
  semanaStatus?: StatusSemana | null;
  obraId: string;
  responsaveis: ResponsavelRef[];
  /** Turno ainda não liberado: editar inclui a equipe e há "Confirmar". */
  planejado?: boolean;
  sugestoesFuncao?: string[];
}) {
  const [editando, setEditando] = useState(false);
  const [erroAcao, setErroAcao] = useState<string | null>(null);
  const [trocando, setTrocando] = useState(false);
  const selo = seloDaAtividade(a, semanaStatus);

  async function trocarResponsavel(id: string | null) {
    setTrocando(true);
    setErroAcao(null);
    try {
      const r = await definirResponsavelAcao(a.id, id);
      if (!r.ok) setErroAcao(r.erro);
    } catch {
      setErroAcao("Sem conexão — tente de novo.");
    } finally {
      setTrocando(false);
    }
  }

  if (editando) {
    return (
      <li className="py-3">
        <FormAtividade
          atividade={a}
          acao={async (prev, form) => {
            const r = await editarAtividadeAcao(prev, form);
            if (r?.ok) setEditando(false);
            return r;
          }}
          aoCancelar={() => setEditando(false)}
          editarEquipe={planejado}
          sugestoesFuncao={sugestoesFuncao}
          outras={todas}
        />
      </li>
    );
  }

  return (
    <li id={`atividade-${a.id}`} className="flex scroll-mt-24 flex-col gap-2 py-3 target:rounded-botao target:bg-primaria/5">
      <div>
        <p className="flex flex-wrap items-center gap-2 font-medium text-texto">
          {a.descricao}
          {selo && <Selo tom={selo.tom}>{selo.texto}</Selo>}
          {planejado && a.equipe_confirmada && <Selo tom="sucesso">Confirmada</Selo>}
        </p>
        <p className="text-sm text-texto-suave">
          {a.local ? `${a.local} · ` : ""}
          {qtdComUnidade(a.qtd_planejada, a.unidade)}
          {a.origem_id ? " · pendente do turno anterior" : ""}
        </p>
        {textoEquipeDaAtividade(a, todas) && <p className="text-sm text-texto-suave">{textoEquipeDaAtividade(a, todas)}</p>}
      </div>
      <div className="max-w-xs">
        <MenuResponsavel obraId={obraId} responsaveis={responsaveis} valor={a.responsavel_id} aoMudar={trocarResponsavel} desabilitado={trocando} />
      </div>
      {erroAcao && <Aviso tom="perigo">{erroAcao}</Aviso>}
      <div className="flex flex-wrap gap-2">
        <BotaoAcao acao={moverAtividadeAcao} atividadeId={a.id} direcao="cima" rotulo="Subir" desabilitado={primeira} aoErro={setErroAcao}>
          ↑
        </BotaoAcao>
        <BotaoAcao acao={moverAtividadeAcao} atividadeId={a.id} direcao="baixo" rotulo="Descer" desabilitado={ultima} aoErro={setErroAcao}>
          ↓
        </BotaoAcao>
        <Botao type="button" variante="secundario" className="min-h-10 px-3 text-sm" onClick={() => {
            setErroAcao(null);
            setEditando(true);
          }}>
          Editar
        </Botao>
        <BotaoAcao acao={removerAtividadeAcao} atividadeId={a.id} rotulo="Remover" variante="discreto" confirmar="Remover esta atividade?" aoErro={setErroAcao}>
          Remover
        </BotaoAcao>
        {planejado && !a.equipe_confirmada && (
          <BotaoAcao acao={confirmarAtividadeAcao} atividadeId={a.id} rotulo="Confirmar" variante="primario" aoErro={setErroAcao}>
            Confirmar
          </BotaoAcao>
        )}
      </div>
    </li>
  );
}
