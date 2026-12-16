import { afterEach, describe, expect, it } from "vitest";
import { apagarObraExemplo, gerarObraExemplo } from "@/lib/db/obraExemplo";
import { aderenciaDaObra } from "@/lib/db/turnos";
import { criarClienteAdmin } from "@/lib/supabase/admin";
import { criarUsuarioTeste, ligado, removerUsuarioTeste, type UsuarioTeste } from "./ajuda";

const LONGO = { timeout: 240_000 };

describe.skipIf(!ligado)("gerador da obra de exemplo (7.4)", () => {
  const admin = () => criarClienteAdmin();
  const usuarios: UsuarioTeste[] = [];
  afterEach(async () => {
    for (const x of usuarios.splice(0)) await removerUsuarioTeste(x.userId);
  });
  const conta = async () => {
    const x = await criarUsuarioTeste({ cortesia: false, exemplo: true });
    usuarios.push(x);
    return x;
  };
  const obras = async (x: UsuarioTeste) =>
    (await admin().from("obras").select("id, exemplo").eq("empresa_id", x.empresaId)).data ?? [];

  it("gera uma obra de exemplo completa", LONGO, async () => {
    const x = await conta();
    const r = await gerarObraExemplo(x.cliente, { hoje: "2026-12-16" });
    expect(r.ok && r.dados).toBeTruthy();
    const obraId = (r.ok && r.dados?.obraId) as string;
    expect(await obras(x)).toEqual([{ id: obraId, exemplo: true }]);

    const semanas = (await admin().from("semanas").select("inicio, status").eq("obra_id", obraId).order("inicio")).data!;
    expect(semanas).toEqual([
      { inicio: "2026-11-30", status: "encerrada" },
      { inicio: "2026-12-07", status: "encerrada" },
      { inicio: "2026-12-14", status: "programada" },
    ]);
    const hoje = (await admin().from("turnos").select("id, status").eq("obra_id", obraId).eq("data", "2026-12-16")).data!;
    expect(hoje).toHaveLength(1);
    expect(hoje[0].status).toBe("em_campo");
    const lancadas = (await admin().from("atividades").select("id").eq("turno_id", hoje[0].id).not("qtd_realizada", "is", null)).data!;
    expect(lancadas).toHaveLength(0);
    const fechados = (await admin().from("turnos").select("id").eq("obra_id", obraId).eq("status", "fechado")).data!;
    expect(fechados).toHaveLength(12);

    expect((await aderenciaDaObra(x.cliente, obraId)).total).toBeGreaterThan(0);
    const rdos = (await admin().from("rdo_versoes").select("id").eq("obra_id", obraId)).data!;
    expect(rdos.length).toBeGreaterThanOrEqual(12);
    const itens = (await admin().from("cronograma_itens").select("id").eq("obra_id", obraId)).data!;
    const restricoes = (await admin().from("restricoes").select("id").in("cronograma_item_id", itens.map((i) => i.id))).data!;
    expect(restricoes).toHaveLength(2);
    const problemas = (await admin().from("problemas_quadro").select("id").eq("obra_id", obraId)).data!;
    expect(problemas).toHaveLength(1);
    const paradas = (await admin().from("efetivo_ocorrencias").select("id, turnos!inner(obra_id)").eq("turnos.obra_id", obraId)).data!;
    expect(paradas).toHaveLength(1);
  });

  it("segunda-feira gera sem erro", LONGO, async () => {
    const x = await conta();
    const r = await gerarObraExemplo(x.cliente, { hoje: "2026-12-14" });
    expect(r.ok).toBe(true);
  });

  it("domingo gera sem erro", LONGO, async () => {
    const x = await conta();
    const r = await gerarObraExemplo(x.cliente, { hoje: "2026-12-20" });
    expect(r.ok).toBe(true);
    const obraId = (r.ok && r.dados?.obraId) as string;
    const hoje = (await admin().from("turnos").select("status").eq("obra_id", obraId).eq("data", "2026-12-20")).data!;
    expect(hoje).toEqual([{ status: "em_campo" }]);
  });

  it("segunda chamada não gera de novo", LONGO, async () => {
    const x = await conta();
    await gerarObraExemplo(x.cliente, { hoje: "2026-12-16", falharEm: "turnos" });
    const r = await gerarObraExemplo(x.cliente, { hoje: "2026-12-16" });
    expect(r).toEqual({ ok: true, dados: null });
  });

  it("chamadas em paralelo geram uma só", LONGO, async () => {
    const x = await conta();
    const rs = await Promise.all([gerarObraExemplo(x.cliente, { hoje: "2026-12-16" }), gerarObraExemplo(x.cliente, { hoje: "2026-12-16" })]);
    expect(rs.filter((r) => r.ok && r.dados !== null)).toHaveLength(1);
    expect(await obras(x)).toHaveLength(1);
  });

  it("falha no meio apaga a obra parcial e não tenta de novo", LONGO, async () => {
    const x = await conta();
    const r = await gerarObraExemplo(x.cliente, { hoje: "2026-12-16", falharEm: "lookahead" });
    expect(r.ok).toBe(false);
    expect(await obras(x)).toHaveLength(0);
    const e = await admin().from("empresas").select("exemplo_gerado_em").eq("id", x.empresaId).single();
    expect(e.data!.exemplo_gerado_em).not.toBeNull();
    expect(await gerarObraExemplo(x.cliente, { hoje: "2026-12-16" })).toEqual({ ok: true, dados: null });
  });

  it("apagar só a obra de exemplo", LONGO, async () => {
    const x = await conta();
    const comum = (await x.cliente.from("obras").insert({ empresa_id: x.empresaId, nome: "Real" }).select("id").single()).data!.id as string;
    expect((await apagarObraExemplo(x.cliente, comum)).ok).toBe(false);
    const ex = (await admin().from("obras").insert({ empresa_id: x.empresaId, nome: "Ex", exemplo: true }).select("id").single()).data!.id as string;
    expect((await apagarObraExemplo(x.cliente, ex)).ok).toBe(true);
    expect(await obras(x)).toEqual([{ id: comum, exemplo: false }]);
  });

  it("outro usuário não apaga a obra de exemplo alheia", LONGO, async () => {
    const x = await conta();
    const y = await conta();
    const ex = (await admin().from("obras").insert({ empresa_id: x.empresaId, nome: "Ex", exemplo: true }).select("id").single()).data!.id as string;
    expect((await apagarObraExemplo(y.cliente, ex)).ok).toBe(false);
    expect(await obras(x)).toHaveLength(1);
  });
});
