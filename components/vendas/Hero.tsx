import Image from "next/image";
import Link from "next/link";
import { classesBotao } from "@/components/ui/Botao";
import { CONFIANCA, HERO_CELULAR, HERO_TELA, NOTAS_IA } from "./conteudo";

/** Grade de planta técnica no fundo azul (a obra antes de existir). */
export const FUNDO_PLANTA = {
  backgroundImage:
    "linear-gradient(rgba(255,255,255,.06) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,.06) 1px, transparent 1px)",
  backgroundSize: "32px 32px",
};

function Check() {
  return (
    <svg aria-hidden viewBox="0 0 20 20" className="size-5 shrink-0 text-destaque" fill="currentColor">
      <path d="M8.1 14.3 3.8 10l1.4-1.4 2.9 2.9 6.7-6.7 1.4 1.4z" />
    </svg>
  );
}

export function Hero({ cta, fonteTitulo }: { cta: string; fonteTitulo: string }) {
  return (
    <section className="relative bg-primaria text-white" style={FUNDO_PLANTA}>
      <div className="mx-auto grid max-w-6xl items-center gap-10 px-4 pb-14 pt-6 sm:pt-10 lg:grid-cols-[1fr_1.1fr] lg:pb-20">
        <div>
          <p className="inline-flex items-center gap-2 rounded-full border border-white/25 bg-white/10 px-3 py-1 text-sm">
            <span aria-hidden className="size-2 rounded-full bg-destaque" />
            Com IA que monta a semana e escreve os relatórios
          </p>
          <h1 className={`${fonteTitulo} mt-5 text-5xl font-bold leading-[0.95] tracking-tight sm:text-6xl lg:text-7xl`}>
            Sua obra industrial no prazo — e tudo registrado.
          </h1>
          <p className="mt-5 max-w-xl text-lg text-white/80">
            Planeje a semana com a equipe, veja na hora o que travou e tenha prova de cada parada e serviço extra.
            Para empreiteiras de montagem, manutenção e paradas.
          </p>
          <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center">
            <Link href="/cadastro" className={`${classesBotao("destaque")} px-8 text-lg`}>
              {cta}
            </Link>
            <span className="text-sm text-white/70">Sem cartão. Até 3 obras, tudo liberado.</span>
          </div>
        </div>

        <div className="relative mx-auto w-full max-w-xl pb-10 pr-6 sm:pr-16">
          <div className="overflow-hidden rounded-xl border border-white/20 bg-white shadow-2xl">
            <div aria-hidden className="flex gap-1.5 bg-[#e6edf7] px-3 py-2">
              <span className="size-2.5 rounded-full bg-[#c5d1e0]" />
              <span className="size-2.5 rounded-full bg-[#c5d1e0]" />
              <span className="size-2.5 rounded-full bg-[#c5d1e0]" />
            </div>
            <Image src={HERO_TELA.src} alt={HERO_TELA.alt} width={HERO_TELA.largura} height={HERO_TELA.altura} priority
              sizes="(min-width: 1024px) 560px, 100vw" className="h-auto w-full" />
          </div>
          <div className="absolute bottom-0 right-0 w-[26%] min-w-24 overflow-hidden rounded-[1.4rem] border-4 border-[#0a1a33] bg-[#0a1a33] shadow-2xl">
            <Image src={HERO_CELULAR.src} alt={HERO_CELULAR.alt} width={HERO_CELULAR.largura} height={HERO_CELULAR.altura}
              sizes="160px" className="h-auto w-full rounded-[1rem]" />
          </div>
          <div className="pointer-events-none absolute -top-4 left-2 hidden w-56 sm:block">
            <NotaIA {...NOTAS_IA[0]} giro="-rotate-2" />
          </div>
          <div className="pointer-events-none absolute bottom-16 -left-4 hidden w-52 lg:block">
            <NotaIA {...NOTAS_IA[1]} giro="rotate-2" />
          </div>
        </div>
      </div>

      <div className="border-t border-white/15 bg-primaria-escura/60">
        <ul className="mx-auto grid max-w-6xl gap-3 px-4 py-5 text-sm sm:grid-cols-2 lg:grid-cols-4">
          {CONFIANCA.map((c) => (
            <li key={c} className="flex items-center gap-2 text-white/90">
              <Check />
              {c}
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

/** Post-it como os do Lookahead: o aviso da IA colado sobre o quadro. */
export function NotaIA({ titulo, texto, giro = "" }: { titulo: string; texto: string; giro?: string }) {
  return (
    <div className={`${giro} rounded-sm border border-postit-livre-borda bg-postit-livre p-3 text-texto shadow-lg`}>
      <p className="flex items-center gap-1.5 text-sm font-bold">
        <span className="rounded bg-primaria px-1.5 py-0.5 text-[11px] font-bold text-white">IA</span>
        {titulo}
      </p>
      <p className="mt-1 text-sm leading-snug">{texto}</p>
    </div>
  );
}
