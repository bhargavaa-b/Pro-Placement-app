import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  LayoutGrid,
  Code2,
  Brain,
  Calendar,
  Gamepad2,
  FileText,
  Compass,
  User,
  ShieldCheck,
  Menu,
  X,
  LogOut,
  Flame,
  ArrowLeft,
  Bell,
  BellRing,
  MailCheck,
  Megaphone,
} from 'lucide-react';
import { UserProfile } from './types';
import { ProfileManager } from './components/ProfileManager';
import { CandidateLoginPage } from './components/CandidateLoginPage';
import { AboutProPlacementPage } from './components/AboutProPlacementPage';
import { ContentsList, BlackRedMicIcon } from './components/ContentsList';
import { DsaHub } from './components/DsaHub';
import { AptitudeArena, AptitudeScoreResult } from './components/AptitudeArena';
import { VoiceCoach } from './components/VoiceCoach';
import { CurriculumRoadmap } from './components/CurriculumRoadmap';
import { ByteRunnerGame } from './components/ByteRunnerGame';
import { AtsResumeBuilder } from './components/AtsResumeBuilder';
import { InterviewHub } from './components/InterviewHub';
import {
  NotificationsWindowModal,
  AppBroadcastNotification,
} from './components/NotificationsWindowModal';
import { ProPlacementChatbot } from './components/ProPlacementChatbot';
import { StreakUrgencyBanner } from './components/StreakUrgencyBanner';
import { streakNotificationService } from './services/streakNotificationService';
import {
  LegalModals,
  CookieConsentBanner,
  LegalModalType,
} from './components/LegalModals';
import { ProPlacementAppLogo } from './components/ProPlacementAppLogo';
import { IntroSplashAnimation } from './components/IntroSplashAnimation';
import {
  loadSecureProfile,
  saveSecureProfile,
  clearSecureVault,
} from './utils/securityVault';
import {
  auth,
  onAuthStateChanged,
  syncCandidateToFirestore,
  recordSolvedProblemInFirestore,
  loadCandidateFromFirestore,
  subscribeCandidateFromFirestore,
  subscribeAdminNotificationsFromFirestore,
} from './lib/firebase';
import {
  syncCandidateToSupabase,
  loadCandidateFromSupabase,
} from './lib/supabase';
import { safeFetchJson } from './utils/safeFetch';

type NavTab =
  | 'contents'
  | 'dsa'
  | 'aptitude'
  | 'voice'
  | 'curriculum'
  | 'interview'
  | 'resume'
  | 'arcade'
  | 'profile';

function getTodayDateString(): string {
  return new Date().toISOString().split('T')[0];
}

function getDaysDifference(startDateStr: string, endDateStr: string): number {
  if (!startDateStr || !endDateStr) return 999;
  const start = new Date(startDateStr + 'T00:00:00Z').getTime();
  const end = new Date(endDateStr + 'T00:00:00Z').getTime();
  if (isNaN(start) || isNaN(end)) return 999;
  return Math.max(0, Math.round((end - start) / (1000 * 60 * 60 * 24)));
}

const TWENTY_FOUR_HOURS_MS = 24 * 60 * 60 * 1000;

function readStreakResetMs(email: string): number {
  try {
    const raw = localStorage.getItem(`pp_streak_reset_${email.trim().toLowerCase()}`);
    return raw ? Number(raw) || 0 : 0;
  } catch {
    return 0;
  }
}

function writeStreakResetMs(email: string, ts: number): void {
  try {
    localStorage.setItem(`pp_streak_reset_${email.trim().toLowerCase()}`, String(ts));
  } catch {
    // Ignore
  }
}

/**
 * Enforces that daily streak counts when candidate completes daily tasks,
 * and strictly resets streakDays to 0 if the candidate does not use the app within 24 hours.
 */
function normalizeDailyStreak(profile: UserProfile): {
  streakDays: number;
  lastStreakDate: string;
  dailyTasksDate: string;
  loginStartDate: string;
  lastActiveTimestamp: number;
  streakResetAtMs?: number;
  streakExpired?: boolean;
  dailyTasksCompleted: UserProfile['dailyTasksCompleted'];
} {
  const todayStr = getTodayDateString();
  const loginStartDate = profile.loginStartDate || todayStr;
  const nowMs = Date.now();
  const emailKey = profile.email ? profile.email.trim().toLowerCase() : 'user';

  // Read previous active timestamp BEFORE recording current activity
  let prevActiveMs = 0;
  if (typeof profile.lastActiveTimestamp === 'number' && profile.lastActiveTimestamp > 0) {
    prevActiveMs = profile.lastActiveTimestamp;
  } else {
    try {
      const stored =
        localStorage.getItem(`pp_last_active_${emailKey}`) ||
        localStorage.getItem('pp_last_active_timestamp');
      if (stored) prevActiveMs = Number(stored) || 0;
    } catch {
      // Ignore
    }
  }

  // Update current active timestamp
  try {
    localStorage.setItem(`pp_last_active_${emailKey}`, String(nowMs));
    localStorage.setItem('pp_last_active_timestamp', String(nowMs));
  } catch {
    // Ignore
  }

  const prevTasksDate =
    profile.dailyTasksDate ||
    (profile.lastStreakDate === todayStr ? todayStr : '');

  let dailyTasksCompleted = {
    dsaToday: Boolean(profile.dailyTasksCompleted?.dsaToday),
    aptitudeToday: Boolean(profile.dailyTasksCompleted?.aptitudeToday),
    commToday: Boolean(profile.dailyTasksCompleted?.commToday),
    streakShieldChecked: Boolean(
      profile.dailyTasksCompleted?.streakShieldChecked
    ),
  };

  // Reset daily task flags if the calendar day has changed
  if (prevTasksDate && prevTasksDate !== todayStr) {
    dailyTasksCompleted = {
      dsaToday: false,
      aptitudeToday: false,
      commToday: false,
      streakShieldChecked: false,
    };
  }

  const hasCompletedAnyTaskToday = Boolean(
    dailyTasksCompleted.dsaToday ||
      dailyTasksCompleted.aptitudeToday ||
      dailyTasksCompleted.commToday
  );

  let streakDays =
    typeof profile.streakDays === 'number' && profile.streakDays >= 0
      ? profile.streakDays
      : 0;
  let lastStreakDate = profile.lastStreakDate || '';
  let streakResetAtMs = profile.streakResetAtMs || readStreakResetMs(emailKey) || undefined;
  let streakExpired = Boolean(profile.streakExpired);

  // 24-HOUR STRICT INACTIVITY ZERO RULE:
  // If the user has not used the app within 24 hours (86,400,000 ms), their streak resets to zero.
  const isInactiveOver24Hours = prevActiveMs > 0 && nowMs - prevActiveMs > TWENTY_FOUR_HOURS_MS;
  const daysDiff = lastStreakDate ? getDaysDifference(lastStreakDate, todayStr) : 999;

  if (isInactiveOver24Hours || (lastStreakDate && daysDiff > 1)) {
    if (streakDays > 0 || lastStreakDate) {
      streakResetAtMs = nowMs;
      writeStreakResetMs(emailKey, nowMs);
      streakExpired = true;
    }
    streakDays = 0;
    lastStreakDate = '';
  }

  if (hasCompletedAnyTaskToday) {
    streakExpired = false;
    if (lastStreakDate === todayStr && streakDays >= 1) {
      streakDays = Math.max(1, streakDays);
    } else if (lastStreakDate && lastStreakDate !== todayStr && daysDiff === 1 && !isInactiveOver24Hours) {
      streakDays = Math.max(0, streakDays) + 1;
      lastStreakDate = todayStr;
    } else {
      streakDays = 1;
      lastStreakDate = todayStr;
    }
  } else {
    // 0 daily tasks completed today: check if yesterday's streak is still alive within 24 hours
    if (lastStreakDate === todayStr && !isInactiveOver24Hours) {
      streakDays = Math.max(0, streakDays);
    } else if (lastStreakDate && daysDiff === 1 && !isInactiveOver24Hours) {
      streakDays = Math.max(0, streakDays);
    } else {
      if (streakDays > 0 || lastStreakDate) {
        streakResetAtMs = nowMs;
        writeStreakResetMs(emailKey, nowMs);
        streakExpired = true;
      }
      streakDays = 0;
      lastStreakDate = '';
    }
  }

  return {
    streakDays,
    lastStreakDate,
    dailyTasksDate: todayStr,
    loginStartDate,
    lastActiveTimestamp: nowMs,
    streakResetAtMs,
    streakExpired,
    dailyTasksCompleted,
  };
}

