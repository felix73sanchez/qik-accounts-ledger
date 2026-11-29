import { Injectable } from '@nestjs/common';

import * as argon2 from 'argon2';

import type { PasswordHasher } from '../../application/ports/password-hasher.port.js';

@Injectable()
export class Argon2PasswordHasher
  implements PasswordHasher
{
  // Genera un hash seguro de la contraseña.
  async hash(password: string): Promise<string> {
    return argon2.hash(password, {
      type: argon2.argon2id,
    });
  }

  // Verifica la contraseña contra el hash almacenado.
  async verify(
    password: string,
    passwordHash: string,
  ): Promise<boolean> {
    return argon2.verify(passwordHash, password);
  }
}