import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { apagarTodasAsObras } from "@/lib/db/empresas";
import { criarClienteAdmin } from "@/lib/supabase/admin";
import { criarUsuarioTeste, ligado, removerUsuarioTeste, type UsuarioTeste } from "./ajuda";

// JPEG mínimo (só o cabeçalho serve para o bucket, que confere o tipo declarado).
const JPEG = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 0x10, 0x4a, 0x46, 0x49, 0x46, 0, 1, 0xff, 0xd9]);

describe.skipIf(!ligado)("apagar todas as obras", () => {
  let a: UsuarioTeste;
  let b: UsuarioTeste;
  let obraB: string;

  const novaObra = async (u: UsuarioTeste, nome: string) => {
    const { data, error } = await u.cliente.from("obras").insert({ empresa_id: u.empresaId, nome }).select("id").single();
    expect(error).toBeNull();
    return data!.id as string;
  };

  beforeAll(async () => {
    a = await criarUsuarioTeste();
    b = await criarUsuarioTeste();
    obraB = await novaObra(b, "Obra de B");
  });
  afterAll(async () => {
    if (a) await removerUsuarioTeste(a.userId);
    if (b) await removerUsuarioTeste(b.userId);
  });

  it("sem a palavra APAGAR não apaga nada", async () => {
    const obra = await novaObra(a, "Fica");
    const r = await apagarTodasAsObras(a.cliente, "sim");
    expect(r).toEqual({ ok: false, erro: "Digite APAGAR para confirmar." });
    const { data } = await criarClienteAdmin().from("obras").select("id").eq("id", obra);
    expect(data).toHaveLength(1);
  });

  it("apaga as obras (com turno fechado) e as fotos; a empresa e a outra empresa ficam", async () => {
    const admin = criarClienteAdmin();
    const obra = await novaObra(a, "Sai");
    const t = await a.cliente.from("turnos").insert({ obra_id: obra, data: "2026-11-10", periodo: "diurno" }).select("id").single();
    expect(t.error).toBeNull();
    expect((await admin.from("turnos").update({ status: "fechado" }).eq("id", t.data!.id)).error).toBeNull();
    const caminho = `${a.empresaId}/${obra}/${t.data!.id}/teste.jpg`;
    expect((await admin.storage.from("paradas").upload(caminho, JPEG, { contentType: "image/jpeg" })).error).toBeNull();
    const fotoB = `${b.empresaId}/${obraB}/x/teste.jpg`;
    expect((await admin.storage.from("paradas").upload(fotoB, JPEG, { contentType: "image/jpeg" })).error).toBeNull();

    const r = await apagarTodasAsObras(a.cliente, " apagar ");
    expect(r).toEqual({ ok: true, dados: { apagadas: 2 } });

    expect((await admin.from("obras").select("id").eq("empresa_id", a.empresaId)).data).toEqual([]);
    expect((await admin.from("turnos").select("id").eq("obra_id", obra)).data).toEqual([]);
    expect((await admin.from("empresas").select("id").eq("id", a.empresaId)).data).toHaveLength(1);
    expect((await admin.storage.from("paradas").list(`${a.empresaId}/${obra}/${t.data!.id}`)).data).toEqual([]);
    expect((await admin.from("obras").select("id").eq("id", obraB)).data).toHaveLength(1);
    expect((await admin.storage.from("paradas").list(`${b.empresaId}/${obraB}/x`)).data).toHaveLength(1);
    await admin.storage.from("paradas").remove([fotoB]);
  }, 30_000);
});
