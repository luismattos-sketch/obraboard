# Backlog do Frentia

Itens aprovados para fazer. Cada item entra pelo fluxo de sempre (brainstorming → spec → plano → execução).
Origem entre colchetes; notas detalhadas do teste em [docs/testes/2026-11-16-fluxo-completo/](testes/2026-11-16-fluxo-completo/).

Legenda de origem: **P1/P2** planejador (manhã/tarde), **Ana**, **João**, **Carlos**, **Rita** (responsáveis de campo).

---

## Situação em 2026-12-15 — o que falta

Todo o código dos testes de campo (itens 1–25), dos épicos 4, 5 e 10 e dos débitos está no ar. Falta:

**Código (épico 7, ordem sugerida):** ~~7.8~~ (no ar 2026-12-15) → ~~7.4~~ (no ar 2026-12-16) → ~~7.3~~ (no ar 2026-12-16) → 7.10 bloquear conta.

**Fora do código:**
- **Trocar a chave da API do Claude na Vercel antes de 31/12/2026** (a "frentia-producao" vence nesse dia; sem ela a IA para).
- Decidir conta PF × PJ com o contador e trocar as credenciais do Mercado Pago de teste para reais (fecha a 7.2).
- Testar os lembretes (10.3) num celular real e apagar a variável `TESTE_TMP` na Vercel.
- 25 — plano comercial do Open-Meteo quando entrar o primeiro cliente pagante.

**Pendências menores** — ver a seção "Pendências menores" abaixo.

---

## Próximo — fila até a primeira IA (decidido em 2026-11-18)

1. Item 8 — "Informe a causa" cedo demais (mesmo card que a IA vai preencher).
2. Item 11 — Clareza do lançamento (o que a IA preenche precisa ter significado claro).
3. Conta de API na Claude Console, chave na Vercel, limite de gasto (fora do código).
4. ✅ **No ar desde 2026-11-22** — IA no campo: texto livre vira registro + IA pergunta o que falta (planilha 10.1 e 10.2). "Conte como foi o dia" no link de campo; tabela relatos_campo.
5. ✅ **No ar desde 2026-11-23** (merge 303947f) — Planejador vê registros incompletos (10.4): bloco "O que falta" no turno + "Cobrar no WhatsApp".
6. ✅ **No ar desde 2026-12-01** — Lembrete no momento certo (10.3), adiado em 2026-11-23 e feito com notificação do navegador (Web Push, grátis): "Receber lembretes" no link de campo; "sem avanço" na metade do turno e "falta a causa" 30 min antes do fim, uma vez por turno por responsável; celular compartilhado recebe de todos com o nome na frente; verificação a cada 10 min por pg_cron no Supabase de produção (supabase/agendamentos/lembretes.sql); migration 20261214000000. WhatsApp automático fica para depois, se poucos aceitarem.

Depois: demais itens do teste (9, 10, 12–20), cobrança e o resto do épico 10. A IA sai sem custo para o piloto,
com limite de gasto, e vira recurso do plano pago quando a cobrança existir.

## Feito fora da ordem

20. ✅ **No ar desde 2026-11-18** (merge a237be7) — **Manual do usuário dentro do app** — pedido em 2026-11-17 para ser o próximo (antes do item 8). Aba "Ajuda" no
    menu lateral com o manual do planejador, organizado por tarefa ("Programar a semana", "Fazer o check-in",
    "Registrar uma parada", "Fechar o turno e gerar o RDO"…), e um "Como usar" curto no link de campo (o responsável
    não tem menu nem login). Texto versionado junto com o código, para cada funcionalidade nova atualizar o manual
    no mesmo PR; seção "Novidades" no topo. A detalhar no brainstorming: botão "?" em cada tela levando à seção
    certa; capturas de tela geradas pelo teste automático (não envelhecem); busca. [Luis]

1.6 ✅ **No ar desde 2026-11-24** (merge b45f242) — **Atividade não concluída volta para a programação seguinte** (item 1.6 da
    planilha). No rascunho, bloco "Não concluídas da semana anterior" com "Trazer" (meta = saldo; sequência = um item);
    "Saldo da semana anterior mudou" + "Atualizar meta" (também na semana programada, enquanto a atividade não entrou
    em turno). Spec/plano: docs/superpowers/{specs,plans}/2026-11-24-trazer-saldo-semana-anterior*. [Luis]

