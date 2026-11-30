import type { CorPostit } from "@/lib/dominio/cronograma";

// Fora do componente cliente para a página (servidor) usar na legenda.
export const CLASSE_POSTIT: Record<CorPostit, string> = {
  livre: "bg-postit-livre border-postit-livre-borda",
  restricao: "bg-postit-restricao border-postit-restricao-borda",
  vencida: "bg-postit-vencida border-postit-vencida-borda",
  levado: "bg-postit-levado border-postit-levado-borda",
};
export const ROTULO_POSTIT: Record<CorPostit, string> = {
  livre: "Livre",
  restricao: "Com restrição",
  vencida: "Restrição vencida",
  levado: "Já na semana",
};
