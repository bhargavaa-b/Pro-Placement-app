import React, { useState } from 'react';
import {
  User,
  Mail,
  GraduationCap,
  Calendar,
  ArrowRight,
  ArrowLeft,
  AlertCircle,
} from 'lucide-react';
import { UserProfile } from '../types';
import { ProPlacementAppLogo } from './ProPlacementAppLogo';
import {
  saveSecureProfile,
  sanitizeStrictText,
} from '../utils/securityVault';
import {
  loadCandidateFromFirestore,
  syncCandidateToFirestore,
  MAX_NAME_LENGTH,
  MAX_UNIVERSITY_LENGTH,
  MAX_EMAIL_LENGTH,
  MAX_GRAD_YEAR_LENGTH,
} from '../lib/firebase';
import {
  loadCandidateFromSupabase,
  syncCandidateToSupabase,
} from '../lib/supabase';
import { LegalModalType } from './LegalModals';
import { safeFetchJson } from '../utils/safeFetch';

export interface WelcomeEmailStatus {
  sent: boolean;
  configured: boolean;
  recipient: string;
  message: string;
}

interface CandidateLoginPageProps {
  onLoginSuccess: (user: UserProfile, welcomeEmail?: WelcomeEmailStatus | null) => void;
  onOpenLegalModal?: (modal: LegalModalType) => void;
  onBackToAbout?: () => void;
}

const GRADUATION_YEARS = [
  '2024',
  '2025',
  '2026',
  '2027',
  '2028',
  '2029',
  '2030',
  '2031',
  '2032',
  '2033',
  '2034',
  '2035',
  '2036',
  '2037',
  '2038',
];

