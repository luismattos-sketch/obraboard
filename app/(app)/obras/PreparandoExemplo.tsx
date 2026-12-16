"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef } from "react";
import { Cartao } from "@/components/ui/Cartao";
import { gerarExemploAcao } from "./acoes";

/** 7.4: conta nova — monta a obra de exemplo uma vez e recarrega a lista (falha: a lista segue sem ela). */
export function PreparandoExemplo() {
  const router = useRouter();
  const disparado = useRef(false);
  useEffect(() => {
    if (disparado.current) return;
    disparado.current = true;
    gerarExemploAcao()
      .catch(() => null)
      .finally(() => router.refresh());
  }, [router]);
  return (
    <Cartao role="status" className="text-texto-suave">
      Preparando uma obra de exemplo… Ela mostra o Frentia funcionando com duas semanas de dados fictícios.
    </Cartao>
  );
}
