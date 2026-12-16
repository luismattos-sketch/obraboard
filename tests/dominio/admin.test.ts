import { describe, expect, it } from "vitest";
import { ehAdmin, estadoExemplo, montarContas, novoTesteAte, resumoContas, rotuloSituacao, rotuloUltimoUso, type EmpresaBruta, type UsuarioBruto } from "@/lib/dominio/admin";

const AGORA = new Date("2026-12-10T12:00:00Z");
const dia = (d: number) => new Date(AGORA.getTime() + d * 86_400_000).toISOString();

const usuario = (id: string, criado: number, email = `${id}@x.com`): UsuarioBruto =>
  ({ id, email, criado_em: dia(criado), ultimo_login: null });
const empresa = (user_id: string, criado: number, extra: Partial<EmpresaBruta> = {}): EmpresaBruta => ({
  id: `e-${user_id}`, nome: `Empresa ${user_id}`, criado_em: dia(criado), user_id, obras_abertas: 0, ultimo_uso: null,
  teste_ate: dia(criado + 30), assinatura_obras: null, assinatura_ate: null, cortesia: false, ...extra,
});

describe("ehAdmin", () => {
  it("e-mail da lista é admin", () => {
    expect(ehAdmin("luismattos@gmail.com", "luismattos@gmail.com")).toBe(true);
  });
  it("ignora maiúsculas e espaços, aceita lista", () => {
    expect(ehAdmin("LuisMattos@Gmail.com", " luismattos@gmail.com , outro@x.com")).toBe(true);
  });
  it("outro e-mail não é admin", () => {
    expect(ehAdmin("outro@y.com", "luismattos@gmail.com")).toBe(false);
  });
  it("env ausente ou vazia: ninguém é admin", () => {
    expect(ehAdmin("luismattos@gmail.com", undefined)).toBe(false);
    expect(ehAdmin("luismattos@gmail.com", "")).toBe(false);
    expect(ehAdmin("", "")).toBe(false);
    expect(ehAdmin(null, "a@b.com")).toBe(false);
    expect(ehAdmin("", " , ")).toBe(false);
  });
});

describe("novoTesteAte", () => {
  it("teste vencido conta a partir de agora", () => {
    expect(novoTesteAte(dia(-40), AGORA, 7)).toBe(dia(7));
  });
  it("teste vigente soma ao fim atual", () => {
    expect(novoTesteAte(dia(5), AGORA, 30)).toBe(dia(35));
  });
});

describe("montarContas", () => {
  it("usuário sem empresa aparece como (sem empresa)", () => {
    const [c] = montarContas([usuario("u1", -1)], [], AGORA);
    expect(c).toMatchObject({ userId: "u1", empresa: "(sem empresa)", empresaId: null, situacao: null, obrasAbertas: 0 });
  });
  it("mais novo primeiro, junta empresa pelo user_id", () => {
    const contas = montarContas([usuario("velho", -20), usuario("novo", -1)], [empresa("velho", -20), empresa("novo", -1)], AGORA);
    expect(contas.map((c) => c.userId)).toEqual(["novo", "velho"]);
    expect(contas[0]).toMatchObject({ empresaId: "e-novo", empresa: "Empresa novo", email: "novo@x.com" });
  });
  it("cortesia vira situação cortesia", () => {
    const [c] = montarContas([usuario("u", -5)], [empresa("u", -5, { cortesia: true })], AGORA);
    expect(c.situacao?.estado).toBe("cortesia");
    expect(c.cortesia).toBe(true);
  });
});

describe("resumoContas", () => {
  it("conta novos, usando e estados", () => {
    const contas = montarContas(
      [usuario("a", -3), usuario("b", -20), usuario("c", -40), usuario("d", -50), usuario("sem", -1)],
      [
        empresa("a", -3, { ultimo_uso: dia(-2) }),
        empresa("b", -20, { ultimo_uso: dia(-10), assinatura_obras: 3, assinatura_ate: dia(20) }),
        empresa("c", -40, { cortesia: true }),
        empresa("d", -50),
      ],
      AGORA,
    );
    expect(resumoContas(contas, AGORA)).toEqual({ novos7: 2, usando7: 1, teste: 1, pagantes: 1, cortesia: 1, soConsulta: 1 });
  });
});

describe("rótulos", () => {
  it("situação", () => {
    expect(rotuloSituacao({ estado: "teste", limite: 3, diasRestantes: 12 })).toBe("Teste (12d)");
    expect(rotuloSituacao({ estado: "assinante", limite: 3, diasRestantes: null })).toBe("Assinante 3 obras");
    expect(rotuloSituacao({ estado: "assinante", limite: 1, diasRestantes: null })).toBe("Assinante 1 obra");
    expect(rotuloSituacao({ estado: "cortesia", limite: 1000, diasRestantes: null })).toBe("Cortesia");
    expect(rotuloSituacao({ estado: "so_consulta", limite: 0, diasRestantes: null })).toBe("Só consulta");
    expect(rotuloSituacao(null)).toBe("—");
  });
  it("último uso", () => {
    expect(rotuloUltimoUso(null, AGORA)).toBe("nunca");
    expect(rotuloUltimoUso(dia(-0.2), AGORA)).toBe("hoje");
    expect(rotuloUltimoUso(dia(-1.2), AGORA)).toBe("ontem");
    expect(rotuloUltimoUso(dia(-5.5), AGORA)).toBe("há 5 dias");
  });
});

describe("estadoExemplo", () => {
  it("tem, pendente (gera na próxima entrada) ou não tem", () => {
    expect(estadoExemplo("2026-12-15T00:00:00Z", true)).toBe("tem");
    expect(estadoExemplo(null, false)).toBe("pendente");
    expect(estadoExemplo("2026-12-15T00:00:00Z", false)).toBe("nao");
  });
  it("conta sem o dado fica como sem exemplo", () => {
    const [c] = montarContas([usuario("u", -5)], [empresa("u", -5)], AGORA);
    expect(c.exemplo).toBe("nao");
  });
});
