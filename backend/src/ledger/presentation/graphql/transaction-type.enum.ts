import { registerEnumType } from '@nestjs/graphql';

import { TransactionType } from '../../domain/enums/transaction-type.enum.js';

registerEnumType(TransactionType, { name: 'TransactionType' });
