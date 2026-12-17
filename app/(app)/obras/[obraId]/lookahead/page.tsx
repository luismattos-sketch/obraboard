import { BotaoAjuda } from "@/components/ajuda/BotaoAjuda";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Cartao } from "@/components/ui/Cartao";
import { Selo } from "@/components/ui/Selo";
import { levadasPorItem, listarItensCronograma, ultimaImportacao } from "@/lib/db/cronograma";
import { obterObra } from "@/lib/db/obras";
import { listarRestricoesDaObra } from "@/lib/db/restricoes";
import { listarResponsaveis } from "@/lib/db/responsaveis";
import { obterSemana } from "@/lib/db/programacao";
import { codigosDeGrupo, corDoPostit, mudouDesdeLevado, quadroDaSemana, semanasDoLookahead, type CorPostit } from "@/lib/dominio/cronograma";
import { hojeSaoPaulo } from "@/lib/dominio/entrada";
import { formatarData } from "@/lib/dominio/formato";
import { ROTULO_DIAS, ROTULO_STATUS_SEMANA, somarDias, statusExibido, TOM_STATUS_SEMANA } from "@/lib/dominio/programacao";
import { resumoRestricoes } from "@/lib/dominio/restricoes";
import { criarClienteServidor } from "@/lib/supabase/servidor";
import { FormItemManual } from "./FormItemManual";
import { CLASSE_POSTIT, ROTULO_POSTIT } from "./coresPostit";
import { PostitLookahead } from "./PostitLookahead";
import { ExcluirItens } from "./ExcluirItens";
import { SubirCronograma } from "./SubirCronograma";
import { SugestoesRestricoes } from "./SugestoesRestricoes";
import { iaLigada } from "@/lib/ia/cliente";
import { ERRO_IA_EXEMPLO } from "@/lib/dominio/obraExemplo";

const diaMes = (iso: string) => formatarData(iso).slice(0, 5);
const OPCOES = [3, 4, 5, 6] as const;
const CORES: CorPostit[] = ["livre", "restricao", "vencida", "levado"];


