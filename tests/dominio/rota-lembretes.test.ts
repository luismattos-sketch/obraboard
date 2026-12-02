import { beforeEach, describe, expect, it, vi } from "vitest";

const db = vi.hoisted(() => ({
  turnosParaLembrar: vi.fn(),
  nomesResponsaveis: vi.fn(),
  enviadosDoTurno: vi.fn(),
  registrarEnvio: vi.fn(),
  inscricoesDe: vi.fn(),
  apagarInscricao: vi.fn(),
}));
const push = vi.hoisted(() => ({ pushConfigurado: vi.fn(), enviarPush: vi.fn() }));
vi.mock("@/lib/db/lembretes", () => db);
vi.mock("@/lib/push/enviar", () => push);

import { POST } from "@/app/api/lembretes/route";

const turno = {
  id: "t1", data: "2026-12-02", status: "em_campo", obraNome: "Galpão 3", tokenCampo: "tok",
  hora_inicio_prevista: "00:00", hora_fim_prevista: "23:59", hora_inicio_real: null, hora_fim_real: null,
  atividades: [{ id: "a1", descricao: "Montagem", qtd_planejada: 10, qtd_realizada: null, causa: null, observacao: null, tipo: null, responsavel_id: "r1" }],
  ocorrencias: [],
};
const req = (auth?: string) => new Request("http://x/api/lembretes", { method: "POST", headers: auth ? { authorization: auth } : {} });

beforeEach(() => {
  vi.clearAllMocks();
  vi.useFakeTimers();
  vi.setSystemTime(new Date("2026-12-02T18:00:00-03:00"));
  process.env.LEMBRETES_SEGREDO = "segredo-de-teste";
  push.pushConfigurado.mockReturnValue(true);
  db.turnosParaLembrar.mockResolvedValue([turno]);
  db.nomesResponsaveis.mockResolvedValue({ r1: "Carlos" });
  db.enviadosDoTurno.mockResolvedValue(new Map());
  db.registrarEnvio.mockResolvedValue(true);
  db.inscricoesDe.mockResolvedValue([{ id: "i1", endpoint: "https://p/1", p256dh: "k", auth: "a" }]);
  push.enviarPush.mockResolvedValue("ok");
});

describe("POST /api/lembretes (10.3)", () => {
  it("sem segredo ou segredo errado: 401 e nada acontece", async () => {
    expect((await POST(req())).status).toBe(401);
    expect((await POST(req("Bearer errado"))).status).toBe(401);
    expect(db.turnosParaLembrar).not.toHaveBeenCalled();
  });

  it("sem segredo configurado no servidor: 401", async () => {
    delete process.env.LEMBRETES_SEGREDO;
    expect((await POST(req("Bearer "))).status).toBe(401);
  });

  it("push não configurado: 503 sem gravar", async () => {
    push.pushConfigurado.mockReturnValue(false);
    expect((await POST(req("Bearer segredo-de-teste"))).status).toBe(503);
    expect(db.registrarEnvio).not.toHaveBeenCalled();
  });

  it("registra antes de enviar; expirada apaga; falha conta e não apaga", async () => {
    db.inscricoesDe.mockResolvedValue([
      { id: "i1", endpoint: "https://p/1", p256dh: "k", auth: "a" },
      { id: "i2", endpoint: "https://p/2", p256dh: "k", auth: "a" },
      { id: "i3", endpoint: "https://p/3", p256dh: "k", auth: "a" },
    ]);
    push.enviarPush.mockResolvedValueOnce("ok").mockResolvedValueOnce("expirada").mockResolvedValueOnce("falha");
    const r = await POST(req("Bearer segredo-de-teste"));
    expect(r.status).toBe(200);
    expect(await r.json()).toEqual({ turnos: 1, enviados: 1, falhas: 1 });
    expect(db.registrarEnvio).toHaveBeenCalledWith("t1", "r1", "sem_avanco");
    expect(db.registrarEnvio.mock.invocationCallOrder[0]).toBeLessThan(push.enviarPush.mock.invocationCallOrder[0]);
    expect(db.apagarInscricao).toHaveBeenCalledTimes(1);
    expect(db.apagarInscricao).toHaveBeenCalledWith("i2");
    expect(push.enviarPush.mock.calls[0][1]).toEqual({
      titulo: "Galpão 3",
      texto: "Carlos: Montagem ainda sem avanço lançado. Se parou, avise a parada; se andou, lance a quantidade.",
      url: "/t/tok?r=r1",
      tag: "t1:sem_avanco:r1",
    });
  });

  it("já registrado por outra rodada: não envia", async () => {
    db.registrarEnvio.mockResolvedValue(false);
    await POST(req("Bearer segredo-de-teste"));
    expect(push.enviarPush).not.toHaveBeenCalled();
  });

  it("responsável sem inscrição: nem registra nem envia", async () => {
    db.inscricoesDe.mockResolvedValue([]);
    const r = await POST(req("Bearer segredo-de-teste"));
    expect(db.registrarEnvio).not.toHaveBeenCalled();
    expect(await r.json()).toEqual({ turnos: 1, enviados: 0, falhas: 0 });
  });

  it("erro de banco em um lembrete não para os outros", async () => {
    db.turnosParaLembrar.mockResolvedValue([turno, { ...turno, id: "t2" }]);
    db.inscricoesDe.mockRejectedValueOnce(new Error("rede")).mockResolvedValue([{ id: "i1", endpoint: "https://p/1", p256dh: "k", auth: "a" }]);
    const r = await POST(req("Bearer segredo-de-teste"));
    expect(r.status).toBe(200);
    expect(await r.json()).toEqual({ turnos: 2, enviados: 1, falhas: 1 });
  });

  it("busca turnos de hoje e de ontem", async () => {
    await POST(req("Bearer segredo-de-teste"));
    expect(db.turnosParaLembrar).toHaveBeenCalledWith("2026-12-02", "2026-12-01");
  });
});
