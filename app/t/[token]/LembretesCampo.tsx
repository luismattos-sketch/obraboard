"use client";

import { useEffect, useState } from "react";
import { Aviso } from "@/components/ui/Aviso";
import { Botao } from "@/components/ui/Botao";
import { ativarLembretes, lembretesAtivos, pararLembretes } from "./acoes";

// Item 10.3: o responsável liga os lembretes neste celular (Web Push). Nada fica guardado no navegador além da
// própria inscrição de push; quem está ligado é conferido no servidor.

type Estado = "carregando" | "sem_suporte" | "iphone_fora" | "bloqueado" | "desligado" | "ligado";

const iPhone = () => /iPad|iPhone|iPod/.test(navigator.userAgent);
const instalado = () => window.matchMedia("(display-mode: standalone)").matches;

function chaveBytes(base64: string): Uint8Array<ArrayBuffer> {
  const b = (base64 + "=".repeat((4 - (base64.length % 4)) % 4)).replace(/-/g, "+").replace(/_/g, "/");
  const bin = atob(b);
  const out = new Uint8Array(new ArrayBuffer(bin.length));
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

export function LembretesCampo({ token, responsavelId, chavePublica }: { token: string; responsavelId: string; chavePublica: string }) {
  const [estado, setEstado] = useState<Estado>("carregando");
  const [ocupado, setOcupado] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  useEffect(() => {
    let vivo = true;
    (async () => {
      const suporta = "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
      if (!suporta) return setEstado(iPhone() && !instalado() ? "iphone_fora" : "sem_suporte");
      if (Notification.permission === "denied") return setEstado("bloqueado");
      try {
        const reg = await navigator.serviceWorker.register("/sw.js", { scope: "/", updateViaCache: "none" });
        const sub = await reg.pushManager.getSubscription();
        const ligado = sub ? await lembretesAtivos(token, responsavelId, sub.endpoint) : false;
        if (vivo) setEstado(ligado ? "ligado" : "desligado");
      } catch {
        if (vivo) setEstado("sem_suporte");
      }
    })();
    return () => {
      vivo = false;
    };
  }, [token, responsavelId]);

  async function ativar() {
    setOcupado(true);
    setErro(null);
    try {
      const permissao = await Notification.requestPermission();
      if (permissao !== "granted") return setEstado(permissao === "denied" ? "bloqueado" : "desligado");
      const reg = await navigator.serviceWorker.ready;
      const sub =
        (await reg.pushManager.getSubscription()) ??
        (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: chaveBytes(chavePublica) }));
      const r = await ativarLembretes(token, responsavelId, sub.toJSON());
      if (r.ok) setEstado("ligado");
      else setErro(r.erro);
    } catch {
      setErro("Não deu para ligar os lembretes neste celular. Tente de novo.");
    } finally {
      setOcupado(false);
    }
  }

  async function parar() {
    setOcupado(true);
    setErro(null);
    try {
      const sub = await (await navigator.serviceWorker.ready).pushManager.getSubscription();
      // Não cancela a inscrição do navegador: outro responsável pode usar o mesmo celular.
      const r = sub ? await pararLembretes(token, responsavelId, sub.endpoint) : { ok: true as const };
      if (r.ok) setEstado("desligado");
      else setErro(r.erro);
    } finally {
      setOcupado(false);
    }
  }

  return (
    <section className="flex flex-col gap-2 rounded-botao border border-borda bg-superficie p-4" aria-labelledby="lembretes-titulo">
      <h2 id="lembretes-titulo" className="font-semibold text-primaria">Lembretes no celular</h2>
      <p className="text-sm text-texto-suave">
        Na metade do turno, se faltar lançar avanço, e 30 min antes do fim, se faltar causa.
      </p>
      {estado === "ligado" ? (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-sm font-semibold text-texto">Lembretes ligados neste celular</p>
          <Botao type="button" variante="discreto" onClick={parar} carregando={ocupado}>Parar lembretes</Botao>
        </div>
      ) : estado === "sem_suporte" ? (
        <p className="text-sm text-texto-suave">Este navegador não recebe lembretes.</p>
      ) : estado === "iphone_fora" ? (
        <p className="text-sm text-texto">
          No iPhone: toque em Compartilhar → Adicionar à Tela de Início, abra o Frentia por lá e ative aqui.
        </p>
      ) : estado === "bloqueado" ? (
        <p className="text-sm text-texto">Os lembretes foram bloqueados nas configurações do navegador.</p>
      ) : (
        <Botao type="button" variante="secundario" onClick={ativar} carregando={ocupado} disabled={estado === "carregando"}>
          Receber lembretes
        </Botao>
      )}
      {erro && <Aviso tom="alerta">{erro}</Aviso>}
    </section>
  );
}
