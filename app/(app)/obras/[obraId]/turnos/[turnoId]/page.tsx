import { BotaoAjuda } from "@/components/ajuda/BotaoAjuda";
import { telaDoTurno } from "@/lib/ajuda/destino";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Selo } from "@/components/ui/Selo";
import { listarEventos } from "@/lib/db/eventos";
import { opcoesFuncaoDoTurno, semanaDoTurno } from "@/lib/db/programacao";
import { versoesDoTurno } from "@/lib/db/rdo-versoes";
import { listarResponsaveis } from "@/lib/db/responsaveis";
import { classesBotao } from "@/components/ui/Botao";
import { linkCampo, obterTurnoCompleto } from "@/lib/db/turnos";
import { temTurnoAnterior } from "@/lib/db/atividades";
import { formatarData, horaCurta, ROTULO_PERIODO, TOM_STATUS_TURNO } from "@/lib/dominio/formato";
import { FUNCOES_SUGERIDAS, ROTULO_STATUS_TURNO } from "@/lib/dominio/tipos";
import { criarClienteServidor } from "@/lib/supabase/servidor";
import { Aviso } from "@/components/ui/Aviso";
import { AcoesTurno } from "./AcoesTurno";
import { BlocoRdo } from "./BlocoRdo";
import { DadosTurno } from "./DadosTurno";
import { intervaloDoTurno, janelaDoTurno } from "@/lib/dominio/efetivoHH";
import { HistoricoTurno } from "./HistoricoTurno";
import { TurnoEmExecucao } from "./TurnoEmExecucao";
import { Recolhivel } from "@/components/ui/Recolhivel";
import { ListaAtividades } from "./ListaAtividades";
import { PainelLink } from "./PainelLink";
import { Resumo } from "./Resumo";
import { climaParaTela } from "@/lib/clima/tela";
import { FaixaParadas } from "./FaixaParadas";
import { RelatosCampo } from "./RelatosCampo";
import { OQueFalta } from "./OQueFalta";
import { GerenciarProblemas } from "./GerenciarProblemas";
import { listarProblemas } from "@/lib/db/problemas";
import { hojeSaoPaulo, horaAgoraSaoPaulo } from "@/lib/dominio/entrada";
import { prontoParaFechar } from "@/lib/dominio/ordemTelas";
import { faltasDoTurno, fimDoTurno } from "@/lib/dominio/faltas";
import { relatosDoTurno } from "@/lib/db/relatos";
import { urlsFotos } from "@/lib/db/fotosParada";
import { paradasAbertas } from "@/lib/dominio/efetivoHH";
import { opcoesPuxarPlanejador } from "@/lib/db/foraDoDia";
import { SEM_OPCOES } from "@/lib/dominio/foraDoDia";

