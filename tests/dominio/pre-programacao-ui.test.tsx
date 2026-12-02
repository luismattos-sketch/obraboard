import { describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";

vi.mock("@/app/(app)/obras/[obraId]/programacao/[inicio]/acoesPreProgramacao", () => ({
  preProgramarAcao: vi.fn(),
  aceitarPropostaAcao: vi.fn(),
}));

import { PreProgramacao } from "@/app/(app)/obras/[obraId]/programacao/[inicio]/PreProgramacao";
import type { Candidato, Proposta } from "@/lib/dominio/preProgramacao";

const cand = (extra: Partial<Candidato>): Candidato => ({
  chave: "c:i1", origem: "cronograma", cronogramaItemId: "i1", codigo: "1.1", trazidaDe: null, descricao: "Montagem linha de vapor",
  local: "Rack 2", unidade: "m", limite: 40, metaBase: 20, inicio: "2026-12-08", fim: "2026-12-12", diasPossiveis: [1, 2, 3, 4],
  restricoesAbertas: [], anterior: null, ...extra,
});
const prop = (c: Candidato, extra: Partial<Proposta> = {}): Proposta => ({
  chave: c.chave, candidato: c, incluir: true, dimensionada: true, motivo: "Ritmo das últimas semanas.",
  dados: { descricao: c.descricao, local: c.local, unidade: c.unidade, meta: 15, dias: [1, 2, 3], periodo: "diurno",
    equipe: [{ funcao: "Soldador", quantidade: 2 }], responsavel_id: "r1" },
  ...extra,
});

const c1 = cand({});
const c2 = cand({ chave: "s:a1", origem: "saldo", cronogramaItemId: null, codigo: null, trazidaDe: "a1", descricao: "Pintura do piso", limite: 8 });
const c3 = cand({ chave: "c:i3", cronogramaItemId: "i3", codigo: "1.3", descricao: "Interligação caldeira", restricoesAbertas: [{ descricao: "Parada do cliente", responsavel: "Cliente" }] });
const c4 = cand({ chave: "c:i4", cronogramaItemId: "i4", codigo: "1.4", descricao: "Isolamento térmico" });
const resultado = {
  propostas: [prop(c1), prop(c2), prop(c3), prop(c4, { incluir: false, motivo: "A semana já está cheia." })],
  observacao: "Carga parecida com a das últimas semanas.",
  carga: "Nas últimas 2 semanas encerradas: média de 11 atividades, PPC 60%. Esta semana com a proposta: 3 atividades.",
  analisados: 4,
  total: 6,
};

const render = (naSemana: { cronograma_item_id?: string | null; trazida_de?: string | null }[] = [], inicial = resultado) =>
  renderToStaticMarkup(
    <PreProgramacao semanaId="s1" responsaveis={[{ id: "r1", nome: "João", ativo: true }]} naSemana={naSemana} aoEditar={() => {}} inicial={inicial} />,
  );

describe("Pré-programação com IA (10.7)", () => {
  it("sem resultado: só o botão", () => {
    const h = renderToStaticMarkup(
      <PreProgramacao semanaId="s1" responsaveis={[]} naSemana={[]} aoEditar={() => {}} />,
    );
    expect(h).toContain("Montar pré-programação");
    expect(h).not.toContain("Aceitar");
  });

  it("propostas, carga, corte, ficaram de fora e restrição pede revisão", () => {
    const h = render();
    expect(h).toContain("PPC 60%");
    expect(h).toContain("Carga parecida");
    expect(h).toContain("Analisadas 4 de 6 atividades");
    expect(h).toContain("Propostas (3)");
    expect(h).toContain("Cronograma: 1.1");
    expect(h).toContain("Saldo da semana anterior");
    expect(h).toContain("Meta 15 m · Ter, Qua, Qui · Diurno");
    expect(h).toContain("Equipe prevista: 2 Soldador");
    expect(h).toContain("Responsável: João");
    expect(h).toContain("Por quê: Ritmo das últimas semanas.");
    expect(h).toContain("Restrição aberta: Parada do cliente");
    expect(h).toContain(">Revisar<");
    expect(h).toContain("Aceitar todas");
    expect(h).toContain("Ficaram de fora (1)");
    expect(h).toContain("A semana já está cheia.");
  });

  it("some o que já entrou na semana (por item do cronograma ou saldo trazido)", () => {
    const h = render([{ cronograma_item_id: "i1" }, { trazida_de: "a1" }]);
    expect(h).not.toContain("Montagem linha de vapor");
    expect(h).not.toContain("Pintura do piso");
    expect(h).toContain("Propostas (1)");
    expect(h).not.toContain("Aceitar todas");
  });
});
