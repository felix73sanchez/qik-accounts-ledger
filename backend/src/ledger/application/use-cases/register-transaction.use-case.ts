import { Inject, Injectable } from '@nestjs/common';

import {
  UNIT_OF_WORK,
  type UnitOfWork,
} from '../ports/unit-of-work.port.js';

import { Transaction } from '../../domain/entities/transaction.entity.js';

import { TransactionType } from '../../domain/enums/transaction-type.enum.js';

import { InvalidTransactionError } from '../../domain/errors/invalid-transaction.error.js';

import { AccountNotFoundError } from '../../../accounts/application/errors/account-not-found.error.js';

import type { Money } from '../../../shared/domain/value-objects/money.js';

export interface RegisterTransactionInput {
  userId: string;
  accountId: string;
  type: TransactionType;
  amount: Money;
  description: string;
  reference?: string;
}

@Injectable()
export class RegisterTransactionUseCase {
  constructor(
    @Inject(UNIT_OF_WORK)
    private readonly unitOfWork: UnitOfWork,
  ) {}

  async execute(
    input: RegisterTransactionInput,
  ): Promise<Transaction> {
    return this.unitOfWork.execute(
      async ({ accounts, transactions }) => {
        // Recupera la cuenta con bloqueo pesimista.
        const account = await accounts.findByIdForUpdate(
          input.accountId,
        );

        // Valida la existencia y propiedad de la cuenta.
        if (!account || account.userId !== input.userId) {
          throw new AccountNotFoundError();
        }

        // Conserva el saldo anterior al movimiento.
        const balanceBefore = account.balance;

        // Ejecuta el comportamiento correspondiente del dominio.
        switch (input.type) {
          case TransactionType.CREDIT:
            account.credit(input.amount);
            break;

          case TransactionType.DEBIT:
            account.debit(input.amount);
            break;

          default:
            throw new InvalidTransactionError(
              'El tipo de transacción no es válido',
            );
        }

        // Construye el movimiento financiero.
        const transaction = Transaction.create({
          accountId: account.id,
          type: input.type,
          amount: input.amount,
          balanceBefore,
          balanceAfter: account.balance,
          description: input.description,
          reference: input.reference,
        });

        // Persiste ambos cambios dentro de la misma transacción.
        await accounts.save(account);

        await transactions.append(transaction);

        return transaction;
      },
    );
  }
}