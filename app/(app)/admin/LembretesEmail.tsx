import { Cartao } from "@/components/ui/Cartao";
import { Selo } from "@/components/ui/Selo";
import { lembretesDeHoje } from "@/lib/db/lembretesEmail";
import { exemplosDeLembrete, HORA_DA_RODADA, QUANDO_SAI, type LembreteEmail } from "@/lib/dominio/lembretesEmail";

/** Painel do admin: os lembretes do próximo passo por e-mail (texto, quando saem e quem receberia hoje). */
export async function LembretesEmailAdmin() {
  const ligado = process.env.LEMBRETES_EMAIL_LIGADO === "sim";
  let hoje: LembreteEmail[] | null = null;
  try {
    hoje = await lembretesDeHoje();
  } catch (e) {
    console.error("LembretesEmailAdmin:", e);
  }
  return (
    <Cartao className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="text-lg font-semibold text-primaria">Lembretes do próximo passo por e-mail</h2>
        <Selo tom={ligado ? "sucesso" : "neutro"}>{ligado ? "Ligados" : "Desligados"}</Selo>
      </div>
      <p className="text-sm text-texto-suave">
        Saem uma vez por dia, às {HORA_DA_RODADA} de Brasília, no máximo um por conta, para o e-mail do dono. Contas em “só consulta” e quem
        tocou em “Não quero mais estes lembretes” não recebem.
        {!ligado && " Enquanto estiverem desligados, nada é enviado."}
      </p>
      <div>
        <h3 className="font-semibold text-texto">{ligado ? "Saem hoje" : "Sairiam hoje"}</h3>
        {hoje === null ? (
          <p className="text-sm text-perigo">Não deu para calcular agora.</p>
        ) : hoje.length === 0 ? (
          <p className="text-sm text-texto-suave">Nenhum lembrete hoje.</p>
        ) : (
          <ul className="flex flex-col gap-1 text-sm">
            {hoje.map((l) => <li key={l.userId}><span className="font-semibold">{l.email}</span>: {l.assunto}</li>)}
          </ul>
        )}
      </div>
      <details>
        <summary className="cursor-pointer font-semibold text-operacional">Ver o texto de cada lembrete</summary>
        <ul className="mt-2 flex flex-col gap-3">
          {exemplosDeLembrete().map((l) => (
            <li key={l.tipo} className="rounded-cartao border border-borda p-3 text-sm">
              <p className="text-texto-suave">Sai {QUANDO_SAI[l.tipo]}.</p>
              <p className="mt-1 font-semibold">Assunto: {l.assunto}</p>
              <p className="mt-1">Olá!</p>
              {l.paragrafos.map((p) => <p key={p} className="mt-1">{p}</p>)}
              <p className="mt-1">[Botão: {l.botao.rotulo}]</p>
              <p className="mt-1">Equipe Frentia</p>
            </li>
          ))}
        </ul>
      </details>
    </Cartao>
  );
}
