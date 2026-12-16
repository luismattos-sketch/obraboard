import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { BotaoTerminei } from "@/components/execucao/BotaoTerminei";
import { atividadesMarcadas, FormParada, funcoesDaEquipe, montarParada, montarParadas, type FormParadaDados } from "@/components/execucao/FormParada";
import { PainelParadas, type PropsPainelParadas } from "@/components/execucao/PainelParadas";
import type { OcorrenciaNaTela } from "@/components/execucao/OcorrenciasEfetivo";

const ID = "6b1f6f0e-6a0a-4f43-9d8e-2b7a0f1d2c3e";
const CARLOS = "0d1c2b3a-4f5e-4a6b-8c7d-9e0f1a2b3c4d";
const form = (p: Partial<FormParadaDados> = {}): FormParadaDados => ({
  quantidade: "2", funcao: "Mecânico", causa: "material", aguardando: "", inicio: "10:40", fim: "", observacao: "", emprestimoId: null, ...p,
});

describe("montarParada", () => {
  it("parada aberta: sem fim", () => {
    expect(montarParada(form({ observacao: " peça " }), ID)).toEqual({
      id: ID, tipo: "parado", funcao: "Mecânico", quantidade: 2, hora_inicio: "10:40", hora_fim: null,
      destino_responsavel_id: null, emprestimo_id: null, causa: "material", observacao: "peça", aguardando_responsavel_id: null,
      atividade_ids: [],
    });
  });
  it("já voltaram: leva o fim", () => {
    expect(montarParada(form({ fim: "13:15" }), ID)).toMatchObject({ hora_fim: "13:15" });
  });
  it("exige quantidade, função, causa e hora", () => {
    expect(montarParada(form({ quantidade: "" }), ID)).toBe("Informe a quantidade");
    expect(montarParada(form({ funcao: "" }), ID)).toBe("Escolha a função");
    expect(montarParada(form({ causa: "" }), ID)).toBe("Informe a causa");
    expect(montarParada(form({ inicio: "" }), ID)).toBe("Informe desde que horas");
  });
  it("aguardando outra equipe exige a equipe", () => {
    expect(montarParada(form({ causa: "atividade_predecessora" }), ID)).toBe("Escolha a equipe que vocês aguardam");
    expect(montarParada(form({ causa: "atividade_predecessora", aguardando: CARLOS }), ID)).toMatchObject({ aguardando_responsavel_id: CARLOS });
  });
  it("equipe aguardada é descartada se a causa mudou", () => {
    expect(montarParada(form({ causa: "material", aguardando: CARLOS }), ID)).toMatchObject({ aguardando_responsavel_id: null });
  });
});

