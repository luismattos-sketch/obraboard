import { dimensoesLogo, LOGO_MAX_BYTES } from "@/lib/dominio/logo";

function blob(canvas: HTMLCanvasElement, tipo: string, qualidade?: number): Promise<Blob> {
  return new Promise((pronto, falhou) =>
    canvas.toBlob((b) => (b ? pronto(b) : falhou(new Error("não foi possível reduzir o logo"))), tipo, qualidade),
  );
}

/**
 * 7.3 No aparelho: redesenha o logo dentro de 480×120 px e tenta PNG (mantém o fundo transparente).
 * Passou de 20 KB? JPEG em fundo branco; ainda grande, diminui a imagem e tenta de novo. Só no navegador.
 */
export async function reduzirLogo(arquivo: File): Promise<Blob> {
  const img = await createImageBitmap(arquivo, { imageOrientation: "from-image" });
  try {
    let { largura, altura } = dimensoesLogo(img.width, img.height);
    for (let tentativa = 0; tentativa < 6; tentativa++) {
      const canvas = document.createElement("canvas");
      canvas.width = largura;
      canvas.height = altura;
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("canvas indisponível");
      ctx.drawImage(img, 0, 0, largura, altura);
      const png = await blob(canvas, "image/png");
      if (png.size <= LOGO_MAX_BYTES) return png;
      ctx.globalCompositeOperation = "destination-over";
      ctx.fillStyle = "#FFFFFF";
      ctx.fillRect(0, 0, largura, altura);
      const jpg = await blob(canvas, "image/jpeg", 0.85);
      if (jpg.size <= LOGO_MAX_BYTES) return jpg;
      largura = Math.max(1, Math.round(largura * 0.8));
      altura = Math.max(1, Math.round(altura * 0.8));
    }
    throw new Error("logo continua grande demais");
  } finally {
    img.close();
  }
}
