import React, { useState, useRef, useEffect } from 'react';
import {
  StyleSheet,
  Text,
  View,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Pressable,
  ImageBackground,
  Alert,
  Animated,
  useWindowDimensions,
  LayoutChangeEvent,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import {
  Colors,
  Spacing,
  BorderRadius,
  Typography,
  Shadows,
} from '@/constants/theme';
import { Button } from './Button';
import { TextInput } from './TextInput';
import { ErrorMessage } from './ErrorMessage';
import { useAuth } from '@/contexts/AuthContext';
import { validateUsername } from '@/services/profile';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const HERO_BG = require('../../assets/auth-hero-bg.jpg');

interface AuthScreenProps {
  initialMode?: 'login' | 'register';
}

export function AuthScreen({ initialMode = 'login' }: AuthScreenProps) {
  const insets = useSafeAreaInsets();
  const { width: windowWidth, height: windowHeight } = useWindowDimensions();
  const { signIn, signUp } = useAuth();

  const [mode, setMode] = useState<'login' | 'register'>(initialMode);
  const [segmentContainerWidth, setSegmentContainerWidth] = useState<number>(0);

  // Animation values
  const tabAnim = useRef(new Animated.Value(initialMode === 'register' ? 1 : 0)).current;
  const formAnim = useRef(new Animated.Value(initialMode === 'register' ? 1 : 0)).current;

  // Sync if initialMode changes externally
  useEffect(() => {
    switchMode(initialMode);
  }, [initialMode]);

  // Form width inside panelCard (paddingHorizontal is Spacing.xl on each side)
  const formWidth = Math.max(windowWidth - Spacing.xl * 2, 280);
  const minPanelHeight = Math.max(windowHeight - 240, 620);

  // --- LOGIN STATE ---
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(false);
  const [loginLoading, setLoginLoading] = useState(false);
  const [loginError, setLoginError] = useState<string | null>(null);
  const [loginEmailError, setLoginEmailError] = useState<string | undefined>(undefined);
  const [loginPasswordError, setLoginPasswordError] = useState<string | undefined>(undefined);

  // --- REGISTER STATE ---
  const [regUsername, setRegUsername] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [regConfirmPassword, setRegConfirmPassword] = useState('');
  const [regLoading, setRegLoading] = useState(false);
  const [regError, setRegError] = useState<string | null>(null);
  const [confirmationNotice, setConfirmationNotice] = useState<string | null>(null);
  const [regUsernameError, setRegUsernameError] = useState<string | undefined>(undefined);
  const [regEmailError, setRegEmailError] = useState<string | undefined>(undefined);
  const [regPasswordError, setRegPasswordError] = useState<string | undefined>(undefined);
  const [regConfirmPasswordError, setRegConfirmPasswordError] = useState<string | undefined>(undefined);

  // --- MODE SWITCH WITH SMOOTH SLIDE ANIMATION ---
  const switchMode = (targetMode: 'login' | 'register') => {
    if (targetMode === mode) return;
    setMode(targetMode);

    const toValue = targetMode === 'register' ? 1 : 0;
    Animated.parallel([
      Animated.spring(tabAnim, {
        toValue,
        tension: 80,
        friction: 10,
        useNativeDriver: true,
      }),
      Animated.spring(formAnim, {
        toValue,
        tension: 75,
        friction: 11,
        useNativeDriver: true,
      }),
    ]).start();
  };

  // --- SOCIAL AUTH DIALOG ---
  const handleSocialAuth = (provider: 'Google' | 'Facebook') => {
    const action = mode === 'login' ? 'Sign-In' : 'Sign-Up';
    Alert.alert(
      `${provider} ${action}`,
      `Single Sign-On with ${provider} is scheduled for Phase 2. For this capstone defense, please ${
        mode === 'login' ? 'sign in' : 'register'
      } with your email credentials.`,
      [{ text: 'Got it' }]
    );
  };

  // --- FORGOT PASSWORD ---
  const handleForgotPassword = () => {
    Alert.alert(
      'Password Recovery',
      'If you forgot your password, please contact the Barangay Tinago Hall IT Helpdesk or check your registered email for account recovery.',
      [{ text: 'OK' }]
    );
  };

  // --- LOGIN SUBMIT ---
  const handleLoginSubmit = async () => {
    let isValid = true;
    if (!loginEmail.trim()) {
      setLoginEmailError('Email is required.');
      isValid = false;
    } else if (!EMAIL_REGEX.test(loginEmail.trim())) {
      setLoginEmailError('Please enter a valid email address.');
      isValid = false;
    }

    if (!loginPassword) {
      setLoginPasswordError('Password is required.');
      isValid = false;
    }

    if (!isValid) return;

    setLoginLoading(true);
    setLoginError(null);

    try {
      const { error } = await signIn(loginEmail.trim(), loginPassword);
      if (error) {
        setLoginError(error.message);
      }
    } catch (err: any) {
      setLoginError(err?.message || 'Failed to sign in. Please try again.');
    } finally {
      setLoginLoading(false);
    }
  };

  // --- REGISTER SUBMIT ---
  const handleRegisterSubmit = async () => {
    let isValid = true;

    const trimmedUsername = regUsername.trim();
    if (!trimmedUsername) {
      setRegUsernameError('Username is required.');
      isValid = false;
    } else {
      const userRes = validateUsername(trimmedUsername);
      if (!userRes.isValid) {
        setRegUsernameError(userRes.error || 'Invalid username');
        isValid = false;
      }
    }

    const trimmedEmail = regEmail.trim();
    if (!trimmedEmail) {
      setRegEmailError('Email is required.');
      isValid = false;
    } else if (!EMAIL_REGEX.test(trimmedEmail)) {
      setRegEmailError('Please enter a valid email address.');
      isValid = false;
    }

    if (!regPassword) {
      setRegPasswordError('Password is required.');
      isValid = false;
    } else if (regPassword.length < 6) {
      setRegPasswordError('Password must be at least 6 characters.');
      isValid = false;
    }

    if (!regConfirmPassword) {
      setRegConfirmPasswordError('Please confirm your password.');
      isValid = false;
    } else if (regPassword !== regConfirmPassword) {
      setRegConfirmPasswordError('Passwords do not match.');
      isValid = false;
    }

    if (!isValid) return;

    setRegLoading(true);
    setRegError(null);
    setConfirmationNotice(null);

    try {
      const { error, requiresEmailConfirmation } = await signUp(
        trimmedEmail,
        regPassword,
        trimmedUsername
      );

      if (error) {
        setRegError(error.message);
      } else if (requiresEmailConfirmation) {
        setConfirmationNotice(
          'Account created! Please check your email to confirm your account before logging in.'
        );
      }
    } catch (err: any) {
      setRegError(err?.message || 'Failed to register account. Please try again.');
    } finally {
      setRegLoading(false);
    }
  };

  // Measured width for animated segmented tab indicator
  const onSegmentLayout = (e: LayoutChangeEvent) => {
    setSegmentContainerWidth(e.nativeEvent.layout.width);
  };
  const tabWidth = segmentContainerWidth > 0 ? (segmentContainerWidth - 8) / 2 : 0;

  return (
    <View style={styles.screen}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.keyboardView}
      >
        <ScrollView
          style={styles.scrollView}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          bounces={false}
        >
          {/* Top Hero Section */}
          <ImageBackground
            source={HERO_BG}
            resizeMode="cover"
            style={[styles.heroBackground, { paddingTop: Math.max(insets.top + 16, 44) }]}
          >
            <View style={styles.heroOverlay} />

            <View style={styles.heroContent}>
              {/* FixMo Logo & Badge */}
              <View style={styles.brandRow}>
                <View style={styles.brandLogoCircle}>
                  <Ionicons name="construct" size={20} color={Colors.surface} />
                  <View style={styles.cameraDot}>
                    <Ionicons name="camera" size={10} color={Colors.surface} />
                  </View>
                </View>
                <View style={styles.brandTagBadge}>
                  <Text style={styles.brandTagText}>Barangay Tinago Network</Text>
                </View>
              </View>

              {/* Smooth Cross-Fade Heading & Subtitle */}
              <View style={styles.heroTitlesWrapper}>
                <Animated.View
                  style={[
                    styles.heroTitleBlock,
                    {
                      opacity: formAnim.interpolate({
                        inputRange: [0, 1],
                        outputRange: [1, 0],
                      }),
                    },
                  ]}
                  pointerEvents={mode === 'login' ? 'auto' : 'none'}
                >
                  <Text style={styles.heroTitle}>Welcome to FixMo</Text>
                  <Text style={styles.heroSubtitle}>
                    Camera-driven AI diagnostics and trusted skilled worker matching in Barangay Tinago
                  </Text>
                </Animated.View>

                <Animated.View
                  style={[
                    styles.heroTitleBlock,
                    {
                      opacity: formAnim.interpolate({
                        inputRange: [0, 1],
                        outputRange: [0, 1],
                      }),
                    },
                  ]}
                  pointerEvents={mode === 'register' ? 'auto' : 'none'}
                >
                  <Text style={styles.heroTitle}>Join FixMo Tinago</Text>
                  <Text style={styles.heroSubtitle}>
                    Register as a resident seeker to request repairs or sign up as a skilled worker.
                  </Text>
                </Animated.View>
              </View>
            </View>
          </ImageBackground>

          {/* Overlapping White Authentication Panel */}
          <View style={[styles.panelCard, { minHeight: minPanelHeight }]}>
            {/* Animated Segmented Switch */}
            <View style={styles.segmentedContainer} onLayout={onSegmentLayout}>
              {tabWidth > 0 && (
                <Animated.View
                  style={[
                    styles.segmentedIndicator,
                    {
                      width: tabWidth,
                      transform: [
                        {
                          translateX: tabAnim.interpolate({
                            inputRange: [0, 1],
                            outputRange: [0, tabWidth],
                          }),
                        },
                      ],
                    },
                  ]}
                />
              )}

              <Pressable
                onPress={() => switchMode('login')}
                style={styles.segmentedTab}
                accessibilityRole="tab"
                accessibilityLabel="Switch to Log In"
              >
                <Text
                  style={[
                    styles.segmentedText,
                    mode === 'login' && styles.segmentedTextActive,
                  ]}
                >
                  Log In
                </Text>
              </Pressable>

              <Pressable
                onPress={() => switchMode('register')}
                style={styles.segmentedTab}
                accessibilityRole="tab"
                accessibilityLabel="Switch to Sign Up"
              >
                <Text
                  style={[
                    styles.segmentedText,
                    mode === 'register' && styles.segmentedTextActive,
                  ]}
                >
                  Sign Up
                </Text>
              </Pressable>
            </View>

            {/* Sliding Form Carousel Container */}
            <View style={[styles.carouselClipper, { width: formWidth }]}>
              <Animated.View
                style={[
                  styles.carouselRow,
                  {
                    width: formWidth * 2,
                    transform: [
                      {
                        translateX: formAnim.interpolate({
                          inputRange: [0, 1],
                          outputRange: [0, -formWidth],
                        }),
                      },
                    ],
                  },
                ]}
              >
                {/* === COLUMN 1: LOG IN FORM === */}
                <View style={[styles.formColumn, { width: formWidth }]}>
                  {loginError ? (
                    <ErrorMessage
                      message={loginError}
                      variant="inline"
                      style={styles.errorBanner}
                    />
                  ) : null}

                  <TextInput
                    label="Email Address"
                    placeholder="name@example.com"
                    value={loginEmail}
                    onChangeText={(text) => {
                      setLoginEmail(text);
                      if (loginEmailError) setLoginEmailError(undefined);
                    }}
                    errorText={loginEmailError}
                    keyboardType="email-address"
                    autoCapitalize="none"
                    autoCorrect={false}
                    autoComplete="email"
                    textContentType="emailAddress"
                    editable={!loginLoading}
                    leftIcon={<Ionicons name="mail-outline" size={18} color={Colors.textSecondary} />}
                    wrapperStyle={styles.roundedInputWrapper}
                    required
                  />

                  <TextInput
                    label="Password"
                    placeholder="Enter your password"
                    value={loginPassword}
                    onChangeText={(text) => {
                      setLoginPassword(text);
                      if (loginPasswordError) setLoginPasswordError(undefined);
                    }}
                    errorText={loginPasswordError}
                    isPassword
                    autoCapitalize="none"
                    autoCorrect={false}
                    autoComplete="current-password"
                    textContentType="password"
                    editable={!loginLoading}
                    leftIcon={<Ionicons name="lock-closed-outline" size={18} color={Colors.textSecondary} />}
                    wrapperStyle={styles.roundedInputWrapper}
                    required
                  />

                  {/* Remember Me & Forgot Password */}
                  <View style={styles.optionsRow}>
                    <Pressable
                      onPress={() => setRememberMe(!rememberMe)}
                      style={styles.rememberMeRow}
                      accessibilityRole="checkbox"
                      accessibilityState={{ checked: rememberMe }}
                    >
                      <View style={[styles.checkbox, rememberMe && styles.checkboxChecked]}>
                        {rememberMe && (
                          <Ionicons name="checkmark" size={12} color={Colors.surface} />
                        )}
                      </View>
                      <Text style={styles.rememberMeText}>Remember me</Text>
                    </Pressable>

                    <Pressable
                      onPress={handleForgotPassword}
                      hitSlop={8}
                      accessibilityRole="button"
                      accessibilityLabel="Forgot Password"
                    >
                      <Text style={styles.forgotPasswordText}>Forgot Password ?</Text>
                    </Pressable>
                  </View>

                  {/* Primary Action Button */}
                  <Button
                    title="Log In"
                    variant="primary"
                    size="lg"
                    fullWidth
                    loading={loginLoading}
                    disabled={loginLoading}
                    onPress={handleLoginSubmit}
                    style={styles.submitBtn}
                  />

                  {/* Or Divider */}
                  <View style={styles.dividerRow}>
                    <View style={styles.dividerLine} />
                    <Text style={styles.dividerText}>Or</Text>
                    <View style={styles.dividerLine} />
                  </View>

                  {/* Social Logins */}
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Continue with Google"
                    onPress={() => handleSocialAuth('Google')}
                    style={({ pressed }) => [
                      styles.socialButton,
                      pressed && styles.socialButtonPressed,
                    ]}
                  >
                    <Ionicons name="logo-google" size={18} color="#EA4335" />
                    <Text style={styles.socialButtonText}>Continue with Google</Text>
                  </Pressable>

                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Continue with Facebook"
                    onPress={() => handleSocialAuth('Facebook')}
                    style={({ pressed }) => [
                      styles.socialButton,
                      pressed && styles.socialButtonPressed,
                    ]}
                  >
                    <Ionicons name="logo-facebook" size={20} color="#1877F2" />
                    <Text style={styles.socialButtonText}>Continue with Facebook</Text>
                  </Pressable>
                </View>

                {/* === COLUMN 2: REGISTER FORM === */}
                <View style={[styles.formColumn, { width: formWidth }]}>
                  {regError ? (
                    <ErrorMessage
                      message={regError}
                      variant="inline"
                      style={styles.errorBanner}
                    />
                  ) : null}

                  {confirmationNotice ? (
                    <View style={styles.noticeBox}>
                      <Ionicons name="mail-unread" size={20} color={Colors.success} />
                      <View style={styles.noticeTextColumn}>
                        <Text style={styles.noticeTitle}>Confirmation Email Sent</Text>
                        <Text style={styles.noticeDesc}>{confirmationNotice}</Text>
                      </View>
                    </View>
                  ) : null}

                  <TextInput
                    label="Username"
                    placeholder="e.g. juan_delacruz"
                    value={regUsername}
                    onChangeText={(text) => {
                      setRegUsername(text);
                      if (regUsernameError) setRegUsernameError(undefined);
                    }}
                    errorText={regUsernameError}
                    autoCapitalize="none"
                    autoCorrect={false}
                    editable={!regLoading}
                    leftIcon={<Ionicons name="person-outline" size={18} color={Colors.textSecondary} />}
                    wrapperStyle={styles.roundedInputWrapper}
                    required
                  />

                  <TextInput
                    label="Email Address"
                    placeholder="name@example.com"
                    value={regEmail}
                    onChangeText={(text) => {
                      setRegEmail(text);
                      if (regEmailError) setRegEmailError(undefined);
                    }}
                    errorText={regEmailError}
                    keyboardType="email-address"
                    autoCapitalize="none"
                    autoCorrect={false}
                    autoComplete="email"
                    textContentType="emailAddress"
                    editable={!regLoading}
                    leftIcon={<Ionicons name="mail-outline" size={18} color={Colors.textSecondary} />}
                    wrapperStyle={styles.roundedInputWrapper}
                    required
                  />

                  <TextInput
                    label="Password"
                    placeholder="At least 6 characters"
                    value={regPassword}
                    onChangeText={(text) => {
                      setRegPassword(text);
                      if (regPasswordError) setRegPasswordError(undefined);
                    }}
                    errorText={regPasswordError}
                    isPassword
                    autoCapitalize="none"
                    autoCorrect={false}
                    editable={!regLoading}
                    leftIcon={<Ionicons name="lock-closed-outline" size={18} color={Colors.textSecondary} />}
                    wrapperStyle={styles.roundedInputWrapper}
                    required
                  />

                  <TextInput
                    label="Confirm Password"
                    placeholder="Re-enter your password"
                    value={regConfirmPassword}
                    onChangeText={(text) => {
                      setRegConfirmPassword(text);
                      if (regConfirmPasswordError) setRegConfirmPasswordError(undefined);
                    }}
                    errorText={regConfirmPasswordError}
                    isPassword
                    autoCapitalize="none"
                    autoCorrect={false}
                    editable={!regLoading}
                    leftIcon={<Ionicons name="lock-closed-outline" size={18} color={Colors.textSecondary} />}
                    wrapperStyle={styles.roundedInputWrapper}
                    required
                  />

                  {/* Primary Action Button */}
                  <Button
                    title="Create Account"
                    variant="primary"
                    size="lg"
                    fullWidth
                    loading={regLoading}
                    disabled={regLoading}
                    onPress={handleRegisterSubmit}
                    style={styles.submitBtn}
                  />

                  {/* Or Divider */}
                  <View style={styles.dividerRow}>
                    <View style={styles.dividerLine} />
                    <Text style={styles.dividerText}>Or</Text>
                    <View style={styles.dividerLine} />
                  </View>

                  {/* Social Logins */}
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Continue with Google"
                    onPress={() => handleSocialAuth('Google')}
                    style={({ pressed }) => [
                      styles.socialButton,
                      pressed && styles.socialButtonPressed,
                    ]}
                  >
                    <Ionicons name="logo-google" size={18} color="#EA4335" />
                    <Text style={styles.socialButtonText}>Continue with Google</Text>
                  </Pressable>

                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Continue with Facebook"
                    onPress={() => handleSocialAuth('Facebook')}
                    style={({ pressed }) => [
                      styles.socialButton,
                      pressed && styles.socialButtonPressed,
                    ]}
                  >
                    <Ionicons name="logo-facebook" size={20} color="#1877F2" />
                    <Text style={styles.socialButtonText}>Continue with Facebook</Text>
                  </Pressable>
                </View>
              </Animated.View>
            </View>

            {/* Official Community Footer */}
            <View style={[styles.footerContainer, { paddingBottom: Math.max(insets.bottom + 12, 28) }]}>
              <View style={styles.sealRow}>
                <Ionicons name="shield-checkmark-outline" size={14} color={Colors.textSecondary} />
                <Text style={styles.footerNote}>
                  Official Barangay Tinago Skilled Trades Utility
                </Text>
              </View>
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: Colors.surface,
  },
  keyboardView: {
    flex: 1,
  },
  scrollView: {
    flex: 1,
    backgroundColor: Colors.surface,
  },
  scrollContent: {
    flexGrow: 1,
    backgroundColor: Colors.surface,
  },
  heroBackground: {
    width: '100%',
    minHeight: 270,
    justifyContent: 'flex-start',
    position: 'relative',
    flexShrink: 0,
    backgroundColor: '#0F172A',
  },
  heroOverlay: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(15, 23, 42, 0.76)',
  },
  heroContent: {
    paddingHorizontal: Spacing.xl,
    paddingTop: Spacing.sm,
    paddingBottom: Spacing.xxl + 8,
    zIndex: 1,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    marginBottom: Spacing.md,
  },
  brandLogoCircle: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: Colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 0.3)',
    position: 'relative',
  },
  cameraDot: {
    position: 'absolute',
    bottom: -2,
    right: -2,
    backgroundColor: '#0F172A',
    width: 16,
    height: 16,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.4)',
  },
  brandTagBadge: {
    backgroundColor: 'rgba(255, 255, 255, 0.15)',
    paddingHorizontal: Spacing.sm,
    paddingVertical: 3,
    borderRadius: BorderRadius.full,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.2)',
  },
  brandTagText: {
    color: Colors.surface,
    fontSize: Typography.sizes.xxs,
    fontWeight: Typography.weights.semibold,
    letterSpacing: 0.5,
    textTransform: 'uppercase',
  },
  heroTitlesWrapper: {
    position: 'relative',
    minHeight: 64,
  },
  heroTitleBlock: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
  },
  heroTitle: {
    fontSize: 28,
    fontWeight: Typography.weights.bold,
    color: Colors.surface,
    letterSpacing: -0.5,
    marginBottom: 6,
  },
  heroSubtitle: {
    fontSize: Typography.sizes.xs,
    color: 'rgba(255, 255, 255, 0.85)',
    lineHeight: 18,
    maxWidth: 310,
  },
  panelCard: {
    flex: 1,
    flexGrow: 1,
    backgroundColor: Colors.surface,
    borderTopLeftRadius: 32,
    borderTopRightRadius: 32,
    marginTop: -26,
    paddingHorizontal: Spacing.xl,
    paddingTop: Spacing.xl,
    ...Shadows.elevated,
  },
  segmentedContainer: {
    flexDirection: 'row',
    backgroundColor: Colors.surfaceSecondary,
    borderRadius: BorderRadius.full,
    padding: 4,
    marginBottom: Spacing.lg,
    position: 'relative',
    height: 48,
    alignItems: 'center',
  },
  segmentedIndicator: {
    position: 'absolute',
    top: 4,
    left: 4,
    bottom: 4,
    backgroundColor: Colors.surface,
    borderRadius: BorderRadius.full,
    ...Shadows.subtle,
  },
  segmentedTab: {
    flex: 1,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: BorderRadius.full,
    zIndex: 1,
  },
  segmentedText: {
    fontSize: Typography.sizes.sm,
    fontWeight: Typography.weights.medium,
    color: Colors.textSecondary,
  },
  segmentedTextActive: {
    color: Colors.accent,
    fontWeight: Typography.weights.bold,
  },
  carouselClipper: {
    overflow: 'hidden',
  },
  carouselRow: {
    flexDirection: 'row',
  },
  formColumn: {
    paddingHorizontal: 0,
  },
  errorBanner: {
    marginBottom: Spacing.md,
  },
  noticeBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: Colors.successLight,
    borderWidth: 1,
    borderColor: Colors.successBorder,
    borderRadius: BorderRadius.lg,
    padding: Spacing.md,
    marginBottom: Spacing.md,
    gap: Spacing.sm,
  },
  noticeTextColumn: {
    flex: 1,
  },
  noticeTitle: {
    fontSize: Typography.sizes.xs,
    fontWeight: Typography.weights.bold,
    color: Colors.successDark,
  },
  noticeDesc: {
    fontSize: Typography.sizes.xxs,
    color: Colors.textSecondary,
    lineHeight: 16,
    marginTop: 2,
  },
  roundedInputWrapper: {
    borderRadius: BorderRadius.full,
    minHeight: 52,
    paddingHorizontal: Spacing.lg,
  },
  optionsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 2,
    marginBottom: Spacing.lg,
  },
  rememberMeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
  },
  checkbox: {
    width: 18,
    height: 18,
    borderRadius: BorderRadius.xs,
    borderWidth: 1.5,
    borderColor: Colors.border,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.surface,
  },
  checkboxChecked: {
    backgroundColor: Colors.accent,
    borderColor: Colors.accent,
  },
  rememberMeText: {
    fontSize: Typography.sizes.xs,
    color: Colors.textSecondary,
    fontWeight: Typography.weights.medium,
  },
  forgotPasswordText: {
    fontSize: Typography.sizes.xs,
    color: Colors.accent,
    fontWeight: Typography.weights.semibold,
  },
  submitBtn: {
    borderRadius: BorderRadius.full,
    minHeight: 52,
    marginBottom: 0,
  },
  dividerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginVertical: 16,
  },
  dividerLine: {
    flex: 1,
    height: 1,
    backgroundColor: '#E2E8F0',
  },
  dividerText: {
    fontSize: Typography.sizes.xs,
    color: '#94A3B8',
    paddingHorizontal: Spacing.md,
    fontWeight: Typography.weights.medium,
  },
  socialButton: {
    height: 50,
    borderRadius: BorderRadius.full,
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
    backgroundColor: Colors.surface,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    marginBottom: 10,
  },
  socialButtonPressed: {
    backgroundColor: Colors.surfaceSecondary,
  },
  socialButtonText: {
    fontSize: Typography.sizes.sm,
    fontWeight: Typography.weights.semibold,
    color: '#1E293B',
  },
  footerContainer: {
    alignItems: 'center',
    marginTop: 'auto',
    paddingTop: Spacing.lg,
  },
  sealRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  footerNote: {
    fontSize: Typography.sizes.xxs,
    color: Colors.textTertiary,
    textAlign: 'center',
  },
});
