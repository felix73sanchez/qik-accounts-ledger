import { Link } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { graphqlEndpoint } from '@/core/config/graphql';
import { SignInPanel } from '@/features/auth/sign-in-panel';
import { AppButton } from '@/shared/components/app-button';
import { AppCard } from '@/shared/components/app-card';
import { AppText } from '@/shared/components/app-text';
import { Screen } from '@/shared/components/screen';
import { spacing } from '@/shared/theme';

export default function SignInScreen() {
  return (
    <Screen>
      <View style={styles.content}>
        <View style={styles.heading}>
          <AppText variant="label" color="secondary">QIK ACCOUNTS &amp; LEDGER</AppText>
          <AppText accessibilityRole="header" variant="heading">Acceso a tu cuenta</AppText>
          <AppText color="textSecondary">Consulta tus cuentas, saldos y movimientos.</AppText>
        </View>
        <AppCard style={styles.card}>
          {graphqlEndpoint ? <SignInPanel /> : (
            <AppText color="textSecondary">La conexión con el servidor aún no está configurada.</AppText>
          )}
        </AppCard>
        <Link href="/" dismissTo asChild>
          <AppButton title="Volver al inicio" variant="outline" />
        </Link>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { gap: spacing.lg },
  heading: { gap: spacing.sm, marginVertical: spacing.md },
  card: { padding: spacing.xl },
});
