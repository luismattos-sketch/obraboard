import { describe, expect, it } from "vitest";
import { exemplosDeLembrete, htmlDoEmail, lembreteDoDia, textoDoEmail, type ContaLembrete, type ObraLembrete } from "@/lib/dominio/lembretesEmail";

const obra = (o: Partial<ObraLembrete> = {}): ObraLembrete => ({ id: "o1", nome: "Galpão", criada: "2026-12-10", turnos: [], semanas: [], ...o });
const conta = (o: Partial<ContaLembrete> = {}): ContaLembrete =>
  ({ userId: "u1", email: "a@b.com", cadastro: "2026-12-10", semLembretes: false, estado: "teste", obras: [], ...o });

describe("lembretes por e-mail", () => {
  it("conta sem obra recebe só no 1º, 3º e 7º dia depois do cadastro", () => {
    const dias = ["2026-12-11", "2026-12-12", "2026-12-13", "2026-12-14", "2026-12-17", "2026-12-18"];
    expect(dias.map((d) => lembreteDoDia(conta(), d)?.tipo ?? null)).toEqual(["sem_obra", null, "sem_obra", null, "sem_obra", null]);
  });
  it("obra sem turno recebe no 1º, 3º e 7º dia depois de criada", () => {
    expect(lembreteDoDia(conta({ obras: [obra()] }), "2026-12-13")).toMatchObject({ tipo: "sem_turno", botao: { caminho: "/obras/o1/turnos/novo" } });
    expect(lembreteDoDia(conta({ obras: [obra()] }), "2026-12-12")).toBeNull();
  });
  it("turno de ontem que foi ao campo e não fechou", () => {
    const c = conta({ obras: [obra({ turnos: [{ id: "t1", data: "2026-12-15", status: "em_campo" }] })] });
    expect(lembreteDoDia(c, "2026-12-16")).toMatchObject({ tipo: "turno_aberto", botao: { caminho: "/obras/o1/turnos/t1" } });
    expect(lembreteDoDia(c, "2026-12-17")).toBeNull();
    const fechado = conta({ obras: [obra({ turnos: [{ id: "t1", data: "2026-12-15", status: "fechado" }] })] });
    expect(lembreteDoDia(fechado, "2026-12-16")).toBeNull();
  });
  it("segunda: semana passada programada e não fechada", () => {
    const c = conta({ obras: [obra({ turnos: [{ id: "t", data: "2026-12-08", status: "fechado" }], semanas: [{ inicio: "2026-12-07", status: "programada" }] })] });
    expect(lembreteDoDia(c, "2026-12-14")).toMatchObject({ tipo: "encerrar_semana", botao: { caminho: "/obras/o1/programacao/2026-12-07" } });
    expect(lembreteDoDia(c, "2026-12-15")).toBeNull();
  });
  it("sexta: só para quem já programou alguma semana e ainda não fechou o plano da próxima", () => {
    const programou = obra({ turnos: [{ id: "t", data: "2026-12-08", status: "fechado" }], semanas: [{ inicio: "2026-12-14", status: "programada" }] });
    expect(lembreteDoDia(conta({ obras: [programou] }), "2026-12-18")?.tipo).toBe("planejar_semana");
    const nunca = obra({ turnos: [{ id: "t", data: "2026-12-08", status: "fechado" }] });
    expect(lembreteDoDia(conta({ obras: [nunca] }), "2026-12-18")).toBeNull();
    const jaPlanejou = obra({ ...programou, semanas: [...programou.semanas, { inicio: "2026-12-21", status: "programada" }] });
    expect(lembreteDoDia(conta({ obras: [jaPlanejou] }), "2026-12-18")).toBeNull();
  });
  it("no máximo um por dia: turno aberto vem antes do resto", () => {
    const o = obra({ criada: "2026-12-13", turnos: [{ id: "t1", data: "2026-12-13", status: "enviado" }], semanas: [{ inicio: "2026-12-07", status: "programada" }] });
    expect(lembreteDoDia(conta({ obras: [o] }), "2026-12-14")?.tipo).toBe("turno_aberto");
  });
  it("não manda para quem pediu para parar, só consulta ou sem empresa", () => {
    expect(lembreteDoDia(conta({ semLembretes: true }), "2026-12-11")).toBeNull();
    expect(lembreteDoDia(conta({ estado: "so_consulta" }), "2026-12-11")).toBeNull();
    expect(lembreteDoDia(conta({ estado: null }), "2026-12-11")).toBeNull();
  });
  it("texto e HTML levam o botão e o link de sair; o nome da obra só vai no assunto", () => {
    const l = lembreteDoDia(conta({ obras: [obra({ nome: "<Obra>" })] }), "2026-12-11")!;
    expect(textoDoEmail(l, "https://x", "https://x/sair")).toContain("https://x/obras/o1/turnos/novo");
    const html = htmlDoEmail(l, "https://x", "https://x/sair");
    expect(html).not.toContain("<Obra>");
    expect(l.assunto).toContain("<Obra>");
    expect(html).toContain("https://x/sair");
  });
  it("tem um exemplo de cada tipo para o painel", () => {
    expect(exemplosDeLembrete().map((l) => l.tipo).sort()).toEqual(["encerrar_semana", "planejar_semana", "sem_obra", "sem_turno", "turno_aberto"]);
  });
});
