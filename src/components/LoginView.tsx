import React, { useState } from 'react';
import {
  Eye,
  EyeOff,
  Loader2,
  Link2,
  FileCode2,
  Sun,
  Moon,
  User,
  Lock,
  GraduationCap,
  Phone,
  ShieldCheck,
  ArrowLeft,
  BookOpen,
} from 'lucide-react';
import type { UserRole } from '../types';
import {
  loginWithGas,
  studentLoginWithGas,
  teacherLoginWithGas,
} from '../services/gasApi';
import { BRAND_LOGO_URL } from '../utils/image';
import { LanguageToggle, useLanguage } from '../i18n/LanguageContext';
import { PWAInstallButton } from './PWAInstallButton';

const ILLUSTRATION_URL =
  '/src/assets/images/login_desk_illustration_1797912326567.jpg';

export function LoginView({
  webAppUrl,
  darkMode,
  onToggleTheme,
  onOpenConnection,
  onOpenSetupGuide,
  onLoginSuccess,
  onBackHome,
}: {
  webAppUrl: string;
  darkMode: boolean;
  onToggleTheme: () => void;
  onOpenConnection: () => void;
  onOpenSetupGuide: () => void;
  onLoginSuccess: (username: string, token: string, role: UserRole) => void;
  onBackHome?: () => void;
}) {
  const { t } = useLanguage();
  const [loginMode, setLoginMode] = useState<'staff' | 'teacher' | 'student'>('staff');
  const [username, setUsername] = useState(() => {
    try {
      return localStorage.getItem('ctl_remember_user') || '';
    } catch {
      return '';
    }
  });
  const [password, setPassword] = useState('');
  const [teacherName, setTeacherName] = useState(() => {
    try {
      return localStorage.getItem('ctl_remember_teacher') || '';
    } catch {
      return '';
    }
  });
  const [teacherPhone, setTeacherPhone] = useState('');
  const [studentName, setStudentName] = useState(() => {
    try {
      return localStorage.getItem('ctl_remember_student') || '';
    } catch {
      return '';
    }
  });
  const [studentMobile, setStudentMobile] = useState('');
  const [remember, setRemember] = useState(true);
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [imgFailed, setImgFailed] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!webAppUrl) {
      onOpenConnection();
      return;
    }

    if (loginMode === 'student') {
      if (!studentName.trim() || !studentMobile.trim()) {
        setError('Please enter your Student Name and registered Mobile Number.');
        return;
      }
      setError('');
      setLoading(true);
      try {
        const res = await studentLoginWithGas(
          webAppUrl,
          studentName,
          studentMobile
        );
        try {
          if (remember) {
            localStorage.setItem('ctl_remember_student', studentName.trim());
          } else {
            localStorage.removeItem('ctl_remember_student');
          }
        } catch {
          // ignore
        }
        onLoginSuccess(res.username, res.token, 'Student');
      } catch (err) {
        setError(
          err instanceof Error
            ? err.message
            : 'Student login failed. Check your Student Name and Mobile Number.'
        );
      } finally {
        setLoading(false);
      }
      return;
    }

    if (loginMode === 'teacher') {
      if (!teacherName.trim() || !teacherPhone.trim()) {
        setError('Please enter your Teacher Name and registered Phone Number.');
        return;
      }
      setError('');
      setLoading(true);
      try {
        const res = await teacherLoginWithGas(
          webAppUrl,
          teacherName,
          teacherPhone
        );
        try {
          if (remember) {
            localStorage.setItem('ctl_remember_teacher', teacherName.trim());
          } else {
            localStorage.removeItem('ctl_remember_teacher');
          }
        } catch {
          // ignore
        }
        onLoginSuccess(res.username, res.token, 'Teacher');
      } catch (err) {
        setError(
          err instanceof Error
            ? err.message
            : 'Teacher login failed. Check your Teacher Name and Phone Number.'
        );
      } finally {
        setLoading(false);
      }
      return;
    }

    if (!username.trim() || !password) {
      setError('Please enter both your username and password.');
      return;
    }
    setError('');
    setLoading(true);
    try {
      const res = await loginWithGas(webAppUrl, username, password);
      try {
        if (remember) {
          localStorage.setItem('ctl_remember_user', username.trim());
        } else {
          localStorage.removeItem('ctl_remember_user');
        }
      } catch {
        // ignore
      }
      onLoginSuccess(res.username, res.token, res.role);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Sign in failed. Please check your credentials and Web App URL.'
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen w-full flex flex-col items-center justify-center p-4 sm:p-8 bg-gradient-to-br from-[#5B36C6] via-[#6B46D9] to-[#4A2DA0] dark:from-[#1E1442] dark:via-[#241954] dark:to-[#120B2B] relative overflow-x-hidden">
      {/* Subtle Top Controls */}
      <div className="w-full max-w-[1060px] flex items-center justify-between gap-3 mb-4">
        <div className="flex items-center gap-2 text-white/90 text-xs font-medium">
          {onBackHome && (
            <button
              type="button"
              onClick={onBackHome}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/15 hover:bg-white/25 text-white text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Back to Home
            </button>
          )}
          <PWAInstallButton variant="login" />
        </div>
        <div className="flex items-center gap-2">
          <LanguageToggle variant="purple" />
          <button
            type="button"
            onClick={onToggleTheme}
            aria-label="Toggle color theme"
            className="p-2 rounded-lg bg-white/15 hover:bg-white/25 text-white transition-colors"
          >
            {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {/* Main Centered White Frame Matching Reference Mockup */}
      <div className="w-full max-w-[1060px] bg-white dark:bg-slate-900 rounded-2xl shadow-2xl overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-stretch">
        {/* Left Illustration & Branding Column */}
        <section className="lg:col-span-7 flex flex-col justify-between p-6 sm:p-9 lg:p-10 bg-gradient-to-br from-white via-[#F9FAFF] to-[#F1F3FC] dark:from-slate-900 dark:via-slate-900 dark:to-slate-950 relative">
          {/* Brand Logo + Title */}
          <div className="flex items-center gap-3.5">
            <div className="w-14 h-14 rounded-full bg-white shadow-sm ring-1 ring-slate-200/80 overflow-hidden shrink-0 flex items-center justify-center p-1">
              <img
                src={BRAND_LOGO_URL}
                alt="Computer Training Land Logo"
                referrerPolicy="no-referrer"
                className="w-full h-full object-contain"
              />
            </div>
            <div className="min-w-0">
              <h1 className="font-display text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-white leading-tight">
                {t('brandName')}
              </h1>
              <p className="text-xs sm:text-sm font-medium text-[#6C4DE6] dark:text-violet-300 mt-0.5">
                {t('brandSub')}
              </p>
            </div>
          </div>

          {/* Desk Illustration */}
          <div className="my-6 flex items-center justify-center">
            {!imgFailed ? (
              <img
                src={ILLUSTRATION_URL}
                alt="Instructor working at computer desk"
                referrerPolicy="no-referrer"
                onError={() => setImgFailed(true)}
                className="w-full max-w-[460px] rounded-xl object-contain mix-blend-multiply dark:mix-blend-normal"
              />
            ) : (
              <div className="w-full max-w-[420px] aspect-[4/3] rounded-xl bg-gradient-to-br from-violet-50 to-sky-50 dark:from-slate-800 dark:to-slate-800/60 flex flex-col items-center justify-center p-8 text-center">
                <img
                  src={BRAND_LOGO_URL}
                  alt="Computer Training Land"
                  className="w-32 h-32 object-contain"
                />
                <p className="mt-3 text-sm font-semibold text-slate-700 dark:text-slate-200">
                  {t('brandName')}
                </p>
              </div>
            )}
          </div>

          {/* Quiet Footer Links */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-200/70 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
            <span>{t('copyright')}</span>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={onOpenSetupGuide}
                className="hidden items-center gap-1 hover:text-[#6C4DE6] dark:hover:text-violet-300 transition-colors whitespace-nowrap"
              >
                <FileCode2 className="w-3.5 h-3.5" />
                {t('login.setupGuide')}
              </button>
            </div>
          </div>
        </section>

        {/* Right Login Card Column */}
        <section className="lg:col-span-5 flex flex-col items-center justify-center p-6 sm:p-10 bg-white dark:bg-slate-900">
          <div
            className={`w-full max-w-[380px] rounded-2xl px-6 py-8 sm:px-8 sm:py-9 shadow-xl text-white transition-all ${
              loginMode === 'student'
                ? 'bg-gradient-to-b from-[#0E7490] to-[#1D4ED8] shadow-blue-900/25'
                : loginMode === 'teacher'
                ? 'bg-gradient-to-b from-[#0F766E] to-[#1E40AF] shadow-teal-900/25'
                : 'bg-gradient-to-b from-[#7857F0] to-[#6342DC] shadow-violet-900/20'
            }`}
          >
            {/* Mode Switcher Pills */}
            <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-black/20 mb-6 text-[11px] font-semibold">
              <button
                type="button"
                onClick={() => {
                  setLoginMode('staff');
                  setError('');
                }}
                className={`inline-flex items-center justify-center gap-1 py-2 rounded-lg transition-colors cursor-pointer ${
                  loginMode === 'staff'
                    ? 'bg-white text-[#5B36C6] shadow-sm'
                    : 'text-white/85 hover:text-white'
                }`}
              >
                <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                <span>Admin</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setLoginMode('teacher');
                  setError('');
                }}
                className={`inline-flex items-center justify-center gap-1 py-2 rounded-lg transition-colors cursor-pointer ${
                  loginMode === 'teacher'
                    ? 'bg-white text-[#0F766E] shadow-sm'
                    : 'text-white/85 hover:text-white'
                }`}
              >
                <BookOpen className="w-3.5 h-3.5 shrink-0" />
                <span>Teacher</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setLoginMode('student');
                  setError('');
                }}
                className={`inline-flex items-center justify-center gap-1 py-2 rounded-lg transition-colors cursor-pointer ${
                  loginMode === 'student'
                    ? 'bg-white text-[#0E7490] shadow-sm'
                    : 'text-white/85 hover:text-white'
                }`}
              >
                <GraduationCap className="w-3.5 h-3.5 shrink-0" />
                <span>Student</span>
              </button>
            </div>

            <div className="flex flex-col items-center text-center">
              <div className="w-16 h-16 rounded-full bg-white p-1.5 shadow-md mb-3.5 flex items-center justify-center">
                <img
                  src={BRAND_LOGO_URL}
                  alt="Computer Training Land"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-contain rounded-full"
                />
              </div>
              <h2 className="font-display text-2xl font-bold tracking-tight text-white">
                {loginMode === 'student'
                  ? 'Student Portal'
                  : loginMode === 'teacher'
                  ? 'Teacher Portal'
                  : t('login.title')}
              </h2>
              <p className="mt-1 text-xs text-white/85">
                {loginMode === 'student'
                  ? 'Use your Student Name & registered Mobile Number'
                  : loginMode === 'teacher'
                  ? 'Use your Teacher Name & registered Phone Number'
                  : t('login.subtitle')}
              </p>
            </div>

            <form onSubmit={handleSubmit} className="mt-6 space-y-4">
              {loginMode === 'student' ? (
                <>
                  <div>
                    <label htmlFor="student-name" className="sr-only">
                      Student Name
                    </label>
                    <div className="relative">
                      <User className="w-4 h-4 text-[#FFC928] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        id="student-name"
                        type="text"
                        autoComplete="name"
                        value={studentName}
                        onChange={(e) => {
                          setStudentName(e.target.value);
                          setError('');
                        }}
                        placeholder="Student Name (Username)"
                        className="w-full rounded-lg bg-white text-slate-900 placeholder:text-slate-400 pl-10 pr-4 py-2.5 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-[#FFC928]"
                        required
                      />
                    </div>
                  </div>
                  <div>
                    <label htmlFor="student-mobile" className="sr-only">
                      Mobile Number
                    </label>
                    <div className="relative">
                      <Phone className="w-4 h-4 text-[#FFC928] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        id="student-mobile"
                        type={showPassword ? 'text' : 'password'}
                        autoComplete="tel"
                        inputMode="tel"
                        value={studentMobile}
                        onChange={(e) => {
                          setStudentMobile(e.target.value);
                          setError('');
                        }}
                        placeholder="Mobile Number (Password)"
                        className="w-full rounded-lg bg-white text-slate-900 placeholder:text-slate-400 pl-10 pr-10 py-2.5 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-[#FFC928]"
                        required
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((prev) => !prev)}
                        aria-label={showPassword ? 'Hide mobile number' : 'Show mobile number'}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700"
                      >
                        {showPassword ? (
                          <EyeOff className="w-4 h-4" />
                        ) : (
                          <Eye className="w-4 h-4" />
                        )}
                      </button>
                    </div>
                  </div>
                </>
              ) : loginMode === 'teacher' ? (
                <>
                  <div>
                    <label htmlFor="teacher-name" className="sr-only">
                      Teacher Name
                    </label>
                    <div className="relative">
                      <User className="w-4 h-4 text-[#FFC928] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        id="teacher-name"
                        type="text"
                        autoComplete="name"
                        value={teacherName}
                        onChange={(e) => {
                          setTeacherName(e.target.value);
                          setError('');
                        }}
                        placeholder="Teacher Name or ID (Username)"
                        className="w-full rounded-lg bg-white text-slate-900 placeholder:text-slate-400 pl-10 pr-4 py-2.5 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-[#FFC928]"
                        required
                      />
                    </div>
                  </div>
                  <div>
                    <label htmlFor="teacher-phone" className="sr-only">
                      Phone Number
                    </label>
                    <div className="relative">
                      <Phone className="w-4 h-4 text-[#FFC928] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        id="teacher-phone"
                        type={showPassword ? 'text' : 'password'}
                        autoComplete="tel"
                        inputMode="tel"
                        value={teacherPhone}
                        onChange={(e) => {
                          setTeacherPhone(e.target.value);
                          setError('');
                        }}
                        placeholder="Registered Phone (Password)"
                        className="w-full rounded-lg bg-white text-slate-900 placeholder:text-slate-400 pl-10 pr-10 py-2.5 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-[#FFC928]"
                        required
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((prev) => !prev)}
                        aria-label={showPassword ? 'Hide phone number' : 'Show phone number'}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700"
                      >
                        {showPassword ? (
                          <EyeOff className="w-4 h-4" />
                        ) : (
                          <Eye className="w-4 h-4" />
                        )}
                      </button>
                    </div>
                  </div>
                </>
              ) : (
                <>
                  <div>
                    <label htmlFor="login-username" className="sr-only">
                      {t('login.username')}
                    </label>
                    <div className="relative">
                      <User className="w-4 h-4 text-[#FFC928] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        id="login-username"
                        type="text"
                        autoComplete="username"
                        value={username}
                        onChange={(e) => {
                          setUsername(e.target.value);
                          setError('');
                        }}
                        placeholder={t('login.username')}
                        className="w-full rounded-lg bg-white text-slate-900 placeholder:text-slate-400 pl-10 pr-4 py-2.5 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-[#FFC928]"
                        required
                      />
                    </div>
                  </div>

                  <div>
                    <label htmlFor="login-password" className="sr-only">
                      {t('login.password')}
                    </label>
                    <div className="relative">
                      <Lock className="w-4 h-4 text-[#FFC928] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        id="login-password"
                        type={showPassword ? 'text' : 'password'}
                        autoComplete="current-password"
                        value={password}
                        onChange={(e) => {
                          setPassword(e.target.value);
                          setError('');
                        }}
                        placeholder={t('login.password')}
                        className="w-full rounded-lg bg-white text-slate-900 placeholder:text-slate-400 pl-10 pr-10 py-2.5 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-[#FFC928]"
                        required
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((prev) => !prev)}
                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700"
                      >
                        {showPassword ? (
                          <EyeOff className="w-4 h-4" />
                        ) : (
                          <Eye className="w-4 h-4" />
                        )}
                      </button>
                    </div>
                  </div>
                </>
              )}

              <div className="flex items-center justify-between gap-2 text-xs pt-0.5">
                <label className="inline-flex items-center gap-2 cursor-pointer text-white/90 select-none">
                  <input
                    type="checkbox"
                    checked={remember}
                    onChange={(e) => setRemember(e.target.checked)}
                    className="w-3.5 h-3.5 rounded accent-[#FFC928]"
                  />
                  <span>{t('login.remember')}</span>
                </label>
                <button
                  type="button"
                  onClick={onOpenConnection}
                  className="hidden text-white/90 hover:text-white underline-offset-2 hover:underline items-center gap-1 whitespace-nowrap"
                >
                  <Link2 className="w-3 h-3" />
                  {t('webAppUrl')}
                </button>
              </div>

              {error && (
                <div
                  role="alert"
                  className="rounded-lg bg-red-500/25 border border-red-200/40 px-3 py-2 text-xs text-white leading-relaxed"
                >
                  {error}
                </div>
              )}

              <button
                type="submit"
                disabled={loading}
                className="w-full mt-2 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#FFC928] hover:bg-[#ffbe00] text-slate-900 text-sm font-bold tracking-wide shadow-md disabled:opacity-70 transition-colors cursor-pointer"
              >
                {loading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    {t('login.signingIn')}
                  </>
                ) : loginMode === 'student' ? (
                  <>
                    <GraduationCap className="w-4 h-4" />
                    Enter Student Portal
                  </>
                ) : loginMode === 'teacher' ? (
                  <>
                    <BookOpen className="w-4 h-4" />
                    Enter Teacher Portal
                  </>
                ) : (
                  t('login.submit')
                )}
              </button>
            </form>

            {/* Quick toggle footer buttons inside card */}
            <div className="mt-5 pt-4 border-t border-white/20 text-center space-y-2">
              {loginMode === 'staff' ? (
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setLoginMode('teacher');
                      setError('');
                    }}
                    className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-white/15 hover:bg-white/25 border border-white/30 text-white text-xs font-semibold transition-colors cursor-pointer"
                  >
                    <BookOpen className="w-3.5 h-3.5" />
                    Teacher Portal
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setLoginMode('student');
                      setError('');
                    }}
                    className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-white/15 hover:bg-white/25 border border-white/30 text-white text-xs font-semibold transition-colors cursor-pointer"
                  >
                    <GraduationCap className="w-3.5 h-3.5" />
                    Student Portal
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setLoginMode('staff');
                    setError('');
                  }}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-white/90 hover:text-white cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  Back to Admin / User Login
                </button>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={onOpenConnection}
            className="mt-4 text-xs text-slate-500 dark:text-slate-400 hover:text-[#6C4DE6] dark:hover:text-violet-300 transition-colors"
          >
            {webAppUrl ? t('login.updateUrl') : 'Connect Google Apps Script URL'}
          </button>
        </section>
      </div>
    </div>
  );
}
