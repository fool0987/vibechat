/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */
import React from 'react';
import { BrowserRouter, NavLink, Navigate, Route, Routes, useLocation } from 'react-router';
import { AnimatePresence, motion } from 'motion/react';
import { Compass, Flame, MessageCircle, User } from 'lucide-react';
import { AuthView } from './components/AuthView';
import { Avatar } from './components/Avatar';
import { OfflineIndicator, PWAInstallButton } from './components/PWAInstallButton';
import { VibeProvider, useVibe } from './hooks/useVibeStore';
import { ChatsPage } from './pages/ChatsPage';
import { ProfilePage } from './pages/ProfilePage';
import { ServersPage } from './pages/ServersPage';
import { StoriesPage } from './pages/StoriesPage';

const AppShell: React.FC = () => {
  const { authState, me, threads, channels, stories, friendships, toast, mode } = useVibe();
  const location = useLocation();

  if (authState === 'loading') {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-[var(--bg-canvas)] gap-3">
        <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-violet-600 via-fuchsia-500 to-cyan-400 flex items-center justify-center text-white font-display text-xl font-bold animate-pulse">
          V
        </div>
        <p className="text-sm text-[var(--text-muted)]">Loading Vibe...</p>
      </div>
    );
  }

  if (authState === 'signed_out' || authState === 'needs_onboarding') {
    return (
      <>
        <OfflineIndicator />
        <AuthView />
        <ToastBanner toast={toast} />
      </>
    );
  }

  const dmUnread = threads.reduce((acc, t) => acc + (t.unread_count ?? 0), 0);
  const serverUnread = channels.reduce((acc, c) => acc + (c.unread_count ?? 0), 0);
  const unviewedStories = stories.filter((s) => !s.viewed && s.author_id !== me?.id).length;
  const pendingFriends = friendships.filter(
    (f) => f.status === 'pending' && f.addressee_id === me?.id
  ).length;

  const navItems = [
    { to: '/', label: 'Chats', icon: MessageCircle, badge: dmUnread, end: true },
    { to: '/stories', label: 'Stories', icon: Flame, badge: unviewedStories, end: false },
    { to: '/servers', label: 'Servers', icon: Compass, badge: serverUnread, end: false },
    { to: '/profile', label: 'Profile', icon: User, badge: pendingFriends, end: false },
  ];

  return (
    <div className="h-[100dvh] flex flex-col md:flex-row overflow-hidden bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      <OfflineIndicator />

      {/* Desktop Discord-style Left Rail */}
      <aside className="hidden md:flex flex-col items-center justify-between w-[84px] py-4 px-2 bg-[var(--bg-sidebar)] border-r border-[var(--border-hairline)] shrink-0">
        <div className="flex flex-col items-center gap-4 w-full">
          <NavLink
            to="/"
            className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-violet-600 via-fuchsia-500 to-cyan-400 flex items-center justify-center text-white font-display text-xl font-bold shadow-md hover:scale-105 transition-transform"
            aria-label="Vibe Home"
          >
            V
          </NavLink>

          <nav className="flex flex-col items-center gap-2 w-full pt-2" aria-label="Primary navigation">
            {navItems.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  className={({ isActive }) =>
                    `relative w-full py-2.5 rounded-2xl flex flex-col items-center justify-center gap-1 text-[11px] font-semibold transition cursor-pointer ${
                      isActive
                        ? 'bg-[var(--vibe-accent-soft)] text-[var(--text-primary)]'
                        : 'text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]'
                    }`
                  }
                >
                  <Icon className="w-5 h-5" />
                  <span>{item.label}</span>
                  {item.badge > 0 && (
                    <span
                      className="absolute top-1.5 right-3 min-w-[18px] h-[18px] px-1 rounded-full text-[10px] font-bold text-white flex items-center justify-center font-mono-tabular"
                      style={{ backgroundColor: 'var(--vibe-accent)' }}
                    >
                      {item.badge}
                    </span>
                  )}
                </NavLink>
              );
            })}
          </nav>
        </div>

        <div className="flex flex-col items-center gap-3 w-full">
          <PWAInstallButton compact />
          {mode === 'demo' && (
            <span className="text-[10px] font-medium text-[var(--text-muted)]">Demo</span>
          )}
          {me && (
            <NavLink to="/profile" aria-label="Your profile" className="cursor-pointer">
              <Avatar
                src={me.avatar_url}
                name={me.display_name}
                size="sm"
                isOnline
                accentColor={me.accent_color}
              />
            </NavLink>
          )}
        </div>
      </aside>

      {/* Main Content Canvas */}
      <main className="flex-1 min-w-0 min-h-0 relative overflow-hidden">
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={location.pathname.split('/')[1] || 'chats'}
            initial={{ opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.14 }}
            className="h-full"
          >
            <Routes>
              <Route path="/" element={<ChatsPage />} />
              <Route path="/chats" element={<ChatsPage />} />
              <Route path="/stories" element={<StoriesPage />} />
              <Route path="/servers" element={<ServersPage />} />
              <Route path="/profile" element={<ProfilePage />} />
              <Route path="/profile/:userId" element={<ProfilePage />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </motion.div>
        </AnimatePresence>
      </main>

      {/* Mobile Bottom Tab Bar */}
      <nav
        aria-label="Mobile navigation"
        className="md:hidden grid grid-cols-4 items-center h-16 pb-safe bg-[var(--bg-glass)] backdrop-blur-md border-t border-[var(--border-hairline)] shrink-0 z-30"
      >
        {navItems.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                `relative min-h-[44px] flex flex-col items-center justify-center gap-0.5 text-[10px] font-semibold transition ${
                  isActive ? 'text-[var(--vibe-accent)]' : 'text-[var(--text-muted)]'
                }`
              }
            >
              <Icon className="w-[22px] h-[22px]" />
              <span>{item.label}</span>
              {item.badge > 0 && (
                <span
                  className="absolute top-1.5 right-6 min-w-[16px] h-4 px-1 rounded-full text-[9px] font-bold text-white flex items-center justify-center font-mono-tabular"
                  style={{ backgroundColor: 'var(--vibe-accent)' }}
                >
                  {item.badge}
                </span>
              )}
            </NavLink>
          );
        })}
      </nav>

      <ToastBanner toast={toast} />
    </div>
  );
};

const ToastBanner: React.FC<{
  toast: { id: number; text: string; kind: 'info' | 'error' | 'success' } | null;
}> = ({ toast }) => {
  return (
    <AnimatePresence>
      {toast && (
        <motion.div
          key={toast.id}
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 16 }}
          transition={{ duration: 0.16 }}
          className={`fixed bottom-20 md:bottom-5 right-4 left-4 md:left-auto z-50 md:max-w-sm rounded-2xl px-4 py-3 text-sm font-medium shadow-xl border ${
            toast.kind === 'error'
              ? 'bg-rose-950/95 border-rose-500/40 text-rose-100'
              : toast.kind === 'success'
              ? 'bg-emerald-950/95 border-emerald-500/40 text-emerald-100'
              : 'bg-[var(--bg-surface)] border-[var(--border-hairline)] text-[var(--text-primary)]'
          }`}
        >
          {toast.text}
        </motion.div>
      )}
    </AnimatePresence>
  );
};

export default function App() {
  return (
    <BrowserRouter>
      <VibeProvider>
        <AppShell />
      </VibeProvider>
    </BrowserRouter>
  );
}
