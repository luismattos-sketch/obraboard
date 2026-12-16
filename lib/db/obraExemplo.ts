import "server-only";
import { randomUUID } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import {
  ATIVIDADES_EXEMPLO, CAUSA_EXEMPLO, OBRA_EXEMPLO, planoExemplo, realizadoExemplo, RESPONSAVEIS_EXEMPLO,
  type NomeResponsavelExemplo,
} from "@/lib/dominio/obraExemplo";
import { hojeSaoPaulo } from "@/lib/dominio/entrada";
import { somarDias } from "@/lib/dominio/programacao";
import { statusAtividade } from "@/lib/dominio/calculos";
import type { Causa } from "@/lib/dominio/tipos";
import { criarClienteAdmin } from "@/lib/supabase/admin";
import { importarCronograma, listarItensCronograma } from "./cronograma";
import { removerFotosAbaixo } from "./empresas";
import { salvarEfetivoPlanejador, salvarExecucaoPlanejador, salvarHorarioPlanejador } from "./execucao";
import { criarOcorrenciaPlanejador } from "./ocorrencias";
import { criarProblema } from "./problemas";
import { criarRascunho, encerrarSemana, obterSemana, programarSemana, salvarAtividadeProgramada, trazerDaProgramacao } from "./programacao";
import { salvarRestricao } from "./restricoes";
import { falha, ok, type Resultado } from "./resultado";
import { aplicarAcao, criarTurno } from "./turnos";

// 7.4 Gerador da obra de exemplo: monta a obra pelas mesmas funções das telas (PPC, HH e RDO saem das regras reais).

export type EtapaExemplo = "responsaveis" | "semanas" | "turnos" | "lookahead" | "problemas";
type Opcoes = { hoje?: string; falharEm?: EtapaExemplo };

class FalhaEtapa extends Error {}

function exigir<T>(r: Resultado<T>, onde: string): T {
  if (!r.ok) throw new FalhaEtapa(`${onde}: ${r.erro}`);
  return r.dados;
}

async function empresaDoDono(c: SupabaseClient): Promise<string | null> {
  const { data: auth } = await c.auth.getUser();
  if (!auth.user) return null;
  const { data } = await c.from("membros").select("empresa_id").eq("user_id", auth.user.id).eq("papel", "dono").limit(1);
  return (data?.[0]?.empresa_id as string | undefined) ?? null;
}

/**
 * Cria a obra de exemplo uma única vez por empresa (marca `exemplo_gerado_em` antes de montar).
 * `ok(null)` = nada a fazer. Falha no meio apaga a obra parcial; a empresa não tenta de novo.
 */
export async function gerarObraExemplo(c: SupabaseClient, opcoes: Opcoes = {}): Promise<Resultado<{ obraId: string } | null>> {
  const empresaId = await empresaDoDono(c);
  if (!empresaId) return ok(null);
  const admin = criarClienteAdmin();
  const { data: marcada, error: em } = await admin
    .from("empresas")
    .update({ exemplo_gerado_em: new Date().toISOString() })
    .eq("id", empresaId)
    .is("exemplo_gerado_em", null)
    .select("id");
  if (em) {
    console.error("gerarObraExemplo (marcar):", em.message);
    return falha("Não foi possível preparar a obra de exemplo.");
  }
  if (!marcada?.length) return ok(null);

  const { data: obra, error: eo } = await admin
    .from("obras")
    .insert({ empresa_id: empresaId, ...OBRA_EXEMPLO, exemplo: true })
    .select("id")
    .single();
  if (eo || !obra) {
    console.error("gerarObraExemplo (obra):", eo?.message);
    return falha("Não foi possível preparar a obra de exemplo.");
  }
  const obraId = obra.id as string;
  try {
    await montar(c, obraId, opcoes.hoje ?? hojeSaoPaulo(new Date()), opcoes.falharEm);
    return ok({ obraId });
  } catch (e) {
    console.error("gerarObraExemplo:", e instanceof Error ? e.message : e);
    const { error } = await admin.from("obras").delete().eq("id", obraId);
    if (error) console.error("gerarObraExemplo (apagar parcial):", error.message);
    return falha("Não foi possível preparar a obra de exemplo.");
  }
}

