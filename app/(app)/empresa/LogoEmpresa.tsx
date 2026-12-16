"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Aviso } from "@/components/ui/Aviso";
import { Botao, classesBotao } from "@/components/ui/Botao";
import { ERRO_LOGO_CONTA, ERRO_LOGO_REDUZIR, validarLogoEscolhido } from "@/lib/dominio/logo";
import { enviarLogoAcao, removerLogoAcao } from "./acoes";
import { reduzirLogo } from "./reduzirLogo";

type Props = { url: string | null; liberado: boolean; dono: boolean };

/** 7.3: o logo que sai no cabeçalho do RDO, do lote do mês e do relatório da obra, no lugar do Frentia. */
export function LogoEmpresa({ url, liberado, dono }: Props) {
  const router = useRouter();
  const entrada = useRef<HTMLInputElement>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [salvo, setSalvo] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const [pendente, iniciar] = useTransition();

  async function escolher(arquivo: File | null) {
    setErro(null);
    setSalvo(null);
    const v = validarLogoEscolhido(arquivo);
    if (!v.ok) return setErro(v.erro);
    setEnviando(true);
    try {
      let reduzido: Blob;
      try {
        reduzido = await reduzirLogo(arquivo!);
      } catch {
        return setErro(ERRO_LOGO_REDUZIR);
      }
      const form = new FormData();
      form.append("logo", reduzido, reduzido.type === "image/png" ? "logo.png" : "logo.jpg");
      const r = await enviarLogoAcao(form);
      if (!r.ok) return setErro(r.erro);
      setSalvo("Logo salvo ✓ Os próximos PDFs já saem com ele.");
      router.refresh();
    } finally {
      setEnviando(false);
      if (entrada.current) entrada.current.value = "";
    }
  }

  function tirar() {
    setErro(null);
    setSalvo(null);
    iniciar(async () => {
      const r = await removerLogoAcao();
      if (!r.ok) return setErro(r.erro);
      setSalvo("Logo tirado. Os PDFs voltam a sair com o logo do Frentia.");
      router.refresh();
    });
  }

  return (
    <div className="flex flex-col gap-3">
      <div>
        <h2 className="text-sm font-medium">Logo da empresa (aparece no RDO)</h2>
        <p className="text-sm text-texto-suave">
          Sai no cabeçalho do RDO, do arquivo do mês e do relatório da obra, no lugar do logo do Frentia. PNG ou JPG de até 2 MB; o Frentia reduz a imagem sozinho.
        </p>
      </div>
      {url ? (
        // URL assinada do Storage (privada, curta): sem otimização do next/image.
        // eslint-disable-next-line @next/next/no-img-element
        <img src={url} alt="Logo da empresa" className="max-h-16 w-auto max-w-full self-start rounded-botao border border-borda bg-white p-2" />
      ) : (
        <p className="text-sm text-texto">Hoje os PDFs saem com o logo do Frentia.</p>
      )}
      {!liberado && <Aviso tom="info">{ERRO_LOGO_CONTA}</Aviso>}
      {!dono && <p className="text-sm text-texto-suave">Só o dono da empresa pode trocar o logo.</p>}
      {liberado && dono && (
        <div className="flex flex-wrap items-center gap-3">
          <label className={`${classesBotao("secundario")} cursor-pointer ${enviando ? "pointer-events-none opacity-60" : ""}`}>
            {enviando ? "Enviando…" : url ? "Trocar logo" : "Enviar logo"}
            <input
              ref={entrada}
              type="file"
              accept="image/png,image/jpeg"
              className="sr-only"
              disabled={enviando}
              onChange={(e) => void escolher(e.target.files?.[0] ?? null)}
            />
          </label>
          {url && (
            <Botao type="button" variante="discreto" carregando={pendente} disabled={enviando} onClick={tirar}>
              Tirar logo
            </Botao>
          )}
        </div>
      )}
      {erro && <Aviso tom="perigo">{erro}</Aviso>}
      {salvo && <p role="status" className="text-sm text-sucesso">{salvo}</p>}
    </div>
  );
}
