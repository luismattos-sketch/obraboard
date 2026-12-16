// Lembretes do próximo passo por e-mail (para o dono da conta). Só decide e escreve; quem envia é /api/lembretes-email.
// Sem tabela de enviados: cada regra só vale em dias certos (ex.: 1, 3 e 7 dias depois do cadastro), então a
// rodada diária manda no máximo 1 e-mail por conta por dia, e a chave de idempotência evita repetir no mesmo dia.
import type { EstadoConta } from "./conta";
import type { StatusSemana } from "./programacao";
import type { StatusTurno } from "./tipos";

export type TipoLembreteEmail = "turno_aberto" | "encerrar_semana" | "planejar_semana" | "sem_turno" | "sem_obra";

export type ObraLembrete = {
  id: string;
  nome: string;
  /** Data (YYYY-MM-DD, São Paulo) em que a obra foi criada. */
  criada: string;
  turnos: { id: string; data: string; status: StatusTurno }[];
  semanas: { inicio: string; status: StatusSemana }[];
};

export type ContaLembrete = {
  userId: string;
  email: string;
  /** Data (YYYY-MM-DD, São Paulo) do cadastro. */
  cadastro: string;
  /** Pediu para não receber (user_metadata.lembretes_email === false). */
  semLembretes: boolean;
  estado: EstadoConta | null;
  /** Obras reais abertas (sem a de exemplo e sem as encerradas). */
  obras: ObraLembrete[];
};

export type LembreteEmail = {
  tipo: TipoLembreteEmail;
  userId: string;
  email: string;
  assunto: string;
  /** Parágrafos do corpo (texto puro). */
  paragrafos: string[];
  botao: { rotulo: string; caminho: string };
};

/** Dias (contados do cadastro ou da obra) em que os lembretes de começo saem. */
export const DIAS_DE_COMECO = [1, 3, 7];
/** Horário da rodada diária (São Paulo). */
export const HORA_DA_RODADA = "9h";

export const QUANDO_SAI: Record<TipoLembreteEmail, string> = {
  sem_obra: "1, 3 e 7 dias depois do cadastro, se a conta ainda não tem obra",
  sem_turno: "1, 3 e 7 dias depois de criar a obra, se ela ainda não tem nenhum turno",
  turno_aberto: "no dia seguinte a um turno que foi para o campo e não foi fechado",
  encerrar_semana: "toda segunda-feira, se a semana passada foi programada e não foi fechada",
  planejar_semana: "toda sexta-feira, para quem já programou alguma semana e ainda não planejou a próxima",
};

