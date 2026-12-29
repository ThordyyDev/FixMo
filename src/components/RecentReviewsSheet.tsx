import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import {
  BorderRadius,
  Colors,
  Shadows,
  Spacing,
  Typography,
  WorkerTheme,
} from '@/constants/theme';
import { WorkerReview } from '@/types';
import { FormBottomSheet } from './FormBottomSheet';
import { StaggerReveal } from './StaggerReveal';

export interface RecentReviewsSheetProps {
  visible: boolean;
  onClose: () => void;
  reviews: WorkerReview[];
  averageRating: number | null;
  reviewCount: number;
  accentScheme?: 'seeker' | 'worker';
}

const formatReviewDate = (iso: string): string => {
  try {
    return new Date(iso).toLocaleDateString(undefined, {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
  } catch {
    return '';
  }
};

export const RecentReviewsSheet: React.FC<RecentReviewsSheetProps> = ({
  visible,
  onClose,
  reviews,
  averageRating,
  reviewCount,
  accentScheme = 'seeker',
}) => {
  const isWorkerAccent = accentScheme === 'worker';
  const accentColor = isWorkerAccent ? WorkerTheme.accent : Colors.accent;
  const accentLight = isWorkerAccent ? WorkerTheme.accentLight : Colors.accentLight;
  const accentBorder = isWorkerAccent ? WorkerTheme.accentBorder : Colors.accentBorder;
  const summaryBg = isWorkerAccent ? WorkerTheme.headerBg : Colors.heroNavy;
  const cardBorderColor = isWorkerAccent ? WorkerTheme.border : Colors.bentoBorder;

  const hasReviews = reviews.length > 0;
  const displayCount = Math.max(reviewCount, reviews.length);

  return (
    <FormBottomSheet
      visible={visible}
      onClose={onClose}
      title="Recent Reviews"
      subtitle={
        displayCount > 0
          ? `${displayCount} resident ${displayCount === 1 ? 'review' : 'reviews'} from Barangay Tinago`
          : 'Resident ratings from completed jobs'
      }
      secondaryLabel="Close"
      onSecondaryPress={onClose}
      accentScheme={accentScheme}
      maxHeightRatio={0.86}
    >
      {/* Dark-Accent Rating Summary Strip (Harmonized with QuickProfileSheet, zero orbs) */}
      <StaggerReveal index={0} delayStep={35} translateY={8} duration={220}>
        <View style={[styles.summaryStrip, { backgroundColor: summaryBg }]}>
          <View pointerEvents="none" style={styles.summaryTopSheen} />

          <View style={styles.summaryScoreCol}>
            <Text style={styles.summaryScore}>
              {averageRating !== null ? averageRating.toFixed(1) : 'New'}
            </Text>
            <Text style={styles.summaryScoreLabel}>out of 5</Text>
          </View>

          <View style={styles.summaryDivider} />

          <View style={styles.summaryMetaCol}>
            <View style={styles.summaryStarsRow}>
              {[1, 2, 3, 4, 5].map((star) => (
                <Ionicons
                  key={star}
                  name={
                    averageRating !== null && star <= Math.round(averageRating)
                      ? 'star'
                      : 'star-outline'
                  }
                  size={17}
                  color={
                    averageRating !== null && star <= Math.round(averageRating)
                      ? Colors.warning
                      : Colors.heroTextMuted
                  }
                />
              ))}
            </View>
            <Text style={styles.summaryCountText}>
              {displayCount > 0
                ? `Based on ${displayCount} verified ${displayCount === 1 ? 'review' : 'reviews'}`
                : 'No resident ratings yet'}
            </Text>
          </View>
        </View>
      </StaggerReveal>

      {/* Reviews List or Empty State */}
      {!hasReviews ? (
        <StaggerReveal index={1} delayStep={35} translateY={8} duration={220}>
          <View style={styles.emptyBox}>
            <View
              style={[
                styles.emptyIconCircle,
                { backgroundColor: accentLight, borderColor: accentBorder },
              ]}
            >
              <Ionicons name="star-outline" size={24} color={accentColor} />
            </View>
            <Text style={styles.emptyTitle}>No Reviews Yet</Text>
            <Text style={styles.emptyDesc}>
              Ratings and feedback from Barangay Tinago residents will appear here after completed
              service requests.
            </Text>
          </View>
        </StaggerReveal>
      ) : (
        <View style={styles.list}>
          {reviews.map((review, index) => (
            <StaggerReveal
              key={review.id}
              index={index + 1}
              delayStep={35}
              translateY={8}
              duration={220}
            >
              <View style={[styles.reviewCard, { borderColor: cardBorderColor }]}>
                <View style={styles.reviewHeader}>
                  <View style={styles.reviewerInfo}>
                    <Text style={styles.reviewerName} numberOfLines={1}>
                      {review.reviewer_name || 'Barangay Tinago Resident'}
                    </Text>
                    <Text style={styles.reviewDate}>{formatReviewDate(review.created_at)}</Text>
                  </View>

                  <View style={styles.reviewRatingPill}>
                    <Ionicons name="star" size={11} color={Colors.warning} />
                    <Text style={styles.reviewRatingText}>{review.rating.toFixed(1)}</Text>
                  </View>
                </View>

                {review.tags && review.tags.length > 0 ? (
                  <View style={styles.tagsWrap}>
                    {review.tags.map((tag) => (
                      <View
                        key={tag}
                        style={[
                          styles.tagPill,
                          { backgroundColor: accentLight, borderColor: accentBorder },
                        ]}
                      >
                        <Text style={[styles.tagText, { color: accentColor }]}>{tag}</Text>
                      </View>
                    ))}
                  </View>
                ) : null}

                {review.comment ? (
                  <Text style={styles.commentText}>&ldquo;{review.comment}&rdquo;</Text>
                ) : null}
              </View>
            </StaggerReveal>
          ))}
        </View>
      )}
    </FormBottomSheet>
  );
};

const styles = StyleSheet.create({
  summaryStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: Colors.heroBorder,
    borderRadius: BorderRadius.xl,
    borderCurve: 'continuous',
    paddingVertical: Spacing.md,
    paddingHorizontal: Spacing.lg,
    marginBottom: Spacing.lg,
    gap: Spacing.md,
    overflow: 'hidden',
    ...Shadows.card,
  },
  summaryTopSheen: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 36,
    backgroundColor: 'rgba(255, 255, 255, 0.04)',
  },
  summaryScoreCol: {
    alignItems: 'center',
    minWidth: 64,
  },
  summaryScore: {
    fontSize: Typography.sizes.display,
    fontWeight: Typography.weights.bold,
    color: Colors.textInverse,
    fontVariant: ['tabular-nums'],
    lineHeight: Typography.lineHeights.display,
  },
  summaryScoreLabel: {
    fontSize: Typography.sizes.xxs,
    fontWeight: Typography.weights.medium,
    color: Colors.heroTextMuted,
  },
  summaryDivider: {
    width: 1,
    height: 38,
    backgroundColor: Colors.heroBorder,
  },
  summaryMetaCol: {
    flex: 1,
    gap: Spacing.xs,
  },
  summaryStarsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
  summaryCountText: {
    fontSize: Typography.sizes.xs,
    color: Colors.heroTextSubtle,
    fontWeight: Typography.weights.medium,
  },
  emptyBox: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: Spacing.xxl,
    paddingHorizontal: Spacing.lg,
    gap: Spacing.xs,
  },
  emptyIconCircle: {
    width: 52,
    height: 52,
    borderRadius: 16,
    borderCurve: 'continuous',
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.xs,
  },
  emptyTitle: {
    fontSize: Typography.sizes.md,
    fontWeight: Typography.weights.bold,
    color: Colors.textPrimary,
  },
  emptyDesc: {
    fontSize: Typography.sizes.xs,
    color: Colors.textSecondary,
    textAlign: 'center',
    lineHeight: 18,
    maxWidth: 270,
  },
  list: {
    gap: Spacing.md,
  },
  reviewCard: {
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderRadius: BorderRadius.xl,
    borderCurve: 'continuous',
    padding: Spacing.md,
    gap: Spacing.sm,
    ...Shadows.subtle,
  },
  reviewHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: Spacing.sm,
  },
  reviewerInfo: {
    flex: 1,
    minWidth: 0,
  },
  reviewerName: {
    fontSize: Typography.sizes.sm,
    fontWeight: Typography.weights.bold,
    color: Colors.textPrimary,
  },
  reviewDate: {
    fontSize: Typography.sizes.xxs,
    color: Colors.textTertiary,
    marginTop: 2,
  },
  reviewRatingPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: Colors.warningLight,
    borderWidth: 1,
    borderColor: Colors.warningBorder,
    borderRadius: BorderRadius.full,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 3,
  },
  reviewRatingText: {
    fontSize: Typography.sizes.xxs,
    fontWeight: Typography.weights.bold,
    color: Colors.warningDark,
    fontVariant: ['tabular-nums'],
  },
  tagsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.xs,
  },
  tagPill: {
    borderWidth: 1,
    borderRadius: BorderRadius.full,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 3,
  },
  tagText: {
    fontSize: Typography.sizes.xxs,
    fontWeight: Typography.weights.semibold,
  },
  commentText: {
    fontSize: Typography.sizes.sm,
    color: Colors.textSecondary,
    lineHeight: Typography.lineHeights.sm,
  },
});
