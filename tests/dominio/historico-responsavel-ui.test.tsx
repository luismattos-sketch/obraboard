import { describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";

vi.mock("@/app/(app)/obras/[obraId]/programacao/[inicio]/acoesPreProgramacao", () => ({
  preProgramarAcao: vi.fn(),
  aceitarPropostaAcao: vi.fn(),
}));
vi.mock("@/app/(app)/obras/[obraId]/programacao/[inicio]/acoes", () => ({
  programarSemanaAcao: vi.fn(),
  removerAtividadeProgramadaAcao: vi.fn(),
  salvarAtividadeProgramadaAcao: vi.fn(),
}));

import { ListaRascunho } from "@/app/(app)/obras/[obraId]/programacao/[inicio]/ListaRascunho";
import { PreProgramacao } from "@/app/(app)/obras/[obraId]/programacao/[inicio]/PreProgramacao";
import type { DesempenhoResponsavel } from "@/lib/dominio/historicoResponsavel";
import type { Candidato, Proposta } from "@/lib/dominio/preProgramacao";
import type { AtividadeProgramada } from "@/lib/dominio/programacao";

const fraco: DesempenhoResponsavel = {
  atividades: 8, cumpridas: 3, cumprimento: 0.375, fracaoMeta: 0.6875, semanas: 4, mediaAtividades: 1, causaComum: "material",
};
const responsaveis = [
  { id: "r1", nome: "Carlos", ativo: true },
  { id: "r2", nome: "Ana", ativo: true },
];
const atv = (id: string, responsavel_id: string | null): AtividadeProgramada => ({
  id, ordem: 0, descricao: `Atividade ${id}`, local: null, unidade: "m", meta: 50, dias: [0, 1], periodo: "diurno",
  causa: null, responsavel_id, equipe: [],
});

const lista = (desempenho?: Record<string, DesempenhoResponsavel>) =>
  renderToStaticMarkup(
    <ListaRascunho semanaId="s1" obraId="o1" responsaveis={responsaveis} sugestoesFuncao={[]}
      atividades={[atv("a", "r1"), atv("b", "r1"), atv("c", "r1"), atv("d", "r2"), atv("e", null)]}
      pendentes={[]} saldosAtuais={{}} codigosCronograma={{}} desempenho={desempenho} />,
  );

describe("Avisos pelo histórico (10.8)", () => {
  it("rascunho: cartão no topo e selos na atividade do responsável fraco", () => {
    const h = lista({ r1: fraco });
    expect(h).toContain("Atenção pelo histórico");
    expect(h).toContain("Meta otimista?");
    expect(h).toContain("No ritmo de costume: ~34 m.");
    expect(h).toContain("Carga acima do costume");
    expect(h).toContain("3 atividades nesta semana; costuma ter 1 e cumprir 0.");
    expect(h.indexOf("Atenção pelo histórico")).toBeLessThan(h.indexOf("Atividades da semana"));
    // Ana sem desempenho: nenhum selo citando ela
    expect(h).not.toContain("Ana cumpriu");
  });

  it("sem histórico: nada", () => {
    const h = lista();
    expect(h).not.toContain("Atenção pelo histórico");
    expect(h).not.toContain("Meta otimista?");
  });

  it("proposta da IA com responsável fraco mostra o selo", () => {
    const c: Candidato = {
      chave: "c:i1", origem: "cronograma", cronogramaItemId: "i1", codigo: "1.1", trazidaDe: null, descricao: "Montagem",
      local: null, unidade: "m", limite: 40, metaBase: 20, inicio: "2026-12-08", fim: "2026-12-12", diasPossiveis: [1, 2],
      restricoesAbertas: [], anterior: null,
    };
    const p: Proposta = {
      chave: c.chave, candidato: c, incluir: true, dimensionada: true, motivo: "",
      dados: { descricao: "Montagem", local: null, unidade: "m", meta: 20, dias: [1, 2], periodo: "diurno", equipe: [], responsavel_id: "r1" },
    };
    const h = renderToStaticMarkup(
      <PreProgramacao semanaId="s1" responsaveis={responsaveis} naSemana={[]} aoEditar={() => {}} desempenho={{ r1: fraco }}
        inicial={{ propostas: [p], observacao: "", carga: null, analisados: 1, total: 1 }} />,
    );
    expect(h).toContain("Meta otimista?");
    expect(h).toContain("~14 m");
  });
});