## Prioridade 1 — Confiança no dado

1. ✅ **Feito em 2026-11-16** — **Conflito entre abas na execução** — uma aba esquecida desfaz em silêncio o número gravado pela outra
   (o efetivo já detecta conflito; a execução não). Detectar versão, avisar e oferecer recarregar.
   A mensagem de conflito do efetivo fala "outra pessoa" mesmo sendo a própria — ajustar e dar botão de recarregar. [Rita]
2. ✅ **Feito em 2026-11-16** — **Sinal fraco de canteiro** — após ~26 s o app desiste ("Recarregue a página"), não tenta de novo quando a rede
   volta, e recarregar apaga o digitado; selo "Concluída" fica verde sem salvar; gravação atrasada chegou depois e
   deixou tela 5 × banco 6. Fila de reenvio, estado "não salvo" visível, nunca mostrar sucesso antes da confirmação.
   (Confirmar em celular real.) [Carlos]
3. ✅ **Feito em 2026-11-16** — **"Salvo ✓" enganoso** — o selo antigo fica ~1 s após nova edição; fechar o navegador nesse intervalo perde o valor;
   recarregar logo depois mostra o valor antigo. Trocar para "Salvando…" na hora da edição e salvar ao sair da página. [Ana, João, Rita, Carlos]
4. ✅ **Feito em 2026-11-16** — **Efetivo e HH corretos** — empréstimo entre equipes conta em dobro (19 no RDO, eram 17); HH = pessoas × horas sem
   descontar almoço; pessoa parada (via "Outra função…") vira HH produtivo. Permitir registrar empréstimo/meio período
   e "parado"; descontar intervalo. [Rita, João, P2]
5. ✅ **Feito em 2026-11-16** — **Links de campo e da TV** — aparecem uma vez e somem ao recarregar; gerar outro derruba o já enviado sem aviso.
   Mostrar o link ativo de novo (ou explicar) e confirmar antes de gerar um novo. [P1]

## Prioridade 2 — Aviso de parada e campo

