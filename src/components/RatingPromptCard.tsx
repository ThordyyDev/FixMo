import React, { useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { BorderRadius, Colors, Shadows, Spacing, Typography } from '@/constants/theme';
import { hapticSelection } from '@/utils/haptics';
import { Button } from './Button';
import { TextInput } from './TextInput';
import {
  IMPROVEMENT_REVIEW_TAGS,
  POSITIVE_REVIEW_TAGS,
  submitServiceReview,
} from '@/services/reviews';
import { WorkerReview } from '@/types';

export interface RatingPromptCardProps {
  requestId: string;
  workerId: string;
  workerName: string;
  existingReview: WorkerReview | null;
  onSubmitted: (review: WorkerReview) => void;
}

const RATING_LABELS: Record<number, string> = {
  1: 'Needs Improvement',
  2: 'Below Expectations',
  3: 'Okay — Could Improve',
  4: 'Good Service',
  5: 'Excellent Service!',
};

export const RatingPromptCard: React.FC<RatingPromptCardProps> = ({
  requestId,
  workerId,
  workerName,
  existingReview,
  onSubmitted,
}) => {
  const [stars, setStars] = useState<number>(0);
  const [selectedTags, setSelectedTags] = useState<string[]>([]);
  const [comment, setComment] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const submittingRef = useRef(false);
  const [error, setError] = useState<string | null>(null);

  if (existingReview) {
    return (
      <View style={styles.submittedCard}>
        <View style={styles.submittedHeader}>
          <View style={styles.submittedIcon}>
            <Ionicons name="star" size={18} color={Colors.warning} />
          </View>
          <View style={styles.flex}>
            <Text style={styles.submittedTitle}>
              You rated {workerName} {existingReview.rating}/5
            </Text>
            <Text style={styles.submittedSub}>
              Thank you for helping Barangay Tinago neighbors!
            </Text>
          </View>
        </View>
        {existingReview.tags && existingReview.tags.length > 0 ? (
          <View style={styles.tagsWrap}>
            {existingReview.tags.map((tag) => (
              <View key={tag} style={styles.submittedTagPill}>
                <Text style={styles.submittedTagText}>{tag}</Text>
              </View>
            ))}
          </View>
        ) : null}
        {existingReview.comment ? (
          <Text style={styles.submittedComment}>&ldquo;{existingReview.comment}&rdquo;</Text>
        ) : null}
      </View>
    );
  }

  const availableTags = stars >= 4 ? POSITIVE_REVIEW_TAGS : IMPROVEMENT_REVIEW_TAGS;

  const handleSelectStar = (n: number) => {
    hapticSelection();
    const prevWasPositive = stars >= 4;
    const nextIsPositive = n >= 4;
    setStars(n);
    if (stars === 0 || prevWasPositive !== nextIsPositive) {
      setSelectedTags([]);
    }
    setError(null);
  };

  const handleToggleTag = (tag: string) => {
    hapticSelection();
    setSelectedTags((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]
    );
  };

  const handleSubmit = async () => {
    if (submittingRef.current || submitting || stars === 0) return;
    submittingRef.current = true;
    setSubmitting(true);
    setError(null);
    try {
      const { data, error: submitErr } = await submitServiceReview({
        requestId,
        workerId,
        rating: stars,
        tags: selectedTags,
        comment,
      });
      if (submitErr || !data) {
        setError(submitErr?.message || 'Unable to submit your rating.');
        return;
      }
      onSubmitted(data);
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  };

  return (
    <View style={styles.card}>
      <Text style={styles.eyebrow}>RATE YOUR SERVICE</Text>
      <Text style={styles.title}>How was your service with {workerName}?</Text>

      <View style={styles.starsRow}>
        {[1, 2, 3, 4, 5].map((n) => (
          <Pressable
            key={n}
            accessibilityRole="button"
            accessibilityLabel={`Rate ${n} stars`}
            accessibilityState={{ selected: n <= stars }}
            onPress={() => handleSelectStar(n)}
            hitSlop={6}
            style={({ pressed }) => [
              styles.starBtn,
              pressed && { opacity: 0.75, transform: [{ scale: 0.9 }] },
            ]}
          >
            <Ionicons
              name={n <= stars ? 'star' : 'star-outline'}
              size={34}
              color={n <= stars ? Colors.warning : Colors.border}
            />
          </Pressable>
        ))}
      </View>

      <Text
        style={[
          styles.ratingLabel,
          stars === 0
            ? styles.ratingLabelHint
            : stars >= 4
            ? styles.ratingLabelGood
            : styles.ratingLabelWarn,
        ]}
      >
        {stars === 0 ? 'Tap a star to rate' : RATING_LABELS[stars]}
      </Text>

      {stars > 0 ? (
        <>
          <Text style={styles.tagsPrompt}>
            {stars >= 4 ? 'What did you like?' : 'What could be improved?'}
          </Text>
          <View style={styles.tagsWrap}>
            {availableTags.map((tag) => {
              const active = selectedTags.includes(tag);
              return (
                <Pressable
                  key={tag}
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: active }}
                  accessibilityLabel={tag}
                  onPress={() => handleToggleTag(tag)}
                  style={({ pressed }) => [
                    styles.tagChip,
                    active && styles.tagChipActive,
                    pressed && { opacity: 0.75 },
                  ]}
                >
                  <Text style={[styles.tagChipText, active && styles.tagChipTextActive]}>
                    {tag}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </>
      ) : null}

      <TextInput
        surface="subtle"
        placeholder="Write a short review for Barangay Tinago neighbors (optional)..."
        value={comment}
        onChangeText={setComment}
        multiline
        maxLength={1000}
        editable={!submitting}
        containerStyle={styles.commentContainer}
        inputStyle={styles.commentInputText}
      />

      {error ? <Text style={styles.errorText}>{error}</Text> : null}

      <Button
        title={stars > 0 ? `Submit ${stars}-Star Review` : 'Submit Review'}
        variant="primary"
        size="md"
        shape="pill"
        fullWidth
        loading={submitting}
        disabled={submitting || stars === 0}
        leftIcon={
          <Ionicons
            name="star"
            size={16}
            color={stars === 0 ? Colors.disabledText : Colors.textInverse}
          />
        }
        onPress={() => void handleSubmit()}
        style={styles.submitBtn}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  card: {
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.accentBorder,
    borderRadius: BorderRadius.xl,
    borderCurve: 'continuous',
    padding: Spacing.lg,
    alignItems: 'center',
    gap: Spacing.sm,
    ...Shadows.card,
  },
  eyebrow: {
    fontSize: 10,
    fontWeight: Typography.weights.bold,
    color: Colors.accent,
    letterSpacing: 0.6,
  },
  title: {
    fontSize: Typography.sizes.md,
    fontWeight: Typography.weights.bold,
    color: Colors.textPrimary,
    textAlign: 'center',
  },
  starsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.sm,
    paddingVertical: Spacing.xs,
  },
  starBtn: {
    padding: 2,
  },
  ratingLabel: {
    fontSize: Typography.sizes.xs,
    fontWeight: Typography.weights.bold,
  },
  ratingLabelHint: {
    color: Colors.textTertiary,
  },
  ratingLabelGood: {
    color: Colors.successDark,
  },
  ratingLabelWarn: {
    color: Colors.warningDark,
  },
  tagsPrompt: {
    fontSize: Typography.sizes.xs,
    color: Colors.textSecondary,
    marginTop: 2,
  },
  tagsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: Spacing.xs,
  },
  tagChip: {
    backgroundColor: Colors.background,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: BorderRadius.full,
    paddingHorizontal: Spacing.md,
    paddingVertical: 6,
  },
  tagChipActive: {
    backgroundColor: Colors.accent,
    borderColor: Colors.accent,
  },
  tagChipText: {
    fontSize: Typography.sizes.xs,
    fontWeight: Typography.weights.semibold,
    color: Colors.textSecondary,
  },
  tagChipTextActive: {
    color: Colors.textInverse,
  },
  commentContainer: {
    width: '100%',
    marginTop: Spacing.xs,
    marginBottom: 0,
  },
  commentInputText: {
    fontSize: Typography.sizes.sm,
    minHeight: 72,
  },
  errorText: {
    fontSize: Typography.sizes.xs,
    color: Colors.error,
    textAlign: 'center',
  },
  submitBtn: {
    marginTop: Spacing.xs,
  },
  submittedCard: {
    backgroundColor: Colors.successLight,
    borderWidth: 1,
    borderColor: Colors.successBorder,
    borderRadius: BorderRadius.xl,
    borderCurve: 'continuous',
    padding: Spacing.md,
    gap: Spacing.sm,
  },
  submittedHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  submittedIcon: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: Colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  submittedTitle: {
    fontSize: Typography.sizes.sm,
    fontWeight: Typography.weights.bold,
    color: Colors.successDark,
  },
  submittedSub: {
    fontSize: Typography.sizes.xs,
    color: Colors.textSecondary,
    marginTop: 1,
  },
  submittedTagPill: {
    backgroundColor: Colors.surface,
    borderRadius: BorderRadius.full,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 3,
  },
  submittedTagText: {
    fontSize: 11,
    fontWeight: Typography.weights.semibold,
    color: Colors.accent,
  },
  submittedComment: {
    fontSize: Typography.sizes.xs,
    color: Colors.textPrimary,
    fontStyle: 'italic',
    lineHeight: 18,
  },
});
