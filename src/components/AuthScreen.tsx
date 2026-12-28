import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  BackHandler,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { BorderRadius, Colors, Shadows, Spacing, Typography } from '@/constants/theme';
import { MotionScalePress } from '@/constants/motion';
import { useAuth } from '@/contexts/AuthContext';
import { validateUsername } from '@/services/profile';
import { ScalePressable } from './ScalePressable';
import { StaggerReveal } from './StaggerReveal';
import { TextInput } from './TextInput';

export interface AuthScreenProps {
  initialMode?: 'login' | 'register';
}

type AuthStep = 'welcome' | 'options' | 'email-login' | 'email-signup';

export const AuthScreen: React.FC<AuthScreenProps> = ({ initialMode = 'login' }) => {
  const { signIn, signUp, signInWithGoogle } = useAuth();

  const [step, setStep] = useState<AuthStep>(
    initialMode === 'register' ? 'email-signup' : 'welcome'
  );
  const [signupOrigin, setSignupOrigin] = useState<'welcome' | 'options'>('welcome');

  // Form states
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [username, setUsername] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [googleSubmitting, setGoogleSubmitting] = useState(false);
  const submittingRef = useRef(false);
  const googleSubmittingRef = useRef(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const clearFeedback = () => {
    setErrorMessage(null);
    setSuccessMessage(null);
  };

  useEffect(() => {
    if (Platform.OS !== 'android') return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (step === 'email-signup') {
        setErrorMessage(null);
        setSuccessMessage(null);
        setStep(signupOrigin);
        return true;
      }
      if (step === 'email-login') {
        setErrorMessage(null);
        setSuccessMessage(null);
        setStep('options');
        return true;
      }
      if (step === 'options') {
        setErrorMessage(null);
        setSuccessMessage(null);
        setStep('welcome');
        return true;
      }
      return false;
    });
    return () => sub.remove();
  }, [step, signupOrigin]);

  const handleGoogleSignIn = async () => {
    if (googleSubmittingRef.current || googleSubmitting) return;
    googleSubmittingRef.current = true;
    clearFeedback();
    setGoogleSubmitting(true);
    try {
      const { error, cancelled } = await signInWithGoogle();
      if (error && !cancelled) {
        setErrorMessage(error.message || 'Unable to sign in with Google. Please try again.');
      }
    } finally {
      googleSubmittingRef.current = false;
      setGoogleSubmitting(false);
    }
  };

  const handleSignIn = async () => {
    if (submittingRef.current || submitting) return;
    clearFeedback();
    const cleanEmail = email.trim();
    if (!cleanEmail || !password) {
      setErrorMessage('Please enter both your email address and password.');
      return;
    }

    submittingRef.current = true;
    setSubmitting(true);
    try {
      const { error } = await signIn(cleanEmail, password);
      if (error) {
        setErrorMessage(error.message || 'Unable to sign in. Please check your credentials.');
      }
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  };

  const handleSignUp = async () => {
    if (submittingRef.current || submitting) return;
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

    submittingRef.current = true;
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
      submittingRef.current = false;
      setSubmitting(false);
    }
  };

  // ==================== STEP 1: MINIMALIST WELCOME LANDING ====================
  if (step === 'welcome') {
    return (
      <View style={styles.welcomeRoot}>
        <SafeAreaView edges={['top', 'left', 'right']} style={styles.welcomeHero}>
          <StaggerReveal index={0} style={styles.brandBlock}>
            <View style={styles.brandRow}>
              <View style={styles.brandIconBox}>
                <Ionicons name="construct-outline" size={22} color={Colors.textInverse} />
              </View>
              <Text style={styles.brandWordmark}>FixMo</Text>
            </View>
            <Text style={styles.brandSubtitle}>Barangay Tinago, Cebu City</Text>
          </StaggerReveal>

          {/* Subtle minimalist skyline silhouette */}
          <StaggerReveal index={1} style={styles.skylineWrap}>
            <View style={styles.skylineRow} pointerEvents="none">
              <View style={[styles.skylineBar, { height: 42 }]} />
              <View style={[styles.skylineBar, { height: 74 }]} />
              <View style={[styles.skylineBar, { height: 34 }]} />
              <View style={[styles.skylineBar, { height: 92 }]} />
              <View style={[styles.skylineBar, { height: 56 }]} />
              <View style={[styles.skylineBar, { height: 108 }]} />
              <View style={[styles.skylineBar, { height: 64 }]} />
              <View style={[styles.skylineBar, { height: 82 }]} />
              <View style={[styles.skylineBar, { height: 48 }]} />
            </View>
          </StaggerReveal>
        </SafeAreaView>

        <SafeAreaView edges={['bottom', 'left', 'right']} style={styles.welcomeSheet}>
          <ScalePressable
            accessibilityRole="button"
            accessibilityLabel="Log In"
            haptic="light"
            pressedScale={MotionScalePress.cardPressedScale}
            onPress={() => {
              clearFeedback();
              setStep('options');
            }}
            contentStyle={styles.welcomePrimaryBtn}
          >
            <Text style={styles.welcomePrimaryBtnText}>Log In</Text>
          </ScalePressable>

          <ScalePressable
            accessibilityRole="button"
            accessibilityLabel="Sign Up"
            haptic="selection"
            pressedScale={MotionScalePress.cardPressedScale}
            onPress={() => {
              clearFeedback();
              setSignupOrigin('welcome');
              setStep('email-signup');
            }}
            contentStyle={styles.welcomeSecondaryBtn}
          >
            <Text style={styles.welcomeSecondaryBtnText}>Sign Up</Text>
          </ScalePressable>
        </SafeAreaView>
      </View>
    );
  }

  // ==================== STEP 2: CLEAN WHITE LOGIN OPTIONS ====================
  if (step === 'options') {
    return (
      <SafeAreaView edges={['top', 'bottom', 'left', 'right']} style={styles.formRoot}>
        <View style={styles.formHeader}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Back to Welcome"
            onPress={() => {
              clearFeedback();
              setStep('welcome');
            }}
            style={styles.circleBackBtn}
            hitSlop={8}
          >
            <Ionicons name="chevron-back" size={20} color={Colors.textPrimary} />
          </Pressable>
          <Text style={styles.formHeaderTitle}>Log In</Text>
          <View style={styles.headerSpacer} />
        </View>

        <ScrollView
          contentContainerStyle={styles.optionsScroll}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          <StaggerReveal index={0}>
            <Text style={styles.formHeading}>Sign in to FixMo</Text>
            <Text style={styles.formSubheading}>
              Choose how you want to continue with the Barangay Tinago repair network.
            </Text>

            {errorMessage ? (
              <View style={styles.errorBanner}>
                <Ionicons name="alert-circle" size={16} color={Colors.error} />
                <Text style={styles.errorBannerText}>{errorMessage}</Text>
              </View>
            ) : null}

            <View style={styles.optionsActions}>
              <ScalePressable
                accessibilityRole="button"
                accessibilityLabel="Continue with Google"
                haptic="light"
                disabled={googleSubmitting}
                pressedScale={MotionScalePress.cardPressedScale}
                onPress={handleGoogleSignIn}
                contentStyle={[
                  styles.googleOutlineBtn,
                  googleSubmitting && styles.btnDisabled,
                ]}
              >
                {googleSubmitting ? (
                  <ActivityIndicator size="small" color={Colors.accent} />
                ) : (
                  <Ionicons name="logo-google" size={18} color="#EA4335" />
                )}
                <Text style={styles.googleOutlineBtnText}>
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
                contentStyle={styles.darkPillBtn}
              >
                <Ionicons name="mail-outline" size={18} color={Colors.textInverse} />
                <Text style={styles.darkPillBtnText}>Continue with Email</Text>
              </ScalePressable>

              <View style={styles.orRow}>
                <View style={styles.orLine} />
                <Text style={styles.orText}>or</Text>
                <View style={styles.orLine} />
              </View>

              <ScalePressable
                accessibilityRole="button"
                accessibilityLabel="Sign Up with Email"
                haptic="selection"
                disabled={googleSubmitting}
                pressedScale={MotionScalePress.cardPressedScale}
                onPress={() => {
                  clearFeedback();
                  setSignupOrigin('options');
                  setStep('email-signup');
                }}
                contentStyle={styles.softBluePillBtn}
              >
                <Ionicons name="person-add-outline" size={17} color={Colors.accent} />
                <Text style={styles.softBluePillBtnText}>Sign Up with Email</Text>
              </ScalePressable>
            </View>
          </StaggerReveal>
        </ScrollView>

        <View style={styles.formFooter}>
          <Ionicons name="shield-checkmark-outline" size={14} color={Colors.textTertiary} />
          <Text style={styles.formFooterText}>
            Official Barangay Tinago Skilled Trades Utility
          </Text>
        </View>
      </SafeAreaView>
    );
  }

  // ==================== STEP 3: CLEAN WHITE EMAIL LOGIN / SIGN UP ====================
  const isSignUp = step === 'email-signup';

  return (
    <SafeAreaView edges={['top', 'bottom', 'left', 'right']} style={styles.formRoot}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <View style={styles.formHeader}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Go back"
            onPress={() => {
              clearFeedback();
              setStep(isSignUp ? signupOrigin : 'options');
            }}
            style={styles.circleBackBtn}
            hitSlop={8}
          >
            <Ionicons name="chevron-back" size={20} color={Colors.textPrimary} />
          </Pressable>
          <Text style={styles.formHeaderTitle}>{isSignUp ? 'Get Started' : 'Log In'}</Text>
          <View style={styles.headerSpacer} />
        </View>

        <ScrollView
          contentContainerStyle={styles.formScroll}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <StaggerReveal index={0}>
            <Text style={styles.formHeading}>
              {isSignUp ? 'Create your FixMo account' : 'Welcome back to FixMo'}
            </Text>
            <Text style={styles.formSubheading}>
              {isSignUp
                ? 'Join Barangay Tinago residents and verified skilled workers.'
                : 'Sign in with your registered email and password.'}
            </Text>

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
                placeholder="e.g. juan_tinago"
                value={username}
                onChangeText={(text) => {
                  setUsername(text);
                  if (errorMessage) setErrorMessage(null);
                }}
                autoCapitalize="none"
                autoCorrect={false}
                containerStyle={styles.inputGap}
              />
            ) : null}

            <TextInput
              label="Email Address"
              placeholder="name@example.com"
              value={email}
              onChangeText={(text) => {
                setEmail(text);
                if (errorMessage) setErrorMessage(null);
              }}
              autoCapitalize="none"
              autoCorrect={false}
              keyboardType="email-address"
              containerStyle={styles.inputGap}
            />

            <TextInput
              label="Password"
              placeholder="Enter your password"
              value={password}
              onChangeText={(text) => {
                setPassword(text);
                if (errorMessage) setErrorMessage(null);
              }}
              secureTextEntry={!showPassword}
              autoCapitalize="none"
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
                placeholder="Re-enter your password"
                value={confirmPassword}
                onChangeText={(text) => {
                  setConfirmPassword(text);
                  if (errorMessage) setErrorMessage(null);
                }}
                secureTextEntry={!showPassword}
                autoCapitalize="none"
                containerStyle={styles.inputGap}
              />
            ) : null}

            <ScalePressable
              accessibilityRole="button"
              accessibilityLabel={isSignUp ? 'Create Account' : 'Log In'}
              haptic="light"
              disabled={submitting}
              pressedScale={MotionScalePress.cardPressedScale}
              onPress={isSignUp ? handleSignUp : handleSignIn}
              contentStyle={[
                styles.submitPillBtn,
                submitting && styles.btnDisabled,
              ]}
            >
              {submitting ? (
                <ActivityIndicator size="small" color={Colors.textInverse} />
              ) : null}
              <Text style={styles.submitPillBtnText}>
                {submitting
                  ? isSignUp
                    ? 'Creating Account...'
                    : 'Signing In...'
                  : isSignUp
                  ? 'Create Account'
                  : 'Log In'}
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
          </StaggerReveal>
        </ScrollView>

        <View style={styles.formFooter}>
          <Ionicons name="shield-checkmark-outline" size={14} color={Colors.textTertiary} />
          <Text style={styles.formFooterText}>
            Official Barangay Tinago Skilled Trades Utility
          </Text>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  // ==================== WELCOME STEP ====================
  welcomeRoot: {
    flex: 1,
    backgroundColor: Colors.surface,
  },
  welcomeHero: {
    flex: 1,
    backgroundColor: '#0F172A',
    justifyContent: 'space-between',
    overflow: 'hidden',
  },
  brandBlock: {
    paddingTop: Spacing.huge + 16,
    alignItems: 'center',
    gap: Spacing.xs,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm + 2,
  },
  brandIconBox: {
    width: 42,
    height: 42,
    borderRadius: BorderRadius.md + 2,
    backgroundColor: Colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
    ...Shadows.subtle,
  },
  brandWordmark: {
    fontSize: 32,
    fontWeight: Typography.weights.bold,
    color: Colors.textInverse,
    letterSpacing: -0.5,
  },
  brandSubtitle: {
    fontSize: Typography.sizes.xs,
    color: '#CBD5E1',
    fontWeight: Typography.weights.medium,
  },
  skylineWrap: {
    width: '100%',
    paddingHorizontal: Spacing.md,
  },
  skylineRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    gap: 6,
  },
  skylineBar: {
    flex: 1,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    borderTopLeftRadius: 6,
    borderTopRightRadius: 6,
  },
  welcomeSheet: {
    backgroundColor: Colors.surface,
    borderTopLeftRadius: BorderRadius.xxl,
    borderTopRightRadius: BorderRadius.xxl,
    marginTop: -20,
    paddingHorizontal: Spacing.xxl,
    paddingTop: Spacing.xl,
    paddingBottom: Spacing.xxl,
    gap: Spacing.sm + 2,
  },
  welcomePrimaryBtn: {
    backgroundColor: Colors.textPrimary,
    borderRadius: BorderRadius.full,
    paddingVertical: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  welcomePrimaryBtnText: {
    color: Colors.textInverse,
    fontSize: Typography.sizes.sm,
    fontWeight: Typography.weights.semibold,
  },
  welcomeSecondaryBtn: {
    backgroundColor: Colors.accentLight,
    borderRadius: BorderRadius.full,
    paddingVertical: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  welcomeSecondaryBtnText: {
    color: Colors.accent,
    fontSize: Typography.sizes.sm,
    fontWeight: Typography.weights.semibold,
  },
  // ==================== OPTIONS & EMAIL FORM STEPS ====================
  formRoot: {
    flex: 1,
    backgroundColor: Colors.surface,
  },
  formHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.sm + 2,
  },
  circleBackBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: Colors.background,
    alignItems: 'center',
    justifyContent: 'center',
  },
  formHeaderTitle: {
    fontSize: Typography.sizes.md,
    fontWeight: Typography.weights.bold,
    color: Colors.textPrimary,
  },
  headerSpacer: {
    width: 36,
  },
  optionsScroll: {
    flexGrow: 1,
    paddingHorizontal: Spacing.xl,
    paddingTop: Spacing.lg,
    paddingBottom: Spacing.xxl,
  },
  optionsActions: {
    gap: Spacing.md,
    marginTop: Spacing.sm,
  },
  googleOutlineBtn: {
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: BorderRadius.full,
    paddingVertical: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.sm + 2,
    ...Shadows.subtle,
  },
  googleOutlineBtnText: {
    color: Colors.textPrimary,
    fontSize: Typography.sizes.sm,
    fontWeight: Typography.weights.semibold,
  },
  darkPillBtn: {
    backgroundColor: Colors.textPrimary,
    borderRadius: BorderRadius.full,
    paddingVertical: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.sm,
  },
  darkPillBtnText: {
    color: Colors.textInverse,
    fontSize: Typography.sizes.sm,
    fontWeight: Typography.weights.semibold,
  },
  softBluePillBtn: {
    backgroundColor: Colors.accentLight,
    borderRadius: BorderRadius.full,
    paddingVertical: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.sm,
  },
  softBluePillBtnText: {
    color: Colors.accent,
    fontSize: Typography.sizes.sm,
    fontWeight: Typography.weights.semibold,
  },
  orRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    paddingVertical: 2,
  },
  orLine: {
    flex: 1,
    height: 1,
    backgroundColor: Colors.border,
  },
  orText: {
    fontSize: Typography.sizes.xs,
    color: Colors.textTertiary,
  },
  formScroll: {
    paddingHorizontal: Spacing.xl,
    paddingTop: Spacing.lg,
    paddingBottom: Spacing.xxl,
  },
  formHeading: {
    fontSize: Typography.sizes.xl,
    fontWeight: Typography.weights.bold,
    color: Colors.textPrimary,
    marginBottom: 4,
  },
  formSubheading: {
    fontSize: Typography.sizes.xs,
    color: Colors.textSecondary,
    lineHeight: Typography.lineHeights.sm,
    marginBottom: Spacing.xl,
  },
  inputGap: {
    marginBottom: Spacing.md,
  },
  submitPillBtn: {
    marginTop: Spacing.sm,
    backgroundColor: Colors.accent,
    borderRadius: BorderRadius.full,
    paddingVertical: 15,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.sm,
  },
  submitPillBtnText: {
    color: Colors.textInverse,
    fontSize: Typography.sizes.sm,
    fontWeight: Typography.weights.semibold,
  },
  btnDisabled: {
    opacity: 0.7,
  },
  switchStepRow: {
    marginTop: Spacing.lg,
    alignItems: 'center',
    paddingVertical: Spacing.xs,
  },
  switchStepText: {
    fontSize: Typography.sizes.sm,
    color: Colors.textSecondary,
  },
  switchStepAccent: {
    color: Colors.accent,
    fontWeight: Typography.weights.semibold,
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
    marginBottom: Spacing.md,
  },
  errorBannerText: {
    flex: 1,
    fontSize: Typography.sizes.xs,
    color: Colors.errorDark,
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
    marginBottom: Spacing.md,
  },
  successBannerText: {
    flex: 1,
    fontSize: Typography.sizes.xs,
    color: Colors.successDark,
  },
  formFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: Spacing.md,
  },
  formFooterText: {
    fontSize: Typography.sizes.xxs,
    color: Colors.textTertiary,
  },
});
