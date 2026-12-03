import type { Metadata } from "next";
import { Barlow_Condensed } from "next/font/google";
import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import { classesBotao } from "@/components/ui/Botao";
import { ANTES_DEPOIS, DORES, IA, IA_TELA, MENSAGEM_WHATSAPP, PASSOS, PERGUNTAS, type Imagem } from "@/components/vendas/conteudo";
import { FUNDO_PLANTA, Hero } from "@/components/vendas/Hero";
import { anual, DIAS_TESTE, formatarReais, linkWhatsapp, PLANOS } from "@/lib/dominio/planos";

const display = Barlow_Condensed({ subsets: ["latin"], weight: ["600", "700"], display: "swap" });

export const metadata: Metadata = {
  title: "Frentia — sua obra industrial no prazo e tudo registrado",
  description:
    "Planejamento semanal com IA, lançamento pelo celular e prova de cada parada e serviço extra. Teste 30 dias grátis, sem cartão.",
};

const CTA = `Testar ${DIAS_TESTE} dias grátis`;
const ZAP = linkWhatsapp(MENSAGEM_WHATSAPP);
const titulo = `${display.className} text-4xl font-bold leading-none tracking-tight sm:text-5xl`;

function BotaoTeste({ grande = false }: { grande?: boolean }) {
  return (
    <Link href="/cadastro" className={`${classesBotao("destaque")} whitespace-nowrap ${grande ? "px-8 text-lg" : ""}`}>
      {CTA}
    </Link>
  );
}

function BotaoWhatsapp({ claro = false }: { claro?: boolean }) {
  return (
    <a href={ZAP} target="_blank" rel="noopener noreferrer"
      className={claro ? `${classesBotao("secundario")} whitespace-nowrap border-white/40 bg-transparent text-white hover:bg-white/10` : classesBotao("secundario")}>
      Falar no WhatsApp
    </a>
  );
}

function Tela({ img, celular = false, className = "" }: { img: Imagem; celular?: boolean; className?: string }) {
  return (
    <div className={`${celular ? "mx-auto w-48 rounded-[1.6rem] border-[6px] border-[#0a1a33] bg-[#0a1a33] sm:w-56" : "rounded-xl border border-borda bg-white p-1.5"} shadow-xl ${className}`}>
      <Image src={img.src} alt={img.alt} width={img.largura} height={img.altura}
        sizes={celular ? "224px" : "(min-width: 1024px) 600px, 100vw"} className={`h-auto w-full ${celular ? "rounded-[1.1rem]" : "rounded-lg"}`} />
    </div>
  );
}

function Secao({ children, className = "", id }: { children: ReactNode; className?: string; id?: string }) {
  return (
    <section id={id} className={className}>
      <div className="mx-auto max-w-6xl px-4 py-16 sm:py-20">{children}</div>
    </section>
  );
}

