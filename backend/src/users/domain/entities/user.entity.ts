import { randomUUID } from 'node:crypto';

import { InvalidUserError } from '../errors/invalid-user.error.js';

interface CreateUserProps {
  email: string;
  passwordHash: string;
}

interface RehydrateUserProps extends CreateUserProps {
  id: string;
  createdAt: Date;
}

export class User {
  private constructor(
    public readonly id: string,
    public readonly email: string,
    private readonly _passwordHash: string,
    private readonly _createdAt: Date,
  ) {}

  static create(props: CreateUserProps): User {
    const email = props.email.trim().toLowerCase();

    this.validate(email, props.passwordHash);

    return new User(
      randomUUID(),
      email,
      props.passwordHash,
      new Date(),
    );
  }

  static rehydrate(props: RehydrateUserProps): User {
    this.validate(props.email, props.passwordHash);

    return new User(
      props.id,
      props.email,
      props.passwordHash,
      new Date(props.createdAt),
    );
  }

  get passwordHash(): string {
    return this._passwordHash;
  }

  get createdAt(): Date {
    return new Date(this._createdAt);
  }

  // Valida las invariantes del usuario.
  private static validate(
    email: string,
    passwordHash: string,
  ): void {
    const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    if (
      email.length > 254 ||
      !emailPattern.test(email)
    ) {
      throw new InvalidUserError(
        'El correo electrónico no es válido',
      );
    }

    if (
      !passwordHash.trim() ||
      passwordHash.length > 255
    ) {
      throw new InvalidUserError(
        'El hash de la contraseña no es válido',
      );
    }
  }
}