describe("atividades da parada", () => {
  const A = "11111111-1111-4111-8111-111111111111";
  const B = "22222222-2222-4222-8222-222222222222";
  it("havia atividades e nenhuma marcada: pede a atividade", () => {
    expect(montarParada(form({ atividadeIds: [] }), ID)).toBe("Escolha a atividade que parou");
  });
  it("leva as atividades marcadas; sem opções, lista vazia", () => {
    expect(montarParada(form({ atividadeIds: [A] }), ID)).toMatchObject({ atividade_ids: [A] });
    expect(montarParada(form(), ID)).toMatchObject({ atividade_ids: [] });
    expect(montarParada(form({ atividadeIds: null }), ID)).toMatchObject({ atividade_ids: [] });
  });
  it("equipe toda: todas as paradas levam as mesmas atividades", () => {
    const r = montarParadas(form({ atividadeIds: [A, B], itens: [{ funcao: "Mecânico", quantidade: "3" }, { funcao: "Soldador", quantidade: "1" }] }), () => crypto.randomUUID());
    expect(r).toEqual([expect.objectContaining({ atividade_ids: [A, B] }), expect.objectContaining({ atividade_ids: [A, B] })]);
  });
  const formulario = (atividades?: { id: string; descricao: string }[]) =>
    renderToStaticMarkup(
      <FormParada responsavelId="joao" funcoes={["Mecânico"]} equipe={[{ funcao: "Mecânico", quantidade: 3 }]} atividades={atividades} destinos={[]} enviar={() => {}} cancelar={() => {}} />,
    );
  it("várias atividades: pergunta, todas marcadas", () => {
    const html = formulario([{ id: A, descricao: "Bomba B-301" }, { id: B, descricao: "Caldeiraria" }]);
    expect(html).toContain("Qual atividade parou?");
    expect(html).toContain('checked=""/>Bomba B-301');
    expect(html).toContain('checked=""/>Caldeiraria');
  });
  it("uma atividade: só o nome", () => {
    const html = formulario([{ id: A, descricao: "Bomba B-301" }]);
    expect(html).toContain("Atividade: Bomba B-301");
    expect(html).not.toContain("Qual atividade parou?");
  });
  it("envia só as atividades que ainda existem; nova atividade entra marcada", () => {
    // Simula o formulário aberto antes de a lista mudar: o envio usa a lista atual.
    expect(atividadesMarcadas([{ id: A, descricao: "Bomba" }, { id: B, descricao: "Nova" }], [])).toEqual([A, B]);
    expect(atividadesMarcadas([{ id: B, descricao: "Nova" }], [A])).toEqual([B]);
    expect(atividadesMarcadas([{ id: A, descricao: "Bomba" }], [A])).toEqual([]);
    expect(atividadesMarcadas([], [])).toBeNull();
  });
  it("equipe sem atividades: sem pergunta", () => {
    const html = formulario(undefined);
    expect(html).not.toContain("Qual atividade parou?");
    expect(html).not.toContain("Atividade:");
  });
});

describe("montarParadas (equipe)", () => {
  let n = 0;
  const novoId = () => `id-${++n}`;
  it("uma parada por função, com a mesma causa e hora", () => {
    n = 0;
    const r = montarParadas(form({ itens: [{ funcao: "Mecânico", quantidade: "3" }, { funcao: "Soldador", quantidade: "2" }] }), novoId);
    expect(r).toEqual([
      expect.objectContaining({ id: "id-1", funcao: "Mecânico", quantidade: 3, causa: "material", hora_inicio: "10:40" }),
      expect.objectContaining({ id: "id-2", funcao: "Soldador", quantidade: 2, causa: "material", hora_inicio: "10:40" }),
    ]);
  });
  it("sem função marcada pede quem parou", () => {
    expect(montarParadas(form({ itens: [] }), novoId)).toBe("Escolha quem parou");
  });
  it("quantidade inválida diz a função", () => {
    expect(montarParadas(form({ itens: [{ funcao: "Soldador", quantidade: "x" }] }), novoId)).toBe("Informe quantos Soldador pararam");
  });
  it("sem itens: a parada de uma função, como antes", () => {
    expect(montarParadas(form(), novoId)).toEqual([expect.objectContaining({ funcao: "Mecânico", quantidade: 2 })]);
  });
  it("efetivo somado por função, sem as vazias", () => {
    expect(funcoesDaEquipe([{ funcao: "Mecânico", quantidade: 2 }, { funcao: "Mecânico", quantidade: 1 }, { funcao: "Ajudante", quantidade: 0 }])).toEqual([
      { funcao: "Mecânico", quantidade: 3 },
    ]);
  });
});

