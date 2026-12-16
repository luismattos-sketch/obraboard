"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { classesBotao } from "@/components/ui/Botao";
import {
  COOKIE_ASSISTENTE, gravarEstadoAssistente, passoDaVez, passosNovaObra, ROTULO_CAMINHO,
  type CaminhoAssistente, type EstadoAssistente, type IdCaminho, type ModoAssistente, type PassoAssistente,
} from "@/lib/dominio/assistente";
import { caminhoAoTrocarObra, obraIdDoCaminho } from "@/lib/dominio/navegacao";
import { carregarAssistente, type RespostaAssistente } from "./acoes";

const UM_ANO = 60 * 60 * 24 * 365;
const foco = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-operacional";

function Icone({ d, tamanho = 20 }: { d: string; tamanho?: number }) {
  return (
    <svg viewBox="0 0 24 24" width={tamanho} height={tamanho} className="shrink-0" fill="none" stroke="currentColor" strokeWidth="2"
      strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={d} />
    </svg>
  );
}
const ICONE_GUIA = "M9 18l6-6-6-6M3 12a9 9 0 1 0 18 0 9 9 0 0 0-18 0";
const ICONE_FECHAR = "M6 6l12 12M18 6L6 18";
const ICONE_VOLTAR = "M15 18l-6-6 6-6";
const ICONE_OK = "M5 12l5 5L20 7";

/** Caminho do endereço sem o "#..." (para saber se o passo já está na tela). */
const semAncora = (href: string) => href.split("#")[0];
/** O Link do Next troca o "#..." sem disparar hashchange: avisa a tela (ex.: abrir a seção Responsáveis). */
function avisarAncora(href: string) {
  if (href.includes("#")) setTimeout(() => window.dispatchEvent(new HashChangeEvent("hashchange")), 100);
}

const TELA_NOVA_OBRA = "/obras/nova";
/** Campo "Nome da obra" e botão "Criar obra" do formulário de nova obra. */
const campoNome = () => document.querySelector<HTMLInputElement>('main input[name="nome"], form input[name="nome"]');
const botaoCriar = () => campoNome()?.form?.querySelector<HTMLButtonElement>('button[type="submit"], button:not([type])') ?? null;
function mostrar(el: HTMLElement | null) {
  if (!el) return;
  el.scrollIntoView({ behavior: "smooth", block: "center" });
  el.focus({ preventScroll: true });
}
/** Acompanha, sem salvar nada, se o nome da obra já foi escrito na tela de nova obra. */
function useNomePreenchido(ativo: boolean) {
  return useSyncExternalStore(
    (avisar) => {
      if (!ativo) return () => {};
      document.addEventListener("input", avisar);
      return () => document.removeEventListener("input", avisar);
    },
    () => ativo && (campoNome()?.value.trim() ?? "") !== "",
    () => false,
  );
}

/**
 * Assistente guiado: pergunta "O que você quer fazer agora?" e leva a pessoa passo a passo.
 * Fica em todas as telas do app. No celular é uma folha por baixo e, durante o caminho, uma faixa de um toque.
 * O "feito" de cada passo vem dos dados da obra (servidor); a tela só lembra o modo e o caminho num cookie.
 */
