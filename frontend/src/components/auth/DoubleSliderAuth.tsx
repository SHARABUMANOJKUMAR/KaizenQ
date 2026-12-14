import React, { useState, useEffect } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { Lottie } from 'lottie-react';
import { Mail, Lock, User, Eye, EyeOff, Loader2, X } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '@/contexts/AuthContext';
import { getFriendlyAuthErrorMessage } from '@/services/authService';
import type { UserRole } from '@/types/user';

interface DoubleSliderAuthProps {
  initialMode: 'signin' | 'signup';
}

const AUTH_LOTTIE_URL = 'https://lottie.host/46f25cb0-c79d-4885-9f4a-944612c61f20/1xgvsl0382.json';

export const DoubleSliderAuth: React.FC<DoubleSliderAuthProps> = ({ initialMode }) => {
  const [isSignUp, setIsSignUp] = useState(initialMode === 'signup');

  // Sign In State
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [showLoginPassword, setShowLoginPassword] = useState(false);

  // Sign Up State
  const [fullName, setFullName] = useState('');
  const [signupEmail, setSignupEmail] = useState('');
  const [signupPassword, setSignupPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [role, setRole] = useState<UserRole>('student');
  const [showSignupPassword, setShowSignupPassword] = useState(false);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [googlePromptOpen, setGooglePromptOpen] = useState(false);
  const [googlePromptMode, setGooglePromptMode] = useState<'signin' | 'signup'>('signin');
  const [providerInput, setProviderInput] = useState('');
  const [providerName, setProviderName] = useState('');

  const { login, signup, signInWithGoogle, isOAuthConfigured, user, userProfile, loading } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    setIsSignUp(initialMode === 'signup');
  }, [initialMode]);

  useEffect(() => {
    const searchParams = new URLSearchParams(location.search);
    const emailParam = searchParams.get('email');
    if (emailParam && !loginEmail) setLoginEmail(emailParam);
    if (searchParams.get('verified') === 'true') {
      toast.success('Email verified. You can sign in now.');
    }
  }, [location.search, loginEmail]);

  useEffect(() => {
    if (user && !loading) {
      const searchParams = new URLSearchParams(location.search);
      const redirectUrl = searchParams.get('redirect') || searchParams.get('from');
      const userRole = userProfile?.role || (user.email?.toLowerCase().includes('admin') ? 'admin' : 'student');
      if (redirectUrl && !redirectUrl.includes('login')) {
        navigate(redirectUrl, { replace: true });
      } else {
        navigate(userRole === 'admin' ? '/admin/dashboard' : '/dashboard', { replace: true });
      }
    }
  }, [user, userProfile, loading, navigate, location.search]);

  const navigateAfterLogin = (userRole?: string) => {
    const searchParams = new URLSearchParams(location.search);
    const redirectUrl = searchParams.get('redirect') || searchParams.get('from');
    if (redirectUrl && !redirectUrl.includes('login')) {
      navigate(redirectUrl, { replace: true });
    } else {
      navigate(userRole === 'admin' ? '/admin/dashboard' : '/dashboard', { replace: true });
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!loginEmail || !loginPassword) {
      toast.error('Please enter your email and password.');
      return;
    }
    setIsSubmitting(true);
    try {
      const profile = await login(loginEmail, loginPassword, true);
      toast.success('Signed in successfully.');
      navigateAfterLogin(profile?.role);
    } catch (err: any) {
      toast.error(err?.message || 'Invalid email or password.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fullName.trim() || !signupEmail.trim() || !signupPassword) {
      toast.error('Please enter your name, email, and password.');
      return;
    }
    if (signupPassword.length < 8) {
      toast.error('Password must be at least 8 characters.');
      return;
    }
    if (signupPassword !== confirmPassword) {
      toast.error('Passwords do not match.');
      return;
    }

    setIsSubmitting(true);
    try {
      await signup(fullName.trim(), signupEmail.trim(), signupPassword, role);
      toast.success('Account created successfully!');
      navigate('/dashboard', { replace: true });
    } catch (err: any) {
      toast.error(err?.code ? getFriendlyAuthErrorMessage(err) : (err?.message || 'Registration failed.'));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleGoogleClick = async (mode: 'signin' | 'signup') => {
    if (isOAuthConfigured) {
      setIsSubmitting(true);
      try {
        await signInWithGoogle(mode === 'signup' ? role : undefined);
      } catch (err: any) {
        toast.error(err?.message || 'Failed to continue with Google.');
      } finally {
        setIsSubmitting(false);
      }
      return;
    }
    setGooglePromptMode(mode);
    setProviderInput('');
    setProviderName('');
    setGooglePromptOpen(true);
  };

  const handleQuickGoogleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!providerInput.trim()) return;
    setIsSubmitting(true);
    try {
      const profile = await signInWithGoogle(googlePromptMode === 'signup' ? role : 'student', {
        email: providerInput.trim(),
        name: providerName.trim() || fullName.trim(),
      });
      setGooglePromptOpen(false);
      toast.success(googlePromptMode === 'signup' ? 'Account created and signed in!' : 'Signed in with Google.');
      navigateAfterLogin(profile?.role);
    } finally {
      setIsSubmitting(false);
    }
  };

  const googleButton = (mode: 'signin' | 'signup') => (
    <button
      type="button"
      onClick={() => handleGoogleClick(mode)}
      disabled={isSubmitting}
      className="w-full h-9 rounded-full border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-50"
    >
      <svg className="w-4 h-4" viewBox="0 0 24 24">
        <path fill="#4285F4" d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z" />
        <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z" />
        <path fill="#FBBC05" d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z" />
        <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z" />
      </svg>
      <span>Continue with Google</span>
    </button>
  );

  return (
    <div className="w-full flex flex-col items-center justify-center">
      {/* Double-Slider Sign In / Sign Up Container */}
      <div className="w-full flex flex-col items-center">
        <div
          className={`kq-auth-container bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 ${
            isSignUp ? 'right-panel-active' : ''
          }`}
        >
          {/* Sign Up Form Panel */}
          <div className="kq-auth-form-container kq-auth-sign-up bg-white dark:bg-slate-900">
            <form onSubmit={handleRegister} className="h-full flex flex-col items-center justify-center px-6 sm:px-9 py-6 text-center space-y-2.5">
              <h1 className="text-xl font-extrabold text-slate-950 dark:text-white">Create Account</h1>
              {googleButton('signup')}
              <span className="text-[11px] text-slate-400">or use your email for registration</span>

              <div className="w-full grid grid-cols-2 gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-950 border border-slate-200/80 dark:border-slate-800">
                {(['student', 'instructor'] as const).map((r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => setRole(r)}
                    className={`py-1 rounded-md text-[11px] font-semibold capitalize transition-colors cursor-pointer ${
                      role === r
                        ? 'bg-white dark:bg-slate-800 text-slate-950 dark:text-white shadow-2xs'
                        : 'text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    {r}
                  </button>
                ))}
              </div>

              <div className="w-full relative">
                <User className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Full Name"
                  className="w-full h-9 pl-9 pr-3 rounded-lg bg-slate-100 dark:bg-slate-800 border border-transparent focus:border-indigo-500 text-xs text-slate-900 dark:text-white focus:outline-hidden"
                />
              </div>

              <div className="w-full relative">
                <Mail className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="email"
                  required
                  value={signupEmail}
                  onChange={(e) => setSignupEmail(e.target.value)}
                  placeholder="Email"
                  className="w-full h-9 pl-9 pr-3 rounded-lg bg-slate-100 dark:bg-slate-800 border border-transparent focus:border-indigo-500 text-xs text-slate-900 dark:text-white focus:outline-hidden"
                />
              </div>

              <div className="w-full relative">
                <Lock className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type={showSignupPassword ? 'text' : 'password'}
                  required
                  minLength={8}
                  value={signupPassword}
                  onChange={(e) => setSignupPassword(e.target.value)}
                  placeholder="Password (min 8 chars)"
                  className="w-full h-9 pl-9 pr-8 rounded-lg bg-slate-100 dark:bg-slate-800 border border-transparent focus:border-indigo-500 text-xs text-slate-900 dark:text-white focus:outline-hidden"
                />
                <button
                  type="button"
                  onClick={() => setShowSignupPassword((v) => !v)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                  aria-label="Toggle password visibility"
                >
                  {showSignupPassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                </button>
              </div>

              <div className="w-full relative">
                <Lock className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="password"
                  required
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Confirm Password"
                  className="w-full h-9 pl-9 pr-3 rounded-lg bg-slate-100 dark:bg-slate-800 border border-transparent focus:border-indigo-500 text-xs text-slate-900 dark:text-white focus:outline-hidden"
                />
              </div>

              <button
                type="submit"
                disabled={isSubmitting}
                className="mt-1 px-9 py-2.5 rounded-full bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold uppercase tracking-wider transition-transform active:scale-95 cursor-pointer disabled:opacity-50 inline-flex items-center gap-2"
              >
                {isSubmitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>Sign Up</span>
              </button>
            </form>
          </div>

          {/* Sign In Form Panel */}
          <div className="kq-auth-form-container kq-auth-sign-in bg-white dark:bg-slate-900">
            <form onSubmit={handleLogin} className="h-full flex flex-col items-center justify-center px-6 sm:px-9 py-6 text-center space-y-3">
              <h1 className="text-xl font-extrabold text-slate-950 dark:text-white">Sign in</h1>
              {googleButton('signin')}
              <span className="text-[11px] text-slate-400">or use your account</span>

              <div className="w-full relative">
                <Mail className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="email"
                  required
                  value={loginEmail}
                  onChange={(e) => setLoginEmail(e.target.value)}
                  placeholder="Email"
                  className="w-full h-10 pl-9 pr-3 rounded-lg bg-slate-100 dark:bg-slate-800 border border-transparent focus:border-indigo-500 text-xs text-slate-900 dark:text-white focus:outline-hidden"
                />
              </div>

              <div className="w-full relative">
                <Lock className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type={showLoginPassword ? 'text' : 'password'}
                  required
                  value={loginPassword}
                  onChange={(e) => setLoginPassword(e.target.value)}
                  placeholder="Password"
                  className="w-full h-10 pl-9 pr-9 rounded-lg bg-slate-100 dark:bg-slate-800 border border-transparent focus:border-indigo-500 text-xs text-slate-900 dark:text-white focus:outline-hidden"
                />
                <button
                  type="button"
                  onClick={() => setShowLoginPassword((v) => !v)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                  aria-label="Toggle password visibility"
                >
                  {showLoginPassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                </button>
              </div>

              <Link
                to="/auth/forgot-password"
                className="text-xs font-medium text-slate-500 dark:text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors"
              >
                Forgot your password?
              </Link>

              <button
                type="submit"
                disabled={isSubmitting}
                className="px-10 py-2.5 rounded-full bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold uppercase tracking-wider transition-transform active:scale-95 cursor-pointer disabled:opacity-50 inline-flex items-center gap-2"
              >
                {isSubmitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>Sign In</span>
              </button>
            </form>
          </div>

          {/* Sliding Overlay Panels */}
          <div className="kq-auth-overlay-container">
            <div className="kq-auth-overlay">
              <div className="kq-auth-overlay-panel kq-auth-overlay-left space-y-3">
                <Lottie
                  src={AUTH_LOTTIE_URL}
                  loop
                  autoplay
                  className="w-36 h-36 md:w-48 md:h-48"
                />
                <button
                  type="button"
                  onClick={() => setIsSignUp(false)}
                  className="px-9 py-2.5 rounded-full border border-white bg-transparent hover:bg-white/10 text-white text-xs font-bold uppercase tracking-wider transition-transform active:scale-95 cursor-pointer"
                >
                  Sign In
                </button>
              </div>

              <div className="kq-auth-overlay-panel kq-auth-overlay-right space-y-3">
                <Lottie
                  src={AUTH_LOTTIE_URL}
                  loop
                  autoplay
                  className="w-36 h-36 md:w-48 md:h-48"
                />
                <button
                  type="button"
                  onClick={() => setIsSignUp(true)}
                  className="px-9 py-2.5 rounded-full border border-white bg-transparent hover:bg-white/10 text-white text-xs font-bold uppercase tracking-wider transition-transform active:scale-95 cursor-pointer"
                >
                  Sign Up
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Quick Email Modal when live Google OAuth keys aren't configured */}
      {googlePromptOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-xl space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-950 dark:text-white">
                {googlePromptMode === 'signup' ? 'Create Account with Google' : 'Continue with Google'}
              </h3>
              <button
                type="button"
                onClick={() => setGooglePromptOpen(false)}
                className="text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleQuickGoogleSubmit} className="space-y-3">
              <input
                type="text"
                value={providerName}
                onChange={(e) => setProviderName(e.target.value)}
                placeholder="Your Name (optional)"
                className="w-full h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs text-slate-900 dark:text-white"
              />
              <input
                type="email"
                required
                value={providerInput}
                onChange={(e) => setProviderInput(e.target.value)}
                placeholder="Google Email Address"
                className="w-full h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs text-slate-900 dark:text-white"
              />
              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full h-9 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold cursor-pointer"
              >
                Continue
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
