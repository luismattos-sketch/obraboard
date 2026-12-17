import { criarUsuarioTeste, removerUsuarioTeste, type UsuarioTeste } from "../integracao/ajuda";

export type UsuarioE2E = Pick<UsuarioTeste, "userId" | "email" | "senha">;

/** Usuário já confirmado, com empresa e vínculo de dono (via admin). */
export async function prepararUsuario(): Promise<UsuarioE2E> {
  const { userId, email, senha } = await criarUsuarioTeste();
  return { userId, email, senha };
}

export async function limparUsuario(userId: string): Promise<void> {
  await removerUsuarioTeste(userId);
}

/** No link de campo, antes de "Iniciar turno" aparece só o plano do dia; nos testes que lançam sem iniciar, abre o lançamento. */
export async function lancarSemIniciar(p: import("@playwright/test").Page): Promise<void> {
  const b = p.getByRole("button", { name: /Lançar a produção sem iniciar/ });
  await b.waitFor({ timeout: 3000 }).then(() => b.click()).catch(() => {});
}
