import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Animated,
  Linking,
  Modal,
  PanResponder,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  BorderRadius,
  Colors,
  Shadows,
  Spacing,
  Typography,
  WorkerTheme,
} from '@/constants/theme';
import { MotionSpring, USE_NATIVE_DRIVER } from '@/constants/motion';
import { useReducedMotion } from '@/hooks/useReducedMotion';
import { copyToClipboard } from '@/utils/clipboard';
import { hapticSelection } from '@/utils/haptics';
import { Avatar } from './Avatar';
import { Button } from './Button';
import { ImageLightboxModal } from './ImageLightboxModal';
import { ScalePressable } from './ScalePressable';
import { StaggerReveal } from './StaggerReveal';

export interface QuickProfileData {
  role: 'worker' | 'client';
  name: string;
  subtitle?: string;
  avatarUrl?: string | null;
  isVerified?: boolean;
  rating?: number | null;
  reviewCount?: number;
  phone?: string | null;
  address?: string | null;
  pastJobsCount?: number | null;
  bio?: string | null;
}

export interface QuickProfileSheetProps {
  visible: boolean;
  onClose: () => void;
  profile: QuickProfileData | null;
  accentScheme?: 'seeker' | 'worker';
  onCall?: () => void;
  onMessage?: () => void;
  onViewFullProfile?: () => void;
  onDirections?: () => void;
}

type CopiedTarget = 'action' | 'phone' | 'address' | null;

