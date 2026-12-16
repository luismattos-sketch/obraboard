import Link from "next/link";
import { classesBotao } from "@/components/ui/Botao";
import { Cartao } from "@/components/ui/Cartao";

/**
 * Primeiro uso: guias curtos para quem não conhece o método.
 * `ComeceAqui` vai no topo da obra de exemplo; `PrimeiroRdo` substitui o roteiro numa obra sem turnos.
 */
export function ComeceAqui({ obraId, turnoHojeId }: { obraId: string; turnoHojeId: string | null }) {
  const obra = `/obras/${obraId}`;
  const passos = [
    {
      texto: "Abra o turno de hoje e veja as atividades do dia, quem comanda cada uma e o link que vai para o campo.",
      href: turnoHojeId ? `${obra}/turnos/${turnoHojeId}` : `${obra}#turnos`,
      rotulo: "Abrir o turno de hoje",
    },
    { texto: "Veja um RDO pronto, montado com o que o campo registrou.", href: `${obra}/rdos`, rotulo: "Ver os RDOs" },
    { texto: "Veja quanto do plano de cada semana foi cumprido e por que o resto ficou para trás.", href: `${obra}/analise`, rotulo: "Ver o resultado da semana" },
  ];
  return (
    <Cartao className="flex flex-col gap-3 border-l-4 border-l-destaque">
      <div>
        <h2 className="text-lg font-semibold text-primaria">Comece por aqui (5 minutos)</h2>
        <p className="text-sm text-texto-suave">Esta é uma obra de exemplo, com dados fictícios. Mexa à vontade: nada aqui vai para ninguém.</p>
      </div>
      <ol className="flex list-decimal flex-col gap-2 pl-5">
        {passos.map((p) => (
          <li key={p.rotulo}>
            {p.texto} <Link href={p.href} className="font-semibold text-operacional underline">{p.rotulo}</Link>
          </li>
        ))}
      </ol>
      <div>
        <Link href="/obras/nova" className={classesBotao("destaque")}>Criar minha obra</Link>
      </div>
    </Cartao>
  );
}

export function PrimeiroRdo({ obraId }: { obraId: string }) {
  const obra = `/obras/${obraId}`;
  return (
    <Cartao className="flex flex-col gap-3 border-l-4 border-l-destaque">
      <div>
        <h2 className="text-lg font-semibold text-primaria">Seu primeiro RDO em 3 passos</h2>
        <p className="text-sm text-texto-suave">Não precisa programar a semana antes. Dá para começar só com o dia de hoje.</p>
      </div>
      <ol className="flex list-decimal flex-col gap-2 pl-5">
        <li>Crie o turno de hoje.</li>
        <li>
          Escreva as atividades do dia e quem comanda cada uma. Se não souber a meta, use 1 serviço.
        </li>
        <li>Mande o link para o campo. No fim do dia, confira o que foi feito, e o RDO sai pronto.</li>
      </ol>
      <div className="flex flex-col gap-2 sm:flex-row">
        <Link href={`${obra}/turnos/novo`} className={classesBotao("destaque")}>Começar o turno de hoje</Link>
        <Link href={`${obra}/programacao`} className={classesBotao("secundario")}>Prefiro programar a semana primeiro</Link>
      </div>
    </Cartao>
  );
}
