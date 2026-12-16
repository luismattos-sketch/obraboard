import { describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import type { AtividadeProgramada } from "@/lib/dominio/programacao";

vi.mock("@/app/(app)/obras/[obraId]/programacao/[inicio]/acoes", () => ({ salvarAtividadeProgramadaAcao: vi.fn() }));
vi.mock("@/app/(app)/obras/[obraId]/turnos/[turnoId]/acoes", () => ({ adicionarAtividadeAcao: vi.fn() }));
vi.mock("@/components/responsaveis/MenuResponsavel", () => ({ MenuResponsavel: () => <span>Responsável</span> }));
const { FormAtividadeProgramada } = await import("@/app/(app)/obras/[obraId]/programacao/[inicio]/FormAtividadeProgramada");

const dem: AtividadeProgramada = {
  id: "dem", ordem: 0, descricao: "Demolição", local: null, unidade: "m²", meta: 10, dias: [0], periodo: "diurno",
  causa: null, responsavel_id: "r1", equipe: [{ funcao: "Pedreiro", quantidade: 2 }],
};
const limp: AtividadeProgramada = { ...dem, id: "limp", descricao: "Limpeza", mesma_equipe_de: "dem" };
const comum = { semanaId: "s", obraId: "o", responsaveis: [], sugestoesFuncao: [] };

describe("FormAtividadeProgramada com mesma equipe", () => {
  it("oferece a turma da atividade do mesmo responsável e período", () => {
    const html = renderToStaticMarkup(<FormAtividadeProgramada {...comum} modelo={{ ...dem, id: "" }} outras={[dem]} />);
    expect(html).toContain("Mesma equipe de Demolição, em sequência");
  });
  it("na edição da ligada, esconde a equipe e manda a ligação", () => {
    const html = renderToStaticMarkup(<FormAtividadeProgramada {...comum} atividade={limp} outras={[dem, limp]} />);
    expect(html).toContain('name="mesma_equipe_de" value="dem"');
    expect(html).not.toContain('name="funcao"');
  });
  it("sem o campo no banco (lista vazia), nada muda", () => {
    const html = renderToStaticMarkup(<FormAtividadeProgramada {...comum} modelo={{ ...dem, id: "" }} />);
    expect(html).not.toContain("Mesma equipe");
  });
});
