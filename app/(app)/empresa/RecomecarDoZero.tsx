"use client";

import { useActionState, useState } from "react";
import { Aviso } from "@/components/ui/Aviso";
import { Botao } from "@/components/ui/Botao";
import { confirmouApagar, PALAVRA_APAGAR } from "@/lib/dominio/empresa";
import { apagarTodasAsObrasAcao } from "./acoes";

const campo =
  "min-h-12 w-full rounded-botao border border-borda bg-superficie px-3 text-base text-texto focus-visible:outline-2 focus-visible:outline-operacional";

/** Zona de perigo: apaga todas as obras. Só libera o botão com a palavra APAGAR digitada. */
export function RecomecarDoZero() {
  const [aberto, setAberto] = useState(false);
  const [digitado, setDigitado] = useState("");
  const [estado, acao, pendente] = useActionState(apagarTodasAsObrasAcao, null);

  return (
    <div className="flex flex-col gap-3">
      <h2 className="text-lg font-semibold text-perigo">Recomeçar do zero</h2>
      <p className="text-sm text-texto-suave">
        Apaga todas as obras e tudo o que está nelas: semanas, turnos, RDOs, quadro, Lookahead, restrições e fotos. A sua conta,
        o login e o nome da empresa continuam. Não dá para desfazer.
      </p>
      {!aberto ? (
        <Botao type="button" variante="secundario" className="self-start" onClick={() => setAberto(true)}>
          Apagar todas as obras…
        </Botao>
      ) : (
        <form action={acao} className="flex flex-col gap-3">
          <label className="text-sm font-medium">
            Para confirmar, digite {PALAVRA_APAGAR}
            <input
              type="text"
              name="confirmacao"
              className={campo}
              value={digitado}
              autoComplete="off"
              autoFocus
              onChange={(e) => setDigitado(e.target.value)}
            />
          </label>
          {estado && !estado.ok && <Aviso tom="perigo">{estado.erro}</Aviso>}
          <div className="flex flex-wrap gap-3">
            <Botao type="submit" variante="perigo" disabled={!confirmouApagar(digitado)} carregando={pendente}>
              Apagar todas as obras
            </Botao>
            <Botao
              type="button"
              variante="discreto"
              disabled={pendente}
              onClick={() => {
                setAberto(false);
                setDigitado("");
              }}
            >
              Cancelar
            </Botao>
          </div>
        </form>
      )}
    </div>
  );
}
