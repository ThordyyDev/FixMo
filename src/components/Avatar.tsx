import React from 'react';
import {
  Image,
  ImageSourcePropType,
  Pressable,
  StyleSheet,
  Text,
  View,
  ViewStyle,
  TextStyle,
  ImageStyle,
  StyleProp,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Colors, BorderRadius, Typography } from '@/constants/theme';

export type AvatarSize = 'xs' | 'sm' | 'md' | 'lg' | 'xl';
export type AvatarShape = 'circle' | 'rounded';

export interface AvatarProps {
  source?: ImageSourcePropType | { uri: string };
  name?: string;
  size?: AvatarSize;
  shape?: AvatarShape;
  isVerified?: boolean;
  onPress?: () => void;
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
}

export const Avatar: React.FC<AvatarProps> = ({
  source,
  name,
  size = 'md',
  shape = 'circle',
  isVerified = false,
  onPress,
  accessibilityLabel,
  style,
}) => {
  const getInitials = (fullName?: string) => {
    if (!fullName) return '?';
    const parts = fullName.trim().split(' ');
    if (parts.length >= 2) {
      return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
    }
    return parts[0].substring(0, 2).toUpperCase();
  };

  const hasImage = !!source && (typeof source === 'number' || !!(source as { uri?: string }).uri);
  const shapeStyle = shape === 'rounded' ? roundedRadiusStyles[size] : styles.circleRadius;
  const badgeIconSize =
    size === 'xs' ? 10 : size === 'sm' ? 12 : size === 'md' ? 16 : size === 'lg' ? 20 : 24;

  const content = (
    <>
      {hasImage ? (
        <Image
          source={source as ImageSourcePropType}
          style={[styles.image, avatarImageDimensionStyles[size], shapeStyle]}
        />
      ) : (
        <View style={[styles.fallback, avatarDimensionStyles[size], shapeStyle]}>
          <Text style={[styles.initials, avatarTextSizeStyles[size]]}>
            {getInitials(name)}
          </Text>
        </View>
      )}

      {isVerified && (
        <View style={[styles.verifiedBadge, badgePositionStyles[size]]}>
          <Ionicons
            name="checkmark-circle"
            size={badgeIconSize}
            color={Colors.success}
          />
        </View>
      )}
    </>
  );

  if (onPress) {
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel || (name ? `${name} profile` : 'Profile avatar')}
        onPress={onPress}
        style={({ pressed }) => [
          styles.wrapper,
          avatarDimensionStyles[size],
          style,
          pressed && styles.pressed,
        ]}
      >
        {content}
      </Pressable>
    );
  }

  return (
    <View style={[styles.wrapper, avatarDimensionStyles[size], style]}>
      {content}
    </View>
  );
};

const styles = StyleSheet.create({
  wrapper: {
    position: 'relative',
  },
  pressed: {
    opacity: 0.78,
  },
  circleRadius: {
    borderRadius: BorderRadius.full,
  },
  image: {
    borderCurve: 'continuous',
    backgroundColor: Colors.surfaceSecondary,
  },
  fallback: {
    borderCurve: 'continuous',
    backgroundColor: Colors.accentLight,
    borderWidth: 1.5,
    borderColor: Colors.accentBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  initials: {
    fontWeight: Typography.weights.bold,
    color: Colors.accent,
  },
  verifiedBadge: {
    position: 'absolute',
    backgroundColor: Colors.surface,
    borderRadius: BorderRadius.full,
  },
});

const roundedRadiusStyles = StyleSheet.create<Record<AvatarSize, ImageStyle>>({
  xs: { borderRadius: BorderRadius.sm },
  sm: { borderRadius: BorderRadius.md },
  md: { borderRadius: BorderRadius.lg },
  lg: { borderRadius: BorderRadius.lg },
  xl: { borderRadius: BorderRadius.xl },
});

const avatarDimensionStyles = StyleSheet.create<Record<AvatarSize, ViewStyle>>({
  xs: {
    width: 24,
    height: 24,
  },
  sm: {
    width: 32,
    height: 32,
  },
  md: {
    width: 44,
    height: 44,
  },
  lg: {
    width: 56,
    height: 56,
  },
  xl: {
    width: 72,
    height: 72,
  },
});

const avatarImageDimensionStyles = StyleSheet.create<Record<AvatarSize, ImageStyle>>({
  xs: {
    width: 24,
    height: 24,
  },
  sm: {
    width: 32,
    height: 32,
  },
  md: {
    width: 44,
    height: 44,
  },
  lg: {
    width: 56,
    height: 56,
  },
  xl: {
    width: 72,
    height: 72,
  },
});

const avatarTextSizeStyles = StyleSheet.create<Record<AvatarSize, TextStyle>>({
  xs: {
    fontSize: 10,
  },
  sm: {
    fontSize: Typography.sizes.xs,
  },
  md: {
    fontSize: Typography.sizes.sm,
  },
  lg: {
    fontSize: Typography.sizes.lg,
  },
  xl: {
    fontSize: Typography.sizes.xxl,
  },
});

const badgePositionStyles = StyleSheet.create<Record<AvatarSize, ViewStyle>>({
  xs: {
    bottom: -2,
    right: -2,
  },
  sm: {
    bottom: -3,
    right: -3,
  },
  md: {
    bottom: -2,
    right: -2,
  },
  lg: {
    bottom: -1,
    right: -1,
  },
  xl: {
    bottom: 0,
    right: 0,
  },
});
