import { Aviso } from "@/components/ui/Aviso";

export const TEXTO_OBRA_PAUSADA = "Obra pausada — fale com o planejador";

/** 7.1: tela dos links públicos (campo e TV) quando a obra está só para consulta. */
export function ObraPausada() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-4 px-4 py-8">
      <h1 className="text-titulo font-semibold text-primaria">Frentia</h1>
      <Aviso tom="alerta">{TEXTO_OBRA_PAUSADA}</Aviso>
    </main>
  );
}
