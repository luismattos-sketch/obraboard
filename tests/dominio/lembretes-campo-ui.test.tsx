import { describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";

vi.mock("@/app/t/[token]/acoes", () => ({ ativarLembretes: vi.fn(), pararLembretes: vi.fn(), lembretesAtivos: vi.fn() }));

import { LembretesCampo } from "@/app/t/[token]/LembretesCampo";
import { GET } from "@/app/t/[token]/manifest.webmanifest/route";

describe("Lembretes no link de campo (10.3)", () => {
  it("cartão com o que chega e o botão de ativar", () => {
    const h = renderToStaticMarkup(<LembretesCampo token="tok" responsavelId="r1" chavePublica="BChave" />);
    expect(h).toContain("Lembretes no celular");
    expect(h).toContain("Na metade do turno, se faltar lançar avanço, e 30 min antes do fim, se faltar causa");
    expect(h).toContain("Receber lembretes");
  });

  it("manifest do link de campo abre o próprio link", async () => {
    const r = await GET(new Request("http://x/t/tok/manifest.webmanifest"), { params: Promise.resolve({ token: "tok_-123" }) });
    expect(r.headers.get("content-type")).toContain("application/manifest+json");
    const m = await r.json();
    expect(m).toMatchObject({ name: "Frentia — campo", start_url: "/t/tok_-123", scope: "/", display: "standalone" });
    expect(m.icons.map((i: { src: string }) => i.src)).toEqual(["/icon.png", "/apple-icon.png"]);
  });

  it("manifest com token estranho: 404", async () => {
    const r = await GET(new Request("http://x"), { params: Promise.resolve({ token: "../x" }) });
    expect(r.status).toBe(404);
  });
});
