import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { Lottie } from 'lottie-react';
import { Mail, Lock, User, Eye, EyeOff, Loader2 } from 'lucide-react';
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
  // Sign Up State (Step 1: Account, Step 2: Resume & Portfolio Profile)
  const [signupStep, setSignupStep] = useState<1 | 2>(1);
  const [fullName, setFullName] = useState('');
  const [signupEmail, setSignupEmail] = useState('');
  const [signupPassword, setSignupPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [phone, setPhone] = useState('');
  const [headline, setHeadline] = useState('');
  const [college, setCollege] = useState('');
  const [branch, setBranch] = useState('');
  const [year, setYear] = useState('');
  const [semester, setSemester] = useState('');
  const [skillsInput, setSkillsInput] = useState('');
  const [githubUrl, setGithubUrl] = useState('');
  const [linkedinUrl, setLinkedinUrl] = useState('');
  const [portfolioUrl, setPortfolioUrl] = useState('');
  const [bio, setBio] = useState('');
  const role: UserRole = 'student';
  const [showSignupPassword, setShowSignupPassword] = useState(false);

  const [isSubmitting, setIsSubmitting] = useState(false);

  const { login, signup, signInWithGithub, user, userProfile, loading } = useAuth();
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
      toast.error(err?.code ? getFriendlyAuthErrorMessage(err) : (err?.message || 'Invalid email or password.'));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleNextSignupStep = (e: React.FormEvent) => {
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
    setSignupStep(2);
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fullName.trim() || !signupEmail.trim() || !signupPassword) {
      toast.error('Please enter your name, email, and password.');
      setSignupStep(1);
      return;
    }

    const parsedSkills = skillsInput
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    setIsSubmitting(true);
    try {
      await signup(fullName.trim(), signupEmail.trim(), signupPassword, role, {
        phone: phone.trim() || undefined,
        headline: headline.trim() || undefined,
        college: college.trim() || undefined,
        branch: branch.trim() || undefined,
        year: year.trim() || undefined,
        semester: semester.trim() || undefined,
        skills: parsedSkills.length > 0 ? parsedSkills : undefined,
        githubUrl: githubUrl.trim() || undefined,
        linkedin: linkedinUrl.trim() || undefined,
        portfolio: portfolioUrl.trim() || undefined,
        bio: bio.trim() || undefined,
      });
      toast.success('Account created successfully!');
      navigate('/dashboard', { replace: true });
    } catch (err: any) {
      toast.error(err?.code ? getFriendlyAuthErrorMessage(err) : (err?.message || 'Registration failed.'));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleGithubClick = async (mode: 'signin' | 'signup') => {
    setIsSubmitting(true);
    try {
      const profile = await signInWithGithub(mode === 'signup' ? role : undefined);
      if (profile) {
        navigateAfterLogin(profile.role);
      }
    } catch (err: any) {
      const code = String(err?.code || '').toLowerCase();
      const msg = String(err?.message || '').toLowerCase();
      if (
        code.includes('popup-closed-by-user') ||
        code.includes('cancelled-popup-request') ||
        msg.includes('popup-closed-by-user') ||
        msg.includes('cancelled-popup-request')
      ) {
        return;
      }
      if (code.includes('popup-blocked') || msg.includes('popup-blocked')) {
        toast.error('Please allow popups for this site to sign in with GitHub.');
        return;
      }
      toast.error(err?.code ? getFriendlyAuthErrorMessage(err) : (err?.message || 'Failed to continue with GitHub.'));
    } finally {
      setIsSubmitting(false);
    }
  };

  const githubButton = (mode: 'signin' | 'signup') => (
    <button
      type="button"
      onClick={() => handleGithubClick(mode)}
      disabled={isSubmitting}
      className="w-full h-9 rounded-full border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-50"
    >
      <svg className="w-4 h-4" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
        <path
          fillRule="evenodd"
          clipRule="evenodd"
          d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.53 1.032 1.53 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0112 6.844c.85.004 1.705.115 2.504.337 1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.019 10.019 0 0022 12.017C22 6.484 17.522 2 12 2z"
        />
      </svg>
      <span>{isSubmitting ? 'Connecting to GitHub...' : 'Continue with GitHub'}</span>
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
          <div className="kq-auth-form-container kq-auth-sign-up bg-white dark:bg-slate-900 overflow-y-auto">
            {signupStep === 1 ? (
              <form onSubmit={handleNextSignupStep} className="min-h-full flex flex-col items-center justify-center px-6 sm:px-9 py-6 text-center space-y-2.5">
                <h1 className="text-xl font-extrabold text-slate-950 dark:text-white">Create Account</h1>
                {githubButton('signup')}
                <span className="text-[11px] text-slate-400">Step 1 of 2 • Account credentials</span>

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
                  className="mt-1 px-8 py-2.5 rounded-full bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold uppercase tracking-wider transition-transform active:scale-95 cursor-pointer"
                >
                  Next: Profile Details
                </button>
              </form>
            ) : (
              <form onSubmit={handleRegister} className="min-h-full flex flex-col items-center justify-center px-6 sm:px-8 py-5 text-center space-y-2">
                <h1 className="text-lg font-extrabold text-slate-950 dark:text-white">Resume &amp; Portfolio Profile</h1>
                <span className="text-[11px] text-slate-400">Step 2 of 2 • Used for Resume &amp; Portfolio Builders</span>

                <div className="w-full grid grid-cols-2 gap-2">
                  <input
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="Phone Number"
                    className="w-full h-8 px-2.5 rounded-lg bg-slate-100 dark:bg-slate-800 border border-transparent focus:border-indigo-500 text-xs text-slate-900 dark:text-white focus:outline-hidden"
                  />
                  <input
                    type="text"
                    value={headline}
                    onChange={(e) => setHeadline(e.target.value)}
                    placeholder="Headline (e.g. Full Stack Dev)"
                    className="w-full h-8 px-2.5 rounded-lg bg-slate-100 dark:bg-slate-800 border border-transparent focus:border-indigo-500 text-xs text-slate-900 dark:text-white focus:outline-hidden"
                  />
                </div>

                <input
                  type="text"
                  value={college}
                  onChange={(e) => setCollege(e.target.value)}
                  placeholder="College / University"
                  className="w-full h-8 px-2.5 rounded-lg bg-slate-100 dark:bg-slate-800 border border-transparent focus:border-indigo-500 text-xs text-slate-900 dark:text-white focus:outline-hidden"
                />

                <div className="w-full grid grid-cols-3 gap-2">
                  <input
                    type="text"
                    value={branch}
                    onChange={(e) => setBranch(e.target.value)}
                    placeholder="Branch (CSE)"
                    className="w-full h-8 px-2.5 rounded-lg bg-slate-100 dark:bg-slate-800 border border-transparent focus:border-indigo-500 text-xs text-slate-900 dark:text-white focus:outline-hidden"
                  />
                  <input
                    type="text"
                    value={year}
                    onChange={(e) => setYear(e.target.value)}
                    placeholder="Year (3rd)"
                    className="w-full h-8 px-2.5 rounded-lg bg-slate-100 dark:bg-slate-800 border border-transparent focus:border-indigo-500 text-xs text-slate-900 dark:text-white focus:outline-hidden"
                  />
                  <input
                    type="text"
                    value={semester}
                    onChange={(e) => setSemester(e.target.value)}
                    placeholder="Sem (6th)"
                    className="w-full h-8 px-2.5 rounded-lg bg-slate-100 dark:bg-slate-800 border border-transparent focus:border-indigo-500 text-xs text-slate-900 dark:text-white focus:outline-hidden"
                  />
                </div>

                <input
                  type="text"
                  value={skillsInput}
                  onChange={(e) => setSkillsInput(e.target.value)}
                  placeholder="Skills (comma separated: React, Python, SQL)"
                  className="w-full h-8 px-2.5 rounded-lg bg-slate-100 dark:bg-slate-800 border border-transparent focus:border-indigo-500 text-xs text-slate-900 dark:text-white focus:outline-hidden"
                />

                <div className="w-full grid grid-cols-2 gap-2">
                  <input
                    type="url"
                    value={githubUrl}
                    onChange={(e) => setGithubUrl(e.target.value)}
                    placeholder="GitHub URL"
                    className="w-full h-8 px-2.5 rounded-lg bg-slate-100 dark:bg-slate-800 border border-transparent focus:border-indigo-500 text-xs text-slate-900 dark:text-white focus:outline-hidden"
                  />
                  <input
                    type="url"
                    value={linkedinUrl}
                    onChange={(e) => setLinkedinUrl(e.target.value)}
                    placeholder="LinkedIn URL"
                    className="w-full h-8 px-2.5 rounded-lg bg-slate-100 dark:bg-slate-800 border border-transparent focus:border-indigo-500 text-xs text-slate-900 dark:text-white focus:outline-hidden"
                  />
                </div>

                <input
                  type="url"
                  value={portfolioUrl}
                  onChange={(e) => setPortfolioUrl(e.target.value)}
                  placeholder="Portfolio Website URL (optional)"
                  className="w-full h-8 px-2.5 rounded-lg bg-slate-100 dark:bg-slate-800 border border-transparent focus:border-indigo-500 text-xs text-slate-900 dark:text-white focus:outline-hidden"
                />

                <textarea
                  rows={2}
                  value={bio}
                  onChange={(e) => setBio(e.target.value)}
                  placeholder="Short bio / career summary (optional)"
                  className="w-full px-2.5 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 border border-transparent focus:border-indigo-500 text-xs text-slate-900 dark:text-white focus:outline-hidden resize-none"
                />

                <div className="w-full flex items-center justify-between gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setSignupStep(1)}
                    className="px-4 py-2 rounded-full border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    Back
                  </button>
                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="px-7 py-2 rounded-full bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold uppercase tracking-wider transition-transform active:scale-95 cursor-pointer disabled:opacity-50 inline-flex items-center gap-2"
                  >
                    {isSubmitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                    <span>Create Account</span>
                  </button>
                </div>
              </form>
            )}
          </div>

          {/* Sign In Form Panel */}
          <div className="kq-auth-form-container kq-auth-sign-in bg-white dark:bg-slate-900">
            <form onSubmit={handleLogin} className="h-full flex flex-col items-center justify-center px-6 sm:px-9 py-6 text-center space-y-3">
              <h1 className="text-xl font-extrabold text-slate-950 dark:text-white">Sign in</h1>
              {githubButton('signin')}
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
    </div>
  );
};
