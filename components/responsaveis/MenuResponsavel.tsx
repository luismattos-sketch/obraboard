"use client";

import { useId, useState } from "react";
import { criarResponsavelAcao } from "@/app/(app)/obras/[obraId]/acoesResponsaveis";
import type { ResponsavelRef } from "@/lib/dominio/quadro";

const NOVO = "__novo__";
const campo =
  "min-h-12 w-full rounded-botao border border-borda bg-superficie px-3 text-base text-texto focus-visible:outline-2 focus-visible:outline-operacional disabled:opacity-70";

type Props = {
  obraId: string;
  responsaveis: ResponsavelRef[];
  valor: string | null;
  aoMudar: (id: string | null) => void;
  desabilitado?: boolean;
  /** Sem sessão do planejador (link de campo) não há "+ Novo responsável…". */
  podeCriar?: boolean;
  rotulo?: string;
  /** Formulário que exige responsável: sem "Sem responsável"; obra sem nenhum já abre o campo de nome. */
  obrigatorio?: boolean;
  /** Com obrigatorio: o nome digitado vai no formulário (nomeCampoNovo e nomeCampoNovo_especialidade) e o servidor cria o responsável ao salvar. */
  nomeCampoNovo?: string;
};

/** Menu único de responsável: ativos em ordem alfabética, "Sem responsável" e "+ Novo responsável…". */
export function MenuResponsavel({ obraId, responsaveis, valor, aoMudar, desabilitado, podeCriar = true, rotulo = "Responsável", obrigatorio = false, nomeCampoNovo }: Props) {
  const id = useId();
  const nenhumAtivo = !responsaveis.some((r) => r.ativo);
  // Obra sem responsável e formulário que exige um: o campo de nome já vem aberto (sem caçar "+ Novo" no menu).
  const [novo, setNovo] = useState<string | null>(obrigatorio && podeCriar && nenhumAtivo && !valor ? "" : null);
  const [especialidade, setEspecialidade] = useState("");
  const [criados, setCriados] = useState<ResponsavelRef[]>([]);
  const [erro, setErro] = useState<string | null>(null);
  const [salvando, setSalvando] = useState(false);

  const todos = [...responsaveis, ...criados.filter((c) => !responsaveis.some((r) => r.id === c.id))];
  const atual = valor ? todos.find((r) => r.id === valor) : undefined;
  const ativos = todos.filter((r) => r.ativo).sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));

  async function criar() {
    if (!novo?.trim()) return;
    setSalvando(true);
    setErro(null);
    try {
      const r = await criarResponsavelAcao(obraId, { nome: novo, especialidade });
      if (!r.ok) return setErro(r.erro);
      setCriados((cs) => [...cs, { id: r.dados.id, nome: r.dados.nome, ativo: true, especialidade: r.dados.especialidade }]);
      setNovo(null);
      setEspecialidade("");
      aoMudar(r.dados.id);
    } catch {
      setErro("Sem conexão — tente de novo.");
    } finally {
      setSalvando(false);
    }
  }

  // Nenhum responsável ainda: em vez do menu vazio, só o nome (o servidor cria ao salvar o formulário).
  const soNome = obrigatorio && podeCriar && !!nomeCampoNovo && ativos.length === 0 && novo !== null;
  return (
    <div className="flex flex-col gap-2">
      {soNome ? (
        <p className="text-sm font-medium text-texto">Quem comanda essa frente?</p>
      ) : (
        <label htmlFor={id} className="text-sm font-medium text-texto">{rotulo}</label>
      )}
      {!soNome && (
      <select
        id={id}
        className={campo}
        value={novo !== null ? NOVO : (valor ?? "")}
        disabled={desabilitado}
        onChange={(e) => {
          if (e.target.value === NOVO) return setNovo("");
          setNovo(null);
          aoMudar(e.target.value || null);
        }}
      >
        <option value="" disabled={obrigatorio && ativos.length > 0}>{obrigatorio ? "Escolha quem comanda…" : "Sem responsável"}</option>
        {atual && !atual.ativo && <option value={atual.id}>{atual.nome} (inativo)</option>}
        {ativos.map((r) => (
          <option key={r.id} value={r.id}>{r.especialidade ? `${r.nome} — ${r.especialidade}` : r.nome}</option>
        ))}
        {podeCriar && <option value={NOVO}>+ Novo responsável…</option>}
      </select>
      )}
      {nomeCampoNovo && novo !== null && (
        <>
          <input type="hidden" name={nomeCampoNovo} value={novo} />
          <input type="hidden" name={`${nomeCampoNovo}_especialidade`} value={especialidade} />
        </>
      )}
      {novo !== null && (
        <div className="flex flex-wrap gap-2 sm:flex-nowrap">
          <input
            aria-label="Nome do novo responsável"
            maxLength={60}
            autoFocus={!soNome}
            className={campo}
            placeholder={soNome ? "Nome do responsável pela equipe" : "Nome"}
            value={novo}
            onChange={(e) => setNovo(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                void criar();
              }
            }}
          />
          <input
            aria-label="Especialidade do novo responsável (opcional)"
            maxLength={40}
            className={campo}
            placeholder="Especialidade (opcional)"
            value={especialidade}
            onChange={(e) => setEspecialidade(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                void criar();
              }
            }}
          />
          {!soNome && (
          <button
            type="button"
            disabled={salvando || !novo.trim()}
            className="min-h-12 shrink-0 rounded-botao bg-primaria px-4 font-semibold text-white disabled:opacity-60"
            onClick={() => void criar()}
          >
            {salvando ? "Salvando…" : "Adicionar"}
          </button>
          )}
        </div>
      )}
      {erro && <p className="text-sm text-perigo">{erro}</p>}
    </div>
  );
}
