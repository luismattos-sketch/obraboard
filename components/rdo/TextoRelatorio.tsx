"use client";

import { useEffect, useState, useTransition } from "react";
import { Aviso } from "@/components/ui/Aviso";
import { Botao } from "@/components/ui/Botao";
import {
  apagarTextoAcao,
  gerarTextoAcao,
  lerTextoAcao,
  salvarTextoAcao,
  type RespostaTexto,
} from "@/app/(app)/obras/[obraId]/rdos/acoesTexto";

const quando = (iso: string) =>
  new Date(iso).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });

/** Item 10.9: texto de abertura do Relatório da Obra. A IA redige; o planejador revisa e salva; o PDF usa o salvo. */
export function TextoRelatorio({ obraId, tipo, valor }: { obraId: string; tipo: string; valor: string }) {
  const [texto, setTexto] = useState("");
  const [salvoEm, setSalvoEm] = useState<string | null>(null);
  const [salvoTexto, setSalvoTexto] = useState("");
  const [daIA, setDaIA] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [carregado, setCarregado] = useState(false);
  const [pendente, iniciar] = useTransition();

  const aplicar = (r: RespostaTexto, gerado = false) => {
    if (!r.ok) return setErro(r.erro);
    setErro(null);
    setTexto(r.texto);
    setDaIA(gerado);
    if (!gerado) {
      setSalvoEm(r.salvo?.editado_em ?? null);
      setSalvoTexto(r.salvo?.texto ?? "");
    }
  };

  useEffect(() => {
    let vivo = true;
    lerTextoAcao(obraId, tipo, valor).then((r) => {
      if (!vivo) return;
      aplicar(r);
      setCarregado(true);
    });
    return () => {
      vivo = false;
    };
  }, [obraId, tipo, valor]);

  const gerar = () => {
    if (texto.trim() && !window.confirm("Gerar um texto novo no lugar deste? O texto atual só muda depois que você salvar.")) return;
    iniciar(async () => aplicar(await gerarTextoAcao(obraId, tipo, valor), true));
  };
  const salvar = () => iniciar(async () => aplicar(await salvarTextoAcao(obraId, tipo, valor, texto, daIA)));
  const apagar = () => {
    if (!window.confirm("Apagar o texto salvo deste período? O PDF volta a sair sem o resumo.")) return;
    iniciar(async () => aplicar(await apagarTextoAcao(obraId, tipo, valor)));
  };
  const mudou = texto.trim() !== salvoTexto.trim();

  return (
    <div className="flex flex-col gap-2 rounded-botao border border-borda p-3">
      <h3 className="font-semibold text-texto">Texto de abertura</h3>
      <p className="text-sm text-texto-suave">
        A IA redige um resumo do período só com o que foi registrado, citando o RDO de cada informação. Revise e salve: o PDF usa o
        texto salvo.
      </p>
      {carregado && (texto || salvoEm) ? (
        <textarea
          aria-label="Texto de abertura"
          value={texto}
          onChange={(e) => setTexto(e.target.value)}
          rows={8}
          maxLength={6000}
          className="rounded-botao border border-borda bg-superficie px-3 py-2 text-base text-texto focus-visible:outline-2 focus-visible:outline-operacional"
        />
      ) : null}
      {salvoEm && !mudou && <p className="text-xs text-texto-suave">Salvo em {quando(salvoEm)}</p>}
      {mudou && texto.trim() && <p className="text-xs text-alerta">Não salvo</p>}
      <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
        <Botao type="button" variante="secundario" onClick={gerar} carregando={pendente} disabled={!carregado}>
          {texto.trim() ? "Gerar de novo" : "Gerar texto com IA"}
        </Botao>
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
      {erro && <Aviso tom="alerta">{erro}</Aviso>}
    </div>
  );
}