6. ✅ **Feito em 2026-11-17** — **Aviso de parada / avisar o planejador agora** (item 3 do roadmap) — hoje só existe o texto
   "Terminou? Avise o planejador." sem botão. Incluir: causa pronta em linguagem simples (ex.: "aguardando outra
   equipe" em vez de "predecessora", dizendo qual equipe), horário de início/fim, gente parada, foto, aviso que chega
   ao planejador; causa externa distinguível de interna. [João, Ana, P2]
7. ✅ **Feito em 2026-11-17** — **Serviço extra e adiantar atividade pelo campo** — o responsável não consegue lançar extra nem puxar atividade de
   outro dia da semana. No planejador, o extra só entra como "atividade planejada" escondida em "Editar planejamento",
   sem responsável, executado ou marca de extra. Criar "+ Serviço extra (fora da programação)" nos dois lados.
   Em atividade concluída a Observação some — mantê-la. [Carlos, Rita, P2]
8. ✅ **No ar desde 2026-11-22** (merge 36e777e) — **"Informe a causa" em vermelho cedo demais** — aparece às 7 h e com avanço parcial, antes de qualquer problema.
   Mostrar só no fim do dia/fechamento, em tom neutro, e enxugar o card. [P1, Ana, João, Carlos, Rita]
9. ✅ **No ar desde 2026-11-23** (merge dfbbef2) — **Efetivo pré-preenchido** — começa vazio e fica a ~1,5 tela do topo. Vir com a equipe prevista da programação,
   botões +/− para luva, mais acima na tela. A equipe prevista também deve aparecer no turno e no quadro. [Ana, P1]
   **Decidido em 2026-11-17 (caminho B):** o "Adicionar atividade" do turno ganha **Responsável** (obrigatório, já
   vem com quem está lançando; o planejador pode trocar) e **Equipe** (função + quantidade, opcional, igual à
   programação). O efetivo de cada responsável **começa preenchido** com a soma das equipes das atividades dele
   (programadas e avulsas), mas continua sendo um número próprio e ajustável: a mesma pessoa às vezes trabalha em
   mais de uma atividade no turno, e somar sem ajuste contaria em dobro. O efetivo real segue como base do HH, das
   ocorrências (empréstimo/saída/parado) e do RDO. Atividade sem equipe não soma nada. Depois (opcional): aviso sem
   bloqueio quando a equipe real ficar menor que a soma das atividades. [Luis]

## Prioridade 3 — Números e quadro

13. ✅ **No ar desde 2026-11-25** — **Números que não batem entre telas** — mesmo dia: 63% no turno/RDO, 100% no quadro, 0% na semana/Análise.
    O cálculo está certo (PPC semanal só conta atividade 100% cumprida na semana), falta rótulo: "Cumprimento do dia"
    × "PPC da semana" com explicação (ⓘ), avanço físico ao lado; o extra não deve entrar no denominador do turno/RDO
    (como no quadro). Atividade a 50% aparecer "0%" precisa de explicação. [P2]
14. ✅ **No ar desde 2026-11-25** (exceto a dependência entre equipes, que virou o item 23) — **Quadro e TV** — abre em CHECK-OUT de manhã com 0% e barras vermelhas; causas externas e internas iguais;
    observações não aparecem; ordem alfabética (quem precisa de ajuda fica para trás); produção acima da meta não se
    destaca; fonte da causa ~14 px ilegível a 3 m; sem hora da última atualização; traço vermelho em atividade com 0.
    Dependência entre equipes não aparece (João esperando Carlos). [P1, P2, João, Rita]
    Empréstimo de efetivo: o quadro mostra só o acréscimo na equipe que recebeu ("+2 Mecânico (de Fernando,
    08:00–17:00)"); a equipe que cedeu não mostra o débito. O HH já desconta certo (conferido em 2026-11-17:
    Fernando 21,0 + Francisco 49,0 = 70 HH = 10 pessoas × 7 h, sem contar em dobro) — falta só exibir
    "−2 Mecânico (para Francisco, 08:00–17:00)" no card de quem cedeu (no cálculo, guardar também os "cedidos" por
    equipe, além dos "recebidos"). Conferir se o RDO e o resumo do turno mostram os dois lados. [Luis]

## Prioridade 4 — Demais

10. ✅ **No ar desde 2026-11-23** (merge 9f2dbb8) — **Dados do turno compartilhados e permissões no campo** — horário real e clima valem para o turno inteiro, mas
    aparecem editáveis para cada responsável (um sobrescreve o outro; início veio "07:00" sem preencher).
    "Ver tudo" deixa editar as atividades e o efetivo de todos e "Enviar turno"; "Trocar" lança como outra pessoa sem
    confirmação; tela do nome errado já abre editável; não há histórico de quem alterou. [Ana, João, Carlos, Rita]
    **Correção (2026-11-24, pedido do Luis):** horário volta ao responsável com o botão **"Iniciar turno"** por equipe (hora do toque); início real = primeiro Iniciar, fim real = último Terminei (só quando todas as equipes terminam). Clima volta a ser lançado no campo, com "última alteração" para o planejador.
11. ✅ **No ar desde 2026-11-22** (merge e3417a0) — **Clareza do lançamento** — "✓ Concluída" troca o parcial pela meta; "Executado" substitui, não soma; não há botão
    Salvar explícito. Deixar claro na tela. [Carlos]
12. ✅ **No ar desde 2026-11-23** — **Detalhes do campo** — "Trocar" com 43×17 px; plurais ("8 tubo", "2 Soldador"); meta fracionada "0,5 un"
    (meta da semana dividida pelos dias — rever para itens unitários); tela de erro 500 em inglês e sem "tentar de
    novo" (houve 1 falha momentânea servidor→Supabase); validação do navegador em inglês ("Please fill out this
    field."); texto de ajuda usa "encarregado" (trocar por "responsável" — inclui o subtítulo da tela Responsáveis da obra:
    "Quem assume as atividades no turno: encarregado, líder, supervisor…"); aviso de sem sinal pequeno; reabrir o link
    pergunta "Quem é você?" de novo; hora "07:00 AM" (conferir em aparelho real). [Ana, Carlos, P1, P2]
