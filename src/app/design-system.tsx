import React, { useState } from 'react';
import { useRouter } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import {
  AnimatedProgressBar,
  AtmosphericHeader,
  Avatar,
  Button,
  Card,
  ConfirmBottomSheet,
  Divider,
  EmptyState,
  ErrorMessage,
  FormBottomSheet,
  Header,
  ImageLightboxModal,
  ListItem,
  LoadingIndicator,
  NotificationCenterSheet,
  PulseBeacon,
  RatingPromptCard,
  ScalePressable,
  ScreenContainer,
  SecondaryButton,
  SectionHeader,
  SegmentedControl,
  SkeletonCard,
  StaggerReveal,
  StatusBadge,
  TextInput,
  ToastBanner,
} from '@/components';
import {
  BorderRadius,
  Colors,
  Layout,
  Shadows,
  Spacing,
  Typography,
  WorkerTheme,
} from '@/constants/theme';
import { AppNotification, WorkerReview } from '@/types';

const COLOR_SWATCHES = [
  { name: 'Canvas', token: 'background', hex: Colors.background, role: 'Screen background' },
  { name: 'Surface', token: 'surface', hex: Colors.surface, role: 'Cards & sheets' },
  { name: 'Hero Dark', token: 'heroDark', hex: Colors.heroDark, role: 'High-contrast hero' },
  { name: 'Primary Ink', token: 'textPrimary', hex: Colors.textPrimary, role: 'Headings (17.7:1)' },
  { name: 'Secondary Ink', token: 'textSecondary', hex: Colors.textSecondary, role: 'Body & labels (7.5:1)' },
  { name: 'Civic Cobalt', token: 'accent', hex: Colors.accent, role: 'Primary CTA (5.17:1)' },
  { name: 'Success', token: 'success', hex: Colors.success, role: 'Verified / Completed' },
  { name: 'Warning', token: 'warning', hex: Colors.warning, role: 'Pending / Rating' },
  { name: 'Error', token: 'error', hex: Colors.error, role: 'Destructive / Cancel' },
];

const DEMO_NOTIFICATIONS: AppNotification[] = [
  {
    id: 'demo-1',
    user_id: 'demo-user',
    type: 'request_status',
    title: 'Worker On the Way',
    body: 'Juan Dela Cruz is heading to Purok 2, Barangay Tinago (~4 min away).',
    request_id: null,
    read_at: null,
    created_at: new Date(Date.now() - 4 * 60000).toISOString(),
  },
  {
    id: 'demo-2',
    user_id: 'demo-user',
    type: 'verification_update',
    title: 'Barangay Clearance Approved',
    body: 'Your worker profile is now verified for Barangay Tinago dispatch.',
    request_id: null,
    read_at: new Date(Date.now() - 3600000).toISOString(),
    created_at: new Date(Date.now() - 3600000).toISOString(),
  },
];

const DEMO_REVIEW: WorkerReview = {
  id: 'demo-review-1',
  request_id: 'demo-req-1',
  worker_id: 'demo-worker-1',
  seeker_id: 'demo-seeker-1',
  rating: 5,
  tags: ['Punctual', 'Clean Work', 'Fair Pricing'],
  comment: 'Fixed the kitchen sink leak cleanly in under 30 minutes.',
  created_at: new Date().toISOString(),
};

const DEMO_LIGHTBOX_URI =
  'https://images.unsplash.com/photo-1581578731548-c64695cc6952?w=800&q=80';

