import { Selo } from "@/components/ui/Selo";

/** Item 10.8: aviso pelo histórico do responsável ("Meta otimista?" / "Carga acima do costume"). */
export function SeloHistorico({ rotulo, texto }: { rotulo: "Meta otimista?" | "Carga acima do costume"; texto: string }) {
  return (
    <p className="flex flex-wrap items-center gap-2 text-sm">
      <Selo tom="alerta">{rotulo}</Selo>
      <span className="text-texto-suave">{texto}</span>
    </p>
  );
}
