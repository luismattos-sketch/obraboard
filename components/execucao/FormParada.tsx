"use client";

import { useState } from "react";
import type { DadosOcorrencia } from "@/lib/db/validacao";
import { horaAgoraSaoPaulo } from "@/lib/dominio/entrada";
import type { ResponsavelRef } from "@/lib/dominio/quadro";
import type { AtividadeRef } from "@/lib/dominio/paradaAtividades";
import { CAUSAS, GRUPO_CAUSA, type Causa } from "@/lib/dominio/tipos";

/** Aviso de parada (aberta) ou parada já encerrada ("Já voltaram às"): o mesmo formulário no campo e no turno. */

export type FormParadaDados = {
  quantidade: string;
  funcao: string;
  causa: string;
  /** Equipe aguardada (só com "Aguardando outra equipe"). */
  aguardando: string;
  inicio: string;
  /** Vazio = parada aberta. */
  fim: string;
  observacao: string;
  /** Parada dos recebidos por empréstimo. */
  emprestimoId: string | null;
  /** "Avisar parada" da equipe: uma parada por função (no lugar de quantidade/função). */
  itens?: { funcao: string; quantidade: string }[] | null;
  /** Atividades marcadas. null/ausente = a equipe não tem atividade no turno; [] = havia e nenhuma foi marcada. */
  atividadeIds?: string[] | null;
};

/** Efetivo da equipe somado por função (só quem tem gente). */
export function funcoesDaEquipe(efetivo: { funcao: string; quantidade: number }[]): { funcao: string; quantidade: number }[] {
  const soma = new Map<string, number>();
  for (const e of efetivo) if (e.quantidade > 0) soma.set(e.funcao, (soma.get(e.funcao) ?? 0) + e.quantidade);
  return [...soma].map(([funcao, quantidade]) => ({ funcao, quantidade }));
}

/** Parada da equipe: uma ocorrência por função marcada (a equipe toda = todas as funções). */
/**
 * Atividades a enviar: as da lista atual que não foram desmarcadas (guarda-se o que foi desmarcado, então
 * atividade nova entra marcada e atividade apagada some). null = a equipe não tem atividade no turno.
 */
export function atividadesMarcadas(opcoes: AtividadeRef[], desmarcadas: string[]): string[] | null {
  if (opcoes.length === 0) return null;
  return opcoes.filter((a) => !desmarcadas.includes(a.id)).map((a) => a.id);
}

export function montarParadas(f: FormParadaDados, novoId: () => string): DadosOcorrencia[] | string {
  if (!f.itens) {
    const d = montarParada(f, novoId());
    return typeof d === "string" ? d : [d];
  }
  const itens = f.itens.filter((i) => i.quantidade !== "" && Number(i.quantidade) !== 0);
  if (itens.length === 0) return "Escolha quem parou";
  const lista: DadosOcorrencia[] = [];
  for (const i of itens) {
    const d = montarParada({ ...f, funcao: i.funcao, quantidade: i.quantidade, itens: null }, novoId());
    if (typeof d === "string") return d === "Informe a quantidade" ? `Informe quantos ${i.funcao} pararam` : d;
    lista.push(d);
  }
  return lista;
}

export function montarParada(f: FormParadaDados, id: string): DadosOcorrencia | string {
  const quantidade = Number(f.quantidade);
  if (!f.quantidade || !Number.isInteger(quantidade) || quantidade < 1) return "Informe a quantidade";
  if (!f.funcao) return "Escolha a função";
  if (!f.causa) return "Informe a causa";
  if (!f.inicio) return "Informe desde que horas";
  if (Array.isArray(f.atividadeIds) && f.atividadeIds.length === 0) return "Escolha a atividade que parou";
  const aguardando = f.causa === "atividade_predecessora" ? f.aguardando || null : null;
  if (f.causa === "atividade_predecessora" && !aguardando) return "Escolha a equipe que vocês aguardam";
  return {
    id, tipo: "parado", funcao: f.funcao, quantidade, hora_inicio: f.inicio, hora_fim: f.fim || null,
    destino_responsavel_id: null, emprestimo_id: f.emprestimoId, causa: f.causa as Causa,
    observacao: f.observacao.trim() || null, aguardando_responsavel_id: aguardando,
    atividade_ids: f.atividadeIds ?? [],
  };
}

