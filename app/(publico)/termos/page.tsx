import Link from "next/link";

export const metadata = { title: "Termos de uso | Frentia" };

export default function Pagina() {
  return (
    <main className="mx-auto max-w-2xl px-4 py-10">
      <Link href="/" className="text-sm text-operacional underline">Voltar</Link>
      <h1 className="mt-4 text-titulo font-semibold text-primaria">Termos de uso</h1>
      <div className="mt-4 space-y-4 text-texto-suave">
        <p>O Frentia é um serviço para planejamento de turnos, registro de execução e geração de Relatório Diário de Obra (RDO).</p>
        <p>Você é responsável pelas informações que lança e por manter suas credenciais em sigilo. O serviço é oferecido no estado em que se encontra, durante a fase de lançamento, e pode mudar sem aviso prévio.</p>
        <p>Toda conta nova tem 30 dias de teste grátis, sem cartão, com até 3 obras ativas. Quando o teste acaba sem assinatura, ou quando há mais obras do que o plano permite, as obras excedentes ficam só para consulta: você continua vendo e baixando tudo o que registrou, mas não é possível lançar nada novo nelas. Nenhum dado é apagado por isso.</p>
        <p>A assinatura é cobrada automaticamente no cartão, pelo Mercado Pago, a cada mês ou a cada ano, conforme o plano escolhido. O plano mensal pode ser cancelado a qualquer momento e continua valendo até o fim do período já pago. Se você desistir em até 7 dias da primeira cobrança, devolvemos o valor integral (art. 49 do Código de Defesa do Consumidor). No plano anual, a troca de plano acontece na renovação. Se uma cobrança for recusada, você tem 7 dias para regularizar antes de as obras ficarem só para consulta.</p>
        <p>Você pode encerrar o uso a qualquer momento. Dúvidas sobre estes termos podem ser enviadas para{" "}
          <a href="mailto:contato@frentia.com.br" className="text-operacional underline">contato@frentia.com.br</a>.
        </p>
      </div>
    </main>
  );
}
