import { AppDataSource } from '../../../shared/infrastructure/database/data-source.js';

import { User } from '../../../users/domain/entities/user.entity.js';

import { UserOrmEntity } from '../../../users/infrastructure/persistence/entities/user.orm-entity.js';

import { TypeOrmUserRepository } from '../../../users/infrastructure/persistence/repositories/typeorm-user.repository.js';

import { Argon2PasswordHasher } from '../security/argon2-password-hasher.js';

async function seedUser(): Promise<void> {
  if (process.env.NODE_ENV !== 'development') {
    throw new Error(
      'El seed solamente puede ejecutarse en desarrollo',
    );
  }

  const email = process.env.DEMO_USER_EMAIL;

  const password = process.env.DEMO_USER_PASSWORD;

  if (!email || !password) {
    throw new Error(
      'Las credenciales del usuario de demostración son obligatorias',
    );
  }

  if (password.length < 12) {
    throw new Error(
      'La contraseña debe contener al menos 12 caracteres',
    );
  }

  try {
    await AppDataSource.initialize();

    const userRepository = new TypeOrmUserRepository(
      AppDataSource.getRepository(UserOrmEntity),
    );

    const existingUser =
      await userRepository.findByEmail(email);

    if (existingUser) {
      console.log('El usuario de demostración ya existe');

      return;
    }

    const passwordHasher =
      new Argon2PasswordHasher();

    const passwordHash =
      await passwordHasher.hash(password);

    const user = User.create({
      email,
      passwordHash,
    });

    await userRepository.save(user);

    console.log(
      'Usuario de demostración creado correctamente',
    );
  } finally {
    if (AppDataSource.isInitialized) {
      await AppDataSource.destroy();
    }
  }
}

seedUser().catch((error: unknown) => {
  console.error('No fue posible ejecutar el seed', error);

  process.exitCode = 1;
});