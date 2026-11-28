import { randomUUID } from 'node:crypto';
import { Account } from './account.entity.js';
import { AccountType } from '../enums/account-type.enum.js';
import { AccountStatus } from '../enums/account-status.enum.js';
import { Money } from '../../../shared/domain/value-objects/money.js';
import { Currency } from '../../../shared/domain/enums/currency.enum.js';
import { CurrencyMismatchError } from '../../../shared/domain/errors/currency-mismatch.error.js';
import { InsufficientFundsError } from '../errors/insufficient-funds.error.js';
import { InvalidTransactionAmountError } from '../errors/invalid-transaction-amount.error.js';
import { InvalidAccountStatusError } from '../errors/invalid-account-status.error.js';
import { AccountNotEmptyError } from '../errors/account-not-empty.error.js';
import { InvalidAccountError } from '../errors/invalid-account.error.js';

describe('Account', () => {
  let account: Account;
  let userId: string;

  beforeEach(() => {
    userId = randomUUID();

    account = Account.create({
      userId,
      accountNumber: '1000000001',
      type: AccountType.SAVINGS,
      currency: Currency.DOP,
    });
  });

  describe('Creación de cuenta', () => {
    it('debe crear una cuenta con los datos proporcionados', () => {
      expect(account.id).toBeDefined();
      expect(account.userId).toBe(userId);
      expect(account.accountNumber).toBe('1000000001');
      expect(account.type).toBe(AccountType.SAVINGS);
      expect(account.currency).toBe(Currency.DOP);
    });

    it('debe iniciar con saldo cero', () => {
      expect(account.balance.isZero()).toBe(true);
    });

    it('debe iniciar con estado activo', () => {
      expect(account.status).toBe(AccountStatus.ACTIVE);
      expect(account.isActive()).toBe(true);
    });
  });

  describe('Reconstrucción de cuenta', () => {
  const createRehydrateProps = () => ({
    id: randomUUID(),
    userId: randomUUID(),
    accountNumber: '1000000001',
    type: AccountType.SAVINGS,
    balance: Money.fromMinorUnits(150075n, Currency.DOP),
    status: AccountStatus.BLOCKED,
    createdAt: new Date('2026-01-01T10:00:00Z'),
    updatedAt: new Date('2026-02-01T12:00:00Z'),
  });

  it('debe conservar la identidad original de la cuenta', () => {
    const props = createRehydrateProps();

    const account = Account.rehydrate(props);

    expect(account.id).toBe(props.id);
    expect(account.userId).toBe(props.userId);
    expect(account.accountNumber).toBe(props.accountNumber);
  });

  it('debe conservar el saldo y la moneda originales', () => {
    const props = createRehydrateProps();

    const account = Account.rehydrate(props);

    expect(account.balance.equals(props.balance)).toBe(true);
    expect(account.currency).toBe(Currency.DOP);
  });

  it('debe conservar el estado original de la cuenta', () => {
    const account = Account.rehydrate(createRehydrateProps());

    expect(account.status).toBe(AccountStatus.BLOCKED);
    expect(account.isActive()).toBe(false);
  });

  it('debe conservar las fechas originales', () => {
    const props = createRehydrateProps();

    const account = Account.rehydrate(props);

    expect(account.createdAt).toEqual(props.createdAt);
    expect(account.updatedAt).toEqual(props.updatedAt);
  });

  it('debe rechazar cuentas con saldo negativo', () => {
    expect(() =>
      Account.rehydrate({
        ...createRehydrateProps(),
        balance: Money.fromMinorUnits(-1000n, Currency.DOP),
      }),
    ).toThrow(InvalidAccountError);
  });

  it('debe rechazar estados de cuenta inválidos', () => {
    expect(() =>
      Account.rehydrate({
        ...createRehydrateProps(),
        status: 'UNKNOWN' as AccountStatus,
      }),
    ).toThrow(InvalidAccountError);
  });

  it('debe rechazar tipos de cuenta inválidos', () => {
    expect(() =>
      Account.rehydrate({
        ...createRehydrateProps(),
        type: 'UNKNOWN' as AccountType,
      }),
    ).toThrow(InvalidAccountError);
  });

  it('debe rechazar cuentas cerradas con saldo disponible', () => {
    expect(() =>
      Account.rehydrate({
        ...createRehydrateProps(),
        status: AccountStatus.CLOSED,
      }),
    ).toThrow(InvalidAccountError);
  });

  it('debe permitir reconstruir cuentas cerradas sin saldo', () => {
    const account = Account.rehydrate({
      ...createRehydrateProps(),
      status: AccountStatus.CLOSED,
      balance: Money.zero(Currency.DOP),
    });

    expect(account.status).toBe(AccountStatus.CLOSED);
    expect(account.balance.isZero()).toBe(true);
  });

  it('debe proteger las fechas recibidas durante la reconstrucción', () => {
    const props = createRehydrateProps();
    const originalDate = props.createdAt.getTime();

    const account = Account.rehydrate(props);

    props.createdAt.setFullYear(2000);

    expect(account.createdAt.getTime()).toBe(originalDate);
  });
});

  describe('Créditos', () => {
    it('debe incrementar el saldo de la cuenta', () => {
      const amount = Money.fromMinorUnits(
        100000n,
        Currency.DOP,
      );

      account.credit(amount);

      expect(account.balance.amount).toBe(100000n);
    });

    it('debe acumular múltiples créditos', () => {
      account.credit(
        Money.fromMinorUnits(100000n, Currency.DOP),
      );

      account.credit(
        Money.fromMinorUnits(50000n, Currency.DOP),
      );

      expect(account.balance.amount).toBe(150000n);
    });

    it('debe rechazar créditos con importe cero', () => {
      expect(() =>
        account.credit(Money.zero(Currency.DOP)),
      ).toThrow(InvalidTransactionAmountError);
    });

    it('debe rechazar créditos con importe negativo', () => {
      const amount = Money.fromMinorUnits(
        -1000n,
        Currency.DOP,
      );

      expect(() => account.credit(amount)).toThrow(
        InvalidTransactionAmountError,
      );
    });

    it('debe rechazar créditos en una moneda diferente', () => {
      const amount = Money.fromMinorUnits(
        1000n,
        Currency.USD,
      );

      expect(() => account.credit(amount)).toThrow(
        CurrencyMismatchError,
      );

      expect(account.balance.isZero()).toBe(true);
    });
  });

  describe('Débitos', () => {
    beforeEach(() => {
      account.credit(
        Money.fromMinorUnits(100000n, Currency.DOP),
      );
    });

    it('debe reducir el saldo cuando existen fondos suficientes', () => {
      account.debit(
        Money.fromMinorUnits(40000n, Currency.DOP),
      );

      expect(account.balance.amount).toBe(60000n);
    });

    it('debe permitir retirar el saldo completo', () => {
      account.debit(
        Money.fromMinorUnits(100000n, Currency.DOP),
      );

      expect(account.balance.isZero()).toBe(true);
    });

    it('debe rechazar débitos con fondos insuficientes', () => {
      const amount = Money.fromMinorUnits(
        150000n,
        Currency.DOP,
      );

      expect(() => account.debit(amount)).toThrow(
        InsufficientFundsError,
      );
    });

    it('debe conservar su saldo cuando un débito falla', () => {
      const previousBalance = account.balance;

      const amount = Money.fromMinorUnits(
        150000n,
        Currency.DOP,
      );

      expect(() => account.debit(amount)).toThrow(
        InsufficientFundsError,
      );

      expect(account.balance.equals(previousBalance)).toBe(
        true,
      );
    });

    it('debe rechazar débitos con importe cero', () => {
      expect(() =>
        account.debit(Money.zero(Currency.DOP)),
      ).toThrow(InvalidTransactionAmountError);
    });

    it('debe rechazar débitos con importe negativo', () => {
      const amount = Money.fromMinorUnits(
        -1000n,
        Currency.DOP,
      );

      expect(() => account.debit(amount)).toThrow(
        InvalidTransactionAmountError,
      );
    });

    it('debe rechazar débitos en una moneda diferente', () => {
      const amount = Money.fromMinorUnits(
        1000n,
        Currency.USD,
      );

      expect(() => account.debit(amount)).toThrow(
        CurrencyMismatchError,
      );
    });
  });

  describe('Bloqueo de cuenta', () => {
    it('debe permitir bloquear una cuenta activa', () => {
      account.block();

      expect(account.status).toBe(AccountStatus.BLOCKED);
      expect(account.isActive()).toBe(false);
    });

    it('debe impedir movimientos en una cuenta bloqueada', () => {
      account.block();

      const amount = Money.fromMinorUnits(
        1000n,
        Currency.DOP,
      );

      expect(() => account.credit(amount)).toThrow(
        InvalidAccountStatusError,
      );

      expect(() => account.debit(amount)).toThrow(
        InvalidAccountStatusError,
      );
    });
  });

  describe('Reactivación de cuenta', () => {
    it('debe permitir reactivar una cuenta bloqueada', () => {
      account.block();
      account.activate();

      expect(account.status).toBe(AccountStatus.ACTIVE);
    });

    it('debe impedir reactivar una cuenta que ya está activa', () => {
      expect(() => account.activate()).toThrow(
        InvalidAccountStatusError,
      );
    });

    it('debe impedir reactivar una cuenta cerrada', () => {
      account.close();

      expect(() => account.activate()).toThrow(
        InvalidAccountStatusError,
      );
    });
  });

  describe('Cierre de cuenta', () => {
    it('debe permitir cerrar una cuenta activa sin saldo', () => {
      account.close();

      expect(account.status).toBe(AccountStatus.CLOSED);
    });

    it('debe impedir cerrar una cuenta con saldo disponible', () => {
      account.credit(
        Money.fromMinorUnits(1000n, Currency.DOP),
      );

      expect(() => account.close()).toThrow(
        AccountNotEmptyError,
      );

      expect(account.status).toBe(AccountStatus.ACTIVE);
    });

    it('debe impedir movimientos en una cuenta cerrada', () => {
      account.close();

      const amount = Money.fromMinorUnits(
        1000n,
        Currency.DOP,
      );

      expect(() => account.credit(amount)).toThrow(
        InvalidAccountStatusError,
      );

      expect(() => account.debit(amount)).toThrow(
        InvalidAccountStatusError,
      );
    });
  });

  describe('Encapsulamiento', () => {
    it('debe proteger la fecha de creación de modificaciones externas', () => {
      const originalTimestamp = account.createdAt.getTime();

      const externalDate = account.createdAt;
      externalDate.setFullYear(2000);

      expect(account.createdAt.getTime()).toBe(
        originalTimestamp,
      );
    });
  });
});