export function Assistente({ inicial }: { inicial: EstadoAssistente }) {
  const [estado, setEstadoBruto] = useState<EstadoAssistente>(inicial);
  const [resposta, setResposta] = useState<RespostaAssistente | undefined>(undefined);
  const [carregando, setCarregando] = useState(false);
  const caminhoTela = usePathname() ?? "";
  const router = useRouter();
  const obraTela = obraIdDoCaminho(caminhoTela);
  const naNovaObra = caminhoTela === TELA_NOVA_OBRA;
  // Lembra a última obra aberta (não a de exemplo) para seguir nas telas sem obra: Nova obra, RDOs de todas as obras, Ajuda...
  if (obraTela && obraTela !== estado.obra && obraTela !== resposta?.exemploId) setEstadoBruto({ ...estado, obra: obraTela });
  const obraPedida = obraTela ?? estado.obra;
  const nomePreenchido = useNomePreenchido(naNovaObra && estado.modo !== "fechado");
  const pedido = useRef(0);

  const setEstado = useCallback((novo: EstadoAssistente) => setEstadoBruto(novo), []);
  // O cookie acompanha o estado (o servidor lê para abrir a tela já no modo certo).
  useEffect(() => {
    document.cookie = `${COOKIE_ASSISTENTE}=${gravarEstadoAssistente(estado)}; path=/; max-age=${UM_ANO}; samesite=lax`;
  }, [estado]);
  const irPara = (modo: ModoAssistente, caminho: IdCaminho | null = estado.caminho) => setEstado({ ...estado, modo, caminho });

  const aberto = estado.modo !== "fechado";
  const recarregar = useCallback(async () => {
    const n = ++pedido.current;
    setCarregando(true);
    const r = await carregarAssistente(obraPedida);
    if (n !== pedido.current) return; // chegou resposta de um pedido mais novo
    setResposta(r);
    setCarregando(false);
  }, [obraPedida]);


  // Recarrega ao abrir, ao mudar de tela e ao voltar para o app (o passo pode ter sido feito em outra aba ou no campo).
  useEffect(() => {
    if (!aberto) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- busca no servidor; o estado só muda quando a resposta chega
    void recarregar();
    const aoVoltar = () => { if (document.visibilityState === "visible") void recarregar(); };
    document.addEventListener("visibilitychange", aoVoltar);
    return () => document.removeEventListener("visibilitychange", aoVoltar);
  }, [aberto, caminhoTela, recarregar]);

  useEffect(() => {
    const folhaAberta = estado.modo === "lista" || estado.modo === "passos" || (estado.modo === "guia" && !estado.caminho && !naNovaObra);
    if (!folhaAberta) return;
    const aoTeclar = (e: KeyboardEvent) => { if (e.key === "Escape") setEstado({ ...estado, modo: estado.caminho ? "guia" : "fechado" }); };
    window.addEventListener("keydown", aoTeclar);
    return () => window.removeEventListener("keydown", aoTeclar);
  }, [estado, setEstado, naNovaObra]);

  const caminhoAtual = resposta?.caminhos.find((c) => c.id === estado.caminho) ?? null;

  if (estado.modo === "fechado") {
    return (
      <>
        <div aria-hidden="true" className="h-16 print:hidden" />
        <button type="button" onClick={() => irPara(estado.caminho ? "guia" : "lista")}
          className={`fixed right-4 bottom-4 z-20 inline-flex min-h-12 items-center gap-2 rounded-full bg-primaria px-4 text-sm font-semibold text-white shadow-lg hover:bg-primaria-escura print:hidden ${foco}`}
          style={{ marginBottom: "env(safe-area-inset-bottom)" }}>
          <Icone d={ICONE_GUIA} />
          O que fazer agora?
        </button>
      </>
    );
  }

  if (estado.modo === "guia" && naNovaObra) {
    return (
      <>
        <div aria-hidden="true" className="h-28 print:hidden" />
        <FaixaNovaObra passos={passosNovaObra(nomePreenchido)} aoVerPassos={() => irPara("passos")} aoFechar={() => irPara("fechado")} />
      </>
    );
  }

  // Guia sem caminho só existe na tela de nova obra; depois de criar, mostra o que fazer na obra nova.
  if (estado.modo === "guia" && estado.caminho) {
    return (
      <>
        <div aria-hidden="true" className="h-28 print:hidden" />
        <FaixaGuia caminho={caminhoAtual} carregando={resposta === undefined} caminhoTela={caminhoTela}
          aoVerPassos={() => irPara("passos")} aoFechar={() => irPara("fechado")} aoTrocar={() => irPara("lista", null)} />
      </>
    );
  }

  const fecharFolha = () => irPara(estado.caminho ? "guia" : "fechado");
  return (
    <>
      <div aria-hidden="true" className="h-16 print:hidden" />
      <div className="fixed inset-0 z-30 bg-primaria-escura/30 md:hidden print:hidden" aria-hidden="true" onClick={fecharFolha} />
      <section role="dialog" aria-modal="false" aria-labelledby="assistente-titulo"
        className="fixed inset-x-0 bottom-0 z-40 flex max-h-[85vh] flex-col rounded-t-2xl border border-borda bg-superficie shadow-2xl
          md:inset-x-auto md:right-4 md:bottom-4 md:w-[400px] md:rounded-2xl print:hidden"
        style={{ paddingBottom: "env(safe-area-inset-bottom)" }}>
        <div className="flex items-center gap-2 border-b border-borda px-3 py-2">
          {estado.modo === "passos" && !naNovaObra && (
            <button type="button" onClick={() => irPara("lista", null)} aria-label="Escolher outra coisa"
              className={`inline-flex h-11 w-11 items-center justify-center rounded-botao text-primaria hover:bg-primaria-clara ${foco}`}>
              <Icone d={ICONE_VOLTAR} />
            </button>
          )}
          <h2 id="assistente-titulo" className="min-w-0 flex-1 truncate px-1 text-base font-semibold text-primaria">
            {naNovaObra ? "Criar a obra nova" : estado.modo === "passos" && caminhoAtual ? caminhoAtual.titulo : "O que você quer fazer agora?"}
          </h2>
          <button type="button" onClick={fecharFolha} aria-label="Fechar o assistente"
            className={`inline-flex h-11 w-11 items-center justify-center rounded-botao text-texto-suave hover:bg-fundo ${foco}`}>
            <Icone d={ICONE_FECHAR} />
          </button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto px-4 py-3">
          {naNovaObra ? (
            <NovaObra passos={passosNovaObra(nomePreenchido)} caminho={estado.caminho} obraAnterior={resposta?.obra ?? null}
              aoIr={() => irPara("guia")} />
          ) : resposta === undefined ? (
            <p className="py-6 text-center text-sm text-texto-suave">Carregando…</p>
          ) : resposta === null ? (
            <div className="flex flex-col items-start gap-2 py-4">
              <p className="text-sm text-texto">Não deu para carregar o assistente agora.</p>
              <button type="button" onClick={() => void recarregar()} className={`text-sm font-semibold text-operacional underline ${foco}`}>
                {carregando ? "Tentando…" : "Tentar de novo"}
              </button>
            </div>
          ) : estado.modo === "passos" && caminhoAtual ? (
            <ListaPassos caminho={caminhoAtual} aoIr={() => irPara("guia")} aoTrocar={() => irPara("lista", null)} />
          ) : (
            <Escolha resposta={resposta} obraTela={obraTela} aoEscolher={(id) => irPara("passos", id)}
              aoTrocarObra={(id) => router.push(caminhoAoTrocarObra(caminhoTela, id))} />
          )}
        </div>
      </section>
    </>
  );
}

