import { describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import {
  equipePrevista,
  ligacaoFariaLaco,
  opcoesMesmaEquipe,
  resolverMesmaEquipe,
  textoEquipeDaAtividade,
} from "@/lib/dominio/equipePrevista";
import { equipeComLigacao, mesmaEquipeDaLinha } from "@/lib/db/atividades";

vi.mock("@/app/(app)/obras/[obraId]/turnos/[turnoId]/acoes", () => ({ adicionarAtividadeAcao: vi.fn() }));
vi.mock("@/components/responsaveis/MenuResponsavel", () => ({ MenuResponsavel: () => <span>Responsável</span> }));
const { MesmaEquipe } = await import("@/app/(app)/obras/[obraId]/turnos/[turnoId]/FormAtividade");

const pedreiros = (n: number) => [{ funcao: "Pedreiro", quantidade: n }];
const at = (id: string, equipe = pedreiros(2), extra: Record<string, unknown> = {}) => ({
  id,
  descricao: id,
  responsavel_id: "r1" as string | null,
  equipe,
  mesma_equipe_de: null as string | null,
  grupo_equipe: undefined as string | undefined,
  ...extra,
});

describe("mesma equipe, em sequência", () => {
  it("Demolição e Limpeza com a mesma equipe contam 2 pedreiros, não 4", () => {
    const lista = resolverMesmaEquipe([at("Demolição"), at("Limpeza", [], { mesma_equipe_de: "Demolição" })]);
    expect(lista[1].equipe).toEqual(pedreiros(2));
    expect(equipePrevista(lista).get("r1")).toEqual(pedreiros(2));
  });

  it("sem a marca, as atividades somam (em paralelo)", () => {
    expect(equipePrevista(resolverMesmaEquipe([at("a"), at("b")])).get("r1")).toEqual(pedreiros(4));
  });

  it("no grupo vale o maior número de cada função; grupos diferentes somam", () => {
    const lista = resolverMesmaEquipe([
      at("a", [{ funcao: "Pedreiro", quantidade: 2 }, { funcao: "Servente", quantidade: 1 }]),
      at("b", [], { mesma_equipe_de: "a" }),
      at("c", [], { mesma_equipe_de: "b" }),
      at("d", [{ funcao: "Servente", quantidade: 3 }]),
    ]);
    expect(lista.map((x) => x.grupo_equipe)).toEqual(["a", "a", "a", "d"]);
    expect(equipePrevista(lista).get("r1")).toEqual([
      { funcao: "Pedreiro", quantidade: 2 },
      { funcao: "Servente", quantidade: 4 },
    ]);
  });

  it("vale também para só as confirmadas, mesmo com a origem não confirmada", () => {
    const lista = resolverMesmaEquipe([at("a"), at("b", [], { mesma_equipe_de: "a" }), at("c", [], { mesma_equipe_de: "a" })]);
    expect(equipePrevista(lista.slice(1)).get("r1")).toEqual(pedreiros(2));
  });

  it("ligação a origem apagada ou de outro responsável é desfeita", () => {
    const lista = resolverMesmaEquipe([
      at("a", pedreiros(1), { responsavel_id: "r2" }),
      at("b", pedreiros(3), { mesma_equipe_de: "a" }),
      at("c", pedreiros(5), { mesma_equipe_de: "sumiu" }),
    ]);
    expect(lista[1]).toMatchObject({ mesma_equipe_de: null, equipe: pedreiros(3), grupo_equipe: "b" });
    expect(lista[2]).toMatchObject({ mesma_equipe_de: null, equipe: pedreiros(5) });
  });

  it("um laço gravado não trava a conta", () => {
    const lista = resolverMesmaEquipe([at("a", pedreiros(2), { mesma_equipe_de: "b" }), at("b", pedreiros(2), { mesma_equipe_de: "a" })]);
    expect(equipePrevista(lista).get("r1")?.[0].quantidade).toBeGreaterThan(0);
  });

  it("opções: só do mesmo responsável, sem a própria e sem fechar laço, a mais recente primeiro", () => {
    const lista = [at("a"), at("b", [], { mesma_equipe_de: "a" }), at("x", pedreiros(1), { responsavel_id: "r2" }), at("c")];
    expect(opcoesMesmaEquipe(lista, "r1").map((o) => o.id)).toEqual(["c", "b", "a"]);
    expect(opcoesMesmaEquipe(lista, "r1", "a").map((o) => o.id)).toEqual(["c"]);
    expect(ligacaoFariaLaco("b", "a", lista)).toBe(true);
    expect(ligacaoFariaLaco("a", "b", lista)).toBe(false);
  });

  it("o texto diz de quem é a equipe", () => {
    const todas = [at("Demolição de parede")];
    expect(textoEquipeDaAtividade({ equipe: pedreiros(2), mesma_equipe_de: "Demolição de parede" }, todas)).toBe(
      "Mesma equipe de Demolição de parede, em sequência: 2 Pedreiros",
    );
    expect(textoEquipeDaAtividade({ equipe: pedreiros(2) }, todas)).toBe("Equipe prevista: 2 Pedreiros");
  });

  it("a marca vai junto da equipe gravada e quem não a conhece a ignora", () => {
    const gravada = equipeComLigacao(pedreiros(2), "a");
    expect(mesmaEquipeDaLinha({ equipe: gravada })).toBe("a");
    expect(mesmaEquipeDaLinha({ equipe: pedreiros(2) })).toBeNull();
    expect(equipeComLigacao(pedreiros(2), null)).toEqual(pedreiros(2));
  });

  it("o formulário oferece a opção com o nome da atividade anterior", () => {
    const origem = { ...at("Demolição de parede"), turno_id: "t" } as never;
    const html = renderToStaticMarkup(<MesmaEquipe opcoes={[origem]} ligada="Demolição de parede" aoMudar={() => {}} />);
    expect(html).toContain("Mesma equipe de Demolição de parede, em sequência");
    expect(html).toContain('name="mesma_equipe_de"');
    expect(html).toContain("contam uma vez só");
    expect(renderToStaticMarkup(<MesmaEquipe opcoes={[]} ligada={null} aoMudar={() => {}} />)).toBe("");
  });
});

describe("mesma equipe da semana para o turno", async () => {
  const { comMesmaEquipeNoTurno } = await import("@/lib/db/programacao");
  it("a ligada aponta para a origem no mesmo turno, já trazida ou trazida agora", () => {
    const linhas = comMesmaEquipeNoTurno(
      [
        { id: "t-limp", a: { id: "limp", mesma_equipe_de: "dem" }, turno_id: "t" },
        { id: "t-pint", a: { id: "pint", mesma_equipe_de: "limp" }, turno_id: "t" },
        { id: "t-sem", a: { id: "sem", mesma_equipe_de: "fora" }, turno_id: "t" },
      ],
      [{ id: "t-dem", programacao_atividade_id: "dem" }],
    );
    expect(linhas[0]).toEqual({ id: "t-limp", turno_id: "t", equipe: [{ mesma_equipe_de: "t-dem" }] });
    expect(linhas[1].equipe).toEqual([{ mesma_equipe_de: "t-limp" }]);
    expect(linhas[2]).toEqual({ id: "t-sem", turno_id: "t" });
  });
});