describe("FormParada", () => {
  it("da equipe: equipe toda marcada por padrão, com o total de pessoas", () => {
    const html = renderToStaticMarkup(
      <FormParada
        responsavelId="joao"
        funcoes={["Mecânico", "Soldador"]}
        equipe={[{ funcao: "Mecânico", quantidade: 3 }, { funcao: "Soldador", quantidade: 2 }]}
        destinos={[]}
        enviar={() => {}}
        cancelar={() => {}}
      />,
    );
    expect(html).toContain("Equipe toda (5 pessoas)");
    expect(html).toContain("Só parte da equipe");
    expect(html).toContain('checked=""/>Equipe toda');
    expect(html).not.toContain("Quantos parados");
  });
  it("mostra causas simples com a etiqueta externa e não lista a própria equipe", () => {
    const html = renderToStaticMarkup(
      <FormParada
        responsavelId="joao"
        funcoes={["Mecânico"]}
        destinos={[{ id: "joao", nome: "João", ativo: true }, { id: "carlos", nome: "Carlos", ativo: true }]}
        inicial={{ causa: "atividade_predecessora", inicio: "10:40" }}
        enviar={() => {}}
        cancelar={() => {}}
      />,
    );
    expect(html).toContain("Falta material (externa)");
    expect(html).toContain("Falta de gente</option>");
    expect(html).toContain(">Carlos</option>");
    expect(html).not.toContain(">João</option>");
    expect(html).toContain("Já voltaram às (opcional)");
    expect(html).toContain('type="file"');
  });
});

const aberta = (p: Partial<OcorrenciaNaTela> = {}): OcorrenciaNaTela => ({
  id: "p1", responsavel_id: "joao", funcao: "Mecânico", tipo: "parado", quantidade: 2, hora_inicio: "10:40:00", hora_fim: null,
  destino_responsavel_id: null, emprestimo_id: null, causa: "atividade_predecessora", observacao: "rolamento 6312",
  aguardando_responsavel_id: "carlos", foto_path: null, created_at: "1", ...p,
});
const painel = (p: Partial<PropsPainelParadas> = {}): PropsPainelParadas => ({
  responsavelId: "joao",
  ocorrencias: [aberta()],
  nome: (id) => ({ joao: "João", carlos: "Carlos" })[id ?? ""] ?? "Sem responsável",
  fotos: {},
  estadoFoto: {},
  contexto: { obra: "Caldeira 3", data: "2026-11-16", periodo: "diurno", whatsapp: "5511988887777" },
  efetivo: [{ funcao: "Mecânico", quantidade: 3 }],
  atividades: [],
  destinos: [{ id: "joao", nome: "João", ativo: true }, { id: "carlos", nome: "Carlos", ativo: true }],
  criar: () => {},
  encerrar: () => {},
  tentarFoto: () => {},
  ...p,
});

