import { describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";

vi.mock("@/app/(app)/obras/[obraId]/programacao/[inicio]/acoesIrTurno", () => ({ irParaTurnoAcao: vi.fn() }));

import { GradeSemana } from "@/app/(app)/obras/[obraId]/programacao/[inicio]/GradeSemana";
import type { AtividadeResumida } from "@/lib/dominio/programacao";

const atividade = (x: Partial<AtividadeResumida>): AtividadeResumida =>
  ({
    id: "a1", ordem: 0, descricao: "Fazer cotação", local: null, unidade: null, meta: 1, dias: [0, 1, 2], periodo: "diurno",
    causa: null, responsavel_id: "luis", equipe: [{ funcao: "Engenheiro Civil", quantidade: 1 }],
    realizado: 0, saldo: 1, situacao: "sem_execucao", causaSugerida: null, ...x,
  }) as AtividadeResumida;

const render = (hoje: string, a = atividade({})) =>
  renderToStaticMarkup(
    <GradeSemana atividades={[a]} encerrada={false} responsaveis={[{ id: "luis", nome: "Luis", ativo: true }]} obraId="o1" inicio="2026-12-21" hoje={hoje} />,
  );

describe("GradeSemana", () => {
  it("uma linha por atividade, avanço curto e efetivo do dia na mesma grade", () => {
    const h = render("2026-12-17");
    expect(h).toContain("0 de 1 feito");
    expect(h).not.toContain("saldo");
    expect(h).toContain("Luis · 1 Engenheiro Civil");
    expect(h).toContain("Efetivo do dia");
    expect(h).not.toContain("Efetivo previsto");
    expect((h.match(/aria-label="(Seg|Ter|Qua): 1 pessoa"/g) ?? []).length).toBe(3);
  });
  it("semana futura: botão 'Levar para um turno' (escolhe data e período ao abrir)", () => {
    const h = render("2026-12-17");
    expect(h).toContain("Levar para um turno →");
    expect(h).not.toContain("Preparar o turno");
  });
  it("no dia da atividade: também 'Levar para um turno'", () => {
    expect(render("2026-12-22")).toContain("Levar para um turno");
  });
  it("dias passados: leva ao último turno", () => {
    const h = renderToStaticMarkup(
      <GradeSemana atividades={[atividade({})]} encerrada={false} responsaveis={[]} obraId="o1" inicio="2026-12-21" hoje="2026-12-27"
        turnos={[{ programacao_atividade_id: "a1", turno_id: "t9", data: "2026-12-17" }]} />,
    );
    expect(h).toContain("Ver o turno de 17/12");
    expect(h).not.toContain("Levar para um turno");
  });
});
