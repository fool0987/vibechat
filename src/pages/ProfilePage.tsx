import React, { useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router';
import {
  ArrowLeft,
  Ban,
  Camera,
  Check,
  Flag,
  Grid3X3,
  LogOut,
  MessageCircle,
  Moon,
  Palette,
  Settings,
  Sparkles,
  Sun,
  Trash2,
  UserCheck,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { ACCENT_PRESETS } from '../lib/demoData';
import { LIMITS, isSafeMediaUrl, normalizeUsername } from '../lib/validation';
import { useVibe } from '../hooks/useVibeStore';
import type { ProfilePost, ThemeMode } from '../types';
import { Avatar } from '../components/Avatar';
import { PWAInstallButton } from '../components/PWAInstallButton';
import { ReportModal } from '../components/ReportModal';

export const ProfilePage: React.FC = () => {
  const { userId } = useParams<{ userId?: string }>();
  const navigate = useNavigate();
  const {
    me,
    profiles,
    friendships,
    posts,
    onlineUserIds,
    updateProfile,
    createProfilePost,
    sendFriendRequest,
    respondFriendRequest,
    blockUser,
    unblockUser,
    createOrOpenDm,
    signOut,
    deleteMyAccount,
    showToast,
  } = useVibe();

  const targetId = userId ?? me?.id ?? '';
  const profile = profiles[targetId] ?? me;
  const isOwn = Boolean(me && profile && me.id === profile.id);

  const [tab, setTab] = useState<'grid' | 'friends' | 'settings'>('grid');
  const [editOpen, setEditOpen] = useState(false);
  const [editName, setEditName] = useState(profile?.display_name ?? '');
  const [editBio, setEditBio] = useState(profile?.bio ?? '');
  const [avatarFile, setAvatarFile] = useState<File | null>(null);
  const [friendUsernameInput, setFriendUsernameInput] = useState('');
  const [postCaption, setPostCaption] = useState('');
  const [postModalOpen, setPostModalOpen] = useState(false);
  const [postImageFile, setPostImageFile] = useState<File | null>(null);
  const [postPreview, setPostPreview] = useState<string | null>(null);
  const [lightboxPost, setLightboxPost] = useState<ProfilePost | null>(null);
  const [reportTarget, setReportTarget] = useState<{
    userId: string | null;
    messageId: string | null;
    label: string;
  } | null>(null);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);

  const avatarInputRef = useRef<HTMLInputElement | null>(null);
  const postFileInputRef = useRef<HTMLInputElement | null>(null);

  if (!profile) {
    return (
      <div className="p-8 text-center text-sm text-[var(--text-muted)]">
        Profile not found.
      </div>
    );
  }

  const userPosts = posts.filter((p) => p.author_id === profile.id);

  const acceptedFriends = friendships.filter(
    (f) =>
      f.status === 'accepted' &&
      (f.requester_id === profile.id || f.addressee_id === profile.id)
  );
  const incomingRequests = isOwn
    ? friendships.filter((f) => f.status === 'pending' && f.addressee_id === me!.id)
    : [];
  const blockedList = isOwn
    ? friendships.filter((f) => f.status === 'blocked' && f.requester_id === me!.id)
    : [];

  const relationWithMe =
    !isOwn && me
      ? friendships.find(
          (f) =>
            (f.requester_id === me.id && f.addressee_id === profile.id) ||
            (f.requester_id === profile.id && f.addressee_id === me.id)
        )
      : undefined;

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    await updateProfile({ display_name: editName, bio: editBio }, avatarFile);
    setAvatarFile(null);
    setEditOpen(false);
  };

  const handleCreatePost = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!postImageFile) {
      showToast('Pick a photo to post to your grid.', 'error');
      return;
    }
    await createProfilePost(postImageFile, postCaption);
    setPostImageFile(null);
    setPostPreview(null);
    setPostCaption('');
    setPostModalOpen(false);
  };

  const handleAddFriend = async (e: React.FormEvent) => {
    e.preventDefault();
    await sendFriendRequest(friendUsernameInput);
    setFriendUsernameInput('');
  };

  const handleStartDm = async () => {
    const id = await createOrOpenDm(profile.id);
    if (id) navigate('/');
  };

  return (
    <div className="h-full overflow-y-auto">
      <div className="max-w-3xl mx-auto p-4 sm:p-6 space-y-6 pb-20">
        {!isOwn && (
          <button
            type="button"
            onClick={() => navigate(-1)}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back</span>
          </button>
        )}

        {/* Profile Header Card */}
        <section className="rounded-3xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] p-5 sm:p-6">
          <div className="flex flex-col sm:flex-row sm:items-center gap-5">
            <Avatar
              src={profile.avatar_url}
              name={profile.display_name}
              size="xl"
              isOnline={onlineUserIds.has(profile.id)}
              accentColor={profile.accent_color}
            />

            <div className="flex-1 min-w-0 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h1 className="text-xl sm:text-2xl font-bold text-[var(--text-primary)] truncate">
                    {profile.display_name}
                  </h1>
                  <p className="text-sm text-[var(--text-muted)]">@{profile.username}</p>
                </div>

                {isOwn ? (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setEditName(profile.display_name);
                        setEditBio(profile.bio);
                        setEditOpen(true);
                      }}
                      className="px-4 py-2 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-hairline)] text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--vibe-accent)] cursor-pointer"
                    >
                      Edit Profile
                    </button>
                    <button
                      type="button"
                      onClick={() => setPostModalOpen(true)}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold text-white cursor-pointer"
                      style={{ backgroundColor: 'var(--vibe-accent)' }}
                    >
                      <Camera className="w-3.5 h-3.5" />
                      <span>Add Photo</span>
                    </button>
                  </div>
                ) : (
                  <div className="flex items-center gap-2">
                    {relationWithMe?.status === 'accepted' ? (
                      <button
                        type="button"
                        onClick={handleStartDm}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold text-white cursor-pointer"
                        style={{ backgroundColor: 'var(--vibe-accent)' }}
                      >
                        <MessageCircle className="w-3.5 h-3.5" />
                        <span>Message</span>
                      </button>
                    ) : relationWithMe?.status === 'pending' ? (
                      <span className="px-3 py-2 rounded-xl bg-[var(--bg-elevated)] text-xs font-medium text-[var(--text-muted)]">
                        Request Pending
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => sendFriendRequest(profile.username)}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold text-white cursor-pointer"
                        style={{ backgroundColor: 'var(--vibe-accent)' }}
                      >
                        <UserPlus className="w-3.5 h-3.5" />
                        <span>Add Friend</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() =>
                        setReportTarget({
                          userId: profile.id,
                          messageId: null,
                          label: `@${profile.username}`,
                        })
                      }
                      aria-label="Report user"
                      className="p-2.5 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-hairline)] text-[var(--text-muted)] hover:text-amber-400 cursor-pointer"
                    >
                      <Flag className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => blockUser(profile.id)}
                      aria-label="Block user"
                      className="p-2.5 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-hairline)] text-[var(--text-muted)] hover:text-rose-400 cursor-pointer"
                    >
                      <Ban className="w-4 h-4" />
                    </button>
                  </div>
                )}
              </div>

              {profile.bio && (
                <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
                  {profile.bio}
                </p>
              )}

              <div className="flex items-center gap-4 pt-1 text-xs text-[var(--text-muted)]">
                <span>
                  <strong className="font-mono-tabular text-[var(--text-primary)]">
                    {userPosts.length}
                  </strong>{' '}
                  posts
                </span>
                <span aria-hidden="true">·</span>
                <span>
                  <strong className="font-mono-tabular text-[var(--text-primary)]">
                    {acceptedFriends.length}
                  </strong>{' '}
                  friends
                </span>
              </div>
            </div>
          </div>
        </section>

        {/* Sub-Navigation Tabs */}
        {isOwn && (
          <div className="flex items-center gap-1 p-1 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-hairline)]">
            <button
              type="button"
              onClick={() => setTab('grid')}
              className={`flex-1 min-h-[40px] rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-2 transition cursor-pointer ${
                tab === 'grid'
                  ? 'bg-[var(--bg-elevated)] text-[var(--text-primary)] shadow-sm'
                  : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
              }`}
            >
              <Grid3X3 className="w-4 h-4" />
              <span>Photo Grid</span>
            </button>
            <button
              type="button"
              onClick={() => setTab('friends')}
              className={`flex-1 min-h-[40px] rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-2 transition cursor-pointer ${
                tab === 'friends'
                  ? 'bg-[var(--bg-elevated)] text-[var(--text-primary)] shadow-sm'
                  : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
              }`}
            >
              <Users className="w-4 h-4" />
              <span>Friends</span>
              {incomingRequests.length > 0 && (
                <span
                  className="min-w-[18px] h-[18px] px-1 rounded-full text-[10px] text-white flex items-center justify-center font-mono-tabular"
                  style={{ backgroundColor: 'var(--vibe-accent)' }}
                >
                  {incomingRequests.length}
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={() => setTab('settings')}
              className={`flex-1 min-h-[40px] rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-2 transition cursor-pointer ${
                tab === 'settings'
                  ? 'bg-[var(--bg-elevated)] text-[var(--text-primary)] shadow-sm'
                  : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
              }`}
            >
              <Settings className="w-4 h-4" />
              <span>Settings</span>
            </button>
          </div>
        )}

        {/* TAB 1: Instagram-style Photo Grid */}
        {(!isOwn || tab === 'grid') && (
          <section>
            {userPosts.length === 0 ? (
              <div className="rounded-3xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] p-10 text-center space-y-2">
                <p className="text-base font-bold text-[var(--text-primary)]">No grid photos yet</p>
                <p className="text-sm text-[var(--text-muted)]">
                  {isOwn ? 'Drop your favorite shots to build your profile grid.' : 'Nothing posted here yet.'}
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-3 gap-1.5 sm:gap-3">
                {userPosts.map((post) => (
                  <button
                    key={post.id}
                    type="button"
                    onClick={() => setLightboxPost(post)}
                    className="group relative aspect-square rounded-2xl overflow-hidden bg-[var(--bg-elevated)] border border-[var(--border-hairline)] cursor-pointer"
                  >
                    {isSafeMediaUrl(post.image_url) && (
                      <img
                        src={post.image_url}
                        alt={post.caption || 'Profile post'}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                      />
                    )}
                  </button>
                ))}
              </div>
            )}
          </section>
        )}

        {/* TAB 2: Friends & Requests */}
        {isOwn && tab === 'friends' && (
          <section className="space-y-5">
            <form
              onSubmit={handleAddFriend}
              className="rounded-3xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] p-4 flex items-center gap-2"
            >
              <input
                type="text"
                value={friendUsernameInput}
                onChange={(e) => setFriendUsernameInput(normalizeUsername(e.target.value))}
                placeholder="Add friend by @username (try sam_k)"
                className="flex-1 min-h-[44px] rounded-2xl bg-[var(--bg-elevated)] border border-[var(--border-hairline)] px-4 text-sm text-[var(--text-primary)] focus:outline-none focus:border-[var(--vibe-accent)]"
              />
              <button
                type="submit"
                className="min-h-[44px] px-4 rounded-2xl text-sm font-semibold text-white inline-flex items-center gap-1.5 cursor-pointer shrink-0"
                style={{ backgroundColor: 'var(--vibe-accent)' }}
              >
                <UserPlus className="w-4 h-4" />
                <span>Add</span>
              </button>
            </form>

            {incomingRequests.length > 0 && (
              <div className="rounded-3xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] p-4 space-y-3">
                <h3 className="text-xs font-semibold text-[var(--text-muted)]">
                  Incoming Requests ({incomingRequests.length})
                </h3>
                {incomingRequests.map((req) => {
                  const sender = profiles[req.requester_id];
                  if (!sender) return null;
                  return (
                    <div key={req.id} className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <Avatar src={sender.avatar_url} name={sender.display_name} size="sm" />
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-[var(--text-primary)] truncate">
                            {sender.display_name}
                          </p>
                          <p className="text-xs text-[var(--text-muted)]">@{sender.username}</p>
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => respondFriendRequest(req.id, 'accepted')}
                          className="p-2 rounded-xl text-white cursor-pointer"
                          style={{ backgroundColor: 'var(--vibe-accent)' }}
                          aria-label="Accept friend request"
                        >
                          <Check className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => respondFriendRequest(req.id, 'declined')}
                          className="p-2 rounded-xl bg-[var(--bg-elevated)] text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
                          aria-label="Decline friend request"
                        >
                          <X className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => respondFriendRequest(req.id, 'blocked')}
                          className="p-2 rounded-xl bg-[var(--bg-elevated)] text-[var(--text-muted)] hover:text-rose-400 cursor-pointer"
                          aria-label="Block requester"
                        >
                          <Ban className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            <div className="rounded-3xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] p-4 space-y-3">
              <h3 className="text-xs font-semibold text-[var(--text-muted)]">
                Your Friends ({acceptedFriends.length})
              </h3>
              {acceptedFriends.map((fr) => {
                const otherId = fr.requester_id === me!.id ? fr.addressee_id : fr.requester_id;
                const friend = profiles[otherId];
                if (!friend) return null;
                return (
                  <div key={fr.id} className="flex items-center justify-between gap-3">
                    <button
                      type="button"
                      onClick={() => navigate(`/profile/${friend.id}`)}
                      className="flex items-center gap-3 min-w-0 text-left cursor-pointer"
                    >
                      <Avatar
                        src={friend.avatar_url}
                        name={friend.display_name}
                        size="sm"
                        isOnline={onlineUserIds.has(friend.id)}
                      />
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-[var(--text-primary)] truncate">
                          {friend.display_name}
                        </p>
                        <p className="text-xs text-[var(--text-muted)]">@{friend.username}</p>
                      </div>
                    </button>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={async () => {
                          await createOrOpenDm(friend.id);
                          navigate('/');
                        }}
                        className="px-3 py-1.5 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-hairline)] text-xs font-semibold text-[var(--text-primary)] cursor-pointer"
                      >
                        DM
                      </button>
                      <button
                        type="button"
                        onClick={() => blockUser(friend.id)}
                        aria-label={`Block ${friend.display_name}`}
                        className="p-2 rounded-xl text-[var(--text-muted)] hover:text-rose-400 cursor-pointer"
                      >
                        <Ban className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            {blockedList.length > 0 && (
              <div className="rounded-3xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] p-4 space-y-3">
                <h3 className="text-xs font-semibold text-[var(--text-muted)]">
                  Blocked ({blockedList.length})
                </h3>
                {blockedList.map((bl) => {
                  const other = profiles[bl.addressee_id];
                  return (
                    <div key={bl.id} className="flex items-center justify-between gap-3">
                      <span className="text-sm text-[var(--text-secondary)]">
                        {other ? `@${other.username}` : 'Blocked user'}
                      </span>
                      <button
                        type="button"
                        onClick={() => unblockUser(bl.id)}
                        className="px-3 py-1.5 rounded-xl bg-[var(--bg-elevated)] text-xs font-semibold text-[var(--text-primary)] cursor-pointer"
                      >
                        Unblock
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        )}

        {/* TAB 3: Settings (Themes, Accent Color, PWA Install, Account Deletion) */}
        {isOwn && tab === 'settings' && (
          <section className="space-y-4">
            {/* Theme Selector */}
            <div className="rounded-3xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] p-5 space-y-3">
              <div className="flex items-center gap-2 text-sm font-bold text-[var(--text-primary)]">
                <UserCheck className="w-4 h-4 text-[var(--vibe-accent)]" />
                <span>Appearance Theme</span>
              </div>
              <div className="grid grid-cols-3 gap-2">
                {(
                  [
                    { id: 'dark', label: 'Dark', icon: Moon },
                    { id: 'light', label: 'Light', icon: Sun },
                    { id: 'neon', label: 'Neon', icon: Sparkles },
                  ] as const
                ).map((item) => {
                  const Icon = item.icon;
                  const active = profile.theme === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => updateProfile({ theme: item.id as ThemeMode })}
                      className={`min-h-[48px] rounded-2xl border flex items-center justify-center gap-2 text-xs font-semibold transition cursor-pointer ${
                        active
                          ? 'border-[var(--vibe-accent)] bg-[var(--vibe-accent-soft)] text-[var(--text-primary)]'
                          : 'border-[var(--border-hairline)] bg-[var(--bg-elevated)] text-[var(--text-secondary)]'
                      }`}
                    >
                      <Icon className="w-4 h-4" />
                      <span>{item.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Accent Color Picker */}
            <div className="rounded-3xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] p-5 space-y-3">
              <div className="flex items-center gap-2 text-sm font-bold text-[var(--text-primary)]">
                <Palette className="w-4 h-4 text-[var(--vibe-accent)]" />
                <span>Accent Color</span>
              </div>
              <div className="flex flex-wrap items-center gap-3">
                {ACCENT_PRESETS.map((preset) => {
                  const selected = profile.accent_color.toLowerCase() === preset.hex.toLowerCase();
                  return (
                    <button
                      key={preset.hex}
                      type="button"
                      onClick={() => updateProfile({ accent_color: preset.hex })}
                      aria-label={preset.name}
                      className={`w-10 h-10 rounded-2xl cursor-pointer transition-transform ${
                        selected ? 'ring-2 ring-white scale-110' : 'hover:scale-105'
                      }`}
                      style={{ backgroundColor: preset.hex }}
                    />
                  );
                })}
                <label className="inline-flex items-center gap-2 px-3 py-2 rounded-2xl bg-[var(--bg-elevated)] border border-[var(--border-hairline)] text-xs font-medium text-[var(--text-secondary)] cursor-pointer">
                  <span>Custom</span>
                  <input
                    type="color"
                    value={profile.accent_color}
                    onChange={(e) => updateProfile({ accent_color: e.target.value })}
                    className="w-6 h-6 bg-transparent border-0 cursor-pointer"
                  />
                </label>
              </div>
            </div>

            {/* Install App & Account Actions */}
            <div className="rounded-3xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] p-5 space-y-3">
              <PWAInstallButton />

              <button
                type="button"
                onClick={signOut}
                className="w-full min-h-[44px] rounded-2xl bg-[var(--bg-elevated)] border border-[var(--border-hairline)] text-sm font-semibold text-[var(--text-primary)] flex items-center justify-center gap-2 cursor-pointer hover:opacity-90"
              >
                <LogOut className="w-4 h-4" />
                <span>Sign Out</span>
              </button>

              <button
                type="button"
                onClick={() => setConfirmDeleteOpen(true)}
                className="w-full min-h-[44px] rounded-2xl border border-rose-500/35 bg-rose-500/10 text-sm font-semibold text-rose-400 flex items-center justify-center gap-2 cursor-pointer hover:bg-rose-500/20"
              >
                <Trash2 className="w-4 h-4" />
                <span>Delete My Account & Data</span>
              </button>
            </div>
          </section>
        )}
      </div>

      {/* Edit Profile Modal */}
      {editOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 backdrop-blur-sm p-4">
          <div className="w-full max-w-md rounded-3xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] p-5 shadow-2xl">
            <div className="flex items-center justify-between pb-3 border-b border-[var(--border-hairline)]">
              <h3 className="text-base font-bold text-[var(--text-primary)]">Edit Profile</h3>
              <button
                type="button"
                onClick={() => setEditOpen(false)}
                className="min-w-[40px] min-h-[40px] rounded-xl flex items-center justify-center text-[var(--text-muted)] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSaveProfile} className="mt-4 space-y-3">
              <input
                ref={avatarInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={(e) => setAvatarFile(e.target.files?.[0] ?? null)}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => avatarInputRef.current?.click()}
                className="w-full py-2.5 rounded-2xl bg-[var(--bg-elevated)] border border-[var(--border-hairline)] text-xs font-semibold text-[var(--text-primary)] cursor-pointer"
              >
                {avatarFile ? `Selected: ${avatarFile.name}` : 'Upload New Avatar (auto-compressed)'}
              </button>
              <input
                type="text"
                value={editName}
                onChange={(e) => setEditName(e.target.value.slice(0, LIMITS.DISPLAY_NAME_MAX))}
                placeholder="Display name"
                required
                className="w-full rounded-2xl bg-[var(--bg-elevated)] border border-[var(--border-hairline)] px-4 py-2.5 text-sm text-[var(--text-primary)]"
              />
              <textarea
                value={editBio}
                onChange={(e) => setEditBio(e.target.value.slice(0, LIMITS.BIO_MAX))}
                placeholder="Short bio"
                rows={3}
                className="w-full rounded-2xl bg-[var(--bg-elevated)] border border-[var(--border-hairline)] px-4 py-2.5 text-sm text-[var(--text-primary)]"
              />
              <button
                type="submit"
                className="w-full min-h-[44px] rounded-2xl text-sm font-semibold text-white cursor-pointer"
                style={{ backgroundColor: 'var(--vibe-accent)' }}
              >
                Save Changes
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Add Photo to Grid Modal */}
      {postModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 backdrop-blur-sm p-4">
          <div className="w-full max-w-md rounded-3xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] p-5 shadow-2xl">
            <div className="flex items-center justify-between pb-3 border-b border-[var(--border-hairline)]">
              <h3 className="text-base font-bold text-[var(--text-primary)]">Add Photo to Grid</h3>
              <button
                type="button"
                onClick={() => setPostModalOpen(false)}
                className="min-w-[40px] min-h-[40px] rounded-xl flex items-center justify-center text-[var(--text-muted)] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleCreatePost} className="mt-4 space-y-3">
              <input
                ref={postFileInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) {
                    setPostImageFile(file);
                    setPostPreview(URL.createObjectURL(file));
                  }
                }}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => postFileInputRef.current?.click()}
                className="w-full h-48 rounded-2xl bg-[var(--bg-elevated)] border border-dashed border-[var(--border-hairline)] flex flex-col items-center justify-center overflow-hidden cursor-pointer"
              >
                {postPreview ? (
                  <img src={postPreview} alt="Post preview" className="w-full h-full object-cover" />
                ) : (
                  <>
                    <Camera className="w-7 h-7 text-[var(--text-muted)] mb-2" />
                    <span className="text-xs text-[var(--text-muted)]">Choose a photo (compressed under 500 KB)</span>
                  </>
                )}
              </button>
              <input
                type="text"
                value={postCaption}
                onChange={(e) => setPostCaption(e.target.value.slice(0, LIMITS.CAPTION_MAX))}
                placeholder="Caption (optional)"
                className="w-full rounded-2xl bg-[var(--bg-elevated)] border border-[var(--border-hairline)] px-4 py-2.5 text-sm text-[var(--text-primary)]"
              />
              <button
                type="submit"
                className="w-full min-h-[44px] rounded-2xl text-sm font-semibold text-white cursor-pointer"
                style={{ backgroundColor: 'var(--vibe-accent)' }}
              >
                Post to Grid 📸
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Lightbox Modal */}
      {lightboxPost && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4"
          onClick={() => setLightboxPost(null)}
        >
          <div
            className="w-full max-w-lg rounded-3xl overflow-hidden bg-[var(--bg-surface)] border border-[var(--border-hairline)] shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <img
              src={lightboxPost.image_url}
              alt={lightboxPost.caption || 'Photo'}
              referrerPolicy="no-referrer"
              className="w-full max-h-[65vh] object-cover"
            />
            {lightboxPost.caption && (
              <p className="p-4 text-sm text-[var(--text-primary)]">{lightboxPost.caption}</p>
            )}
          </div>
        </div>
      )}

      {/* Delete Account Confirmation */}
      {confirmDeleteOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
          <div className="w-full max-w-sm rounded-3xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] p-6 shadow-2xl space-y-4">
            <h3 className="text-lg font-bold text-[var(--text-primary)]">Delete account permanently?</h3>
            <p className="text-sm text-[var(--text-secondary)]">
              This removes your profile, messages, stories, friends, and grid photos immediately and cannot be undone.
            </p>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setConfirmDeleteOpen(false)}
                className="flex-1 min-h-[44px] rounded-2xl bg-[var(--bg-elevated)] text-sm font-semibold text-[var(--text-primary)] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  setConfirmDeleteOpen(false);
                  deleteMyAccount();
                }}
                className="flex-1 min-h-[44px] rounded-2xl bg-rose-600 text-sm font-semibold text-white cursor-pointer"
              >
                Delete Forever
              </button>
            </div>
          </div>
        </div>
      )}

      <ReportModal target={reportTarget} onClose={() => setReportTarget(null)} />
    </div>
  );
};
