import type { ReactNode } from 'react';

import {
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';

import {
  SafeAreaView,
} from 'react-native-safe-area-context';

import { colors, spacing } from '@/shared/theme';

interface ScreenProps {
  children: ReactNode;
  scrollable?: boolean;
}

export function Screen({
  children,
  scrollable = true,
}: ScreenProps) {
  return (
    <SafeAreaView style={styles.safeArea}>
      {scrollable ? (
        <ScrollView
          style={styles.viewport}
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
        >
          <View style={styles.inner}>
            {children}
          </View>
        </ScrollView>
      ) : (
        <View
          style={[
            styles.viewport,
            styles.content,
          ]}
        >
          <View style={styles.inner}>
            {children}
          </View>
        </View>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.background,
  },

  viewport: {
    flex: 1,
  },

  content: {
    flexGrow: 1,
    alignItems: 'center',
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.xl,
  },

  inner: {
    flex: 1,
    width: '100%',
    maxWidth: 480,
  },
});