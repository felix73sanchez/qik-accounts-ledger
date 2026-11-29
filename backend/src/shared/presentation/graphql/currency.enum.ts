import { registerEnumType } from '@nestjs/graphql';

import { Currency } from '../../domain/enums/currency.enum.js';

registerEnumType(Currency, { name: 'Currency' });
