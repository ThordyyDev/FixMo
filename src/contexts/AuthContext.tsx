import React, {
  createContext,
  useContext,
  useEffect,
  useState,
  useMemo,
  useCallback,
  useRef,
} from 'react';
import { Platform } from 'react-native';
import Constants, { ExecutionEnvironment } from 'expo-constants';
import * as Linking from 'expo-linking';
import * as WebBrowser from 'expo-web-browser';
import { makeRedirectUri } from 'expo-auth-session';
import { User, Session, AuthError } from '@supabase/supabase-js';
import { supabase } from '@/services/supabase';
import {
  getProfile,
  createProfile,
  normalizeUsername,
  validateAge,
  validatePhoneNumber,
  validateUsername,
} from '@/services/profile';
import { createWorkerProfile, getWorkerProfile } from '@/services/workerProfile';
import { addWorkerService } from '@/services/workerServices';
import { CompleteOnboardingInput, Profile } from '@/types';

// Required on Web/Native so expo-web-browser completes OAuth redirect sessions
WebBrowser.maybeCompleteAuthSession();

export interface AuthResponse {
  user: User | null;
  session: Session | null;
  profile?: Profile | null;
  error: Error | null;
  requiresEmailConfirmation?: boolean;
  cancelled?: boolean;
}

export interface OnboardingResponse {
  profile: Profile | null;
  error: Error | null;
}

