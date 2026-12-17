import { describe, expect, it } from "vitest";
import { decodificarTexto, lerCsv, lerXmlProject } from "@/lib/dominio/arquivoCronograma";

describe("leitura de CSV do cronograma", () => {
  it("CSV do Excel pt-BR: ponto e vírgula, BOM e aspas", () => {
    const texto = '﻿EDT;Nome da tarefa;Início\r\n1.1;"Montar; soldar ""tubo""";01/12/2026\r\n';
    expect(lerCsv(texto)).toEqual([
      ["EDT", "Nome da tarefa", "Início"],
      ["1.1", 'Montar; soldar "tubo"', "01/12/2026"],
    ]);
  });
  it("CSV com vírgula", () => {
    expect(lerCsv("Id,Name\n1,Pipe\n")).toEqual([["Id", "Name"], ["1", "Pipe"]]);
  });
  it("decodifica Latin-1 e UTF-8 com BOM", () => {
    const latin1 = new Uint8Array([0x54, 0xe9, 0x72, 0x6d, 0x69, 0x6e, 0x6f]); // "Término" em Latin-1
    expect(decodificarTexto(latin1)).toBe("Término");
    const utf8 = new Uint8Array([0xef, 0xbb, 0xbf, ...new TextEncoder().encode("Início")]);
    expect(decodificarTexto(utf8)).toBe("Início");
  });
});

describe("leitura do XML do MS Project / ProjectLibre", () => {
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<Project xmlns="http://schemas.microsoft.com/project">
  <Name>Montagem</Name>
  <Tasks>
    <Task><UID>0</UID><ID>0</ID><Name>Projeto</Name><WBS>0</WBS><Start>2026-11-30T08:00:00</Start><Finish>2027-02-01T17:00:00</Finish><Summary>1</Summary></Task>
    <Task><UID>1</UID><ID>1</ID><Name>Área 100</Name><WBS>1</WBS><OutlineNumber>1</OutlineNumber><Start>2026-11-30T08:00:00</Start><Finish>2026-12-20T17:00:00</Finish><Summary>1</Summary></Task>
    <Task>
      <UID>2</UID><ID>2</ID><Name>Montar tubo &amp; suporte &lt;6&quot;&gt;</Name><WBS>1.1</WBS>
      <Start>2026-11-30T08:00:00</Start><Finish>2026-12-04T17:00:00</Finish><Summary>0</Summary>
      <PredecessorLink><PredecessorUID>1</PredecessorUID></PredecessorLink>
      <Baseline><Number>0</Number><Start>2026-10-01T08:00:00</Start><Finish>2026-10-05T17:00:00</Finish></Baseline>
      <ExtendedAttribute><FieldID>188743731</FieldID><Value>x</Value></ExtendedAttribute>
    </Task>
    <Task><UID>3</UID><ID>3</ID><Name>Teste hidrostático</Name><OutlineNumber>1.2</OutlineNumber><Start>2026-12-07T08:00:00</Start><Finish>2026-12-07T08:00:00</Finish></Task>
    <Task><UID>4</UID><ID>4</ID><IsNull>1</IsNull></Task>
    <Task><UID>5</UID><ID>5</ID><Name>Fim da parada</Name><WBS>1.3</WBS><Start>2026-12-08T17:00:00</Start><Finish>2026-12-08T17:00:00</Finish><Milestone>1</Milestone></Task>
  </Tasks>
  <Resources><Resource><UID>1</UID><Name>Soldador</Name><Start>2026-01-01T08:00:00</Start></Resource></Resources>
</Project>`;

  it("só tarefas de trabalho: sem o resumo do projeto, grupos e linhas vazias; datas da tarefa, não da linha de base", () => {
    expect(lerXmlProject(xml)).toEqual([
      ["EDT", "Nome", "Início", "Término", "Marco"],
      ["1.1", 'Montar tubo & suporte <6">', "2026-11-30", "2026-12-04", ""],
      ["1.2", "Teste hidrostático", "2026-12-07", "2026-12-07", ""],
      ["1.3", "Fim da parada", "2026-12-08", "2026-12-08", "Sim"],
    ]);
  });

  it("arquivo que não é do Project dá erro", () => {
    expect(() => lerXmlProject("<html><body>oi</body></html>")).toThrow();
  });
});
