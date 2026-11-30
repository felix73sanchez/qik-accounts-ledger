import type { LoginInput } from '@/core/graphql/client.js';

export async function submitSignIn(
  input: LoginInput,
  signIn: (input: LoginInput) => Promise<boolean>,
  goHome: () => void,
) {
  if (await signIn({ email: input.email.trim(), password: input.password })) goHome();
}
