import React from 'react';
import { StyleProp, StyleSheet, View, ViewStyle } from 'react-native';
import { Colors } from '@/constants/theme';

export interface DividerProps {
  insetLeft?: number;
  insetRight?: number;
  spacing?: number;
  color?: string;
  style?: StyleProp<ViewStyle>;
}

/**
 * Clean hairline separator for cards, grouped lists, and inline rows.
 */
export const Divider: React.FC<DividerProps> = ({
  insetLeft = 0,
  insetRight = 0,
  spacing = 0,
  color = Colors.divider,
  style,
}) => {
  return (
    <View
      style={[
        styles.line,
        {
          backgroundColor: color,
          marginLeft: insetLeft,
          marginRight: insetRight,
          marginVertical: spacing,
        },
        style,
      ]}
    />
  );
};

const styles = StyleSheet.create({
  line: {
    height: StyleSheet.hairlineWidth < 1 ? 1 : StyleSheet.hairlineWidth,
  },
});