export default function Home() {
  return (
    <div className="flex min-h-screen flex-col overflow-x-clip bg-white pb-20 sm:pb-0">
      <header className="sticky top-0 z-30 bg-primaria">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3">
          <span className="rounded-md bg-white px-2 py-1">
            <Image src="/frentia-logo.png" alt="Frentia" width={112} height={29} priority />
          </span>
          <nav className="flex items-center gap-4">
            <a href="#precos" className="hidden text-sm font-semibold text-white/85 hover:text-white sm:inline">Preços</a>
            <Link href="/login" className="text-sm font-semibold text-white/85 underline hover:text-white">Entrar</Link>
            <Link href="/cadastro" className="hidden rounded-botao bg-destaque px-4 py-2 text-sm font-semibold text-white hover:bg-destaque-escura sm:inline">
              Testar grátis
            </Link>
          </nav>
        </div>
      </header>

      <main className="flex-1">
        <Hero cta={CTA} fonteTitulo={display.className} />

        <Secao className="bg-fundo">
          <h2 className={`${titulo} max-w-2xl text-primaria`}>Três coisas que atrasam a obra e custam caro</h2>
          <div className="mt-10 grid gap-6 lg:grid-cols-3">
            {DORES.map((d) => (
              <div key={d.titulo} className="border-l-4 border-destaque bg-white p-6 shadow-sm">
                <h3 className="text-xl font-semibold text-primaria">{d.titulo}</h3>
                <p className="mt-3 text-texto-suave">{d.texto}</p>
              </div>
            ))}
          </div>
        </Secao>

        <section className="bg-primaria text-white" style={FUNDO_PLANTA}>
          <div className="mx-auto grid max-w-6xl items-center gap-12 px-4 py-16 sm:py-20 lg:grid-cols-2">
            <div>
              <p className="inline-flex items-center gap-2 rounded-full border border-white/25 bg-white/10 px-3 py-1 text-sm">
                <span aria-hidden className="size-2 rounded-full bg-destaque" />
                Inteligência artificial incluída em todos os planos
              </p>
              <h2 className={`${titulo} mt-5`}>A IA faz o trabalho chato. Você decide.</h2>
              <ul className="mt-8 flex flex-col gap-6">
                {IA.map((i) => (
                  <li key={i.titulo} className="flex gap-4">
                    <span aria-hidden className="mt-1 flex size-8 shrink-0 items-center justify-center rounded-md bg-destaque text-xs font-bold">IA</span>
                    <div>
                      <h3 className="text-lg font-semibold">{i.titulo}</h3>
                      <p className="mt-1 text-white/75">{i.texto}</p>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
            <Tela img={IA_TELA} className="border-white/20" />
          </div>
        </section>

        <Secao>
          <h2 className={`${titulo} text-primaria`}>Como funciona</h2>
          <ol className="mt-12 flex flex-col gap-16">
            {PASSOS.map((p, i) => {
              const celular = p.imagem.largura < 600;
              return (
                <li key={p.titulo} className="grid items-center gap-8 lg:grid-cols-2">
                  <div className={i % 2 ? "lg:order-2" : ""}>
                    <span className={`${display.className} text-6xl font-bold leading-none text-destaque`}>{i + 1}</span>
                    <h3 className="mt-2 text-2xl font-semibold text-primaria">{p.titulo}</h3>
                    <p className="mt-3 max-w-md text-lg text-texto-suave">{p.texto}</p>
                  </div>
                  <Tela img={p.imagem} celular={celular} />
                </li>
              );
            })}
          </ol>
        </Secao>

        <Secao className="bg-fundo">
          <h2 className={`${titulo} text-primaria`}>Antes e depois do Frentia</h2>
          <div className="mt-10 overflow-hidden rounded-cartao border border-borda bg-white">
            <div className="hidden grid-cols-[10rem_1fr_1fr] bg-primaria-clara text-sm font-semibold text-primaria sm:grid">
              <span className="px-5 py-3" />
              <span className="px-5 py-3">Planilha e WhatsApp</span>
              <span className="px-5 py-3">Com o Frentia</span>
            </div>
            {ANTES_DEPOIS.map((l) => (
              <div key={l.tema} className="grid gap-1 border-t border-borda px-5 py-4 sm:grid-cols-[10rem_1fr_1fr] sm:gap-0 sm:px-0 sm:py-0">
                <span className="font-semibold text-primaria sm:px-5 sm:py-4">{l.tema}</span>
                <span className="text-texto-suave line-through decoration-perigo/50 sm:px-5 sm:py-4">{l.antes}</span>
                <span className="font-medium text-texto sm:px-5 sm:py-4">
                  <span aria-hidden className="mr-1 text-sucesso">✓</span>{l.depois}
                </span>
              </div>
            ))}
          </div>
        </Secao>

        <Secao id="precos">
          <h2 className={`${titulo} text-primaria`}>Preço por obra ativa</h2>
          <p className="mt-4 max-w-2xl text-lg text-texto-suave">
            Preço de fundador para os primeiros clientes, garantido por 12 meses. Todos os planos têm tudo: IA, quadro na
            TV, diário de obra em PDF e Relatório da Obra.
          </p>
          <div className="mt-10 grid gap-6 lg:grid-cols-3">
            {PLANOS.map((p) => {
              const destaque = p.id === "obras3";
              return (
                <div key={p.id}
                  className={`relative flex flex-col rounded-cartao border p-6 ${destaque ? "border-destaque bg-primaria text-white shadow-xl" : "border-borda bg-white"}`}>
                  {destaque && (
                    <span className="absolute -top-3 left-6 rounded-full bg-destaque px-3 py-1 text-xs font-bold text-white">Mais escolhido</span>
                  )}
                  <h3 className={`text-xl font-semibold ${destaque ? "" : "text-primaria"}`}>{p.nome}</h3>
                  <p className={`mt-4 text-sm ${destaque ? "text-white/60" : "text-texto-suave"}`}>
                    de <s>{formatarReais(p.mensal)}</s> por
                  </p>
                  <p className="mt-1">
                    <span className={`${display.className} text-5xl font-bold leading-none`}>{formatarReais(p.mensalFundador)}</span>
                    <span className={destaque ? "text-white/70" : "text-texto-suave"}>/mês</span>
                  </p>
                  <p className={`mt-2 text-sm ${destaque ? "text-white/70" : "text-texto-suave"}`}>
                    ou {formatarReais(anual(p.mensalFundador))} por ano, com 2 meses grátis
                  </p>
                  <div className="mt-6 flex flex-col">
                    <BotaoTeste />
                  </div>
                </div>
              );
            })}
          </div>
          <div className="mt-8 flex flex-col items-start gap-3 rounded-cartao border border-borda p-5 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-texto"><strong className="text-primaria">Mais de 5 obras?</strong> Montamos um plano para o tamanho da sua empresa.</p>
            <BotaoWhatsapp />
          </div>
        </Secao>

        <Secao className="bg-fundo">
          <h2 className={`${titulo} text-primaria`}>Perguntas frequentes</h2>
          <div className="mt-8 flex max-w-3xl flex-col gap-3">
            {PERGUNTAS.map((q) => (
              <details key={q.p} className="group rounded-cartao border border-borda bg-white px-5 py-4">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-semibold text-primaria">
                  {q.p}
                  <span aria-hidden className="text-xl text-operacional transition-transform group-open:rotate-45">+</span>
                </summary>
                <p className="mt-3 text-texto-suave">{q.r}</p>
              </details>
            ))}
          </div>
        </Secao>

        <section className="bg-primaria text-white" style={FUNDO_PLANTA}>
          <div className="mx-auto flex max-w-6xl flex-col items-start gap-6 px-4 py-16 sm:py-20 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <h2 className={titulo}>Comece pela próxima semana da sua obra.</h2>
              <p className="mt-3 text-lg text-white/75">30 dias grátis, sem cartão. Leva 2 minutos para criar a conta.</p>
            </div>
            <div className="flex w-full flex-col gap-3 sm:w-auto sm:flex-row">
              <BotaoTeste grande />
              <BotaoWhatsapp claro />
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-borda py-6 text-center text-sm text-texto-suave">
        <Link href="/termos" className="underline">Termos de uso</Link>
        {" · "}
        <Link href="/privacidade" className="underline">Política de privacidade</Link>
        {" · "}
        <a href="mailto:contato@frentia.com.br" className="underline">contato@frentia.com.br</a>
      </footer>

      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-borda bg-white/95 p-3 backdrop-blur sm:hidden">
        <Link href="/cadastro" className={`${classesBotao("destaque")} w-full`}>{CTA}</Link>
      </div>
    </div>
  );
}
