import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { situacaoConta, type DadosConta } from "@/lib/dominio/conta";
import { ERRO_LOGO_CONTA, ERRO_LOGO_REDUZIR, formatoLogo, logoLiberado, validarLogoEnviado, type LogoPdf } from "@/lib/dominio/logo";
import { logoDesenha } from "@/lib/rdo/logoDesenha";
import { criarClienteAdmin } from "@/lib/supabase/admin";
import { empresaDoDono } from "./empresas";
import { falha, ok, type Resultado } from "./resultado";

/**
 * 7.3 Logo da empresa no bucket privado "logos" (<empresa>/logo-<instante>.<png|jpg>). Envio e leitura
 * só pelo servidor (service role); o dono é conferido com o cliente dele. Caminho em empresas.logo_caminho.
 */

const BUCKET = "logos";
const ERRO_GENERICO = "Não foi possível salvar o logo. Tente novamente.";
const VALIDADE_URL_S = 3600;
const CAMPOS = "id, logo_caminho, teste_ate, assinatura_obras, assinatura_ate, cortesia";

type LinhaEmpresa = DadosConta & { id: string; logo_caminho: string | null };

async function linhaEmpresa(c: SupabaseClient, empresaId?: string): Promise<LinhaEmpresa | null> {
  let q = c.from("empresas").select(CAMPOS);
  if (empresaId) q = q.eq("id", empresaId);
  const { data, error } = await q.limit(1);
  if (error) {
    console.error("logoEmpresa (empresa):", error.message);
    return null;
  }
  return (data?.[0] as LinhaEmpresa | undefined) ?? null;
}

const liberado = (e: LinhaEmpresa) => logoLiberado(situacaoConta(e, new Date()).estado);

async function removerArquivo(caminho: string | null): Promise<void> {
  if (!caminho) return;
  const { error } = await criarClienteAdmin().storage.from(BUCKET).remove([caminho]);
  if (error) console.error("logoEmpresa (remover):", error.message);
}

/** Troca o logo (o aparelho já mandou reduzido). O arquivo antigo sai depois que o novo está gravado. */
export async function enviarLogoEmpresa(c: SupabaseClient, form: FormData): Promise<Resultado> {
  const dono = await empresaDoDono(c, "Só o dono da empresa pode trocar o logo.");
  if (!dono.ok) return dono;
  const admin = criarClienteAdmin();
  const emp = await linhaEmpresa(admin, dono.dados);
  if (!emp) return falha(ERRO_GENERICO);
  if (!liberado(emp)) return falha(ERRO_LOGO_CONTA);

  const arquivo = form.get("logo");
  if (!(arquivo instanceof File)) return falha(ERRO_LOGO_REDUZIR);
  const bytes = new Uint8Array(await arquivo.arrayBuffer());
  const v = validarLogoEnviado(bytes);
  if (!v.ok) return v;
  if (!(await logoDesenha({ data: Buffer.from(bytes), format: v.dados }))) return falha(ERRO_LOGO_REDUZIR);

  const caminho = `${dono.dados}/logo-${Date.now()}.${v.dados}`;
  const up = await admin.storage.from(BUCKET).upload(caminho, bytes, { contentType: v.dados === "png" ? "image/png" : "image/jpeg" });
  if (up.error) {
    console.error("enviarLogoEmpresa (upload):", up.error.message);
    return falha(ERRO_GENERICO);
  }
  const { error } = await admin.from("empresas").update({ logo_caminho: caminho }).eq("id", dono.dados);
  if (error) {
    console.error("enviarLogoEmpresa (gravar):", error.message);
    await removerArquivo(caminho);
    return falha(ERRO_GENERICO);
  }
  if (emp.logo_caminho !== caminho) await removerArquivo(emp.logo_caminho);
  return ok(undefined);
}

/** Volta ao logo do Frentia. */
export async function removerLogoEmpresa(c: SupabaseClient): Promise<Resultado> {
  const dono = await empresaDoDono(c, "Só o dono da empresa pode tirar o logo.");
  if (!dono.ok) return dono;
  const admin = criarClienteAdmin();
  const emp = await linhaEmpresa(admin, dono.dados);
  if (!emp) return falha("Não foi possível tirar o logo. Tente novamente.");
  const { error } = await admin.from("empresas").update({ logo_caminho: null }).eq("id", dono.dados);
  if (error) {
    console.error("removerLogoEmpresa:", error.message);
    return falha("Não foi possível tirar o logo. Tente novamente.");
  }
  await removerArquivo(emp.logo_caminho);
  return ok(undefined);
}

/**
 * Logo para os PDFs da empresa do usuário (a RLS só devolve a dele). Sem logo, conta só para consulta
 * ou qualquer falha = null: o PDF sai com o logo do Frentia.
 */
export async function obterLogoEmpresa(c: SupabaseClient): Promise<LogoPdf | null> {
  try {
    const emp = await linhaEmpresa(c);
    if (!emp?.logo_caminho || !liberado(emp)) return null;
    const { data, error } = await criarClienteAdmin().storage.from(BUCKET).download(emp.logo_caminho);
    if (error || !data) {
      if (error) console.error("obterLogoEmpresa (download):", error.message);
      return null;
    }
    const bytes = Buffer.from(await data.arrayBuffer());
    const format = formatoLogo(bytes);
    return format ? { data: bytes, format } : null;
  } catch (e) {
    console.error("obterLogoEmpresa:", e instanceof Error ? e.message : e);
    return null;
  }
}

export type LogoDaPagina = { url: string | null; liberado: boolean; dono: boolean };

/** Para "Minha empresa": prévia do logo atual (URL assinada curta) e se a conta pode usá-lo. */
export async function logoDaPagina(c: SupabaseClient): Promise<LogoDaPagina | null> {
  const emp = await linhaEmpresa(c);
  if (!emp) return null;
  const dono = await empresaDoDono(c, "").then((r) => r.ok).catch(() => false);
  let url: string | null = null;
  if (emp.logo_caminho) {
    const { data, error } = await criarClienteAdmin().storage.from(BUCKET).createSignedUrl(emp.logo_caminho, VALIDADE_URL_S);
    if (error) console.error("logoDaPagina:", error.message);
    url = data?.signedUrl ?? null;
  }
  return { url, liberado: liberado(emp), dono };
}
