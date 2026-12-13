import React, { useRef, useState } from 'react';
import { Camera, Mail } from 'lucide-react';
import { LIMITS, normalizeUsername } from '../lib/validation';
import { useVibe } from '../hooks/useVibeStore';

export const AuthView: React.FC = () => {
  const { authState, signInWithEmail, signInWithGoogle, completeOnboarding } = useVibe();
  const [isSignUp, setIsSignUp] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);

  const [username, setUsername] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [bio, setBio] = useState('');
  const [avatarFile, setAvatarFile] = useState<File | null>(null);
  const [avatarPreview, setAvatarPreview] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      await signInWithEmail(email, password, isSignUp);
    } finally {
      setLoading(false);
    }
  };

  const handleOnboardingSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      await completeOnboarding({ username, displayName, bio, avatarFile });
    } finally {
      setLoading(false);
    }
  };

  if (authState === 'unconfigured') {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[var(--bg-canvas)] p-4">
        <div className="w-full max-w-md rounded-3xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] p-6 sm:p-8 shadow-2xl space-y-5">
          <div className="text-center space-y-2">
            <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-gradient-to-tr from-violet-600 via-fuchsia-500 to-cyan-400 text-white font-display text-2xl font-bold shadow-lg">
              V
            </div>
            <h1 className="text-2xl font-bold text-[var(--text-primary)]">Connect Supabase to Start</h1>
            <p className="text-sm text-[var(--text-muted)]">
              Vibe needs your free Supabase project keys to enable auth, real-time chat, and media uploads.
            </p>
          </div>

          <ol className="space-y-2.5 text-xs text-[var(--text-secondary)] bg-[var(--bg-elevated)] border border-[var(--border-hairline)] rounded-2xl p-4 list-decimal list-inside leading-relaxed">
            <li>Create a free project at supabase.com and run <code className="font-mono-tabular text-[var(--text-primary)]">supabase/schema.sql</code>.</li>
            <li>Set <code className="font-mono-tabular text-[var(--text-primary)]">VITE_SUPABASE_URL</code> and <code className="font-mono-tabular text-[var(--text-primary)]">VITE_SUPABASE_ANON_KEY</code> in <code className="font-mono-tabular text-[var(--text-primary)]">.env.local</code> or Vercel.</li>
            <li>Reload this page to sign in with Email or Google.</li>
          </ol>
        </div>
      </div>
    );
  }

  if (authState === 'needs_onboarding') {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[var(--bg-canvas)] p-4">
        <div className="w-full max-w-md rounded-3xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] p-6 sm:p-8 shadow-2xl space-y-5">
          <div className="text-center">
            <h1 className="text-2xl font-bold text-[var(--text-primary)]">Welcome to Vibe ✨</h1>
            <p className="text-sm text-[var(--text-muted)] mt-1">
              Set up your profile so friends can find you.
            </p>
          </div>

          <form onSubmit={handleOnboardingSubmit} className="space-y-4">
            <div className="flex flex-col items-center gap-2">
              <input
                ref={fileRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) {
                    setAvatarFile(file);
                    setAvatarPreview(URL.createObjectURL(file));
                  }
                }}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                className="w-20 h-20 rounded-full bg-[var(--bg-elevated)] border border-dashed border-[var(--border-hairline)] flex items-center justify-center overflow-hidden hover:border-[var(--vibe-accent)] cursor-pointer"
              >
                {avatarPreview ? (
                  <img src={avatarPreview} alt="Avatar preview" className="w-full h-full object-cover" />
                ) : (
                  <Camera className="w-6 h-6 text-[var(--text-muted)]" />
                )}
              </button>
              <span className="text-xs text-[var(--text-muted)]">Pick an avatar (optional)</span>
            </div>

            <div>
              <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                Username
              </label>
              <input
                type="text"
                value={username}
                onChange={(e) => setUsername(normalizeUsername(e.target.value))}
                placeholder="your_handle"
                required
                minLength={LIMITS.USERNAME_MIN}
                maxLength={LIMITS.USERNAME_MAX}
                className="w-full rounded-2xl bg-[var(--bg-elevated)] border border-[var(--border-hairline)] px-4 py-2.5 text-sm text-[var(--text-primary)] focus:outline-none focus:border-[var(--vibe-accent)]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                Display Name
              </label>
              <input
                type="text"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value.slice(0, LIMITS.DISPLAY_NAME_MAX))}
                placeholder="Your Name"
                required
                className="w-full rounded-2xl bg-[var(--bg-elevated)] border border-[var(--border-hairline)] px-4 py-2.5 text-sm text-[var(--text-primary)] focus:outline-none focus:border-[var(--vibe-accent)]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                Short Bio
              </label>
              <textarea
                value={bio}
                onChange={(e) => setBio(e.target.value.slice(0, LIMITS.BIO_MAX))}
                placeholder="iced matcha, late night playlists, blurry film pics ✨"
                rows={2}
                className="w-full rounded-2xl bg-[var(--bg-elevated)] border border-[var(--border-hairline)] px-4 py-2.5 text-sm text-[var(--text-primary)] focus:outline-none focus:border-[var(--vibe-accent)]"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full min-h-[46px] rounded-2xl text-sm font-semibold text-white cursor-pointer disabled:opacity-50"
              style={{ backgroundColor: 'var(--vibe-accent)' }}
            >
              {loading ? 'Saving...' : 'Enter Vibe'}
            </button>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-[var(--bg-canvas)] p-4">
      <div className="w-full max-w-md rounded-3xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] p-6 sm:p-8 shadow-2xl space-y-6">
        <div className="text-center space-y-2">
          <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-gradient-to-tr from-violet-600 via-fuchsia-500 to-cyan-400 text-white font-display text-2xl font-bold shadow-lg">
            V
          </div>
          <h1 className="text-3xl font-bold tracking-tight text-[var(--text-primary)]">Vibe</h1>
          <p className="text-sm text-[var(--text-muted)]">
            Where Instagram meets Discord — hangouts, DMs, and 24h stories with friends.
          </p>
        </div>

        <button
          type="button"
          onClick={signInWithGoogle}
          className="w-full min-h-[46px] rounded-2xl bg-[var(--bg-elevated)] border border-[var(--border-hairline)] flex items-center justify-center gap-2.5 text-sm font-semibold text-[var(--text-primary)] hover:border-[var(--vibe-accent)] cursor-pointer transition"
        >
          <span>Continue with Google</span>
        </button>

        <div className="flex items-center gap-3 text-xs text-[var(--text-muted)]">
          <div className="h-px flex-1 bg-[var(--border-hairline)]" />
          <span>or use email</span>
          <div className="h-px flex-1 bg-[var(--border-hairline)]" />
        </div>

        <form onSubmit={handleAuthSubmit} className="space-y-3">
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
            required
            className="w-full min-h-[44px] rounded-2xl bg-[var(--bg-elevated)] border border-[var(--border-hairline)] px-4 text-sm text-[var(--text-primary)] focus:outline-none focus:border-[var(--vibe-accent)]"
          />
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Password (min 6 chars)"
            required
            minLength={6}
            className="w-full min-h-[44px] rounded-2xl bg-[var(--bg-elevated)] border border-[var(--border-hairline)] px-4 text-sm text-[var(--text-primary)] focus:outline-none focus:border-[var(--vibe-accent)]"
          />
          <button
            type="submit"
            disabled={loading}
            className="w-full min-h-[46px] rounded-2xl text-sm font-semibold text-white flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
            style={{ backgroundColor: 'var(--vibe-accent)' }}
          >
            <Mail className="w-4 h-4" />
            <span>{isSignUp ? 'Create Account' : 'Sign In'}</span>
          </button>
        </form>

        <div className="text-center">
          <button
            type="button"
            onClick={() => setIsSignUp((v) => !v)}
            className="text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
          >
            {isSignUp ? 'Already have an account? Sign in' : 'New to Vibe? Create an account'}
          </button>
        </div>
      </div>
    </div>
  );
};