describe("PainelParadas", () => {
  it("parada confirmada: descrição, Voltamos a trabalhar e WhatsApp", () => {
    const html = renderToStaticMarkup(<PainelParadas {...painel()} />);
    expect(html).toContain("2 Mecânicos parados desde 10:40 · Aguardando outra equipe (Carlos)");
    expect(html).toContain("rolamento 6312");
    expect(html).toContain("Voltamos a trabalhar");
    expect(html).toContain("https://wa.me/5511988887777?text=");
    expect(html).toContain(encodeURIComponent("João: 2 Mecânicos parados desde 10:40"));
    expect(html).toContain("⚠ Avisar parada");
  });
  it("parada ainda registrando: sem botões", () => {
    const html = renderToStaticMarkup(<PainelParadas {...painel({ ocorrencias: [aberta({ pendente: true })] })} />);
    expect(html).toContain("Registrando…");
    expect(html).not.toContain("Voltamos a trabalhar");
    expect(html).not.toContain("wa.me");
  });
  it("estado da foto", () => {
    expect(renderToStaticMarkup(<PainelParadas {...painel({ estadoFoto: { p1: "enviando" } })} />)).toContain("Enviando foto…");
    expect(renderToStaticMarkup(<PainelParadas {...painel({ estadoFoto: { p1: "falhou" } })} />)).toContain("Foto não enviada");
    const comFoto = renderToStaticMarkup(
      <PainelParadas {...painel({ ocorrencias: [aberta({ foto_path: "a/b.jpg" })], fotos: { "a/b.jpg": "https://x/y.jpg" } })} />,
    );
    expect(comFoto).toContain('src="https://x/y.jpg"');
  });
  it("Ver tudo (sem responsável): só leitura, sem Avisar parada", () => {
    const html = renderToStaticMarkup(<PainelParadas {...painel({ responsavelId: null, somenteLeitura: true })} />);
    expect(html).toContain("parados desde 10:40");
    expect(html).not.toContain("Avisar parada");
    expect(html).not.toContain("Voltamos a trabalhar");
  });
  it("paradas encerradas e de outras equipes não aparecem", () => {
    const html = renderToStaticMarkup(
      <PainelParadas {...painel({ ocorrencias: [aberta({ hora_fim: "13:00" }), aberta({ id: "p2", responsavel_id: "carlos" })] })} />,
    );
    expect(html).not.toContain("parados desde");
  });
  it("equipe toda (uma linha por função): um aviso só, com um Voltamos e um WhatsApp", () => {
    const toda = [
      aberta({ funcao: "Pedreiro", quantidade: 4, causa: "liberacao_area", aguardando_responsavel_id: null, atividade_ids: ["a", "b"] }),
      aberta({ id: "p2", funcao: "Servente", quantidade: 2, causa: "liberacao_area", aguardando_responsavel_id: null, atividade_ids: ["b", "a"] }),
    ];
    const html = renderToStaticMarkup(
      <PainelParadas
        {...painel({
          ocorrencias: toda,
          atividades: [{ id: "a", descricao: "Demolição das paredes" }, { id: "b", descricao: "Limpeza" }],
        })}
      />,
    );
    expect(html).toContain("⚠ Demolição das paredes, Limpeza · 4 Pedreiros e 2 Serventes parados desde 10:40 · Área não liberada / interferência");
    expect(html.match(/Voltamos a trabalhar/g)).toHaveLength(1);
    expect(html.match(/Avisar no WhatsApp/g)).toHaveLength(1);
    expect(html.match(/role="status"/g)).toHaveLength(1);
    expect(html).not.toContain("Equipe toda voltou a trabalhar");
    expect(html).toContain(encodeURIComponent("João: 4 Pedreiros e 2 Serventes parados desde 10:40"));
  });
  it("dois avisos diferentes da equipe: Equipe toda voltou a trabalhar", () => {
    const duas = [aberta(), aberta({ id: "p2", funcao: "Soldador", causa: "material", aguardando_responsavel_id: null })];
    const html = renderToStaticMarkup(<PainelParadas {...painel({ ocorrencias: duas })} />);
    expect(html).toContain("Equipe toda voltou a trabalhar");
    expect(html.match(/Voltamos a trabalhar/g)).toHaveLength(2);
    expect(renderToStaticMarkup(<PainelParadas {...painel()} />)).not.toContain("Equipe toda voltou");
  });
  it("cartão começa pela atividade e o WhatsApp diz a atividade", () => {
    const html = renderToStaticMarkup(
      <PainelParadas {...painel({ atividades: [{ id: "a", descricao: "Bomba B-301" }], ocorrencias: [aberta({ atividade_ids: ["a"] })] })} />,
    );
    expect(html).toContain("⚠ Bomba B-301 · 2 Mecânicos parados desde 10:40");
    expect(html).toContain(encodeURIComponent("Atividade: Bomba B-301"));
  });
  it("sem efetivo na equipe: sem Avisar parada", () => {
    expect(renderToStaticMarkup(<PainelParadas {...painel({ efetivo: [] })} />)).not.toContain("Avisar parada");
  });
});

describe("BotaoTerminei", () => {
  const props = {
    terminouEm: null as string | null,
    abertasDaEquipe: 0,
    marcar: () => {},
    desfazer: () => {},
    linkWhats: (hora: string) => `https://wa.me/?text=${hora}`,
  };
  it("antes de terminar", () => {
    expect(renderToStaticMarkup(<BotaoTerminei {...props} />)).toContain("✓ Terminei minha parte");
  });
  it("depois de terminar", () => {
    const html = renderToStaticMarkup(<BotaoTerminei {...props} terminouEm="15:20:00" />);
    expect(html).toContain("Você avisou que terminou às 15:20");
    expect(html).toContain("Desfazer");
    expect(html).toContain("https://wa.me/?text=15:20");
  });
});
