import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { ComeceAqui, PrimeiroRdo } from "@/components/obra/PrimeirosPassos";

describe("primeiro uso", () => {
  it("obra de exemplo: Comece por aqui leva ao turno de hoje, aos RDOs, ao resultado e a criar a obra", () => {
    const html = renderToStaticMarkup(<ComeceAqui obraId="o1" turnoHojeId="t1" />);
    expect(html).toContain("Comece por aqui (5 minutos)");
    expect(html).toContain('href="/obras/o1/turnos/t1"');
    expect(html).toContain('href="/obras/o1/rdos"');
    expect(html).toContain('href="/obras/o1/analise"');
    expect(html).toContain('href="/obras/nova"');
  });
  it("sem turno de hoje, o primeiro passo leva à lista de turnos", () => {
    expect(renderToStaticMarkup(<ComeceAqui obraId="o1" turnoHojeId={null} />)).toContain('href="/obras/o1#turnos"');
  });
  it("obra nova: 3 passos com o turno de hoje primeiro e a programação como opção", () => {
    const html = renderToStaticMarkup(<PrimeiroRdo obraId="o1" />);
    expect(html).toContain("Seu primeiro RDO em 3 passos");
    expect(html).toContain('href="/obras/o1/turnos/novo"');
    expect(html).toContain("Começar o turno de hoje");
    expect(html).toContain('href="/obras/o1/programacao"');
  });
});