15. ✅ **No ar desde 2026-11-23** — **Programação mais rápida** — ~85 cliques/campos para 8 atividades: manter campos entre inclusões e "duplicar";
    confirmar antes de "Programar semana" (trava a semana); obra nova deveria apontar para a Programação, não
    "Novo turno"; botão em destaque é "Programar próxima semana" em vez da atual; responsável sem campo de
    especialidade; ícone ☀ parece asterisco. [P1]
16. ✅ **No ar desde 2026-11-26** — **Página do turno** — "Fechar turno" no cabeçalho com as pendências no topo; abre com paradas, O que falta e resumo; Corrigir execução, RDO, link (depois que a 1ª equipe inicia) e histórico recolhidos; "Remover" discreto. Spec/plano: docs/superpowers/{specs,plans}/2026-11-26-pagina-do-turno*. Era: ~5.500–6.250 px, "Fechar turno" no fim; "Confirmar fechamento" clicável com pendências
    (deveria levar direto a cada pendência); botão vermelho "Remover" em cada atividade. [P1, P2]
17. ✅ **No ar desde 2026-11-26** — **RDO** — separar trabalho e efetivo por responsável; marcar o serviço extra; alargar a coluna de observações. [P2]
18. ✅ **No ar desde 2026-11-25** — **Análise** — começa 7 semanas antes da obra existir (começar na 1ª semana da obra); selo "provisório" também no
    cartão principal; causas sem separar externas/internas. [P2]

19. ✅ **Feito em 2026-11-24** — **Vincular atividades em sequência (débito do dia passa para a noite)** — ex.: "Montagem de Andaime" 12 m
    Seg diurno (Luis) + 12 m Seg noturno (Alberto) são o mesmo andaime. Opção de vincular ("Continua de…") para o
    saldo seguir: faltou 4 m no dia → noite com meta 16 m; sobrou 3 m → noite com 9 m. Decidido em 2026-11-17:
    - Atividades vinculadas formam **uma sequência na ordem dos turnos** (Seg D, Seg N, Ter D, Ter N…). Meta de
      cada turno = meta própria + débito (ou − sobra) do turno anterior da sequência; o último turno fica com todo
      o saldo. Cobre dia → noite, noite → dia seguinte e tarefa da semana toda nos dois turnos, sem cobrar o
      mesmo débito duas vezes.
    - O turno que não cumpriu continua "não cumprido" e pede causa; o seguinte é medido pela meta herdada.
    - Vínculo **opcional**: atividade sem vínculo segue a regra de hoje (meta ÷ dias, último dia = saldo).
      Só dentro da mesma semana.
    - Fluxo: botão **"Continuar no próximo turno"** no card. Atividade de um dia → cria a do próximo turno já
      vinculada e preenchida (troca só responsável/equipe; dá para encadear). Atividade de vários dias → cria a
      do outro período nos mesmos dias, vinculada. Na lista, a sequência aparece agrupada com a meta total
      (ex.: "Andaime Aciaria · 120 ml — Diurno Seg–Sex 60 · Luis / Noturno Seg–Sex 60 · Alberto").
    - Campo/quadro mostram a origem: "Meta 16 m · inclui 4 m do turno do dia (Luis)". Recalcula quando o
      turno anterior lança execução, até o próximo começar a lançar.
    [Luis/P1]

21. ✅ **No ar desde 2026-11-26** — **HH pela janela de cada equipe** — hoje o HH usa a janela do turno (primeiro Iniciar → último Terminei). Com o "Iniciar turno" por equipe já gravado, dá para contar o HH de cada equipe do seu início ao seu fim. [Luis, 2026-11-24]

22. ✅ **No ar desde 2026-11-25** — **Quadro só exibe problemas e oportunidades** — hoje (item 2.5) o cadastro, "Resolvido", "Reabrir" e "Apagar"
    ficam na página do quadro do planejador. A ideia: o quadro serve só de exibição (como na TV) e o planejador
    controla e edita tudo pela aba Turno. Atualizar manual, capturas e Novidades. [Luis, 2026-11-24]

