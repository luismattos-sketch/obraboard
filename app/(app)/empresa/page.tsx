import Link from "next/link";
import { Aviso } from "@/components/ui/Aviso";
import { Cartao } from "@/components/ui/Cartao";
import { obterNomeEmpresa } from "@/lib/db/empresas";
import { logoDaPagina } from "@/lib/db/logoEmpresa";
import { criarClienteServidor } from "@/lib/supabase/servidor";
import { LogoEmpresa } from "./LogoEmpresa";
import { NomeEmpresa } from "./NomeEmpresa";
import { RecomecarDoZero } from "./RecomecarDoZero";

export default async function EmpresaPage() {
  const supabase = await criarClienteServidor();
  const [nome, logo] = await Promise.all([obterNomeEmpresa(supabase), logoDaPagina(supabase)]);
  return (
    <div className="flex min-w-0 max-w-xl flex-col gap-4">
      <h1 className="text-titulo font-semibold text-primaria">Minha empresa</h1>
      {nome === null ? (
        <Aviso tom="perigo">Não foi possível carregar a empresa. Tente novamente.</Aviso>
      ) : (
        <>
          <Cartao className="flex flex-col gap-4">
            <NomeEmpresa inicial={nome} />
            {logo && <LogoEmpresa url={logo.url} liberado={logo.liberado} dono={logo.dono} />}
          </Cartao>
          <Cartao className="flex items-center justify-between gap-3">
            <span className="font-semibold text-primaria">Assinatura do Frentia</span>
            <Link href="/empresa/assinatura" className="font-semibold text-operacional underline">Ver assinatura</Link>
          </Cartao>
          <Cartao id="recomecar" className="border-perigo/40">
            <RecomecarDoZero />
          </Cartao>
        </>
      )}
    </div>
  );
}
