import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  Pressable,
  ScrollView,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import {
  Colors,
  Spacing,
  BorderRadius,
  Typography,
} from '@/constants/theme';
import { ADMIN_NAV_META, AdminNavSection } from './adminTypes';

export interface AdminSidebarProps {
  activeSection: AdminNavSection;
  onSelectSection: (section: AdminNavSection) => void;
  pendingCount: number;
  managedCount: number;
  activeCategoryCount: number;
  totalCategoryCount: number;
  adminEmail?: string | null;
  signingOut: boolean;
  onSignOut: () => void;
  isDesktop: boolean;
}

const NAV_ORDER: AdminNavSection[] = ['overview', 'pending', 'workers', 'categories'];

export const AdminSidebar: React.FC<AdminSidebarProps> = ({
  activeSection,
  onSelectSection,
  pendingCount,
  managedCount,
  activeCategoryCount,
  totalCategoryCount,
  adminEmail,
  signingOut,
  onSignOut,
  isDesktop,
}) => {
  const renderBadge = (section: AdminNavSection, isActive: boolean) => {
    if (section === 'pending') {
      if (pendingCount <= 0) return null;
      return (
        <View style={styles.pendingPill}>
          <Text style={styles.pendingPillText}>{pendingCount}</Text>
        </View>
      );
    }

    if (section === 'workers') {
      return (
        <View style={[styles.countChip, isActive && styles.countChipActive]}>
          <Text style={[styles.countChipText, isActive && styles.countChipTextActive]}>
            {managedCount}
          </Text>
        </View>
      );
    }

    if (section === 'categories') {
      return (
        <View style={[styles.countChip, isActive && styles.countChipActive]}>
          <Text style={[styles.countChipText, isActive && styles.countChipTextActive]}>
            {activeCategoryCount}/{totalCategoryCount}
          </Text>
        </View>
      );
    }

    return null;
  };

  if (!isDesktop) {
    return (
      <View style={styles.narrowWrapper}>
        <View style={styles.narrowBrandBar}>
          <View style={styles.brandRow}>
            <View style={styles.brandIconBox}>
              <Ionicons name="shield-checkmark" size={18} color={Colors.textInverse} />
            </View>
            <View>
              <Text style={styles.brandTitle}>FixMo Admin</Text>
              <Text style={styles.brandSubtitle}>Barangay Tinago</Text>
            </View>
          </View>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Sign Out"
            disabled={signingOut}
            onPress={onSignOut}
            style={({ pressed }) => [
              styles.narrowSignOutBtn,
              pressed && { opacity: 0.8 },
            ]}
          >
            <Ionicons name="log-out-outline" size={15} color={Colors.textInverse} />
            <Text style={styles.narrowSignOutText}>
              {signingOut ? 'Signing Out...' : 'Sign Out'}
            </Text>
          </Pressable>
        </View>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.narrowNavScroll}
        >
          {NAV_ORDER.map((section) => {
            const meta = ADMIN_NAV_META[section];
            const isActive = activeSection === section;

            return (
              <Pressable
                key={section}
                accessibilityRole="button"
                accessibilityState={{ selected: isActive }}
                onPress={() => onSelectSection(section)}
                style={({ pressed }) => [
                  styles.narrowNavPill,
                  isActive && styles.narrowNavPillActive,
                  pressed && !isActive && styles.narrowNavPillPressed,
                ]}
              >
                <Ionicons
                  name={meta.icon}
                  size={16}
                  color={isActive ? Colors.textInverse : Colors.heroTextMuted}
                />
                <Text
                  style={[
                    styles.narrowNavText,
                    isActive && styles.narrowNavTextActive,
                  ]}
                >
                  {meta.navLabel}
                </Text>
                {renderBadge(section, isActive)}
              </Pressable>
            );
          })}
        </ScrollView>
      </View>
    );
  }

  return (
    <View style={styles.sidebar}>
      {/* Brand Lockup */}
      <View style={styles.brandSection}>
        <View style={styles.brandRow}>
          <View style={styles.brandIconBox}>
            <Ionicons name="shield-checkmark" size={20} color={Colors.textInverse} />
          </View>
          <View style={styles.brandTextWrap}>
            <Text style={styles.brandTitle}>FixMo Admin</Text>
            <Text style={styles.brandSubtitle}>Barangay Tinago</Text>
          </View>
        </View>
      </View>

      {/* Navigation Section */}
      <View style={styles.navSection}>
        <Text style={styles.navSectionLabel}>ADMINISTRATION</Text>
        <View style={styles.navList}>
          {NAV_ORDER.map((section) => {
            const meta = ADMIN_NAV_META[section];
            const isActive = activeSection === section;

            return (
              <Pressable
                key={section}
                accessibilityRole="button"
                accessibilityState={{ selected: isActive }}
                onPress={() => onSelectSection(section)}
                style={({ pressed }) => [
                  styles.navItem,
                  isActive && styles.navItemActive,
                  pressed && !isActive && styles.navItemPressed,
                ]}
              >
                {isActive ? <View style={styles.activeAccentBar} /> : null}
                <Ionicons
                  name={meta.icon}
                  size={18}
                  color={isActive ? Colors.textInverse : Colors.heroTextMuted}
                />
                <Text
                  style={[styles.navItemLabel, isActive && styles.navItemLabelActive]}
                  numberOfLines={1}
                >
                  {meta.navLabel}
                </Text>
                {renderBadge(section, isActive)}
              </Pressable>
            );
          })}
        </View>
      </View>

      {/* Bottom Admin Account Card */}
      <View style={styles.accountFooter}>
        <View style={styles.accountCard}>
          <View style={styles.accountRow}>
            <View style={styles.accountAvatar}>
              <Ionicons name="person-outline" size={16} color={Colors.textInverse} />
            </View>
            <View style={styles.accountMeta}>
              <Text style={styles.accountRole}>Administrator</Text>
              <Text style={styles.accountEmail} numberOfLines={1}>
                {adminEmail || 'Barangay Tinago Admin'}
              </Text>
            </View>
          </View>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Sign Out"
            disabled={signingOut}
            onPress={onSignOut}
            style={({ pressed }) => [
              styles.signOutBtn,
              pressed && styles.signOutBtnPressed,
            ]}
          >
            <Ionicons name="log-out-outline" size={15} color={Colors.heroTextSubtle} />
            <Text style={styles.signOutText}>
              {signingOut ? 'Signing Out...' : 'Sign Out'}
            </Text>
          </Pressable>
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  sidebar: {
    width: 248,
    backgroundColor: Colors.heroNavy,
    borderRightWidth: 1,
    borderRightColor: Colors.heroBorder,
    justifyContent: 'space-between',
    paddingVertical: Spacing.xl,
  },
  brandSection: {
    paddingHorizontal: Spacing.lg,
    paddingBottom: Spacing.xl,
    borderBottomWidth: 1,
    borderBottomColor: Colors.heroBorder,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
  },
  brandIconBox: {
    width: 38,
    height: 38,
    borderRadius: BorderRadius.md,
    backgroundColor: Colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandTextWrap: {
    flex: 1,
  },
  brandTitle: {
    fontSize: Typography.sizes.md,
    fontWeight: Typography.weights.bold,
    color: Colors.textInverse,
    letterSpacing: -0.2,
  },
  brandSubtitle: {
    fontSize: Typography.sizes.xs,
    color: Colors.heroTextMuted,
    marginTop: 1,
  },
  navSection: {
    flex: 1,
    paddingTop: Spacing.lg,
    paddingHorizontal: Spacing.sm,
  },
  navSectionLabel: {
    fontSize: 10,
    fontWeight: Typography.weights.bold,
    color: Colors.heroTextMuted,
    letterSpacing: 0.9,
    paddingHorizontal: Spacing.md,
    marginBottom: Spacing.sm,
  },
  navList: {
    gap: Spacing.xs,
  },
  navItem: {
    position: 'relative',
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm + 2,
    paddingVertical: 11,
    paddingHorizontal: Spacing.md,
    borderRadius: BorderRadius.md,
    overflow: 'hidden',
  },
  navItemActive: {
    backgroundColor: Colors.heroSlate,
  },
  navItemPressed: {
    backgroundColor: Colors.heroSurface,
  },
  activeAccentBar: {
    position: 'absolute',
    left: 0,
    top: 6,
    bottom: 6,
    width: 3,
    borderTopRightRadius: 3,
    borderBottomRightRadius: 3,
    backgroundColor: Colors.accent,
  },
  navItemLabel: {
    flex: 1,
    fontSize: Typography.sizes.sm,
    fontWeight: Typography.weights.medium,
    color: Colors.heroTextSubtle,
  },
  navItemLabelActive: {
    color: Colors.textInverse,
    fontWeight: Typography.weights.semibold,
  },
  pendingPill: {
    minWidth: 22,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: BorderRadius.full,
    backgroundColor: Colors.warning,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pendingPillText: {
    fontSize: Typography.sizes.xxs,
    fontWeight: Typography.weights.bold,
    color: Colors.heroNavy,
    fontVariant: ['tabular-nums'],
  },
  countChip: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: BorderRadius.full,
    backgroundColor: Colors.heroSurface,
    borderWidth: 1,
    borderColor: Colors.heroBorder,
  },
  countChipActive: {
    backgroundColor: Colors.heroSurfaceHover,
  },
  countChipText: {
    fontSize: Typography.sizes.xxs,
    fontWeight: Typography.weights.semibold,
    color: Colors.heroTextMuted,
    fontVariant: ['tabular-nums'],
  },
  countChipTextActive: {
    color: Colors.textInverse,
  },
  accountFooter: {
    paddingHorizontal: Spacing.md,
    paddingTop: Spacing.md,
    borderTopWidth: 1,
    borderTopColor: Colors.heroBorder,
  },
  accountCard: {
    backgroundColor: Colors.heroIndigo,
    borderWidth: 1,
    borderColor: Colors.heroBorder,
    borderRadius: BorderRadius.lg,
    padding: Spacing.md,
    gap: Spacing.md,
  },
  accountRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  accountAvatar: {
    width: 32,
    height: 32,
    borderRadius: BorderRadius.full,
    backgroundColor: Colors.heroSlate,
    borderWidth: 1,
    borderColor: Colors.heroBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  accountMeta: {
    flex: 1,
  },
  accountRole: {
    fontSize: Typography.sizes.xs,
    fontWeight: Typography.weights.semibold,
    color: Colors.textInverse,
  },
  accountEmail: {
    fontSize: Typography.sizes.xxs,
    color: Colors.heroTextMuted,
    marginTop: 1,
  },
  signOutBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 8,
    borderRadius: BorderRadius.md,
    backgroundColor: Colors.heroSurface,
    borderWidth: 1,
    borderColor: Colors.heroBorder,
  },
  signOutBtnPressed: {
    backgroundColor: Colors.heroSurfaceHover,
  },
  signOutText: {
    fontSize: Typography.sizes.xs,
    fontWeight: Typography.weights.semibold,
    color: Colors.heroTextSubtle,
  },
  // Narrow (<1024px) header + horizontal nav bar
  narrowWrapper: {
    backgroundColor: Colors.heroNavy,
    borderBottomWidth: 1,
    borderBottomColor: Colors.heroBorder,
  },
  narrowBrandBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
  },
  narrowSignOutBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: Spacing.md,
    paddingVertical: 7,
    borderRadius: BorderRadius.full,
    backgroundColor: Colors.heroSurface,
    borderWidth: 1,
    borderColor: Colors.heroBorder,
  },
  narrowSignOutText: {
    fontSize: Typography.sizes.xs,
    fontWeight: Typography.weights.semibold,
    color: Colors.textInverse,
  },
  narrowNavScroll: {
    paddingHorizontal: Spacing.lg,
    paddingBottom: Spacing.md,
    gap: Spacing.sm,
  },
  narrowNavPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: Spacing.md,
    paddingVertical: 8,
    borderRadius: BorderRadius.full,
    backgroundColor: Colors.heroIndigo,
    borderWidth: 1,
    borderColor: Colors.heroBorder,
  },
  narrowNavPillActive: {
    backgroundColor: Colors.accent,
    borderColor: Colors.accent,
  },
  narrowNavPillPressed: {
    backgroundColor: Colors.heroSlate,
  },
  narrowNavText: {
    fontSize: Typography.sizes.xs,
    fontWeight: Typography.weights.semibold,
    color: Colors.heroTextSubtle,
  },
  narrowNavTextActive: {
    color: Colors.textInverse,
  },
});
