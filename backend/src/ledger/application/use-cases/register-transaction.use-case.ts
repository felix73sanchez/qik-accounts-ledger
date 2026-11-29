import { Inject, Injectable } from '@nestjs/common';

import {
  UNIT_OF_WORK,
  type UnitOfWork,
} from '../ports/unit-of-work.port.js';

import { Transaction } from '../../domain/entities/transaction.entity.js';
import { TransactionType } from '../../domain/enums/transaction-type.enum.js';
import { InvalidTransactionError } from '../../domain/errors/invalid-transaction.error.js';
import { IdempotencyConflictError } from '../errors/idempotency-conflict.error.js';
import { AccountNotFoundError } from '../../../accounts/application/errors/account-not-found.error.js';
import type { Money } from '../../../shared/domain/value-objects/money.js';

export interface RegisterTransactionInput {
  userId: string;
  accountId: string;
  type: TransactionType;
  amount: Money;
  description: string;
  reference?: string;
  idempotencyKey: string;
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
    Transaction.validateIdempotencyKey(
      input.idempotencyKey,
    );

    const idempotencyKey =
      input.idempotencyKey.toLowerCase();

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

        // Comprueba si la solicitud ya fue procesada.
        const existingTransaction =
          await transactions.findByIdempotencyKey(
            account.id,
            idempotencyKey,
          );

        if (existingTransaction) {
          this.ensureSameRequest(
            existingTransaction,
            input,
          );

          return existingTransaction;
        }

        const balanceBefore = account.balance;

        // Ejecuta el comportamiento del dominio.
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

        const transaction = Transaction.create({
          accountId: account.id,
          type: input.type,
          amount: input.amount,
          balanceBefore,
          balanceAfter: account.balance,
          description: input.description,
          reference: input.reference,
          idempotencyKey,
        });

        // Persiste el saldo y el movimiento de forma atómica.
        await accounts.save(account);

        await transactions.append(transaction);

        return transaction;
      },
    );
  }

  // Impide reutilizar una clave con datos diferentes.
  private ensureSameRequest(
    transaction: Transaction,
    input: RegisterTransactionInput,
  ): void {
    const sameType =
      transaction.type === input.type;

    const sameAmount =
      transaction.amount.equals(input.amount);

    const sameDescription =
      transaction.description === input.description.trim();

    const sameReference =
      transaction.reference ===
      (input.reference?.trim() || null);

    if (
      !sameType ||
      !sameAmount ||
      !sameDescription ||
      !sameReference
    ) {
      throw new IdempotencyConflictError();
    }
  }
}