const campo =
  "min-h-12 rounded-botao border border-borda bg-superficie px-3 text-base text-texto focus-visible:outline-2 focus-visible:outline-operacional";
const botao =
  "min-h-12 rounded-botao border border-operacional bg-superficie px-3 font-semibold text-primaria hover:bg-primaria-clara";

export const rotuloCausa = (c: Causa) => `${CAUSAS[c]}${GRUPO_CAUSA[c] === "externa" ? " (externa)" : ""}`;

export function FormParada({
  responsavelId,
  funcoes,
  equipe,
  atividades,
  destinos,
  emprestimoId = null,
  inicial,
  enviar,
  cancelar,
}: {
  responsavelId: string | null;
  funcoes: string[];
  /** "Avisar parada" da equipe: efetivo por função; o padrão é a equipe toda parada. */
  equipe?: { funcao: string; quantidade: number }[];
  /** Atividades da equipe no turno ("Qual atividade parou?", todas marcadas). */
  atividades?: AtividadeRef[];
  destinos: ResponsavelRef[];
  emprestimoId?: string | null;
  inicial?: Partial<FormParadaDados>;
  enviar: (f: FormParadaDados, foto: File | null) => void;
  cancelar: () => void;
}) {
  const [f, setF] = useState<FormParadaDados>(() => ({
    quantidade: "", funcao: funcoes[0] ?? "", causa: "", aguardando: "", inicio: horaAgoraSaoPaulo(), fim: "", observacao: "",
    emprestimoId, ...inicial,
  }));
  const [foto, setFoto] = useState<File | null>(null);
  const [quem, setQuem] = useState<"toda" | "parte">("toda");
  /** Só parte da equipe: função marcada → quantidade. */
  const [parte, setParte] = useState<Record<string, string>>({});
  const opcoes = atividades ?? [];
  const [desmarcadas, setDesmarcadas] = useState<string[]>([]);
  const comAtividades = (x: FormParadaDados): FormParadaDados => ({ ...x, atividadeIds: atividadesMarcadas(opcoes, desmarcadas) });
  const mudar = (p: Partial<FormParadaDados>) => setF((x) => ({ ...x, ...p }));
  const outras = destinos.filter((d) => d.id !== responsavelId && d.ativo);
  const daEquipe = equipe && equipe.length > 0 ? equipe : null;
  const total = daEquipe?.reduce((s, e) => s + e.quantidade, 0) ?? 0;
  return (
    <form
      className="flex flex-col gap-2 rounded-botao border border-alerta p-3"
      onSubmit={(e) => {
        e.preventDefault();
        if (!daEquipe) return enviar(comAtividades(f), foto);
        const itens =
          quem === "toda"
            ? daEquipe.map((x) => ({ funcao: x.funcao, quantidade: String(x.quantidade) }))
            : daEquipe.filter((x) => x.funcao in parte).map((x) => ({ funcao: x.funcao, quantidade: parte[x.funcao] }));
        enviar(comAtividades({ ...f, itens }), foto);
      }}
    >
      <p className="font-semibold text-texto">⚠ Parada</p>
      {daEquipe ? (
        <fieldset className="flex flex-col gap-2">
          <legend className="text-sm text-texto-suave">Quem parou?</legend>
          <label className="flex min-h-12 items-center gap-2 text-texto">
            <input type="radio" name="quem-parou" className="h-5 w-5" checked={quem === "toda"} onChange={() => setQuem("toda")} />
            Equipe toda ({total} {total === 1 ? "pessoa" : "pessoas"})
          </label>
          <label className="flex min-h-12 items-center gap-2 text-texto">
            <input type="radio" name="quem-parou" className="h-5 w-5" checked={quem === "parte"} onChange={() => setQuem("parte")} />
            Só parte da equipe
          </label>
          {quem === "parte" &&
            daEquipe.map((x) => {
              const marcada = x.funcao in parte;
              return (
                <div key={x.funcao} className="flex items-center gap-2 pl-7">
                  <label className="flex min-h-12 min-w-0 flex-1 items-center gap-2 text-texto">
                    <input
                      type="checkbox"
                      className="h-5 w-5"
                      checked={marcada}
                      onChange={(e) =>
                        setParte((m) => {
                          const n = { ...m };
                          if (e.target.checked) n[x.funcao] = String(x.quantidade);
                          else delete n[x.funcao];
                          return n;
                        })
                      }
                    />
                    {x.funcao} <span className="text-sm text-texto-suave">(de {x.quantidade})</span>
                  </label>
                  {marcada && (
                    <input
                      aria-label={`Quantos ${x.funcao} parados`}
                      inputMode="numeric"
                      maxLength={3}
                      className={`${campo} w-20 text-center`}
                      value={parte[x.funcao]}
                      onChange={(e) => setParte((m) => ({ ...m, [x.funcao]: e.target.value.replace(/\D/g, "") }))}
                    />
                  )}
                </div>
              );
            })}
        </fieldset>
      ) : (
      <div className="flex gap-2">
        <input
          aria-label="Quantos parados"
          inputMode="numeric"
          maxLength={3}
          placeholder="Qtd"
          className={`${campo} w-20 text-center`}
          value={f.quantidade}
          onChange={(e) => mudar({ quantidade: e.target.value.replace(/\D/g, "") })}
        />
        {funcoes.length > 1 ? (
          <select aria-label="Função" className={`${campo} min-w-0 flex-1`} value={f.funcao} onChange={(e) => mudar({ funcao: e.target.value })}>
            {funcoes.map((x) => (
              <option key={x} value={x}>{x}</option>
            ))}
          </select>
        ) : (
          <span className="flex min-h-12 items-center text-texto">{f.funcao}</span>
        )}
      </div>
      )}
      {opcoes.length === 1 && <p className="text-texto">Atividade: {opcoes[0].descricao}</p>}
      {opcoes.length > 1 && (
        <fieldset className="flex flex-col">
          <legend className="text-sm text-texto-suave">Qual atividade parou?</legend>
          {opcoes.map((a) => (
            <label key={a.id} className="flex min-h-12 items-center gap-2 text-texto">
              <input
                type="checkbox"
                className="h-5 w-5"
                checked={!desmarcadas.includes(a.id)}
                onChange={(e) => setDesmarcadas((m) => (e.target.checked ? m.filter((x) => x !== a.id) : [...m, a.id]))}
              />
              {a.descricao}
            </label>
          ))}
        </fieldset>
      )}
      <select aria-label="Por quê?" className={campo} value={f.causa} onChange={(e) => mudar({ causa: e.target.value })}>
        <option value="">Por quê?</option>
        {(Object.keys(CAUSAS) as Causa[]).map((c) => (
          <option key={c} value={c}>{rotuloCausa(c)}</option>
        ))}
      </select>
      {f.causa === "atividade_predecessora" && (
        <select aria-label="Qual equipe vocês aguardam" className={campo} value={f.aguardando} onChange={(e) => mudar({ aguardando: e.target.value })}>
          <option value="">Qual equipe vocês aguardam?</option>
          {outras.map((d) => (
            <option key={d.id} value={d.id}>{d.nome}</option>
          ))}
        </select>
      )}
      <div className="flex flex-wrap gap-2">
        <label className="flex flex-col text-sm text-texto-suave">
          Desde
          <input type="time" className={campo} value={f.inicio} onChange={(e) => mudar({ inicio: e.target.value })} />
        </label>
        <label className="flex flex-col text-sm text-texto-suave">
          Já voltaram às (opcional)
          <input type="time" className={campo} value={f.fim} onChange={(e) => mudar({ fim: e.target.value })} />
        </label>
      </div>
      <label className="flex flex-col text-sm text-texto-suave">
        Observação (opcional)
        <textarea
          maxLength={500}
          rows={2}
          className={`${campo} py-2`}
          value={f.observacao}
          onChange={(e) => mudar({ observacao: e.target.value })}
        />
      </label>
      <label className="flex flex-col text-sm text-texto-suave">
        📷 Foto (opcional)
        <input
          type="file"
          accept="image/*"
          capture="environment"
          className="text-base text-texto"
          onChange={(e) => setFoto(e.target.files?.[0] ?? null)}
        />
      </label>
      <div className="flex gap-2">
        <button type="submit" className={`${botao} flex-1`}>Registrar parada</button>
        <button type="button" className="min-h-12 rounded-botao px-3 text-texto-suave underline" onClick={cancelar}>Cancelar</button>
      </div>
    </form>
  );
}
