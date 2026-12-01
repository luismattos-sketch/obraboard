import { describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";

vi.mock("@/app/(app)/obras/[obraId]/programacao/[inicio]/acoesResumo", () => ({
  gerarResumoAcao: vi.fn(),
  salvarResumoAcao: vi.fn(),
  apagarResumoAcao: vi.fn(),
}));

import { ResumoSemana } from "@/app/(app)/obras/[obraId]/programacao/[inicio]/ResumoSemana";
import { linhasDosNumeros, mensagemResumo, type NumerosSemana } from "@/lib/dominio/resumoSemana";
import { linkWhatsapp } from "@/lib/dominio/whatsapp";

const numeros: NumerosSemana = {
  ppc: 0.78, cumpridas: 14, total: 18, avanco: 0.85, causas: [{ rotulo: "Falta material", n: 2 }], turnosFechados: 6,
  hhParadoExterno: 42, hhParadoInterno: 6, hhParadoOutras: 0, extras: 4, extrasComCiencia: 3,
  restricoes: { abertas: 1, vencidas: 0, porResponsavel: [{ responsavel: "Cliente", n: 1 }] },
};
const salvo = { texto: "Semana boa.", gerado_em: "2026-11-30T12:00:00Z", editado_em: "2026-11-30T12:00:00Z", geracoes: 1 };
const esc = (s: string) => s.replace(/&/g, "&amp;");

const render = (p: Partial<Parameters<typeof ResumoSemana>[0]> = {}) =>
  renderToStaticMarkup(
    <ResumoSemana obraId="o1" inicio="2026-11-23" obraNome="Caldeira 3" numeros={numeros} salvo={null} ia {...p} />,
  );

describe("Cartão Resumo da semana (10.10)", () => {
  it("título e linhas dos números", () => {
    const h = render();
    expect(h).toContain("Resumo da semana 23/11 a 29/11");
    for (const l of linhasDosNumeros(numeros)) expect(h).toContain(l);
  });

  it("com IA e sem texto: Gerar com IA; sem caixa de texto", () => {
    const h = render();
    expect(h).toContain("Gerar com IA");
    expect(h).not.toContain("<textarea");
  });

  it("sem IA configurada: não oferece gerar", () => {
    expect(render({ ia: false })).not.toContain("Gerar");
  });

  it("sem turno fechado: botão desativado com explicação", () => {
    const h = render({ numeros: { ...numeros, turnosFechados: 0 } });
    expect(h).toContain("Não há turno fechado nesta semana.");
    expect(h).toMatch(/<button[^>]*disabled[^>]*>[^<]*Gerar com IA/);
  });

  it("com texto salvo: caixa, Salvo em, Gerar de novo e Apagar texto", () => {
    const h = render({ salvo });
    expect(h).toContain("Semana boa.");
    expect(h).toContain("Salvo em 30/11");
    expect(h).toContain("Gerar de novo");
    expect(h).toContain("Apagar texto");
  });

  it("Enviar no WhatsApp leva a mensagem com o texto salvo; Copiar presente", () => {
    const h = render({ salvo });
    const href = linkWhatsapp(null, mensagemResumo({ obra: "Caldeira 3", inicio: "2026-11-23", numeros, texto: "Semana boa." }));
    expect(h).toContain(`href="${esc(href)}"`);
    expect(h).toContain("Enviar no WhatsApp");
    expect(h).toContain("Copiar");
  });
});