function Progresso({ c }: { c: CaminhoAssistente }) {
  return (
    <span className="text-xs text-texto-suave">
      {c.concluido ? "Feito" : `${c.feitos} de ${c.passos.length}`}
    </span>
  );
}

function Escolha({ resposta, obraTela, aoEscolher, aoTrocarObra }: {
  resposta: NonNullable<RespostaAssistente>; obraTela: string | null; aoEscolher: (id: IdCaminho) => void; aoTrocarObra: (id: string) => void;
}) {
  const ordem = [...resposta.caminhos].sort((a, b) => Number(b.id === resposta.sugerido) - Number(a.id === resposta.sugerido));
  const naObraExemplo = obraTela !== null && obraTela === resposta.exemploId;
  return (
    <div className="flex flex-col gap-3">
      {resposta.obra && resposta.obras.length > 1 ? (
        <label className="flex flex-col gap-1 text-sm text-texto-suave">
          <span>Obra{naObraExemplo && " (o assistente segue a sua obra, não a de exemplo)"}</span>
          <select value={resposta.obra.id} onChange={(e) => aoTrocarObra(e.target.value)}
            className={`min-h-11 rounded-botao border border-borda bg-superficie px-2 font-semibold text-texto ${foco}`}>
            {resposta.obras.map((o) => <option key={o.id} value={o.id}>{o.nome}</option>)}
          </select>
        </label>
      ) : resposta.obra ? (
        <p className="text-sm text-texto-suave">
          Obra: <span className="font-semibold text-texto">{resposta.obra.nome}</span>
          {naObraExemplo && " (o assistente segue a sua obra, não a de exemplo)"}
        </p>
      ) : (
        <p className="text-sm text-texto-suave">Você ainda não tem obra. Todo caminho começa por ela, e leva menos de 1 minuto.</p>
      )}
      <ul className="flex flex-col gap-2">
        {ordem.map((c) => (
          <li key={c.id}>
            <button type="button" onClick={() => aoEscolher(c.id)}
              className={`flex min-h-14 w-full items-center gap-3 rounded-cartao border px-3 py-2 text-left transition-colors hover:bg-primaria-clara ${foco}
                ${c.id === resposta.sugerido ? "border-destaque" : "border-borda"}`}>
              <span className="min-w-0 flex-1">
                <span className="flex flex-wrap items-center gap-2">
                  <span className="font-semibold text-primaria">{c.titulo}</span>
                  {c.id === resposta.sugerido && (
                    <span className="rounded-full bg-destaque px-2 py-0.5 text-xs font-semibold text-white">Sugerido agora</span>
                  )}
                </span>
                <span className="block text-sm text-texto-suave">{c.descricao}</span>
              </span>
              <Progresso c={c} />
            </button>
          </li>
        ))}
      </ul>
      {resposta.exemploId && !naObraExemplo && (
        <p className="text-sm text-texto-suave">
          Quer ver tudo pronto antes?{" "}
          <Link href={`/obras/${resposta.exemploId}`} className="font-semibold text-operacional underline">Abrir a obra de exemplo</Link>
        </p>
      )}
      <p className="text-sm text-texto-suave">
        Dúvida em alguma tela? <Link href="/ajuda" className="font-semibold text-operacional underline">Ver a ajuda</Link>
      </p>
    </div>
  );
}

