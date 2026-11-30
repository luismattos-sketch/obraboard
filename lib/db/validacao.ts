import { CAUSAS, type DadosExecucao } from "@/lib/dominio/tipos";
import { horasEntre, minutos } from "@/lib/dominio/calculos";
import type { Janela, Ocorrencia, TipoOcorrencia } from "@/lib/dominio/efetivoHH";
import type { Causa, Periodo } from "@/lib/dominio/tipos";
import { falha, ok, type Resultado } from "./resultado";

/** Validação de entrada compartilhada (encarregado, planejador e cadastros). */

export type { DadosExecucao };

const HORA = /^([01]\d|2[0-3]):[0-5]\d$/;

/** "HH:MM" (00:00–23:59). */
export const horaValida = (h: unknown): h is string => typeof h === "string" && HORA.test(h);

/** Limites de tamanho dos textos do planejador. */
export const LIMITES = {
  descricao: 200,
  local: 100,
  unidade: 20,
  obraNome: 120,
  obraCliente: 120,
  obraEndereco: 200,
  empresa: 120,
  nome: 120,
} as const;
export const QTD_PLANEJADA_MAX = 1e9;

export const mensagemMaximo = (max: number) => `Máximo de ${max} caracteres`;

/** Erros por campo para textos acima do limite: { campo: "Máximo de N caracteres" }. */
export function errosDeTamanho(campos: Record<string, { valor: string | null | undefined; max: number }>): Record<string, string> {
  const erros: Record<string, string> = {};
  for (const [k, { valor, max }] of Object.entries(campos)) {
    if (typeof valor === "string" && valor.trim().length > max) erros[k] = mensagemMaximo(max);
  }
  return erros;
}

/** Falha com a primeira mensagem como erro geral e todas as mensagens por campo. */
export function falhaCampos(erros: Record<string, string>): Resultado<never> | null {
  const primeira = Object.values(erros)[0];
  return primeira ? falha(primeira, erros) : null;
}

export const causaValida = (c: unknown) => typeof c === "string" && Object.hasOwn(CAUSAS, c);

/** Horários previstos opcionais ("" / null = não informado). */
export function validarHorariosPrevistos(dados: {
  hora_inicio_prevista?: string | null;
  hora_fim_prevista?: string | null;
}): Resultado {
  for (const h of [dados.hora_inicio_prevista, dados.hora_fim_prevista]) {
    if (h !== null && h !== undefined && h !== "" && !horaValida(h)) return falha("Horário inválido");
  }
  return ok(undefined);
}
export type LinhaEfetivo = { funcao: string; quantidade: number };
export type DadosHorario = { hora_inicio_real: string | null; hora_fim_real: string | null };

export function validarExecucao(dados: DadosExecucao): Resultado {
  const q = dados.qtd_realizada;
  if (q !== null && !(typeof q === "number" && Number.isFinite(q) && q >= 0 && q < 1e12)) {
    return falha("Quantidade realizada inválida");
  }
  if (dados.causa !== null && !causaValida(dados.causa)) {
    return falha("Causa inválida");
  }
  if (dados.observacao !== null && (typeof dados.observacao !== "string" || dados.observacao.length > 500)) {
    return falha("Observação deve ter no máximo 500 caracteres");
  }
  return ok(undefined);
}

/** Atividade concluída não guarda causa (a observação fica). */
export function camposExecucao(concluida: boolean, dados: DadosExecucao) {
  const observacao = dados.observacao?.trim() ? dados.observacao.trim() : null;
  return {
    qtd_realizada: dados.qtd_realizada,
    causa: concluida ? null : dados.causa,
    observacao,
  };
}

/** Função digitada que descreve gente parada/ociosa (deve ir para "Parados", não virar função). */
export const pareceParado = (funcao: string) => /(^|[^\p{L}])(parad[oa]s?|ocios[oa]s?)($|[^\p{L}])/iu.test(funcao);
export const ERRO_FUNCAO_PARADO = "Para gente parada use o botão ⚠ Parada.";

