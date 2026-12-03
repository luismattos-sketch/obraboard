/** 7.7 Página de vendas: textos e imagens (capturas reais do manual em public/ajuda). */
export type Imagem = { src: string; largura: number; altura: number; alt: string };

export const HERO_TELA: Imagem = {
  src: "/ajuda/durante-o-turno-quadro.png", largura: 1280, altura: 800,
  alt: "Quadro da obra com uma parada por falta de material em destaque e o avanço do dia",
};
export const HERO_CELULAR: Imagem = {
  src: "/ajuda/campo-lancar.png", largura: 412, altura: 839, alt: "Celular do responsável lançando o avanço",
};

/** Notas da IA sobre o quadro do herói (o mesmo tipo de aviso que o app mostra). */
export const NOTAS_IA = [
  { titulo: "Restrição provável", texto: "Montagem a 8 m: pedir PT de altura e andaime até quarta." },
  { titulo: "Meta otimista?", texto: "Ana cumpriu 62% nas últimas 4 semanas. Sugerido: 45 m, não 60." },
] as const;

export const CONFIANCA = [
  "30 dias grátis, sem cartão",
  "Nada para instalar no celular do campo",
  "Funciona com sinal fraco",
  "Atendimento direto pelo WhatsApp",
] as const;

export const DORES = [
  {
    titulo: "O atraso aparece só na reunião de sexta",
    texto: "Quando a planilha fecha, a semana já foi. O Frentia mostra durante o turno o que andou, o que parou e por quê.",
  },
  {
    titulo: "Hora parada e serviço extra sem registro viram prejuízo",
    texto: "Liberação de frente, material do cliente, serviço fora do escopo: cada parada e cada extra fica registrado com hora, equipe e ciência do fiscal.",
  },
  {
    titulo: "Ninguém sabe quem travou o quê",
    texto: "Cada atividade tem responsável, meta e causa. Você vê o cumprimento de cada semana e onde a obra perde horas.",
  },
] as const;

export const IA = [
  {
    titulo: "Monta a semana com você",
    texto: "Pega o saldo da semana anterior e o cronograma e propõe meta, dias, equipe e responsável pelo histórico da obra. Você aceita, ajusta ou descarta.",
  },
  {
    titulo: "Prevê as travas antes de travarem",
    texto: "Lê as atividades das próximas semanas e aponta PT, andaime, liberação de área e material do cliente que vão faltar.",
  },
  {
    titulo: "Entende o relato do campo",
    texto: "O responsável escreve como foi o dia, do jeito dele, e a IA lança avanço, paradas e causas nos lugares certos.",
  },
  {
    titulo: "Escreve os relatórios",
    texto: "Resumo da semana e texto do Relatório da Obra feitos só com o que foi registrado, com a origem de cada parágrafo.",
  },
] as const;

export const IA_TELA: Imagem = {
  src: "/ajuda/programar-semana-restricoes-provaveis.png", largura: 1280, altura: 800,
  alt: "Lookahead com as restrições prováveis sugeridas pela IA",
};

export const PASSOS = [
  {
    titulo: "Planeje a semana",
    texto: "Importe o cronograma do MS Project ou do Excel e monte a programação com a equipe. A IA sugere o ponto de partida.",
    imagem: { src: "/ajuda/programar-semana-pre-programacao.png", largura: 1280, altura: 800, alt: "Programação da semana com a pré-programação sugerida" },
  },
  {
    titulo: "O campo lança pelo celular",
    texto: "Cada responsável abre um link, sem senha, e lança efetivo, avanço e paradas em poucos toques.",
    imagem: { src: "/ajuda/campo-contar-dia.png", largura: 412, altura: 839, alt: "Responsável contando como foi o dia no celular" },
  },
  {
    titulo: "Você acompanha e recebe os relatórios",
    texto: "Quadro na TV do canteiro, diário de obra em PDF ao fechar o turno e Relatório da Obra do mês, com as horas paradas por causa.",
    imagem: { src: "/ajuda/encerrar-semana-resumo-semana.png", largura: 1280, altura: 800, alt: "Resumo da semana com PPC, causas e horas paradas" },
  },
] as const;

export const ANTES_DEPOIS = [
  { tema: "Atraso", antes: "Aparece na reunião de sexta", depois: "Aparece no quadro durante o turno" },
  { tema: "Hora parada", antes: "Some no grupo do WhatsApp", depois: "Registrada com causa, hora e equipe" },
  { tema: "Serviço extra", antes: "Vira discussão na medição", depois: "Tem a ciência do fiscal na mesma semana" },
  { tema: "Diário de obra", antes: "Digitado à noite, de memória", depois: "Sai em PDF ao fechar o turno" },
  { tema: "Planejamento", antes: "Planilha que só o planejador entende", depois: "Semana visível para a equipe e para o cliente" },
] as const;

export const PERGUNTAS = [
  { p: "Preciso de cartão para testar?", r: "Não. São 30 dias com tudo liberado, inclusive a IA, em até 3 obras." },
  {
    p: "E quando o teste acabar?",
    r: "Você escolhe o plano. Se não assinar, suas obras ficam só para consulta: você continua vendo e baixando tudo, e nada é apagado.",
  },
  {
    p: "A equipe de campo precisa instalar algo ou ter login?",
    r: "Não. Cada responsável usa um link no celular. Com sinal fraco, o app tenta de novo sozinho até salvar.",
  },
  {
    p: "A IA decide alguma coisa sozinha?",
    r: "Não. Ela sugere e escreve; nada entra na programação, nas restrições ou nos relatórios sem o seu aceite.",
  },
  {
    p: "Funciona com o método que o meu cliente exige?",
    r: "Sim. Programação semanal, lookahead, restrições e PPC: o Last Planner (LPS) que a indústria cobra, conduzido passo a passo.",
  },
  { p: "Posso cancelar quando quiser?", r: "Sim. O plano mensal você cancela quando quiser, sem multa." },
  { p: "Tenho mais de 5 obras. Como faço?", r: "Fale com a gente pelo WhatsApp. Montamos um plano para o tamanho da sua empresa." },
] as const;

export const MENSAGEM_WHATSAPP = "Olá! Vi o site do Frentia e quero saber mais.";

export const IMAGENS_VENDAS: readonly string[] = [HERO_TELA.src, HERO_CELULAR.src, IA_TELA.src, ...PASSOS.map((p) => p.imagem.src)];