// Item 10.6: "Sugerir restrições com IA" (server action desta página) chama a IA em lotes paralelos.
export const maxDuration = 60;
export default async function LookaheadPage({
  params,
  searchParams,
}: {
  params: Promise<{ obraId: string }>;
  searchParams: Promise<{ semanas?: string; removidos?: string }>;
}) {
  const { obraId } = await params;
  const sp = await searchParams;
  const n = (OPCOES as readonly number[]).includes(Number(sp.semanas)) ? (Number(sp.semanas) as 3 | 4 | 5 | 6) : 4;
  const comRemovidos = sp.removidos === "1";
  const c = await criarClienteServidor();
  const obra = await obterObra(c, obraId);
  if (!obra) notFound();

  const hoje = hojeSaoPaulo();
  const segundas = semanasDoLookahead(hoje, n);
  const [todos, levadas, ultima, semanas, restricoes, responsaveis] = await Promise.all([
    listarItensCronograma(c, obraId, { incluirRemovidos: true, incluirExcluidos: true }),
    levadasPorItem(c, obraId),
    ultimaImportacao(c, obraId),
    Promise.all(segundas.map((s) => obterSemana(c, obraId, s))),
    listarRestricoesDaObra(c, obraId),
    listarResponsaveis(c, obraId),
  ]);
  const sugestoes = responsaveis.map((r) => r.nome);
  const ativos = todos.filter((i) => !i.excluido_em);
  const excluidos = todos.filter((i) => i.excluido_em);
  const ocultos = ativos.filter((i) => i.removido_em && !levadas.has(i.id));
  const itens = comRemovidos ? ativos : ativos.filter((i) => !ocultos.includes(i));
  const existentes = todos.filter((i) => i.origem === "importado");
  const importadosNoQuadro = ativos.filter((i) => i.origem === "importado" && !i.removido_em);
  const codigosGrupo = codigosDeGrupo(existentes.filter((i) => !i.removido_em).map((i) => i.codigo ?? ""));
  const grupos = importadosNoQuadro.filter((i) => i.codigo && codigosGrupo.has(i.codigo)).map((i) => i.id);
  const resumo = (i: (typeof todos)[number]) => ({ id: i.id, codigo: i.codigo, descricao: i.descricao, inicio: i.inicio, fim: i.fim });
  const link = (q: Record<string, string | number | undefined>) => {
    const p = new URLSearchParams();
    const v = { semanas: n, removidos: comRemovidos ? "1" : undefined, ...q };
    for (const [k, x] of Object.entries(v)) if (x !== undefined) p.set(k, String(x));
    return `/obras/${obraId}/lookahead?${p}`;
  };

  return (
    <div className="flex min-w-0 flex-col gap-4">
      <div className="min-w-0">
        <Link href={`/obras/${obra.id}`} className="text-sm text-texto-suave hover:underline">
          ← {obra.nome}
        </Link>
        <div className="flex items-start justify-between gap-2">
          <h1 className="text-titulo font-semibold text-primaria">Próximas semanas (Lookahead)</h1>
          <BotaoAjuda tela="lookahead" />
        </div>
        <p className="text-sm text-texto-suave">
          O que vem nas próximas semanas, para destravar antes de programar.
        </p>
      </div>

      <Cartao>
        <div className="flex flex-col gap-3">
          <nav aria-label="Quantas semanas" className="flex flex-wrap items-center gap-2 text-sm">
            {OPCOES.map((o) => (
              <Link key={o} href={link({ semanas: o })} aria-current={o === n ? "page" : undefined}
                className={`rounded-full px-3 py-1 font-semibold ${o === n ? "bg-primaria text-white" : "bg-fundo text-texto hover:bg-primaria-clara"}`}>
                {o}
              </Link>
            ))}
            <span className="text-texto-suave">semanas</span>
          </nav>
          <p className="text-sm text-texto-suave">
            {ultima
              ? `Última importação: ${ultima.arquivo_nome} em ${new Date(ultima.created_at).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric", timeZone: "America/Sao_Paulo" })} às ${new Date(ultima.created_at).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit", timeZone: "America/Sao_Paulo" })}`
              : "Nenhum cronograma importado — adicione itens à mão ou suba o cronograma do Project/ProjectLibre (XML) ou uma planilha em Excel ou CSV."}
          </p>
          <ul aria-label="Legenda das cores" className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-texto-suave">
            {CORES.map((c) => (
              <li key={c} className="flex items-center gap-1.5">
                <span aria-hidden="true" className={`inline-block size-3.5 rounded-sm border-l-4 ${CLASSE_POSTIT[c]}`} />
                {ROTULO_POSTIT[c]}
              </li>
            ))}
          </ul>
          <div className="flex flex-wrap gap-2">
            <SubirCronograma obraId={obraId} existentes={existentes} mapeamentoAnterior={ultima?.mapeamento ?? null} />
            <FormItemManual obraId={obraId} />
          </div>
          <ExcluirItens obraId={obraId} itens={importadosNoQuadro.map(resumo)} grupos={grupos} excluidos={excluidos.map(resumo)} />
          {obra.exemplo && <p className="text-sm text-texto-suave">{ERRO_IA_EXEMPLO}</p>}
          {iaLigada() && !obra.exemplo && (
            <SugestoesRestricoes
              obraId={obraId}
              semanas={n}
              responsaveis={[...new Set([...sugestoes, ...[...restricoes.values()].flat().map((r) => r.responsavel)])]}
            />
          )}
        </div>
      </Cartao>

      {segundas.map((segunda, k) => {
        const s = semanas[k];
        const status = s ? statusExibido(s.status, s.inicio, hoje) : null;
        const quadro = quadroDaSemana(itens, segunda);
        const podeLevar = !s || s.status === "rascunho";
        return (
          <section key={segunda} aria-labelledby={`sem-${segunda}`} className="flex flex-col gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <h2 id={`sem-${segunda}`} className="text-lg font-semibold">Semana de {diaMes(segunda)}</h2>
              {status ? <Selo tom={TOM_STATUS_SEMANA[status]}>{ROTULO_STATUS_SEMANA[status]}</Selo> : <Selo tom="neutro">Sem programação</Selo>}
            </div>
            <div className="overflow-x-auto rounded-cartao border border-borda bg-superficie">
              <div className="grid gap-2 p-2 [grid-auto-flow:row_dense]"
                style={{ gridTemplateColumns: `repeat(${quadro.dias.length}, minmax(8.5rem, 1fr))` }}>
                {quadro.dias.map((d) => (
                  <div key={d} style={{ gridRow: 1 }}
                    className="border-b-2 border-borda pb-1 text-center text-xs font-semibold text-texto-suave">
                    {ROTULO_DIAS[d]} {diaMes(somarDias(segunda, d))}
                  </div>
                ))}
                {quadro.postits.length === 0 ? (
                  <p style={{ gridColumn: "1 / -1" }} className="py-3 text-center text-sm text-texto-suave">
                    Nada do cronograma nesta semana.
                  </p>
                ) : (
                  quadro.postits.map(({ item: i, coluna, span, antes, depois }) => {
                    const lev = levadas.get(i.id) ?? [];
                    const rest = restricoes.get(i.id) ?? [];
                    return (
                      <PostitLookahead
                        key={i.id}
                        cor={corDoPostit(resumoRestricoes(rest, hoje), lev.length > 0)}
                        coluna={coluna}
                        span={span}
                        antes={antes}
                        depois={depois}
                        obraId={obraId}
                        item={i}
                        segunda={segunda}
                        semanasLevadas={[...new Set(lev.map((l) => l.inicio))]}
                        mudou={mudouDesdeLevado(i, lev.at(-1)?.created_at ?? null)}
                        podeLevar={podeLevar}
                        restricoes={rest}
                        hoje={hoje}
                        sugestoes={sugestoes}
                      />
                    );
                  })
                )}
              </div>
            </div>
          </section>
        );
      })}

      {(ocultos.length > 0 || comRemovidos) && (
        <Link href={link({ removidos: comRemovidos ? undefined : "1" })} className="text-sm text-primaria hover:underline">
          {comRemovidos ? "Esconder removidos" : `Mostrar removidos (${ocultos.length})`}
        </Link>
      )}
    </div>
  );
}
