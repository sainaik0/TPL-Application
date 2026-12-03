import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import CricketBallLogo from '../../components/common/CricketBallLogo';
import CricketAnimatedBg from '../../components/common/CricketAnimatedBg';
import { useAuth } from '../../context/AuthContext';
import { authService } from '../../services/authService';
import { matchService } from '../../services/matchService';

function formatLockTimer(totalSeconds) {
  const safe = Math.max(0, Number(totalSeconds) || 0);
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export default function Login() {
  const {
    login,
    setupInitialAdmin,
    isAuthenticated,
    needsSetup,
    connectionError,
    refreshAuth,
  } = useAuth();
  const navigate = useNavigate();

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [keepSignedIn, setKeepSignedIn] = useState(true);
  const [showForgotHelp, setShowForgotHelp] = useState(false);
  const [error, setError] = useState('');
  const [lockSeconds, setLockSeconds] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [publicStats, setPublicStats] = useState({
    teams: 0,
    matches: 0,
    format: '—',
    tournamentName: 'Tal Premier League',
  });

  useEffect(() => {
    if (isAuthenticated) {
      navigate('/admin/dashboard', { replace: true });
    }
  }, [isAuthenticated, navigate]);

  useEffect(() => {
    if (connectionError) {
      refreshAuth();
    }
  }, []);

  useEffect(() => {
    if (needsSetup) return;
    authService
      .getLoginStatus(username)
      .then((res) => {
        if (res?.locked && res.retryAfterSeconds > 0) {
          setLockSeconds(res.retryAfterSeconds);
        }
      })
      .catch(() => {});
  }, [needsSetup]);

  useEffect(() => {
    if (lockSeconds <= 0) return;
    const timer = setInterval(() => {
      setLockSeconds((prev) => {
        if (prev <= 1) {
          setError('');
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [lockSeconds]);

  useEffect(() => {
    matchService
      .getPublicSummary()
      .then((res) => {
        setPublicStats({
          teams: res?.counts?.teams ?? 0,
          matches: res?.counts?.matches ?? 0,
          format: res?.activeTournament?.format || '—',
          tournamentName: res?.activeTournament?.name || 'Tal Premier League',
        });
      })
      .catch(() => {});
  }, []);

  const isLocked = lockSeconds > 0 && !needsSetup;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (isLocked) return;
    setError('');
    setSubmitting(true);
    try {
      if (needsSetup) {
        await setupInitialAdmin({ username, fullName, password });
      } else {
        await login({ username, password, keepSignedIn });
      }
      navigate('/admin/dashboard', { replace: true });
    } catch (err) {
      if (err?.data?.locked && err.data.retryAfterSeconds > 0) {
        setLockSeconds(err.data.retryAfterSeconds);
      }
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen grid grid-cols-1 lg:grid-cols-2">
      {/* Left dark green branding panel */}
      <div className="relative overflow-hidden bg-[#0E3B25] text-white px-8 py-8 sm:px-14 sm:py-10 flex flex-col justify-between min-h-[300px] lg:min-h-screen">
        <CricketAnimatedBg variant="login" />

        <div className="relative z-10 flex items-center gap-3">
          <CricketBallLogo size={30} />
          <span className="font-display text-xl font-extrabold tracking-wider uppercase">
            TPL
          </span>
        </div>

        <div className="relative z-10 my-6 lg:my-8 max-w-lg">
          <h1 className="font-display text-5xl sm:text-6xl font-extrabold uppercase tracking-tight leading-[0.96] text-white drop-shadow-xs">
            TAL
            <br />
            PREMIER
            <br />
            LEAGUE
          </h1>
          <p className="mt-5 text-[#D5E6DC] text-sm sm:text-base leading-relaxed max-w-md">
            Control room for {publicStats.tournamentName}. Set up teams, schedule matches and
            score every ball live for the fans in the stands and at home.
          </p>
        </div>

        <div className="relative z-10 flex items-center gap-10 sm:gap-14 pt-2">
          <div>
            <p className="font-display text-3xl sm:text-4xl font-extrabold tabular-nums">
              {publicStats.teams}
            </p>
            <p className="text-[11px] uppercase tracking-widest text-[#A7C1B2] mt-0.5">
              TEAMS
            </p>
          </div>
          <div>
            <p className="font-display text-3xl sm:text-4xl font-extrabold tabular-nums">
              {publicStats.matches}
            </p>
            <p className="text-[11px] uppercase tracking-widest text-[#A7C1B2] mt-0.5">
              MATCHES
            </p>
          </div>
          <div>
            <p className="font-display text-3xl sm:text-4xl font-extrabold">
              {publicStats.format}
            </p>
            <p className="text-[11px] uppercase tracking-widest text-[#A7C1B2] mt-0.5">
              FORMAT
            </p>
          </div>
        </div>
      </div>

      {/* Right login form panel */}
      <div className="bg-[#F6F6F2] flex items-center justify-center px-6 py-8 sm:px-12">
        <div className="w-full max-w-md">
          <h2 className="font-display text-3xl sm:text-4xl font-extrabold uppercase text-[#141C17] tracking-tight">
            {needsSetup ? 'CREATE ADMIN ACCOUNT' : 'ADMIN SIGN IN'}
          </h2>
          <p className="text-sm text-[#606D64] mt-1.5 mb-6">
            {needsSetup
              ? 'First-time setup: create the primary tournament organiser account to get started.'
              : 'Only tournament organisers can score matches and edit teams.'}
          </p>

          {(connectionError || error || isLocked) && (
            <div className="mb-4 px-4 py-3 rounded-xl bg-[#FCE7E6] border border-[#F5C2BF] text-[#9E241E] text-sm font-medium flex items-center justify-between gap-3">
              <span>
                {isLocked
                  ? `Too many wrong password attempts. Login locked for ${formatLockTimer(
                      lockSeconds
                    )}.`
                  : error || connectionError}
              </span>
              {connectionError && !isLocked && (
                <button
                  type="button"
                  onClick={refreshAuth}
                  className="text-xs font-bold underline shrink-0 cursor-pointer"
                >
                  Retry
                </button>
              )}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {needsSetup && (
              <div>
                <label className="block text-xs font-semibold text-[#2E3A33] mb-1.5">
                  Full name
                </label>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Enter your full name"
                  autoComplete="name"
                  className="w-full bg-white border border-[#D8DDD8] rounded-xl px-4 py-3 text-sm text-[#141C17] placeholder-[#98A39B] focus:outline-none focus:border-[#165336] focus:ring-2 focus:ring-[#165336]/15"
                />
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-[#2E3A33] mb-1.5">
                Username
              </label>
              <input
                type="text"
                required
                disabled={isLocked}
                name="tpl_admin_username"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="admin.tpl"
                autoComplete={needsSetup ? 'off' : 'username'}
                className="w-full bg-white border border-[#D8DDD8] rounded-xl px-4 py-3 text-sm text-[#141C17] placeholder-[#98A39B] focus:outline-none focus:border-[#165336] focus:ring-2 focus:ring-[#165336]/15 disabled:bg-[#EFF1EC] disabled:opacity-70"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#2E3A33] mb-1.5">
                Password
              </label>
              <input
                type="password"
                required
                disabled={isLocked}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••••••"
                autoComplete={needsSetup ? 'new-password' : 'current-password'}
                className="w-full bg-white border border-[#D8DDD8] rounded-xl px-4 py-3 text-sm text-[#141C17] placeholder-[#98A39B] focus:outline-none focus:border-[#165336] focus:ring-2 focus:ring-[#165336]/15 disabled:bg-[#EFF1EC] disabled:opacity-70"
              />
            </div>

            {!needsSetup && (
              <div className="flex items-center justify-between pt-0.5">
                <label className="inline-flex items-center gap-2 text-xs text-[#3C4841] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={keepSignedIn}
                    onChange={(e) => setKeepSignedIn(e.target.checked)}
                    className="w-4 h-4 rounded border-[#C6CEC8] text-[#165336] accent-[#165336]"
                  />
                  Keep me signed in
                </label>

                <button
                  type="button"
                  onClick={() => setShowForgotHelp((prev) => !prev)}
                  className="text-xs font-medium text-[#165336] underline underline-offset-4 hover:text-[#0E3B25] cursor-pointer"
                >
                  Forgot password?
                </button>
              </div>
            )}

            {showForgotHelp && (
              <div className="p-3 rounded-xl bg-white border border-[#DCE1DC] text-xs text-[#4F5B53]">
                Admin credentials are stored securely in your MySQL <code>admins</code> table.
                Contact your league system administrator to reset the password in the database if
                needed.
              </div>
            )}

            <button
              type="submit"
              disabled={submitting || isLocked}
              className="w-full bg-[#165336] hover:bg-[#0E3B25] disabled:opacity-60 text-white font-semibold text-sm py-3.5 rounded-xl transition-colors cursor-pointer mt-2"
            >
              {isLocked
                ? `Locked (${formatLockTimer(lockSeconds)})`
                : submitting
                ? 'Please wait...'
                : needsSetup
                ? 'Create admin & enter panel'
                : 'Sign in to admin panel'}
            </button>
          </form>

          <div className="mt-7 pt-6 border-t border-[#E0E4DD] text-center text-xs text-[#606D64]">
            Just here to follow the matches?{' '}
            <Link
              to="/"
              className="font-semibold text-[#165336] underline underline-offset-4 hover:text-[#0E3B25]"
            >
              Open the fan site
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