23. ✅ **No ar desde 2026-11-26** — **Dependência entre equipes no quadro** — mostrar quando uma equipe espera outra (João esperando Carlos). A parada já guarda "aguardando responsável"; falta exibir no quadro e talvez ligar atividade a atividade. Saiu do item 14. [P1, 2026-11-25]

24. ✅ **No ar desde 2026-11-25** (merge d1355d3) — **Clima automático no RDO** — Open-Meteo pela cidade da obra; leituras de 2 em 2h, média/máx/mín e chuva gravadas no enviar/fechar; clima manual removido. Spec/plano: docs/superpowers/{specs,plans}/2026-11-25-clima-automatico*. [Luis, 2026-11-25]

25. **Contratar plano comercial do Open-Meteo quando houver clientes pagantes** — o gratuito é só para uso não comercial; trocar `OPEN_METEO_URL` (e chave) na Vercel. [P1, 2026-11-25]

---

### Pendências menores já anotadas antes (para não perder)
Resolvidas pelos débitos em 2026-11-30 (merges 4e66f23 e 0034ca6): proteção de semanas contra escrita direta via API;
corrida programar×salvar; FormEncerrar/FormReabrir perdem dados após erro; "1 pts" → "1 pt"; delete via API apagando
versões do RDO em cascata (turno com versão de RDO não é mais apagado direto). D.3 fechado sem mudança; D.4 só se o
volume crescer. A explicação do LPS entrou no manual com a 5.4 (capítulo "O método LPS").

Ainda abertas (anotadas em novembro; conferir no app antes de corrigir):
- "(inativo)" faltando em Quem é você?/Lançando como/cabeçalhos do campo (já aparece no quadro e no menu do responsável).
- "Sem turno hoje" pode mostrar turno futuro.
- Equipe nova mostra "Responsável removido" até atualizar a página.
- Efetivo do campo aceita responsável da obra sem nada no turno.
- Aviso de parada: atividades já concluídas vêm marcadas.

## Cobrança — marca da empresa no RDO

7.5. **Nome da empresa no RDO + "Minha empresa"** (plano gratuito) — nome centralizado no cabeçalho do PDF, entre o logo do Frentia e "RDO · obra · data"; página "Minha empresa" para corrigir o nome. Spec: docs/superpowers/specs/2026-11-26-nome-empresa-rdo-design.md. [Luis, 2026-11-26] **NO AR 2026-11-27** (merge 3278830, sem migration).
7.3 (antigo 7.6). ✅ **No ar desde 2026-12-16** — **Logo da empresa no lugar do Frentia** (teste, assinatura e cortesia; só consulta volta ao Frentia) — "Enviar logo" em "Minha empresa" (só o dono), PNG/JPG até 2 MB reduzido no aparelho para até 480×120 px e 20 KB (o lote do mês leva o logo em cada RDO), bucket privado "logos", coluna empresas.logo_caminho (migration 20261220000000 dev e prod); RDO, capa do lote e Relatório da Obra. [Luis, 2026-11-26]

## Épico 7 — Cobrança por autoatendimento (spec docs/superpowers/specs/2026-12-02-cobranca-autoatendimento-design.md)

Planos: teste 30 dias (até 3 obras, sem cartão) → 1 obra R$ 149 / até 3 R$ 349 / até 5 R$ 499 (fundador R$ 99/249/349 por 12 meses; anual = 10×); acima de 5, fale conosco. Um item por vez:

7.1. ✅ **No ar desde 2026-12-02** (merge 77a8202) — **Situação da conta** — teste de 30 dias, limite de obras ativas, obra pausada/encerrada só consulta (trava no banco), "Encerrar obra", cortesia, IA 3/dia. Plano: docs/superpowers/plans/2026-12-02-situacao-da-conta.md. [Luis, 2026-12-02]
7.2. ✅ **No ar desde 2026-12-03 (credenciais de teste; cobrança real após PF×PJ)** — **Assinatura Mercado Pago** — checkout do MP, fundador, anual, webhook + checagem periódica, carência de 7 dias, troca/cancelamento. Antes: decidir conta PF × PJ com contador; credenciais sandbox.
7.8. ✅ **No ar desde 2026-12-15** — **Troca de plano sem brecha** — subir vale na hora com a diferença proporcional na próxima cobrança; descer agendado; cancelada vale o plano pago (migration 20261217000000). Era: hoje a troca no mensal vale na hora sem pró-rata: dá para subir para 5 obras logo após pagar 1 e descer antes da próxima cobrança. Opções: troca só pelo WhatsApp (tirar o botão) ou toda troca valer só na próxima cobrança. [revisão 7.2, 2026-12-03]
7.9. ✅ **No ar desde 2026-12-03** (merge 81cb9a7) — **Painel de administração** (/admin, só ADMIN_EMAILS) — contas com empresa, e-mail, cadastro, situação, último uso, obras; dar/tirar cortesia; +7/+30 dias de teste. Spec docs/superpowers/specs/2026-12-02-painel-admin-design.md. [Luis, 2026-12-02]
7.10. **Bloquear conta** (no painel de administração) — decidir o que bloqueia: entrada no app e/ou links públicos (campo, TV, ciência do fiscal). Hoje o mais perto é o "só consulta". [Luis, 2026-12-02]
7.4. ✅ **No ar desde 2026-12-16** (merge 3c76105) — **Obra de exemplo** em toda conta nova: "Ampliação do Galpão 3" gerada na 1ª entrada em /obras (2 semanas encerradas + semana atual com o turno de hoje liberado), fora do limite, editável só em teste/cortesia, sem IA, PDFs com "OBRA DE EXEMPLO — dados fictícios", botão "Apagar obra de exemplo" (migration 20261218000000 dev e prod; spec docs/superpowers/specs/2026-12-15-obra-de-exemplo-design.md).
7.7. ✅ **No ar desde 2026-12-02** — **Página de vendas** em frentia.com.br (dor: atraso e registro da obra; telas reais; preços; "Testar 30 dias grátis"). (7.5 já é o nome da empresa no RDO.)

## Futuro — IA embutida (plano pago)

Conversado em 2026-11-18; detalhes na planilha "Backlog Frentia" (épico 10, itens 10.1–10.10, e G.5).
Fila definida em "Próximo" acima. IA chamada pelo servidor, custo dentro do plano pago (não "conecte sua
conta de IA"). Regra: a IA nunca inventa dado — só organiza e redige o que foi registrado.

- **Bloco 1 — Campo completo (primeiro):** falar ou escrever solto vira registro; IA pergunta o que falta;
  lembrete no momento certo; planejador vê registros incompletos.
- **Bloco 2 — Planejamento:** importar cronograma do Project (XML/Excel); lookahead com restrições prováveis
  (**10.6 NO AR 2026-12-01**: "Sugerir restrições com IA" no Lookahead, lotes de 15, aceitar/descartar; contador
  usos_ia, migration 20261213000000);
  pré-programação da semana (**10.7 NO AR 2026-12-01**: "Montar pré-programação" no rascunho; candidatos = saldo da
  anterior + Lookahead da semana; IA propõe meta/dias/equipe/responsável pelo histórico; aceitar/editar/descartar; sem
  migration, usos_ia tipo pre_programacao); sugestões pelo histórico de PPC (**10.8 NO AR 2026-12-01**: selos "Meta
  otimista?" e "Carga acima do costume" no rascunho e nas propostas da IA + cartão "Atenção pelo histórico"; calculado
  pelo código nas últimas 6 semanas encerradas, mínimo 3 semanas e 4 atividades do responsável, < 60% cumprido; o 10.7
  recebe os mesmos números; sem migration). **10.5 fechado sem código em 2026-12-01**: importar já existe (5.1 + XML) e
  dimensionar para a semana é o 10.7; os itens do cronograma da contratada já vêm no tamanho de atividade (Luis).
- **Épico 10 concluído em 2026-12-01** (10.3 feito no mesmo dia com notificação do navegador).
- **Bloco 3 — Dono:** IA redige o Relatório da Obra (semana/mês/final, texto imparcial; depende do 4.4) — **10.9 NO AR
  2026-11-30**; resumo semanal — **10.10 NO AR 2026-12-01** (cartão "Resumo da semana" na semana encerrada: números do
  código + texto da IA, Copiar/Enviar no WhatsApp; migration 20261212000000). Data book completo na geladeira. Não usar
  "pleito" no app.