function ListaPassos({ caminho, aoIr, aoTrocar }: { caminho: CaminhoAssistente; aoIr: () => void; aoTrocar: () => void }) {
  const pct = Math.round((caminho.feitos / caminho.passos.length) * 100);
  return (
    <div className="flex flex-col gap-3">
      <div>
        <div className="h-2 w-full overflow-hidden rounded-full bg-fundo" role="progressbar" aria-valuemin={0} aria-valuemax={caminho.passos.length}
          aria-valuenow={caminho.feitos} aria-label={`${caminho.feitos} de ${caminho.passos.length} passos feitos`}>
          <div className="h-full bg-sucesso" style={{ width: `${pct}%` }} />
        </div>
        <p className="mt-1 text-xs text-texto-suave">{caminho.feitos} de {caminho.passos.length} passos feitos</p>
      </div>
      {caminho.concluido && (
        <div className="flex flex-col items-start gap-2 rounded-cartao bg-sucesso-clara p-3">
          <p className="font-semibold text-sucesso">{caminho.fim}</p>
          <button type="button" onClick={aoTrocar} className={`text-sm font-semibold text-operacional underline ${foco}`}>Fazer outra coisa</button>
        </div>
      )}
      <ol className="flex flex-col gap-2">
        {caminho.passos.map((p, i) => (
          <li key={p.id}
            className={`flex gap-3 rounded-cartao p-2 ${p.situacao === "agora" ? "border-2 border-destaque bg-superficie" : ""}`}>
            <span aria-hidden="true"
              className={`mt-0.5 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-sm font-semibold
                ${p.situacao === "feito" ? "bg-sucesso text-white" : p.situacao === "agora" ? "bg-destaque text-white" : "bg-fundo text-texto-suave"}`}>
              {p.situacao === "feito" ? <Icone d={ICONE_OK} tamanho={16} /> : i + 1}
            </span>
            <div className="flex min-w-0 flex-1 flex-col gap-1">
              <p className={`${p.situacao === "depois" ? "text-texto-suave" : "font-semibold text-texto"}`}>
                {p.titulo}
                <span className="sr-only">{p.situacao === "feito" ? " (feito)" : p.situacao === "agora" ? " (passo da vez)" : ""}</span>
              </p>
              {p.situacao === "agora" && (
                <>
                  <p className="text-sm text-texto-suave">{p.dica}</p>
                  <Link href={p.href} onClick={() => { aoIr(); avisarAncora(p.href); }} className={`${classesBotao("destaque")} w-full`}>{p.rotuloBotao}</Link>
                </>
              )}
              {p.situacao === "feito" && (
                <Link href={p.href} onClick={() => { aoIr(); avisarAncora(p.href); }} className="text-sm text-operacional underline">Abrir</Link>
              )}
            </div>
          </li>
        ))}
      </ol>
    </div>
  );
}

