import type { Metadata } from "next";
import type { ReactNode } from "react";
import Image from "next/image";
import Link from "next/link";
import { classesBotao } from "@/components/ui/Botao";
import { Cartao } from "@/components/ui/Cartao";
import { CONFIANCA, DORES, MENSAGEM_WHATSAPP, PASSOS, PERGUNTAS } from "@/components/vendas/conteudo";
import { anual, DIAS_TESTE, formatarReais, linkWhatsapp, PLANOS } from "@/lib/dominio/planos";

export const metadata: Metadata = {
  title: "Frentia — sua obra industrial no prazo e tudo registrado",
  description:
    "Planeje a semana, veja na hora o que travou e tenha prova de cada parada e serviço extra. Teste 30 dias grátis, sem cartão.",
};

const CTA = `Testar ${DIAS_TESTE} dias grátis`;
const ZAP = linkWhatsapp(MENSAGEM_WHATSAPP);

function BotaoTeste() {
  return (
    <Link href="/cadastro" className={classesBotao("destaque")}>
      {CTA}
    </Link>
  );
}

function BotaoWhatsapp({ variante = "secundario" }: { variante?: "secundario" | "discreto" }) {
  return (
    <a href={ZAP} target="_blank" rel="noopener noreferrer" className={classesBotao(variante)}>
      Falar no WhatsApp
    </a>
  );
}

function Secao({ titulo, children, id }: { titulo: string; children: ReactNode; id?: string }) {
  return (
    <section id={id} className="mx-auto w-full max-w-5xl px-4 py-12">
      <h2 className="mb-6 text-2xl font-bold text-primaria sm:text-3xl">{titulo}</h2>
      {children}
    </section>
  );
}

