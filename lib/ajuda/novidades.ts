// Novidades do app, da mais recente para a mais antiga. Toda funcionalidade nova ganha uma linha aqui.
import type { Novidade } from "./tipos";

export const NOVIDADES: Novidade[] = [
  {
    data: "2026-12-17",
    texto: "Lookahead só com atividades: ao subir o cronograma, os grupos (itens com subitens na EDT) e os marcos (duração zero ou coluna \"Marco\") já vêm de fora na prévia. O que já está na tela sai com \"Excluir itens do cronograma\" (filtro e marcação em lote), \"Excluir os N grupos\" de uma vez ou \"Excluir do lookahead\" no post-it. O que você exclui não volta ao reimportar e fica em \"Excluídos\" para trazer de volta.",
    href: "/ajuda/programar-semana#lookahead",
  },
  {
    data: "2026-12-17",
    texto: "No plano da semana, \"Levar para um turno\" deixa escolher a data e o período. Dá para adiantar a atividade para um dia antes do programado, até numa semana anterior: ela entra como adiantada, fica fora do PPC desse turno e baixa o saldo da semana em que está programada.",
    href: "/ajuda/programar-semana#acompanhar",
  },
  {
    data: "2026-12-17",
    texto: "Plano da semana mais fácil de ler: uma linha por atividade, com um quadradinho e o efetivo em cada dia planejado, \"0 de 1 feito\" no lugar de meta e saldo, e o \"Efetivo do dia\" no rodapé da mesma grade. E cada atividade ganhou um botão para o turno: antes do dia, \"Preparar o turno de seg 21/12\"; no dia, \"Ir para o turno de hoje\". Ele abre o turno já com a atividade, ou cria o turno.",
    href: "/ajuda/programar-semana#acompanhar",
  },
  {
    data: "2026-12-17",
    texto: "Telas na ordem em que o trabalho acontece: no turno, primeiro a lista de atividades e só depois o \"Mandar o link para o campo\"; no turno em campo, o link fica no alto até a primeira equipe iniciar e \"Fechar turno\" só vira o botão principal quando o campo termina; no celular, antes de \"Iniciar turno\" aparece só o plano do dia. Na atividade nova, quem comanda vem primeiro (na primeira, é só digitar o nome); a cidade da obra ficou opcional; e \"Quadro\", \"Trazer pendentes\", filtros de RDO e \"Programar semana\" só aparecem quando há o que mostrar.",
    href: "/ajuda/check-in#adicionar-atividade",
  },
  {
    data: "2026-12-16",
    texto: "Logo da sua empresa nos PDFs: em \"Minha empresa\", clique em \"Enviar logo\" (PNG ou JPG). O RDO, o arquivo do mês e o Relatório da Obra passam a sair com ele no lugar do logo do Frentia.",
    href: "/ajuda/primeiros-passos#minha-empresa",
  },
  {
    data: "2026-12-16",
    texto: "Mesma equipe também na programação da semana: marque \"Mesma equipe de Demolição, em sequência\" ao planejar, e a grade e o \"Efetivo previsto × real\" contam a turma uma vez só no dia. A marca vai junto quando a atividade entra no turno.",
    href: "/ajuda/programar-semana#adicionar-atividade",
  },
  {
    data: "2026-12-16",
    texto: "Mesma equipe, em sequência: ao preparar o turno, marque \"Mesma equipe de Demolição, em sequência\" numa atividade que a mesma turma faz depois da outra. As pessoas contam uma vez só no efetivo, no quadro e no RDO, em vez de somar.",
    href: "/ajuda/check-in#adicionar-atividade",
  },
  {
    data: "2026-12-16",
    texto: "Parada da equipe toda num aviso só: no celular, \"4 Pedreiros e 2 Serventes parados\" aparece num cartão só, com um \"Voltamos a trabalhar\" e um \"Avisar no WhatsApp\" para todos.",
    href: "/ajuda/campo#parada",
  },
  {
    data: "2026-12-16",
    texto: "Quadro do check-in mais claro: cada atividade mostra um ✓ quando a equipe dela foi confirmada, ou \"aguardando\"; ao lado do responsável fica a equipe confirmada (ou a prevista, em cinza) e o que falta para o previsto; e as atividades ficam uma embaixo da outra.",
    href: "/ajuda/quadro-tv#visoes",
  },
  {
    data: "2026-12-16",
    texto: "Assistente \"O que fazer agora?\": em qualquer tela, ele pergunta o que você quer fazer (tirar o RDO de hoje, importar o cronograma, planejar a semana ou fechar a semana) e leva passo a passo, marcando sozinho o que já foi feito. No celular, o passo da vez fica numa faixa de um toque no pé da tela.",
    href: "/ajuda/primeiros-passos#assistente",
  },
  {
    data: "2026-12-16",
    texto: "Primeiro uso mais simples: a obra de exemplo abre com \"Comece por aqui (5 minutos)\"; obra nova sem turnos mostra \"Seu primeiro RDO em 3 passos\", sem precisar programar a semana; e as telas falam a língua do campo: \"Plano da semana\", \"Próximas semanas (Lookahead)\", \"Resultado da semana (PPC)\" e \"Mandar o link para o campo\". Até a obra encerrar a primeira semana, o menu mostra só o dia a dia.",
    href: "/ajuda/primeiros-passos#primeiro-rdo",
  },
  {
    data: "2026-12-16",
    texto: "Obra de exemplo: toda conta nova já vem com a \"Ampliação do Galpão 3\", com duas semanas de dados fictícios para ver PPC, RDOs e quadro funcionando e o turno de hoje liberado para treinar o check-in. Não conta no limite de obras e pode ser apagada pelo botão \"Apagar obra de exemplo\".",
    href: "/ajuda/primeiros-passos#obra-exemplo",
  },
  {
    data: "2026-12-15",
    texto: "Troca de plano: subir vale na hora e a diferença dos dias que faltam entra na próxima cobrança; descer passa a valer na próxima cobrança. A página Assinatura mostra quanto vem na próxima cobrança e pede confirmação antes de trocar.",
    href: "/ajuda/primeiros-passos#assinatura",
  },
  {
    data: "2026-12-03",
    texto: "Assinatura pelo app: escolha 1, até 3 ou até 5 obras, mensal ou anual, e pague no cartão pela página do Mercado Pago. A conta libera sozinha; trocar de plano e cancelar ficam em Minha empresa, página Assinatura.",
    href: "/ajuda/primeiros-passos#assinatura",
  },
  {
    data: "2026-12-02",
    texto: "Teste grátis de 30 dias e obras ativas: a faixa no topo mostra quantos dias faltam; na lista de obras, cada uma aparece como Ativa, Pausada ou Encerrada. \"Encerrar obra\" guarda a obra só para consulta e libera uma vaga. Obra pausada continua visível, mas não recebe lançamentos.",
    href: "/ajuda/primeiros-passos#situacao-conta",
  },
  {
    data: "2026-12-01",
    texto: "Lembretes no celular do responsável: no link de campo, \"Receber lembretes\" faz o celular avisar na metade do turno, se faltar lançar avanço, e 30 minutos antes do fim, se faltar causa. Cada lembrete vai uma vez por turno; no iPhone, adicione o Frentia à Tela de Início antes.",
    href: "/ajuda/campo#lembretes",
  },
  {
    data: "2026-12-01",
    texto: "Avisos pelo histórico no rascunho da semana: quando um responsável vem cumprindo menos de 60% ou está com bem mais atividades do que costuma, a atividade ganha o selo \"Meta otimista?\" ou \"Carga acima do costume\" com os números e a meta no ritmo de costume. A pré-programação com IA passa a usar os mesmos números.",
    href: "/ajuda/programar-semana#historico-responsavel",
  },
  {
    data: "2026-12-01",
    texto: "Pré-programação da semana com IA: no rascunho, \"Montar pré-programação\" pega o saldo da semana anterior e as atividades do Lookahead e propõe meta, dias, equipe e responsável pelo histórico da obra, comparando com o PPC recente. Você aceita, edita ou descarta cada uma; nada entra sem o seu aceite.",
    href: "/ajuda/programar-semana#pre-programacao",
  },
  {
    data: "2026-12-01",
    texto: "Restrições prováveis no Lookahead: \"Sugerir restrições com IA\" lê as atividades das próximas semanas e sugere PT, andaime, liberação de área, material do cliente e outras travas que a descrição indica. Você corrige, aceita ou descarta; nada é gravado sem o seu aceite.",
    href: "/ajuda/programar-semana#restricoes-provaveis",
  },
  {
    data: "2026-12-01",
    texto: "Resumo da semana: ao encerrar a semana, um cartão junta PPC, causas, HH parado (externas × internas), restrições abertas e extras para medição. A IA escreve um texto curto sobre esses números; você revisa, salva e manda pelo WhatsApp ou copia.",
    href: "/ajuda/encerrar-semana#resumo-semana",
  },
  {
    data: "2026-11-30",
    texto: "Texto de abertura no Relatório da Obra: a IA redige um resumo do período só com o que foi registrado, citando o RDO de cada informação. Você revisa, corrige e salva; o PDF sai com a \"Visão geral do período\" no começo.",
    href: "/ajuda/fechar-turno#relatorio-obra",
  },
  {
    data: "2026-11-29",
    texto: "Paradas pela atividade: o aviso pergunta \"Qual atividade parou?\" (todas marcadas) e o quadro da TV mostra primeiro a atividade, o motivo e o tempo. A equipe vem embaixo, menor, dizendo se parou a equipe toda ou só algumas funções; avisos lançados juntos viram uma linha só.",
    href: "/ajuda/campo#parada",
  },
  {
    data: "2026-11-29",
    texto: "Avisar parada já vem com a equipe toda: um toque registra todas as funções paradas. Se só parte parou, escolha \"Só parte da equipe\" e marque as funções e quantos de cada. Para voltar, \"Equipe toda voltou a trabalhar\" encerra todas juntas.",
    href: "/ajuda/campo#parada",
  },
  {
    data: "2026-11-29",
    texto: "Lookahead em quadro: cada semana tem uma coluna por dia e as atividades viram post-its, esticados pelos dias que ocupam. A cor mostra a situação (livre, com restrição, restrição vencida, já na semana); toque no post-it para ver os detalhes.",
    href: "/ajuda/programar-semana#lookahead",
  },
  {
    data: "2026-11-29",
    texto: "Lookahead aceita o XML do MS Project e do ProjectLibre: em \"Subir cronograma\", escolha o arquivo salvo como XML. Entram só as tarefas (sem os grupos), com código, nome, início e término.",
    href: "/ajuda/programar-semana#lookahead",
  },
  {
    data: "2026-11-29",
    texto: "Recomeçar do zero: em \"Minha empresa\", o botão \"Apagar todas as obras…\" tira todas as obras e tudo dentro delas (pede para digitar APAGAR). A conta e o nome da empresa continuam.",
    href: "/ajuda/primeiros-passos#minha-empresa",
  },
  {
    data: "2026-11-27",
    texto: "Roteiro da semana: a página da obra mostra em que ponto do ciclo do LPS você está (encerrar, Lookahead, programar, turno de hoje). E a nova \"Pauta da reunião\" junta PPC, causas, restrições por responsável e o Lookahead numa página para projetar ou imprimir.",
    href: "/ajuda/metodo-lps#reuniao",
  },
  {
    data: "2026-11-27",
    texto: "Atividade com restrição aberta só entra na semana com um motivo: o Frentia avisa ao levar do Lookahead e ao programar, marca \"Entrou com restrição\" e a Análise mostra quantas dessas foram cumpridas.",
    href: "/ajuda/programar-semana#levar-lookahead",
  },
  {
    data: "2026-11-27",
    texto: "Restrições no Lookahead: em cada item, registre o que impede a execução (tipo, responsável e prazo) e marque como \"Removida\" quando destravar. Vencidas ficam em vermelho.",
    href: "/ajuda/programar-semana#restricoes",
  },
  {
    data: "2026-11-27",
    texto: "Lookahead: veja as próximas 3 a 6 semanas, suba o cronograma do Project ou Primavera (Excel/CSV) ou adicione itens à mão, e leve cada item para a programação da semana.",
    href: "/ajuda/programar-semana#lookahead",
  },
  {
    data: "2026-11-27",
    texto: "Relatório da Obra em PDF: na etapa \"RDOs\", escolha semana, mês ou obra inteira e baixe um documento com a linha do tempo, HH, paradas (externas × internas), serviços extras com a ciência do cliente e fotos.",
    href: "/ajuda/fechar-turno#relatorio-obra",
  },
  {
    data: "2026-11-27",
    texto: "Ciência do cliente nos serviços extras: gere na página da obra um link por semana e mande ao fiscal pelo WhatsApp. Ele confere os extras com foto, HH e material e registra \"Ciente\" com o nome, sem precisar de login.",
    href: "/ajuda/encerrar-semana#ciencia-extras",
  },
  {
    data: "2026-11-27",
    texto: "Serviço extra com HH e material: informe pessoas × horas e os materiais usados. O RDO mostra o \"HH em serviço extra\" separado do escopo programado.",
    href: "/ajuda/durante-o-turno#servico-extra",
  },
  {
    data: "2026-11-27",
    texto: "Serviço extra agora guarda \"Quem do cliente pediu\" (nome e função). Aparece no card da atividade e no RDO.",
    href: "/ajuda/durante-o-turno#servico-extra",
  },
  {
    data: "2026-11-27",
    texto: "Análise ganhou \"HH perdido em paradas\": quantas horas de gente parada o período teve, separadas em causas externas × internas, por causa e por responsável.",
    href: "/ajuda/encerrar-semana#analise",
  },
  {
    data: "2026-11-27",
    texto: "O RDO agora traz o nome da sua empresa no cabeçalho de todas as páginas. Para corrigir o nome, use \"Minha empresa\" no menu lateral.",
    href: "/ajuda/primeiros-passos#minha-empresa",
  },
  {
    data: "2026-11-26",
    texto: "Quadro mostra quem espera quem: equipe parada \"Aguardando outra equipe\" ganha \"⏳ Aguardando …\" no cartão, a equipe aguardada vê quem a espera e sobe para o alto do quadro.",
    href: "/ajuda/quadro-tv#visoes",
  },
  {
    data: "2026-11-26",
    texto: "HH mais justo: cada equipe conta homens-hora do seu \"Iniciar turno\" até o seu \"Terminei minha parte\", e não mais da primeira equipe que começou até a última que terminou.",
    href: "/ajuda/check-in#efetivo",
  },
  {
    data: "2026-11-26",
    texto: "RDO mais organizado: atividades e efetivo separados por responsável, serviço extra marcado em negrito e coluna de observação mais larga.",
    href: "/ajuda/fechar-turno#rdo",
  },
  {
    data: "2026-11-26",
    texto: "Página do turno mais curta: \"Fechar turno\" fica no alto, ao lado de \"Ver quadro\", e a lista do que falta para fechar aparece ali mesmo. A página abre com o que serve para acompanhar (paradas, o que falta e resumo); \"Corrigir execução\", RDO, link de campo e histórico ficam recolhidos, a um toque. O \"Remover\" da atividade ficou discreto.",
    href: "/ajuda/fechar-turno#fechar",
  },
  {
    data: "2026-11-26",
    texto: "Quadro único: abre só pelo link, sem login, e o check-in e o check-out acontecem no mesmo quadro. O selo na barra azul troca sozinho para \"CHECK-OUT\" quando a primeira equipe inicia. E o quadro ganhou o resumo do clima, com a previsão antes do turno.",
    href: "/ajuda/quadro-tv#visoes",
  },
  {
    data: "2026-11-25",
    texto: "Clima automático: o RDO registra sozinho o tempo durante o turno (leitura de 2 em 2 horas, média, máxima, mínima e chuva), pela cidade da obra. Ninguém precisa mais lançar o clima.",
    href: "/ajuda/fechar-turno#clima",
  },
  {
    data: "2026-11-25",
    texto: "Quadro mais legível na TV: de manhã abre no check-in, quem precisa de ajuda vem primeiro, causa externa e interna em cores diferentes e letra maior, observação, selo \"acima da meta\", empréstimo nos dois lados e hora da última atualização.",
    href: "/ajuda/quadro-tv#visoes",
  },
  {
    data: "2026-11-25",
    texto: "Análise (PPC) mais fiel: começa na semana em que a obra começou, mostra \"provisório\" no PPC do período enquanto há semana em andamento e separa as causas em externas, internas e outras.",
    href: "/ajuda/encerrar-semana#analise",
  },
  {
    data: "2026-11-25",
    texto: "O quadro agora só exibe: \"Problemas e oportunidades\" se cadastram, resolvem e apagam na página do turno.",
    href: "/ajuda/quadro-tv#problemas",
  },
  {
    data: "2026-11-25",
    texto: "Números mais claros: o turno e o RDO mostram \"Cumprimento do dia\" com o avanço físico ao lado, e a semana mostra o avanço físico junto do PPC, cada um com uma explicação curta (ⓘ).",
    href: "/ajuda/encerrar-semana#numeros-diferentes",
  },
  {
    data: "2026-11-24",
    texto: "Resumo do turno no topo do quadro: anel com as concluídas, \"Tempo do turno\" × \"Avanço do dia\" com aviso \"abaixo do ritmo\" e a aderência da obra. O gráfico dia a dia mudou para a Análise (PPC).",
    href: "/ajuda/quadro-tv#resumo-turno",
  },
  {
    data: "2026-11-24",
    texto: "Quadro com \"Problemas e oportunidades\": anote o problema, a ação, quem cuida e o prazo; os abertos aparecem no quadro e na TV.",
    href: "/ajuda/quadro-tv#problemas",
  },
  {
    data: "2026-11-24",
    texto: "O que ficou com saldo na semana anterior aparece no rascunho da semana seguinte: \"Trazer\" já preenche a atividade com a meta igual ao saldo. Se a semana anterior ainda lançar depois, o app avisa e oferece \"Atualizar meta\".",
    href: "/ajuda/programar-semana#trazer-semana-anterior",
  },
  {
    data: "2026-11-24",
    texto: "Check-in mais simples: a equipe se ajusta no \"Editar\" de cada atividade e o botão \"Confirmar\" confirma a atividade e a equipe dela, que já entra no efetivo do responsável. Saiu o quadro \"Efetivo\" separado.",
    href: "/ajuda/check-in#efetivo",
  },
  {
    data: "2026-11-24",
    texto: "Atividades em sequência: \"Continuar no próximo turno\" liga a atividade do dia à da noite (ou ao dia seguinte) e o que faltar ou sobrar num turno passa para a meta do próximo.",
    href: "/ajuda/programar-semana#continuar-proximo-turno",
  },
  {
    data: "2026-11-23",
    texto: "Botão \"Iniciar turno\" no link de campo: o horário real do turno sai sozinho do primeiro início e do último \"Terminei minha parte\". O clima voltou a ser lançado pelo responsável no celular.",
    href: "/ajuda/campo#iniciar",
  },
  {
    data: "2026-11-23",
    texto: "Programação mais rápida: o formulário mantém local, dias, período, responsável e equipe entre uma atividade e outra, botão \"Duplicar\", confirmação antes de programar e especialidade no responsável.",
    href: "/ajuda/programar-semana#adicionar-atividade",
  },
  {
    data: "2026-11-23",
    texto: "Link de campo mais fácil: reabrir o link no mesmo celular já entra com o seu nome, botão \"Trocar\" maior, aviso de sem sinal em destaque, metas inteiras para peças e mensagens em português.",
    href: "/ajuda/campo#escolher-nome",
  },
  {
    data: "2026-11-23",
    texto: "No link de campo, cada um lança só o que é seu: confirmação do nome, \"Ver tudo\" só para olhar, horário e clima com o planejador e envio automático quando todos terminam.",
    href: "/ajuda/campo#escolher-nome",
  },
  {
    data: "2026-11-23",
    texto: "O efetivo já vem com a equipe prevista: confirme ou ajuste com − e +.",
    href: "/ajuda/campo#efetivo",
  },
  {
    data: "2026-11-23",
    texto: "O que falta: no turno, veja por responsável o que ainda não foi registrado e cobre pelo WhatsApp com um toque.",
    href: "/ajuda/durante-o-turno#o-que-falta",
  },
  {
    data: "2026-11-22",
    texto: "Conte como foi o dia: no link de campo, escreva ou dite e a IA organiza o lançamento para você conferir antes de gravar.",
    href: "/ajuda/campo#contar-dia",
  },
  {
    data: "2026-11-22",
    texto: "Lançamento mais claro: \"Total feito hoje\", botão \"+ Somar\" e pergunta antes de trocar um parcial pela meta.",
    href: "/ajuda/campo#lancar",
  },
  {
    data: "2026-11-22",
    texto: "A causa só é pedida no fim: ao tocar \"Terminei minha parte\", enviar ou fechar o turno.",
    href: "/ajuda/fechar-turno#causas",
  },
  { data: "2026-11-18", texto: "Manual do usuário: esta Ajuda, com o passo a passo de cada tarefa.", href: "/ajuda" },
  {
    data: "2026-11-17",
    texto: "Serviço extra e adiantar atividade, pelo campo e pelo planejador.",
    href: "/ajuda/durante-o-turno#servico-extra",
  },
  {
    data: "2026-11-17",
    texto: "Aviso de parada: o responsável avisa na hora, com causa, gente parada e foto.",
    href: "/ajuda/durante-o-turno#paradas",
  },
  {
    data: "2026-11-16",
    texto: "Links de campo e da TV continuam visíveis e pedem confirmação antes de gerar um novo.",
    href: "/ajuda/check-in#enviar-link",
  },
  {
    data: "2026-11-16",
    texto: "Efetivo e HH corretos: empréstimo entre equipes, gente parada e desconto do intervalo.",
    href: "/ajuda/check-in#efetivo",
  },
  {
    data: "2026-11-16",
    texto: "Sinal fraco: o que não salvou fica marcado e é reenviado quando a rede volta.",
    href: "/ajuda/duvidas#nao-salvo",
  },
  {
    data: "2026-11-16",
    texto: "Mais de uma aba aberta: o app avisa o conflito em vez de desfazer o que foi gravado.",
    href: "/ajuda/duvidas#conflito-abas",
  },
];