function FaixaGuia({ caminho, carregando, caminhoTela, aoVerPassos, aoFechar, aoTrocar }: {
  caminho: CaminhoAssistente | null; carregando: boolean; caminhoTela: string;
  aoVerPassos: () => void; aoFechar: () => void; aoTrocar: () => void;
}) {
  const passo = caminho ? passoDaVez(caminho) : null;
  const indice = caminho && passo ? caminho.passos.indexOf(passo) + 1 : 0;
  const naTela = passo ? semAncora(passo.href) === caminhoTela : false;
  return (
    <section aria-label="Assistente: passo da vez"
      className="fixed inset-x-2 bottom-2 z-20 flex items-center gap-2 rounded-2xl border border-borda bg-superficie p-2 pl-3 shadow-xl
        md:inset-x-auto md:right-4 md:bottom-4 md:w-[400px] print:hidden"
      style={{ marginBottom: "env(safe-area-inset-bottom)" }}>
      <button type="button" onClick={aoVerPassos} className={`min-w-0 flex-1 rounded-botao py-1 text-left ${foco}`}>
        {carregando ? (
          <span className="text-sm text-texto-suave">Carregando o passo da vez…</span>
        ) : !caminho ? (
          <span className="text-sm font-semibold text-primaria">Toque para abrir o assistente</span>
        ) : passo ? (
          <>
            <span className="block text-xs text-texto-suave">{caminho.titulo} · passo {indice} de {caminho.passos.length}</span>
            <span className="block truncate font-semibold text-primaria">{passo.titulo}</span>
            {naTela && <span className="block text-xs text-texto">{passo.dica}</span>}
          </>
        ) : (
          <>
            <span className="block text-xs text-texto-suave">{caminho.titulo}</span>
            <span className="block font-semibold text-sucesso">Pronto! Toque para ver.</span>
          </>
        )}
      </button>
      {passo && !naTela && (
        <Link href={passo.href} onClick={() => avisarAncora(passo.href)} className={`inline-flex min-h-11 shrink-0 items-center rounded-botao bg-destaque px-3 text-sm font-semibold text-white hover:bg-destaque-escura ${foco}`}>
          Ir
        </Link>
      )}
      {!carregando && caminho?.concluido && (
        <button type="button" onClick={aoTrocar} className={`inline-flex min-h-11 shrink-0 items-center rounded-botao px-3 text-sm font-semibold text-operacional ${foco}`}>
          Outra coisa
        </button>
      )}
      <button type="button" onClick={aoFechar} aria-label="Fechar o assistente"
        className={`inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-botao text-texto-suave hover:bg-fundo ${foco}`}>
        <Icone d={ICONE_FECHAR} />
      </button>
    </section>
  );
}