export interface AuthContextType {
  user: User | null;
  session: Session | null;
  profile: Profile | null;
  loading: boolean;
  profileLoading: boolean;
  needsOnboarding: boolean;
  signIn: (email: string, password: string) => Promise<AuthResponse>;
  signUp: (email: string, password: string, username: string) => Promise<AuthResponse>;
  signInWithGoogle: () => Promise<AuthResponse>;
  completeRoleOnboarding: (input: CompleteOnboardingInput) => Promise<OnboardingResponse>;
  signOut: () => Promise<{ error: Error | null }>;
  refreshSession: () => Promise<void>;
  refreshProfile: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

/**
 * Extracts query and hash parameters from an OAuth callback URL.
 */
function parseOAuthCallbackParams(url: string): Record<string, string> {
  const params: Record<string, string> = {};

  const queryIndex = url.indexOf('?');
  const hashIndex = url.indexOf('#');

  const queryStr =
    queryIndex !== -1
      ? url.slice(queryIndex + 1, hashIndex !== -1 && hashIndex > queryIndex ? hashIndex : undefined)
      : '';
  const hashStr = hashIndex !== -1 ? url.slice(hashIndex + 1) : '';

  for (const part of [queryStr, hashStr]) {
    if (!part) continue;
    for (const pair of part.split('&')) {
      const eqIdx = pair.indexOf('=');
      if (eqIdx === -1) continue;
      const key = decodeURIComponent(pair.slice(0, eqIdx));
      const val = decodeURIComponent(pair.slice(eqIdx + 1).replace(/\+/g, ' '));
      if (key) params[key] = val;
    }
  }

  return params;
}

/**
 * Normalizes an Expo Go URI (exp:// or exps://) into an exp://.../auth/callback URI
 * that Android Chrome Custom Tabs can route back into Expo Go.
 */
function toExpoGoCallbackUri(rawUri: string): string {
  const normalized = rawUri
    .trim()
    .replace(/^exps:\/\//i, 'exp://')
    .replace(/\/--\/?.*$/, '')
    .replace(/\/+$/, '');
  return `${normalized}/--/auth/callback`;
}

/**
 * Resolves the native OAuth redirect URI across Expo Go (LAN or ngrok tunnel)
 * and standalone/development builds (`fixmo://auth/callback`).
 */
function resolveNativeOAuthRedirectUri(): string {
  const defaultUri = makeRedirectUri({ path: 'auth/callback' });

  const runningInExpoGo =
    Constants.executionEnvironment === ExecutionEnvironment.StoreClient ||
    Constants.appOwnership === 'expo' ||
    Boolean(Constants.expoGoConfig);

  if (!runningInExpoGo && !defaultUri.startsWith('exp://') && !defaultUri.startsWith('exps://')) {
    return defaultUri;
  }

  // In Expo Go, never return fixmo:// (Expo Go only intercepts exp:// / exps:// links).
  const baseUri = makeRedirectUri();
  if (baseUri.startsWith('exp://') || baseUri.startsWith('exps://')) {
    return toExpoGoCallbackUri(baseUri);
  }

  if (
    typeof Constants.linkingUri === 'string' &&
    (Constants.linkingUri.startsWith('exp://') || Constants.linkingUri.startsWith('exps://'))
  ) {
    return toExpoGoCallbackUri(Constants.linkingUri);
  }

  if (
    typeof Constants.experienceUrl === 'string' &&
    (Constants.experienceUrl.startsWith('exp://') || Constants.experienceUrl.startsWith('exps://'))
  ) {
    return toExpoGoCallbackUri(Constants.experienceUrl);
  }

  const hostUri = Constants.expoConfig?.hostUri || Constants.expoGoConfig?.debuggerHost;
  if (typeof hostUri === 'string' && hostUri.trim().length > 0) {
    const cleanHost = hostUri.trim().replace(/^[a-zA-Z0-9+.-]+:\/\//, '').replace(/\/+$/, '');
    return `exp://${cleanHost}/--/auth/callback`;
  }

  return defaultUri;
}

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [session, setSession] = useState<Session | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [profileLoading, setProfileLoading] = useState<boolean>(false);
  const lastHandledOAuthUrlRef = useRef<string | null>(null);

  /**
   * Loads the user's profile from public.profiles WITHOUT auto-creating a row.
   * Users without a profile row are routed to /auth/role-select for onboarding.
   */
  const loadProfileOnly = useCallback(async (currentUser: User): Promise<Profile | null> => {
    setProfileLoading(true);
    try {
      const { data: existingProfile, error: fetchError } = await getProfile(currentUser.id);

      if (fetchError && __DEV__) {
        console.warn('[FixMo Profile] Note while checking profile:', fetchError.message);
      }

      setProfile(existingProfile ?? null);
      return existingProfile ?? null;
    } catch (err: unknown) {
      if (__DEV__) {
        console.warn('[FixMo Profile] Error in loadProfileOnly:', err);
      }
      setProfile(null);
      return null;
    } finally {
      setProfileLoading(false);
    }
  }, []);

  const consumeNativeOAuthUrl = useCallback(
    async (
      url: string
    ): Promise<{ session: Session | null; user: User | null; error: Error | null }> => {
      if (lastHandledOAuthUrlRef.current === url) {
        const { data } = await supabase.auth.getSession();
        return {
          session: data.session,
          user: data.session?.user ?? null,
          error: null,
        };
      }

      const callbackParams = parseOAuthCallbackParams(url);

      if (callbackParams.error || callbackParams.error_description) {
        lastHandledOAuthUrlRef.current = url;
        return {
          session: null,
          user: null,
          error: new Error(
            callbackParams.error_description ||
              callbackParams.error ||
              'Google Sign-In was declined.'
          ),
        };
      }

      if (callbackParams.code) {
        lastHandledOAuthUrlRef.current = url;
        const { data: exchangeData, error: exchangeError } =
          await supabase.auth.exchangeCodeForSession(callbackParams.code);

        if (exchangeError) {
          return {
            session: null,
            user: null,
            error: new Error(formatAuthError(exchangeError)),
          };
        }

        return {
          session: exchangeData.session,
          user: exchangeData.user,
          error: null,
        };
      }

      if (callbackParams.access_token && callbackParams.refresh_token) {
        lastHandledOAuthUrlRef.current = url;
        const { data: sessionData, error: sessionError } = await supabase.auth.setSession({
          access_token: callbackParams.access_token,
          refresh_token: callbackParams.refresh_token,
        });

        if (sessionError) {
          return {
            session: null,
            user: null,
            error: new Error(formatAuthError(sessionError)),
          };
        }

        return {
          session: sessionData.session,
          user: sessionData.user,
          error: null,
        };
      }

      return {
        session: null,
        user: null,
        error: null,
      };
    },
    []
  );

  useEffect(() => {
    let isMounted = true;

    const initializeAuth = async () => {
      try {
        const { data, error } = await supabase.auth.getSession();
        if (error && __DEV__) {
          console.warn('[FixMo Auth] Error restoring session:', error.message);
        }

        if (!isMounted) return;

        setSession(data.session);
        setUser(data.session?.user ?? null);

        if (data.session?.user) {
          await loadProfileOnly(data.session.user);
        } else {
          setProfile(null);
        }
      } catch (err) {
        if (__DEV__) {
          console.warn('[FixMo Auth] Unexpected error initializing session:', err);
        }
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    };

    void initializeAuth();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(async (_event, currentSession) => {
      if (!isMounted) return;

      if (currentSession?.user) {
        setProfileLoading(true);
        setSession(currentSession);
        setUser(currentSession.user);
        setLoading(false);
        await loadProfileOnly(currentSession.user);
      } else {
        setSession(null);
        setUser(null);
        setProfile(null);
        setProfileLoading(false);
        setLoading(false);
      }
    });

    // Native deep-link listener: captures OAuth callback URLs even if Android
    // opens Expo Go directly via intent rather than resolving openAuthSessionAsync.
    const handleNativeAuthDeepLink = async (url: string | null) => {
      if (!url || Platform.OS === 'web') return;
      if (!url.includes('access_token=') && !url.includes('code=')) return;
      await consumeNativeOAuthUrl(url);
      Linking.clearInitialURL();
    };

    const linkSub =
      Platform.OS !== 'web'
        ? Linking.addEventListener('url', ({ url }) => {
            void handleNativeAuthDeepLink(url);
          })
        : null;

    if (Platform.OS !== 'web') {
      void Linking.getInitialURL().then((initialUrl) => {
        void handleNativeAuthDeepLink(initialUrl);
      });
    }

    return () => {
      isMounted = false;
      subscription.unsubscribe();
      linkSub?.remove();
    };
  }, [loadProfileOnly, consumeNativeOAuthUrl]);

  const refreshProfile = useCallback(async (): Promise<void> => {
    if (!user) {
      setProfile(null);
      return;
    }
    await loadProfileOnly(user);
  }, [user, loadProfileOnly]);

  const signIn = useCallback(
    async (email: string, password: string): Promise<AuthResponse> => {
      try {
        const { data, error } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });

        if (error) {
          return {
            user: null,
            session: null,
            error: new Error(formatAuthError(error)),
          };
        }

        let loadedProfile: Profile | null = null;
        if (data.user) {
          loadedProfile = await loadProfileOnly(data.user);
        }

        return {
          user: data.user,
          session: data.session,
          profile: loadedProfile,
          error: null,
        };
      } catch (err: unknown) {
        const message =
          err instanceof Error ? err.message : 'An unexpected error occurred during sign in.';
        return {
          user: null,
          session: null,
          error: new Error(message),
        };
      }
    },
    [loadProfileOnly]
  );

  const signUp = useCallback(
    async (email: string, password: string, username: string): Promise<AuthResponse> => {
      const cleanUsername = normalizeUsername(username);

      try {
        // Store desired username in user_metadata; profile row is created in Role Onboarding
        const { data, error } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: {
            data: {
              username: cleanUsername,
            },
          },
        });

        if (error) {
          return {
            user: null,
            session: null,
            error: new Error(formatAuthError(error)),
          };
        }

        const requiresEmailConfirmation = !!data.user && !data.session;

        // Do NOT auto-create public.profiles here; authenticated new users proceed to /auth/role-select
        if (data.session && data.user) {
          setSession(data.session);
          setUser(data.user);
          setProfile(null);
        }

        return {
          user: data.user,
          session: data.session,
          profile: null,
          error: null,
          requiresEmailConfirmation,
        };
      } catch (err: unknown) {
        const message =
          err instanceof Error ? err.message : 'An unexpected error occurred during registration.';
        return {
          user: null,
          session: null,
          error: new Error(message),
        };
      }
    },
    []
  );

  const signInWithGoogle = useCallback(async (): Promise<AuthResponse> => {
    try {
      const redirectTo =
        Platform.OS === 'web'
          ? typeof window !== 'undefined'
            ? window.location.origin
            : 'http://localhost:8081'
          : resolveNativeOAuthRedirectUri();

      if (__DEV__) {
        console.log(
          '[FixMo Auth] Google OAuth redirectTo:',
          redirectTo,
          'env:',
          Constants.executionEnvironment,
          'linkingUri:',
          Constants.linkingUri
        );
      }

      if (Platform.OS === 'web') {
        const { error } = await supabase.auth.signInWithOAuth({
          provider: 'google',
          options: {
            redirectTo,
            queryParams: {
              prompt: 'select_account',
            },
          },
        });

        if (error) {
          return {
            user: null,
            session: null,
            error: new Error(formatAuthError(error)),
          };
        }

        // Browser will redirect to Google and return to redirectTo
        return {
          user: null,
          session: null,
          error: null,
        };
      }

      // Native (Android / iOS via Expo Go or Dev Build)
      lastHandledOAuthUrlRef.current = null;
      const { data, error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo,
          skipBrowserRedirect: true,
          queryParams: {
            prompt: 'select_account',
          },
        },
      });

      if (error || !data?.url) {
        return {
          user: null,
          session: null,
          error: new Error(
            error ? formatAuthError(error) : 'Unable to start Google Sign-In. Please try again.'
          ),
        };
      }

      // On Android, createTask: true + useProxyActivity: false + showInRecents: false
      // sets FLAG_ACTIVITY_NEW_TASK | FLAG_ACTIVITY_NO_HISTORY | FLAG_ACTIVITY_EXCLUDE_FROM_RECENTS
      // (CustomTabsActivitiesHelper.kt), so Android automatically destroys the Custom Tab
      // the instant it redirects back to Expo Go via exp://.
      const result = await WebBrowser.openAuthSessionAsync(data.url, redirectTo, {
        createTask: true,
        useProxyActivity: false,
        showInRecents: false,
      });

      if (result.type === 'cancel' || result.type === 'dismiss') {
        // Check if the Linking listener already established the session while returning to foreground
        const { data: currentData } = await supabase.auth.getSession();
        if (currentData.session?.user) {
          const loadedProfile = await loadProfileOnly(currentData.session.user);
          return {
            user: currentData.session.user,
            session: currentData.session,
            profile: loadedProfile,
            error: null,
          };
        }

        return {
          user: null,
          session: null,
          error: null,
          cancelled: true,
        };
      }

      if (result.type !== 'success' || !result.url) {
        return {
          user: null,
          session: null,
          error: new Error('Google Sign-In did not complete. Please try again.'),
        };
      }

      const consumed = await consumeNativeOAuthUrl(result.url);
      Linking.clearInitialURL();

      if (consumed.error) {
        return {
          user: null,
          session: null,
          error: consumed.error,
        };
      }

      if (!consumed.session || !consumed.user) {
        return {
          user: null,
          session: null,
          error: new Error(
            'Could not verify Google login tokens. Make sure redirect URLs are configured in Supabase.'
          ),
        };
      }

      const loadedProfile = await loadProfileOnly(consumed.user);

      return {
        user: consumed.user,
        session: consumed.session,
        profile: loadedProfile,
        error: null,
      };
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : 'Unable to complete Google Sign-In.';
      return {
        user: null,
        session: null,
        error: new Error(message),
      };
    }
  }, [loadProfileOnly, consumeNativeOAuthUrl]);

  const completeRoleOnboarding = useCallback(
    async (input: CompleteOnboardingInput): Promise<OnboardingResponse> => {
      if (!user) {
        return {
          profile: null,
          error: new Error('Authentication session expired. Please sign in again.'),
        };
      }

      const cleanFullName = input.fullName.trim();
      if (cleanFullName.length < 2) {
        return {
          profile: null,
          error: new Error('Please enter your legal / full name.'),
        };
      }

      const ageCheck = validateAge(input.age);
      if (!ageCheck.isValid || ageCheck.value === null) {
        return {
          profile: null,
          error: new Error(ageCheck.error || 'Please enter a valid age.'),
        };
      }

      const usernameCheck = validateUsername(input.username);
      if (!usernameCheck.isValid) {
        return {
          profile: null,
          error: new Error(usernameCheck.error || 'Please enter a valid username.'),
        };
      }

      const phoneCheck = validatePhoneNumber(input.phone);
      if (!phoneCheck.isValid) {
        return {
          profile: null,
          error: new Error(phoneCheck.error || 'Please enter a valid mobile number.'),
        };
      }

      if (input.role === 'worker' && (!input.categoryIds || input.categoryIds.length === 0)) {
        return {
          profile: null,
          error: new Error('Please select at least one trade or specialty.'),
        };
      }

      const avatarFromMeta =
        typeof user.user_metadata?.avatar_url === 'string'
          ? user.user_metadata.avatar_url
          : typeof user.user_metadata?.picture === 'string'
          ? user.user_metadata.picture
          : null;

      // 1. Create or retrieve public.profiles row
      let activeProfile: Profile | null = null;
      const { data: existingProfile } = await getProfile(user.id);

      if (existingProfile) {
        activeProfile = existingProfile;
      } else {
        const { data: createdProfile, error: createError } = await createProfile({
          id: user.id,
          username: normalizeUsername(input.username),
          full_name: cleanFullName,
          age: ageCheck.value,
          phone: phoneCheck.normalized,
          avatar_url: avatarFromMeta,
          role: input.role,
        });

        if (createError || !createdProfile) {
          return {
            profile: null,
            error: createError || new Error('Unable to create your FixMo profile.'),
          };
        }

        activeProfile = createdProfile;
      }

      // 2. If Skilled Worker, create pending worker_profiles row + worker_services
      if (input.role === 'worker') {
        const { data: existingWorker } = await getWorkerProfile(user.id);
        if (!existingWorker) {
          const { error: wpError } = await createWorkerProfile(user.id, {
            bio: input.bio?.trim() || null,
            experience_years: input.experienceYears ?? null,
            service_area: input.serviceArea?.trim() || 'Barangay Tinago, Cebu City',
            availability_status: 'available',
          });

          if (wpError) {
            // Still set activeProfile so user isn't stuck; they can complete details in Worker Profile
            setProfile(activeProfile);
            return {
              profile: activeProfile,
              error: wpError,
            };
          }
        }

        const uniqueCategories = Array.from(new Set(input.categoryIds || []));
        for (const catId of uniqueCategories) {
          const { error: serviceError } = await addWorkerService(user.id, catId);
          if (serviceError) {
            setProfile(activeProfile);
            return {
              profile: activeProfile,
              error: serviceError,
            };
          }
        }
      }

      setProfile(activeProfile);
      return {
        profile: activeProfile,
        error: null,
      };
    },
    [user]
  );

  const signOut = useCallback(async (): Promise<{ error: Error | null }> => {
    try {
      lastHandledOAuthUrlRef.current = null;
      if (Platform.OS !== 'web') {
        Linking.clearInitialURL();
        if (Platform.OS === 'android') {
          void WebBrowser.coolDownAsync().catch(() => {});
        }
      }
      const { error } = await supabase.auth.signOut();
      if (error) {
        return { error: new Error(error.message) };
      }
      setSession(null);
      setUser(null);
      setProfile(null);
      return { error: null };
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : 'An unexpected error occurred during sign out.';
      return { error: new Error(message) };
    }
  }, []);

  const refreshSession = useCallback(async (): Promise<void> => {
    try {
      const { data } = await supabase.auth.refreshSession();
      setSession(data.session);
      setUser(data.session?.user ?? null);
      if (data.session?.user) {
        await loadProfileOnly(data.session.user);
      } else {
        setProfile(null);
      }
    } catch (err) {
      if (__DEV__) {
        console.warn('[FixMo Auth] Failed to refresh session:', err);
      }
    }
  }, [loadProfileOnly]);

  const needsOnboarding = Boolean(user && !profile && !loading && !profileLoading);

  const value = useMemo(
    () => ({
      user,
      session,
      profile,
      loading,
      profileLoading,
      needsOnboarding,
      signIn,
      signUp,
      signInWithGoogle,
      completeRoleOnboarding,
      signOut,
      refreshSession,
      refreshProfile,
    }),
    [
      user,
      session,
      profile,
      loading,
      profileLoading,
      needsOnboarding,
      signIn,
      signUp,
      signInWithGoogle,
      completeRoleOnboarding,
      signOut,
      refreshSession,
      refreshProfile,
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export const useAuth = (): AuthContextType => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};

/**
 * Sanitizes technical Supabase auth errors into friendly user messages.
 */
function formatAuthError(error: AuthError): string {
  const message = error.message.toLowerCase();

  if (message.includes('invalid login credentials') || message.includes('invalid credentials')) {
    return 'Invalid email or password. Please check your credentials and try again.';
  }
  if (message.includes('user already registered') || message.includes('already exists')) {
    return 'An account with this email already exists. Please sign in instead.';
  }
  if (message.includes('email not confirmed')) {
    return 'Please verify your email address before signing in.';
  }
  if (message.includes('password should be at least')) {
    return 'Password must be at least 6 characters long.';
  }
  if (message.includes('rate limit')) {
    return 'Too many attempts. Please wait a moment before trying again.';
  }
  if (message.includes('provider is not enabled') || message.includes('unsupported provider')) {
    return 'Google Sign-In is not enabled in Supabase yet. Enable Google under Authentication → Providers in your Supabase Dashboard.';
  }

  return error.message;
}
