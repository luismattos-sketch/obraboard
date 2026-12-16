import type { EstadoConta } from "./conta";
import { falha, ok, type Resultado } from "@/lib/db/resultado";

/**
 * 7.3 Logo da empresa no lugar do Frentia nos PDFs (RDO, lote do mês, relatório da obra).
 * O aparelho reduz a imagem antes de enviar; o servidor confere de novo. O lote do mês leva o logo
 * em cada RDO (até 120), então o arquivo final é pequeno de propósito (teto de 4,5 MB da Vercel).
 */

/** Arquivo escolhido no aparelho, antes da redução. */
export const LOGO_ENTRADA_MAX_BYTES = 2 * 1024 * 1024;
/** Arquivo guardado (depois da redução). */
export const LOGO_MAX_BYTES = 20 * 1024;
/** Caixa da redução, em pixels: o cabeçalho do PDF tem ~22 pt de altura. */
export const LOGO_LARGURA_MAX = 480;
export const LOGO_ALTURA_MAX = 120;

export type FormatoLogo = "png" | "jpg";
/** Formato que o `Image` do react-pdf aceita. */
export type LogoPdf = { data: Buffer; format: FormatoLogo };

export const ERRO_LOGO_TIPO = "Envie uma imagem PNG ou JPG.";
export const ERRO_LOGO_GRANDE = "Imagem muito grande: envie uma de até 2 MB.";
export const ERRO_LOGO_REDUZIR = "Não foi possível reduzir essa imagem. Tente outra, em PNG ou JPG.";
export const ERRO_LOGO_CONTA = "Com a conta só para consulta, os PDFs saem com o logo do Frentia. Assine para usar o logo da sua empresa.";

/** Pelo começo do arquivo (o tipo declarado pelo navegador não basta). */
export function formatoLogo(bytes: Uint8Array): FormatoLogo | null {
  if (bytes.length >= 8 && bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47
    && bytes[4] === 0x0d && bytes[5] === 0x0a && bytes[6] === 0x1a && bytes[7] === 0x0a) return "png";
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return "jpg";
  return null;
}

/** No aparelho, antes de reduzir. */
export function validarLogoEscolhido(f: { type: string; size: number } | null): Resultado {
  if (!f || f.size <= 0 || (f.type !== "image/png" && f.type !== "image/jpeg")) return falha(ERRO_LOGO_TIPO);
  if (f.size > LOGO_ENTRADA_MAX_BYTES) return falha(ERRO_LOGO_GRANDE);
  return ok(undefined);
}

/** No servidor: o que chegou já reduzido. */
export function validarLogoEnviado(bytes: Uint8Array): Resultado<FormatoLogo> {
  if (bytes.length === 0) return falha(ERRO_LOGO_TIPO);
  if (bytes.length > LOGO_MAX_BYTES) return falha(ERRO_LOGO_REDUZIR);
  const formato = formatoLogo(bytes);
  if (!formato) return falha(ERRO_LOGO_TIPO);
  return ok(formato);
}

/** Cabe na caixa sem aumentar e sem deformar. */
export function dimensoesLogo(largura: number, altura: number, maxL = LOGO_LARGURA_MAX, maxA = LOGO_ALTURA_MAX): { largura: number; altura: number } {
  const k = Math.min(1, maxL / largura, maxA / altura);
  return { largura: Math.max(1, Math.round(largura * k)), altura: Math.max(1, Math.round(altura * k)) };
}

/** Teste, assinatura e cortesia usam o logo da empresa; só consulta volta ao do Frentia. */
export function logoLiberado(estado: EstadoConta): boolean {
  return estado !== "so_consulta";
}
