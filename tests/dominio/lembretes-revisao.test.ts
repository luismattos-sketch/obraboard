import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";

const wp = vi.hoisted(() => ({ sendNotification: vi.fn(), setVapidDetails: vi.fn() }));
vi.mock("web-push", () => wp);

import { lerInscricao } from "@/lib/db/lembretes";
import { enviarPush } from "@/lib/push/enviar";

const i = (endpoint: string) => ({ endpoint, keys: { p256dh: "k", auth: "a" } });

describe("revisão final do 10.3", () => {
  it("envio com tempo-limite de 10 s", async () => {
    wp.sendNotification.mockResolvedValue({});
    await enviarPush({ endpoint: "https://fcm.googleapis.com/x", p256dh: "k", auth: "a" }, { titulo: "t", texto: "x", url: "/", tag: "g" });
    expect(wp.sendNotification.mock.calls[0][2]).toMatchObject({ timeout: 10_000 });
  });

  it("só aceita endpoints dos serviços de push conhecidos", () => {
    for (const ok of [
      "https://fcm.googleapis.com/fcm/send/abc",
      "https://web.push.apple.com/QGx",
      "https://updates.push.services.mozilla.com/wpush/v2/x",
      "https://wns2-par02p.notify.windows.com/w/?token=x",
    ]) expect(lerInscricao(i(ok))).not.toBeNull();
    for (const ruim of [
      "https://exemplo.com/x",
      "https://fcm.googleapis.com.evil.com/x",
      "https://evilfcm.googleapis.com/x",
      "https://user@fcm.googleapis.com:8443/x",
      "http://fcm.googleapis.com/x",
    ]) expect(lerInscricao(i(ruim))).toBeNull();
  });

  it("toque na notificação reaproveita a janela do Frentia aberta e navega para o link", async () => {
    const codigo = readFileSync("public/sw.js", "utf8");
    const ouvintes: Record<string, (e: unknown) => void> = {};
    const janela = { url: "https://app.test/t/antigo?r=x", focus: vi.fn(async () => janela), navigate: vi.fn(async () => janela) };
    const self = {
      location: { origin: "https://app.test" },
      addEventListener: (n: string, f: (e: unknown) => void) => (ouvintes[n] = f),
      clients: { matchAll: vi.fn(async () => [janela]), openWindow: vi.fn() },
      registration: { showNotification: vi.fn() },
    };
    new Function("self", codigo)(self);
    let espera: Promise<unknown> = Promise.resolve();
    ouvintes.notificationclick({ notification: { close() {}, data: { url: "/t/novo?r=r1" } }, waitUntil: (p: Promise<unknown>) => (espera = p) });
    await espera;
    expect(janela.navigate).toHaveBeenCalledWith("https://app.test/t/novo?r=r1");
    expect(janela.focus).toHaveBeenCalled();
    expect(self.clients.openWindow).not.toHaveBeenCalled();
  });
});
