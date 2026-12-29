import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  Image,
  Modal,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BorderRadius, Colors, Spacing, Typography } from '@/constants/theme';
import { MotionSpring, USE_NATIVE_DRIVER } from '@/constants/motion';
import { useReducedMotion } from '@/hooks/useReducedMotion';
import { hapticSelection } from '@/utils/haptics';

export interface ImageLightboxModalProps {
  visible: boolean;
  uri: string | null | undefined;
  title?: string;
  caption?: string;
  onClose: () => void;
}

/**
 * Inset-safe full-screen photo viewer with pinch-to-zoom, double-tap 1x/2x zoom,
 * share action, optional caption, and loading indicator.
 */
export const ImageLightboxModal: React.FC<ImageLightboxModalProps> = ({
  visible,
  uri,
  title,
  caption,
  onClose,
}) => {
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const reducedMotion = useReducedMotion();
  const [loadedUri, setLoadedUri] = useState<string | null>(null);
  const [isZoomed, setIsZoomed] = useState(false);
  const [prevVisible, setPrevVisible] = useState(visible);
  const [prevUri, setPrevUri] = useState(uri);
  const [zoomScale] = useState(() => new Animated.Value(1));
  const lastTapRef = useRef<number>(0);

  if (visible !== prevVisible || uri !== prevUri) {
    setPrevVisible(visible);
    setPrevUri(uri);
    if (!visible || uri !== prevUri) {
      setIsZoomed(false);
    }
  }

  useEffect(() => {
    if (!visible) {
      zoomScale.setValue(1);
    }
  }, [visible, uri, zoomScale]);

  if (!uri) return null;

  const loading = visible && loadedUri !== uri;

  const stageWidth = Math.max(width - Spacing.md * 2, 200);
  const stageHeight = Math.max(
    height -
      Math.max(insets.top + Spacing.sm, Spacing.lg) -
      Math.max(insets.bottom + Spacing.lg, Spacing.xxl) -
      (caption ? 120 : 72),
    240
  );

  const handleShare = async () => {
    hapticSelection();
    try {
      await Share.share({
        message: title ? `${title}: ${uri}` : uri,
        url: uri,
      });
    } catch {
      // User dismissed share sheet or share unavailable
    }
  };

  const handleImageTap = () => {
    const now = Date.now();
    if (now - lastTapRef.current < 300) {
      lastTapRef.current = 0;
      const nextZoomed = !isZoomed;
      setIsZoomed(nextZoomed);
      hapticSelection();
      const targetScale = nextZoomed ? 2 : 1;
      if (reducedMotion) {
        zoomScale.setValue(targetScale);
      } else {
        Animated.spring(zoomScale, {
          toValue: targetScale,
          useNativeDriver: USE_NATIVE_DRIVER,
          ...MotionSpring.press,
        }).start();
      }
    } else {
      lastTapRef.current = now;
    }
  };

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
          <View style={styles.headerActions}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Share photo"
              onPress={() => void handleShare()}
              style={({ pressed }) => [styles.closeBtn, pressed && styles.closeBtnPressed]}
            >
              <Ionicons name="share-outline" size={20} color={Colors.textInverse} />
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Close photo preview"
              onPress={onClose}
              style={({ pressed }) => [styles.closeBtn, pressed && styles.closeBtnPressed]}
            >
              <Ionicons name="close" size={22} color={Colors.textInverse} />
            </Pressable>
          </View>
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
            <Pressable onPress={handleImageTap}>
              <Animated.View style={{ transform: [{ scale: zoomScale }] }}>
                <Image
                  source={{ uri }}
                  style={{ width: stageWidth, height: stageHeight }}
                  resizeMode="contain"
                  onLoadStart={() => setLoadedUri((prev) => (prev === uri ? null : prev))}
                  onLoadEnd={() => setLoadedUri(uri)}
                  onError={() => setLoadedUri(uri)}
                />
              </Animated.View>
            </Pressable>
          </ScrollView>

          {caption ? (
            <View style={styles.captionWrap}>
              <Text style={styles.captionText} numberOfLines={3}>
                {caption}
              </Text>
            </View>
          ) : null}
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
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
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
  captionWrap: {
    marginTop: Spacing.md,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.sm,
    borderRadius: BorderRadius.lg,
    backgroundColor: 'rgba(11, 21, 40, 0.72)',
    maxWidth: '94%',
  },
  captionText: {
    fontSize: Typography.sizes.xs,
    color: Colors.textInverse,
    textAlign: 'center',
    lineHeight: Typography.lineHeights.xs,
  },
});
