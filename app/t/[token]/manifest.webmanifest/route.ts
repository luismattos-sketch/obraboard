// Item 10.3: manifest por link de campo, para o iPhone poder pôr o Frentia na Tela de Início (Web Push só funciona assim).
export const dynamic = "force-dynamic";

export async function GET(_req: Request, { params }: { params: Promise<{ token: string }> }): Promise<Response> {
  const { token } = await params;
  if (!/^[A-Za-z0-9_-]{1,64}$/.test(token)) return new Response("Não encontrado", { status: 404 });
  const manifest = {
    name: "Frentia — campo",
    short_name: "Frentia",
    start_url: `/t/${token}`,
    scope: "/",
    display: "standalone",
    background_color: "#ffffff",
    theme_color: "#002f6c",
    icons: [
      { src: "/icon.png", sizes: "64x64", type: "image/png" },
      { src: "/apple-icon.png", sizes: "180x180", type: "image/png" },
    ],
  };
  return new Response(JSON.stringify(manifest), {
    headers: { "Content-Type": "application/manifest+json; charset=utf-8", "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" },
  });
}