export default function App() {
  const [showIntroAnimation, setShowIntroAnimation] = useState(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      if (params.get('legal')) return false;
    } catch {
      // Ignore
    }
    return true;
  });
  const [introNextTarget, setIntroNextTarget] = useState<
    'about' | 'login_or_workspace'
  >('about');
  const [showAboutPage, setShowAboutPage] = useState(true);
  const [hasEnteredWorkspace, setHasEnteredWorkspace] = useState(false);
  const [activeTab, setActiveTab] = useState<NavTab>(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      const t = params.get('tab') as NavTab | null;
      const valid: NavTab[] = [
        'contents',
        'dsa',
        'aptitude',
        'voice',
        'curriculum',
        'interview',
        'resume',
        'arcade',
        'profile',
      ];
      if (t && valid.includes(t)) return t;
    } catch {
      // Ignore
    }
    return 'contents';
  });
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [showNotificationsModal, setShowNotificationsModal] = useState(false);
  const [notificationsInitialView, setNotificationsInitialView] = useState<
    'inbox' | 'admin' | 'streak'
  >('inbox');
  const [broadcastNotifications, setBroadcastNotifications] = useState<
    AppBroadcastNotification[]
  >([]);
  const [lastReadNotifMs, setLastReadNotifMs] = useState<number>(0);
  const [liveNotifToast, setLiveNotifToast] =
    useState<AppBroadcastNotification | null>(null);
  const [welcomeEmailNotice, setWelcomeEmailNotice] = useState<string | null>(null);
  const [tabHistory, setTabHistory] = useState<NavTab[]>(() => {
    return activeTab !== 'contents' ? ['contents', activeTab] : ['contents'];
  });
  const tabHistoryRef = useRef<NavTab[]>(tabHistory);
  useEffect(() => {
    tabHistoryRef.current = tabHistory;
  }, [tabHistory]);

  const [legalModal, setLegalModal] = useState<LegalModalType>(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      const legal = (params.get('legal') || '').toLowerCase();
      if (legal === 'privacy') return 'PRIVACY';
      if (legal === 'terms') return 'TERMS';
      if (legal === 'cookie') return 'COOKIE';
      if (legal === 'refund') return 'REFUND';
      if (legal === 'delete-account' || legal === 'delete') return 'DELETE_ACCOUNT';
    } catch {
      // Ignore
    }
    return null;
  });

  // Active User Profile State (Loaded from Encrypted Tamper-Evident Security Vault)
  const [currentProfile, setCurrentProfile] = useState<UserProfile | null>(
    () => {
      const parsed = loadSecureProfile();
      if (parsed && parsed.email && parsed.name) {
        const base: UserProfile = {
          id: parsed.id || `cand_${Date.now()}`,
          name: parsed.name,
          email: parsed.email,
          university: parsed.university || 'Engineering Institution',
          graduationYear: parsed.graduationYear || '',
          dreamCompany: '',
          targetPackage: '',
          targetRole: '',
          consentGiven: true,
          avatarSeed: parsed.avatarSeed || parsed.name.toLowerCase(),
          streakDays:
            typeof parsed.streakDays === 'number' ? parsed.streakDays : 0,
          lastStreakDate: parsed.lastStreakDate || '',
          dailyTasksDate: parsed.dailyTasksDate || '',
          loginStartDate: parsed.loginStartDate,
          lastActiveTimestamp:
            typeof parsed.lastActiveTimestamp === 'number'
              ? parsed.lastActiveTimestamp
              : undefined,
          streakResetAtMs:
            typeof parsed.streakResetAtMs === 'number'
              ? parsed.streakResetAtMs
              : undefined,
          streakExpired: Boolean(parsed.streakExpired),
          streakShieldActive: Boolean(parsed.streakShieldActive),
          highGameScore:
            typeof parsed.highGameScore === 'number' ? parsed.highGameScore : 0,
          solvedDSAIds: Array.isArray(parsed.solvedDSAIds)
            ? parsed.solvedDSAIds
            : [],
          solvedAptitudeIds: Array.isArray(parsed.solvedAptitudeIds)
            ? parsed.solvedAptitudeIds
            : [],
          bookmarkedDSAIds: Array.isArray(parsed.bookmarkedDSAIds)
            ? parsed.bookmarkedDSAIds
            : [],
          dailyTasksCompleted: {
            dsaToday: Boolean(parsed.dailyTasksCompleted?.dsaToday),
            aptitudeToday: Boolean(parsed.dailyTasksCompleted?.aptitudeToday),
            commToday: Boolean(parsed.dailyTasksCompleted?.commToday),
            streakShieldChecked: Boolean(
              parsed.dailyTasksCompleted?.streakShieldChecked
            ),
          },
          mockTestsTaken:
            typeof parsed.mockTestsTaken === 'number'
              ? parsed.mockTestsTaken
              : 0,
          avgMockAccuracy:
            typeof parsed.avgMockAccuracy === 'number'
              ? parsed.avgMockAccuracy
              : 0,
        };
        const normalized = normalizeDailyStreak(base);
        const finalProfile = {
          ...base,
          ...normalized,
        };
        saveSecureProfile(finalProfile);
        return finalProfile;
      }
      return null;
    }
  );

  // Realtime multi-device cloud synchronizer (Phone & Laptop, visibility-aware & non-polling-storm)
  const lastRemoteSyncMsRef = useRef<number>(0);
  const syncWithRemoteCloud = useCallback(async (targetEmail?: string) => {
    const email = (targetEmail || currentProfile?.email || '').trim().toLowerCase();
    if (!email) return;

    lastRemoteSyncMsRef.current = Date.now();
    try {
      const result = await safeFetchJson<{ success?: boolean; user?: any }>(
        `/api/auth/profile?email=${encodeURIComponent(email)}`,
        { timeoutMs: 10000, retries: 1 }
      );
      if (result.ok && result.data?.success && result.data?.user) {
        const remote = result.data.user;
        const nowMs = Date.now();
        const remoteActiveMs =
          typeof remote.lastActiveTimestamp === 'number'
            ? remote.lastActiveTimestamp
            : typeof remote.lastHeartbeatMs === 'number'
              ? remote.lastHeartbeatMs
              : 0;
        const remoteInactiveOver24h =
          remoteActiveMs > 0 && nowMs - remoteActiveMs > TWENTY_FOUR_HOURS_MS;

        setCurrentProfile((prev) => {
          if (!prev || prev.email.trim().toLowerCase() !== email) return prev;

          const localResetAt = prev.streakResetAtMs || readStreakResetMs(email);
          const localStreakZeroed =
            prev.streakDays === 0 &&
            !prev.lastStreakDate &&
            Boolean(prev.streakExpired || localResetAt > 0);
          const remoteIsOlderThanReset =
            localResetAt > 0 && (remoteActiveMs === 0 || remoteActiveMs <= localResetAt);

          const remoteExpired =
            remoteInactiveOver24h ||
            (Number(remote.streakDays) === 0 && !remote.lastStreakDate);

          let mergedStreak = 0;
          let mergedLastStreakDate = '';
          if (remoteExpired || (localStreakZeroed && remoteIsOlderThanReset)) {
            mergedStreak = 0;
            mergedLastStreakDate = '';
          } else {
            mergedStreak = Math.max(prev.streakDays || 0, Number(remote.streakDays) || 0);
            mergedLastStreakDate = remote.lastStreakDate || prev.lastStreakDate || '';
          }

          const mergedShield = Boolean(prev.streakShieldActive || remote.streakShieldActive);
          const mergedDSA = Array.from(new Set([...(prev.solvedDSAIds || []), ...(remote.solvedDSAIds || [])]));
          const mergedApt = Array.from(new Set([...(prev.solvedAptitudeIds || []), ...(remote.solvedAptitudeIds || [])]));
          const mergedBmk = Array.from(new Set([...(prev.bookmarkedDSAIds || []), ...(remote.bookmarkedDSAIds || [])]));
          const mergedScore = Math.max(prev.highGameScore || 0, Number(remote.highGameScore) || 0);

          const todayStr = getTodayDateString();
          const prevIsToday = prev.dailyTasksDate === todayStr;
          const remoteIsToday = remote.dailyTasksDate === todayStr;

          const mergedTasks =
            mergedStreak === 0 && !mergedLastStreakDate && localStreakZeroed
              ? {
                  dsaToday: false,
                  aptitudeToday: false,
                  commToday: false,
                  streakShieldChecked: false,
                }
              : {
                  dsaToday: Boolean((prevIsToday && prev.dailyTasksCompleted?.dsaToday) || (remoteIsToday && remote.dailyTasksCompleted?.dsaToday)),
                  aptitudeToday: Boolean((prevIsToday && prev.dailyTasksCompleted?.aptitudeToday) || (remoteIsToday && remote.dailyTasksCompleted?.aptitudeToday)),
                  commToday: Boolean((prevIsToday && prev.dailyTasksCompleted?.commToday) || (remoteIsToday && remote.dailyTasksCompleted?.commToday)),
                  streakShieldChecked: Boolean((prevIsToday && prev.dailyTasksCompleted?.streakShieldChecked) || (remoteIsToday && remote.dailyTasksCompleted?.streakShieldChecked)),
                };

          const noMeaningfulChange =
            prev.streakDays === mergedStreak &&
            prev.streakShieldActive === mergedShield &&
            prev.highGameScore === mergedScore &&
            prev.solvedDSAIds.length === mergedDSA.length &&
            prev.solvedAptitudeIds.length === mergedApt.length &&
            prev.bookmarkedDSAIds.length === mergedBmk.length &&
            prev.dailyTasksCompleted?.dsaToday === mergedTasks.dsaToday &&
            prev.dailyTasksCompleted?.aptitudeToday === mergedTasks.aptitudeToday &&
            prev.dailyTasksCompleted?.commToday === mergedTasks.commToday;

          if (noMeaningfulChange) return prev;

          const rawMerged: UserProfile = {
            ...prev,
            name: prev.name || remote.name || 'Candidate',
            university: prev.university || remote.university || 'Engineering Institution',
            graduationYear: prev.graduationYear || remote.graduationYear || '',
            streakDays: mergedStreak,
            lastStreakDate: mergedLastStreakDate,
            dailyTasksDate: todayStr,
            streakShieldActive: mergedShield,
            highGameScore: mergedScore,
            solvedDSAIds: mergedDSA,
            solvedAptitudeIds: mergedApt,
            bookmarkedDSAIds: mergedBmk,
            dailyTasksCompleted: mergedTasks,
          };
          const normalized = normalizeDailyStreak(rawMerged);
          const merged = { ...rawMerged, ...normalized };
          saveSecureProfile(merged);
          return merged;
        });
      }
    } catch {
      // Non-blocking
    }
  }, [currentProfile?.email]);

  // Sync with Firebase Auth & Realtime Firestore listener
  useEffect(() => {
    let unsubFs: (() => void) | undefined;
    const unsubAuth = onAuthStateChanged(auth, async (fbUser) => {
      if (fbUser && fbUser.emailVerified && fbUser.email) {
        syncWithRemoteCloud(fbUser.email);
        try {
          unsubFs = subscribeCandidateFromFirestore((remoteData) => {
            setCurrentProfile((prev) => {
              if (!prev) return prev;
              const email = prev.email.trim().toLowerCase();
              const localResetAt = prev.streakResetAtMs || readStreakResetMs(email);
              const localZeroed =
                prev.streakDays === 0 &&
                !prev.lastStreakDate &&
                Boolean(prev.streakExpired || localResetAt > 0);
              const updated: UserProfile = {
                ...prev,
                ...remoteData,
                streakDays: localZeroed
                  ? 0
                  : Math.max(prev.streakDays || 0, remoteData.streakDays || 0),
                highGameScore: Math.max(prev.highGameScore || 0, remoteData.highGameScore || 0),
              };
              const normalized = normalizeDailyStreak(updated);
              const merged = { ...updated, ...normalized };
              saveSecureProfile(merged);
              return merged;
            });
          });
        } catch {
          // Non-blocking
        }
      }
    });
    return () => {
      unsubAuth();
      if (unsubFs) unsubFs();
    };
  }, [syncWithRemoteCloud]);

  // Visibility-Aware Cloud Sync + Immediate 24-Hour Expiry Sync
  useEffect(() => {
    if (!currentProfile?.email) return;
    const activeEmail = currentProfile.email.trim().toLowerCase();

    // If initial local normalization expired the streak to 0, push 0 immediately to backend/Supabase/Firestore
    if (currentProfile.streakExpired && currentProfile.streakDays === 0) {
      let sessionToken = '';
      try {
        sessionToken = sessionStorage.getItem('pp_session_token') || '';
      } catch {
        // Ignore
      }
      safeFetchJson('/api/auth/sync', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Session-Token': sessionToken,
        },
        body: JSON.stringify({ user: currentProfile }),
        timeoutMs: 10000,
        retries: 1,
      }).catch(() => {});
      syncCandidateToSupabase(currentProfile).catch(() => {});
      syncCandidateToFirestore(currentProfile).catch(() => {});
    }

    // 1. Initial hydrate from Supabase & server
    loadCandidateFromSupabase(activeEmail).then((supaData) => {
      if (!supaData) return;
      setCurrentProfile((prev) => {
        if (!prev || prev.email.trim().toLowerCase() !== activeEmail) return prev;
        const supaActiveMs = supaData.lastActiveTimestamp || 0;
        const supaStaleOver24h =
          supaActiveMs > 0 && Date.now() - supaActiveMs > TWENTY_FOUR_HOURS_MS;
        const localResetAt = prev.streakResetAtMs || readStreakResetMs(activeEmail);
        const localZeroed =
          prev.streakDays === 0 &&
          !prev.lastStreakDate &&
          Boolean(prev.streakExpired || localResetAt > 0);
        const supaOlderThanReset =
          localResetAt > 0 && (supaActiveMs === 0 || supaActiveMs <= localResetAt);

        const rawMerged: UserProfile = {
          ...prev,
          graduationYear: prev.graduationYear || supaData.graduationYear || '',
          streakDays:
            supaStaleOver24h || (localZeroed && supaOlderThanReset)
              ? prev.streakDays || 0
              : Math.max(prev.streakDays || 0, supaData.streakDays || 0),
          streakShieldActive: prev.streakShieldActive || Boolean(supaData.streakShieldActive),
          highGameScore: Math.max(prev.highGameScore, supaData.highGameScore || 0),
          solvedDSAIds: Array.from(new Set([...(prev.solvedDSAIds || []), ...(supaData.solvedDSAIds || [])])),
          solvedAptitudeIds: Array.from(new Set([...(prev.solvedAptitudeIds || []), ...(supaData.solvedAptitudeIds || [])])),
          bookmarkedDSAIds: Array.from(new Set([...(prev.bookmarkedDSAIds || []), ...(supaData.bookmarkedDSAIds || [])])),
        };
        const normalized = normalizeDailyStreak(rawMerged);
        const merged: UserProfile = { ...rawMerged, ...normalized };
        saveSecureProfile(merged);
        return merged;
      });
    });

    syncWithRemoteCloud(activeEmail);

    // 2. Background sync every ~90-105s ONLY while tab is visible (with jitter)
    const syncJitterMs = 90_000 + Math.floor(Math.random() * 15_000);
    const syncTimer = setInterval(() => {
      if (document.visibilityState === 'visible') {
        syncWithRemoteCloud(activeEmail);
      }
    }, syncJitterMs);

    // 3. Enforce 24h streak check & sync when returning to tab/window (throttled to at most once every 15s)
    const handleActiveFocus = () => {
      if (document.visibilityState !== 'visible') return;
      setCurrentProfile((prev) => {
        if (!prev) return prev;
        const normalized = normalizeDailyStreak(prev);
        const updated = { ...prev, ...normalized };
        saveSecureProfile(updated);
        if (updated.streakExpired && updated.streakDays === 0 && prev.streakDays > 0) {
          safeFetchJson('/api/auth/sync', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ user: updated }),
            timeoutMs: 10000,
            retries: 1,
          }).catch(() => {});
          syncCandidateToSupabase(updated).catch(() => {});
          syncCandidateToFirestore(updated).catch(() => {});
        }
        return updated;
      });
      if (Date.now() - lastRemoteSyncMsRef.current > 15_000) {
        syncWithRemoteCloud(activeEmail);
      }
    };
    window.addEventListener('visibilitychange', handleActiveFocus);
    window.addEventListener('focus', handleActiveFocus);

    return () => {
      clearInterval(syncTimer);
      window.removeEventListener('visibilitychange', handleActiveFocus);
      window.removeEventListener('focus', handleActiveFocus);
    };
  }, [currentProfile?.email, syncWithRemoteCloud]);

  // Phone Streak Retention Notification background watcher (24h rule, 8h warning window)
  useEffect(() => {
    if (!currentProfile) return;
    const cleanup = streakNotificationService.startWatcher(currentProfile.streakDays || 1);
    return () => cleanup();
  }, [currentProfile?.streakDays]);

  // Load persisted unread cutoff for candidate
  useEffect(() => {
    const emailKey = (currentProfile?.email || 'guest').trim().toLowerCase();
    try {
      const saved = localStorage.getItem(`pp_notif_read_ms_${emailKey}`);
      setLastReadNotifMs(saved ? Number(saved) || 0 : 0);
    } catch {
      setLastReadNotifMs(0);
    }
  }, [currentProfile?.email]);

  const mergeNotificationList = useCallback(
    (incoming: AppBroadcastNotification[]) => {
      setBroadcastNotifications((prev) => {
        const map = new Map<string, AppBroadcastNotification>();
        for (const item of prev) {
          if (item?.id) map.set(item.id, item);
        }
        for (const item of incoming) {
          if (item?.id) map.set(item.id, item);
        }
        return Array.from(map.values())
          .sort(
            (a, b) =>
              (Date.parse(b.createdAt) || 0) - (Date.parse(a.createdAt) || 0)
          )
          .slice(0, 200);
      });
    },
    []
  );

  // Real-time Admin Broadcast Notification subscription (SSE primary + disconnected fallback poll + Firestore mirror)
  useEffect(() => {
    if (!currentProfile) return;

    let evtSource: EventSource | null = null;

    const fetchNotifications = () => {
      safeFetchJson<{ notifications?: AppBroadcastNotification[] }>(
        '/api/notifications',
        { timeoutMs: 10000, retries: 1 }
      )
        .then((res) => {
          if (res.ok && res.data?.notifications && Array.isArray(res.data.notifications)) {
            mergeNotificationList(res.data.notifications);
          }
        })
        .catch(() => {});
    };

    try {
      evtSource = new EventSource('/api/notifications/stream');
      evtSource.onmessage = (event) => {
        try {
          const payload = JSON.parse(event.data);
          if (
            payload?.type === 'init' &&
            Array.isArray(payload.notifications)
          ) {
            mergeNotificationList(payload.notifications);
          } else if (
            payload?.type === 'broadcast' &&
            payload.notification?.id
          ) {
            const incoming: AppBroadcastNotification = payload.notification;
            mergeNotificationList([incoming]);
            setLiveNotifToast(incoming);
            setTimeout(() => {
              setLiveNotifToast((curr) =>
                curr?.id === incoming.id ? null : curr
              );
            }, 6500);

            if (
              typeof window !== 'undefined' &&
              'Notification' in window &&
              Notification.permission === 'granted'
            ) {
              try {
                new Notification(incoming.title, {
                  body: incoming.message,
                });
              } catch {
                // Ignore Notification errors on restricted contexts
              }
            }
          } else if (
            payload?.type === 'seen_update' &&
            payload.counts &&
            typeof payload.counts === 'object'
          ) {
            setBroadcastNotifications((prev) =>
              prev.map((n) =>
                typeof payload.counts[n.id] === 'number'
                  ? { ...n, seenCount: payload.counts[n.id] }
                  : n
              )
            );
          } else if (payload?.type === 'delete' && typeof payload.id === 'string') {
            setBroadcastNotifications((prev) =>
              prev.filter((n) => n.id !== payload.id)
            );
          }
        } catch {
          // Ignore malformed SSE frame
        }
      };
    } catch {
      fetchNotifications();
    }

    // Fallback polling every ~90s ONLY if SSE stream is not open
    const fallbackJitterMs = 90_000 + Math.floor(Math.random() * 15_000);
    const pollTimer = setInterval(() => {
      if (!evtSource || evtSource.readyState !== EventSource.OPEN) {
        fetchNotifications();
      }
    }, fallbackJitterMs);

    let unsubFsNotifs: (() => void) | undefined;
    try {
      unsubFsNotifs = subscribeAdminNotificationsFromFirestore((fsItems) => {
        const mapped: AppBroadcastNotification[] = fsItems.map((it) => ({
          id: it.id,
          title: it.title,
          message: it.message,
          priority: it.priority,
          senderName: 'Admin · Pro Placement',
          createdAt: it.createdAt,
        }));
        mergeNotificationList(mapped);
      });
    } catch {
      // Non-blocking
    }

    return () => {
      clearInterval(pollTimer);
      if (evtSource) evtSource.close();
      if (unsubFsNotifs) unsubFsNotifs();
    };
  }, [currentProfile?.email, mergeNotificationList]);

  const reportNotificationsSeenToServer = useCallback(
    (items: AppBroadcastNotification[]) => {
      const email = (currentProfile?.email || '').trim().toLowerCase();
      if (!email || items.length === 0) return;
      const ids = items.map((n) => n.id).filter(Boolean).slice(0, 200);
      if (ids.length === 0) return;
      safeFetchJson<{ counts?: Record<string, number> }>(
        '/api/notifications/seen',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email, notificationIds: ids }),
          timeoutMs: 10000,
          retries: 1,
        }
      )
        .then((res) => {
          if (res.ok && res.data?.counts && typeof res.data.counts === 'object') {
            const counts = res.data.counts;
            setBroadcastNotifications((prev) =>
              prev.map((n) =>
                typeof counts[n.id] === 'number'
                  ? { ...n, seenCount: counts[n.id] }
                  : n
              )
            );
          }
        })
        .catch(() => {});
    },
    [currentProfile?.email]
  );

  const markAllNotificationsRead = useCallback(() => {
    const now = Date.now();
    setLastReadNotifMs(now);
    const emailKey = (currentProfile?.email || 'guest').trim().toLowerCase();
    try {
      localStorage.setItem(`pp_notif_read_ms_${emailKey}`, String(now));
    } catch {
      // Ignore
    }
    reportNotificationsSeenToServer(broadcastNotifications);
  }, [
    currentProfile?.email,
    broadcastNotifications,
    reportNotificationsSeenToServer,
  ]);

  const unreadNotifCount = broadcastNotifications.filter(
    (n) => (Date.parse(n.createdAt) || 0) > lastReadNotifMs
  ).length;

  const updateProfile = useCallback((updated: UserProfile) => {
    const normalized = normalizeDailyStreak(updated);
    const cleanProfile: UserProfile = {
      ...updated,
      ...normalized,
      dreamCompany: '',
      targetPackage: '',
      targetRole: '',
    };
    setCurrentProfile(cleanProfile);
    saveSecureProfile(cleanProfile);

    // Sync to Express API with session token verification
    let sessionToken = '';
    try {
      sessionToken = sessionStorage.getItem('pp_session_token') || '';
    } catch {
      // Ignore storage access restriction
    }
    safeFetchJson('/api/auth/sync', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Session-Token': sessionToken,
      },
      body: JSON.stringify({ user: cleanProfile }),
      timeoutMs: 12000,
      retries: 1,
    }).catch(() => {});

    // Sync to Supabase
    syncCandidateToSupabase(cleanProfile).catch(() => {});

    // Sync to Firebase Firestore
    syncCandidateToFirestore(cleanProfile).catch(() => {});
  }, []);

  const handleLogout = () => {
    clearSecureVault();
    auth.signOut().catch(() => {});
    setTabHistory(['contents']);
    setActiveTab('contents');
    setHasEnteredWorkspace(false);
    setShowAboutPage(false);
    setCurrentProfile(null);
  };

  const exitFullscreenSafe = useCallback(() => {
    try {
      if (document.fullscreenElement) {
        document.exitFullscreen?.().catch(() => {});
      }
    } catch {
      // Ignore
    }
  }, []);

  // Consecutive back tracking for mobile phone back button & gesture navigation
  const consecutiveBackCountRef = useRef<number>(0);
  const lastBackTimeRef = useRef<number>(0);
  const [showExitToast, setShowExitToast] = useState(false);
  const exitToastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const showExitToastNotification = useCallback(() => {
    setShowExitToast(true);
    if (exitToastTimerRef.current) {
      clearTimeout(exitToastTimerRef.current);
    }
    exitToastTimerRef.current = setTimeout(() => {
      setShowExitToast(false);
    }, 2500);
  }, []);

  const performAppExit = useCallback(() => {
    setShowExitToast(false);
    consecutiveBackCountRef.current = 0;
    try {
      window.close();
    } catch {
      // Ignore
    }
    try {
      window.history.back();
    } catch {
      // Ignore
    }
  }, []);

  /**
   * Unified backward navigation handler:
   * 1. 1st back: returns to previous page (or dismisses open subviews/modals).
   * 2. 2nd back (if done twice): returns directly to Home page ('contents').
   * 3. 3rd back (if done once more from Home): exits the app.
   */
  const executeBackNavigation = useCallback((_source: 'ui' | 'popstate') => {
    // 1. Check subview handler (e.g. active question in DSA Hub or timed mock in Aptitude)
    const win = window as unknown as {
      __ppSubViewBackHandler?: (() => boolean) | null;
    };
    if (typeof win.__ppSubViewBackHandler === 'function') {
      const handled = win.__ppSubViewBackHandler();
      if (handled) {
        return;
      }
    }

    // 2. Check notifications modal & legal modal
    if (showNotificationsModal) {
      setShowNotificationsModal(false);
      return;
    }
    if (legalModal) {
      setLegalModal(null);
      return;
    }

    // 3. Check mobile menu
    if (mobileMenuOpen) {
      setMobileMenuOpen(false);
      return;
    }

    const now = Date.now();
    if (now - lastBackTimeRef.current < 2500) {
      consecutiveBackCountRef.current += 1;
    } else {
      consecutiveBackCountRef.current = 1;
    }
    lastBackTimeRef.current = now;

    const backCount = consecutiveBackCountRef.current;
    const currentStack = tabHistoryRef.current;
    const currentTab = currentStack[currentStack.length - 1] || activeTab;

    // RULE 1: If user presses back once (backCount === 1):
    // Return to previous page
    if (backCount === 1) {
      if (currentTab !== 'contents') {
        if (currentStack.length > 1) {
          const nextStack = currentStack.slice(0, -1);
          const prevTab = nextStack[nextStack.length - 1] || 'contents';
          tabHistoryRef.current = nextStack;
          setTabHistory(nextStack);
          setActiveTab(prevTab);
          if (prevTab !== 'arcade') {
            exitFullscreenSafe();
          }
          try {
            window.history.replaceState(
              { ppTab: prevTab },
              '',
              prevTab === 'contents' ? window.location.pathname : `?tab=${prevTab}`
            );
          } catch {
            // Ignore
          }
          window.scrollTo({ top: 0, behavior: 'smooth' });
        } else {
          tabHistoryRef.current = ['contents'];
          setTabHistory(['contents']);
          setActiveTab('contents');
          exitFullscreenSafe();
          try {
            window.history.replaceState(
              { ppTab: 'contents' },
              '',
              window.location.pathname
            );
          } catch {
            // Ignore
          }
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }
      } else {
        // User is ALREADY on Home ('contents')!
        showExitToastNotification();
      }
      return;
    }

    // RULE 2: If user presses back twice (backCount === 2):
    // "and if it does twice it must return to home page"
    if (backCount === 2) {
      if (currentTab !== 'contents') {
        tabHistoryRef.current = ['contents'];
        setTabHistory(['contents']);
        setActiveTab('contents');
        exitFullscreenSafe();
        try {
          window.history.replaceState(
            { ppTab: 'contents' },
            '',
            window.location.pathname
          );
        } catch {
          // Ignore
        }
        window.scrollTo({ top: 0, behavior: 'smooth' });
        showExitToastNotification();
      } else {
        // Was already on Home on 1st back, and pressed back again (twice)!
        // "then if they does it once more it must exit app fix it"
        performAppExit();
      }
      return;
    }

    // RULE 3: If user does it once more (backCount >= 3):
    // "then if they does it once more it must exit app fix it"
    performAppExit();
  }, [
    activeTab,
    exitFullscreenSafe,
    legalModal,
    mobileMenuOpen,
    performAppExit,
    showExitToastNotification,
  ]);

  const handleStepBack = useCallback(() => {
    executeBackNavigation('ui');
  }, [executeBackNavigation]);

  // Seed history guard & handle mobile hardware/swipe Back button (popstate)
  useEffect(() => {
    try {
      if (!window.history.state || !window.history.state.ppInitialized) {
        window.history.replaceState(
          { ppInitialized: true, ppTab: activeTab },
          '',
          activeTab === 'contents' ? window.location.pathname : `?tab=${activeTab}`
        );
      }
    } catch {
      // Ignore history restrictions in sandboxed frames
    }
  }, []);

  useEffect(() => {
    const onPopState = () => {
      executeBackNavigation('popstate');
    };

    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, [executeBackNavigation]);

  // Mobile In-Built Edge Swipe-to-Go-Back Navigation (matches default iOS / Android gesture navigation)
  const [swipeBackIndicator, setSwipeBackIndicator] = useState<{
    visible: boolean;
    x: number;
    opacity: number;
  }>({ visible: false, x: 0, opacity: 0 });

  const touchStartRef = useRef<{
    x: number;
    y: number;
    time: number;
    isEdge: boolean;
  } | null>(null);

  useEffect(() => {
    const handleTouchStart = (e: TouchEvent) => {
      if (e.touches.length !== 1) return;
      const touch = e.touches[0];
      const isEdge = touch.clientX <= 48;
      const isLeftRegion = touch.clientX <= Math.min(window.innerWidth * 0.35, 120);

      const canNavigateBack =
        activeTab !== 'contents' ||
        tabHistoryRef.current.length > 1 ||
        Boolean(legalModal) ||
        mobileMenuOpen;

      if (isEdge || (isLeftRegion && canNavigateBack)) {
        touchStartRef.current = {
          x: touch.clientX,
          y: touch.clientY,
          time: Date.now(),
          isEdge,
        };
      } else {
        touchStartRef.current = null;
      }
    };

    const handleTouchMove = (e: TouchEvent) => {
      if (!touchStartRef.current || e.touches.length !== 1) return;
      const touch = e.touches[0];
      const deltaX = touch.clientX - touchStartRef.current.x;
      const deltaY = touch.clientY - touchStartRef.current.y;

      const canNavigateBack =
        activeTab !== 'contents' ||
        tabHistoryRef.current.length > 1 ||
        Boolean(legalModal) ||
        mobileMenuOpen;

      if (deltaX > 15 && Math.abs(deltaX) > Math.abs(deltaY) * 1.3 && canNavigateBack) {
        const progress = Math.min(1, deltaX / 80);
        setSwipeBackIndicator({
          visible: true,
          x: Math.min(50, deltaX * 0.5),
          opacity: progress,
        });
      } else if (Math.abs(deltaY) > Math.abs(deltaX)) {
        touchStartRef.current = null;
        setSwipeBackIndicator({ visible: false, x: 0, opacity: 0 });
      }
    };

    const handleTouchEnd = (e: TouchEvent) => {
      if (!touchStartRef.current) {
        setSwipeBackIndicator({ visible: false, x: 0, opacity: 0 });
        return;
      }
      const touch = e.changedTouches[0];
      const deltaX = touch.clientX - touchStartRef.current.x;
      const deltaY = touch.clientY - touchStartRef.current.y;
      const elapsed = Date.now() - touchStartRef.current.time;
      const isEdge = touchStartRef.current.isEdge;
      touchStartRef.current = null;
      setSwipeBackIndicator({ visible: false, x: 0, opacity: 0 });

      const threshold = isEdge ? 45 : 70;
      const velocity = deltaX / Math.max(1, elapsed);
      const isFastSwipe = deltaX > 30 && velocity > 0.3;

      if ((deltaX >= threshold || isFastSwipe) && Math.abs(deltaX) > Math.abs(deltaY) * 1.2) {
        handleStepBack();
      }
    };

    const handleTouchCancel = () => {
      touchStartRef.current = null;
      setSwipeBackIndicator({ visible: false, x: 0, opacity: 0 });
    };

    window.addEventListener('touchstart', handleTouchStart, { passive: true });
    window.addEventListener('touchmove', handleTouchMove, { passive: true });
    window.addEventListener('touchend', handleTouchEnd, { passive: true });
    window.addEventListener('touchcancel', handleTouchCancel, { passive: true });

    return () => {
      window.removeEventListener('touchstart', handleTouchStart);
      window.removeEventListener('touchmove', handleTouchMove);
      window.removeEventListener('touchend', handleTouchEnd);
      window.removeEventListener('touchcancel', handleTouchCancel);
    };
  }, [activeTab, handleStepBack, legalModal, mobileMenuOpen]);

  const handleToggleSolvedDSA = (id: string) => {
    if (!currentProfile) return;
    const isAlreadySolved = currentProfile.solvedDSAIds.includes(id);
    const solved = isAlreadySolved
      ? currentProfile.solvedDSAIds.filter((item) => item !== id)
      : [...currentProfile.solvedDSAIds, id];

    const nextTasks = {
      ...currentProfile.dailyTasksCompleted,
      dsaToday: !isAlreadySolved ? true : currentProfile.dailyTasksCompleted.dsaToday,
    };

    updateProfile({
      ...currentProfile,
      solvedDSAIds: solved,
      dailyTasksDate: getTodayDateString(),
      dailyTasksCompleted: nextTasks,
    });

    recordSolvedProblemInFirestore(id, 'DSA', !isAlreadySolved).catch(() => {});
  };

  const handleToggleBookmarkDSA = (id: string) => {
    if (!currentProfile) return;
    const bookmarks = currentProfile.bookmarkedDSAIds.includes(id)
      ? currentProfile.bookmarkedDSAIds.filter((item) => item !== id)
      : [...currentProfile.bookmarkedDSAIds, id];

    updateProfile({
      ...currentProfile,
      bookmarkedDSAIds: bookmarks,
    });
  };

  const handleGamePlayed = useCallback(
    (runScore: number, unlockedShield: boolean) => {
      setCurrentProfile((prev) => {
        if (!prev) return prev;
        const nextHighScore = Math.max(prev.highGameScore || 0, runScore);
        const nextShield = prev.streakShieldActive || unlockedShield;
        const updated: UserProfile = {
          ...prev,
          highGameScore: nextHighScore,
          streakShieldActive: nextShield,
        };
        const normalized = normalizeDailyStreak(updated);
        const cleanProfile: UserProfile = {
          ...updated,
          ...normalized,
          dreamCompany: '',
          targetPackage: '',
          targetRole: '',
        };
        saveSecureProfile(cleanProfile);

        let sessionToken = '';
        try {
          sessionToken = sessionStorage.getItem('pp_session_token') || '';
        } catch {
          // Ignore
        }
        safeFetchJson('/api/auth/sync', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-Session-Token': sessionToken,
          },
          body: JSON.stringify({ user: cleanProfile }),
          timeoutMs: 12000,
          retries: 1,
        }).catch(() => {});
        syncCandidateToSupabase(cleanProfile).catch(() => {});
        syncCandidateToFirestore(cleanProfile).catch(() => {});

        return cleanProfile;
      });
    },
    []
  );

  const handleShieldEarned = useCallback(() => {
    setCurrentProfile((prev) => {
      if (!prev || prev.streakShieldActive) return prev;
      const updated: UserProfile = {
        ...prev,
        streakShieldActive: true,
      };
      const normalized = normalizeDailyStreak(updated);
      const cleanProfile: UserProfile = { ...updated, ...normalized };
      saveSecureProfile(cleanProfile);
      return cleanProfile;
    });
  }, []);

  // 1. Intro Animation Screen displayed on launch and when clicking Candidate Login
  if (showIntroAnimation) {
    return (
      <IntroSplashAnimation
        onFinish={() => {
          setShowIntroAnimation(false);
          if (introNextTarget === 'login_or_workspace') {
            setIntroNextTarget('about');
            if (currentProfile) {
              const normalized = normalizeDailyStreak(currentProfile);
              const refreshed = { ...currentProfile, ...normalized };
              saveSecureProfile(refreshed);
              setCurrentProfile(refreshed);
              setActiveTab('contents');
              setHasEnteredWorkspace(true);
              syncWithRemoteCloud(refreshed.email);
            } else {
              setShowAboutPage(false);
            }
            try {
              window.scrollTo({ top: 0, behavior: 'smooth' });
            } catch {
              // Ignore
            }
          }
        }}
      />
    );
  }

  // 2. Always show 1st page (AboutProPlacementPage) first on browser open;
  // clicking Candidate Login opens the intro page and then opens the user's account or login form.
  if (!hasEnteredWorkspace || !currentProfile) {
    if (showAboutPage) {
      return (
        <div className="min-h-screen bg-[#FCFCFD] text-[#18181B] flex flex-col font-sans selection:bg-[#D4AF37] selection:text-white">
          <AboutProPlacementPage
            onOpenLegalModal={(modal) => setLegalModal(modal)}
            onProceedToLogin={() => {
              setIntroNextTarget('login_or_workspace');
              setShowIntroAnimation(true);
            }}
          />
          <LegalModals
            activeModal={legalModal}
            onClose={() => setLegalModal(null)}
          />
          <CookieConsentBanner />
        </div>
      );
    }

    return (
      <div className="min-h-screen bg-[#FCFCFD] text-[#18181B] flex flex-col font-sans selection:bg-[#D4AF37] selection:text-white">
        <CandidateLoginPage
          onBackToAbout={() => {
            setShowAboutPage(true);
            try {
              window.scrollTo({ top: 0, behavior: 'smooth' });
            } catch {
              // Ignore
            }
          }}
          onOpenLegalModal={(modal) => setLegalModal(modal)}
          onLoginSuccess={(user, welcomeEmail) => {
            const normalized = normalizeDailyStreak(user);
            const finalUser = { ...user, ...normalized };
            saveSecureProfile(finalUser);
            setCurrentProfile(finalUser);
            setActiveTab('contents');
            setHasEnteredWorkspace(true);
            setShowAboutPage(true);
            if (welcomeEmail?.sent && welcomeEmail.recipient) {
              setWelcomeEmailNotice(
                `Welcome greeting sent to ${welcomeEmail.recipient}`
              );
              setTimeout(() => setWelcomeEmailNotice(null), 5500);
            }
          }}
        />
        <LegalModals
          activeModal={legalModal}
          onClose={() => setLegalModal(null)}
        />
        <CookieConsentBanner />
      </div>
    );
  }

  const handleTabChange = (tab: NavTab) => {
    setMobileMenuOpen(false);
    consecutiveBackCountRef.current = 0;
    setShowExitToast(false);
    if (tab !== activeTab) {
      setTabHistory((prev) => {
        const last = prev[prev.length - 1];
        const updated = last === tab ? prev : [...prev, tab];
        tabHistoryRef.current = updated;
        return updated;
      });
      setActiveTab(tab);
      try {
        const nextUrl =
          tab === 'contents' ? window.location.pathname : `?tab=${tab}`;
        window.history.pushState(
          { ppInitialized: true, ppTab: tab },
          '',
          nextUrl
        );
        window.scrollTo({ top: 0, behavior: 'smooth' });
      } catch {
        // Ignore
      }
    }
    if (tab === 'arcade') {
      try {
        if (!document.fullscreenElement) {
          document.documentElement.requestFullscreen?.().catch(() => {});
        }
      } catch {
        // Ignore fullscreen restrictions
      }
    } else {
      exitFullscreenSafe();
    }
  };

  // Dedicated Full-Screen Viewport for Byte Runner on Mobile & Desktop
  if (activeTab === 'arcade') {
    return (
      <ByteRunnerGame
        currentStreak={currentProfile.streakDays}
        streakShieldActive={currentProfile.streakShieldActive}
        initialHighScore={currentProfile.highGameScore}
        onShieldEarned={handleShieldEarned}
        onGamePlayed={handleGamePlayed}
        onExit={handleStepBack}
      />
    );
  }

  const NAV_ITEMS: {
    id: NavTab;
    label: string;
    shortLabel: string;
    icon: React.ComponentType<{ className?: string }>;
    colorClass: string;
  }[] = [
    {
      id: 'contents',
      label: 'Course Syllabus',
      shortLabel: 'Syllabus',
      icon: LayoutGrid,
      colorClass: 'text-slate-700',
    },
    {
      id: 'dsa',
      label: '3,000+ DSA Hub',
      shortLabel: 'DSA Hub',
      icon: Code2,
      colorClass: 'text-emerald-600',
    },
    {
      id: 'aptitude',
      label: '10,000+ Aptitude',
      shortLabel: 'Aptitude',
      icon: Brain,
      colorClass: 'text-purple-600',
    },
    {
      id: 'voice',
      label: 'Voice Coach',
      shortLabel: 'Voice Coach',
      icon: BlackRedMicIcon,
      colorClass: 'text-red-600',
    },
    {
      id: 'arcade',
      label: 'Byte Runner',
      shortLabel: 'Byte Runner',
      icon: Gamepad2,
      colorClass: 'text-blue-600',
    },
    {
      id: 'curriculum',
      label: '9-Month Course',
      shortLabel: '9M Course',
      icon: Calendar,
      colorClass: 'text-amber-500',
    },
    {
      id: 'interview',
      label: 'Interview Prep Tips',
      shortLabel: 'Prep Tips',
      icon: Compass,
      colorClass: 'text-blue-600',
    },
    {
      id: 'resume',
      label: 'Resume Builder',
      shortLabel: 'Resume',
      icon: FileText,
      colorClass: 'text-teal-600',
    },
    {
      id: 'profile',
      label: 'Profile',
      shortLabel: 'Profile',
      icon: User,
      colorClass: 'text-slate-600',
    },
  ];

  return (
    <div className="relative min-h-screen pp-ambient-bg text-slate-900 flex flex-col font-sans selection:bg-slate-800 selection:text-white">
      {/* Architectural Background Canvas - Luminous Bright Blue & Classy */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-0 overflow-hidden print:hidden"
      >
        <div className="absolute inset-0 pp-architectural-grid opacity-75" />
        <div className="absolute -top-32 -left-20 w-[30rem] h-[30rem] rounded-full bg-sky-400/[0.16] blur-3xl" />
        <div className="absolute top-12 -right-20 w-[28rem] h-[28rem] rounded-full bg-blue-500/[0.14] blur-3xl" />
        <div className="absolute bottom-10 left-1/3 w-[32rem] h-[24rem] rounded-full bg-cyan-400/[0.12] blur-3xl" />
      </div>

      {/* Top Navigation - Classy Refined Header */}
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-slate-200/90 shadow-2xs">
        <div className="max-w-7xl mx-auto px-3 sm:px-6 h-14 sm:h-16 flex items-center justify-between gap-2 sm:gap-4">
          {/* Official Pro Placement Inner App Logo & Brand + Step-Back Button */}
          <div className="flex items-center gap-2 shrink-0">
            {(activeTab !== 'contents' || tabHistory.length > 1) && (
              <button
                type="button"
                onClick={handleStepBack}
                aria-label="Go back to previous page"
                title="Back to previous page"
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200/80 text-slate-800 border border-slate-200 text-xs font-semibold transition cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Back</span>
              </button>
            )}
            <button
              onClick={() => handleTabChange('contents')}
              className="flex items-center gap-2.5 transition text-left cursor-pointer"
              title="Pro Placement"
            >
              <ProPlacementAppLogo size="sm" showTextBeside />
            </button>
          </div>

          {/* Desktop Nav Links */}
          <nav className="hidden xl:flex items-center gap-1">
            {NAV_ITEMS.map((item) => {
              const isActive = activeTab === item.id;
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  onClick={() => handleTabChange(item.id)}
                  className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition cursor-pointer ${
                    isActive
                      ? 'bg-slate-100 text-slate-900 font-bold border border-slate-200 shadow-2xs'
                      : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                  }`}
                >
                  <Icon
                    className={`w-3.5 h-3.5 shrink-0 ${
                      isActive ? item.colorClass : 'text-slate-400 group-hover:text-slate-600'
                    }`}
                  />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>

          {/* Action Zone */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            {/* Daily Streak Indicator in Glassy Pink with Phone Alert Modal */}
            <button
              type="button"
              onClick={() => {
                setNotificationsInitialView('streak');
                setShowNotificationsModal(true);
              }}
              title="Click to view Streak & configure Phone Retention Notifications"
              className="relative overflow-hidden flex items-center gap-1.5 px-2.5 py-1.5 bg-gradient-to-b from-[#FFF0F5] via-[#FCE7F3] to-[#FBCFE8] hover:from-[#FCE7F3] hover:to-[#F472B6]/30 border border-pink-300 rounded-xl text-xs select-none shadow-[0_2px_8px_rgba(244,114,182,0.2),inset_0_1px_1px_rgba(255,255,255,0.95)] before:absolute before:inset-x-0 before:top-0 before:h-[45%] before:bg-gradient-to-b before:from-white/80 before:to-transparent before:pointer-events-none transition cursor-pointer"
            >
              <Flame className="w-3.5 h-3.5 text-pink-600 fill-pink-400 drop-shadow-[0_1px_3px_rgba(236,72,153,0.4)] relative z-10" />
              <span className="font-mono font-bold text-black tabular-nums relative z-10">
                {currentProfile.streakDays}d
              </span>
              {currentProfile.streakShieldActive && (
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 relative z-10" />
              )}
            </button>

            {/* Notifications & Admin Broadcast Bell Button */}
            <button
              type="button"
              onClick={() => {
                setNotificationsInitialView('inbox');
                setShowNotificationsModal(true);
                reportNotificationsSeenToServer(broadcastNotifications);
              }}
              aria-label="Open Notifications Window"
              title="Notifications, Admin Announcements & Streak Alerts"
              className="relative flex items-center justify-center p-2 rounded-xl bg-gradient-to-b from-pink-50 to-pink-100/70 hover:from-pink-100 hover:to-pink-200 text-pink-700 border border-pink-200 transition cursor-pointer shadow-2xs"
            >
              {unreadNotifCount > 0 ? (
                <BellRing className="w-3.5 h-3.5 animate-pulse text-rose-600" />
              ) : (
                <Bell className="w-3.5 h-3.5" />
              )}
              {unreadNotifCount > 0 && (
                <span className="absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] px-1 rounded-full bg-rose-600 text-white text-[10px] font-extrabold font-mono flex items-center justify-center shadow-sm border border-white">
                  {unreadNotifCount > 9 ? '9+' : unreadNotifCount}
                </span>
              )}
            </button>

            {/* Candidate Profile Button */}
            <button
              onClick={() => handleTabChange('profile')}
              aria-label="Profile settings"
              className="flex items-center gap-2 p-1 sm:pl-2.5 bg-slate-50 border border-slate-200 rounded-xl hover:border-slate-300 transition cursor-pointer"
            >
              <div className="hidden md:block text-left">
                <div className="text-xs font-bold text-slate-900 truncate max-w-[110px] leading-tight">
                  {currentProfile.name}
                </div>
              </div>
              <div className="h-7 w-7 rounded-lg bg-slate-900 text-white flex items-center justify-center text-xs font-bold">
                {currentProfile.name.charAt(0).toUpperCase()}
              </div>
            </button>

            {/* Sign Out */}
            <button
              onClick={handleLogout}
              title="Sign Out"
              className="hidden sm:flex items-center p-2 rounded-xl text-slate-500 hover:text-slate-900 hover:bg-slate-100 border border-slate-200 transition cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
            </button>

            {/* Mobile menu button */}
            <button
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              aria-label="Toggle menu"
              className="xl:hidden p-2 text-slate-600 hover:text-slate-900 rounded-xl border border-slate-200 cursor-pointer"
            >
              {mobileMenuOpen ? (
                <X className="w-4 h-4" />
              ) : (
                <Menu className="w-4 h-4" />
              )}
            </button>
          </div>
        </div>

        {/* Mobile Full Dropdown */}
        {mobileMenuOpen && (
          <div className="xl:hidden border-t border-slate-200 bg-white p-4 space-y-1 shadow-lg">
            <div className="pb-2 mb-2 border-b border-slate-100 flex items-center justify-between text-xs">
              <span className="text-slate-500">
                Signed in as{' '}
                <strong className="text-slate-900">{currentProfile.name}</strong>
              </span>
              <button
                onClick={handleLogout}
                className="text-xs text-red-600 hover:underline flex items-center gap-1 font-medium cursor-pointer"
              >
                <LogOut className="w-3 h-3" />
                <span>Sign Out</span>
              </button>
            </div>
            {NAV_ITEMS.map((item) => {
              const isActive = activeTab === item.id;
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  onClick={() => handleTabChange(item.id)}
                  className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs font-medium text-left transition cursor-pointer ${
                    isActive
                      ? 'bg-slate-900 text-white font-bold'
                      : 'text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  <Icon className={`w-4 h-4 shrink-0 ${isActive ? 'text-white' : item.colorClass}`} />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </div>
        )}
      </header>

      {/* Phone Streak Inactivity Urgency Banner (Fires within 8 hours prior to 24h limit) */}
      <StreakUrgencyBanner
        streakDays={currentProfile.streakDays}
        streakShieldActive={currentProfile.streakShieldActive}
        onOpenNotificationModal={() => {
          setNotificationsInitialView('streak');
          setShowNotificationsModal(true);
        }}
        onPracticeClick={() => handleTabChange('dsa')}
      />

      {/* Main Content Area */}
      <main className="relative z-10 flex-1 max-w-7xl w-full mx-auto px-3 sm:px-6 py-4 sm:py-6">
        {activeTab === 'contents' && (
          <ContentsList
            currentProfile={currentProfile}
            onSelectTab={(tab: NavTab) => handleTabChange(tab)}
            onOpenStreakModal={() => {
              setNotificationsInitialView('streak');
              setShowNotificationsModal(true);
            }}
          />
        )}

        {activeTab === 'dsa' && (
          <DsaHub
            solvedIds={currentProfile.solvedDSAIds}
            bookmarkedIds={currentProfile.bookmarkedDSAIds}
            onToggleSolved={handleToggleSolvedDSA}
            onToggleBookmark={handleToggleBookmarkDSA}
          />
        )}

        {activeTab === 'aptitude' && (
          <AptitudeArena
            onScoreUpdate={(result: AptitudeScoreResult) => {
              const prevCount = currentProfile.mockTestsTaken || 0;
              const prevAvg = currentProfile.avgMockAccuracy || 0;
              const turnAcc = result.isMock
                ? result.accuracyPct
                : result.isCorrect
                ? 100
                : 0;
              const nextCount = prevCount + 1;
              const nextAvg = Math.round(
                (prevAvg * prevCount + turnAcc) / nextCount
              );

              const qualifiesForStreak = result.isMock
                ? result.accuracyPct >= 60
                : result.isCorrect && result.accuracyPct >= 60;

              let nextAptIds = currentProfile.solvedAptitudeIds;
              if (qualifiesForStreak) {
                const aptCount = currentProfile.solvedAptitudeIds.length + 1;
                const newAptId = `apt_${Date.now()}_${aptCount}`;
                nextAptIds = [...currentProfile.solvedAptitudeIds, newAptId];
                recordSolvedProblemInFirestore(newAptId, 'APTITUDE', true).catch(
                  () => {}
                );
              }

              updateProfile({
                ...currentProfile,
                solvedAptitudeIds: nextAptIds,
                mockTestsTaken: nextCount,
                avgMockAccuracy: nextAvg,
                dailyTasksDate: getTodayDateString(),
                dailyTasksCompleted: {
                  ...currentProfile.dailyTasksCompleted,
                  aptitudeToday: qualifiesForStreak
                    ? true
                    : currentProfile.dailyTasksCompleted.aptitudeToday,
                },
              });
            }}
          />
        )}

        {activeTab === 'voice' && (
          <VoiceCoach
            onSessionComplete={(accuracyPct?: number) => {
              const sessionAcc =
                typeof accuracyPct === 'number' ? accuracyPct : 85;
              const prevCount = currentProfile.mockTestsTaken || 0;
              const prevAvg = currentProfile.avgMockAccuracy || 0;
              const nextCount = prevCount + 1;
              const nextAvg = Math.round(
                (prevAvg * prevCount + sessionAcc) / nextCount
              );
              const qualifiesForStreak = sessionAcc >= 60;

              updateProfile({
                ...currentProfile,
                mockTestsTaken: nextCount,
                avgMockAccuracy: nextAvg,
                dailyTasksDate: getTodayDateString(),
                dailyTasksCompleted: {
                  ...currentProfile.dailyTasksCompleted,
                  commToday: qualifiesForStreak
                    ? true
                    : currentProfile.dailyTasksCompleted.commToday,
                },
              });
            }}
          />
        )}

        {activeTab === 'curriculum' && (
          <CurriculumRoadmap
            onStartDSA={() => handleTabChange('dsa')}
            onStartAptitude={() => handleTabChange('aptitude')}
            onStartComm={() => handleTabChange('voice')}
            onDayCompleted={() => {
              updateProfile({
                ...currentProfile,
                dailyTasksDate: getTodayDateString(),
                dailyTasksCompleted: {
                  ...currentProfile.dailyTasksCompleted,
                  dsaToday: true,
                },
              });
            }}
          />
        )}

        {activeTab === 'interview' && <InterviewHub />}

        {activeTab === 'resume' && <AtsResumeBuilder />}

        {activeTab === 'profile' && (
          <ProfileManager
            currentProfile={currentProfile}
            onSelectProfile={(p) => updateProfile(p)}
            onUpdateProfile={(p) => updateProfile(p)}
            onLogout={handleLogout}
          />
        )}
      </main>

      {/* Footer */}
      <footer className="relative z-10 border-t border-gray-200/90 bg-white/90 backdrop-blur-md mt-12 py-8 text-xs text-gray-500">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 flex flex-col md:flex-row items-center justify-center gap-4">
          <div className="flex flex-wrap items-center justify-center gap-4 text-xs font-medium">
            <button
              onClick={() => setLegalModal('PRIVACY')}
              className="hover:text-gray-900 transition underline-offset-4 hover:underline"
            >
              Privacy Policy
            </button>
            <span aria-hidden="true" className="text-gray-300">
              ·
            </span>
            <button
              onClick={() => setLegalModal('TERMS')}
              className="hover:text-gray-900 transition underline-offset-4 hover:underline"
            >
              Terms & Conditions
            </button>
            <span aria-hidden="true" className="text-gray-300">
              ·
            </span>
            <button
              onClick={() => setLegalModal('COOKIE')}
              className="hover:text-gray-900 transition underline-offset-4 hover:underline"
            >
              Cookie Policy
            </button>
            <span aria-hidden="true" className="text-gray-300">
              ·
            </span>
            <button
              onClick={() => setLegalModal('REFUND')}
              className="hover:text-gray-900 transition underline-offset-4 hover:underline"
            >
              Refund Policy
            </button>
          </div>
        </div>
      </footer>

      {/* Default Mobile Edge Swipe Back Indicator */}
      {swipeBackIndicator.visible && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed left-0 top-1/2 -translate-y-1/2 z-50 flex items-center transition-all duration-75 ease-out"
          style={{
            transform: `translate3d(${swipeBackIndicator.x - 18}px, -50%, 0)`,
            opacity: swipeBackIndicator.opacity,
          }}
        >
          <div className="w-10 h-10 rounded-full bg-gradient-to-br from-[#07162B]/95 via-[#0B2545]/95 to-[#1D4E89]/95 backdrop-blur-md text-white shadow-2xl flex items-center justify-center border border-white/20">
            <ArrowLeft className="w-5 h-5 text-white" />
          </div>
        </div>
      )}

      {/* Phone Backward Navigation Exit Toast Prompt */}
      {showExitToast && (
        <div
          role="status"
          aria-live="polite"
          className="pointer-events-none fixed bottom-7 inset-x-0 mx-auto w-fit z-50 px-4 py-2 bg-slate-900/95 backdrop-blur-md text-white text-xs font-semibold rounded-full shadow-2xl border border-sky-400/40 flex items-center gap-2 transition-all"
        >
          <ArrowLeft className="w-3.5 h-3.5 text-sky-400 shrink-0" />
          <span>Press back once more to exit app</span>
        </div>
      )}

      {/* Live Admin Broadcast Toast Alert */}
      {liveNotifToast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed top-20 right-4 sm:right-6 z-50 max-w-sm bg-white border border-amber-300 rounded-2xl shadow-2xl p-3.5 flex items-start gap-3 animate-in fade-in slide-in-from-top-3 duration-200"
        >
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#07162B] via-[#0B2545] to-[#1D4E89] text-[#D4AF37] flex items-center justify-center shrink-0">
            <Megaphone className="w-4 h-4" />
          </div>
          <div className="flex-1 min-w-0">
            <div className="text-[10px] font-bold uppercase tracking-wider text-amber-700">
              New Admin Announcement
            </div>
            <div className="text-xs font-bold text-slate-900 truncate mt-0.5">
              {liveNotifToast.title}
            </div>
            <p className="text-[11px] text-slate-600 line-clamp-2 mt-0.5">
              {liveNotifToast.message}
            </p>
            <button
              type="button"
              onClick={() => {
                setLiveNotifToast(null);
                setNotificationsInitialView('inbox');
                setShowNotificationsModal(true);
                markAllNotificationsRead();
              }}
              className="mt-1.5 text-[11px] font-bold text-[#0B2545] hover:underline cursor-pointer"
            >
              Open Notification Window &rarr;
            </button>
          </div>
          <button
            type="button"
            onClick={() => setLiveNotifToast(null)}
            className="text-slate-400 hover:text-slate-700 p-0.5 cursor-pointer"
            aria-label="Dismiss notification toast"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Welcome Email Sent Confirmation */}
      {welcomeEmailNotice && !showExitToast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-7 left-4 sm:left-6 z-40 px-4 py-2.5 bg-gradient-to-r from-[#07162B] via-[#0B2545] to-[#1D4E89] text-white text-xs font-semibold rounded-xl shadow-2xl border border-[#D4AF37]/50 flex items-center gap-2.5"
        >
          <MailCheck className="w-4 h-4 text-[#D4AF37] shrink-0" />
          <span>{welcomeEmailNotice}</span>
        </div>
      )}

      <LegalModals
        activeModal={legalModal}
        onClose={() => setLegalModal(null)}
        activeEmail={currentProfile.email}
        onAccountDeleted={handleLogout}
      />
      <NotificationsWindowModal
        isOpen={showNotificationsModal}
        initialView={notificationsInitialView}
        onClose={() => {
          setShowNotificationsModal(false);
          markAllNotificationsRead();
        }}
        notifications={broadcastNotifications}
        lastReadAtMs={lastReadNotifMs}
        unreadCount={unreadNotifCount}
        onMarkAllRead={markAllNotificationsRead}
        onNotificationPublished={(notif) => mergeNotificationList([notif])}
        onNotificationDeleted={(id) =>
          setBroadcastNotifications((prev) => prev.filter((n) => n.id !== id))
        }
        userEmail={currentProfile.email}
        userName={currentProfile.name}
        streakDays={currentProfile.streakDays}
        streakShieldActive={currentProfile.streakShieldActive}
        onNavigateToTab={(tab) => handleTabChange(tab as NavTab)}
      />
      <ProPlacementChatbot
        userName={currentProfile.name}
        activeTab={activeTab}
      />
      <CookieConsentBanner />
    </div>
  );
}