const PROGRAMADA = new Set<StatusSemana>(["programada", "encerrada"]);
const ddmm = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}`;
const somar = (iso: string, dias: number) => {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + dias);
  return d.toISOString().slice(0, 10);
};
const diasEntre = (de: string, ate: string) => Math.round((Date.parse(`${ate}T00:00:00Z`) - Date.parse(`${de}T00:00:00Z`)) / 86_400_000);
const diaDaSemana = (iso: string) => new Date(`${iso}T00:00:00Z`).getUTCDay(); // 0 = domingo
const segunda = (iso: string) => somar(iso, -((diaDaSemana(iso) + 6) % 7));

const ASSISTENTE = "No app, o botão \"O que fazer agora?\" leva você passo a passo.";

/** O lembrete do dia para a conta (no máximo um), ou null. */
export function lembreteDoDia(c: ContaLembrete, hoje: string): LembreteEmail | null {
  if (c.semLembretes || !c.email || !c.estado || c.estado === "so_consulta") return null;
  const base = { userId: c.userId, email: c.email };
  const dia = diaDaSemana(hoje);
  const ontem = somar(hoje, -1);

  // 1. Turno que foi para o campo ontem e não foi fechado.
  for (const o of c.obras) {
    const t = o.turnos.find((x) => x.data === ontem && (x.status === "em_campo" || x.status === "enviado"));
    if (t) {
      return {
        ...base, tipo: "turno_aberto",
        assunto: `O turno de ${ddmm(t.data)} da obra ${o.nome} ainda não foi fechado`,
        paragrafos: [
          t.status === "enviado"
            ? "A equipe de campo já mandou o que foi feito. Falta você conferir e fechar o turno para o RDO sair em PDF."
            : "O link do turno está com a equipe de campo. Confira o que foi lançado e feche o turno para o RDO sair em PDF.",
          "Leva uns 2 minutos.",
        ],
        botao: { rotulo: "Fechar o turno", caminho: `/obras/${o.id}/turnos/${t.id}` },
      };
    }
  }

  // 2. Segunda-feira: semana passada programada e não fechada.
  if (dia === 1) {
    const anterior = somar(segunda(hoje), -7);
    for (const o of c.obras) {
      if (o.semanas.some((s) => s.inicio === anterior && s.status === "programada")) {
        return {
          ...base, tipo: "encerrar_semana",
          assunto: `Feche a semana passada da obra ${o.nome}`,
          paragrafos: [
            "Diga o motivo de cada atividade que ficou para trás e veja quanto do plano foi cumprido.",
            "Leva uns 5 minutos, e as causas ajudam a planejar melhor esta semana.",
          ],
          botao: { rotulo: "Fechar a semana", caminho: `/obras/${o.id}/programacao/${anterior}` },
        };
      }
    }
  }

  // 3. Sexta-feira: quem já programou alguma semana e ainda não planejou a próxima.
  if (dia === 5) {
    const proxima = somar(segunda(hoje), 7);
    for (const o of c.obras) {
      const jaProgramou = o.semanas.some((s) => PROGRAMADA.has(s.status));
      const prox = o.semanas.find((s) => s.inicio === proxima);
      if (jaProgramou && !(prox && PROGRAMADA.has(prox.status))) {
        return {
          ...base, tipo: "planejar_semana",
          assunto: `Planeje a próxima semana da obra ${o.nome}`,
          paragrafos: [
            `A semana de ${ddmm(proxima)} ainda não tem plano fechado.`,
            "Monte o que cada equipe vai fazer e feche o plano antes de segunda. Assim os turnos já saem prontos.",
          ],
          botao: { rotulo: "Planejar a semana", caminho: `/obras/${o.id}/programacao` },
        };
      }
    }
  }

  // 4. Obra criada há 1, 3 ou 7 dias sem nenhum turno.
  for (const o of c.obras) {
    if (o.turnos.length === 0 && DIAS_DE_COMECO.includes(diasEntre(o.criada, hoje))) {
      return {
        ...base, tipo: "sem_turno",
        assunto: `A obra ${o.nome} está pronta para o primeiro RDO`,
        paragrafos: [
          "Abra o turno de hoje, escreva as atividades e quem comanda cada uma, e mande o link para o campo. No fim do dia, o RDO sai pronto em PDF.",
          "Não precisa planejar a semana antes. " + ASSISTENTE,
        ],
        botao: { rotulo: "Abrir o turno de hoje", caminho: `/obras/${o.id}/turnos/novo` },
      };
    }
  }

  // 5. Conta sem obra, 1, 3 ou 7 dias depois do cadastro.
  if (c.obras.length === 0 && DIAS_DE_COMECO.includes(diasEntre(c.cadastro, hoje))) {
    return {
      ...base, tipo: "sem_obra",
      assunto: "Seu primeiro RDO no Frentia leva uns 5 minutos",
      paragrafos: [
        "Sua conta no Frentia está pronta, mas ainda não tem obra. Para começar, só o nome da obra já basta.",
        ASSISTENTE,
      ],
      botao: { rotulo: "Criar minha obra", caminho: "/obras/nova" },
    };
  }
  return null;
}

/** Corpo em texto puro do e-mail (o mesmo que vai no HTML). */
export function textoDoEmail(l: LembreteEmail, urlApp: string, urlSair: string): string {
  return [
    "Olá!",
    ...l.paragrafos,
    `${l.botao.rotulo}: ${urlApp}${l.botao.caminho}`,
    "Equipe Frentia",
    `Não quer mais receber estes lembretes? ${urlSair}`,
  ].join("\n\n");
}

const escapar = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

export function htmlDoEmail(l: LembreteEmail, urlApp: string, urlSair: string): string {
  const p = (t: string) => `<p style="margin:0 0 16px;font-size:16px;line-height:1.5;color:#263238">${escapar(t)}</p>`;
  return `<!doctype html><html lang="pt-BR"><body style="margin:0;background:#eef2f6;font-family:Arial,Helvetica,sans-serif">
<div style="max-width:560px;margin:0 auto;padding:24px">
<div style="background:#ffffff;border-radius:12px;padding:24px">
<p style="margin:0 0 16px;font-size:20px;font-weight:bold;color:#002f6c">Frentia</p>
${p("Olá!")}${l.paragrafos.map(p).join("")}
<p style="margin:8px 0 24px"><a href="${escapar(urlApp + l.botao.caminho)}" style="display:inline-block;background:#ff6b00;color:#ffffff;text-decoration:none;font-weight:bold;font-size:16px;padding:12px 20px;border-radius:8px">${escapar(l.botao.rotulo)}</a></p>
${p("Equipe Frentia")}
</div>
<p style="margin:16px 0 0;font-size:12px;color:#546e7a;text-align:center">Você recebe este e-mail porque tem uma conta no Frentia. <a href="${escapar(urlSair)}" style="color:#546e7a">Não quero mais estes lembretes</a></p>
</div></body></html>`;
}

/** Um exemplo de cada lembrete (obra fictícia), para o painel do admin mostrar o texto antes de ligar. */
export function exemplosDeLembrete(): LembreteEmail[] {
  const obra = (o: Partial<ObraLembrete>): ObraLembrete => ({ id: "ID-DA-OBRA", nome: "Galpão Norte", criada: "2026-12-01", turnos: [], semanas: [], ...o });
  const conta = (obras: ObraLembrete[], cadastro = "2026-12-01"): ContaLembrete =>
    ({ userId: "u", email: "cliente@exemplo.com", cadastro, semLembretes: false, estado: "teste", obras });
  const casos: [ContaLembrete, string][] = [
    [conta([]), "2026-12-02"],
    [conta([obra({})]), "2026-12-02"],
    [conta([obra({ turnos: [{ id: "ID-DO-TURNO", data: "2026-12-15", status: "enviado" }] })]), "2026-12-16"],
    [conta([obra({ turnos: [{ id: "t", data: "2026-12-08", status: "fechado" }], semanas: [{ inicio: "2026-12-07", status: "programada" }] })]), "2026-12-14"],
    [conta([obra({ turnos: [{ id: "t", data: "2026-12-08", status: "fechado" }], semanas: [{ inicio: "2026-12-14", status: "programada" }] })]), "2026-12-18"],
  ];
  return casos.flatMap(([c, hoje]) => lembreteDoDia(c, hoje) ?? []);
}
