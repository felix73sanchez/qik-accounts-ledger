import { useQuery } from '@apollo/client/react';
import { Link } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { graphqlEndpoint } from '@/core/config/graphql';
import { healthQuery } from '@/core/graphql/client';
import { useSession } from '@/features/auth/session-provider';
import { AppButton } from '@/shared/components/app-button';
import { AppCard } from '@/shared/components/app-card';
import { AppText } from '@/shared/components/app-text';
import { Screen } from '@/shared/components/screen';
import { colors, radius, spacing } from '@/shared/theme';

function ServerStatus() {
  const { loading, error, data } = useQuery(healthQuery.query, {
    fetchPolicy: healthQuery.fetchPolicy,
    context: healthQuery.context,
  });
  const connected = !error && data?.health === 'OK';

  return (
    <AppText variant="caption" accessibilityLiveRegion="polite" color={connected ? 'success' : 'textSecondary'}>
      {loading ? 'Comprobando conexión…' : connected ? 'Servidor conectado' : 'Servidor no disponible'}
    </AppText>
  );
}

export default function HomeScreen() {
  const session = useSession();

  return (
    <Screen>
      <View style={styles.content}>
        <View style={styles.hero}>
          <AppText accessibilityRole="header" variant="display" color="textInverse">Qik Accounts &amp; Ledger</AppText>
          <AppText color="textInverse">Consulta tu saldo y registra movimientos en tus cuentas.</AppText>
        </View>
        <AppCard style={styles.card}>
          <AppText variant="title">{session?.signedIn ? 'Gestiona tus cuentas' : 'Bienvenido'}</AppText>
          {graphqlEndpoint ? <ServerStatus /> : (
            <AppText variant="caption" color="textSecondary">Conexión con el servidor no configurada</AppText>
          )}
          {session && !session.ready ? (
            <AppText accessibilityLiveRegion="polite" color="textSecondary">Restaurando sesión…</AppText>
          ) : session?.signedIn ? (
            <>
              <Link href="/accounts" asChild>
                <AppButton title="Ver mis cuentas" />
              </Link>
              <Link href="/sign-in" asChild>
                <AppButton title="Gestionar sesión" variant="outline" />
              </Link>
            </>
          ) : (
            <Link href="/sign-in" asChild>
              <AppButton title="Iniciar sesión" />
            </Link>
          )}
        </AppCard>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { gap: spacing.lg },
  hero: {
    gap: spacing.md,
    backgroundColor: colors.primary,
    borderRadius: radius.xl,
    padding: spacing['2xl'],
  },
  card: { gap: spacing.md, padding: spacing.xl },
});
