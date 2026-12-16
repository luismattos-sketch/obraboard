"use client";

import { useState } from "react";
import { Aviso } from "@/components/ui/Aviso";
import type { DadosOcorrencia } from "@/lib/db/validacao";
import { descreverOcorrencia, horaCurta } from "@/lib/dominio/efetivoHH";
import { horaAgoraSaoPaulo } from "@/lib/dominio/entrada";
import type { ResponsavelRef } from "@/lib/dominio/quadro";
import type { Periodo } from "@/lib/dominio/tipos";
import { linkWhatsapp, mensagemParada, mensagemRetomada } from "@/lib/dominio/whatsapp";
import { agruparParadas, agruparRetomadas, nomesDasAtividades, quemParou, type AtividadeRef } from "@/lib/dominio/paradaAtividades";
import { FormParada, funcoesDaEquipe, montarParadas } from "./FormParada";
import type { OcorrenciaNaTela } from "./OcorrenciasEfetivo";

export type EstadoFoto = "enviando" | "falhou";

export type PropsPainelParadas = {
  /** null = "Ver tudo": todas as paradas abertas, só leitura. */
  responsavelId: string | null;
  /** Todas as ocorrências do turno (o painel filtra as paradas abertas). */
  ocorrencias: OcorrenciaNaTela[];
  nome: (id: string | null) => string;
  /** Caminho da foto → URL assinada. */
  fotos: Record<string, string>;
  estadoFoto: Record<string, EstadoFoto>;
  contexto: { obra: string; data: string; periodo: Periodo; whatsapp: string | null };
  /** Efetivo da equipe (formulário "Avisar parada": o padrão é a equipe toda). */
  efetivo: { funcao: string; quantidade: number }[];
  /** Atividades da equipe no turno (aviso pergunta qual parou; cartão mostra o nome). */
  atividades: AtividadeRef[];
  destinos: ResponsavelRef[];
  somenteLeitura?: boolean;
  /** Turno do planejador: todas as equipes, com "Voltamos a trabalhar" e WhatsApp (avisar é pelo efetivo de cada equipe). */
  planejador?: boolean;
  /** Planejador: pode avisar por qualquer equipe (escolhe a equipe antes). */
  criar: (d: DadosOcorrencia, foto: File | null) => void;
  encerrar: (id: string, hora: string) => void;
  tentarFoto: (id: string) => void;
  /** Foto depois (parada já registrada, sem foto). */
  anexarFoto?: (id: string, foto: File) => void;
};

const botao =
  "inline-flex min-h-12 items-center justify-center rounded-botao border border-operacional bg-superficie px-3 font-semibold text-primaria hover:bg-primaria-clara";
const botaoAlerta =
  "min-h-12 rounded-botao border-2 border-alerta bg-superficie px-3 text-base font-semibold text-texto hover:bg-alerta/10";
/** "Equipe toda voltou a trabalhar" (encerra todas as paradas abertas da equipe). */
const TODAS = "__todas__";
const campo =
  "min-h-12 rounded-botao border border-borda bg-superficie px-3 text-base text-texto focus-visible:outline-2 focus-visible:outline-operacional";