export default function Home() {
  return (
    <div className="flex min-h-screen flex-col">
      <header className="mx-auto flex w-full max-w-5xl items-center justify-between px-4 py-4">
        <Image src="/frentia-logo.png" alt="Frentia" width={128} height={33} priority />
        <Link href="/login" className="text-sm font-semibold text-operacional underline">
          Entrar
        </Link>
      </header>

      <main className="flex-1">
        <section className="mx-auto max-w-5xl px-4 pb-10 pt-8 text-center sm:pt-16">
          <h1 className="text-3xl font-bold tracking-tight text-primaria sm:text-5xl">
            Sua obra industrial no prazo — e tudo registrado.
          </h1>
          <p className="mx-auto mt-4 max-w-2xl text-lg text-texto-suave">
            Planeje a semana com a equipe, veja na hora o que travou e tenha prova de cada parada e serviço extra.
            Feito para empreiteiras de montagem, manutenção e paradas.
          </p>
          <div className="mx-auto mt-8 flex max-w-sm flex-col items-stretch gap-2 sm:items-center">
            <BotaoTeste />
            <p className="text-sm text-texto-suave">Sem cartão · até 3 obras · tudo liberado</p>
          </div>
        </section>

        <Secao titulo="O que custa caro na obra">
          <div className="grid gap-4 sm:grid-cols-3">
            {DORES.map((d) => (
              <Cartao key={d.titulo}>
                <h3 className="text-lg font-semibold text-primaria">{d.titulo}</h3>
                <p className="mt-2 text-sm text-texto-suave">{d.texto}</p>
              </Cartao>
            ))}
          </div>
        </Secao>

        <Secao titulo="Como funciona">
          <ol className="flex flex-col gap-10">
            {PASSOS.map((p, i) => (
              <li key={p.titulo} className="grid items-center gap-4 sm:grid-cols-2 sm:gap-8">
                <div>
                  <span className="mb-3 inline-flex size-8 items-center justify-center rounded-full bg-primaria-clara text-sm font-bold text-primaria">
                    {i + 1}
                  </span>
                  <h3 className="text-xl font-semibold text-primaria">{p.titulo}</h3>
                  <p className="mt-2 text-texto-suave">{p.texto}</p>
                </div>
                <Image
                  src={p.imagem.src}
                  alt={p.imagem.alt}
                  width={p.imagem.largura}
                  height={p.imagem.altura}
                  sizes="(min-width: 640px) 480px, 100vw"
                  className={`h-auto rounded-cartao border border-borda shadow-sm ${p.imagem.largura < 600 ? "mx-auto max-h-[480px] w-auto" : "w-full"}`}
                />
              </li>
            ))}
          </ol>
        </Secao>

        <Secao titulo="Para quem é">
          <p className="max-w-3xl text-lg text-texto-suave">
            Empreiteiras de montagem eletromecânica, manutenção industrial e paradas de fábrica. Para o planejador que
            conduz a semana e para o dono ou gerente que precisa ver o resultado, sem depender de consultoria.
          </p>
        </Secao>

        <Secao titulo="Preços por obra ativa" id="precos">
          <p className="mb-6 text-texto-suave">
            Preço de fundador para os primeiros clientes, garantido por 12 meses. Tudo incluído em todos os planos: IA,
            quadro na TV, diário de obra em PDF, Relatório da Obra e o logo da sua empresa.
          </p>
          <div className="grid gap-4 sm:grid-cols-3">
            {PLANOS.map((p) => (
              <Cartao key={p.id} className="flex flex-col gap-2">
                <h3 className="text-lg font-semibold text-primaria">{p.nome}</h3>
                <p className="text-sm text-texto-suave">
                  <s>{formatarReais(p.mensal)}</s>
                </p>
                <p>
                  <span className="text-3xl font-bold text-primaria">{formatarReais(p.mensalFundador)}</span>
                  <span className="text-texto-suave">/mês</span>
                </p>
                <p className="text-sm text-texto-suave">ou {formatarReais(anual(p.mensalFundador))} por ano (2 meses grátis)</p>
              </Cartao>
            ))}
          </div>
          <div className="mt-6 flex flex-col items-stretch gap-3 sm:flex-row sm:items-center">
            <BotaoTeste />
            <p className="text-sm text-texto-suave">Mais de 5 obras? Fale com a gente.</p>
            <BotaoWhatsapp variante="discreto" />
          </div>
        </Secao>

        <Secao titulo="Sem risco para testar">
          <ul className="grid gap-3 sm:grid-cols-2">
            {CONFIANCA.map((c) => (
              <li key={c} className="flex items-start gap-2 text-texto">
                <span aria-hidden className="font-bold text-sucesso">✓</span>
                {c}
              </li>
            ))}
          </ul>
          <div className="mt-6 max-w-xs">
            <BotaoWhatsapp />
          </div>
        </Secao>

        <Secao titulo="Perguntas frequentes">
          <div className="flex flex-col gap-2">
            {PERGUNTAS.map((q) => (
              <details key={q.p} className="rounded-cartao border border-borda bg-superficie px-4 py-3">
                <summary className="cursor-pointer font-semibold text-primaria">{q.p}</summary>
                <p className="mt-2 text-texto-suave">{q.r}</p>
              </details>
            ))}
          </div>
        </Secao>

        <section className="mx-auto max-w-5xl px-4 pb-16 pt-4 text-center">
          <h2 className="text-2xl font-bold text-primaria">Comece pela próxima semana da sua obra.</h2>
          <div className="mx-auto mt-6 flex max-w-sm flex-col items-stretch gap-2 sm:items-center">
            <BotaoTeste />
            <p className="text-sm text-texto-suave">30 dias grátis, sem cartão.</p>
          </div>
        </section>
      </main>

      <footer className="border-t border-borda py-6 text-center text-sm text-texto-suave">
        <Link href="/termos" className="underline">Termos de uso</Link>
        {" · "}
        <Link href="/privacidade" className="underline">Política de privacidade</Link>
      </footer>
    </div>
  );
}
