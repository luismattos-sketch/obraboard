import { describe, expect, it } from "vitest";
import { PLANOS } from "@/lib/dominio/planos";
import {
  aplicarTroca, diferencaProporcional, fundadorAtivo, valorDaCobranca, virarPeriodo, type EstadoTroca,
} from "@/lib/dominio/troca-plano";

const [obra1, obras3, obras5] = PLANOS;
// Período 10/12 → 10/01 (31 dias); faltam 15.
const AGORA = new Date("2026-12-26T12:00:00Z");
const PROXIMO = "2027-01-10T12:00:00Z";
const base: EstadoTroca = { plano: "obra1", plano_proximo: null, ajuste: 0, plano_pago: "obra1", troca_em: null };

describe("diferença proporcional (7.8)", () => {
  it("subir 1 → 3 obras faltando 15 de 31 dias", () => {
    expect(diferencaProporcional(obra1, obras3, false, PROXIMO, AGORA)).toBe(96.77);
  });
  it("fundador usa os preços de fundador", () => {
    expect(diferencaProporcional(obra1, obras3, true, PROXIMO, AGORA)).toBe(72.58);
  });
  it("sem próxima cobrança, cobrança no passado ou descendo → 0", () => {
    expect(diferencaProporcional(obra1, obras3, false, null, AGORA)).toBe(0);
    expect(diferencaProporcional(obra1, obras3, false, "2026-12-20T12:00:00Z", AGORA)).toBe(0);
    expect(diferencaProporcional(obras3, obra1, false, PROXIMO, AGORA)).toBe(0);
  });
  it("na véspera da cobrança fica em centavos, nunca negativa", () => {
    const d = diferencaProporcional(obra1, obras5, false, PROXIMO, new Date("2027-01-10T11:00:00Z"));
    expect(d).toBeGreaterThanOrEqual(0);
    expect(d).toBeLessThan(1);
  });
});

describe("aplicar troca (7.8)", () => {
  it("subir vale na hora e guarda a diferença", () => {
    const t = aplicarTroca(base, "obras3", false, PROXIMO, AGORA);
    expect(t.tipo).toBe("subir");
    expect(t.diferenca).toBe(96.77);
    expect(t.estado).toEqual({ plano: "obras3", plano_proximo: null, ajuste: 96.77, plano_pago: "obra1", troca_em: AGORA.toISOString() });
  });
  it("subir duas vezes acumula", () => {
    const t1 = aplicarTroca(base, "obras3", false, PROXIMO, AGORA);
    const t2 = aplicarTroca(t1.estado, "obras5", false, PROXIMO, AGORA);
    expect(t2.estado.ajuste).toBe(169.35);
    expect(t2.estado.plano).toBe("obras5");
  });
  it("subir com descida agendada limpa a descida", () => {
    const e: EstadoTroca = { ...base, plano: "obras3", plano_pago: "obras3", plano_proximo: "obra1" };
    expect(aplicarTroca(e, "obras5", false, PROXIMO, AGORA).estado.plano_proximo).toBeNull();
  });
  it("descer fica agendado e mantém o ajuste", () => {
    const e: EstadoTroca = { ...base, plano: "obras5", plano_pago: "obras5", ajuste: 10 };
    const t = aplicarTroca(e, "obra1", false, PROXIMO, AGORA);
    expect(t.tipo).toBe("descer");
    expect(t.diferenca).toBe(0);
    expect(t.estado).toEqual({ ...e, plano_proximo: "obra1", troca_em: AGORA.toISOString() });
  });
  it("mesmo plano com descida agendada desiste; sem descida não faz nada", () => {
    const e: EstadoTroca = { ...base, plano: "obras3", plano_pago: "obras3", plano_proximo: "obra1", ajuste: 5 };
    const t = aplicarTroca(e, "obras3", false, PROXIMO, AGORA);
    expect(t.tipo).toBe("desistir");
    expect(t.estado.plano_proximo).toBeNull();
    expect(t.estado.ajuste).toBe(5);
    expect(aplicarTroca(base, "obra1", false, PROXIMO, AGORA).tipo).toBe("nada");
  });
});

describe("valor da próxima cobrança (7.8)", () => {
  it("preço do plano que vale na cobrança + ajuste", () => {
    expect(valorDaCobranca({ plano: "obras3", plano_proximo: null, ajuste: 96.77 }, false)).toBe(445.77);
    expect(valorDaCobranca({ plano: "obras3", plano_proximo: "obra1", ajuste: 96.77 }, false)).toBe(245.77);
    expect(valorDaCobranca({ plano: "obras3", plano_proximo: null, ajuste: 0 }, true)).toBe(249);
  });
});

describe("virar o período depois da cobrança (7.8)", () => {
  const trocado: EstadoTroca = { plano: "obras5", plano_proximo: "obra1", ajuste: 96.77, plano_pago: "obra1", troca_em: "2026-12-26T12:00:00Z" };
  it("cobrança depois da troca: aplica a descida e zera o ajuste", () => {
    expect(virarPeriodo(trocado, "2027-01-10T13:00:00Z")).toEqual({ plano: "obra1", plano_proximo: null, ajuste: 0, plano_pago: "obra1", troca_em: null });
    expect(virarPeriodo({ ...trocado, plano_proximo: null }, "2027-01-10T13:00:00Z"))
      .toEqual({ plano: "obras5", plano_proximo: null, ajuste: 0, plano_pago: "obras5", troca_em: null });
  });
  it("sem cobrança nova ou sem troca: nada muda (idempotente)", () => {
    expect(virarPeriodo(trocado, "2026-12-10T12:00:00Z")).toBeNull();
    expect(virarPeriodo(trocado, null)).toBeNull();
    const virado = virarPeriodo(trocado, "2027-01-10T13:00:00Z")!;
    expect(virarPeriodo(virado, "2027-01-10T13:00:00Z")).toBeNull();
  });
});

describe("fundador ativo (7.8)", () => {
  it("vale até a data, exclusive", () => {
    expect(fundadorAtivo("2026-12-27", AGORA)).toBe(true);
    expect(fundadorAtivo("2026-12-26", AGORA)).toBe(false);
    expect(fundadorAtivo(null, AGORA)).toBe(false);
  });
});
