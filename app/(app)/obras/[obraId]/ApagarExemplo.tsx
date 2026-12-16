"use client";

import { useState, useTransition } from "react";
import { classesBotao } from "@/components/ui/Botao";
import { apagarExemploAcao } from "../acoes";

/** 7.4: apaga só a obra de exemplo (dados fictícios; não pede para digitar nada). */
export function ApagarExemplo({ obraId }: { obraId: string }) {
  const [erro, setErro] = useState<string | null>(null);
  const [pendente, iniciar] = useTransition();
  const apagar = () => {
    if (!confirm("Apagar a obra de exemplo? Isso não pode ser desfeito.")) return;
    iniciar(async () => {
      const r = await apagarExemploAcao(obraId);
      if (r && !r.ok) setErro(r.erro);
    });
  };
  return (
    <div className="flex flex-col items-start gap-2">
      <button type="button" className={classesBotao("perigo")} disabled={pendente} onClick={apagar}>Apagar obra de exemplo</button>
      {erro && <p role="alert" className="text-sm text-perigo">{erro}</p>}
    </div>
  );
}
