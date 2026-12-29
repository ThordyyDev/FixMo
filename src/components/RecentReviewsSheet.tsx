import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { BorderRadius, Colors, Spacing, Typography, WorkerTheme } from '@/constants/theme';
import { WorkerReview } from '@/types';
import { FormBottomSheet } from './FormBottomSheet';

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
      {/* Overall Rating Summary Header */}
      <View
        style={[
          styles.summaryCard,
          { backgroundColor: accentLight, borderColor: accentBorder },
        ]}
      >
        <View style={styles.summaryScoreCol}>
          <Text style={[styles.summaryScore, { color: accentColor }]}>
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
                size={18}
                color={
                  averageRating !== null && star <= Math.round(averageRating)
                    ? Colors.warning
                    : Colors.borderStrong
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

      {/* Reviews List or Empty State */}
      {!hasReviews ? (
        <View style={styles.emptyBox}>
          <View style={[styles.emptyIconCircle, { backgroundColor: accentLight }]}>
            <Ionicons name="star-outline" size={26} color={accentColor} />
          </View>
          <Text style={styles.emptyTitle}>No Reviews Yet</Text>
          <Text style={styles.emptyDesc}>
            Ratings and feedback from Barangay Tinago residents will appear here after completed
            service requests.
          </Text>
        </View>
      ) : (
        <View style={styles.list}>
          {reviews.map((review) => (
            <View key={review.id} style={styles.reviewCard}>
              <View style={styles.reviewHeader}>
                <View style={styles.reviewerInfo}>
                  <Text style={styles.reviewerName} numberOfLines={1}>
                    {review.reviewer_name || 'Barangay Tinago Resident'}
                  </Text>
                  <Text style={styles.reviewDate}>{formatReviewDate(review.created_at)}</Text>
                </View>

                <View style={styles.reviewStarsRow}>
                  {[1, 2, 3, 4, 5].map((star) => (
                    <Ionicons
                      key={star}
                      name={star <= review.rating ? 'star' : 'star-outline'}
                      size={13}
                      color={star <= review.rating ? Colors.warning : Colors.borderStrong}
                    />
                  ))}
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
          ))}
        </View>
      )}
    </FormBottomSheet>
  );
};

const styles = StyleSheet.create({
  summaryCard: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: BorderRadius.xl,
    borderCurve: 'continuous',
    padding: Spacing.md,
    marginBottom: Spacing.lg,
    gap: Spacing.md,
  },
  summaryScoreCol: {
    alignItems: 'center',
    minWidth: 68,
  },
  summaryScore: {
    fontSize: Typography.sizes.display,
    fontWeight: Typography.weights.bold,
    fontVariant: ['tabular-nums'],
    lineHeight: Typography.lineHeights.display,
  },
  summaryScoreLabel: {
    fontSize: Typography.sizes.xxs,
    fontWeight: Typography.weights.medium,
    color: Colors.textSecondary,
  },
  summaryDivider: {
    width: 1,
    height: 40,
    backgroundColor: Colors.borderStrong,
    opacity: 0.45,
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
    color: Colors.textSecondary,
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
    width: 54,
    height: 54,
    borderRadius: 27,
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
    borderColor: Colors.border,
    borderRadius: BorderRadius.lg,
    borderCurve: 'continuous',
    padding: Spacing.md,
    gap: Spacing.sm,
  },
  reviewHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: Spacing.sm,
  },
  reviewerInfo: {
    flex: 1,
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
  reviewStarsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    paddingTop: 2,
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
    fontStyle: 'italic',
  },
});