/** Topo do link de campo e do turno: "⚠ Avisar parada" e as paradas em aberto (voltar a trabalhar, WhatsApp, foto). */
export function PainelParadas(p: PropsPainelParadas) {
  const [aberto, setAberto] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [encerrando, setEncerrando] = useState<{ id: string; hora: string } | null>(null);
  const [retomadas, setRetomadas] = useState<string[]>([]);
  const daEquipe = (o: OcorrenciaNaTela) => p.responsavelId === null || o.responsavel_id === p.responsavelId;
  const abertas = p.ocorrencias.filter((o) => o.tipo === "parado" && !o.hora_fim && daEquipe(o));
  // "Avisar parada" grava uma linha por função; a tela mostra o aviso uma vez só (as linhas lançadas juntas).
  const grupos = agruparParadas(abertas);
  const voltaram = agruparRetomadas(p.ocorrencias.filter((o) => retomadas.includes(o.id) && o.hora_fim && !o.pendente));
  const equipe = funcoesDaEquipe(p.efetivo);
  const podeRegistrar = !p.somenteLeitura && p.responsavelId !== null && equipe.length > 0;
  const ctx = (o: OcorrenciaNaTela) => ({ ...p.contexto, equipe: p.nome(o.responsavel_id) });
  // Mais de um aviso aberto da equipe: volta todos de uma vez.
  const podeVoltarTodas =
    !p.somenteLeitura && p.responsavelId !== null && grupos.length > 1 && abertas.every((o) => !o.pendente);

  return (
    <section className="flex flex-col gap-3" aria-label="Paradas">
      {podeRegistrar && !aberto && (
        <button type="button" className={botaoAlerta} onClick={() => { setErro(null); setAberto(true); }}>
          ⚠ Avisar parada
        </button>
      )}
      {aberto && (
        <FormParada
          responsavelId={p.responsavelId}
          funcoes={equipe.map((e) => e.funcao)}
          equipe={equipe}
          atividades={p.atividades}
          destinos={p.destinos}
          cancelar={() => setAberto(false)}
          enviar={(f, foto) => {
            const lista = montarParadas(f, () => crypto.randomUUID());
            if (typeof lista === "string") return setErro(lista);
            setErro(null);
            setAberto(false);
            // A foto vai na primeira parada (a da equipe toda é uma foto só).
            lista.forEach((d, i) => p.criar(d, i === 0 ? foto : null));
          }}
        />
      )}
      {erro && <Aviso tom="alerta">{erro}</Aviso>}

      {podeVoltarTodas && (
        encerrando?.id === TODAS ? (
          <div className="flex flex-wrap items-end gap-2">
            <label className="flex flex-col text-sm text-texto-suave">
              Equipe toda voltou às
              <input type="time" className={campo} value={encerrando.hora} onChange={(e) => setEncerrando({ id: TODAS, hora: e.target.value })} />
            </label>
            <button
              type="button"
              className={botao}
              onClick={() => {
                if (!encerrando.hora) return;
                for (const o of abertas) p.encerrar(o.id, encerrando.hora);
                setRetomadas((r) => [...r, ...abertas.map((o) => o.id)]);
                setEncerrando(null);
              }}
            >
              Confirmar
            </button>
            <button type="button" className="min-h-12 px-2 text-texto-suave underline" onClick={() => setEncerrando(null)}>Cancelar</button>
          </div>
        ) : (
          <button type="button" className={botao} onClick={() => setEncerrando({ id: TODAS, hora: horaAgoraSaoPaulo() })}>
            Equipe toda voltou a trabalhar
          </button>
        )
      )}

      {grupos.map((grupo) => {
        const o = grupo[0];
        const comFoto = grupo.find((x) => x.foto_path);
        const foto = comFoto?.foto_path ? p.fotos[comFoto.foto_path] : undefined;
        const estado = grupo.map((x) => p.estadoFoto[x.id]).find(Boolean);
        const comErroFoto = grupo.find((x) => p.estadoFoto[x.id] === "falhou");
        const confirmada = grupo.every((x) => !x.pendente);
        const total = grupo.reduce((s, x) => s + x.quantidade, 0);
        const atividades = nomesDasAtividades(o.atividade_ids, p.atividades);
        const texto = mensagemParada({ ...ctx(o), o, grupo, aguardando: o.aguardando_responsavel_id ? p.nome(o.aguardando_responsavel_id) : null, atividades });
        const voltar = (hora: string) => {
          for (const x of grupo) p.encerrar(x.id, hora);
          setRetomadas((r) => [...r, ...grupo.map((x) => x.id)]);
        };
        return (
          <div key={o.id} className="flex flex-col gap-2 rounded-cartao border-2 border-perigo bg-perigo/5 p-3" role="status">
            <p className="font-semibold text-texto">
              ⚠ {p.responsavelId === null ? `${p.nome(o.responsavel_id)} · ` : ""}
              {atividades ? `${atividades} · ` : ""}
              {`${quemParou(grupo)} ${descreverOcorrencia({ ...o, quantidade: total }, p.nome).replace(/^\d+ /, "")}`}
            </p>
            {o.observacao && <p className="text-sm text-texto">“{o.observacao}”</p>}
            {/* URL assinada do Storage (privada, curta): sem otimização do next/image. */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {foto && <img src={foto} alt="Foto da parada" className="max-h-40 w-auto self-start rounded-botao" />}
            {estado === "enviando" && <p className="text-sm text-texto-suave">Enviando foto…</p>}
            {estado === "falhou" && comErroFoto && (
              <button type="button" className="self-start text-sm text-perigo underline" onClick={() => p.tentarFoto(comErroFoto.id)}>
                Foto não enviada · tentar de novo
              </button>
            )}
            {comFoto && !estado && !foto && <p className="text-sm text-texto-suave">📷 foto enviada</p>}
            {!comFoto && !estado && confirmada && !p.somenteLeitura && p.anexarFoto && (
              <label className="self-start text-sm text-operacional underline">
                📷 Adicionar foto
                <input
                  type="file"
                  accept="image/*"
                  capture="environment"
                  className="sr-only"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) p.anexarFoto!(o.id, f);
                  }}
                />
              </label>
            )}
            {!confirmada && <p className="text-sm text-texto-suave">Registrando…</p>}
            {confirmada && !p.somenteLeitura && daEquipe(o) && (p.responsavelId !== null || p.planejador) && (
              encerrando?.id === o.id ? (
                <div className="flex flex-wrap items-end gap-2">
                  <label className="flex flex-col text-sm text-texto-suave">
                    Voltaram às
                    <input type="time" className={campo} value={encerrando.hora} onChange={(e) => setEncerrando({ id: o.id, hora: e.target.value })} />
                  </label>
                  <button
                    type="button"
                    className={botao}
                    onClick={() => {
                      if (!encerrando.hora) return;
                      voltar(encerrando.hora);
                      setEncerrando(null);
                    }}
                  >
                    Confirmar
                  </button>
                  <button type="button" className="min-h-12 px-2 text-texto-suave underline" onClick={() => setEncerrando(null)}>Cancelar</button>
                </div>
              ) : (
                <div className="flex flex-wrap gap-2">
                  <button type="button" className={botao} onClick={() => setEncerrando({ id: o.id, hora: horaAgoraSaoPaulo() })}>
                    Voltamos a trabalhar
                  </button>
                  <a className={botao} href={linkWhatsapp(p.contexto.whatsapp, texto)} target="_blank" rel="noopener noreferrer">
                    Avisar no WhatsApp
                  </a>
                </div>
              )
            )}
          </div>
        );
      })}

      {voltaram.map((grupo) => {
        const o = grupo[0];
        const total = grupo.reduce((s, x) => s + x.quantidade, 0);
        return (
          <div key={o.id} className="flex flex-wrap items-center gap-2 rounded-cartao border border-borda p-3">
            <p className="min-w-0 flex-1 text-sm text-texto">{`✅ ${quemParou(grupo)} ${total === 1 ? "voltou" : "voltaram"} às ${horaCurta(o.hora_fim!)}`}</p>
            <a className={botao} href={linkWhatsapp(p.contexto.whatsapp, mensagemRetomada({ ...ctx(o), o, grupo }))} target="_blank" rel="noopener noreferrer">
              Avisar no WhatsApp
            </a>
          </div>
        );
      })}
    </section>
  );
}
