/** Painel de administração: regras puras (quem é admin, estender teste, lista e resumo das contas). */
import { situacaoConta, type DadosConta, type SituacaoConta } from "./conta";

const DIA_MS = 86_400_000;

/** Admin = e-mail presente em ADMIN_EMAILS (vírgulas, sem diferenciar maiúsculas). Lista vazia → ninguém. */
export function ehAdmin(email: string | null | undefined, lista: string | undefined): boolean {
  const alvo = email?.trim().toLowerCase();
  if (!alvo || !lista) return false;
  return lista.split(",").map((e) => e.trim().toLowerCase()).filter(Boolean).includes(alvo);
}

/** Novo fim do teste: soma a partir do fim atual, ou de agora se já venceu. */
export function novoTesteAte(atual: string, agora: Date, dias: number): string {
  const base = Math.max(agora.getTime(), Date.parse(atual) || 0);
  return new Date(base + dias * DIA_MS).toISOString();
}

export type UsuarioBruto = { id: string; email: string; criado_em: string; ultimo_login: string | null };
export type EmpresaBruta = DadosConta & {
  id: string; nome: string; criado_em: string; user_id: string; obras_abertas: number; ultimo_uso: string | null;
  /** Obra de exemplo (7.4): já existe, vai ser gerada na próxima entrada, ou a conta não tem. */
  exemplo?: EstadoExemplo;
};
/** Obra de exemplo de uma conta: "tem" (existe), "pendente" (gera na próxima entrada em /obras), "nao". */
export type EstadoExemplo = "tem" | "pendente" | "nao";

/** Estado da obra de exemplo a partir da marca na empresa e da existência da obra. */
export function estadoExemplo(geradoEm: string | null, temObra: boolean): EstadoExemplo {
  if (temObra) return "tem";
  return geradoEm === null ? "pendente" : "nao";
}

export type ContaAdmin = {
  userId: string; email: string; empresaId: string | null; empresa: string; cadastro: string;
  ultimoLogin: string | null; ultimoUso: string | null; obrasAbertas: number; situacao: SituacaoConta | null; cortesia: boolean;
  exemplo: EstadoExemplo;
};

export function montarContas(usuarios: UsuarioBruto[], empresas: EmpresaBruta[], agora: Date): ContaAdmin[] {
  const porUsuario = new Map(empresas.map((e) => [e.user_id, e]));
  return usuarios
    .map((u): ContaAdmin => {
      const e = porUsuario.get(u.id);
      return {
        userId: u.id, email: u.email, empresaId: e?.id ?? null, empresa: e?.nome || "(sem empresa)",
        cadastro: u.criado_em, ultimoLogin: u.ultimo_login, ultimoUso: e?.ultimo_uso ?? null,
        obrasAbertas: e?.obras_abertas ?? 0, situacao: e ? situacaoConta(e, agora) : null, cortesia: e?.cortesia ?? false,
        exemplo: e?.exemplo ?? "nao",
      };
    })
    .sort((a, b) => Date.parse(b.cadastro) - Date.parse(a.cadastro));
}

export type ResumoAdmin = { novos7: number; usando7: number; teste: number; pagantes: number; cortesia: number; soConsulta: number };

export function resumoContas(contas: ContaAdmin[], agora: Date): ResumoAdmin {
  const limite = agora.getTime() - 7 * DIA_MS;
  const r: ResumoAdmin = { novos7: 0, usando7: 0, teste: 0, pagantes: 0, cortesia: 0, soConsulta: 0 };
  for (const c of contas) {
    if (Date.parse(c.cadastro) >= limite) r.novos7++;
    if (c.ultimoUso && Date.parse(c.ultimoUso) >= limite) r.usando7++;
    switch (c.situacao?.estado) {
      case "teste": r.teste++; break;
      case "assinante": r.pagantes++; break;
      case "cortesia": r.cortesia++; break;
      case "so_consulta": r.soConsulta++; break;
    }
  }
  return r;
}

export function rotuloSituacao(s: SituacaoConta | null): string {
  switch (s?.estado) {
    case "teste": return `Teste (${s.diasRestantes}d)`;
    case "assinante": return `Assinante ${s.limite} ${s.limite === 1 ? "obra" : "obras"}`;
    case "cortesia": return "Cortesia";
    case "so_consulta": return "Só consulta";
    default: return "—";
  }
}

/** "hoje" / "ontem" / "há N dias" / "nunca", pelo tempo decorrido. */
export function rotuloUltimoUso(iso: string | null, agora: Date): string {
  if (!iso) return "nunca";
  const dias = Math.max(0, Math.floor((agora.getTime() - Date.parse(iso)) / DIA_MS));
  return dias === 0 ? "hoje" : dias === 1 ? "ontem" : `há ${dias} dias`;
}
