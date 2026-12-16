import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { PDFDocument, PDFName, PDFDict, PDFRawStream } from "pdf-lib";
import { logoDesenha } from "@/lib/rdo/logoDesenha";
import type { LogoPdf } from "@/lib/dominio/logo";
import type { ItemLote } from "@/lib/dominio/lote-rdo";
import { montarLote, renderizarCapa, type CabecalhoLote } from "@/lib/rdo/lote";
import { renderizarRdo } from "@/lib/rdo/responder";
import { emissaoDaVersao, lerFoto, type VersaoRdo } from "@/lib/rdo/versao";

// 7.3: o logo da empresa entra no lugar do Frentia; um logo que não desenha não derruba o PDF.

const foto = (data: string) => ({
  obra: { id: "o", empresa_id: "e", nome: "Obra", cliente: null, endereco: null },
  turno: {
    id: `t-${data}`, obra_id: "o", data, periodo: "diurno",
    hora_inicio_prevista: "07:00:00", hora_fim_prevista: "16:00:00", hora_inicio_real: null, hora_fim_real: null,
    enviado_em: null, fechado_em: "2026-11-09T21:40:00+00:00",
  },
  atividades: [
    { id: "a1", ordem: 1, descricao: "Alvenaria", local: null, unidade: "m²", qtd_planejada: 10, qtd_realizada: 4, causa: "material", observacao: null, origem_id: null },
  ],
  efetivo: [], clima: [], ocorrencias: [], responsaveis: [],
});
const versao = (id: string, data: string): VersaoRdo => ({
  id, turno_id: `t-${data}`, obra_id: "o", numero: 1, emitido_em: "2026-11-10T11:15:00+00:00",
  retroativa: false, formato: 1, dados: foto(data),
});
const itemLote = (id: string, data: string): ItemLote => ({
  atual: {
    id, turnoId: `t-${data}`, obraId: "o", obraNome: "Obra", numero: 1, emitidoEm: "2026-11-10T11:15:00+00:00",
    retroativa: false, data, periodo: "diurno", turnoStatus: "fechado", percentual: 0.4,
  },
  reaberto: false,
});

const icone = readFileSync(path.join(process.cwd(), "app", "icon.png"));
const frentia = readFileSync(path.join(process.cwd(), "public", "frentia-logo-pdf.png"));
const logoEmpresa: LogoPdf = { data: icone, format: "png" };
// Começa como PNG mas o resto é lixo: o react-pdf não consegue desenhar.
const logoQuebrado: LogoPdf = { data: Buffer.concat([icone.subarray(0, 8), Buffer.alloc(64, 7)]), format: "png" };

/** Larguras (px) das imagens da página 1: o logo do Frentia tem 360 px; o ícone usado como "empresa", outra. */
async function larguras(pdf: Uint8Array): Promise<number[]> {
  const doc = await PDFDocument.load(pdf);
  const res = doc.getPage(0).node.Resources();
  const xo = res?.lookupMaybe(PDFName.of("XObject"), PDFDict);
  if (!xo) return [];
  return xo.keys().map((k) => {
    const obj = xo.lookup(k) as PDFRawStream;
    return Number(obj.dict.get(PDFName.of("Width"))?.toString());
  });
}

const cab: CabecalhoLote = { mes: "2026-11", obraNome: "Obra", empresaNome: "Construtora Ação", geradoEm: new Date("2026-11-10T17:32:00Z") };
const v = versao("v1", "2026-11-02");
const larguraIcone = icone.readUInt32BE(16);
const larguraFrentia = frentia.readUInt32BE(16);

describe("7.3 logo da empresa nos PDFs", () => {
  it("RDO sem logo da empresa usa o do Frentia", async () => {
    expect(await larguras(await renderizarRdo(lerFoto(v), emissaoDaVersao(v), "Construtora Ação"))).toContain(larguraFrentia);
  });

  it("RDO com logo da empresa troca o do Frentia", async () => {
    const w = await larguras(await renderizarRdo(lerFoto(v), emissaoDaVersao(v), "Construtora Ação", undefined, logoEmpresa));
    expect(w).toContain(larguraIcone);
    expect(w).not.toContain(larguraFrentia);
  });

  it("logo que não desenha é recusado no envio e não derruba o RDO", async () => {
    expect(await logoDesenha(logoEmpresa)).toBe(true);
    expect(await logoDesenha(logoQuebrado)).toBe(false);
    const pdf = await renderizarRdo(lerFoto(v), emissaoDaVersao(v), "Construtora Ação", undefined, logoQuebrado);
    expect((await PDFDocument.load(pdf)).getPageCount()).toBeGreaterThanOrEqual(1);
  });

  it("capa e RDOs do lote levam o logo da empresa", async () => {
    const lote = [itemLote("v1", "2026-11-02")];
    const capa = await renderizarCapa({ ...cab, logo: logoEmpresa }, lote, [1]);
    expect(await larguras(capa.buffer)).toContain(larguraIcone);
    const pdf = await montarLote(lote, [v], { ...cab, logo: logoQuebrado });
    expect((await PDFDocument.load(pdf)).getPageCount()).toBeGreaterThanOrEqual(2);
  });
});
