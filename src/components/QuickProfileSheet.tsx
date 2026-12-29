import React, { useEffect, useState } from 'react';
import { Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { BorderRadius, Colors, Spacing, Typography, WorkerTheme } from '@/constants/theme';
import { copyToClipboard } from '@/utils/clipboard';
import { hapticSelection } from '@/utils/haptics';
import { Avatar } from './Avatar';
import { Button } from './Button';
import { FormBottomSheet } from './FormBottomSheet';
import { ImageLightboxModal } from './ImageLightboxModal';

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
  const isWorkerAccent = accentScheme === 'worker';
  const [photoOpen, setPhotoOpen] = useState(false);
  const [copiedField, setCopiedField] = useState<'phone' | 'address' | null>(null);
  const [prevVisible, setPrevVisible] = useState(visible);

  if (visible !== prevVisible) {
    setPrevVisible(visible);
    if (!visible) {
      setPhotoOpen(false);
      setCopiedField(null);
    }
  }

  useEffect(() => {
    if (!copiedField) return;
    const timer = setTimeout(() => setCopiedField(null), 1800);
    return () => clearTimeout(timer);
  }, [copiedField]);

  if (!profile) {
    return null;
  }

  const accentColor = isWorkerAccent ? WorkerTheme.accent : Colors.accent;
  const accentLight = isWorkerAccent ? WorkerTheme.accentLight : Colors.accentLight;
  const accentBorder = isWorkerAccent ? WorkerTheme.accentBorder : Colors.accentBorder;

  const canCall = Boolean(onCall || profile.phone);
  const hasRating = typeof profile.rating === 'number' && profile.rating > 0;
  const hasPastJobs = typeof profile.pastJobsCount === 'number' && profile.pastJobsCount > 0;

  const handleCall = () => {
    hapticSelection();
    if (onCall) {
      onCall();
      return;
    }
    if (profile.phone) {
      const cleaned = profile.phone.replace(/[^\d+]/g, '');
      if (cleaned) {
        void Linking.openURL(`tel:${cleaned}`);
      }
    }
  };

  const handleCopy = async (field: 'phone' | 'address', value: string) => {
    const ok = await copyToClipboard(value);
    if (ok) {
      setCopiedField(field);
    }
  };

  return (
    <>
      <FormBottomSheet
        visible={visible}
        onClose={onClose}
        title={profile.role === 'worker' ? 'Worker Profile' : 'Client Profile'}
        accentScheme={accentScheme}
        primaryLabel={onViewFullProfile ? 'View Full Profile' : undefined}
        onPrimaryPress={onViewFullProfile}
        secondaryLabel="Close"
        onSecondaryPress={onClose}
        maxHeightRatio={0.82}
      >
        {/* Identity Hero */}
        <View style={styles.heroRow}>
          <Avatar
            source={profile.avatarUrl ? { uri: profile.avatarUrl } : undefined}
            name={profile.name}
            size="xl"
            isVerified={profile.role === 'worker' && Boolean(profile.isVerified)}
            onPress={profile.avatarUrl ? () => setPhotoOpen(true) : undefined}
            accessibilityLabel={
              profile.avatarUrl ? `View ${profile.name}'s full photo` : undefined
            }
          />
          <View style={styles.heroMeta}>
            <Text style={styles.name} numberOfLines={2}>
              {profile.name}
            </Text>
            {profile.subtitle ? (
              <Text style={styles.subtitle} numberOfLines={2}>
                {profile.subtitle}
              </Text>
            ) : null}

            <View style={styles.badgesRow}>
              {profile.role === 'worker' && profile.isVerified ? (
                <View style={styles.verifiedPill}>
                  <Ionicons name="checkmark-circle" size={13} color={Colors.success} />
                  <Text style={styles.verifiedPillText}>Verified Worker</Text>
                </View>
              ) : null}

              {hasRating ? (
                <View style={styles.ratingPill}>
                  <Ionicons name="star" size={12} color={Colors.warning} />
                  <Text style={styles.ratingPillText}>
                    {profile.rating!.toFixed(1)}
                    {typeof profile.reviewCount === 'number' && profile.reviewCount > 0
                      ? ` (${profile.reviewCount})`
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
                  <Ionicons name="briefcase-outline" size={12} color={accentColor} />
                  <Text style={[styles.jobsPillText, { color: accentColor }]}>
                    {profile.pastJobsCount}{' '}
                    {profile.pastJobsCount === 1 ? 'past job' : 'past jobs'}
                  </Text>
                </View>
              ) : null}
            </View>
          </View>
        </View>

        {/* Bio */}
        {profile.bio ? (
          <View style={styles.bioCard}>
            <Text style={styles.bioText}>{profile.bio}</Text>
          </View>
        ) : null}

        {/* Contact & Location Rows */}
        {profile.phone || profile.address ? (
          <View style={styles.detailsCard}>
            {profile.phone ? (
              <View style={styles.detailRow}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`Call ${profile.phone}`}
                  onPress={handleCall}
                  style={({ pressed }) => [
                    styles.detailRowMain,
                    pressed && styles.detailRowPressed,
                  ]}
                >
                  <View style={[styles.detailIconWrap, { backgroundColor: accentLight }]}>
                    <Ionicons name="call-outline" size={16} color={accentColor} />
                  </View>
                  <View style={styles.detailTextWrap}>
                    <Text style={styles.detailLabel}>Phone</Text>
                    <Text style={styles.detailValue} numberOfLines={1}>
                      {profile.phone}
                    </Text>
                  </View>
                </Pressable>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Copy phone number"
                  hitSlop={8}
                  onPress={() => void handleCopy('phone', profile.phone!)}
                  style={({ pressed }) => [
                    styles.copyBtn,
                    copiedField === 'phone' && {
                      backgroundColor: Colors.successLight,
                      borderColor: Colors.successBorder,
                    },
                    pressed && { opacity: 0.7 },
                  ]}
                >
                  <Ionicons
                    name={copiedField === 'phone' ? 'checkmark' : 'copy-outline'}
                    size={14}
                    color={copiedField === 'phone' ? Colors.successDark : Colors.textSecondary}
                  />
                  <Text
                    style={[
                      styles.copyBtnText,
                      copiedField === 'phone' && { color: Colors.successDark },
                    ]}
                  >
                    {copiedField === 'phone' ? 'Copied' : 'Copy'}
                  </Text>
                </Pressable>
              </View>
            ) : null}

            {profile.phone && profile.address ? <View style={styles.rowDivider} /> : null}

            {profile.address ? (
              <View style={styles.detailRow}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={
                    onDirections
                      ? `Get directions to ${profile.address}`
                      : `Copy address ${profile.address}`
                  }
                  onPress={() => {
                    if (onDirections) {
                      hapticSelection();
                      onDirections();
                    } else {
                      void handleCopy('address', profile.address!);
                    }
                  }}
                  style={({ pressed }) => [
                    styles.detailRowMain,
                    pressed && styles.detailRowPressed,
                  ]}
                >
                  <View style={[styles.detailIconWrap, { backgroundColor: accentLight }]}>
                    <Ionicons name="location-outline" size={16} color={accentColor} />
                  </View>
                  <View style={styles.detailTextWrap}>
                    <Text style={styles.detailLabel}>
                      {profile.role === 'worker' ? 'Service Area' : 'Address'}
                    </Text>
                    <Text style={styles.detailValue} numberOfLines={2}>
                      {profile.address}
                    </Text>
                  </View>
                </Pressable>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Copy address"
                  hitSlop={8}
                  onPress={() => void handleCopy('address', profile.address!)}
                  style={({ pressed }) => [
                    styles.copyBtn,
                    copiedField === 'address' && {
                      backgroundColor: Colors.successLight,
                      borderColor: Colors.successBorder,
                    },
                    pressed && { opacity: 0.7 },
                  ]}
                >
                  <Ionicons
                    name={copiedField === 'address' ? 'checkmark' : 'copy-outline'}
                    size={14}
                    color={copiedField === 'address' ? Colors.successDark : Colors.textSecondary}
                  />
                  <Text
                    style={[
                      styles.copyBtnText,
                      copiedField === 'address' && { color: Colors.successDark },
                    ]}
                  >
                    {copiedField === 'address' ? 'Copied' : 'Copy'}
                  </Text>
                </Pressable>
              </View>
            ) : null}
          </View>
        ) : null}

        {/* Quick Action Buttons */}
        {canCall || onMessage || onDirections ? (
          <View style={styles.actionsRow}>
            {canCall ? (
              <Button
                title="Call"
                variant="outline"
                accentScheme={accentScheme}
                size="md"
                leftIcon={<Ionicons name="call-outline" size={16} color={accentColor} />}
                onPress={handleCall}
                style={styles.actionBtn}
              />
            ) : null}

            {onMessage ? (
              <Button
                title="Message"
                variant={onViewFullProfile ? 'outline' : 'primary'}
                accentScheme={accentScheme}
                size="md"
                leftIcon={
                  <Ionicons
                    name="chatbubble-outline"
                    size={16}
                    color={onViewFullProfile ? accentColor : Colors.textInverse}
                  />
                }
                onPress={() => {
                  hapticSelection();
                  onMessage();
                }}
                style={styles.actionBtn}
              />
            ) : null}

            {onDirections ? (
              <Button
                title="Directions"
                variant="outline"
                accentScheme={accentScheme}
                size="md"
                leftIcon={<Ionicons name="navigate-outline" size={16} color={accentColor} />}
                onPress={() => {
                  hapticSelection();
                  onDirections();
                }}
                style={styles.actionBtn}
              />
            ) : null}
          </View>
        ) : null}
      </FormBottomSheet>

      <ImageLightboxModal
        visible={photoOpen}
        uri={profile.avatarUrl}
        title={profile.name}
        onClose={() => setPhotoOpen(false)}
      />
    </>
  );
};

