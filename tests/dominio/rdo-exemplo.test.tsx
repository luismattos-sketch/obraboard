import { describe, expect, it } from "vitest";
import { renderToBuffer } from "@react-pdf/renderer";
import { linhaExemplo } from "@/lib/rdo/formatar";
import { DocumentoRdo } from "@/lib/rdo/documento";
import { resumirTurno } from "@/lib/dominio/resumo";
import type { TurnoCompleto } from "@/lib/db/turnos";

describe("aviso da obra de exemplo nos PDFs (7.4)", () => {
  it("só aparece na obra de exemplo", () => {
    expect(linhaExemplo(true)).toBe("OBRA DE EXEMPLO — dados fictícios");
    expect(linhaExemplo(false)).toBeNull();
    expect(linhaExemplo(undefined)).toBeNull();
  });

  it("RDO da obra de exemplo renderiza", { timeout: 30_000 }, async () => {
    const turno = {
      id: "t", obra_id: "o", data: "2026-12-16", periodo: "diurno",
      hora_inicio_prevista: "07:00:00", hora_fim_prevista: "17:00:00", hora_inicio_real: "07:00:00", hora_fim_real: "17:00:00",
      status: "fechado", token_hash: null, enviado_em: null, fechado_em: null,
      obra: { id: "o", empresa_id: "e", nome: "Ampliação do Galpão 3", cliente: null, endereco: null, created_at: "", exemplo: true },
      atividades: [], efetivo: [], clima_turno: null, ocorrencias: [], responsaveis: [],
    } as unknown as TurnoCompleto;
    const buf = await renderToBuffer(<DocumentoRdo turno={turno} resumo={resumirTurno(turno)} emissao={{ tipo: "rascunho" } as never} />);
    expect(buf.length).toBeGreaterThan(1000);
  });
});