export default async function TurnoPage({ params }: { params: Promise<{ obraId: string; turnoId: string }> }) {
  const { obraId, turnoId } = await params;
  const supabase = await criarClienteServidor();
  const [turno, versoes, eventos, link, relatos, problemas] = await Promise.all([
    obterTurnoCompleto(supabase, turnoId),
    versoesDoTurno(supabase, turnoId),
    listarEventos(supabase, turnoId).catch(() => null),
    linkCampo(supabase, turnoId).catch(() => ({ existe: false, token: null })),
    relatosDoTurno(supabase, turnoId),
    listarProblemas(supabase, obraId),
  ]);
  if (!turno || turno.obra_id !== obraId) notFound();
  const semana = await semanaDoTurno(supabase, obraId, turno.data).catch(() => null);
  const semanaStatus = semana?.status ?? null;
  const opcoesFuncao = await opcoesFuncaoDoTurno(supabase, obraId, turno.data, turno.periodo).catch(() => [...FUNCOES_SUGERIDAS]);
  const listaResponsaveis = await listarResponsaveis(supabase, obraId);
  const responsaveis = listaResponsaveis.map(({ id, nome, ativo }) => ({ id, nome, ativo }));
  const efetivo = turno.efetivo.map((e) => ({
    funcao: e.funcao,
    quantidade: e.quantidade,
    responsavel_id: e.responsavel_id,
    created_at: e.created_at,
    lancado_pelo_planejador: e.lancado_pelo_planejador,
  }));
  const clima = turno.status === "planejado" ? null : await climaParaTela(turno);
  const fotos = await urlsFotos(turno.ocorrencias.map((o) => o.foto_path ?? ""));
  const opcoesPuxar =
    turno.status === "em_campo" || turno.status === "enviado" ? await opcoesPuxarPlanejador(supabase, turno.id).catch(() => SEM_OPCOES) : SEM_OPCOES;

  const titulo = (
    <>
      <h1 className="text-titulo font-semibold text-primaria">
        Turno {ROTULO_PERIODO[turno.periodo].toLowerCase()} de {formatarData(turno.data)}
      </h1>
      <Selo tom={TOM_STATUS_TURNO[turno.status]}>{ROTULO_STATUS_TURNO[turno.status]}</Selo>
      {/* Quadro do turno só quando há o que mostrar: a primeira atividade (check-in na TV) ou o turno já liberado. */}
      {(turno.status !== "planejado" || turno.atividades.length > 0) && (
        <Link href={`/obras/${obraId}/quadro?turno=${turno.id}`} className={`${classesBotao("secundario")} ml-auto min-h-10 px-3 text-sm`}>
          Ver quadro
        </Link>
      )}
      <BotaoAjuda tela={telaDoTurno(turno.status)} />
    </>
  );
  const previsto = turno.hora_inicio_prevista && turno.hora_fim_prevista && (
    <p className="text-sm text-texto-suave">
      Previsto: {horaCurta(turno.hora_inicio_prevista)} às {horaCurta(turno.hora_fim_prevista)}
    </p>
  );
  const painelLink = (
    <PainelLink
      turnoId={turno.id}
      obraNome={turno.obra.nome}
      data={turno.data}
      periodo={ROTULO_PERIODO[turno.periodo].toLowerCase()}
      status={turno.status}
      tokenAtual={link.token}
      linkAntigo={link.existe && link.token === null}
    />
  );
  const problemasBloco = (
    <GerenciarProblemas
      obraId={obraId}
      problemas={problemas}
      sugestoes={listaResponsaveis.filter((r) => r.ativo).map((r) => r.nome)}
      hoje={hojeSaoPaulo()}
    />
  );
  const historico = <HistoricoTurno eventos={eventos} versoes={versoes} />;
  const voltar = <Link href={`/obras/${obraId}`} className="text-sm text-operacional underline">← {turno.obra.nome}</Link>;

  if (turno.status === "planejado") {
    // Sequência: o que já foi planejado, incluir mais, e só então mandar o link (precisa de ao menos uma atividade).
    const anterior = await temTurnoAnterior(supabase, turno).catch(() => true);
    return (
      <div className="flex flex-col gap-4">
        {voltar}
        <div className="flex flex-wrap items-center gap-3">{titulo}</div>
        {previsto}
        <ListaAtividades
          turnoId={turno.id}
          obraId={obraId}
          responsaveis={responsaveis}
          atividades={turno.atividades}
          semanaStatus={semanaStatus}
          sugestoesFuncao={opcoesFuncao}
          planejado
          temAnterior={anterior}
        />
        {turno.atividades.length > 0 ? (
          painelLink
        ) : (
          <p className="text-sm text-texto-suave">Depois de incluir a primeira atividade, aparece aqui o botão para mandar o link para o campo.</p>
        )}
        <DadosTurno
          turnoId={turno.id}
          data={turno.data}
          periodo={turno.periodo}
          hora_inicio_prevista={turno.hora_inicio_prevista}
          hora_fim_prevista={turno.hora_fim_prevista}
        />
        {problemasBloco}
        {historico}
      </div>
    );
  }

  if (turno.status === "fechado") {
    return (
      <div className="flex flex-col gap-4">
        {voltar}
        <div className="flex flex-wrap items-center gap-3">{titulo}</div>
        {previsto}
        <AcoesTurno turnoId={turno.id} fechado />
        {clima && <Resumo turno={turno} clima={clima} />}
        <Recolhivel titulo="RDO" abertoInicial>
          <BlocoRdo turnoId={turno.id} fechado versoes={versoes} />
        </Recolhivel>
        <RelatosCampo relatos={relatos} responsaveis={responsaveis} />
        {problemasBloco}
        {historico}
      </div>
    );
  }

  // Até o campo dar sinal (alguém tocar "Iniciar turno", lançar algo ou terminar), o próximo passo é mandar o link: ele fica no topo.
  const ninguemIniciou =
    (turno.iniciados ?? []).length === 0 &&
    (turno.terminados ?? []).length === 0 &&
    turno.atividades.every((a) => a.qtd_realizada === null);
  const pronto = prontoParaFechar({
    status: turno.status,
    atividades: turno.atividades,
    terminados: turno.terminados ?? [],
    fim: fimDoTurno(turno),
    agora: `${hojeSaoPaulo()} ${horaAgoraSaoPaulo().slice(0, 5)}`,
  });
  return (
    <div className="flex flex-col gap-4">
      {voltar}
      <TurnoEmExecucao
        cabecalho={titulo}
        prontoParaFechar={pronto}
        lancarAberto={ninguemIniciou}
        acompanhamento={
          <>
            {previsto}
            {ninguemIniciou && (
              <section aria-labelledby="titulo-mandar-link" className="flex flex-col gap-2">
                <h2 id="titulo-mandar-link" className="text-lg font-semibold text-primaria">Mande o link para a equipe</h2>
                <p className="text-sm text-texto-suave">
                  Cada responsável abre o link no celular e toca &quot;Iniciar turno&quot;. Sem equipe no campo hoje? Lance você mesmo logo abaixo.
                </p>
                {painelLink}
              </section>
            )}
            <OQueFalta
              grupos={faltasDoTurno({ turno, atividades: turno.atividades, relatos, terminados: turno.terminados ?? [], agora: new Date() })}
              responsaveis={listaResponsaveis.map(({ id, nome, telefone }) => ({ id, nome, telefone }))}
              contexto={{ obra: turno.obra.nome, data: turno.data, periodo: turno.periodo }}
              token={link.token}
              fim={fimDoTurno(turno)}
              enviado={turno.status === "enviado"}
              terminados={(turno.terminados ?? []).map((t) => t.responsavel_id)}
            />
            <FaixaParadas
              turnoId={turno.id}
              abertas={paradasAbertas(turno.ocorrencias)}
              terminados={turno.terminados ?? []}
              iniciados={turno.iniciados ?? []}
              responsaveis={responsaveis}
              atividades={turno.atividades}
              efetivo={turno.efetivo}
            />
            {clima && <Resumo turno={turno} clima={clima} />}
          </>
        }
        recolhidos={
          <>
            <Recolhivel titulo="Editar planejamento">
              <Aviso tom="info">Quem estiver com o link de campo precisa recarregar a página para ver as mudanças.</Aviso>
              <ListaAtividades
                turnoId={turno.id}
                obraId={obraId}
                responsaveis={responsaveis}
                atividades={turno.atividades}
                trazerPendentes={false}
                semanaStatus={semanaStatus}
                sugestoesFuncao={opcoesFuncao}
              />
            </Recolhivel>
            {/* Depois que a primeira equipe iniciou, o link sai do topo e fica aqui. */}
            {!ninguemIniciou && <Recolhivel titulo="Link de campo">{painelLink}</Recolhivel>}
            <Recolhivel titulo="RDO">
              <BlocoRdo turnoId={turno.id} fechado={false} versoes={versoes} />
            </Recolhivel>
            <RelatosCampo relatos={relatos} responsaveis={responsaveis} />
            {problemasBloco}
            {historico}
          </>
        }
        turnoId={turno.id}
        hora_inicio_real={turno.hora_inicio_real}
        hora_fim_real={turno.hora_fim_real}
        atividades={turno.atividades}
        efetivo={efetivo}
        opcoesFuncao={opcoesFuncao}
        obraId={obraId}
        responsaveis={responsaveis}
        ocorrencias={turno.ocorrencias}
        janela={janelaDoTurno(turno)}
        intervalo={intervaloDoTurno(turno)}
        iniciados={turno.iniciados ?? []}
        terminados={turno.terminados ?? []}
        contexto={{ obra: turno.obra.nome, data: turno.data, periodo: turno.periodo, whatsapp: turno.obra.whatsapp_planejador ?? null }}
        fotos={fotos}
        opcoesPuxar={opcoesPuxar}
      />
    </div>
  );
}
