import { Aviso } from "@/components/ui/Aviso";
import { exigirAdmin, listarContasAdmin } from "@/lib/db/admin";
import { resumoContas, type ContaAdmin } from "@/lib/dominio/admin";
import { ContasAdmin } from "./ContasAdmin";
import { LembretesEmailAdmin } from "./LembretesEmail";

export const metadata = { title: "Administração", robots: { index: false } };

export default async function AdminPage() {
  await exigirAdmin();
  let contas: ContaAdmin[] | null = null;
  try {
    contas = await listarContasAdmin();
  } catch (e) {
    console.error("AdminPage:", e);
  }
  const agora = new Date();

  return (
    <div className="flex min-w-0 flex-col gap-4">
      <h1 className="text-titulo font-semibold text-primaria">Administração</h1>
      {contas === null ? (
        <Aviso tom="perigo">Não foi possível carregar as contas. Tente novamente.</Aviso>
      ) : (
        <>
          <Resumo r={resumoContas(contas, agora)} total={contas.length} />
          <ContasAdmin contas={contas} agoraIso={agora.toISOString()} />
          <LembretesEmailAdmin />
        </>
      )}
    </div>
  );
}

function Resumo({ r, total }: { r: ReturnType<typeof resumoContas>; total: number }) {
  const itens: [string, number][] = [
    ["Contas", total], ["Novas (7 dias)", r.novos7], ["Usando (7 dias)", r.usando7], ["Em teste", r.teste],
    ["Pagantes", r.pagantes], ["Cortesia", r.cortesia], ["Só consulta", r.soConsulta],
  ];
  return (
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-7">
      {itens.map(([rotulo, n]) => (
        <div key={rotulo} className="flex flex-col gap-1 rounded-cartao border border-borda bg-superficie p-3 shadow-sm">
          <span className="text-2xl font-semibold text-primaria">{n}</span>
          <span className="text-sm text-texto-suave">{rotulo}</span>
        </div>
      ))}
    </div>
  );
}
