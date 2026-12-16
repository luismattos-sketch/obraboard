import { describe, expect, it } from "vitest";
import {
  dimensoesLogo, ERRO_LOGO_GRANDE, ERRO_LOGO_REDUZIR, ERRO_LOGO_TIPO, formatoLogo, LOGO_MAX_BYTES,
  logoLiberado, validarLogoEnviado, validarLogoEscolhido,
} from "@/lib/dominio/logo";

const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0]);
const JPG = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 0]);

describe("7.3 logo da empresa", () => {
  it("reconhece PNG e JPG pelo começo do arquivo", () => {
    expect(formatoLogo(PNG)).toBe("png");
    expect(formatoLogo(JPG)).toBe("jpg");
    expect(formatoLogo(new TextEncoder().encode("<svg></svg>"))).toBeNull();
    expect(formatoLogo(new Uint8Array())).toBeNull();
  });

  it("no aparelho aceita PNG/JPG até 2 MB", () => {
    expect(validarLogoEscolhido({ type: "image/png", size: 1000 }).ok).toBe(true);
    expect(validarLogoEscolhido({ type: "image/jpeg", size: 2 * 1024 * 1024 }).ok).toBe(true);
    expect(validarLogoEscolhido({ type: "image/svg+xml", size: 1000 })).toEqual({ ok: false, erro: ERRO_LOGO_TIPO });
    expect(validarLogoEscolhido({ type: "image/png", size: 2 * 1024 * 1024 + 1 })).toEqual({ ok: false, erro: ERRO_LOGO_GRANDE });
    expect(validarLogoEscolhido(null)).toEqual({ ok: false, erro: ERRO_LOGO_TIPO });
  });

  it("no servidor exige o arquivo já reduzido e de imagem de verdade", () => {
    expect(validarLogoEnviado(PNG)).toEqual({ ok: true, dados: "png" });
    expect(validarLogoEnviado(JPG)).toEqual({ ok: true, dados: "jpg" });
    const grande = new Uint8Array(LOGO_MAX_BYTES + 1);
    grande.set(PNG);
    expect(validarLogoEnviado(grande)).toEqual({ ok: false, erro: ERRO_LOGO_REDUZIR });
    expect(validarLogoEnviado(new Uint8Array([1, 2, 3]))).toEqual({ ok: false, erro: ERRO_LOGO_TIPO });
  });

  it("reduz para caber em 480×120 sem aumentar nem deformar", () => {
    expect(dimensoesLogo(1200, 300)).toEqual({ largura: 480, altura: 120 });
    expect(dimensoesLogo(1000, 1000)).toEqual({ largura: 120, altura: 120 });
    expect(dimensoesLogo(2000, 100)).toEqual({ largura: 480, altura: 24 });
    expect(dimensoesLogo(200, 50)).toEqual({ largura: 200, altura: 50 });
  });

  it("só consulta volta ao logo do Frentia", () => {
    expect(logoLiberado("teste")).toBe(true);
    expect(logoLiberado("assinante")).toBe(true);
    expect(logoLiberado("cortesia")).toBe(true);
    expect(logoLiberado("so_consulta")).toBe(false);
  });
});