export const QuickProfileSheet: React.FC<QuickProfileSheetProps> = ({
  visible,
  onClose,
  profile,
  accentScheme = 'seeker',
  onCall,
  onMessage,
  onViewFullProfile,
  onDirections,
}) => {
  const insets = useSafeAreaInsets();
  const reducedMotion = useReducedMotion();
  const isWorkerAccent = accentScheme === 'worker';

  const [mounted, setMounted] = useState(Boolean(visible && profile));
  const [cachedProfile, setCachedProfile] = useState<QuickProfileData | null>(profile);
  const [prevVisible, setPrevVisible] = useState(visible);
  const [photoOpen, setPhotoOpen] = useState(false);
  const [copiedTarget, setCopiedTarget] = useState<CopiedTarget>(null);

  const [backdropOpacity] = useState(() => new Animated.Value(0));
  const [cardOpacity] = useState(() => new Animated.Value(0));
  const [translateY] = useState(() => new Animated.Value(44));
  const [scale] = useState(() => new Animated.Value(0.94));
  const [closingLock] = useState(() => new Set<number>());

  if (profile && profile !== cachedProfile) {
    setCachedProfile(profile);
  }

  if (visible !== prevVisible) {
    setPrevVisible(visible);
    if (visible && profile) {
      setMounted(true);
    } else if (!visible) {
      setPhotoOpen(false);
      setCopiedTarget(null);
    }
  }

  useEffect(() => {
    if (!copiedTarget) return;
    const timer = setTimeout(() => setCopiedTarget(null), 1800);
    return () => clearTimeout(timer);
  }, [copiedTarget]);

  useEffect(() => {
    if (visible && mounted) {
      closingLock.clear();
      hapticSelection();

      if (reducedMotion) {
        translateY.setValue(0);
        scale.setValue(1);
        backdropOpacity.setValue(0);
        cardOpacity.setValue(0);
        Animated.parallel([
          Animated.timing(backdropOpacity, {
            toValue: 1,
            duration: 100,
            useNativeDriver: USE_NATIVE_DRIVER,
          }),
          Animated.timing(cardOpacity, {
            toValue: 1,
            duration: 100,
            useNativeDriver: USE_NATIVE_DRIVER,
          }),
        ]).start();
        return;
      }

      backdropOpacity.setValue(0);
      cardOpacity.setValue(0);
      translateY.setValue(44);
      scale.setValue(0.94);

      Animated.parallel([
        Animated.timing(backdropOpacity, {
          toValue: 1,
          duration: 180,
          useNativeDriver: USE_NATIVE_DRIVER,
        }),
        Animated.timing(cardOpacity, {
          toValue: 1,
          duration: 160,
          useNativeDriver: USE_NATIVE_DRIVER,
        }),
        Animated.spring(translateY, {
          toValue: 0,
          useNativeDriver: USE_NATIVE_DRIVER,
          ...MotionSpring.sheet,
        }),
        Animated.spring(scale, {
          toValue: 1,
          useNativeDriver: USE_NATIVE_DRIVER,
          ...MotionSpring.sheet,
        }),
      ]).start();
      return;
    }

    if (!visible && mounted) {
      if (closingLock.size > 0) {
        return;
      }

      if (reducedMotion) {
        const anim = Animated.parallel([
          Animated.timing(backdropOpacity, {
            toValue: 0,
            duration: 100,
            useNativeDriver: USE_NATIVE_DRIVER,
          }),
          Animated.timing(cardOpacity, {
            toValue: 0,
            duration: 100,
            useNativeDriver: USE_NATIVE_DRIVER,
          }),
        ]);
        anim.start(() => {
          setMounted(false);
        });
        return () => {
          anim.stop();
        };
      }

      const anim = Animated.parallel([
        Animated.timing(backdropOpacity, {
          toValue: 0,
          duration: 160,
          useNativeDriver: USE_NATIVE_DRIVER,
        }),
        Animated.timing(cardOpacity, {
          toValue: 0,
          duration: 140,
          useNativeDriver: USE_NATIVE_DRIVER,
        }),
        Animated.timing(translateY, {
          toValue: 32,
          duration: 160,
          useNativeDriver: USE_NATIVE_DRIVER,
        }),
        Animated.timing(scale, {
          toValue: 0.94,
          duration: 160,
          useNativeDriver: USE_NATIVE_DRIVER,
        }),
      ]);
      anim.start(() => {
        setMounted(false);
      });
      return () => {
        anim.stop();
      };
    }
  }, [
    visible,
    mounted,
    reducedMotion,
    backdropOpacity,
    cardOpacity,
    translateY,
    scale,
    closingLock,
  ]);

  const handleAnimatedClose = useCallback(() => {
    if (closingLock.size > 0) return;
    closingLock.add(1);

    if (reducedMotion) {
      setMounted(false);
      onClose();
      return;
    }

    Animated.parallel([
      Animated.timing(backdropOpacity, {
        toValue: 0,
        duration: 160,
        useNativeDriver: USE_NATIVE_DRIVER,
      }),
      Animated.timing(cardOpacity, {
        toValue: 0,
        duration: 140,
        useNativeDriver: USE_NATIVE_DRIVER,
      }),
      Animated.timing(translateY, {
        toValue: 32,
        duration: 160,
        useNativeDriver: USE_NATIVE_DRIVER,
      }),
      Animated.timing(scale, {
        toValue: 0.94,
        duration: 160,
        useNativeDriver: USE_NATIVE_DRIVER,
      }),
    ]).start(() => {
      setMounted(false);
      onClose();
    });
  }, [closingLock, reducedMotion, backdropOpacity, cardOpacity, translateY, scale, onClose]);

  const panResponder = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponder: (_evt, gesture) =>
          gesture.dy > 8 && Math.abs(gesture.dy) > Math.abs(gesture.dx),
        onPanResponderMove: (_evt, gesture) => {
          if (gesture.dy > 0) {
            translateY.setValue(gesture.dy);
          }
        },
        onPanResponderRelease: (_evt, gesture) => {
          if (gesture.dy > 80 || gesture.vy > 0.6) {
            handleAnimatedClose();
            return;
          }
          Animated.spring(translateY, {
            toValue: 0,
            useNativeDriver: USE_NATIVE_DRIVER,
            ...MotionSpring.sheet,
          }).start();
        },
      }),
    [translateY, handleAnimatedClose]
  );

  const activeProfile = profile ?? cachedProfile;

  if (!mounted || !activeProfile) {
    return null;
  }

  const accentColor = isWorkerAccent ? WorkerTheme.accent : Colors.accent;
  const accentLight = isWorkerAccent ? WorkerTheme.accentLight : Colors.accentLight;
  const accentBorder = isWorkerAccent ? WorkerTheme.accentBorder : Colors.accentBorder;
  const bannerBg = isWorkerAccent ? WorkerTheme.headerBg : Colors.heroNavy;
  const cardBorderColor = isWorkerAccent ? WorkerTheme.border : Colors.bentoBorder;

  const canCall = Boolean(onCall || activeProfile.phone);
  const copySourceValue = activeProfile.phone || activeProfile.address || null;
  const canCopy = Boolean(copySourceValue);
  const hasActions = canCall || Boolean(onMessage) || Boolean(onDirections) || canCopy;
  const hasRating = typeof activeProfile.rating === 'number' && activeProfile.rating > 0;
  const hasPastJobs =
    typeof activeProfile.pastJobsCount === 'number' && activeProfile.pastJobsCount > 0;
  const hasPills =
    (activeProfile.role === 'worker' && Boolean(activeProfile.isVerified)) ||
    hasRating ||
    hasPastJobs;
  const hasMeta = Boolean(activeProfile.phone || activeProfile.address);

  const handleCall = () => {
    hapticSelection();
    if (onCall) {
      onCall();
      return;
    }
    if (activeProfile.phone) {
      const cleaned = activeProfile.phone.replace(/[^\d+]/g, '');
      if (cleaned) {
        void Linking.openURL(`tel:${cleaned}`);
      }
    }
  };

  const handleCopy = async (target: Exclude<CopiedTarget, null>, value: string) => {
    const ok = await copyToClipboard(value);
    if (ok) {
      setCopiedTarget(target);
    }
  };

  return (
    <>
      <Modal
        visible={mounted}
        transparent
        statusBarTranslucent
        animationType="none"
        onRequestClose={handleAnimatedClose}
      >
        <View style={styles.root}>
          <Animated.View style={[styles.backdrop, { opacity: backdropOpacity }]}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Dismiss profile card"
              style={StyleSheet.absoluteFill}
              onPress={handleAnimatedClose}
            />
          </Animated.View>

          <View
            pointerEvents="box-none"
            style={[
              styles.cardStage,
              {
                paddingTop: Math.max(insets.top + Spacing.md, Spacing.xl),
                paddingBottom: Math.max(insets.bottom + Spacing.md, Spacing.xl),
              },
            ]}
          >
            <Animated.View
              style={[
                styles.card,
                {
                  borderColor: cardBorderColor,
                  opacity: cardOpacity,
                  transform: [{ translateY }, { scale }],
                },
              ]}
            >
              <ScrollView
                showsVerticalScrollIndicator={false}
                bounces={false}
                contentContainerStyle={styles.scrollContent}
              >
                {/* Compact Dark Mini-Banner (Zero decorative orbs/circles) */}
                <View
                  {...panResponder.panHandlers}
                  style={[styles.banner, { backgroundColor: bannerBg }]}
                >
                  <View pointerEvents="none" style={styles.bannerTopSheen} />

                  <View style={styles.bannerRow}>
                    <View style={styles.roleTag}>
                      <Text style={styles.roleTagText}>
                        {activeProfile.role === 'worker' ? 'Skilled Worker' : 'Resident'}
                      </Text>
                    </View>

                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel="Close profile card"
                      hitSlop={8}
                      onPress={handleAnimatedClose}
                      style={({ pressed }) => [
                        styles.closeBtn,
                        pressed && styles.closeBtnPressed,
                      ]}
                    >
                      <Ionicons name="close" size={17} color={Colors.textInverse} />
                    </Pressable>
                  </View>
                </View>

                <View style={styles.cardBody}>
                  {/* Overlapping Centered Avatar */}
                  <View style={styles.avatarWrap}>
                  <View style={styles.avatarCutoutRing}>
                    <Avatar
                      source={activeProfile.avatarUrl ? { uri: activeProfile.avatarUrl } : undefined}
                      name={activeProfile.name}
                      size="xl"
                      isVerified={
                        activeProfile.role === 'worker' && Boolean(activeProfile.isVerified)
                      }
                      onPress={activeProfile.avatarUrl ? () => setPhotoOpen(true) : undefined}
                      accessibilityLabel={
                        activeProfile.avatarUrl
                          ? `View ${activeProfile.name}'s full photo`
                          : undefined
                      }
                    />
                  </View>
                </View>

                {/* Centered Editorial Identity Block */}
                <StaggerReveal index={0} delayStep={35} translateY={8} duration={220}>
                  <View style={styles.identityBlock}>
                    <Text style={styles.name} numberOfLines={2}>
                      {activeProfile.name}
                    </Text>

                    {activeProfile.subtitle ? (
                      <Text style={styles.subtitle} numberOfLines={1}>
                        {activeProfile.subtitle}
                      </Text>
                    ) : null}

                    {hasPills ? (
                      <View style={styles.pillsRow}>
                        {activeProfile.role === 'worker' && activeProfile.isVerified ? (
                          <View style={styles.verifiedPill}>
                            <Ionicons name="checkmark-circle" size={12} color={Colors.success} />
                            <Text style={styles.verifiedPillText}>Verified Worker</Text>
                          </View>
                        ) : null}

                        {hasRating ? (
                          <View style={styles.ratingPill}>
                            <Ionicons name="star" size={11} color={Colors.warning} />
                            <Text style={styles.ratingPillText}>
                              {activeProfile.rating!.toFixed(1)}
                              {typeof activeProfile.reviewCount === 'number' &&
                              activeProfile.reviewCount > 0
                                ? ` (${activeProfile.reviewCount})`
                                : ''}
                            </Text>
                          </View>
                        ) : null}

                        {hasPastJobs ? (
                          <View
                            style={[
                              styles.jobsPill,
                              { backgroundColor: accentLight, borderColor: accentBorder },
                            ]}
                          >
                            <Ionicons name="briefcase-outline" size={11} color={accentColor} />
                            <Text style={[styles.jobsPillText, { color: accentColor }]}>
                              {activeProfile.pastJobsCount}{' '}
                              {activeProfile.pastJobsCount === 1 ? 'job' : 'jobs'}
                            </Text>
                          </View>
                        ) : null}
                      </View>
                    ) : null}

                    {activeProfile.bio ? (
                      <Text style={styles.bioText} numberOfLines={2}>
                        {activeProfile.bio}
                      </Text>
                    ) : null}
                  </View>
                </StaggerReveal>

                {/* Sleek Horizontal Icon-Action Bar */}
                {hasActions ? (
                  <StaggerReveal index={1} delayStep={35} translateY={8} duration={220}>
                    <View style={styles.actionBar}>
                      {canCall ? (
                        <ScalePressable
                          pressedScale={0.93}
                          haptic="selection"
                          accessibilityRole="button"
                          accessibilityLabel={`Call ${activeProfile.name}`}
                          onPress={handleCall}
                          style={styles.actionTile}
                          contentStyle={styles.actionTileInner}
                        >
                          <View
                            style={[
                              styles.actionIconWell,
                              { backgroundColor: accentLight, borderColor: accentBorder },
                            ]}
                          >
                            <Ionicons name="call-outline" size={19} color={accentColor} />
                          </View>
                          <Text style={styles.actionLabel} numberOfLines={1}>
                            Call
                          </Text>
                        </ScalePressable>
                      ) : null}

                      {onMessage ? (
                        <ScalePressable
                          pressedScale={0.93}
                          haptic="selection"
                          accessibilityRole="button"
                          accessibilityLabel={`Message ${activeProfile.name}`}
                          onPress={onMessage}
                          style={styles.actionTile}
                          contentStyle={styles.actionTileInner}
                        >
                          <View
                            style={[
                              styles.actionIconWell,
                              { backgroundColor: accentLight, borderColor: accentBorder },
                            ]}
                          >
                            <Ionicons name="chatbubble-outline" size={19} color={accentColor} />
                          </View>
                          <Text style={styles.actionLabel} numberOfLines={1}>
                            Message
                          </Text>
                        </ScalePressable>
                      ) : null}

                      {onDirections ? (
                        <ScalePressable
                          pressedScale={0.93}
                          haptic="selection"
                          accessibilityRole="button"
                          accessibilityLabel="Get directions"
                          onPress={onDirections}
                          style={styles.actionTile}
                          contentStyle={styles.actionTileInner}
                        >
                          <View
                            style={[
                              styles.actionIconWell,
                              { backgroundColor: accentLight, borderColor: accentBorder },
                            ]}
                          >
                            <Ionicons name="navigate-outline" size={19} color={accentColor} />
                          </View>
                          <Text style={styles.actionLabel} numberOfLines={1}>
                            Directions
                          </Text>
                        </ScalePressable>
                      ) : null}

                      {canCopy && copySourceValue ? (
                        <ScalePressable
                          pressedScale={0.93}
                          haptic="selection"
                          accessibilityRole="button"
                          accessibilityLabel={
                            activeProfile.phone ? 'Copy phone number' : 'Copy address'
                          }
                          onPress={() => void handleCopy('action', copySourceValue)}
                          style={styles.actionTile}
                          contentStyle={styles.actionTileInner}
                        >
                          <View
                            style={[
                              styles.actionIconWell,
                              copiedTarget === 'action'
                                ? styles.actionIconWellSuccess
                                : { backgroundColor: accentLight, borderColor: accentBorder },
                            ]}
                          >
                            <Ionicons
                              name={copiedTarget === 'action' ? 'checkmark' : 'copy-outline'}
                              size={19}
                              color={
                                copiedTarget === 'action' ? Colors.successDark : accentColor
                              }
                            />
                          </View>
                          <Text
                            style={[
                              styles.actionLabel,
                              copiedTarget === 'action' && styles.actionLabelSuccess,
                            ]}
                            numberOfLines={1}
                          >
                            {copiedTarget === 'action' ? 'Copied' : 'Copy'}
                          </Text>
                        </ScalePressable>
                      ) : null}
                    </View>
                  </StaggerReveal>
                ) : null}

                {/* Compact Footer Info Line + Single Primary Pill CTA */}
                {hasMeta || onViewFullProfile ? (
                  <StaggerReveal index={2} delayStep={35} translateY={8} duration={220}>
                    <View style={styles.footerBlock}>
                      {hasMeta ? (
                        <View style={styles.metaStrip}>
                          {activeProfile.address ? (
                            <View style={styles.metaRow}>
                              <Pressable
                                accessibilityRole="button"
                                accessibilityLabel={
                                  onDirections
                                    ? `Get directions to ${activeProfile.address}`
                                    : `Copy address ${activeProfile.address}`
                                }
                                onPress={() => {
                                  if (onDirections) {
                                    hapticSelection();
                                    onDirections();
                                  } else {
                                    void handleCopy('address', activeProfile.address!);
                                  }
                                }}
                                style={({ pressed }) => [
                                  styles.metaRowMain,
                                  pressed && styles.metaRowPressed,
                                ]}
                              >
                                <Ionicons
                                  name="location-outline"
                                  size={14}
                                  color={accentColor}
                                />
                                <Text style={styles.metaText} numberOfLines={1}>
                                  {activeProfile.address}
                                </Text>
                              </Pressable>

                              <Pressable
                                accessibilityRole="button"
                                accessibilityLabel="Copy address"
                                hitSlop={8}
                                onPress={() => void handleCopy('address', activeProfile.address!)}
                                style={({ pressed }) => [
                                  styles.inlineCopyBtn,
                                  copiedTarget === 'address' && styles.inlineCopyBtnSuccess,
                                  pressed && styles.inlineCopyBtnPressed,
                                ]}
                              >
                                <Ionicons
                                  name={copiedTarget === 'address' ? 'checkmark' : 'copy-outline'}
                                  size={13}
                                  color={
                                    copiedTarget === 'address'
                                      ? Colors.successDark
                                      : Colors.textTertiary
                                  }
                                />
                                {copiedTarget === 'address' ? (
                                  <Text style={styles.inlineCopiedText}>Copied</Text>
                                ) : null}
                              </Pressable>
                            </View>
                          ) : null}

                          {activeProfile.phone ? (
                            <View style={styles.metaRow}>
                              <Pressable
                                accessibilityRole="button"
                                accessibilityLabel={`Call ${activeProfile.phone}`}
                                onPress={handleCall}
                                style={({ pressed }) => [
                                  styles.metaRowMain,
                                  pressed && styles.metaRowPressed,
                                ]}
                              >
                                <Ionicons name="call-outline" size={14} color={accentColor} />
                                <Text style={styles.metaText} numberOfLines={1}>
                                  {activeProfile.phone}
                                </Text>
                              </Pressable>

                              <Pressable
                                accessibilityRole="button"
                                accessibilityLabel="Copy phone number"
                                hitSlop={8}
                                onPress={() => void handleCopy('phone', activeProfile.phone!)}
                                style={({ pressed }) => [
                                  styles.inlineCopyBtn,
                                  copiedTarget === 'phone' && styles.inlineCopyBtnSuccess,
                                  pressed && styles.inlineCopyBtnPressed,
                                ]}
                              >
                                <Ionicons
                                  name={copiedTarget === 'phone' ? 'checkmark' : 'copy-outline'}
                                  size={13}
                                  color={
                                    copiedTarget === 'phone'
                                      ? Colors.successDark
                                      : Colors.textTertiary
                                  }
                                />
                                {copiedTarget === 'phone' ? (
                                  <Text style={styles.inlineCopiedText}>Copied</Text>
                                ) : null}
                              </Pressable>
                            </View>
                          ) : null}
                        </View>
                      ) : null}

                      {onViewFullProfile ? (
                        <Button
                          title="View Full Profile"
                          variant="primary"
                          shape="pill"
                          size="md"
                          accentScheme={accentScheme}
                          fullWidth
                          onPress={onViewFullProfile}
                          style={hasMeta ? styles.primaryCtaWithMeta : styles.primaryCta}
                        />
                      ) : null}
                    </View>
                  </StaggerReveal>
                ) : null}
                </View>
              </ScrollView>
            </Animated.View>
          </View>
        </View>
      </Modal>

      <ImageLightboxModal
        visible={photoOpen}
        uri={activeProfile.avatarUrl}
        title={activeProfile.name}
        onClose={() => setPhotoOpen(false)}
      />
    </>
  );
};

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  backdrop: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: 'rgba(11, 21, 40, 0.56)',
  },
  cardStage: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: Spacing.lg,
  },
  card: {
    width: '100%',
    maxWidth: 400,
    maxHeight: '84%',
    borderRadius: 28,
    borderCurve: 'continuous',
    backgroundColor: Colors.surface,
    borderWidth: 1,
    overflow: 'hidden',
    ...Shadows.floating,
  },
  banner: {
    height: 76,
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255, 255, 255, 0.08)',
  },
  bannerTopSheen: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 36,
    backgroundColor: 'rgba(255, 255, 255, 0.04)',
  },
  bannerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  roleTag: {
    backgroundColor: Colors.heroSurface,
    borderWidth: 1,
    borderColor: Colors.heroBorder,
    borderRadius: BorderRadius.full,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 3,
  },
  roleTagText: {
    fontSize: Typography.sizes.xxs,
    fontWeight: Typography.weights.semibold,
    color: Colors.heroTextSubtle,
    letterSpacing: 0.2,
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: Colors.heroSurface,
    borderWidth: 1,
    borderColor: Colors.heroBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  closeBtnPressed: {
    backgroundColor: Colors.heroSurfaceHover,
  },
  scrollContent: {
    flexGrow: 1,
  },
  cardBody: {
    paddingHorizontal: Spacing.xl,
    paddingBottom: Spacing.xl,
  },
  avatarWrap: {
    alignItems: 'center',
    marginTop: -38,
  },
  avatarCutoutRing: {
    padding: 3.5,
    borderRadius: BorderRadius.full,
    backgroundColor: Colors.surface,
    ...Shadows.card,
  },
  identityBlock: {
    alignItems: 'center',
    marginTop: Spacing.sm,
  },
  name: {
    fontSize: Typography.sizes.xl,
    fontWeight: Typography.weights.bold,
    color: Colors.textPrimary,
    textAlign: 'center',
    lineHeight: Typography.lineHeights.xl,
  },
  subtitle: {
    fontSize: Typography.sizes.xs,
    color: Colors.textSecondary,
    textAlign: 'center',
    marginTop: 2,
    lineHeight: Typography.lineHeights.xs,
  },
  pillsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.xs,
    marginTop: Spacing.sm,
  },
  verifiedPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: Colors.successLight,
    borderWidth: 1,
    borderColor: Colors.successBorder,
    borderRadius: BorderRadius.full,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 3,
  },
  verifiedPillText: {
    fontSize: Typography.sizes.xxs,
    fontWeight: Typography.weights.semibold,
    color: Colors.successDark,
  },
  ratingPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: Colors.warningLight,
    borderWidth: 1,
    borderColor: Colors.warningBorder,
    borderRadius: BorderRadius.full,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 3,
  },
  ratingPillText: {
    fontSize: Typography.sizes.xxs,
    fontWeight: Typography.weights.bold,
    color: Colors.warningDark,
    fontVariant: ['tabular-nums'],
  },
  jobsPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderWidth: 1,
    borderRadius: BorderRadius.full,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 3,
  },
  jobsPillText: {
    fontSize: Typography.sizes.xxs,
    fontWeight: Typography.weights.semibold,
    fontVariant: ['tabular-nums'],
  },
  bioText: {
    fontSize: Typography.sizes.sm,
    color: Colors.textSecondary,
    textAlign: 'center',
    lineHeight: Typography.lineHeights.sm,
    marginTop: Spacing.md,
    paddingHorizontal: Spacing.xs,
  },
  actionBar: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'center',
    gap: Spacing.md,
    marginTop: Spacing.lg,
  },
  actionTile: {
    minWidth: 64,
    alignItems: 'center',
  },
  actionTileInner: {
    alignItems: 'center',
    paddingHorizontal: Spacing.xs,
    paddingVertical: 2,
  },
  actionIconWell: {
    width: 40,
    height: 40,
    borderRadius: 13,
    borderCurve: 'continuous',
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionIconWellSuccess: {
    backgroundColor: Colors.successLight,
    borderColor: Colors.successBorder,
  },
  actionLabel: {
    fontSize: Typography.sizes.xs,
    fontWeight: Typography.weights.semibold,
    color: Colors.textSecondary,
    marginTop: 6,
  },
  actionLabelSuccess: {
    color: Colors.successDark,
  },
  footerBlock: {
    marginTop: Spacing.lg,
  },
  metaStrip: {
    borderTopWidth: 1,
    borderTopColor: Colors.divider,
    paddingTop: Spacing.md,
    gap: Spacing.xs,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
  },
  metaRowMain: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    paddingVertical: 4,
    paddingHorizontal: Spacing.xs,
    borderRadius: BorderRadius.sm,
  },
  metaRowPressed: {
    backgroundColor: Colors.surfaceHover,
  },
  metaText: {
    flex: 1,
    fontSize: Typography.sizes.xs,
    fontWeight: Typography.weights.medium,
    color: Colors.textSecondary,
  },
  inlineCopyBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 5,
    borderRadius: BorderRadius.full,
    backgroundColor: Colors.bentoSubtle,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  inlineCopyBtnSuccess: {
    backgroundColor: Colors.successLight,
    borderColor: Colors.successBorder,
  },
  inlineCopyBtnPressed: {
    opacity: 0.72,
  },
  inlineCopiedText: {
    fontSize: Typography.sizes.xxs,
    fontWeight: Typography.weights.semibold,
    color: Colors.successDark,
  },
  primaryCta: {
    marginTop: Spacing.xs,
  },
  primaryCtaWithMeta: {
    marginTop: Spacing.md,
  },
});
