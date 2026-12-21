import { Redirect } from 'expo-router';
import { useAuth } from '@/contexts/AuthContext';
import { View, StyleSheet } from 'react-native';
import { LoadingIndicator } from '@/components';
import { Colors } from '@/constants/theme';

export default function RootIndex() {
  const { user, profile, loading, profileLoading } = useAuth();

  if (loading || (Boolean(user) && profileLoading)) {
    return (
      <View style={styles.container}>
        <LoadingIndicator size="large" />
      </View>
    );
  }

  if (!user) {
    return <Redirect href="/auth/login" />;
  }

  if (!profile) {
    return <Redirect href="/auth/role-select" />;
  }

  if (profile.role === 'admin') {
    return <Redirect href="/(admin)/verifications" />;
  }

  if (profile.role === 'worker') {
    return <Redirect href="/(worker)" />;
  }

  return <Redirect href="/(seeker)" />;
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
    justifyContent: 'center',
    alignItems: 'center',
  },
});
