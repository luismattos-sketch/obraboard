import { classesBotao } from "@/components/ui/Botao";
import { BotaoAjuda } from "@/components/ajuda/BotaoAjuda";
import Link from "next/link";
import { notFound } from "next/navigation";
import { BaixarLote } from "@/components/rdo/BaixarLote";
import { FiltrosRdo } from "@/components/rdo/FiltrosRdo";
import { ListaRdos } from "@/components/rdo/ListaRdos";
import { RelatorioObra } from "@/components/rdo/RelatorioObra";
import { hojeSaoPaulo } from "@/lib/dominio/entrada";
import { Aviso } from "@/components/ui/Aviso";
import { obterObra } from "@/lib/db/obras";
import { listarVersoes } from "@/lib/db/rdo-versoes";
import { agruparVersoes, mesesDisponiveis, normalizarMes, type ItemVersao } from "@/lib/dominio/historico-rdo";
import { iaLigada } from "@/lib/ia/cliente";
import { criarClienteServidor } from "@/lib/supabase/servidor";

export default async function RdosObraPage({
  params,
  searchParams,
}: {
  params: Promise<{ obraId: string }>;
  searchParams: Promise<{ [k: string]: string | string[] | undefined }>;
}) {
  const { obraId } = await params;
  const mes = normalizarMes((await searchParams).mes);
  const supabase = await criarClienteServidor();
  const obra = await obterObra(supabase, obraId);
  if (!obra) notFound();

  let itens: ItemVersao[] | null = null;
  try {
    itens = await listarVersoes(supabase, { obraId: obra.id });
  } catch {
    itens = null;
  }

  const grupos = itens ? agruparVersoes(itens, mes) : [];

  return (
    <div className="flex min-w-0 flex-col gap-4">
      <div className="min-w-0">
        <Link href={`/obras/${obra.id}`} className="text-sm text-texto-suave hover:underline">
          ← {obra.nome}
        </Link>
        <div className="flex items-start justify-between gap-2">
          <h1 className="text-titulo font-semibold text-primaria">RDOs</h1>
          <BotaoAjuda tela="rdos" />
        </div>
      </div>
      {itens === null ? (
        <Aviso tom="perigo">Não foi possível carregar os RDOs. Tente novamente.</Aviso>
      ) : itens.length === 0 ? (
        // Sem RDO ainda: só o que fazer para ter o primeiro. Filtros e relatórios chegam com o primeiro RDO.
        <>
          <ListaRdos grupos={grupos} mostrarObra={false} filtrado={false} />
          <Link href={`/obras/${obra.id}#turnos`} className={`${classesBotao()} self-start`}>
            Ir para os turnos da obra
          </Link>
        </>
      ) : (
        <>
          <FiltrosRdo acao={`/obras/${obra.id}/rdos`} meses={mesesDisponiveis(itens)} mes={mes} />
          <BaixarLote mes={mes} quantidade={grupos.length} obraId={obra.id} />
          <RelatorioObra obraId={obra.id} hoje={hojeSaoPaulo()} ia={iaLigada() && !obra.exemplo} />
          <ListaRdos grupos={grupos} mostrarObra={false} filtrado={mes !== null} />
        </>
      )}
    </div>
  );
}