async function montar(c: SupabaseClient, obraId: string, hoje: string, falharEm?: EtapaExemplo) {
  const etapa = (nome: EtapaExemplo) => {
    if (falharEm === nome) throw new FalhaEtapa(`falha simulada em ${nome}`);
  };

  etapa("responsaveis");
  const resp = {} as Record<NomeResponsavelExemplo, string>;
  for (const nome of RESPONSAVEIS_EXEMPLO) {
    const { data, error } = await c.from("responsaveis").insert({ obra_id: obraId, nome }).select("id").single();
    if (error || !data) throw new FalhaEtapa(`responsável: ${error?.message}`);
    resp[nome] = data.id as string;
  }

  const plano = planoExemplo(hoje);
  /** Id e meta de cada atividade programada, por semana (índice = posição em ATIVIDADES_EXEMPLO). */
  const programadas: { id: string; meta: number }[][] = [];
  for (const [w, sem] of plano.semanas.entries()) {
    const semanaIdx = w as 0 | 1 | 2;
    etapa("semanas");
    const semana = exigir(await criarRascunho(c, obraId, sem.inicio), "rascunho");
    const desta: { id: string; meta: number }[] = [];
    for (const [i, a] of ATIVIDADES_EXEMPLO.entries()) {
      // Semana atual: o que ficou para trás na anterior vem trazido com o saldo (item 1.6).
      const anterior = semanaIdx === 2 ? programadas[1][i] : undefined;
      const feitoAntes = anterior ? plano.semanas[1].turnos.reduce((s, _t, d) => s + realizadoExemplo(1, i, d, anterior.meta), 0) : 0;
      const saldo = anterior ? Math.round((anterior.meta - feitoAntes) * 10) / 10 : 0;
      const trazida = anterior && saldo > 0 ? { trazida_de: anterior.id, saldo_trazido: saldo } : {};
      const meta = anterior && saldo > 0 ? saldo : a.meta;
      const { id } = exigir(
        await salvarAtividadeProgramada(c, semana.id, {
          descricao: a.descricao, local: a.local, unidade: a.unidade, meta, dias: sem.dias, periodo: "diurno",
          responsavel_id: resp[a.responsavel], equipe: a.equipe, ...trazida,
        }),
        `atividade ${a.descricao}`,
      );
      desta.push({ id, meta });
    }
    programadas.push(desta);
    exigir(await programarSemana(c, semana.id), "programar");

    const causas: Record<string, Causa> = {};
    for (const [d, t] of sem.turnos.entries()) {
      etapa("turnos");
      const turno = exigir(
        await criarTurno(c, { obra_id: obraId, data: t.data, periodo: "diurno", hora_inicio_prevista: "07:00", hora_fim_prevista: "17:00" }),
        `turno ${t.data}`,
      );
      exigir(await trazerDaProgramacao(c, turno.id), `trazer ${t.data}`);
      await preencherEfetivo(c, turno.id, resp);
      exigir(await aplicarAcao(c, turno.id, "liberar"), `liberar ${t.data}`);
      if (!t.fechar) continue;

      const { data: ativs, error } = await c.from("atividades").select("id, qtd_planejada, programacao_atividade_id").eq("turno_id", turno.id);
      if (error) throw new FalhaEtapa(`atividades ${t.data}: ${error.message}`);
      for (const at of ativs ?? []) {
        const i = desta.findIndex((p) => p.id === at.programacao_atividade_id);
        if (i < 0) continue;
        const qtd = realizadoExemplo(semanaIdx, i, d, desta[i].meta, sem.dias.length);
        const concluida = statusAtividade(Number(at.qtd_planejada), qtd) === "concluida";
        exigir(
          await salvarExecucaoPlanejador(c, turno.id, at.id as string, { qtd_realizada: qtd, causa: concluida ? null : CAUSA_EXEMPLO, observacao: null },
            { qtd_realizada: null, causa: null, observacao: null }),
          `execução ${t.data}`,
        );
      }
      // Semana passada, quarta-feira: pintores parados 1h30 esperando tinta.
      if (semanaIdx === 1 && d === 2) {
        exigir(
          await criarOcorrenciaPlanejador(c, turno.id, resp["João Lima"], {
            id: randomUUID(), tipo: "parado", funcao: "Pintor", quantidade: 2, hora_inicio: "09:30", hora_fim: "11:00",
            destino_responsavel_id: null, emprestimo_id: null, causa: "material", observacao: "Tinta epóxi não chegou",
          }),
          "parada",
        );
      }
      exigir(await salvarHorarioPlanejador(c, turno.id, { hora_inicio_real: "07:00", hora_fim_real: "17:00" }), `horário ${t.data}`);
      exigir(await aplicarAcao(c, turno.id, "fechar"), `fechar ${t.data}`);
    }

    if (semanaIdx < 2) {
      for (const [i, p] of desta.entries()) {
        const feito = sem.turnos.reduce((s, _t, d) => s + realizadoExemplo(semanaIdx, i, d, p.meta), 0);
        if (feito < p.meta) causas[p.id] = CAUSA_EXEMPLO;
      }
      const atual = await obterSemana(c, obraId, sem.inicio);
      if (!atual) throw new FalhaEtapa("semana sumiu");
      exigir(await encerrarSemana(c, atual, causas), `encerrar ${sem.inicio}`);
    }
  }

  etapa("lookahead");
  const prox = somarDias(plano.semanas[2].inicio, 7);
  exigir(
    await importarCronograma(c, obraId, "cronograma-montagem.xlsx", { codigo: 0, descricao: 1, inicio: 2, fim: 3 }, [
      { codigo: "3.1.1", descricao: "Montar tubulação da linha 3 — trecho A", inicio: somarDias(prox, 1), fim: somarDias(prox, 4), local: "Pipe rack 2", unidade: "m", quantidade: 180 },
      { codigo: "3.1.2", descricao: "Teste hidrostático da linha 3", inicio: somarDias(prox, 9), fim: somarDias(prox, 10), local: "Pipe rack 2", unidade: null, quantidade: null },
      { codigo: "3.2.1", descricao: "Montar suportes da linha 5", inicio: somarDias(prox, 7), fim: somarDias(prox, 18), local: "Pipe rack 3", unidade: "un", quantidade: 40 },
    ]),
    "cronograma",
  );
  const tubo = (await listarItensCronograma(c, obraId)).find((i) => i.codigo === "3.1.1");
  if (!tubo) throw new FalhaEtapa("item 3.1.1 não encontrado");
  for (const r of [
    { tipo: "liberacao_area", descricao: "PT da linha 3 não emitida", responsavel: "Marcos (fiscal do cliente)", prazo: somarDias(hoje, -2) },
    { tipo: "material", descricao: "Flanges de 6\" do cliente", responsavel: "Almoxarifado do cliente", prazo: null },
  ]) {
    exigir(await salvarRestricao(c, tubo.id, r), "restrição");
  }

  etapa("problemas");
  exigir(
    await criarProblema(c, obraId, {
      tipo: "problema", descricao: "Andaime da linha 3 sem liberação da segurança",
      acao: "Pedir vistoria ao técnico de segurança", responsavel: "Ana Souza", prazo: somarDias(hoje, 1),
    }),
    "problema",
  );
}

