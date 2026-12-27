import React from 'react';
import {
  Image,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Colors, Spacing, Typography } from '@/constants/theme';

export interface ImageLightboxModalProps {
  visible: boolean;
  uri: string | null | undefined;
  title?: string;
  onClose: () => void;
}

/**
 * Inset-safe full-screen photo viewer.
 * Replaces ad-hoc image preview `Modal`s across request details and worker documents.
 */
export const ImageLightboxModal: React.FC<ImageLightboxModalProps> = ({
  visible,
  uri,
  title,
  onClose,
}) => {
  const insets = useSafeAreaInsets();

  if (!uri) return null;

  return (
    <Modal
      visible={visible}
      transparent
      statusBarTranslucent
      animationType="fade"
      onRequestClose={onClose}
    >
      <View style={styles.backdrop}>
        <View
          style={[
            styles.header,
            { paddingTop: Math.max(insets.top + Spacing.sm, Spacing.lg) },
          ]}
        >
          <Text style={styles.title} numberOfLines={1}>
            {title || 'Photo Preview'}
          </Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Close photo preview"
            onPress={onClose}
            style={({ pressed }) => [styles.closeBtn, pressed && styles.closeBtnPressed]}
          >
            <Ionicons name="close" size={22} color={Colors.textInverse} />
          </Pressable>
        </View>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Close photo preview"
          style={styles.imageStage}
          onPress={onClose}
        >
          <Image
            source={{ uri }}
            style={[
              styles.image,
              { marginBottom: Math.max(insets.bottom + Spacing.lg, Spacing.xxl) },
            ]}
            resizeMode="contain"
          />
        </Pressable>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: Colors.scrimHeavy,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.md,
    paddingHorizontal: Spacing.lg,
    paddingBottom: Spacing.md,
  },
  title: {
    flex: 1,
    fontSize: Typography.sizes.md,
    fontWeight: Typography.weights.semibold,
    color: Colors.textInverse,
  },
  closeBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(255, 255, 255, 0.16)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  closeBtnPressed: {
    backgroundColor: 'rgba(255, 255, 255, 0.28)',
  },
  imageStage: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: Spacing.md,
  },
  image: {
    width: '100%',
    height: '100%',
  },
});