export default function DesignSystemGalleryScreen() {
  const router = useRouter();

  // Local-only interactive demo states (never touches Supabase)
  const [segment, setSegment] = useState<'active' | 'completed' | 'closed'>('active');
  const [buttonLoading, setButtonLoading] = useState(false);
  const [inputDefault, setInputDefault] = useState('');
  const [inputSubtle, setInputSubtle] = useState('Purok 2, near Tinago Elem. School');
  const [passwordText, setPasswordText] = useState('');
  const [notesText, setNotesText] = useState('');
  const [hasInputError, setHasInputError] = useState(false);

  // Interactive Overlay demo states
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [formSheetOpen, setFormSheetOpen] = useState(false);
  const [formSheetName, setFormSheetName] = useState('Maria Santos');
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [demoNotifications, setDemoNotifications] = useState<AppNotification[]>(DEMO_NOTIFICATIONS);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [showErrorBanner, setShowErrorBanner] = useState(true);
  const [demoProgress, setDemoProgress] = useState(0.75);
  const [staggerKey, setStaggerKey] = useState(0);

  const triggerLoading = () => {
    setButtonLoading(true);
    setTimeout(() => setButtonLoading(false), 1200);
  };

  return (
    <ScreenContainer scrollable padding={false}>
      <Header
        title="FixMo Design System"
        subtitle="V3.5 Dual-Persona Bento & Dispatch Gallery (__DEV__)"
        onBack={() => router.back()}
        backButtonStyle="circle"
        showBorder
        rightAction={<StatusBadge label="V3.5" status="accent" size="sm" />}
      />

      <View style={styles.body}>
        {/* 0. V3 Expressive Atmospheric & Motion Primitives */}
        <View style={styles.section}>
          <SectionHeader
            title="0. V3 Atmospheric & Motion Primitives"
            subtitle="AtmosphericHeader, PulseBeacon, AnimatedProgressBar, ScalePressable, StaggerReveal"
          />
          <View style={styles.v3HeaderPreviewWrap}>
            <AtmosphericHeader
              tone="navy"
              includeTopInset={false}
              eyebrow={
                <View style={styles.v3EyebrowPill}>
                  <PulseBeacon tone="success" size={7} />
                  <Text style={styles.v3EyebrowText}>Barangay Tinago, Cebu • Live</Text>
                </View>
              }
              title="Kumusta, Maria"
              subtitle="4 verified workers nearby ready to help"
              rightAction={<Avatar name="Maria Santos" size="md" isVerified />}
              overlapSlot={
                <ScalePressable
                  haptic="selection"
                  onPress={() => setToastMsg('Overlapping Search Bridge tapped')}
                  contentStyle={styles.v3SearchBridge}
                >
                  <Ionicons name="search-outline" size={18} color={Colors.accent} />
                  <Text style={styles.v3SearchBridgeText}>
                    Search plumbing, electrical, carpentry...
                  </Text>
                </ScalePressable>
              }
            />
          </View>

          <Card variant="grouped" padding="lg">
            <View style={styles.v3DemoRow}>
              <View style={styles.v3BeaconItem}>
                <PulseBeacon tone="success" size={8} />
                <Text style={styles.v3BeaconLabel}>Online</Text>
              </View>
              <View style={styles.v3BeaconItem}>
                <PulseBeacon tone="accent" size={8} />
                <Text style={styles.v3BeaconLabel}>Active</Text>
              </View>
              <View style={styles.v3BeaconItem}>
                <PulseBeacon tone="warning" size={8} />
                <Text style={styles.v3BeaconLabel}>Pending</Text>
              </View>
              <View style={styles.v3BeaconItem}>
                <PulseBeacon tone="error" size={8} active={false} />
                <Text style={styles.v3BeaconLabel}>Static</Text>
              </View>
            </View>

            <Divider spacing={Spacing.md} />

            <View style={styles.v3ProgressHeader}>
              <Text style={styles.cardSampleTitle}>4-Doc Verification Progress</Text>
              <Text style={styles.v3ProgressPct}>{Math.round(demoProgress * 100)}%</Text>
            </View>
            <AnimatedProgressBar
              progress={demoProgress}
              height={8}
              fillColor={demoProgress >= 1 ? Colors.success : Colors.accent}
              style={{ marginTop: Spacing.xs }}
            />
            <View style={[styles.inlineRow, { marginTop: Spacing.sm }]}>
              <View style={styles.flexOne}>
                <Button
                  title="25%"
                  size="sm"
                  variant="outline"
                  fullWidth
                  onPress={() => setDemoProgress(0.25)}
                />
              </View>
              <View style={styles.flexOne}>
                <Button
                  title="75%"
                  size="sm"
                  variant="outline"
                  fullWidth
                  onPress={() => setDemoProgress(0.75)}
                />
              </View>
              <View style={styles.flexOne}>
                <Button
                  title="100%"
                  size="sm"
                  variant="outline"
                  fullWidth
                  onPress={() => setDemoProgress(1)}
                />
              </View>
            </View>

            <Divider spacing={Spacing.md} />

            <View style={styles.v3ProgressHeader}>
              <Text style={styles.cardSampleTitle}>StaggerReveal + ScalePressable</Text>
              <Button
                title="Replay"
                size="sm"
                variant="ghost"
                onPress={() => setStaggerKey((k) => k + 1)}
              />
            </View>
            <View key={staggerKey} style={styles.v3BentoRow}>
              {[
                { label: 'Plumbing', bg: Colors.categoryPlumbingBg, border: Colors.categoryPlumbingBorder, color: Colors.categoryPlumbingText, icon: 'water-outline' as const },
                { label: 'Electrical', bg: Colors.categoryElectricalBg, border: Colors.categoryElectricalBorder, color: Colors.categoryElectricalText, icon: 'flash-outline' as const },
              ].map((tile, idx) => (
                <StaggerReveal key={tile.label} index={idx} style={styles.flexOne}>
                  <ScalePressable
                    haptic="selection"
                    onPress={() => setToastMsg(`${tile.label} bento tapped`)}
                    contentStyle={[
                      styles.v3BentoTile,
                      { backgroundColor: tile.bg, borderColor: tile.border },
                    ]}
                  >
                    <Ionicons name={tile.icon} size={20} color={tile.color} />
                    <Text style={[styles.v3BentoTileTitle, { color: tile.color }]}>
                      {tile.label}
                    </Text>
                  </ScalePressable>
                </StaggerReveal>
              ))}
            </View>
          </Card>

          {/* V3.5 WorkerTheme + Carbon Header + DraggableMapSheet Notes */}
          <View style={styles.v35Wrap}>
            <View style={styles.v3HeaderPreviewWrap}>
              <AtmosphericHeader
                tone="carbon"
                includeTopInset={false}
                eyebrow={
                  <View style={styles.v35CarbonEyebrow}>
                    <PulseBeacon tone="success" size={7} />
                    <Text style={styles.v35CarbonEyebrowText}>ONLINE · FIELD DISPATCH</Text>
                  </View>
                }
                title="Worker Console (Carbon)"
                subtitle="Distinct Carbon-Emerald tokens via WorkerTheme"
              />
            </View>

            <Card variant="grouped" padding="lg">
              <Text style={styles.cardSampleTitle}>WorkerTheme & DraggableMapSheet (V3.5)</Text>
              <Text style={[styles.cardSampleBody, { marginTop: 4 }]}>
                Worker screens use WorkerTheme (Carbon #0B1220 header, #0F172A dock, #059669 /
                #34D399 emerald accents, #D97706 lead accents, 14px workbench cards).
              </Text>
              <View style={styles.v35SwatchRow}>
                {[
                  { label: 'Header', hex: WorkerTheme.headerBg },
                  { label: 'Dock', hex: WorkerTheme.dockBg },
                  { label: 'Emerald', hex: WorkerTheme.accentBright },
                  { label: 'Lead', hex: WorkerTheme.leadAccent },
                ].map((item) => (
                  <View key={item.label} style={styles.v35SwatchChip}>
                    <View style={[styles.v35SwatchDot, { backgroundColor: item.hex }]} />
                    <Text style={styles.v35SwatchLabel}>{item.label}</Text>
                  </View>
                ))}
              </View>
              <Divider spacing={Spacing.md} />
              <Text style={styles.cardSampleTitle}>DraggableMapSheet (3-Detent)</Text>
              <Text style={[styles.cardSampleBody, { marginTop: 4 }]}>
                Non-modal undimmed sheet over full-bleed mapContent. Detents: collapsed (132px +
                inset, ~85% map), mid (52%), expanded (84%). Supports PanResponder fling + 1-tap
                Full Map / Show Details pill and variant=&apos;seeker&apos; | &apos;worker&apos;.
              </Text>
            </Card>
          </View>
        </View>

        {/* 1. Design Tokens & Color Palettes */}
        <View style={styles.section}>
          <SectionHeader
            title="1. Color Tokens & WCAG Roles"
            subtitle="Direction A — Civic Precision semantic palette"
          />
          <View style={styles.swatchGrid}>
            {COLOR_SWATCHES.map((s) => (
              <View key={s.token} style={styles.swatchCard}>
                <View style={[styles.swatchFill, { backgroundColor: s.hex }]} />
                <Text style={styles.swatchName} numberOfLines={1}>
                  {s.name}
                </Text>
                <Text style={styles.swatchHex}>{s.hex}</Text>
                <Text style={styles.swatchRole} numberOfLines={1}>
                  {s.role}
                </Text>
              </View>
            ))}
          </View>
        </View>

        {/* 2. Typography & Tabular Numerals */}
        <View style={styles.section}>
          <SectionHeader
            title="2. Typography & Tabular Numerals"
            subtitle="Native system fonts with tabular-nums on live metrics"
          />
          <Card variant="grouped" padding="lg">
            <Text style={styles.typeDisplay}>Display 28 / 34 Bold</Text>
            <Text style={styles.typeTitle}>Title 20 / 26 Bold</Text>
            <Text style={styles.typeBody}>Body 14 / 20 Regular — Clear neighborly copy.</Text>
            <Text style={styles.typeCaption}>Caption 12 / 16 Medium — Metadata & timestamps</Text>
            <Divider spacing={Spacing.md} />
            <View style={styles.tabularRow}>
              <View style={styles.tabularItem}>
                <Text style={styles.tabularNum}>4.9</Text>
                <Text style={styles.tabularLabel}>Rating</Text>
              </View>
              <View style={styles.tabularItem}>
                <Text style={styles.tabularNum}>120m</Text>
                <Text style={styles.tabularLabel}>Distance</Text>
              </View>
              <View style={styles.tabularItem}>
                <Text style={styles.tabularNum}>04:15</Text>
                <Text style={styles.tabularLabel}>Live ETA</Text>
              </View>
            </View>
          </Card>
        </View>

        {/* 3. Spacing & Continuous Geometry */}
        <View style={styles.section}>
          <SectionHeader
            title="3. Spacing & Continuous Geometry"
            subtitle="4pt/8pt scale + iOS borderCurve: 'continuous'"
          />
          <Card variant="grouped" padding="lg">
            <View style={styles.radiusRow}>
              <View style={[styles.radiusSample, { borderRadius: BorderRadius.md }]}>
                <Text style={styles.radiusLabel}>md (10)</Text>
              </View>
              <View style={[styles.radiusSample, { borderRadius: BorderRadius.lg }]}>
                <Text style={styles.radiusLabel}>lg (14)</Text>
              </View>
              <View style={[styles.radiusSample, { borderRadius: BorderRadius.xl }]}>
                <Text style={styles.radiusLabel}>xl (18)</Text>
              </View>
              <View style={[styles.radiusSample, { borderRadius: BorderRadius.sheet }]}>
                <Text style={styles.radiusLabel}>sheet (24)</Text>
              </View>
            </View>
          </Card>
        </View>

        {/* 4. Navigation */}
        <View style={styles.section}>
          <SectionHeader
            title="4. Navigation Primitives"
            subtitle="Header, SegmentedControl, and Floating Pill Tab Bar"
          />
          <View style={styles.stackGap}>
            <Card variant="grouped" padding="none">
              <Header
                title="Circle Back Header"
                subtitle="Standardized chevron-back"
                backButtonStyle="circle"
                onBack={() => setToastMsg('Back pressed (demo)')}
                rightAction={<StatusBadge label="Live" status="success" size="sm" showDot />}
              />
            </Card>

            <SegmentedControl
              options={[
                { key: 'active', label: 'Active', count: 2 },
                { key: 'completed', label: 'Completed', count: 5 },
                { key: 'closed', label: 'Closed' },
              ]}
              value={segment}
              onChange={setSegment}
            />

            {/* Floating Tab Bar Preview */}
            <View style={styles.tabPreviewPill}>
              <View style={styles.tabPreviewItem}>
                <View style={[styles.tabPreviewIconPill, styles.tabPreviewIconPillActive]}>
                  <Ionicons name="home" size={18} color={Colors.accent} />
                </View>
                <Text style={styles.tabPreviewLabelActive}>Home</Text>
              </View>
              <View style={styles.tabPreviewItem}>
                <View style={styles.tabPreviewIconPill}>
                  <Ionicons name="receipt-outline" size={18} color={Colors.textSecondary} />
                </View>
                <Text style={styles.tabPreviewLabel}>Requests</Text>
              </View>
              <View style={styles.tabPreviewFab}>
                <Ionicons name="camera" size={20} color={Colors.textInverse} />
              </View>
              <View style={styles.tabPreviewItem}>
                <View style={styles.tabPreviewIconPill}>
                  <Ionicons name="chatbubble-ellipses-outline" size={18} color={Colors.textSecondary} />
                </View>
                <Text style={styles.tabPreviewLabel}>Messages</Text>
              </View>
              <View style={styles.tabPreviewItem}>
                <View style={styles.tabPreviewIconPill}>
                  <Ionicons name="person-outline" size={18} color={Colors.textSecondary} />
                </View>
                <Text style={styles.tabPreviewLabel}>Profile</Text>
              </View>
            </View>
          </View>
        </View>

        {/* 5. Buttons */}
        <View style={styles.section}>
          <SectionHeader
            title="5. Buttons"
            subtitle="Variants, sizes (36 / 44 / 50), shapes, and loading/disabled"
          />
          <View style={styles.stackGap}>
            <Button
              title="Primary Action (Tap for Loading)"
              onPress={triggerLoading}
              loading={buttonLoading}
              fullWidth
              leftIcon={<Ionicons name="camera-outline" size={18} color={Colors.textInverse} />}
            />
            <Button
              title="Pill Primary CTA"
              shape="pill"
              size="lg"
              fullWidth
              onPress={() => setToastMsg('Pill CTA tapped')}
            />
            <SecondaryButton
              title="Secondary Action"
              fullWidth
              onPress={() => setToastMsg('Secondary tapped')}
            />
            <Button
              title="Outline Action"
              variant="outline"
              fullWidth
              onPress={() => setToastMsg('Outline tapped')}
            />
            <View style={styles.inlineRow}>
              <View style={styles.flexOne}>
                <Button title="Small (36px)" size="sm" fullWidth onPress={() => {}} />
              </View>
              <View style={styles.flexOne}>
                <Button title="Danger" variant="danger" size="sm" fullWidth onPress={() => {}} />
              </View>
              <View style={styles.flexOne}>
                <Button title="Disabled" disabled size="sm" fullWidth onPress={() => {}} />
              </View>
            </View>
          </View>
        </View>

        {/* 6. Inputs & Forms */}
        <View style={styles.section}>
          <SectionHeader
            title="6. Inputs & Forms"
            subtitle="Default white surface vs subtle #F4F7FB sheet surface"
          />
          <Card variant="grouped" padding="lg">
            <TextInput
              label="Default Surface Input"
              placeholder="e.g. Leaking pipe under kitchen sink"
              value={inputDefault}
              onChangeText={setInputDefault}
              leftIcon={<Ionicons name="search-outline" size={18} color={Colors.textSecondary} />}
              helperText="Standard white input used on canvas backgrounds"
              required
            />
            <TextInput
              label="Subtle Surface Input (Inside White Sheets)"
              surface="subtle"
              placeholder="Barangay Tinago address"
              value={inputSubtle}
              onChangeText={setInputSubtle}
              leftIcon={<Ionicons name="location-outline" size={18} color={Colors.accent} />}
            />
            <TextInput
              label="Password Field"
              placeholder="Enter password"
              value={passwordText}
              onChangeText={setPasswordText}
              isPassword
              leftIcon={<Ionicons name="lock-closed-outline" size={18} color={Colors.textSecondary} />}
            />
            <TextInput
              label="Validation State"
              value={hasInputError ? '09123' : '0917 123 4567'}
              errorText={hasInputError ? 'Enter a valid 11-digit PH mobile number' : undefined}
              rightIcon={
                <Button
                  title={hasInputError ? 'Clear' : 'Test Error'}
                  variant="ghost"
                  size="sm"
                  onPress={() => setHasInputError((prev) => !prev)}
                />
              }
            />
            <TextInput
              label="Multiline Notes"
              surface="subtle"
              placeholder="Describe landmarks or repair details..."
              value={notesText}
              onChangeText={setNotesText}
              multiline
              containerStyle={{ marginBottom: 0 }}
            />
          </Card>
        </View>

        {/* 7. Cards, Dividers & List Items */}
        <View style={styles.section}>
          <SectionHeader
            title="7. Cards, Dividers & List Items"
            subtitle="Flat grouped rows over card soup"
          />
          <View style={styles.stackGap}>
            <Card variant="grouped" padding="none">
              <ListItem
                leftIcon="person-outline"
                tone="accent"
                title="Personal Information"
                subtitle="Maria Santos • 0917 123 4567"
                showChevron
                onPress={() => setFormSheetOpen(true)}
              />
              <ListItem
                leftIcon="shield-checkmark-outline"
                tone="success"
                title="Barangay Clearance"
                value="Verified"
                showChevron
                onPress={() => setToastMsg('Clearance status: Verified')}
              />
              <ListItem
                leftIcon="log-out-outline"
                title="Destructive Row"
                destructive
                isLast
                onPress={() => setConfirmOpen(true)}
              />
            </Card>

            <Card variant="elevated" padding="md">
              <Text style={styles.cardSampleTitle}>Elevated Card</Text>
              <Divider spacing={Spacing.sm} />
              <Text style={styles.cardSampleBody}>
                Uses 1px border hairline + soft elevation shadow for crisp Android/iOS parity.
              </Text>
            </Card>
          </View>
        </View>

        {/* 8. Badges & Avatars */}
        <View style={styles.section}>
          <SectionHeader
            title="8. Badges & Avatars"
            subtitle="Semantic status pills + circle/rounded avatars (xs–xl)"
          />
          <Card variant="grouped" padding="lg">
            <View style={styles.badgeWrap}>
              <StatusBadge label="Verified" status="success" size="sm" showDot />
              <StatusBadge label="Pending" status="warning" size="sm" showDot />
              <StatusBadge label="Cancelled" status="error" size="sm" showDot />
              <StatusBadge label="In Service" status="accent" size="sm" />
              <StatusBadge label="Closed" status="neutral" size="sm" />
            </View>
            <Divider spacing={Spacing.md} />
            <View style={styles.avatarRow}>
              <Avatar name="Juan Dela Cruz" size="xl" isVerified />
              <Avatar name="Maria Santos" size="lg" shape="rounded" isVerified />
              <Avatar name="Pedro Reyes" size="md" />
              <Avatar name="Ana Lim" size="sm" />
              <Avatar name="Carlo Tan" size="xs" />
            </View>
          </Card>
        </View>

        {/* 9. Interactive Overlays */}
        <View style={styles.section}>
          <SectionHeader
            title="9. Interactive Overlays"
            subtitle="Local-state demos (swipeable sheets, lightbox, toast)"
          />
          <Card variant="grouped" padding="none">
            <ListItem
              leftIcon="alert-circle-outline"
              tone="danger"
              title="Open ConfirmBottomSheet"
              subtitle="Swipeable confirmation with haptics"
              showChevron
              onPress={() => setConfirmOpen(true)}
            />
            <ListItem
              leftIcon="create-outline"
              tone="accent"
              title="Open FormBottomSheet"
              subtitle="Keyboard-aware multi-field form sheet"
              showChevron
              onPress={() => setFormSheetOpen(true)}
            />
            <ListItem
              leftIcon="image-outline"
              title="Open ImageLightboxModal"
              subtitle="Inset-safe full-screen photo preview"
              showChevron
              onPress={() => setLightboxOpen(true)}
            />
            <ListItem
              leftIcon="notifications-outline"
              tone="warning"
              title="Open NotificationCenterSheet"
              subtitle="Swipe-to-dismiss notification feed"
              showChevron
              onPress={() => setNotifOpen(true)}
            />
            <ListItem
              leftIcon="checkmark-circle-outline"
              tone="success"
              title="Trigger ToastBanner"
              subtitle="Floating top confirmation pill"
              showChevron
              isLast
              onPress={() => setToastMsg('Saved cleanly with Direction A tokens')}
            />
          </Card>
        </View>

        {/* 10. Feedback & States */}
        <View style={styles.section}>
          <SectionHeader
            title="10. Feedback & States"
            subtitle="Error, loading, skeleton, empty states, and submitted rating"
          />
          <View style={styles.stackGap}>
            {showErrorBanner ? (
              <ErrorMessage
                title="Camera Permission Needed"
                message="Allow camera access to run AI damage scans."
                retryText="Dismiss Demo"
                onRetry={() => setShowErrorBanner(false)}
              />
            ) : null}

            <Card variant="grouped" padding="md">
              <LoadingIndicator message="Analyzing photo with Gemini Vision..." />
            </Card>

            <SkeletonCard lines={3} />

            <Card variant="grouped" padding="none">
              <EmptyState
                compact
                iconName="construct-outline"
                title="Compact Empty State"
                description="Unboxed inline state for dashboard and list sections."
                actionText="Refresh"
                onActionPress={() => setToastMsg('Refreshed demo list')}
              />
            </Card>

            <RatingPromptCard
              requestId="demo-req-1"
              workerId="demo-worker-1"
              workerName="Juan Dela Cruz"
              existingReview={DEMO_REVIEW}
              onSubmitted={() => {}}
            />
          </View>
        </View>
      </View>

      {/* Safe Local-State Overlay Demos */}
      <ConfirmBottomSheet
        visible={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        title="Cancel Demo Request?"
        subtitle="Swipe down or tap below to test ConfirmBottomSheet motion and haptics."
        iconName="close-circle-outline"
        iconTone="error"
        cancelLabel="Keep"
        confirmLabel="Confirm"
        confirmVariant="danger"
        onConfirm={() => {
          setConfirmOpen(false);
          setToastMsg('Confirmed action (local demo)');
        }}
      />

      <FormBottomSheet
        visible={formSheetOpen}
        onClose={() => setFormSheetOpen(false)}
        title="Edit Demo Profile"
        subtitle="Keyboard-aware FormBottomSheet using TextInput surface='subtle'."
        primaryLabel="Save"
        onPrimaryPress={() => {
          setFormSheetOpen(false);
          setToastMsg(`Saved "${formSheetName}" (local demo)`);
        }}
        secondaryLabel="Cancel"
        onSecondaryPress={() => setFormSheetOpen(false)}
      >
        <TextInput
          label="Full Name"
          surface="subtle"
          value={formSheetName}
          onChangeText={setFormSheetName}
          containerStyle={{ marginBottom: 0 }}
        />
      </FormBottomSheet>

      <ImageLightboxModal
        visible={lightboxOpen}
        uri={DEMO_LIGHTBOX_URI}
        title="Diagnostic Photo Preview"
        onClose={() => setLightboxOpen(false)}
      />

      <NotificationCenterSheet
        visible={notifOpen}
        onClose={() => setNotifOpen(false)}
        notifications={demoNotifications}
        onMarkAllRead={() =>
          setDemoNotifications((prev) =>
            prev.map((n) => ({ ...n, read_at: n.read_at || new Date().toISOString() }))
          )
        }
        onPressNotification={(item) => {
          setNotifOpen(false);
          setToastMsg(`Opened "${item.title}"`);
        }}
      />

      <ToastBanner message={toastMsg} tone="success" onHide={() => setToastMsg(null)} />
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  body: {
    padding: Spacing.lg,
    paddingBottom: Spacing.huge,
    gap: Spacing.xxl,
  },
  section: {
    gap: Spacing.xs,
  },
  stackGap: {
    gap: Spacing.sm,
  },
  inlineRow: {
    flexDirection: 'row',
    gap: Spacing.sm,
  },
  flexOne: {
    flex: 1,
  },
  swatchGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
  },
  swatchCard: {
    width: '31.2%',
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: BorderRadius.lg,
    borderCurve: 'continuous',
    padding: Spacing.xs + 2,
    gap: 2,
  },
  swatchFill: {
    height: 36,
    borderRadius: BorderRadius.sm + 2,
    borderWidth: 1,
    borderColor: Colors.border,
    marginBottom: 4,
  },
  swatchName: {
    fontSize: Typography.sizes.xxs,
    fontWeight: Typography.weights.bold,
    color: Colors.textPrimary,
  },
  swatchHex: {
    fontSize: 10,
    color: Colors.accent,
    fontVariant: ['tabular-nums'],
  },
  swatchRole: {
    fontSize: 10,
    color: Colors.textSecondary,
  },
  typeDisplay: {
    fontSize: Typography.sizes.display,
    lineHeight: Typography.lineHeights.display,
    fontWeight: Typography.weights.bold,
    color: Colors.textPrimary,
  },
  typeTitle: {
    fontSize: Typography.sizes.xl,
    lineHeight: Typography.lineHeights.xl,
    fontWeight: Typography.weights.bold,
    color: Colors.textPrimary,
    marginTop: 4,
  },
  typeBody: {
    fontSize: Typography.sizes.sm,
    lineHeight: Typography.lineHeights.sm,
    color: Colors.textSecondary,
    marginTop: 4,
  },
  typeCaption: {
    fontSize: Typography.sizes.xs,
    lineHeight: Typography.lineHeights.xs,
    fontWeight: Typography.weights.medium,
    color: Colors.textTertiary,
    marginTop: 4,
  },
  tabularRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
  },
  tabularItem: {
    alignItems: 'center',
  },
  tabularNum: {
    fontSize: Typography.sizes.xl,
    fontWeight: Typography.weights.bold,
    color: Colors.textPrimary,
    fontVariant: ['tabular-nums'],
  },
  tabularLabel: {
    fontSize: Typography.sizes.xxs,
    color: Colors.textSecondary,
    marginTop: 2,
  },
  radiusRow: {
    flexDirection: 'row',
    gap: Spacing.sm,
  },
  radiusSample: {
    flex: 1,
    height: 56,
    backgroundColor: Colors.accentLight,
    borderWidth: 1,
    borderColor: Colors.accentBorder,
    borderCurve: 'continuous',
    alignItems: 'center',
    justifyContent: 'center',
  },
  radiusLabel: {
    fontSize: 10,
    fontWeight: Typography.weights.bold,
    color: Colors.accent,
  },
  tabPreviewPill: {
    height: Layout.floatingTabBarHeight,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: BorderRadius.tabPill,
    borderCurve: 'continuous',
    paddingHorizontal: Spacing.sm,
    marginTop: Spacing.sm,
    ...Shadows.floating,
  },
  tabPreviewItem: {
    alignItems: 'center',
    gap: 2,
  },
  tabPreviewIconPill: {
    width: 38,
    height: 26,
    borderRadius: BorderRadius.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabPreviewIconPillActive: {
    backgroundColor: Colors.accentLight,
  },
  tabPreviewLabelActive: {
    fontSize: 10,
    fontWeight: Typography.weights.bold,
    color: Colors.accent,
  },
  tabPreviewLabel: {
    fontSize: 10,
    color: Colors.textSecondary,
  },
  tabPreviewFab: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: Colors.accent,
    borderWidth: 3,
    borderColor: Colors.background,
    marginTop: -20,
    alignItems: 'center',
    justifyContent: 'center',
    ...Shadows.floating,
  },
  cardSampleTitle: {
    fontSize: Typography.sizes.sm,
    fontWeight: Typography.weights.bold,
    color: Colors.textPrimary,
  },
  cardSampleBody: {
    fontSize: Typography.sizes.xs,
    color: Colors.textSecondary,
    lineHeight: 18,
  },
  badgeWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.xs + 2,
  },
  avatarRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
  },
  v3HeaderPreviewWrap: {
    borderRadius: BorderRadius.hero,
    overflow: 'hidden',
    paddingBottom: Spacing.sm,
  },
  v3EyebrowPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: Colors.heroSurface,
    borderWidth: 1,
    borderColor: Colors.heroBorder,
    borderRadius: BorderRadius.full,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 4,
  },
  v3EyebrowText: {
    fontSize: Typography.sizes.xxs,
    fontWeight: Typography.weights.semibold,
    color: Colors.heroTextSubtle,
  },
  v3SearchBridge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.bentoBorder,
    borderRadius: BorderRadius.xl,
    borderCurve: 'continuous',
    paddingHorizontal: Spacing.md,
    height: 48,
    ...Shadows.elevated,
  },
  v3SearchBridgeText: {
    flex: 1,
    fontSize: Typography.sizes.sm,
    color: Colors.textSecondary,
  },
  v3DemoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
  },
  v3BeaconItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  v3BeaconLabel: {
    fontSize: Typography.sizes.xs,
    fontWeight: Typography.weights.medium,
    color: Colors.textSecondary,
  },
  v3ProgressHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  v3ProgressPct: {
    fontSize: Typography.sizes.sm,
    fontWeight: Typography.weights.bold,
    color: Colors.accent,
    fontVariant: ['tabular-nums'],
  },
  v3BentoRow: {
    flexDirection: 'row',
    gap: Spacing.sm,
    marginTop: Spacing.xs,
  },
  v3BentoTile: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    padding: Spacing.md,
    borderRadius: BorderRadius.bento,
    borderCurve: 'continuous',
    borderWidth: 1,
  },
  v3BentoTileTitle: {
    fontSize: Typography.sizes.sm,
    fontWeight: Typography.weights.bold,
  },
  v35Wrap: {
    gap: Spacing.sm,
    marginTop: Spacing.xs,
  },
  v35CarbonEyebrow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: WorkerTheme.dockActiveBg,
    borderWidth: 1,
    borderColor: WorkerTheme.dockActiveBorder,
    borderRadius: WorkerTheme.radiusPill,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 4,
  },
  v35CarbonEyebrowText: {
    fontSize: 10,
    fontWeight: Typography.weights.bold,
    color: WorkerTheme.dockActiveTint,
    letterSpacing: 0.5,
  },
  v35SwatchRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.xs + 2,
    marginTop: Spacing.sm,
  },
  v35SwatchChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: WorkerTheme.surfaceSubtle,
    borderWidth: 1,
    borderColor: WorkerTheme.border,
    borderRadius: WorkerTheme.radiusPill,
    paddingHorizontal: Spacing.sm + 2,
    paddingVertical: 5,
  },
  v35SwatchDot: {
    width: 12,
    height: 12,
    borderRadius: 6,
  },
  v35SwatchLabel: {
    fontSize: Typography.sizes.xxs,
    fontWeight: Typography.weights.semibold,
    color: Colors.textPrimary,
  },
});
