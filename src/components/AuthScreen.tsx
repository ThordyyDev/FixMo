import React, { useState } from 'react';
import {
  ActivityIndicator,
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
import { useAuth } from '@/contexts/AuthContext';
import { validateUsername } from '@/services/profile';
import { Button } from './Button';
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

  // ==================== STEP 1: MOVEIT-INSPIRED WELCOME LANDING ====================
  if (step === 'welcome') {
    return (
      <View style={styles.welcomeRoot}>
        <SafeAreaView edges={['top', 'left', 'right']} style={styles.welcomeHero}>
          <View style={styles.brandBlock}>
            <View style={styles.brandRow}>
              <View style={styles.brandIconBox}>
                <Ionicons name="construct-outline" size={22} color={Colors.textInverse} />
              </View>
              <Text style={styles.brandWordmark}>FixMo</Text>
            </View>
            <Text style={styles.brandSubtitle}>Barangay Tinago, Cebu City</Text>
          </View>

          {/* Subtle minimalist skyline silhouette */}
          <View style={styles.skylineWrap} pointerEvents="none">
            <View style={styles.skylineRow}>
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
          </View>
        </SafeAreaView>

        <SafeAreaView edges={['bottom', 'left', 'right']} style={styles.welcomeSheet}>
          <Pressable
            accessibilityRole="button"
            onPress={() => {
              clearFeedback();
              setStep('options');
            }}
            style={({ pressed }) => [
              styles.welcomePrimaryBtn,
              pressed && styles.pressedScale,
            ]}
          >
            <Text style={styles.welcomePrimaryBtnText}>Log In</Text>
          </Pressable>

          <Pressable
            accessibilityRole="button"
            onPress={() => {
              clearFeedback();
              setStep('email-signup');
            }}
            style={({ pressed }) => [
              styles.welcomeSecondaryBtn,
              pressed && styles.pressedScale,
            ]}
          >
            <Text style={styles.welcomeSecondaryBtnText}>Sign Up</Text>
          </Pressable>
        </SafeAreaView>
      </View>
    );
  }

  // ==================== STEP 2: DARK NAVY LOGIN OPTIONS ====================
  if (step === 'options') {
    return (
      <SafeAreaView edges={['top', 'bottom', 'left', 'right']} style={styles.optionsRoot}>
        <View>
          <View style={styles.optionsTopBar}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Back to Welcome"
              onPress={() => setStep('welcome')}
              style={styles.optionsBackBtn}
              hitSlop={12}
            >
              <Ionicons name="chevron-back" size={26} color={Colors.textInverse} />
            </Pressable>
          </View>

          <View style={styles.optionsBrandBlock}>
            <View style={styles.brandRow}>
              <View style={styles.brandIconBox}>
                <Ionicons name="construct-outline" size={22} color={Colors.textInverse} />
              </View>
              <Text style={styles.brandWordmark}>FixMo</Text>
            </View>
            <Text style={styles.brandSubtitle}>Official Barangay Tinago Network</Text>
          </View>
        </View>

        <View style={styles.optionsActions}>
          {errorMessage ? (
            <View style={styles.optionsErrorBanner}>
              <Ionicons name="alert-circle" size={16} color="#FCA5A5" />
              <Text style={styles.optionsErrorText}>{errorMessage}</Text>
            </View>
          ) : null}

          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Continue With Google"
            disabled={googleSubmitting}
            onPress={handleGoogleSignIn}
            style={({ pressed }) => [
              styles.whitePillBtn,
              googleSubmitting && styles.btnDisabled,
              pressed && styles.pressedScale,
            ]}
          >
            {googleSubmitting ? (
              <ActivityIndicator size="small" color={Colors.accent} />
            ) : (
              <Ionicons name="logo-google" size={18} color="#EA4335" />
            )}
            <Text style={styles.whitePillBtnText}>
              {googleSubmitting ? 'Connecting to Google...' : 'Continue With Google'}
            </Text>
          </Pressable>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Continue With Email"
            disabled={googleSubmitting}
            onPress={() => {
              clearFeedback();
              setStep('email-login');
            }}
            style={({ pressed }) => [styles.whitePillBtn, pressed && styles.pressedScale]}
          >
            <Ionicons name="mail-outline" size={18} color={Colors.textPrimary} />
            <Text style={styles.whitePillBtnText}>Continue With Email</Text>
          </Pressable>

          <View style={styles.orRow}>
            <View style={styles.orLine} />
            <Text style={styles.orText}>or</Text>
            <View style={styles.orLine} />
          </View>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Create Account with Email"
            disabled={googleSubmitting}
            onPress={() => {
              clearFeedback();
              setStep('email-signup');
            }}
            style={({ pressed }) => [styles.cobaltPillBtn, pressed && styles.pressedScale]}
          >
            <Ionicons name="person-add-outline" size={17} color={Colors.textInverse} />
            <Text style={styles.cobaltPillBtnText}>Sign Up With Email</Text>
          </Pressable>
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
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <View style={styles.formHeader}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Go back"
            onPress={() => {
              clearFeedback();
              setStep(isSignUp ? 'welcome' : 'options');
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
              onChangeText={setUsername}
              autoCapitalize="none"
              autoCorrect={false}
              containerStyle={styles.inputGap}
            />
          ) : null}

          <TextInput
            label="Email Address"
            placeholder="name@example.com"
            value={email}
            onChangeText={setEmail}
            autoCapitalize="none"
            autoCorrect={false}
            keyboardType="email-address"
            containerStyle={styles.inputGap}
          />

          <TextInput
            label="Password"
            placeholder="Enter your password"
            value={password}
            onChangeText={setPassword}
            secureTextEntry={!showPassword}
            autoCapitalize="none"
            rightIcon={
              <Pressable onPress={() => setShowPassword((prev) => !prev)} hitSlop={8}>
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
              onChangeText={setConfirmPassword}
              secureTextEntry={!showPassword}
              autoCapitalize="none"
              containerStyle={styles.inputGap}
            />
          ) : null}

          <Button
            title={isSignUp ? 'Create Account' : 'Log In'}
            variant="primary"
            size="lg"
            fullWidth
            loading={submitting}
            disabled={submitting}
            onPress={isSignUp ? handleSignUp : handleSignIn}
            style={styles.submitPillBtn}
          />

          <Pressable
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
  pressedScale: {
    opacity: 0.9,
    transform: [{ scale: 0.985 }],
  },
  // Welcome Step
  welcomeRoot: {
    flex: 1,
    backgroundColor: Colors.surface,
  },
  welcomeHero: {
    flex: 1,
    backgroundColor: Colors.heroDark,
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
  // Options Step
  optionsRoot: {
    flex: 1,
    backgroundColor: Colors.heroDark,
    justifyContent: 'space-between',
  },
  optionsTopBar: {
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.sm,
  },
  optionsBackBtn: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  optionsBrandBlock: {
    paddingTop: Spacing.huge + 8,
    alignItems: 'center',
    gap: Spacing.xs,
  },
  optionsActions: {
    paddingHorizontal: Spacing.xxl,
    paddingBottom: Spacing.xxxl,
    gap: Spacing.md,
  },
  optionsErrorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    backgroundColor: 'rgba(239, 68, 68, 0.16)',
    borderWidth: 1,
    borderColor: 'rgba(248, 113, 113, 0.4)',
    borderRadius: BorderRadius.md,
    padding: Spacing.md,
  },
  optionsErrorText: {
    flex: 1,
    fontSize: Typography.sizes.xs,
    color: '#FECACA',
    lineHeight: Typography.lineHeights.xs,
  },
  btnDisabled: {
    opacity: 0.7,
  },
  whitePillBtn: {
    backgroundColor: Colors.surface,
    borderRadius: BorderRadius.full,
    paddingVertical: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.sm + 2,
    ...Shadows.subtle,
  },
  whitePillBtnText: {
    color: Colors.textPrimary,
    fontSize: Typography.sizes.sm,
    fontWeight: Typography.weights.semibold,
  },
  cobaltPillBtn: {
    backgroundColor: Colors.accent,
    borderRadius: BorderRadius.full,
    paddingVertical: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.sm,
  },
  cobaltPillBtnText: {
    color: Colors.textInverse,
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
    backgroundColor: 'rgba(255, 255, 255, 0.16)',
  },
  orText: {
    fontSize: Typography.sizes.xs,
    color: '#94A3B8',
  },
  // Email Form Step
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
    borderRadius: BorderRadius.full,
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