export const CandidateLoginPage: React.FC<CandidateLoginPageProps> = ({
  onLoginSuccess,
  onOpenLegalModal,
  onBackToAbout,
}) => {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [university, setUniversity] = useState('');
  const [graduationYear, setGraduationYear] = useState('');
  const [formConsent, setFormConsent] = useState(true);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const [missingFields, setMissingFields] = useState<string[]>([]);

  const finalizeCandidateSession = async (
    baseProfile: UserProfile,
    welcomeEmail?: WelcomeEmailStatus | null
  ) => {
    const todayStr = new Date().toISOString().split('T')[0];
    const TWENTY_FOUR_HOURS_MS = 24 * 60 * 60 * 1000;
    const nowMs = Date.now();
    const serverResetExpired =
      baseProfile.streakDays === 0 && !baseProfile.lastStreakDate;

    let mergedProfile: UserProfile = {
      ...baseProfile,
      streakDays: Math.max(0, baseProfile.streakDays || 0),
      lastStreakDate: baseProfile.lastStreakDate || '',
      dailyTasksDate: baseProfile.dailyTasksDate || todayStr,
      loginStartDate: baseProfile.loginStartDate || todayStr,
    };

    // 1. Check Supabase for existing cloud profile
    const supaProfile = await loadCandidateFromSupabase(baseProfile.email);
    if (supaProfile) {
      const supaUpdatedMs = supaProfile.lastActiveTimestamp || 0;
      const supaStaleOver24h =
        supaUpdatedMs > 0 && nowMs - supaUpdatedMs > TWENTY_FOUR_HOURS_MS;
      const allowCloudStreak = !serverResetExpired && !supaStaleOver24h;

      mergedProfile = {
        ...mergedProfile,
        ...supaProfile,
        name: baseProfile.name || supaProfile.name || 'Candidate',
        university:
          baseProfile.university || supaProfile.university || '',
        graduationYear:
          baseProfile.graduationYear || supaProfile.graduationYear || '',
        streakDays: allowCloudStreak
          ? Math.max(
              mergedProfile.streakDays || 0,
              supaProfile.streakDays || 0
            )
          : mergedProfile.streakDays || 0,
        lastStreakDate: allowCloudStreak
          ? mergedProfile.lastStreakDate || supaProfile.lastStreakDate || ''
          : mergedProfile.lastStreakDate || '',
        streakShieldActive:
          mergedProfile.streakShieldActive ||
          Boolean(supaProfile.streakShieldActive),
        highGameScore: Math.max(
          mergedProfile.highGameScore || 0,
          supaProfile.highGameScore || 0
        ),
        solvedDSAIds: Array.from(
          new Set([
            ...(mergedProfile.solvedDSAIds || []),
            ...(supaProfile.solvedDSAIds || []),
          ])
        ),
        solvedAptitudeIds: Array.from(
          new Set([
            ...(mergedProfile.solvedAptitudeIds || []),
            ...(supaProfile.solvedAptitudeIds || []),
          ])
        ),
        bookmarkedDSAIds: Array.from(
          new Set([
            ...(mergedProfile.bookmarkedDSAIds || []),
            ...(supaProfile.bookmarkedDSAIds || []),
          ])
        ),
      };
    }

    // 2. Check Firestore only if signed-in Firebase user matches this candidate's email
    try {
      const firestoreProfile = await loadCandidateFromFirestore(
        baseProfile.email
      );
      if (firestoreProfile) {
        const fsAllowStreak = !serverResetExpired;
        mergedProfile = {
          ...mergedProfile,
          ...firestoreProfile,
          email: baseProfile.email,
          name: baseProfile.name || firestoreProfile.name || 'Candidate',
          university:
            baseProfile.university ||
            firestoreProfile.university ||
            mergedProfile.university ||
            '',
          graduationYear:
            baseProfile.graduationYear ||
            firestoreProfile.graduationYear ||
            mergedProfile.graduationYear ||
            '',
          streakDays: fsAllowStreak
            ? Math.max(
                mergedProfile.streakDays || 0,
                firestoreProfile.streakDays || 0
              )
            : mergedProfile.streakDays || 0,
          highGameScore: Math.max(
            mergedProfile.highGameScore || 0,
            firestoreProfile.highGameScore || 0
          ),
          solvedDSAIds: Array.from(
            new Set([
              ...(mergedProfile.solvedDSAIds || []),
              ...(firestoreProfile.solvedDSAIds || []),
            ])
          ),
          solvedAptitudeIds: Array.from(
            new Set([
              ...(mergedProfile.solvedAptitudeIds || []),
              ...(firestoreProfile.solvedAptitudeIds || []),
            ])
          ),
        };
      }
    } catch {
      // Non-blocking
    }

    // Save inside encrypted, tamper-evident security vault
    saveSecureProfile(mergedProfile);

    void syncCandidateToSupabase(mergedProfile).catch(() => {});
    try {
      void syncCandidateToFirestore(mergedProfile).catch(() => {});
    } catch {
      // Non-blocking
    }

    onLoginSuccess(mergedProfile, welcomeEmail);
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    const safeName = sanitizeStrictText(name, MAX_NAME_LENGTH);
    const safeEmail = sanitizeStrictText(
      email.toLowerCase(),
      MAX_EMAIL_LENGTH
    );
    const safeUni = sanitizeStrictText(university, MAX_UNIVERSITY_LENGTH);
    const safeGradYear = sanitizeStrictText(
      graduationYear,
      MAX_GRAD_YEAR_LENGTH
    );

    const missing: string[] = [];
    if (!safeName) missing.push('Full Name');
    if (!safeEmail) missing.push('Email ID');
    if (!safeUni) missing.push('College / University Name');
    if (!safeGradYear) missing.push('Graduation Year');
    if (!formConsent) missing.push('Cloud Sync Consent');

    if (missing.length > 0) {
      setMissingFields(missing);
      setErrorMsg(
        `Cannot proceed further — please fill in every row (${missing.join(', ')}).`
      );
      return;
    }

    const emailPattern = /^[^\s@<>()[\]\\,;:\s"]+@(?:[a-zA-Z0-9-]+\.)+[a-zA-Z]{2,}$/;
    if (!emailPattern.test(safeEmail)) {
      setMissingFields(['Email ID']);
      setErrorMsg('Please enter a valid Email ID before proceeding.');
      return;
    }

    setMissingFields([]);
    setIsLoading(true);
    setErrorMsg('');

    const todayStr = new Date().toISOString().split('T')[0];

    const baseProfile: UserProfile = {
      id: `cand_${Date.now()}`,
      name: safeName,
      email: safeEmail,
      dreamCompany: '',
      targetPackage: '',
      targetRole: '',
      university: safeUni,
      graduationYear: safeGradYear,
      consentGiven: true,
      avatarSeed: safeName.toLowerCase().replace(/\s+/g, ''),
      streakDays: 0,
      lastStreakDate: '',
      dailyTasksDate: todayStr,
      loginStartDate: todayStr,
      streakShieldActive: false,
      highGameScore: 0,
      solvedDSAIds: [],
      solvedAptitudeIds: [],
      bookmarkedDSAIds: [],
      dailyTasksCompleted: {
        dsaToday: false,
        aptitudeToday: false,
        commToday: false,
        streakShieldChecked: false,
      },
      mockTestsTaken: 0,
      avgMockAccuracy: 0,
    };

    try {
      const result = await safeFetchJson<{
        user?: Partial<UserProfile>;
        sessionToken?: string;
        welcomeEmail?: WelcomeEmailStatus | null;
        error?: string;
      }>('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: safeName,
          email: safeEmail,
          university: safeUni,
          graduationYear: safeGradYear,
          sendWelcomeEmail: true,
        }),
        timeoutMs: 12000,
        retries: 1,
      });

      if (!result.ok && result.status >= 400 && result.status < 500) {
        setErrorMsg(
          result.data?.error ||
            result.error ||
            'Unable to sign in with these details.'
        );
        setIsLoading(false);
        return;
      }
      const data = result.data;
      if (data?.sessionToken) {
        try {
          sessionStorage.setItem('pp_session_token', data.sessionToken);
        } catch {
          // Ignore
        }
      }
      const candidateUser: UserProfile =
        result.ok && data?.user
          ? {
              ...baseProfile,
              ...data.user,
              graduationYear:
                safeGradYear || data.user.graduationYear || '',
              dreamCompany: '',
              targetPackage: '',
              targetRole: '',
            }
          : baseProfile;

      await finalizeCandidateSession(candidateUser, data?.welcomeEmail || null);
    } catch {
      await finalizeCandidateSession(baseProfile, null);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="relative min-h-screen pp-ambient-bg text-[#18181B] flex flex-col justify-between p-3.5 sm:p-8 font-sans overflow-x-clip">
      {/* Architectural Background Layer */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-0 overflow-hidden"
      >
        <div className="absolute inset-0 pp-architectural-grid" />
        <div className="absolute -top-28 -left-24 w-96 h-96 rounded-full bg-[#0B2545]/[0.06] blur-3xl" />
        <div className="absolute top-12 -right-24 w-96 h-96 rounded-full bg-[#D4AF37]/[0.10] blur-3xl" />
        <div className="absolute -bottom-32 left-1/3 w-[30rem] h-[30rem] rounded-full bg-[#13315C]/[0.05] blur-3xl" />
      </div>

      {/* Top Brand Header */}
      <header className="relative z-10 max-w-4xl w-full mx-auto flex items-center justify-between gap-4 py-3 border-b border-slate-200/80">
        <div className="flex items-center gap-3 min-w-0">
          {onBackToAbout && (
            <button
              type="button"
              onClick={onBackToAbout}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-white hover:bg-slate-50 border border-slate-200 text-xs font-medium text-slate-700 hover:text-[#0B2545] transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>About</span>
            </button>
          )}
          <ProPlacementAppLogo size="sm" showTextBeside />
        </div>
        <div />
      </header>

      {/* Main Login Card */}
      <div className="relative z-10 max-w-lg w-full mx-auto my-auto py-5 sm:py-8 space-y-4">
        <div className="bg-white/95 backdrop-blur-md border border-slate-200/90 rounded-2xl p-5 sm:p-8 shadow-md">
          <div className="border-b border-slate-100 pb-4 mb-6">
            <div className="flex justify-center mb-3">
              <ProPlacementAppLogo size="lg" />
            </div>
            <p className="text-center text-xs uppercase tracking-[0.25em] text-[#0F3057] font-semibold mb-4">
              Engineering the future
            </p>
            <h1 className="text-xl sm:text-2xl font-bold text-[#0B2545] tracking-tight text-center">
              Candidate Sign In
            </h1>
          </div>

          {errorMsg && (
            <div
              role="alert"
              aria-live="assertive"
              className="p-3.5 mb-4 rounded-xl bg-red-50 border border-red-300 text-red-800 text-xs font-semibold flex items-start gap-2.5 shadow-2xs"
            >
              <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          <form onSubmit={handleLogin} noValidate className="space-y-4">
            <div>
              <label
                htmlFor="login-name"
                className="block text-xs font-semibold text-gray-700 mb-1.5"
              >
                Full Name *
              </label>
              <div className="relative">
                <User className="w-4 h-4 text-gray-400 absolute left-3.5 top-3" />
                <input
                  id="login-name"
                  type="text"
                  required
                  maxLength={MAX_NAME_LENGTH}
                  value={name}
                  onChange={(e) => {
                    setName(e.target.value);
                    if (errorMsg) setErrorMsg('');
                    setMissingFields((prev) => prev.filter((f) => f !== 'Full Name'));
                  }}
                  placeholder="Enter your full name"
                  className={`w-full bg-white border rounded-xl pl-10 pr-3.5 py-2.5 text-sm text-gray-900 placeholder:text-gray-400 focus:outline-none focus:border-[#D4AF37] focus:ring-1 focus:ring-[#D4AF37] transition ${
                    missingFields.includes('Full Name')
                      ? 'border-red-500 ring-1 ring-red-400 bg-red-50/30'
                      : 'border-gray-300'
                  }`}
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="login-email"
                className="block text-xs font-semibold text-gray-700 mb-1.5"
              >
                Email ID *
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-gray-400 absolute left-3.5 top-3" />
                <input
                  id="login-email"
                  type="email"
                  required
                  maxLength={MAX_EMAIL_LENGTH}
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    if (errorMsg) setErrorMsg('');
                    setMissingFields((prev) => prev.filter((f) => f !== 'Email ID'));
                  }}
                  placeholder="***************@gmail.com"
                  className={`w-full bg-white border rounded-xl pl-10 pr-3.5 py-2.5 text-sm text-gray-900 placeholder:text-gray-400 focus:outline-none focus:border-[#D4AF37] focus:ring-1 focus:ring-[#D4AF37] transition ${
                    missingFields.includes('Email ID')
                      ? 'border-red-500 ring-1 ring-red-400 bg-red-50/30'
                      : 'border-gray-300'
                  }`}
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="login-uni"
                className="block text-xs font-semibold text-gray-700 mb-1.5"
              >
                College / University Name *
              </label>
              <div className="relative">
                <GraduationCap className="w-4 h-4 text-gray-400 absolute left-3.5 top-3" />
                <input
                  id="login-uni"
                  type="text"
                  required
                  maxLength={MAX_UNIVERSITY_LENGTH}
                  value={university}
                  onChange={(e) => {
                    setUniversity(e.target.value);
                    if (errorMsg) setErrorMsg('');
                    setMissingFields((prev) =>
                      prev.filter((f) => f !== 'College / University Name')
                    );
                  }}
                  placeholder="Enter your college or university"
                  className={`w-full bg-white border rounded-xl pl-10 pr-3.5 py-2.5 text-sm text-gray-900 placeholder:text-gray-400 focus:outline-none focus:border-sky-500 focus:ring-1 focus:ring-sky-500 transition ${
                    missingFields.includes('College / University Name')
                      ? 'border-red-500 ring-1 ring-red-400 bg-red-50/30'
                      : 'border-gray-300'
                  }`}
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="login-grad-year"
                className="block text-xs font-semibold text-gray-700 mb-1.5"
              >
                Graduation Year *
              </label>
              <div className="relative">
                <Calendar className="w-4 h-4 text-gray-400 absolute left-3.5 top-3" />
                <input
                  id="login-grad-year"
                  type="text"
                  required
                  maxLength={MAX_GRAD_YEAR_LENGTH}
                  value={graduationYear}
                  onChange={(e) => {
                    setGraduationYear(e.target.value);
                    if (errorMsg) setErrorMsg('');
                    setMissingFields((prev) =>
                      prev.filter((f) => f !== 'Graduation Year')
                    );
                  }}
                  placeholder="Enter your graduation year (e.g. 2025, 2027, 2028)"
                  className={`w-full bg-white border rounded-xl pl-10 pr-3.5 py-2.5 text-sm text-gray-900 placeholder:text-gray-400 focus:outline-none focus:border-sky-500 focus:ring-1 focus:ring-sky-500 transition font-mono ${
                    missingFields.includes('Graduation Year')
                      ? 'border-red-500 ring-1 ring-red-400 bg-red-50/30'
                      : 'border-gray-300'
                  }`}
                />
              </div>
              <div className="flex flex-wrap items-center gap-1.5 mt-2">
                <span className="text-[11px] text-gray-400 mr-1">
                  Select batch:
                </span>
                {GRADUATION_YEARS.map((yr) => (
                  <button
                    key={yr}
                    type="button"
                    onClick={() => {
                      setGraduationYear(yr);
                      if (errorMsg) setErrorMsg('');
                      setMissingFields((prev) =>
                        prev.filter((f) => f !== 'Graduation Year')
                      );
                    }}
                    className={`px-2.5 py-1 rounded-lg text-xs font-mono font-medium transition ${
                      graduationYear === yr
                        ? 'bg-gradient-to-r from-[#07162B] via-[#0B2545] to-[#1D4E89] text-white font-semibold'
                        : 'bg-[#FAFAFA] text-gray-600 border border-gray-200 hover:border-gray-300'
                    }`}
                  >
                    {yr}
                  </button>
                ))}
              </div>
            </div>

            <div className="pt-1">
              <label className="flex items-start gap-2.5 cursor-pointer text-xs text-gray-600">
                <input
                  type="checkbox"
                  checked={formConsent}
                  onChange={(e) => setFormConsent(e.target.checked)}
                  className="mt-0.5 rounded border-gray-300 text-[#18181B] focus:ring-[#D4AF37]"
                />
                <span>
                  Sync my learning progress, solved questions, and communication sessions to my cloud profile.
                </span>
              </label>
            </div>

            <div className="pt-2">
              <button
                type="submit"
                disabled={isLoading}
                className="w-full py-3 bg-[#18181B] hover:bg-gray-800 text-white font-semibold text-sm rounded-xl shadow-xs transition flex items-center justify-center gap-2 disabled:opacity-50"
              >
                <span>
                  {isLoading ? 'Signing In...' : 'Proceed to Course Syllabus'}
                </span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </form>
        </div>
      </div>

      {/* Footer */}
      <footer className="relative z-10 max-w-4xl w-full mx-auto text-center py-4 border-t border-gray-200/80 text-xs text-gray-500 space-y-2">
        {onOpenLegalModal && (
          <div className="flex flex-wrap items-center justify-center gap-3 text-[11px] font-medium text-gray-600">
            <button
              type="button"
              onClick={() => onOpenLegalModal('PRIVACY')}
              className="hover:text-gray-900 underline-offset-4 hover:underline cursor-pointer"
            >
              Privacy Policy
            </button>
            <span aria-hidden="true" className="text-gray-300">·</span>
            <button
              type="button"
              onClick={() => onOpenLegalModal('TERMS')}
              className="hover:text-gray-900 underline-offset-4 hover:underline cursor-pointer"
            >
              Terms &amp; Conditions
            </button>
          </div>
        )}
      </footer>
    </div>
  );
};
