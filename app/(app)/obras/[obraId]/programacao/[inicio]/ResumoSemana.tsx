"use client";

import { useState, useTransition } from "react";
import { Aviso } from "@/components/ui/Aviso";
import { Botao, classesBotao } from "@/components/ui/Botao";
import { Cartao } from "@/components/ui/Cartao";
import type { TextoResumo } from "@/lib/db/resumosSemana";
import { linhasDosNumeros, mensagemResumo, rotuloSemana, type NumerosSemana } from "@/lib/dominio/resumoSemana";
import { linkWhatsapp } from "@/lib/dominio/whatsapp";
import { apagarResumoAcao, gerarResumoAcao, salvarResumoAcao, type RespostaResumo } from "./acoesResumo";

const quando = (iso: string) =>
  new Date(iso).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });

/** Item 10.10: resumo da semana encerrada. Números do código; a IA redige; o planejador revisa, salva e repassa. */
export function ResumoSemana({
  obraId,
  inicio,
  obraNome,
  numeros,
  salvo,
  ia,
}: {
  obraId: string;
  inicio: string;
  obraNome: string;
  numeros: NumerosSemana;
  salvo: TextoResumo | null;
  ia: boolean;
}) {
  const [texto, setTexto] = useState(salvo?.texto ?? "");
  const [salvoTexto, setSalvoTexto] = useState(salvo?.texto ?? "");
  const [salvoEm, setSalvoEm] = useState<string | null>(salvo?.texto ? salvo.editado_em : null);
  const [daIA, setDaIA] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [copiado, setCopiado] = useState(false);
  const [pendente, iniciar] = useTransition();

  const aplicar = (r: RespostaResumo, gerado = false) => {
    if (!r.ok) return setErro(r.erro);
    setErro(null);
    setTexto(r.texto);
    setDaIA(gerado);
    if (!gerado) {
      setSalvoEm(r.salvo?.editado_em ?? null);
      setSalvoTexto(r.salvo?.texto ?? "");
    }
  };

  const semTurno = numeros.turnosFechados === 0;
  const gerar = () => {
    if (texto.trim() && !window.confirm("Gerar um texto novo no lugar deste? O texto atual só muda depois que você salvar.")) return;
    iniciar(async () => aplicar(await gerarResumoAcao(obraId, inicio), true));
  };
  const salvar = () => iniciar(async () => aplicar(await salvarResumoAcao(obraId, inicio, texto, daIA)));
  const apagar = () => {
    if (!window.confirm("Apagar o texto salvo do resumo desta semana?")) return;
    iniciar(async () => aplicar(await apagarResumoAcao(obraId, inicio)));
  };
  const mudou = texto.trim() !== salvoTexto.trim();
  // A mensagem leva o texto salvo (o que está na caixa sem salvar ainda não foi revisado).
  const mensagem = mensagemResumo({ obra: obraNome, inicio, numeros, texto: salvoTexto || null });
  const copiar = async () => {
    try {
      await navigator.clipboard.writeText(mensagem);
      setCopiado(true);
      setTimeout(() => setCopiado(false), 2000);
    } catch {
      setErro("Não deu para copiar. Selecione o texto e copie à mão.");
    }
  };

  return (
    <Cartao className="flex flex-col gap-3">
      <h2 className="text-lg font-semibold text-primaria">Resumo da semana {rotuloSemana(inicio)}</h2>
      <ul className="flex flex-col gap-1 text-sm text-texto">
        {linhasDosNumeros(numeros).map((l) => (
          <li key={l}>{l}</li>
        ))}
      </ul>
      {texto || salvoEm ? (
        <textarea
          aria-label="Texto do resumo"
          value={texto}
          onChange={(e) => setTexto(e.target.value)}
          rows={6}
          maxLength={4000}
          className="rounded-botao border border-borda bg-superficie px-3 py-2 text-base text-texto focus-visible:outline-2 focus-visible:outline-operacional"
        />
      ) : null}
      {salvoEm && !mudou && <p className="text-xs text-texto-suave">Salvo em {quando(salvoEm)}</p>}
      {mudou && texto.trim() && <p className="text-xs text-alerta">Não salvo</p>}
      {ia && semTurno && <p className="text-sm text-texto-suave">Não há turno fechado nesta semana.</p>}
      <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
        {ia && (
          <Botao type="button" variante="secundario" onClick={gerar} carregando={pendente} disabled={semTurno}>
            {texto.trim() ? "Gerar de novo" : "Gerar com IA"}
          </Botao>
        )}
        {mudou && texto.trim() && (
          <Botao type="button" onClick={salvar} carregando={pendente}>
            Salvar texto
          </Botao>
        )}
        {salvoEm && (
          <Botao type="button" variante="secundario" onClick={apagar} disabled={pendente}>
            Apagar texto
          </Botao>
        )}
      </div>
      <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
        <Botao type="button" variante="secundario" onClick={copiar}>
          {copiado ? "Copiado ✓" : "Copiar"}
        </Botao>
        <a href={linkWhatsapp(null, mensagem)} target="_blank" rel="noopener noreferrer" className={classesBotao("secundario")}>
          Enviar no WhatsApp
        </a>
      </div>
      {erro && <Aviso tom="alerta">{erro}</Aviso>}
    </Cartao>
  );
}
