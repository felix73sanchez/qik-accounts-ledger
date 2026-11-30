import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

import { createSessionStore } from '@/core/auth/session-store';

const options = { keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY };
const native = Platform.OS === 'ios' || Platform.OS === 'android';

export const deviceSession = createSessionStore(native ? {
  read: (key) => SecureStore.getItemAsync(key, options),
  write: (key, token) => SecureStore.setItemAsync(key, token, options),
  remove: (key) => SecureStore.deleteItemAsync(key, options),
} : undefined);
