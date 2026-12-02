import { BotaoAjuda } from "@/components/ajuda/BotaoAjuda";
import { Cartao } from "@/components/ui/Cartao";
import { Aviso } from "@/components/ui/Aviso";
import { obterSituacaoConta } from "@/lib/db/conta";
import { AVISO_TESTE_TERMINADO, ERRO_LIMITE_OBRAS } from "@/lib/db/mensagens";
import { criarClienteServidor } from "@/lib/supabase/servidor";
import { FormNovaObra } from "./formulario";

export default async function NovaObraPage() {
  const conta = await obterSituacaoConta(await criarClienteServidor());
  const abertas = conta ? conta.obras.filter((o) => !o.encerrada).length : 0;
  const semVaga = conta !== null && abertas >= conta.limite;
  return (
    <Cartao className="mx-auto w-full max-w-lg">
      <div className="flex items-start justify-between gap-2 mb-4">
        <h1 className="text-titulo font-semibold text-primaria">Nova obra</h1>
        <BotaoAjuda tela="obras" />
      </div>
      {semVaga ? <Aviso tom="alerta">{conta?.estado === "so_consulta" ? AVISO_TESTE_TERMINADO : ERRO_LIMITE_OBRAS}</Aviso> : <FormNovaObra />}
    </Cartao>
  );
}
