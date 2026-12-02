import { BotaoAjuda } from "@/components/ajuda/BotaoAjuda";
import Link from "next/link";
import { Cartao } from "@/components/ui/Cartao";
import { classesBotao } from "@/components/ui/Botao";
import { Selo } from "@/components/ui/Selo";
import { obterSituacaoConta } from "@/lib/db/conta";
import { listarObras } from "@/lib/db/obras";
import { criarClienteServidor } from "@/lib/supabase/servidor";
import { AcoesSituacaoObra } from "./AcoesSituacaoObra";

export default async function ObrasPage() {
  const supabase = await criarClienteServidor();
  const [obras, conta] = await Promise.all([listarObras(supabase), obterSituacaoConta(supabase)]);

  if (obras.length === 0) {
    return (
      <Cartao className="mx-auto flex w-full max-w-lg flex-col items-start gap-3">
        <div className="flex items-start justify-between gap-2">
          <h1 className="text-titulo font-semibold text-primaria">Cadastre sua primeira obra</h1>
          <BotaoAjuda tela="obras" />
        </div>
        <p className="text-texto-suave">Crie a obra para começar a planejar as frentes de trabalho.</p>
        <Link href="/obras/nova" className={classesBotao()}>Nova obra</Link>
      </Cartao>
    );
  }

  const situacao = new Map(conta?.obras.map((o) => [o.id, o]) ?? []);

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-start justify-between gap-2">
        <h1 className="text-titulo font-semibold text-primaria">Obras</h1>
        <BotaoAjuda tela="obras" />
      </div>
      <ul className="grid gap-3 sm:grid-cols-2">
        {obras.map((o) => {
          const s = situacao.get(o.id);
          return (
            <li key={o.id}>
              <Cartao>
                <div className="flex items-start justify-between gap-2">
                  <Link href={`/obras/${o.id}`} className="rounded-botao focus-visible:outline-2 focus-visible:outline-operacional">
                    <h2 className="text-lg font-semibold text-primaria underline-offset-2 hover:underline">{o.nome}</h2>
                  </Link>
                  {s && (
                    <Selo tom={s.encerrada ? "neutro" : s.ativa ? "sucesso" : "alerta"}>
                      {s.encerrada ? "Encerrada" : s.ativa ? "Ativa" : "Pausada"}
                    </Selo>
                  )}
                </div>
                {o.cliente && <p className="text-sm text-texto-suave">{o.cliente}</p>}
                {s && <AcoesSituacaoObra obra={s} />}
              </Cartao>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
