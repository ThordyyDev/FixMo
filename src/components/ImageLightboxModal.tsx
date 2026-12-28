import React, { useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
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
 * Inset-safe full-screen photo viewer with pinch-to-zoom and loading indicator.
 * Replaces ad-hoc image preview `Modal`s across request details and worker documents.
 */
export const ImageLightboxModal: React.FC<ImageLightboxModalProps> = ({
  visible,
  uri,
  title,
  onClose,
}) => {
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const [loadedUri, setLoadedUri] = useState<string | null>(null);

  if (!uri) return null;

  const loading = visible && loadedUri !== uri;

  const stageWidth = Math.max(width - Spacing.md * 2, 200);
  const stageHeight = Math.max(
    height - Math.max(insets.top + Spacing.sm, Spacing.lg) - Math.max(insets.bottom + Spacing.lg, Spacing.xxl) - 72,
    240
  );

  return (
    <Modal
      visible={visible}
      transparent
      statusBarTranslucent
      animationType="fade"
      onRequestClose={onClose}
    >
      <View style={styles.backdrop}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Close photo preview"
          style={StyleSheet.absoluteFill}
          onPress={onClose}
        />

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

        <View
          style={[
            styles.imageStage,
            { paddingBottom: Math.max(insets.bottom + Spacing.lg, Spacing.xxl) },
          ]}
          pointerEvents="box-none"
        >
          {loading ? (
            <View style={styles.loadingOverlay} pointerEvents="none">
              <ActivityIndicator size="large" color={Colors.textInverse} />
            </View>
          ) : null}

          <ScrollView
            style={styles.zoomScroll}
            contentContainerStyle={styles.zoomContent}
            maximumZoomScale={3}
            minimumZoomScale={1}
            centerContent
            bouncesZoom
            showsHorizontalScrollIndicator={false}
            showsVerticalScrollIndicator={false}
          >
            <Image
              source={{ uri }}
              style={{ width: stageWidth, height: stageHeight }}
              resizeMode="contain"
              onLoadStart={() => setLoadedUri((prev) => (prev === uri ? null : prev))}
              onLoadEnd={() => setLoadedUri(uri)}
              onError={() => setLoadedUri(uri)}
            />
          </ScrollView>
        </View>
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
    zIndex: 2,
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
  loadingOverlay: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 1,
  },
  zoomScroll: {
    flex: 1,
    width: '100%',
  },
  zoomContent: {
    flexGrow: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
