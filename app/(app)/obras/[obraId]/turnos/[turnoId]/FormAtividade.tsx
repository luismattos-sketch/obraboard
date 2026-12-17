"use client";

import { useActionState, useState } from "react";
import { EditorEquipe, LINHA_VAZIA, type LinhaEquipe } from "@/components/execucao/EditorEquipe";
import { MenuResponsavel } from "@/components/responsaveis/MenuResponsavel";
import { Aviso } from "@/components/ui/Aviso";
import { Botao } from "@/components/ui/Botao";
import { Campo } from "@/components/ui/Campo";
import type { Atividade } from "@/lib/db/atividades";
import { opcoesMesmaEquipe } from "@/lib/dominio/equipePrevista";
import type { EquipePrevista } from "@/lib/dominio/programacao";
import { pessoas } from "@/lib/dominio/plural";
import type { ResponsavelRef } from "@/lib/dominio/quadro";
import { adicionarAtividadeAcao, type EstadoAcao } from "./acoes";

type Props = {
  turnoId?: string;
  atividade?: Atividade;
  /** Action de edição; sem ela o formulário adiciona. */
  acao?: (prev: EstadoAcao, form: FormData) => Promise<EstadoAcao>;
  aoCancelar?: () => void;
  /** Inclusão no turno: Responsável (obrigatório) e Equipe prevista. */
  obraId?: string;
  responsaveis?: ResponsavelRef[];
  sugestoesFuncao?: string[];
  /** Responsável já escolhido (o último usado na inclusão anterior). */
  responsavelInicial?: string | null;
  aoEscolherResponsavel?: (id: string | null) => void;
  /** Edição no turno planejado: a equipe da atividade também é editável. */
  editarEquipe?: boolean;
  /** Atividades do turno: "Mesma equipe de ..., em sequência" reaproveita a equipe de uma delas. */
  outras?: Atividade[];
};

export function FormAtividade({ turnoId, atividade, acao, aoCancelar, obraId, responsaveis, sugestoesFuncao = [], responsavelInicial = null, aoEscolherResponsavel, editarEquipe = false, outras = [] }: Props) {
  const [responsavel, setResponsavelLocal] = useState<string | null>(responsavelInicial);
  const setResponsavel = (id: string | null) => {
    setResponsavelLocal(id);
    aoEscolherResponsavel?.(id);
  };
  const [equipe, setEquipe] = useState<LinhaEquipe[]>(
    atividade && atividade.equipe.length > 0
      ? atividade.equipe.map((e) => ({ funcao: e.funcao, quantidade: String(e.quantidade) }))
      : [LINHA_VAZIA],
  );
  const [mesma, setMesma] = useState<string | null>(atividade?.mesma_equipe_de ?? null);
  const opcoes = opcoesMesmaEquipe(outras, atividade ? atividade.responsavel_id : responsavel, atividade?.id);
  const ligada = mesma && opcoes.some((o) => o.id === mesma) ? mesma : null;
  // Primeiro uso: quem não sabe a meta preenche "1 serviço" com um toque (remonta só quantidade e unidade).
  const [semMeta, setSemMeta] = useState<{ n: number; envio: number } | null>(null);
  const comEquipe = !atividade && obraId !== undefined && responsaveis !== undefined;
  const [estado, action, pendente] = useActionState<EstadoAcao, FormData>(acao ?? adicionarAtividadeAcao, null);
  const falhou = estado && !estado.ok ? estado : null;
  const erro = falhou && !falhou.campos ? falhou.erro : null;
  const campos = falhou?.campos;
  const v = falhou?.valores;
  const usarSemMeta = semMeta !== null && semMeta.envio === (falhou?.envio ?? 0);
  const inicial = {
    descricao: v?.descricao ?? atividade?.descricao ?? "",
    local: v?.local ?? atividade?.local ?? "",
    qtd: v?.qtd_planejada ?? (atividade ? String(atividade.qtd_planejada).replace(".", ",") : ""),
    unidade: v?.unidade ?? atividade?.unidade ?? "",
  };
  return (
    <form action={action} className="flex flex-col gap-3">
      {turnoId && <input type="hidden" name="turno_id" value={turnoId} />}
      {atividade && <input type="hidden" name="atividade_id" value={atividade.id} />}
      {/* Sequência: primeiro quem faz, depois o que, quanto e com quem. */}
      {comEquipe && (
        <>
          <input type="hidden" name="obra_id" value={obraId} />
          <input type="hidden" name="responsavel_id" value={responsavel ?? ""} />
          <MenuResponsavel
            obraId={obraId}
            responsaveis={responsaveis}
            valor={responsavel}
            aoMudar={setResponsavel}
            obrigatorio
            nomeCampoNovo="responsavel_novo"
          />
          {campos?.responsavel_id && <p className="-mt-2 text-sm text-perigo">{campos.responsavel_id}</p>}
        </>
      )}
      {/* key muda a cada envio com falha: remonta os campos com os valores devolvidos */}
      <div key={falhou?.envio ?? 0} className="flex flex-col gap-3">
        <Campo rotulo="Descrição" name="descricao" maxLength={200} defaultValue={inicial.descricao} erro={campos?.descricao} />
        <Campo rotulo="Local (opcional)" name="local" maxLength={100} defaultValue={inicial.local} erro={campos?.local} />
        <div key={semMeta?.n ?? 0} className="grid grid-cols-2 gap-3">
          <Campo rotulo="Quantidade" name="qtd_planejada" inputMode="decimal" defaultValue={usarSemMeta ? "1" : inicial.qtd} erro={campos?.qtd_planejada} />
          <Campo rotulo="Unidade" name="unidade" placeholder="m², m³, un" maxLength={20} defaultValue={usarSemMeta ? "serviço" : inicial.unidade} erro={campos?.unidade} />
        </div>
        {!atividade && (
          <button type="button" onClick={() => setSemMeta((m) => ({ n: (m?.n ?? 0) + 1, envio: falhou?.envio ?? 0 }))} className="-mt-1 self-start text-sm text-operacional underline">
            Não sei a meta: usar 1 serviço
          </button>
        )}
      </div>
      {comEquipe && (
        <>
          <MesmaEquipe opcoes={opcoes} ligada={ligada} aoMudar={setMesma} erro={campos?.mesma_equipe_de} />
          {!ligada && <EditorEquipe linhas={equipe} aoMudar={setEquipe} sugestoes={sugestoesFuncao} erro={campos?.equipe} />}
        </>
      )}
      {atividade && editarEquipe && (
        <>
          <input type="hidden" name="com_equipe" value="1" />
          <MesmaEquipe opcoes={opcoes} ligada={ligada} aoMudar={setMesma} erro={campos?.mesma_equipe_de} />
          {!ligada && <EditorEquipe linhas={equipe} aoMudar={setEquipe} sugestoes={sugestoesFuncao} erro={campos?.equipe} legenda="Equipe" />}
        </>
      )}
      {erro && <Aviso tom="perigo">{erro}</Aviso>}
      <div className="flex gap-2">
        <Botao type="submit" carregando={pendente}>{atividade ? "Salvar" : "Adicionar atividade"}</Botao>
        {aoCancelar && (
          <Botao type="button" variante="secundario" onClick={aoCancelar}>Cancelar</Botao>
        )}
      </div>
    </form>
  );
}

