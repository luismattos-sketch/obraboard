import type { Capitulo } from "../tipos";

export const programarSemana: Capitulo = {
  slug: "programar-semana",
  titulo: "Programar a semana",
  resumo: "Olhe as próximas semanas no Lookahead e monte a programação da semana com meta, dias, equipe prevista e responsável de cada atividade.",
  noIndice: false,
  passos: [
    {
      id: "lookahead",
      titulo: "Olhe as próximas semanas no Lookahead",
      texto: [
        "Na etapa \"Próximas semanas (Lookahead)\" do menu (numa obra nova, em \"Ver todas as etapas\"), veja o que vem nas próximas 3 a 6 semanas (escolha 3, 4, 5 ou 6 no topo). Cada semana é um quadro com uma coluna por dia (segunda a sábado; o domingo aparece quando alguma atividade começa ou termina nele) e cada item do cronograma é um post-it esticado pelos dias que ocupa. Um item longo aparece em todas as semanas que cobre, com \"◀ desde dd/mm\" ou \"até dd/mm ▶\" quando passa da semana.",
        "A cor do post-it mostra a situação: amarelo = livre, laranja = com restrição aberta, vermelho = restrição vencida, azul = já levado para a semana (a legenda fica no topo). Toque no post-it para abrir os detalhes: restrições, \"Levar para esta semana\", \"Excluir do lookahead\" nos itens importados e, nos itens manuais, editar e apagar.",
        "Para trazer o cronograma da contratada, use \"Subir cronograma\". Do MS Project ou do ProjectLibre, o mais fácil é \"Salvar como\" → XML: o arquivo entra direto, só com as tarefas (os grupos e os marcos ficam de fora). Do Primavera ou de outra planilha, exporte em Excel (.xlsx) ou CSV: o Frentia adivinha as colunas (código/EDT, nome, início, término e, se houver, local, quantidade, unidade, duração e marco) e mostra uma prévia: quantos itens são novos, quantos mudaram, quantos saem do cronograma e quais linhas foram ignoradas.",
        "Grupos e marcos não são atividades, então a prévia já os deixa de fora: grupo é o item que tem subitens na EDT (o \"3\" quando existe \"3.1\"); marco é a linha com duração zero ou com a coluna \"Marco\" marcada. Numa planilha sem coluna de duração nem de marco, os marcos só dá para tirar depois, na tela. Em \"N grupos e M marcos ficam de fora\", marque o que quiser importar mesmo assim.",
        "Para tirar o que já está na tela, use \"Excluir itens do cronograma\": filtre pelo código ou pelo nome, marque e exclua. Se o cronograma tiver grupos importados, aparece também \"Excluir os N grupos\", que tira todos de uma vez. O que você exclui sai do quadro, das pautas e da pré-programação, não volta quando você sobe o cronograma de novo e fica em \"Excluídos\", com \"Trazer de volta\".",
        "Quando o cronograma for revisado, suba o arquivo de novo: cada linha é reconhecida pelo código. O que mudou é atualizado, o que sumiu fica como \"Saiu do cronograma\" e nada que já foi levado para uma semana é apagado.",
        "Sem cronograma? Use \"Adicionar item\" e monte o lookahead à mão (descrição, início e término). Itens manuais podem ser editados e apagados; os importados seguem o arquivo.",
      ],
      captura: {
        alt: "Lookahead em quadro: cada semana com colunas de segunda a sábado e os itens como post-its coloridos",
        alvo: { papel: "heading", nome: "Próximas semanas (Lookahead)" },
        dispositivo: "computador",
      },
    },
    {
      id: "restricoes",
      titulo: "Marque as restrições de cada item",
      texto: [
        "Toque no post-it do item e, nos detalhes, em \"Restrições\" e em \"Adicionar restrição\": escolha o tipo (material, área não liberada, segurança, falta de projeto…), descreva o que impede, informe o responsável por destravar (alguém da equipe ou do cliente) e, se quiser, o prazo.",
        "O post-it fica laranja enquanto houver restrição aberta e vermelho se alguma passou do prazo (nos detalhes, o selo mostra quantas e \"vencida\"). Quando a trava for resolvida, toque em \"Removida\" — ela vai para \"Removidas\" e pode ser reaberta.",
        "Use a lista na reunião semanal: o objetivo é chegar à semana com o item sem restrição aberta.",
      ],
      captura: {
        alt: "Restrições de um item do lookahead com tipo, responsável e prazo",
        alvo: { papel: "heading", nome: "Restrições" },
        dispositivo: "computador",
      },
    },
    {
      id: "restricoes-provaveis",
      titulo: "Peça à IA as restrições prováveis",
      texto: [
        "No topo do Lookahead, \"Sugerir restrições com IA\" lê as atividades das semanas que estão na tela (até 60, as que começam primeiro) e sugere o que provavelmente vai travar cada uma: PT de trabalho em altura ou a quente, andaime, liberação de área, material do cliente, guindaste… Só entra o que a descrição ou o local indicam, e nada que já esteja aberto no item.",
        "Cada sugestão vem com tipo, descrição, responsável e prazo (o dia anterior ao início da atividade) e uma linha dizendo por quê. Para corrigir algum campo, toque em \"Editar\"; depois, em \"Aceitar\": a sugestão vira uma restrição do item, igual às que você cadastra à mão. \"Descartar\" só tira da lista; \"Aceitar todas\" aceita as da atividade de uma vez. Nada é gravado sem o seu aceite.",
        "As sugestões ficam só na tela: se sair da página, gere de novo. São até 3 análises por obra por dia.",
      ],
      captura: {
        alt: "Sugestões de restrições da IA agrupadas por atividade, com Aceitar e Descartar",
        alvo: { papel: "button", nome: "Sugerir restrições com IA" },
        dispositivo: "computador",
      },
    },
    {
      id: "levar-lookahead",
      titulo: "Leve o item para a semana",
      texto: [
        "Nos detalhes do post-it, em \"Levar para esta semana\", o Frentia abre a programação daquela semana (cria o rascunho se ainda não existe) com o formulário preenchido: descrição, local, unidade, dias do período e meta igual à quantidade do item. Ajuste a meta, o responsável e a equipe para o que cabe na semana.",
        "Para quebrar um item grande em partes, leve-o de novo e mude a descrição e a meta. No Lookahead, o post-it fica azul (ou mostra \"já na semana\") e os detalhes dizem \"Na semana de dd/mm\"; se o cronograma mudar depois, aparece \"mudou\" no post-it e \"Mudou desde que foi levado\" nos detalhes (a atividade da semana não muda sozinha).",
        "Se o item tem restrição aberta, o formulário mostra quais são e pede \"Por que entra mesmo assim?\". A atividade entra com o selo \"Entrou com restrição\" e o motivo, e a Análise mostra depois quantas dessas foram cumpridas.",
        "Semana já programada não recebe itens do lookahead.",
      ],
      captura: {
        alt: "Detalhes do post-it com o botão Levar para esta semana",
        alvo: { papel: "button", nome: "Levar para esta semana" },
        dispositivo: "computador",
      },
    },
    {
      id: "abrir-programacao",
      titulo: "Abra a programação da semana",
      texto: [
        "No menu lateral, clique em \"Plano da semana\". A lista mostra as semanas da obra, da mais recente para a mais antiga, com a situação de cada uma (Rascunho, Programada, Aguardando encerramento ou Encerrada) e o PPC.",
        "Enquanto a semana atual não tem programação (obra nova), o botão em destaque é \"Programar esta semana\"; depois, passa a ser \"Programar próxima semana\". Para outra semana, escolha uma data em \"Data da semana\" e clique em \"Abrir semana\": o app usa a segunda-feira daquela semana.",
      ],
      captura: {
        alt: "Lista de semanas da programação com os botões para abrir uma semana",
        alvo: { papel: "button", nome: "Abrir semana" },
        dispositivo: "computador",
      },
    },
    {
      id: "adicionar-atividade",
      titulo: "Adicione as atividades",
      texto: [
        "A semana começa como rascunho. Em \"Nova atividade\", preencha a \"Descrição\", o \"Local (opcional)\", a \"Unidade\" e a \"Meta da semana\" (quanto deve ficar pronto até domingo).",
        "Marque os \"Dias\" em que a atividade vai ser feita e o \"Período\" (Diurno ou Noturno). O app divide a meta pelos dias e mostra a sugestão diária. Meta inteira (peças, tubos, un) é dividida em números inteiros, sem \"0,5 un\": o último dia fica com o que sobrar.",
        "Em \"Equipe prevista\", informe as funções e quantas pessoas de cada (\"Adicionar função\" para mais linhas). Escolha o \"Responsável\" pela atividade e clique em \"Adicionar atividade\".",
        "A mesma turma faz uma atividade depois da outra no mesmo dia (por exemplo, \"Demolição\" e depois \"Limpeza\")? Na segunda, marque \"Mesma equipe de Demolição, em sequência\" em vez de digitar a equipe de novo. A opção aparece para atividades do mesmo responsável e período. No efetivo do dia, as mesmas pessoas contam uma vez só (vale o maior número de cada função), e a marca vai junto para o turno.",
        "Depois de adicionar, o formulário limpa só a \"Descrição\" e a \"Meta da semana\": local, unidade, dias, período, responsável e equipe continuam preenchidos para a próxima atividade. Para repetir uma atividade parecida (ex.: a mesma no turno da noite), clique em \"Duplicar\" nela e troque só o que muda.",
      ],
      dica: "Atividade sem responsável não trava nada, mas o app avisa. Com responsável, cada um vê só a sua parte no link de campo.",
      captura: {
        alt: "Formulário de nova atividade da semana com meta, dias, período e equipe prevista",
        alvo: { papel: "button", nome: "Adicionar atividade" },
        dispositivo: "computador",
      },
    },
    {
      id: "trazer-semana-anterior",
      titulo: "Traga o que ficou da semana anterior",
      texto: [
        "No rascunho, o bloco \"Não concluídas da semana anterior\" lista as atividades da semana passada que ficaram com saldo, ex.: \"faltam 20 m² de 120 m²\". Clique em \"Trazer\": o formulário abre já preenchido, com a meta igual ao saldo. Ajuste os dias, o responsável e a meta se precisar e clique em \"Adicionar atividade\". Depois de trazida, a linha mostra \"Trazida ✓\".",
        "A semana anterior não muda: a atividade continua \"não cumprida\" no PPC dela, com a causa informada.",
        "Se a semana anterior ainda lançar execução depois que você trouxe (ex.: o turno de sábado), a atividade trazida mostra \"Saldo da semana anterior mudou: era 20 m², agora 12 m²\" e o botão \"Atualizar meta\". Nada muda sozinho: você decide. O botão vale também com a semana já programada, enquanto a atividade ainda não entrou em nenhum turno; depois disso, reabra a semana para mudar a meta.",
      ],
      dica: "Atividades em sequência (dia e noite) entram como um item só, com o saldo somado da sequência.",
      captura: {
        alt: "Bloco Não concluídas da semana anterior com o saldo e o botão Trazer",
        alvo: { papel: "button", nome: "Trazer" },
        dispositivo: "computador",
      },
    },
    {
      id: "pre-programacao",
      titulo: "Peça à IA uma pré-programação",
      texto: [
        "No topo do rascunho, \"Montar pré-programação\" junta o que ficou com saldo da semana anterior e as atividades do Lookahead que caem nesta semana (e ainda não estão nela). A IA olha as últimas semanas da obra e propõe, para cada uma, a meta da semana, os dias, o período, a equipe e o responsável, com uma linha dizendo por quê.",
        "Acima das propostas, o app compara a carga: quantas atividades a obra costuma programar, o PPC das últimas semanas encerradas e quantas ficam nesta semana com a proposta. O que a IA acha melhor deixar para depois aparece recolhido em \"Ficaram de fora\", com o motivo.",
        "\"Aceitar\" inclui a atividade na semana como está; \"Editar\" abre o formulário já preenchido para você ajustar antes de adicionar; \"Descartar\" só tira da lista; \"Aceitar todas\" inclui as propostas de uma vez. Item com restrição aberta mostra \"Revisar\": o formulário pede o motivo para entrar mesmo assim. A meta nunca passa da quantidade do item nem do saldo, e nada entra sem o seu aceite.",
        "As propostas ficam só na tela: se sair da página, monte de novo. São até 3 pré-programações por obra por dia.",
      ],
      captura: {
        alt: "Pré-programação da IA com propostas de meta, dias, equipe e responsável, e os botões Aceitar, Editar e Descartar",
        alvo: { papel: "button", nome: "Montar pré-programação" },
        dispositivo: "computador",
      },
    },
    {
      id: "historico-responsavel",
      titulo: "Veja os avisos pelo histórico da equipe",
      texto: [
        "Quando a obra já tem pelo menos 3 semanas encerradas, o rascunho compara cada responsável com o próprio histórico nessas semanas. Quem cumpriu menos de 60% das atividades ganha, em cada atividade, o selo \"Meta otimista?\": os números, a causa mais comum e a meta no ritmo de costume (o quanto costuma entregar da meta).",
        "Quem está com bem mais atividades do que costuma ter numa semana ganha o selo \"Carga acima do costume\". No topo do rascunho, o cartão \"Atenção pelo histórico\" junta os responsáveis com algum aviso. O aviso só aparece para quem tem pelo menos 4 atividades nas semanas encerradas.",
        "É só um aviso: nada é bloqueado e a meta é você quem decide. A pré-programação com IA usa os mesmos números para propor metas mais realistas.",
      ],
      captura: {
        alt: "Cartão Atenção pelo histórico no topo do rascunho, com o quanto o responsável cumpriu nas semanas encerradas e a causa mais comum",
        alvo: { papel: "heading", nome: "Atenção pelo histórico" },
        dispositivo: "computador",
      },
    },
    {
      id: "continuar-proximo-turno",
      titulo: "Continue a atividade no próximo turno",
      texto: [
        "Quando o turno da noite continua o mesmo serviço do dia (ex.: o mesmo andaime), clique em \"Continuar no próximo turno\" na atividade. Atividade de um dia vai para o turno seguinte (dia → noite, noite → dia seguinte); de vários dias, vai para o outro período nos mesmos dias. Troque o responsável e a equipe e clique em \"Adicionar atividade\". Dá para encadear quantos turnos precisar.",
        "As atividades ligadas aparecem juntas na lista, com a meta total da sequência. O que faltar num turno passa para o seguinte: faltou 4 m no dia, a noite fica com meta 16 m; sobrou 3 m, a noite fica com 9 m. O último turno da sequência fica com todo o saldo.",
        "O turno que não cumpriu continua \"não cumprido\" e pede causa; o seguinte é medido pela meta herdada. No link de campo e no quadro aparece de onde veio a diferença, ex.: \"inclui 4 m do turno do dia (Luis)\".",
      ],
      dica: "O vínculo é opcional e só vale dentro da mesma semana. Sem vínculo, cada atividade segue a divisão normal da meta pelos dias.",
      captura: {
        alt: "Atividades do dia e da noite agrupadas como uma sequência, com o botão Continuar no próximo turno",
        alvo: { papel: "button", nome: "Continuar no próximo turno" },
        dispositivo: "computador",
      },
    },
    {
      id: "programar",
      titulo: "Programe a semana",
      texto: [
        "Se alguma atividade veio do lookahead e o item ganhou restrição depois, \"Programar semana\" lista essas atividades e pede um motivo antes de travar a lista.",
        "Confira a lista em \"Atividades da semana\" (\"Editar\" ou \"Apagar\" em cada uma) e clique em \"Programar semana\". O app pede confirmação, porque depois disso a lista, as metas e a equipe ficam travadas.",
        "A partir daí a semana fica Programada: cada turno novo daquela semana já vem com as atividades do dia e a quantidade sugerida.",
      ],
      captura: {
        alt: "Rascunho da semana com a lista de atividades e o botão Programar semana",
        alvo: { papel: "button", nome: "Programar semana" },
        dispositivo: "computador",
      },
    },
    {
      id: "acompanhar",
      titulo: "Acompanhe a semana",
      texto: [
        "Com a semana programada, a mesma tela mostra o PPC da semana (provisório até encerrar) e, em \"Atividades programadas\", uma linha por atividade: o nome, o responsável e quanto já foi feito (\"0 de 1 feito\"), e um quadradinho em cada dia planejado com o efetivo dentro. A cor do quadradinho mostra a situação: azul sem execução, amarelo em andamento e verde cumprida. No rodapé da mesma grade, \"Efetivo do dia\" soma as pessoas de cada dia.",
        "Para levar uma atividade ao turno, clique em \"Levar para um turno\" e escolha a data e o período. A data já vem com hoje, se for dia dela, ou com o próximo dia programado. Clique em \"Abrir o turno\": o app abre o turno já com a atividade, e cria o turno se ainda não existe.",
        "Para adiantar, escolha um dia antes do programado, até numa semana anterior e no outro período. A atividade entra no turno como adiantada: fica fora do PPC desse turno, e o que for feito baixa o saldo da semana em que ela está programada, sem contar duas vezes. Depois que os dias passam, \"Ver o turno de\" leva ao último turno em que ela entrou.",
        "Também aparecem as atividades \"Fora da programação (extra)\" lançadas nos turnos e o quadro \"Efetivo previsto × real\" por dia, período e função.",
      ],
      captura: {
        alt: "Semana programada com PPC provisório, atividades e efetivo previsto × real",
        alvo: { papel: "heading", nome: "Efetivo previsto × real" },
        dispositivo: "computador",
      },
    },
    {
      id: "reabrir",
      titulo: "Reabra a programação",
      texto: [
        "Precisa mudar algo numa semana já programada? Clique em \"Reabrir programação\", informe o motivo e confirme. Edite as atividades e clique em \"Programar semana\" de novo.",
        "O que já foi lançado nos turnos continua ligado às atividades.",
      ],
    },
  ],
};