/** Efetivo de cada responsável = soma das equipes das atividades dele no turno. */
async function preencherEfetivo(c: SupabaseClient, turnoId: string, resp: Record<NomeResponsavelExemplo, string>) {
  for (const nome of RESPONSAVEIS_EXEMPLO) {
    const porFuncao = new Map<string, number>();
    for (const a of ATIVIDADES_EXEMPLO.filter((x) => x.responsavel === nome)) {
      for (const e of a.equipe) porFuncao.set(e.funcao, (porFuncao.get(e.funcao) ?? 0) + e.quantidade);
    }
    const { data: atual, error } = await c.from("efetivo").select("funcao, quantidade").eq("turno_id", turnoId).eq("responsavel_id", resp[nome]);
    if (error) throw new FalhaEtapa(`efetivo: ${error.message}`);
    const esperado = (atual ?? []).map((l) => ({ funcao: l.funcao as string, quantidade: Number(l.quantidade) }));
    const linhas = [...porFuncao].map(([funcao, quantidade]) => ({ funcao, quantidade }));
    exigir(await salvarEfetivoPlanejador(c, turnoId, resp[nome], linhas, esperado), `efetivo ${nome}`);
  }
}

/** "Apagar obra de exemplo": só apaga obra da empresa do usuário marcada como exemplo. */
export async function apagarObraExemplo(c: SupabaseClient, obraId: string): Promise<Resultado> {
  const { data, error } = await c.from("obras").select("id, empresa_id").eq("id", obraId).eq("exemplo", true).maybeSingle();
  if (error && error.code !== "22P02") {
    console.error("apagarObraExemplo:", error.message);
    return falha("Não foi possível apagar a obra de exemplo.");
  }
  if (!data) return falha("Obra de exemplo não encontrada.");
  const admin = criarClienteAdmin();
  const { error: ed } = await admin.from("obras").delete().eq("id", obraId).eq("exemplo", true);
  if (ed) {
    console.error("apagarObraExemplo (apagar):", ed.message);
    return falha("Não foi possível apagar a obra de exemplo.");
  }
  await removerFotosAbaixo(admin, `${data.empresa_id}/${obraId}`);
  return ok(undefined);
}