/** `esperado`: o efetivo já gravado; linhas antigas com "parado" continuam aceitas. */
export function validarEfetivo(linhas: LinhaEfetivo[], esperado: LinhaEfetivo[] = []): Resultado<LinhaEfetivo[]> {
  if (!Array.isArray(linhas) || linhas.length > 50) return falha("Efetivo inválido");
  const antigas = new Set(esperado.map((l) => l.funcao.trim()));
  const limpas: LinhaEfetivo[] = [];
  for (const l of linhas) {
    const funcao = typeof l?.funcao === "string" ? l.funcao.trim() : "";
    if (!funcao || funcao.length > 60) return falha("Informe a função (até 60 caracteres)");
    if (pareceParado(funcao) && !antigas.has(funcao)) return falha(ERRO_FUNCAO_PARADO);
    if (!Number.isInteger(l.quantidade) || l.quantidade < 1 || l.quantidade > 999) {
      return falha("Quantidade deve ser um número inteiro entre 1 e 999");
    }
    limpas.push({ funcao, quantidade: l.quantidade });
  }
  return ok(limpas);
}

/** Efetivo que o cliente leu/salvou por último (checagem otimista); só formato, sem regras de negócio. */
export function validarEfetivoEsperado(linhas: LinhaEfetivo[]): Resultado<LinhaEfetivo[]> {
  if (!Array.isArray(linhas) || linhas.length > 200) return falha("Efetivo inválido");
  const limpas: LinhaEfetivo[] = [];
  for (const l of linhas) {
    if (typeof l?.funcao !== "string" || !Number.isInteger(l.quantidade)) return falha("Efetivo inválido");
    limpas.push({ funcao: l.funcao, quantidade: l.quantidade });
  }
  return ok(limpas);
}

export function validarHorario(dados: DadosHorario): Resultado {
  for (const h of [dados.hora_inicio_real, dados.hora_fim_real]) {
    if (h !== null && !horaValida(h)) return falha("Horário inválido");
  }
  return ok(undefined);
}

export type DadosOcorrencia = Omit<Ocorrencia, "created_at" | "responsavel_id" | "foto_path" | "avisado_em">;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const ehUuid = (x: unknown): x is string => typeof x === "string" && UUID.test(x);
const TIPOS_OCORRENCIA: readonly TipoOcorrencia[] = ["emprestimo", "saida", "parado"];
export const OBSERVACAO_PARADA_MAX = 500;

/** Posição de um horário em relação à janela: dentro, depois do fim ou antes do início (mesmo critério do HH). */
export function posicaoNaJanela(h: string, janela: Janela): "dentro" | "depois" | "antes" | null {
  const j0 = minutos(janela.inicio);
  const dur = horasEntre(janela.inicio, janela.fim);
  const m = minutos(h);
  if (j0 === null || dur === null || m === null) return null;
  const D = dur * 60;
  const r = (m - j0 + 1440) % 1440;
  if (r <= D) return "dentro";
  return r < D + (1440 - D) / 2 ? "depois" : "antes";
}

/** Fim de parada/empréstimo: depois do início, dentro da janela (ou depois do fim, com `aceitaAposFim`). */
export function validarFim(inicio: string, fim: string, janela: Janela | null, aceitaAposFim = false): Resultado<string> {
  if (!horaValida(fim)) return falha("Informe o horário");
  if (janela) {
    const j0 = minutos(janela.inicio);
    const pf = posicaoNaJanela(fim, janela);
    if (j0 !== null && pf !== null) {
      if (pf === "antes" || (pf === "depois" && !aceitaAposFim)) return falha(foraDoTurno(janela));
      const rel = (h: string) => (minutos(h)! - j0 + 1440) % 1440;
      if (rel(fim) <= rel(inicio)) return falha("O fim deve ser depois do início");
      return ok(fim);
    }
  }
  if (minutos(fim) === minutos(inicio)) return falha("O fim deve ser depois do início");
  return ok(fim);
}

const foraDoTurno = (j: Janela) => `Horário fora do turno (${j.inicio.slice(0, 5)}–${j.fim.slice(0, 5)})`;

/**
 * Ocorrência do efetivo (empréstimo, saída antes, parados). `janela` = horário do turno, quando conhecido.
 * `aceitaAposFim`: enquanto o fim real não foi preenchido, horários depois do fim previsto valem (equipe que esticou).
 */
