import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import type { ReactNode } from "react";
import { MenuLateral } from "@/components/navegacao/MenuLateral";
import { FaixaConta } from "@/components/conta/FaixaConta";
import { Assistente } from "@/components/assistente/Assistente";
import { COOKIE_ASSISTENTE, lerEstadoAssistente } from "@/lib/dominio/assistente";
import { obterSituacaoConta } from "@/lib/db/conta";
import { ehAdmin } from "@/lib/dominio/admin";
import { listarObras, obrasComSemanaEncerrada } from "@/lib/db/obras";
import { COOKIE_MENU, menuRecolhido } from "@/lib/dominio/navegacao";
import { criarClienteServidor } from "@/lib/supabase/servidor";

export default async function LayoutApp({ children }: { children: ReactNode }) {
  const supabase = await criarClienteServidor();
  const { data } = await supabase.auth.getUser();
  const user = data.user;
  if (!user) redirect("/login");
  const nome = (user.user_metadata?.nome as string | undefined) || user.email || "";

  const [obras, cookieStore, conta, comSemana] = await Promise.all([
    listarObras(supabase), cookies(), obterSituacaoConta(supabase),
    // Se falhar, o menu mostra todas as etapas (como antes).
    obrasComSemanaEncerrada(supabase).catch(() => null),
  ]);

  return (
    <MenuLateral
      obras={obras.map((o) => ({ id: o.id, nome: o.nome, completa: !comSemana || o.exemplo || comSemana.has(o.id) }))}
      nome={nome}
      admin={ehAdmin(user.email, process.env.ADMIN_EMAILS)}
      recolhidoInicial={menuRecolhido(cookieStore.get(COOKIE_MENU)?.value)}
    >
      <FaixaConta situacao={conta} />
      {children}
      <Assistente inicial={lerEstadoAssistente(cookieStore.get(COOKIE_ASSISTENTE)?.value)} />
    </MenuLateral>
  );
}
