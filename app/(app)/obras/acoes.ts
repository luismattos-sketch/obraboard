"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { falha, type Resultado } from "@/lib/db/resultado";
import { criarObra, errosObra } from "@/lib/db/obras";
import { encerrarObra, manterObraAtiva, reabrirObra } from "@/lib/db/conta";
import { apagarObraExemplo, gerarObraExemplo } from "@/lib/db/obraExemplo";
import { ERRO_CIDADE_SO_DIGITADA, validarCidade } from "@/lib/db/validacao";
import { criarClienteServidor } from "@/lib/supabase/servidor";

const texto = (f: FormData, k: string) => String(f.get(k) ?? "").trim();

export async function novaObra(_: Resultado<undefined> | null, form: FormData): Promise<Resultado<undefined>> {
  const base = { nome: texto(form, "nome"), cliente: texto(form, "cliente"), endereco: texto(form, "endereco") };
  const campos = errosObra(base);
  if (!base.nome) campos.nome = "Informe o nome da obra";
  // Cidade é opcional (só serve para o clima). Digitada sem escolher na lista: avisa, para não perder o que foi escrito.
  const lat = texto(form, "cidade_lat"), lon = texto(form, "cidade_lon");
  const escolhida = texto(form, "cidade_nome") !== "" || lat !== "" || lon !== "";
  const cidade = escolhida
    ? validarCidade({ nome: texto(form, "cidade_nome"), latitude: lat ? Number(lat) : undefined, longitude: lon ? Number(lon) : undefined })
    : null;
  if (cidade && !cidade.ok) campos.cidade = cidade.erro;
  else if (!escolhida && texto(form, "cidade_digitada")) campos.cidade = ERRO_CIDADE_SO_DIGITADA;
  const dados = { ...base, cidade: cidade?.ok ? cidade.dados : undefined };
  if (Object.keys(campos).length > 0) return falha("Revise os campos.", campos);

  const supabase = await criarClienteServidor();
  const r = await criarObra(supabase, dados);
  if (!r.ok) return falha(r.erro, r.campos);
  // O menu lateral (no layout) lista as obras: recarrega para a nova aparecer.
  revalidatePath("/obras", "layout");
  redirect(`/obras/${r.dados.id}`);
}

// 7.1 Situação da conta: encerrar / reabrir / manter ativa.
async function situacaoObra(f: typeof encerrarObra, obraId: string): Promise<Resultado<undefined>> {
  const r = await f(await criarClienteServidor(), obraId);
  if (r.ok) revalidatePath("/obras", "layout");
  return r;
}
export const encerrarObraAcao = async (obraId: string) => situacaoObra(encerrarObra, obraId);
export const reabrirObraAcao = async (obraId: string) => situacaoObra(reabrirObra, obraId);
export const manterObraAtivaAcao = async (obraId: string) => situacaoObra(manterObraAtiva, obraId);

// 7.4 Obra de exemplo: gerada na primeira entrada em /obras; apagar leva de volta à lista.
export async function gerarExemploAcao(): Promise<Resultado<{ obraId: string } | null>> {
  const r = await gerarObraExemplo(await criarClienteServidor());
  revalidatePath("/obras", "layout");
  return r;
}

export async function apagarExemploAcao(obraId: string): Promise<Resultado<undefined>> {
  const r = await apagarObraExemplo(await criarClienteServidor(), obraId);
  if (!r.ok) return r;
  revalidatePath("/obras", "layout");
  redirect("/obras");
}