export function validarOcorrencia(
  d: DadosOcorrencia,
  janela: Janela | null,
  opcoes: { aceitaAposFim?: boolean } = {},
): Resultado<DadosOcorrencia> {
  if (!d || !ehUuid(d.id) || !TIPOS_OCORRENCIA.includes(d.tipo)) return falha("Registro inválido");
  const funcao = typeof d.funcao === "string" ? d.funcao.trim() : "";
  if (!funcao || funcao.length > 80) return falha("Informe a função");
  if (!Number.isInteger(d.quantidade) || d.quantidade < 1 || d.quantidade > 999) {
    return falha("Quantidade deve ser um número inteiro entre 1 e 999");
  }
  if (!horaValida(d.hora_inicio)) return falha("Informe o horário");
  const fim = d.hora_fim ?? null;
  if (fim !== null && !horaValida(fim)) return falha("Informe o horário");
  const emprestimoId = d.emprestimo_id ?? null;
  if (emprestimoId !== null && (!ehUuid(emprestimoId) || d.tipo === "emprestimo")) return falha("Registro inválido");

  const obsBruta = typeof d.observacao === "string" ? d.observacao.trim() : null;
  const observacao = obsBruta ? obsBruta : null;
  const aguardando = d.aguardando_responsavel_id ?? null;
  if (d.tipo !== "parado" && (observacao !== null || aguardando !== null)) return falha("Registro inválido");
  const brutas = d.atividade_ids ?? [];
  if (!Array.isArray(brutas) || brutas.length > 50 || !brutas.every(ehUuid)) return falha("Registro inválido");
  const atividade_ids = [...new Set(brutas)];
  if (d.tipo !== "parado" && atividade_ids.length > 0) return falha("Registro inválido");

  let destino: string | null = null;
  let causa: Causa | null = null;
  if (d.tipo === "emprestimo") {
    if (!ehUuid(d.destino_responsavel_id)) return falha("Escolha a equipe que recebe");
    destino = d.destino_responsavel_id;
  } else if (d.tipo === "saida") {
    if (fim !== null) return falha("Registro inválido");
  } else {
    if (!causaValida(d.causa)) return falha("Informe a causa");
    causa = d.causa as Causa;
    if (observacao !== null && observacao.length > OBSERVACAO_PARADA_MAX) {
      return falha(`Observação: máximo de ${OBSERVACAO_PARADA_MAX} caracteres`);
    }
    if (aguardando !== null && (!ehUuid(aguardando) || causa !== "atividade_predecessora")) return falha("Registro inválido");
  }

  if (janela) {
    const pi = posicaoNaJanela(d.hora_inicio, janela);
    if (pi === "antes" || (pi === "depois" && !opcoes.aceitaAposFim)) return falha(foraDoTurno(janela));
  }
  if (fim !== null) {
    const f = validarFim(d.hora_inicio, fim, janela, opcoes.aceitaAposFim);
    if (!f.ok) return f;
  }

  return ok({
    id: d.id, tipo: d.tipo, funcao, quantidade: d.quantidade, hora_inicio: d.hora_inicio, hora_fim: fim,
    destino_responsavel_id: destino, emprestimo_id: emprestimoId, causa, observacao, aguardando_responsavel_id: aguardando,
    atividade_ids,
  });
}

/** Intervalo de refeição digitado ("" nos dois = sem intervalo). Diurno não atravessa a meia-noite. */
export function validarIntervalo(j: { inicio: string; fim: string } | null, periodo: Periodo): Resultado<Janela | null> {
  const inicio = j?.inicio?.trim() ?? "";
  const fim = j?.fim?.trim() ?? "";
  if (!inicio && !fim) return ok(null);
  if (!inicio || !fim) return falha("Informe início e fim do intervalo");
  if (!horaValida(inicio) || !horaValida(fim)) return falha("Horário inválido");
  const a = minutos(inicio)!;
  const b = minutos(fim)!;
  if (a === b || (periodo === "diurno" && b < a)) return falha("O fim do intervalo deve ser depois do início");
  return ok({ inicio, fim });
}

export const ERRO_CIDADE = "Escolha a cidade na lista";

/** Cidade escolhida na busca (nome + coordenadas válidas). */
export function validarCidade(c: unknown): Resultado<{ nome: string; latitude: number; longitude: number }> {
  const v = c as { nome?: unknown; latitude?: unknown; longitude?: unknown } | null;
  const nome = typeof v?.nome === "string" ? v.nome.trim() : "";
  const lat = Number(v?.latitude), lon = Number(v?.longitude);
  if (!nome || nome.length > 120 || typeof v?.latitude !== "number" || typeof v?.longitude !== "number") return falha(ERRO_CIDADE);
  if (!Number.isFinite(lat) || !Number.isFinite(lon) || lat < -90 || lat > 90 || lon < -180 || lon > 180) return falha(ERRO_CIDADE);
  return ok({ nome, latitude: lat, longitude: lon });
}