/** "Mesma equipe de ..., em sequência": a atividade usa as mesmas pessoas de outra do mesmo responsável. */
export function MesmaEquipe({
  opcoes,
  ligada,
  aoMudar,
  erro,
}: {
  opcoes: { id: string; descricao: string; equipe: EquipePrevista[] }[];
  ligada: string | null;
  aoMudar: (id: string | null) => void;
  erro?: string;
}) {
  if (opcoes.length === 0) return null;
  const origem = opcoes.find((o) => o.id === ligada);
  const rotulo = opcoes.length === 1 ? `Mesma equipe de ${opcoes[0].descricao}, em sequência` : "Mesma equipe de outra atividade, em sequência";
  return (
    <div className="flex flex-col gap-2">
      <label className="flex min-h-12 items-center gap-2 text-texto">
        <input type="checkbox" className="h-5 w-5" checked={ligada !== null} onChange={(e) => aoMudar(e.target.checked ? opcoes[0].id : null)} />
        {rotulo}
      </label>
      {ligada && <input type="hidden" name="mesma_equipe_de" value={ligada} />}
      {ligada && opcoes.length > 1 && (
        <label className="flex flex-col gap-1 text-sm text-texto-suave">
          Mesma equipe de
          <select
            className="min-h-12 rounded-botao border border-borda bg-superficie px-3 text-base text-texto"
            value={ligada}
            onChange={(e) => aoMudar(e.target.value)}
          >
            {opcoes.map((o) => (
              <option key={o.id} value={o.id}>{o.descricao}</option>
            ))}
          </select>
        </label>
      )}
      {origem && (
        <p className="text-sm text-texto-suave">
          {origem.equipe.length > 0
            ? `As mesmas pessoas (${origem.equipe.map((e) => pessoas(e.quantidade, e.funcao)).join(" + ")}): no efetivo, contam uma vez só.`
            : "As mesmas pessoas: no efetivo, contam uma vez só."}
        </p>
      )}
      {erro && <p className="text-sm text-perigo">{erro}</p>}
    </div>
  );
}