/** Na tela "Nova obra": os dois passos do formulário, marcados enquanto a pessoa escreve. */
function NovaObra({ passos, caminho, obraAnterior, aoIr }: {
  passos: PassoAssistente[]; caminho: IdCaminho | null; obraAnterior: { id: string; nome: string } | null; aoIr: () => void;
}) {
  const daVez = passos.find((p) => p.situacao === "agora") ?? null;
  return (
    <div className="flex flex-col gap-3">
      <ol className="flex flex-col gap-2">
        {passos.map((p, i) => (
          <li key={p.id} className={`flex items-start gap-3 rounded-cartao border px-3 py-2 ${p.situacao === "agora" ? "border-destaque bg-destaque/5" : "border-borda"}`}>
            <span className={`mt-0.5 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-semibold
              ${p.situacao === "feito" ? "bg-sucesso text-white" : p.situacao === "agora" ? "bg-destaque text-white" : "bg-fundo text-texto-suave"}`}>
              {p.situacao === "feito" ? <Icone d={ICONE_OK} tamanho={14} /> : i + 1}
            </span>
            <span className="min-w-0 flex-1">
              <span className={`block font-semibold ${p.situacao === "feito" ? "text-texto-suave line-through" : "text-primaria"}`}>{p.titulo}</span>
              {p.situacao === "agora" && <span className="block text-sm text-texto">{p.dica}</span>}
            </span>
          </li>
        ))}
      </ol>
      {daVez && (
        <button type="button" onClick={() => { aoIr(); mostrar(daVez.id === "nome" ? campoNome() : botaoCriar()); }}
          className={`${classesBotao("primario")} w-full`}>
          {daVez.rotuloBotao}
        </button>
      )}
      <p className="text-sm text-texto-suave">
        {caminho
          ? `Depois de criar, eu sigo a obra nova em "${ROTULO_CAMINHO[caminho]}".`
          : "Depois de criar, eu sigo a obra nova e mostro o que fazer nela."}
      </p>
      {obraAnterior && (
        <p className="text-sm text-texto-suave">
          Mudou de ideia?{" "}
          <Link href={`/obras/${obraAnterior.id}`} className="font-semibold text-operacional underline">Voltar para {obraAnterior.nome}</Link>
        </p>
      )}
    </div>
  );
}

/** Faixa de um toque na tela "Nova obra". */
function FaixaNovaObra({ passos, aoVerPassos, aoFechar }: { passos: PassoAssistente[]; aoVerPassos: () => void; aoFechar: () => void }) {
  const passo = passos.find((p) => p.situacao === "agora") ?? passos[passos.length - 1];
  const indice = passos.indexOf(passo) + 1;
  return (
    <section aria-label="Assistente: passo da vez"
      className="fixed inset-x-2 bottom-2 z-20 flex items-center gap-2 rounded-2xl border border-borda bg-superficie p-2 pl-3 shadow-xl
        md:inset-x-auto md:right-4 md:bottom-4 md:w-[400px] print:hidden"
      style={{ marginBottom: "env(safe-area-inset-bottom)" }}>
      <button type="button" onClick={aoVerPassos} className={`min-w-0 flex-1 rounded-botao py-1 text-left ${foco}`}>
        <span className="block text-xs text-texto-suave">Obra nova · passo {indice} de {passos.length}</span>
        <span className="block truncate font-semibold text-primaria">{passo.titulo}</span>
        <span className="block text-xs text-texto">{passo.dica}</span>
      </button>
      <button type="button" onClick={() => mostrar(passo.id === "nome" ? campoNome() : botaoCriar())}
        className={`inline-flex min-h-11 shrink-0 items-center rounded-botao bg-destaque px-3 text-sm font-semibold text-white hover:bg-destaque-escura ${foco}`}>
        Mostrar
      </button>
      <button type="button" onClick={aoFechar} aria-label="Fechar o assistente"
        className={`inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-botao text-texto-suave hover:bg-fundo ${foco}`}>
        <Icone d={ICONE_FECHAR} />
      </button>
    </section>
  );
}
