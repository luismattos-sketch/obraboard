"use client";

import { useActionState, useState } from "react";
import { Aviso } from "@/components/ui/Aviso";
import { Botao } from "@/components/ui/Botao";
import { valorAssinatura, type Ciclo } from "@/lib/dominio/cobranca";
import { formatarReais, PLANOS } from "@/lib/dominio/planos";
import { assinarAcao } from "./acoes";

export function FormAssinar({ emailInicial, fundador }: { emailInicial: string; fundador: boolean }) {
  const [estado, acao, pendente] = useActionState(assinarAcao, null);
  const [plano, setPlano] = useState("obras3");
  const [ciclo, setCiclo] = useState<Ciclo>("mensal");
  const escolhido = PLANOS.find((p) => p.id === plano)!;
  const valor = valorAssinatura(escolhido, ciclo, fundador);

  return (
    <form action={acao} className="flex flex-col gap-5">
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-2 font-semibold text-primaria">Plano</legend>
        {PLANOS.map((p) => (
          <label key={p.id} className="flex cursor-pointer items-center gap-3 rounded-botao border border-borda px-4 py-3 has-[:checked]:border-operacional has-[:checked]:bg-primaria-clara">
            <input type="radio" name="plano" value={p.id} checked={plano === p.id} onChange={() => setPlano(p.id)} />
            <span className="flex-1">{p.nome}</span>
            <span className="text-sm text-texto-suave">{formatarReais(fundador ? p.mensalFundador : p.mensal)}/mês</span>
          </label>
        ))}
      </fieldset>
      <fieldset className="flex gap-4">
        <legend className="mb-2 font-semibold text-primaria">Cobrança</legend>
        {(["mensal", "anual"] as const).map((c) => (
          <label key={c} className="flex cursor-pointer items-center gap-2">
            <input type="radio" name="ciclo" value={c} checked={ciclo === c} onChange={() => setCiclo(c)} />
            {c === "mensal" ? "Mensal" : "Anual (2 meses grátis)"}
          </label>
        ))}
      </fieldset>
      <p className="text-lg">
        <strong className="text-primaria">Você paga {formatarReais(valor)}/{ciclo === "mensal" ? "mês" : "ano"}</strong>
        {fundador && <span className="ml-2 text-sm text-texto-suave">preço de fundador, garantido por 12 meses</span>}
      </p>
      <label className="flex flex-col gap-1">
        <span className="font-semibold text-primaria">E-mail da sua conta Mercado Pago</span>
        <input name="email" type="email" required defaultValue={emailInicial}
          className="min-h-11 rounded-botao border border-borda bg-superficie px-3 text-base" />
        <span className="text-sm text-texto-suave">O pagamento é feito no cartão, na página segura do Mercado Pago.</span>
      </label>
      {estado && !estado.ok && <Aviso tom="perigo">{estado.erro}</Aviso>}
      <Botao type="submit" variante="destaque" carregando={pendente}>Assinar com Mercado Pago</Botao>
    </form>
  );
}
