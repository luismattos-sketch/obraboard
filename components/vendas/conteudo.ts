/** 7.7 Página de vendas: textos e imagens (capturas reais do manual em public/ajuda). */
export const DORES = [
  {
    titulo: "Descobre o atraso só no fim da semana",
    texto: "Quando a planilha fecha, a semana já foi. O Frentia mostra durante o turno o que andou, o que parou e por quê.",
  },
  {
    titulo: "Hora parada e serviço extra sem registro viram prejuízo",
    texto: "Liberação de frente, material do cliente, serviço fora do escopo: cada parada e cada extra fica registrado com hora, equipe e ciência do fiscal.",
  },
  {
    titulo: "Planilha e WhatsApp não mostram quem travou o quê",
    texto: "Cada atividade tem responsável, meta e causa. Você vê o cumprimento de cada semana e onde a obra perde horas.",
  },
] as const;

export const PASSOS = [
  {
    titulo: "Planeje a semana",
    texto: "Monte a programação a partir do cronograma. A IA sugere metas, equipes e as travas prováveis, como andaime, PT e material do cliente.",
    imagem: { src: "/ajuda/programar-semana-pre-programacao.png", largura: 1280, altura: 800, alt: "Tela de programação da semana com a pré-programação sugerida" },
  },
  {
    titulo: "O campo lança pelo celular",
    texto: "Cada responsável abre um link, sem instalar nada e sem senha, e lança efetivo, avanço e paradas em poucos toques.",
    imagem: { src: "/ajuda/campo-lancar.png", largura: 412, altura: 839, alt: "Tela do celular do responsável lançando o avanço" },
  },
  {
    titulo: "Você acompanha e recebe os relatórios",
    texto: "Quadro na TV do canteiro, diário de obra em PDF todo dia e o Relatório da Obra do mês, com as horas paradas por causa.",
    imagem: { src: "/ajuda/durante-o-turno-quadro.png", largura: 1280, altura: 800, alt: "Quadro da obra com o andamento das equipes" },
  },
] as const;

export const CONFIANCA = [
  "Teste de 30 dias sem cartão",
  "Plano mensal: cancele quando quiser",
  "Seus registros são seus: baixe o diário e o Relatório da Obra em PDF",
  "Dúvida? Fale direto com a gente pelo WhatsApp",
] as const;

export const PERGUNTAS = [
  { p: "Preciso de cartão para testar?", r: "Não. São 30 dias com tudo liberado, em até 3 obras." },
  {
    p: "E quando o teste acabar?",
    r: "Você escolhe o plano. Se não assinar, suas obras ficam só para consulta: você continua vendo e baixando tudo, e nada é apagado.",
  },
  {
    p: "A equipe de campo precisa instalar algo ou ter login?",
    r: "Não. Cada responsável usa um link no celular. Com sinal fraco, o app tenta de novo sozinho até salvar.",
  },
  {
    p: "Funciona com o método que o meu cliente exige?",
    r: "Sim. Programação semanal, lookahead, restrições e PPC: o Last Planner (LPS) que a indústria cobra, conduzido passo a passo.",
  },
  { p: "Posso cancelar quando quiser?", r: "Sim. O plano mensal você cancela quando quiser, sem multa." },
  {
    p: "Tenho mais de 5 obras. Como faço?",
    r: "Fale com a gente pelo WhatsApp. Montamos um plano para o tamanho da sua empresa.",
  },
] as const;

export const MENSAGEM_WHATSAPP = "Olá! Vi o site do Frentia e quero saber mais.";

export const IMAGENS_VENDAS: readonly string[] = PASSOS.map((p) => p.imagem.src);
