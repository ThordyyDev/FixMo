import React, { useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { BorderRadius, Colors, Shadows, Spacing, Typography } from '@/constants/theme';
import { MotionScalePress } from '@/constants/motion';
import { useAuth } from '@/contexts/AuthContext';
import { validateUsername } from '@/services/profile';
import { AtmosphericHeader } from './AtmosphericHeader';
import { PulseBeacon } from './PulseBeacon';
import { ScalePressable } from './ScalePressable';
import { StaggerReveal } from './StaggerReveal';
import { TextInput } from './TextInput';

export interface AuthScreenProps {
  initialMode?: 'login' | 'register';
}

type AuthStep = 'welcome' | 'options' | 'email-login' | 'email-signup';

const WELCOME_HIGHLIGHTS: {
  icon: keyof typeof Ionicons.glyphMap;
  iconBg: string;
  iconColor: string;
  title: string;
  description: string;
}[] = [
  {
    icon: 'scan-outline',
    iconBg: 'rgba(37, 99, 235, 0.24)',
    iconColor: '#60A5FA',
    title: 'AI Damage Scan',
    description: 'Snap a photo for instant issue analysis & fair estimate',
  },
  {
    icon: 'shield-checkmark-outline',
    iconBg: 'rgba(18, 183, 106, 0.22)',
    iconColor: '#34D399',
    title: 'Barangay-Verified Workers',
    description: 'Cleared local plumbers, electricians & repair technicians',
  },
  {
    icon: 'navigate-outline',
    iconBg: 'rgba(14, 165, 233, 0.22)',
    iconColor: '#38BDF8',
    title: 'Live Map Tracking',
    description: 'Follow worker arrival and job updates across Tinago',
  },
];

export const AuthScreen: React.FC<AuthScreenProps> = ({ initialMode = 'login' }) => {
  const insets = useSafeAreaInsets();
  const { height: windowHeight } = useWindowDimensions();
  const isCompactHeight = windowHeight < 700;
  const { signIn, signUp, signInWithGoogle } = useAuth();

  const [step, setStep] = useState<AuthStep>(
    initialMode === 'register' ? 'email-signup' : 'welcome'
  );

  // Form states
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [username, setUsername] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [googleSubmitting, setGoogleSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const clearFeedback = () => {
    setErrorMessage(null);
    setSuccessMessage(null);
  };

  const handleGoogleSignIn = async () => {
    if (googleSubmitting) return;
    clearFeedback();
    setGoogleSubmitting(true);
    try {
      const { error, cancelled } = await signInWithGoogle();
      if (error && !cancelled) {
        setErrorMessage(error.message || 'Unable to sign in with Google. Please try again.');
      }
    } finally {
      setGoogleSubmitting(false);
    }
  };

  const handleSignIn = async () => {
    clearFeedback();
    const cleanEmail = email.trim();
    if (!cleanEmail || !password) {
      setErrorMessage('Please enter both your email address and password.');
      return;
    }

    setSubmitting(true);
    try {
      const { error } = await signIn(cleanEmail, password);
      if (error) {
        setErrorMessage(error.message || 'Unable to sign in. Please check your credentials.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleSignUp = async () => {
    clearFeedback();
    const cleanEmail = email.trim();
    const cleanUsername = username.trim();

    const userValidation = validateUsername(cleanUsername);
    if (!userValidation.isValid) {
      setErrorMessage(userValidation.error || 'Please enter a valid username.');
      return;
    }

    if (!cleanEmail || !cleanEmail.includes('@')) {
      setErrorMessage('Please enter a valid email address.');
      return;
    }

    if (password.length < 6) {
      setErrorMessage('Password must be at least 6 characters long.');
      return;
    }

    if (password !== confirmPassword) {
      setErrorMessage('Passwords do not match.');
      return;
    }

    setSubmitting(true);
    try {
      const { error, requiresEmailConfirmation } = await signUp(
        cleanEmail,
        password,
        cleanUsername
      );
      if (error) {
        setErrorMessage(error.message || 'Unable to create your account.');
        return;
      }

      if (requiresEmailConfirmation) {
        setSuccessMessage(
          'Account created! Please check your email inbox to confirm your address before signing in.'
        );
      }
    } finally {
      setSubmitting(false);
    }
  };

  // ==================== STEP 1: V3.5 ATMOSPHERIC WELCOME ====================
  if (step === 'welcome') {
    return (
      <View style={styles.welcomeRoot}>
        {/* Full-bleed atmospheric deep-navy canvas with layered orbs */}
        <View style={styles.welcomeAtmosphere} pointerEvents="none">
          <View style={styles.welcomeMidWash} />
          <View style={styles.welcomeOrbCobalt} />
          <View style={styles.welcomeOrbEmerald} />
        </View>

        <ScrollView
          style={styles.flex}
          contentContainerStyle={[
            styles.welcomeHeroScroll,
            {
              paddingTop:
                Math.max(insets.top, isCompactHeight ? Spacing.sm : Spacing.lg) +
                (isCompactHeight ? Spacing.xs : Spacing.md),
              gap: isCompactHeight ? Spacing.md : Spacing.xl,
            },
          ]}
          showsVerticalScrollIndicator={false}
          bounces={false}
        >
          {/* Brand emblem + live Barangay Tinago pill */}
          <View style={styles.welcomeBrandGroup}>
            <View style={styles.brandRow}>
              <View style={styles.brandIconBox}>
                <Ionicons name="construct" size={22} color={Colors.textInverse} />
              </View>
              <Text style={styles.brandWordmark}>FixMo</Text>
            </View>

            <View style={styles.liveLocationPill}>
              <PulseBeacon tone="success" size={7} />
              <Text style={styles.liveLocationText}>Barangay Tinago, Cebu City</Text>
            </View>
          </View>

          {/* Hero headline */}
          <View style={styles.welcomeHeadlineBlock}>
            <Text style={styles.welcomeHeadline}>Home repairs made simple & verified</Text>
            <Text style={styles.welcomeSubheadline}>
              Connect with trusted local workers in minutes — backed by Barangay verification.
            </Text>
          </View>

          {/* 3 Staggered Value-Prop Rows */}
          <View style={styles.highlightsList}>
            {WELCOME_HIGHLIGHTS.map((item, idx) => (
              <StaggerReveal key={item.title} index={idx} delayStep={55}>
                <View style={styles.highlightRow}>
                  <View style={[styles.highlightIconBox, { backgroundColor: item.iconBg }]}>
                    <Ionicons name={item.icon} size={18} color={item.iconColor} />
                  </View>
                  <View style={styles.highlightTextCol}>
                    <Text style={styles.highlightTitle}>{item.title}</Text>
                    <Text style={styles.highlightDesc}>{item.description}</Text>
                  </View>
                </View>
              </StaggerReveal>
            ))}
          </View>
        </ScrollView>

        {/* Elevated Bottom Action Sheet */}
        <View
          style={[
            styles.welcomeSheet,
            { paddingBottom: Math.max(insets.bottom, Spacing.lg) + Spacing.xs },
          ]}
        >
          {errorMessage ? (
            <View style={styles.errorBannerCompact}>
              <Ionicons name="alert-circle" size={16} color={Colors.error} />
              <Text style={styles.errorBannerText}>{errorMessage}</Text>
            </View>
          ) : null}

          <ScalePressable
            accessibilityRole="button"
            accessibilityLabel="Log In"
            haptic="light"
            pressedScale={MotionScalePress.cardPressedScale}
            onPress={() => {
              clearFeedback();
              setStep('options');
            }}
            contentStyle={styles.primaryCtaBtn}
          >
            <Text style={styles.primaryCtaText}>Log In</Text>
            <Ionicons name="arrow-forward" size={17} color={Colors.textInverse} />
          </ScalePressable>

          <ScalePressable
            accessibilityRole="button"
            accessibilityLabel="Create Account"
            haptic="selection"
            pressedScale={MotionScalePress.cardPressedScale}
            onPress={() => {
              clearFeedback();
              setStep('email-signup');
            }}
            contentStyle={styles.secondaryCtaBtn}
          >
            <Text style={styles.secondaryCtaText}>Create Account</Text>
          </ScalePressable>

          <ScalePressable
            accessibilityRole="button"
            accessibilityLabel="Continue with Google"
            haptic="selection"
            disabled={googleSubmitting}
            pressedScale={MotionScalePress.cardPressedScale}
            onPress={handleGoogleSignIn}
            contentStyle={[
              styles.googleCtaBtn,
              googleSubmitting && styles.btnDisabled,
            ]}
          >
            {googleSubmitting ? (
              <ActivityIndicator size="small" color={Colors.accent} />
            ) : (
              <Ionicons name="logo-google" size={18} color="#EA4335" />
            )}
            <Text style={styles.googleCtaText}>
              {googleSubmitting ? 'Connecting to Google...' : 'Continue with Google'}
            </Text>
          </ScalePressable>
        </View>
      </View>
    );
  }

  // ==================== STEP 2: CURVED HEADER + ELEVATED OPTIONS CARD ====================
  if (step === 'options') {
    return (
      <View style={styles.screenCanvas}>
        <ScrollView
          style={styles.flex}
          contentContainerStyle={[
            styles.authScrollContent,
            { paddingBottom: Math.max(insets.bottom, Spacing.xl) },
          ]}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          <AtmosphericHeader
            tone="navy"
            eyebrow={
              <ScalePressable
                accessibilityRole="button"
                accessibilityLabel="Back to Welcome"
                haptic="selection"
                onPress={() => {
                  clearFeedback();
                  setStep('welcome');
                }}
                contentStyle={styles.headerBackChip}
              >
                <Ionicons name="chevron-back" size={18} color={Colors.textInverse} />
                <Text style={styles.headerBackText}>Back</Text>
              </ScalePressable>
            }
            title="Sign in to FixMo"
            subtitle="Choose how you want to access the Barangay Tinago repair network."
            overlapSlot={
              <View style={styles.elevatedCard}>
                {errorMessage ? (
                  <View style={styles.errorBanner}>
                    <Ionicons name="alert-circle" size={16} color={Colors.error} />
                    <Text style={styles.errorBannerText}>{errorMessage}</Text>
                  </View>
                ) : null}

                <ScalePressable
                  accessibilityRole="button"
                  accessibilityLabel="Continue with Google"
                  haptic="light"
                  disabled={googleSubmitting}
                  pressedScale={MotionScalePress.cardPressedScale}
                  onPress={handleGoogleSignIn}
                  contentStyle={[
                    styles.googleCtaBtn,
                    googleSubmitting && styles.btnDisabled,
                  ]}
                >
                  {googleSubmitting ? (
                    <ActivityIndicator size="small" color={Colors.accent} />
                  ) : (
                    <Ionicons name="logo-google" size={18} color="#EA4335" />
                  )}
                  <Text style={styles.googleCtaText}>
                    {googleSubmitting ? 'Connecting to Google...' : 'Continue with Google'}
                  </Text>
                </ScalePressable>

                <ScalePressable
                  accessibilityRole="button"
                  accessibilityLabel="Continue with Email"
                  haptic="light"
                  disabled={googleSubmitting}
                  pressedScale={MotionScalePress.cardPressedScale}
                  onPress={() => {
                    clearFeedback();
                    setStep('email-login');
                  }}
                  contentStyle={styles.primaryCtaBtn}
                >
                  <Ionicons name="mail-outline" size={18} color={Colors.textInverse} />
                  <Text style={styles.primaryCtaText}>Continue with Email</Text>
                </ScalePressable>

                <View style={styles.orRow}>
                  <View style={styles.orLine} />
                  <Text style={styles.orText}>New to FixMo?</Text>
                  <View style={styles.orLine} />
                </View>

                <ScalePressable
                  accessibilityRole="button"
                  accessibilityLabel="Create Account with Email"
                  haptic="selection"
                  disabled={googleSubmitting}
                  pressedScale={MotionScalePress.cardPressedScale}
                  onPress={() => {
                    clearFeedback();
                    setStep('email-signup');
                  }}
                  contentStyle={styles.secondaryCtaBtn}
                >
                  <Ionicons name="person-add-outline" size={17} color={Colors.accent} />
                  <Text style={styles.secondaryCtaText}>Create Account with Email</Text>
                </ScalePressable>
              </View>
            }
          />

          <View style={styles.trustFooter}>
            <Ionicons name="shield-checkmark-outline" size={14} color={Colors.textTertiary} />
            <Text style={styles.trustFooterText}>
              Official Barangay Tinago Skilled Trades Utility
            </Text>
          </View>
        </ScrollView>
      </View>
    );
  }

  // ==================== STEP 3: CURVED HEADER + ELEVATED EMAIL LOGIN / SIGN UP ====================
  const isSignUp = step === 'email-signup';

  return (
    <KeyboardAvoidingView
      style={styles.screenCanvas}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <ScrollView
        style={styles.flex}
        contentContainerStyle={[
          styles.authScrollContent,
          { paddingBottom: Math.max(insets.bottom, Spacing.xl) },
        ]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <AtmosphericHeader
          tone="navy"
          eyebrow={
            <ScalePressable
              accessibilityRole="button"
              accessibilityLabel="Go back"
              haptic="selection"
              onPress={() => {
                clearFeedback();
                setStep(isSignUp ? 'welcome' : 'options');
              }}
              contentStyle={styles.headerBackChip}
            >
              <Ionicons name="chevron-back" size={18} color={Colors.textInverse} />
              <Text style={styles.headerBackText}>Back</Text>
            </ScalePressable>
          }
          title={isSignUp ? 'Create your account' : 'Welcome back'}
          subtitle={
            isSignUp
              ? 'Join Barangay Tinago residents and verified local workers.'
              : 'Sign in with your registered email and password.'
          }
          overlapSlot={
            <View style={styles.elevatedCard}>
              {errorMessage ? (
                <View style={styles.errorBanner}>
                  <Ionicons name="alert-circle" size={16} color={Colors.error} />
                  <Text style={styles.errorBannerText}>{errorMessage}</Text>
                </View>
              ) : null}

              {successMessage ? (
                <View style={styles.successBanner}>
                  <Ionicons name="checkmark-circle" size={16} color={Colors.success} />
                  <Text style={styles.successBannerText}>{successMessage}</Text>
                </View>
              ) : null}

              {isSignUp ? (
                <TextInput
                  label="Username"
                  surface="subtle"
                  placeholder="e.g. juan_tinago"
                  value={username}
                  onChangeText={(text) => {
                    setUsername(text);
                    if (errorMessage) setErrorMessage(null);
                  }}
                  autoCapitalize="none"
                  autoCorrect={false}
                  leftIcon={
                    <Ionicons name="at-outline" size={17} color={Colors.textSecondary} />
                  }
                  containerStyle={styles.inputGap}
                />
              ) : null}

              <TextInput
                label="Email Address"
                surface="subtle"
                placeholder="name@example.com"
                value={email}
                onChangeText={(text) => {
                  setEmail(text);
                  if (errorMessage) setErrorMessage(null);
                }}
                autoCapitalize="none"
                autoCorrect={false}
                keyboardType="email-address"
                leftIcon={
                  <Ionicons name="mail-outline" size={17} color={Colors.textSecondary} />
                }
                containerStyle={styles.inputGap}
              />

              <TextInput
                label="Password"
                surface="subtle"
                placeholder="Enter your password"
                value={password}
                onChangeText={(text) => {
                  setPassword(text);
                  if (errorMessage) setErrorMessage(null);
                }}
                secureTextEntry={!showPassword}
                autoCapitalize="none"
                leftIcon={
                  <Ionicons name="lock-closed-outline" size={17} color={Colors.textSecondary} />
                }
                rightIcon={
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={showPassword ? 'Hide password' : 'Show password'}
                    onPress={() => setShowPassword((prev) => !prev)}
                    hitSlop={8}
                  >
                    <Ionicons
                      name={showPassword ? 'eye-off-outline' : 'eye-outline'}
                      size={19}
                      color={Colors.textSecondary}
                    />
                  </Pressable>
                }
                containerStyle={styles.inputGap}
              />

              {isSignUp ? (
                <TextInput
                  label="Confirm Password"
                  surface="subtle"
                  placeholder="Re-enter your password"
                  value={confirmPassword}
                  onChangeText={(text) => {
                    setConfirmPassword(text);
                    if (errorMessage) setErrorMessage(null);
                  }}
                  secureTextEntry={!showPassword}
                  autoCapitalize="none"
                  leftIcon={
                    <Ionicons
                      name="shield-checkmark-outline"
                      size={17}
                      color={Colors.textSecondary}
                    />
                  }
                  containerStyle={styles.inputGap}
                />
              ) : null}

              <ScalePressable
                accessibilityRole="button"
                accessibilityLabel={isSignUp ? 'Create Account' : 'Log In'}
                haptic="light"
                disabled={submitting || googleSubmitting}
                pressedScale={MotionScalePress.cardPressedScale}
                onPress={isSignUp ? handleSignUp : handleSignIn}
                contentStyle={[
                  styles.primaryCtaBtn,
                  styles.submitBtnGap,
                  submitting && styles.btnDisabled,
                ]}
              >
                {submitting ? (
                  <ActivityIndicator size="small" color={Colors.textInverse} />
                ) : null}
                <Text style={styles.primaryCtaText}>
                  {submitting
                    ? isSignUp
                      ? 'Creating Account...'
                      : 'Signing In...'
                    : isSignUp
                    ? 'Create Account'
                    : 'Log In'}
                </Text>
              </ScalePressable>

              <View style={styles.orRow}>
                <View style={styles.orLine} />
                <Text style={styles.orText}>or</Text>
                <View style={styles.orLine} />
              </View>

              <ScalePressable
                accessibilityRole="button"
                accessibilityLabel="Continue with Google"
                haptic="selection"
                disabled={googleSubmitting || submitting}
                pressedScale={MotionScalePress.cardPressedScale}
                onPress={handleGoogleSignIn}
                contentStyle={[
                  styles.googleCtaBtn,
                  googleSubmitting && styles.btnDisabled,
                ]}
              >
                {googleSubmitting ? (
                  <ActivityIndicator size="small" color={Colors.accent} />
                ) : (
                  <Ionicons name="logo-google" size={18} color="#EA4335" />
                )}
                <Text style={styles.googleCtaText}>
                  {googleSubmitting ? 'Connecting to Google...' : 'Continue with Google'}
                </Text>
              </ScalePressable>

              <Pressable
                accessibilityRole="button"
                onPress={() => {
                  clearFeedback();
                  setStep(isSignUp ? 'email-login' : 'email-signup');
                }}
                style={styles.switchStepRow}
              >
                <Text style={styles.switchStepText}>
                  {isSignUp ? 'Already have an account? ' : "Don't have an account? "}
                  <Text style={styles.switchStepAccent}>
                    {isSignUp ? 'Log In' : 'Sign Up'}
                  </Text>
                </Text>
              </Pressable>
            </View>
          }
        />

        <View style={styles.trustFooter}>
          <Ionicons name="shield-checkmark-outline" size={14} color={Colors.textTertiary} />
          <Text style={styles.trustFooterText}>
            Official Barangay Tinago Skilled Trades Utility
          </Text>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
};

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  screenCanvas: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  authScrollContent: {
    flexGrow: 1,
    justifyContent: 'space-between',
  },
  // ==================== WELCOME ====================
  welcomeRoot: {
    flex: 1,
    backgroundColor: Colors.heroNavy,
  },
  welcomeAtmosphere: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    overflow: 'hidden',
  },
  welcomeMidWash: {
    position: 'absolute',
    top: -40,
    left: -30,
    right: -30,
    height: '58%',
    backgroundColor: Colors.heroIndigo,
    opacity: 0.65,
    borderBottomLeftRadius: 140,
    borderBottomRightRadius: 140,
  },
  welcomeOrbCobalt: {
    position: 'absolute',
    top: -70,
    right: -60,
    width: 260,
    height: 260,
    borderRadius: 130,
    backgroundColor: Colors.orbCobalt,
  },
  welcomeOrbEmerald: {
    position: 'absolute',
    top: 210,
    left: -80,
    width: 220,
    height: 220,
    borderRadius: 110,
    backgroundColor: Colors.orbEmerald,
  },
  welcomeHeroScroll: {
    flexGrow: 1,
    justifyContent: 'center',
    paddingHorizontal: Spacing.xl,
    paddingBottom: Spacing.xl,
    gap: Spacing.lg,
  },
  welcomeBrandGroup: {
    gap: Spacing.sm + 2,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm + 2,
  },
  brandIconBox: {
    width: 44,
    height: 44,
    borderRadius: BorderRadius.lg,
    borderCurve: 'continuous',
    backgroundColor: Colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.22)',
    ...Shadows.glowAccent,
  },
  brandWordmark: {
    fontSize: 30,
    fontWeight: Typography.weights.bold,
    color: Colors.textInverse,
    letterSpacing: -0.6,
  },
  liveLocationPill: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 6,
    backgroundColor: Colors.heroSurface,
    borderWidth: 1,
    borderColor: Colors.heroBorder,
    borderRadius: BorderRadius.full,
    paddingHorizontal: Spacing.md,
    paddingVertical: 6,
  },
  liveLocationText: {
    fontSize: Typography.sizes.xs,
    fontWeight: Typography.weights.semibold,
    color: Colors.heroTextSubtle,
  },
  welcomeHeadlineBlock: {
    gap: Spacing.xs + 2,
  },
  welcomeHeadline: {
    fontSize: Typography.sizes.display,
    lineHeight: Typography.lineHeights.display,
    fontWeight: Typography.weights.bold,
    color: Colors.textInverse,
    letterSpacing: -0.5,
  },
  welcomeSubheadline: {
    fontSize: Typography.sizes.sm,
    lineHeight: Typography.lineHeights.sm,
    color: Colors.heroTextMuted,
  },
  highlightsList: {
    gap: Spacing.sm + 2,
  },
  highlightRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    backgroundColor: Colors.heroSurface,
    borderWidth: 1,
    borderColor: Colors.heroBorder,
    borderRadius: BorderRadius.xl,
    borderCurve: 'continuous',
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm + 3,
  },
  highlightIconBox: {
    width: 36,
    height: 36,
    borderRadius: BorderRadius.md,
    borderCurve: 'continuous',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  highlightTextCol: {
    flex: 1,
    gap: 1,
  },
  highlightTitle: {
    fontSize: Typography.sizes.sm,
    fontWeight: Typography.weights.bold,
    color: Colors.textInverse,
  },
  highlightDesc: {
    fontSize: Typography.sizes.xs,
    lineHeight: Typography.lineHeights.xs,
    color: Colors.heroTextMuted,
  },
  welcomeSheet: {
    backgroundColor: Colors.surface,
    borderTopLeftRadius: BorderRadius.hero,
    borderTopRightRadius: BorderRadius.hero,
    borderCurve: 'continuous',
    paddingHorizontal: Spacing.xl,
    paddingTop: Spacing.xl,
    gap: Spacing.sm + 2,
    ...Shadows.sheet,
  },
  // ==================== SHARED BUTTONS & CARDS ====================
  headerBackChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: Colors.heroSurface,
    borderWidth: 1,
    borderColor: Colors.heroBorder,
    borderRadius: BorderRadius.full,
    paddingLeft: Spacing.xs + 2,
    paddingRight: Spacing.md,
    paddingVertical: 6,
  },
  headerBackText: {
    fontSize: Typography.sizes.xs,
    fontWeight: Typography.weights.semibold,
    color: Colors.textInverse,
  },
  elevatedCard: {
    backgroundColor: Colors.surface,
    borderRadius: BorderRadius.xxl,
    borderCurve: 'continuous',
    borderWidth: 1,
    borderColor: Colors.bentoBorder,
    padding: Spacing.xl,
    gap: Spacing.sm + 2,
    ...Shadows.elevated,
  },
  primaryCtaBtn: {
    height: 50,
    backgroundColor: Colors.accent,
    borderRadius: BorderRadius.lg,
    borderCurve: 'continuous',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.sm,
    ...Shadows.glowAccent,
  },
  primaryCtaText: {
    color: Colors.textInverse,
    fontSize: Typography.sizes.sm,
    fontWeight: Typography.weights.bold,
  },
  secondaryCtaBtn: {
    height: 48,
    backgroundColor: Colors.accentLight,
    borderWidth: 1,
    borderColor: Colors.accentBorder,
    borderRadius: BorderRadius.lg,
    borderCurve: 'continuous',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.sm,
  },
  secondaryCtaText: {
    color: Colors.accent,
    fontSize: Typography.sizes.sm,
    fontWeight: Typography.weights.bold,
  },
  googleCtaBtn: {
    height: 48,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.borderStrong,
    borderRadius: BorderRadius.lg,
    borderCurve: 'continuous',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.sm + 2,
    ...Shadows.subtle,
  },
  googleCtaText: {
    color: Colors.textPrimary,
    fontSize: Typography.sizes.sm,
    fontWeight: Typography.weights.semibold,
  },
  btnDisabled: {
    opacity: 0.7,
  },
  orRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    paddingVertical: Spacing.xs,
  },
  orLine: {
    flex: 1,
    height: 1,
    backgroundColor: Colors.border,
  },
  orText: {
    fontSize: Typography.sizes.xs,
    fontWeight: Typography.weights.medium,
    color: Colors.textTertiary,
  },
  inputGap: {
    marginBottom: Spacing.xs,
  },
  submitBtnGap: {
    marginTop: Spacing.xs,
  },
  switchStepRow: {
    marginTop: Spacing.xs,
    alignItems: 'center',
    paddingVertical: Spacing.xs,
  },
  switchStepText: {
    fontSize: Typography.sizes.sm,
    color: Colors.textSecondary,
  },
  switchStepAccent: {
    color: Colors.accent,
    fontWeight: Typography.weights.bold,
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    backgroundColor: Colors.errorLight,
    borderWidth: 1,
    borderColor: Colors.errorBorder,
    borderRadius: BorderRadius.md,
    padding: Spacing.md,
    marginBottom: Spacing.xs,
  },
  errorBannerCompact: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    backgroundColor: Colors.errorLight,
    borderWidth: 1,
    borderColor: Colors.errorBorder,
    borderRadius: BorderRadius.md,
    padding: Spacing.sm + 2,
  },
  errorBannerText: {
    flex: 1,
    fontSize: Typography.sizes.xs,
    color: Colors.errorDark,
    lineHeight: Typography.lineHeights.xs,
  },
  successBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    backgroundColor: Colors.successLight,
    borderWidth: 1,
    borderColor: Colors.successBorder,
    borderRadius: BorderRadius.md,
    padding: Spacing.md,
    marginBottom: Spacing.xs,
  },
  successBannerText: {
    flex: 1,
    fontSize: Typography.sizes.xs,
    color: Colors.successDark,
    lineHeight: Typography.lineHeights.xs,
  },
  trustFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingTop: Spacing.lg,
    paddingHorizontal: Spacing.lg,
  },
  trustFooterText: {
    fontSize: Typography.sizes.xxs,
    color: Colors.textTertiary,
    fontWeight: Typography.weights.medium,
  },
});
