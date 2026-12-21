import React from 'react';
import { View, StyleSheet } from 'react-native';
import { LoadingIndicator } from '@/components';
import { Colors } from '@/constants/theme';

export default function OAuthCallbackScreen() {
  return (
    <View style={styles.container}>
      <LoadingIndicator size="large" message="Completing Google Sign-In..." />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
