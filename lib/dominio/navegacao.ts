// Regras puras do menu lateral do app (sem React, testáveis).

/** Cookie que lembra se o menu lateral está recolhido no computador (sem localStorage). */
export const COOKIE_MENU = "frentia_menu";

export const menuRecolhido = (valor: string | undefined) => valor === "recolhido";

/** Iniciais para o avatar: primeira letra do primeiro e do último nome (ou as duas primeiras letras). */
export function iniciais(nome: string): string {
  const base = nome.includes("@") ? nome.split("@")[0].replace(/[._-]+/g, " ") : nome;
  const partes = base.trim().split(/\s+/).filter(Boolean);
  if (partes.length === 0) return "?";
  if (partes.length === 1) return partes[0].slice(0, 2).toUpperCase();
  return (partes[0][0] + partes[partes.length - 1][0]).toUpperCase();
}

/** Id da obra aberta a partir do endereço (/obras/{id}/...), ou null fora de uma obra. */
export function obraIdDoCaminho(caminho: string): string | null {
  const [, raiz, id] = caminho.split("/");
  if (raiz !== "obras" || !id || id === "nova") return null;
  return id;
}

/** Etapas da obra no menu lateral, na ordem do ciclo: olhar à frente → programar → executar → registrar → medir. */
export type Etapa = "lookahead" | "programacao" | "turnos" | "rdos" | "analise";

export const ETAPAS: { id: Etapa; rotulo: string; sufixo: string }[] = [
  { id: "lookahead", rotulo: "Próximas semanas (Lookahead)", sufixo: "/lookahead" },
  { id: "programacao", rotulo: "Plano da semana", sufixo: "/programacao" },
  { id: "turnos", rotulo: "Turnos", sufixo: "" },
  { id: "rdos", rotulo: "RDOs", sufixo: "/rdos" },
  { id: "analise", rotulo: "Resultado da semana (PPC)", sufixo: "/analise" },
];

/** Etapas do menu enxuto: até a obra encerrar a primeira semana, só o dia a dia (o resto fica em "Ver todas as etapas"). */
export const ETAPAS_ENXUTAS: Etapa[] = ["programacao", "turnos", "rdos"];

/**
 * Etapas que o menu mostra. Obra que já encerrou uma semana (ou a de exemplo) vê todas; obra nova vê as enxutas,
 * a menos que a pessoa peça todas ou já esteja numa etapa escondida.
 */
export function etapasVisiveis(completa: boolean, ativa: Etapa | null, verTodas: boolean): Etapa[] {
  if (completa || verTodas || (ativa && !ETAPAS_ENXUTAS.includes(ativa))) return ETAPAS.map((e) => e.id);
  return ETAPAS.map((e) => e.id).filter((id) => ETAPAS_ENXUTAS.includes(id));
}

export const caminhoEtapa = (obraId: string, etapa: Etapa) =>
  `/obras/${obraId}${ETAPAS.find((e) => e.id === etapa)!.sufixo}`;

/** Etapa em que o endereço está (/obras/{id} e /obras/{id}/turnos/... contam como Turnos), ou null. */
export function etapaDoCaminho(caminho: string): Etapa | null {
  const [, raiz, id, secao] = caminho.split("/");
  if (raiz !== "obras" || !id || id === "nova") return null;
  if (!secao || secao === "turnos") return "turnos";
  return ETAPAS.find((e) => e.sufixo === `/${secao}`)?.id ?? null;
}

/** Ao trocar de obra no menu suspenso, continua na mesma etapa (ou na lista de turnos). */
export const caminhoAoTrocarObra = (caminho: string, novaObraId: string) =>
  caminhoEtapa(novaObraId, etapaDoCaminho(caminho) ?? "turnos");

/** Item "Ajuda" do menu ativo em /ajuda e nos capítulos (/ajuda/...). */
export const naAjuda = (caminho: string) => caminho === "/ajuda" || caminho.startsWith("/ajuda/");
