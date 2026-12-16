import { createElement, type ReactElement } from "react";
import { Document, Image, Page, renderToBuffer, type DocumentProps } from "@react-pdf/renderer";
import { PDFDict, PDFDocument, PDFName } from "pdf-lib";
import type { LogoPdf } from "@/lib/dominio/logo";

/**
 * 7.3: o react-pdf consegue desenhar o logo? Um arquivo com o começo certo mas corrompido não dá erro:
 * o react-pdf só avisa no console e deixa o espaço vazio. Então confere se a imagem entrou na página.
 */
export async function logoDesenha(logo: LogoPdf): Promise<boolean> {
  try {
    const doc = createElement(Document, null, createElement(Page, { size: "A6" }, createElement(Image, { src: logo, style: { height: 22 } })));
    const pdf = await PDFDocument.load(await renderToBuffer(doc as ReactElement<DocumentProps>));
    const xo = pdf.getPage(0).node.Resources()?.lookupMaybe(PDFName.of("XObject"), PDFDict);
    return (xo?.keys().length ?? 0) > 0;
  } catch (e) {
    console.error("logoDesenha:", e instanceof Error ? e.message : e);
    return false;
  }
}
