import { describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";

vi.mock("@/app/(app)/obras/[obraId]/lookahead/acoesSugestoes", () => ({
  sugerirRestricoesAcao: vi.fn(),
  aceitarSugestaoAcao: vi.fn(),
}));

import { SugestoesRestricoes } from "@/app/(app)/obras/[obraId]/lookahead/SugestoesRestricoes";
import { CAUSAS } from "@/lib/dominio/tipos";

const resultado = {
  analisadas: 60,
  total: 70,
  itens: [
    { id: "i1", descricao: "Montagem linha de vapor", inicio: "2026-12-08" },
    { id: "i2", descricao: "Pintura do piso", inicio: "2026-12-09" },
  ],
  sugestoes: [
    { chave: "i1:0", item_id: "i1", tipo: "seguranca" as const, descricao: "PT de trabalho a quente", responsavel: "Cliente", motivo: "A atividade tem solda.", prazo: "2026-12-07" },
    { chave: "i1:1", item_id: "i1", tipo: "equipamento" as const, descricao: "Andaime até 6 m", responsavel: "Andaimes", motivo: "Trabalho em altura.", prazo: null },
  ],
};

const render = (inicial?: typeof resultado) =>
  renderToStaticMarkup(<SugestoesRestricoes obraId="o1" semanas={4} responsaveis={["Cliente"]} inicial={inicial} />);

describe("Painel de restrições prováveis (10.6)", () => {
  it("sem resultado: só o botão", () => {
    const h = render();
    expect(h).toContain("Sugerir restrições com IA");
    expect(h).not.toContain("Aceitar");
  });

  it("com resultado: aviso de corte, atividade, campos pré-preenchidos e botões", () => {
    const h = render(resultado);
    expect(h).toContain("Analisadas 60 de 70 atividades (as que começam primeiro)");
    expect(h).toContain("Montagem linha de vapor");
    expect(h).toContain("começa 08/12");
    expect(h).not.toContain("Pintura do piso");
    expect(h).toContain(CAUSAS.seguranca);
    expect(h).toContain("PT de trabalho a quente");
    expect(h).toContain("Responsável: Cliente · prazo 07/12");
    expect(h).toContain("Responsável: Andaimes<");
    expect(h).toContain(">Editar<");
    expect(h).not.toContain("<select");
    expect(h).toContain("A atividade tem solda.");
    expect(h).toContain(">Aceitar<");
    expect(h).toContain(">Descartar<");
    expect(h).toContain("Aceitar todas");
  });

  it("sem corte não mostra o aviso; sem sugestões mostra a mensagem", () => {
    expect(render({ ...resultado, total: 60 })).not.toContain("Analisadas 60 de");
    expect(render({ ...resultado, sugestoes: [] })).toContain("Nenhuma restrição provável encontrada.");
  });
});
