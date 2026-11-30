import assert from 'node:assert/strict';
import { test } from 'node:test';

import { submitSignIn } from '../src/features/auth/submit-sign-in.ts';

test('Vuelve a Inicio solo cuando se establece la sesión', async () => {
  let visits = 0;
  const draft = { email: '  demo@example.test  ', password: ' password ' };
  const goHome = () => { visits += 1; };
  await submitSignIn(draft, async () => false, goHome);
  assert.equal(visits, 0);
  await submitSignIn(draft, async (input) => {
    assert.deepEqual(input, { email: 'demo@example.test', password: ' password ' });
    return true;
  }, goHome);
  assert.equal(visits, 1);
});
