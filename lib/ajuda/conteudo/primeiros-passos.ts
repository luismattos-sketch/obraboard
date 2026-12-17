import type { Capitulo } from "../tipos";

export const primeirosPassos: Capitulo = {
  slug: "primeiros-passos",
  titulo: "Primeiros passos",
  resumo: "Crie a conta e a obra, cadastre os responsáveis e gere o link do quadro da TV.",
  noIndice: false,
  passos: [
    {
      id: "criar-conta",
      titulo: "Crie sua conta",
      texto: [
        "Em www.frentia.com.br, clique em \"Testar 30 dias grátis\" (sem cartão). Informe seu nome, a empresa, o e-mail e uma senha.",
        "Confirme o e-mail pelo link que chega na sua caixa de entrada e entre com \"Entrar\".",
      ],
      dica: "Quem tem login é o planejador. Os responsáveis de campo não precisam de conta: eles usam o link do turno.",
    },
    {
      id: "obra-exemplo",
      titulo: "Conheça a obra de exemplo",
      texto: [
        "Na primeira vez que você entra, o Frentia prepara a \"Ampliação do Galpão 3\", uma obra com dados fictícios e o selo \"Exemplo\". Ela já tem duas semanas encerradas e a semana atual em andamento. No topo da obra, o cartão \"Comece por aqui (5 minutos)\" leva ao turno de hoje, a um RDO pronto e ao \"Resultado da semana (PPC)\"; vale abrir também as \"Próximas semanas (Lookahead)\" e o quadro para ver como ficam com números.",
        "Na lista de obras, o botão \"Criar minha obra\" abre a sua obra de verdade quando você quiser.",
        "O turno de hoje da obra de exemplo está liberado para campo e sem lançamentos: use-o para treinar o check-in e o link do responsável no celular.",
        "Ela não conta no limite de obras. Durante o teste grátis dá para lançar nela; depois de assinar, fica só para consulta. A IA não funciona na obra de exemplo, e os PDFs dela saem com a linha \"OBRA DE EXEMPLO — dados fictícios\".",
        "Quando não precisar mais, abra a obra e clique em \"Apagar obra de exemplo\", no fim da página. Ela não volta depois de apagada.",
      ],
      captura: {
        alt: "Lista de obras com a obra de exemplo e o selo Exemplo",
        alvo: { papel: "heading", nome: "Ampliação do Galpão 3" },
        dispositivo: "computador",
      },
    },
    {
      id: "assistente",
      titulo: "Peça ajuda ao assistente: \"O que fazer agora?\"",
      texto: [
        "Em qualquer tela, o botão \"O que fazer agora?\", no canto de baixo, abre o assistente. Ele pergunta \"O que você quer fazer agora?\" e oferece quatro caminhos: \"Tirar o RDO de hoje\", \"Importar o cronograma\", \"Planejar a semana\" e \"Fechar a semana e ver o resultado\". O selo \"Sugerido agora\" marca o que faz mais sentido para o dia.",
        "Escolha um caminho e o assistente mostra os passos, com o passo da vez em destaque e um botão que leva direto à tela certa. Os passos ficam marcados sozinhos conforme você faz cada coisa no app (ou o campo faz pelo link).",
        "Enquanto você segue o caminho, uma faixa no pé da tela mostra o passo da vez. Toque nela para ver todos os passos, em \"Ir\" para abrir a tela do passo, ou no X para fechar. O botão \"O que fazer agora?\" reabre de onde você parou.",
        "Na tela \"Nova obra\", o assistente mostra o que preencher (só o nome é obrigatório) e, depois de \"Criar obra\", passa a seguir a obra nova.",
      ],
      dica: "O assistente segue a obra aberta na tela. Fora de uma obra, ele segue a última que você abriu. Para trocar, escolha outra obra no próprio assistente ou em \"Escolher obra\".",
    },
    {
      id: "minha-empresa",
      titulo: "Confira o nome e o logo da empresa",
      texto: [
        "No menu lateral, \"Minha empresa\" mostra o nome que aparece no cabeçalho de todas as páginas do RDO. Para corrigir, digite o nome novo em \"Nome da empresa (aparece no RDO)\": salva sozinho.",
        "Para usar o logo da sua empresa no lugar do Frentia, clique em \"Enviar logo\" e escolha uma imagem PNG ou JPG de até 2 MB. O Frentia reduz a imagem sozinho, e o logo passa a sair no cabeçalho do RDO, do arquivo com os RDOs do mês e do Relatório da Obra. \"Trocar logo\" põe outro; \"Tirar logo\" volta ao do Frentia. Só o dono da empresa troca o logo.",
        "RDOs já emitidos também saem com o nome e o logo novos quando você baixar de novo.",
        "Fez testes e quer começar de novo? Na mesma página, em \"Recomeçar do zero\", clique em \"Apagar todas as obras…\", digite APAGAR e confirme. Saem todas as obras e tudo o que está nelas (semanas, turnos, RDOs, quadro, Lookahead e fotos); a conta, o login e o nome da empresa ficam. Não dá para desfazer.",
      ],
      captura: {
        alt: "Página Minha empresa com o campo do nome da empresa",
        alvo: { papel: "textbox", nome: "Nome da empresa (aparece no RDO)" },
        dispositivo: "computador",
      },
    },
    {
      id: "criar-obra",
      titulo: "Crie a obra",
      texto: [
        "Clique em \"Nova obra\" no seletor de obra do menu lateral ou no topo da lista de obras (enquanto só houver a obra de exemplo, o botão se chama \"Criar minha obra\"). Preencha o \"Nome da obra\", se quiser, digite a cidade em \"Cidade (opcional, para o clima)\" e toque nela na lista (é por ela que o RDO registra o clima; dá para informar depois em \"Ajustes da obra\") e, se quiser, informe o cliente e o endereço.",
        "Clique em \"Criar obra\". A obra abre e passa a aparecer no menu lateral. No começo o menu mostra só o dia a dia (\"Plano da semana\", \"Turnos\" e \"RDOs\"); \"Próximas semanas (Lookahead)\" e \"Resultado da semana (PPC)\" aparecem em \"Ver todas as etapas\" e ficam fixos depois que a obra encerra a primeira semana.",
      ],
      captura: {
        alt: "Formulário de nova obra com nome, cliente e endereço",
        alvo: { papel: "button", nome: "Criar obra" },
        dispositivo: "computador",
      },
    },
    {
      id: "primeiro-rdo",
      titulo: "Faça o primeiro RDO sem programar a semana",
      texto: [
        "Numa obra nova, sem turnos, a página da obra mostra \"Seu primeiro RDO em 3 passos\": crie o turno de hoje, escreva as atividades do dia e quem comanda cada uma, e mande o link para o campo. No fim do dia, confira o que foi feito, e o RDO sai pronto.",
        "Clique em \"Começar o turno de hoje\". Se não souber a meta de uma atividade, use \"Não sei a meta: usar 1 serviço\" no formulário. Quem prefere o método completo clica em \"Prefiro programar a semana primeiro\".",
      ],
      dica: "Depois que a primeira semana estiver programada ou o primeiro turno existir, o cartão dá lugar ao \"Roteiro da semana\".",
    },
    {
      id: "responsaveis",
      titulo: "Cadastre os responsáveis",
      texto: [
        "Na página da obra, clique em \"Responsáveis\" para abrir a seção (o número entre parênteses é quantos estão ativos) e depois em \"+ Novo responsável\". Informe o nome e, se quiser, a especialidade (Elétrica, andaime, solda…) e o telefone, e clique em \"Salvar\". A especialidade aparece ao lado do nome no menu \"Responsável\".",
        "Responsável é quem assume as atividades no campo e lança o que foi feito pelo link do turno. Cada atividade e cada equipe do efetivo fica com um responsável.",
      ],
      dica: "Também dá para cadastrar um responsável na hora, pelo menu \"Responsável\" de qualquer atividade (opção \"+ Novo responsável…\").",
      captura: {
        alt: "Seção Responsáveis da obra com a lista e o botão de novo responsável",
        alvo: { papel: "button", nome: "+ Novo responsável" },
        dispositivo: "computador",
      },
    },
    {
      id: "link-quadro",
      titulo: "Gere o link do quadro da TV",
      texto: [
        "Ainda na página da obra, no bloco \"Link do quadro (TV / gestor)\", clique em \"Gerar link\".",
        "Use \"Copiar\" para mandar o link a quem vai abrir o quadro numa TV do canteiro, ou \"Abrir\" para ver o quadro agora. O quadro não pede login e só mostra; ninguém edita por ele.",
      ],
      captura: {
        alt: "Bloco do link do quadro com os botões Copiar e Abrir",
        alvo: { papel: "heading", nome: "Link do quadro (TV / gestor)" },
        dispositivo: "computador",
      },
    },
    {
      id: "situacao-conta",
      titulo: "Teste grátis, obras ativas e encerrar obra",
      texto: [
        "A conta nova vem com 30 dias de teste grátis, com tudo liberado e até 3 obras ativas. A faixa no topo mostra quantos dias faltam e tem o link \"Assinar\".",
        "Na lista de obras, cada obra aparece como \"Ativa\", \"Pausada\" ou \"Encerrada\". Terminou a obra? Clique em \"Encerrar obra\" e em \"Confirmar encerramento\": ela fica guardada só para consulta e libera uma vaga. \"Reabrir\" traz de volta, se houver vaga.",
        "Quando há mais obras que vagas (por exemplo, quando o teste acaba), as que passam do limite ficam \"Pausada\": você vê e baixa tudo, mas ninguém lança nada novo, e o link do campo e o quadro da TV mostram \"Obra pausada — fale com o planejador\". Use \"Manter ativa\" para escolher qual obra continua. Nada é apagado.",
      ],
      dica: "A ciência do fiscal pelo link da semana continua funcionando mesmo com a obra pausada.",
      captura: {
        alt: "Lista de obras com o selo Ativa e o botão Encerrar obra",
        alvo: { papel: "button", nome: "Encerrar obra" },
        dispositivo: "computador",
      },
    },
    {
      id: "assinatura",
      titulo: "Assine o Frentia",
      texto: [
        "Na faixa do topo, clique em \"Assinar\" (ou, em \"Minha empresa\", em \"Ver assinatura\"). Escolha o plano (1, até 3 ou até 5 obras) e a cobrança: mensal ou anual, com 2 meses grátis.",
        "Confira o \"E-mail da sua conta Mercado Pago\" e clique em \"Assinar com Mercado Pago\". O pagamento é feito no cartão, na página do Mercado Pago, entrando com essa mesma conta. Ao voltar, a assinatura aparece como \"Ativa\" e as obras do plano ficam liberadas.",
        "No plano mensal, em \"Trocar plano\", subir de plano vale na hora: a diferença dos dias que faltam entra na próxima cobrança. Descer vale a partir da próxima cobrança; até lá você continua com o plano maior (\"Desistir da mudança\" desfaz). Antes de gravar, a tela mostra quanto será cobrado. \"Cancelar assinatura\" mantém tudo funcionando até o fim do período pago; depois, as obras ficam só para consulta.",
        "Se uma cobrança for recusada, a faixa avisa e você tem 7 dias para atualizar o cartão no Mercado Pago antes de as obras ficarem só para consulta.",
      ],
      dica: "Nos primeiros clientes vale o preço de fundador, garantido por 12 meses. Desistiu logo após a primeira cobrança? Até 7 dias, devolvemos o valor: fale com a gente pelo WhatsApp.",
      captura: {
        alt: "Página Assinatura com os planos, a cobrança mensal ou anual e o botão Assinar com Mercado Pago",
        alvo: { papel: "button", nome: "Assinar com Mercado Pago" },
        dispositivo: "computador",
      },
    },
  ],
};
