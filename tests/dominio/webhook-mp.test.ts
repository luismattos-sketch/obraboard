import { createHmac } from "node:crypto";
import { describe, expect, it } from "vitest";
import { validarAssinaturaWebhook } from "@/lib/mp/webhook";

const SEGREDO = "segredo-de-teste";
const assinar = (dataId: string, req: string, ts: string) =>
  createHmac("sha256", SEGREDO).update(`id:${dataId};request-id:${req};ts:${ts};`).digest("hex");

describe("webhook do Mercado Pago (7.2)", () => {
  const ts = "1764720000";
  const v1 = assinar("abc123", "req-1", ts);
  it("assinatura válida passa", () => {
    expect(validarAssinaturaWebhook({ xSignature: `ts=${ts},v1=${v1}`, xRequestId: "req-1" }, "abc123", SEGREDO)).toBe(true);
  });
  it("id em maiúsculas é comparado em minúsculas (regra do MP)", () => {
    expect(validarAssinaturaWebhook({ xSignature: `ts=${ts},v1=${v1}`, xRequestId: "req-1" }, "ABC123", SEGREDO)).toBe(true);
  });
  it("sem x-request-id, o manifesto omite esse trecho (regra do MP)", () => {
    const sem = createHmac("sha256", SEGREDO).update(`id:abc123;ts:${ts};`).digest("hex");
    expect(validarAssinaturaWebhook({ xSignature: `ts=${ts},v1=${sem}`, xRequestId: null }, "abc123", SEGREDO)).toBe(true);
  });
  it("v1 adulterado, ts ausente ou cabeçalho nulo falham", () => {
    expect(validarAssinaturaWebhook({ xSignature: `ts=${ts},v1=${"0".repeat(64)}`, xRequestId: "req-1" }, "abc123", SEGREDO)).toBe(false);
    expect(validarAssinaturaWebhook({ xSignature: `v1=${v1}`, xRequestId: "req-1" }, "abc123", SEGREDO)).toBe(false);
    expect(validarAssinaturaWebhook({ xSignature: null, xRequestId: "req-1" }, "abc123", SEGREDO)).toBe(false);
    expect(validarAssinaturaWebhook({ xSignature: `ts=${ts},v1=${v1}`, xRequestId: "outro" }, "abc123", SEGREDO)).toBe(false);
  });
});