const styles = StyleSheet.create({
  heroRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    marginBottom: Spacing.md,
  },
  heroMeta: {
    flex: 1,
    gap: 3,
  },
  name: {
    fontSize: Typography.sizes.lg,
    fontWeight: Typography.weights.bold,
    color: Colors.textPrimary,
  },
  subtitle: {
    fontSize: Typography.sizes.xs,
    color: Colors.textSecondary,
    lineHeight: Typography.lineHeights.xs,
  },
  badgesRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: Spacing.xs,
    marginTop: Spacing.xs,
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
  bioCard: {
    backgroundColor: Colors.bentoSubtle,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: BorderRadius.lg,
    borderCurve: 'continuous',
    padding: Spacing.md,
    marginBottom: Spacing.md,
  },
  bioText: {
    fontSize: Typography.sizes.sm,
    color: Colors.textSecondary,
    lineHeight: Typography.lineHeights.sm,
  },
  detailsCard: {
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: BorderRadius.lg,
    borderCurve: 'continuous',
    overflow: 'hidden',
    marginBottom: Spacing.md,
  },
  detailRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
  },
  detailRowMain: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    paddingVertical: Spacing.xs,
    borderRadius: BorderRadius.md,
  },
  detailRowPressed: {
    backgroundColor: Colors.surfaceHover,
  },
  detailIconWrap: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  detailTextWrap: {
    flex: 1,
  },
  detailLabel: {
    fontSize: Typography.sizes.xxs,
    fontWeight: Typography.weights.semibold,
    color: Colors.textTertiary,
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  detailValue: {
    fontSize: Typography.sizes.sm,
    fontWeight: Typography.weights.medium,
    color: Colors.textPrimary,
    marginTop: 2,
  },
  rowDivider: {
    height: 1,
    backgroundColor: Colors.divider,
    marginLeft: Spacing.md + 34 + Spacing.md,
  },
  copyBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: Colors.background,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: BorderRadius.full,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 5,
  },
  copyBtnText: {
    fontSize: Typography.sizes.xxs,
    fontWeight: Typography.weights.semibold,
    color: Colors.textSecondary,
  },
  actionsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
  },
  actionBtn: {
    flex: 1,
    minWidth: 110,
  },
});
