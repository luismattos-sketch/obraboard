"use client";

import { useEffect, useRef, type ReactNode } from "react";

type Props = {
  titulo: ReactNode;
  id?: string;
  /** Não controlado: começa aberto. */
  abertoInicial?: boolean;
  /** Controlado: o pai decide (ex.: o "ir" da causa abre a seção). */
  aberto?: boolean;
  aoMudar?: (aberto: boolean) => void;
  children: ReactNode;
};

/** Seção que abre e fecha com um toque. Volta fechada a cada visita (nada guardado no navegador). */
export function Recolhivel({ titulo, id, abertoInicial, aberto, aoMudar, children }: Props) {
  const controlado = aberto !== undefined;
  const ref = useRef<HTMLDetailsElement>(null);
  // Link com #âncora para algo aqui dentro (ex.: /obras/x#cidade): abre a seção e rola até lá.
  useEffect(() => {
    function abrirPelaAncora() {
      const alvo = window.location.hash ? document.getElementById(decodeURIComponent(window.location.hash.slice(1))) : null;
      if (!alvo || !ref.current || alvo === ref.current || !ref.current.contains(alvo)) return;
      abrirSecaoDe(alvo, () => alvo.scrollIntoView({ block: "start" }));
    }
    abrirPelaAncora();
    window.addEventListener("hashchange", abrirPelaAncora);
    return () => window.removeEventListener("hashchange", abrirPelaAncora);
  }, []);
  return (
    <details
      ref={ref}
      id={id}
      className="rounded-cartao border border-borda bg-superficie p-4"
      {...(controlado ? { open: aberto } : abertoInicial ? { open: true } : {})}
      onToggle={(e) => {
        const agora = e.currentTarget.open;
        if (controlado && agora !== aberto) aoMudar?.(agora);
        else if (!controlado) aoMudar?.(agora);
      }}
    >
      <summary className="cursor-pointer text-lg font-semibold text-texto">{titulo}</summary>
      <div className="mt-3 flex min-w-0 flex-col gap-3">{children}</div>
    </details>
  );
}

/** Abre a seção recolhida que contém `el` (se houver) e chama `depois` quando o conteúdo já está visível. */
export function abrirSecaoDe(el: HTMLElement, depois: () => void) {
  const secao = el.closest("details");
  if (!secao || secao.open) return depois();
  secao.open = true; // dispara onToggle → o estado controlado acompanha
  requestAnimationFrame(() => requestAnimationFrame(depois));
}
