import React, { useState } from 'react';
import { Hash, KeyRound, Plus, Users, X } from 'lucide-react';
import { formatRelativeTime } from '../lib/validation';
import { useVibe } from '../hooks/useVibeStore';
import { Avatar } from './Avatar';

interface ChannelListProps {
  mode: 'chats' | 'servers';
  selectedServerId: string | null;
  onSelectServer: (serverId: string) => void;
  onSelectTarget: (target: { type: 'channel' | 'dm'; id: string }) => void;
}

export const ChannelList: React.FC<ChannelListProps> = ({
  mode,
  selectedServerId,
  onSelectServer,
  onSelectTarget,
}) => {
  const {
    me,
    servers,
    channels,
    threads,
    activeTarget,
    onlineUserIds,
    friendships,
    profiles,
    createServer,
    joinServerByCode,
    createChannel,
    createOrOpenDm,
    createGroupChat,
  } = useVibe();

  const [showServerModal, setShowServerModal] = useState<'create' | 'join' | null>(null);
  const [serverName, setServerName] = useState('');
  const [serverEmoji, setServerEmoji] = useState('✨');
  const [serverDesc, setServerDesc] = useState('');
  const [inviteInput, setInviteInput] = useState('');

  const [showChannelModal, setShowChannelModal] = useState(false);
  const [newChannelName, setNewChannelName] = useState('');
  const [newChannelTopic, setNewChannelTopic] = useState('');

  const [showNewDmModal, setShowNewDmModal] = useState(false);
  const [groupMode, setGroupMode] = useState(false);
  const [groupName, setGroupName] = useState('');
  const [selectedFriends, setSelectedFriends] = useState<string[]>([]);

  const acceptedFriends = friendships
    .filter((f) => f.status === 'accepted')
    .map((f) => {
      const otherId = f.requester_id === me?.id ? f.addressee_id : f.requester_id;
      return profiles[otherId];
    })
    .filter(Boolean);

  const activeServer = servers.find((s) => s.id === selectedServerId) ?? servers[0] ?? null;
  const serverChannels = activeServer
    ? channels.filter((c) => c.server_id === activeServer.id)
    : [];

  const handleCreateServer = async (e: React.FormEvent) => {
    e.preventDefault();
    const srv = await createServer(serverName, serverEmoji, serverDesc);
    if (srv) {
      onSelectServer(srv.id);
      setServerName('');
      setServerDesc('');
      setShowServerModal(null);
    }
  };

  const handleJoinServer = async (e: React.FormEvent) => {
    e.preventDefault();
    await joinServerByCode(inviteInput);
    setInviteInput('');
    setShowServerModal(null);
  };

  const handleCreateChannel = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeServer) return;
    await createChannel(activeServer.id, newChannelName, newChannelTopic);
    setNewChannelName('');
    setNewChannelTopic('');
    setShowChannelModal(false);
  };

  const handleStartDmOrGroup = async (friendId?: string) => {
    if (!groupMode && friendId) {
      const id = await createOrOpenDm(friendId);
      if (id) onSelectTarget({ type: 'dm', id });
      setShowNewDmModal(false);
      return;
    }
    if (groupMode && selectedFriends.length > 0) {
      const id = await createGroupChat(groupName, selectedFriends);
      if (id) onSelectTarget({ type: 'dm', id });
      setGroupName('');
      setSelectedFriends([]);
      setShowNewDmModal(false);
    }
  };

  return (
    <div className="flex flex-col h-full bg-[var(--bg-sidebar)]">
      {mode === 'chats' ? (
        <>
          <div className="flex items-center justify-between px-4 py-3.5 border-b border-[var(--border-hairline)]">
            <h2 className="text-base font-bold text-[var(--text-primary)]">Direct Messages</h2>
            <button
              type="button"
              onClick={() => setShowNewDmModal(true)}
              aria-label="New message or group"
              className="min-w-[40px] min-h-[40px] rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-hairline)] flex items-center justify-center text-[var(--text-primary)] hover:border-[var(--vibe-accent)] cursor-pointer"
            >
              <Plus className="w-4 h-4" />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-2 space-y-1">
            {threads.length === 0 ? (
              <div className="p-6 text-center text-xs text-[var(--text-muted)]">
                No chats yet. Add friends to start a DM or group chat!
              </div>
            ) : (
              threads.map((thread) => {
                const other = !thread.is_group
                  ? thread.participants.find((p) => p.id !== me?.id) ?? thread.participants[0]
                  : null;
                const label = thread.is_group
                  ? thread.name ?? 'Group Chat'
                  : other?.display_name ?? 'Friend';
                const isActive = activeTarget?.type === 'dm' && activeTarget.id === thread.id;
                const isOnline = other ? onlineUserIds.has(other.id) : false;

                return (
                  <button
                    key={thread.id}
                    type="button"
                    onClick={() => onSelectTarget({ type: 'dm', id: thread.id })}
                    className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-2xl text-left transition cursor-pointer ${
                      isActive
                        ? 'bg-[var(--vibe-accent-soft)] border border-[var(--vibe-accent)]/40'
                        : 'hover:bg-[var(--bg-elevated)] border border-transparent'
                    }`}
                  >
                    {thread.is_group ? (
                      <div className="w-11 h-11 rounded-full bg-gradient-to-br from-violet-500/30 to-pink-500/30 flex items-center justify-center text-[var(--text-primary)] shrink-0">
                        <Users className="w-5 h-5" />
                      </div>
                    ) : (
                      <Avatar
                        src={other?.avatar_url}
                        name={label}
                        size="md"
                        isOnline={isOnline}
                        accentColor={other?.accent_color}
                      />
                    )}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-semibold text-[var(--text-primary)] truncate">
                          {label}
                        </span>
                        <span className="font-mono-tabular text-[11px] text-[var(--text-muted)] shrink-0">
                          {formatRelativeTime(thread.last_message_at)}
                        </span>
                      </div>
                      <div className="flex items-center justify-between gap-2 mt-0.5">
                        <span className="text-xs text-[var(--text-muted)] truncate">
                          {thread.last_message_preview || 'Say hi 👋'}
                        </span>
                        {(thread.unread_count ?? 0) > 0 && (
                          <span
                            className="min-w-[20px] h-5 px-1.5 rounded-full text-[11px] font-bold text-white flex items-center justify-center font-mono-tabular shrink-0"
                            style={{ backgroundColor: 'var(--vibe-accent)' }}
                          >
                            {thread.unread_count}
                          </span>
                        )}
                      </div>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </>
      ) : (
        <>
          {/* Hangouts Switcher Row */}
          <div className="px-3 py-3 border-b border-[var(--border-hairline)] space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-[var(--text-muted)]">Your Hangouts</span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setShowServerModal('join')}
                  className="px-2.5 py-1.5 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-hairline)] text-xs font-medium text-[var(--text-primary)] inline-flex items-center gap-1 cursor-pointer"
                >
                  <KeyRound className="w-3.5 h-3.5" />
                  <span>Join</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowServerModal('create')}
                  className="px-2.5 py-1.5 rounded-xl text-xs font-semibold text-white inline-flex items-center gap-1 cursor-pointer"
                  style={{ backgroundColor: 'var(--vibe-accent)' }}
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>New</span>
                </button>
              </div>
            </div>

            <div className="flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar">
              {servers.map((srv) => {
                const selected = activeServer?.id === srv.id;
                return (
                  <button
                    key={srv.id}
                    type="button"
                    onClick={() => onSelectServer(srv.id)}
                    className={`flex items-center gap-2 px-3 py-2 rounded-2xl text-xs font-semibold whitespace-nowrap shrink-0 transition cursor-pointer border ${
                      selected
                        ? 'border-[var(--vibe-accent)] bg-[var(--vibe-accent-soft)] text-[var(--text-primary)]'
                        : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-secondary)]'
                    }`}
                  >
                    <span className="text-base">{srv.icon_emoji}</span>
                    <span>{srv.name}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Channels inside active Hangout */}
          {activeServer ? (
            <div className="flex-1 overflow-y-auto p-3 space-y-2">
              <div className="px-2 py-2 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-hairline)]">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-sm font-bold text-[var(--text-primary)] truncate">
                    {activeServer.icon_emoji} {activeServer.name}
                  </p>
                  <span className="font-mono-tabular text-[11px] text-[var(--text-muted)]">
                    {activeServer.invite_code}
                  </span>
                </div>
                {activeServer.description && (
                  <p className="text-xs text-[var(--text-muted)] mt-1">{activeServer.description}</p>
                )}
              </div>

              <div className="flex items-center justify-between px-2 pt-2">
                <span className="text-xs font-semibold text-[var(--text-muted)]">Text Channels</span>
                {activeServer.owner_id === me?.id && (
                  <button
                    type="button"
                    onClick={() => setShowChannelModal(true)}
                    aria-label="Add channel"
                    className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                )}
              </div>

              <div className="space-y-1">
                {serverChannels.map((ch) => {
                  const isActive = activeTarget?.type === 'channel' && activeTarget.id === ch.id;
                  return (
                    <button
                      key={ch.id}
                      type="button"
                      onClick={() => onSelectTarget({ type: 'channel', id: ch.id })}
                      className={`w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-2xl text-sm font-medium transition cursor-pointer ${
                        isActive
                          ? 'bg-[var(--vibe-accent-soft)] text-[var(--text-primary)]'
                          : 'text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]'
                      }`}
                    >
                      <span className="flex items-center gap-2 truncate">
                        <Hash className="w-4 h-4 text-[var(--text-muted)] shrink-0" />
                        <span className="truncate">{ch.name}</span>
                      </span>
                      {(ch.unread_count ?? 0) > 0 && (
                        <span
                          className="min-w-[20px] h-5 px-1.5 rounded-full text-[11px] font-bold text-white flex items-center justify-center font-mono-tabular"
                          style={{ backgroundColor: 'var(--vibe-accent)' }}
                        >
                          {ch.unread_count}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          ) : (
            <div className="p-6 text-center text-xs text-[var(--text-muted)]">
              Create or join a Hangout with an invite code!
            </div>
          )}
        </>
      )}

      {/* Create / Join Hangout Modal */}
      {showServerModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 backdrop-blur-sm p-4">
          <div className="w-full max-w-md rounded-3xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] p-5 shadow-2xl">
            <div className="flex items-center justify-between pb-3 border-b border-[var(--border-hairline)]">
              <h3 className="text-base font-bold text-[var(--text-primary)]">
                {showServerModal === 'create' ? 'Create a Hangout' : 'Join via Invite Code'}
              </h3>
              <button
                type="button"
                onClick={() => setShowServerModal(null)}
                className="min-w-[40px] min-h-[40px] rounded-xl flex items-center justify-center text-[var(--text-muted)] hover:bg-[var(--bg-elevated)] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {showServerModal === 'create' ? (
              <form onSubmit={handleCreateServer} className="mt-4 space-y-3">
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={serverEmoji}
                    onChange={(e) => setServerEmoji(e.target.value.slice(0, 4))}
                    aria-label="Hangout emoji"
                    className="w-14 text-center text-xl rounded-2xl bg-[var(--bg-elevated)] border border-[var(--border-hairline)] py-2.5"
                  />
                  <input
                    type="text"
                    value={serverName}
                    onChange={(e) => setServerName(e.target.value)}
                    placeholder="Hangout name (e.g. Late Night Ramen)"
                    required
                    className="flex-1 rounded-2xl bg-[var(--bg-elevated)] border border-[var(--border-hairline)] px-4 py-2.5 text-sm text-[var(--text-primary)] focus:outline-none focus:border-[var(--vibe-accent)]"
                  />
                </div>
                <input
                  type="text"
                  value={serverDesc}
                  onChange={(e) => setServerDesc(e.target.value)}
                  placeholder="Short vibe check / description"
                  className="w-full rounded-2xl bg-[var(--bg-elevated)] border border-[var(--border-hairline)] px-4 py-2.5 text-sm text-[var(--text-primary)] focus:outline-none focus:border-[var(--vibe-accent)]"
                />
                <button
                  type="submit"
                  className="w-full min-h-[44px] rounded-2xl text-sm font-semibold text-white cursor-pointer"
                  style={{ backgroundColor: 'var(--vibe-accent)' }}
                >
                  Create Hangout ✨
                </button>
              </form>
            ) : (
              <form onSubmit={handleJoinServer} className="mt-4 space-y-3">
                <input
                  type="text"
                  value={inviteInput}
                  onChange={(e) => setInviteInput(e.target.value.toUpperCase())}
                  placeholder="Enter 8-char invite code (e.g. MATCHA24)"
                  required
                  className="w-full rounded-2xl bg-[var(--bg-elevated)] border border-[var(--border-hairline)] px-4 py-3 text-sm font-mono-tabular text-[var(--text-primary)] focus:outline-none focus:border-[var(--vibe-accent)]"
                />
                <button
                  type="submit"
                  className="w-full min-h-[44px] rounded-2xl text-sm font-semibold text-white cursor-pointer"
                  style={{ backgroundColor: 'var(--vibe-accent)' }}
                >
                  Join Hangout
                </button>
              </form>
            )}
          </div>
        </div>
      )}

      {/* Create Channel Modal */}
      {showChannelModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 backdrop-blur-sm p-4">
          <div className="w-full max-w-sm rounded-3xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] p-5 shadow-2xl">
            <div className="flex items-center justify-between pb-3 border-b border-[var(--border-hairline)]">
              <h3 className="text-base font-bold text-[var(--text-primary)]">Add Text Channel</h3>
              <button
                type="button"
                onClick={() => setShowChannelModal(false)}
                className="min-w-[40px] min-h-[40px] rounded-xl flex items-center justify-center text-[var(--text-muted)] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleCreateChannel} className="mt-4 space-y-3">
              <input
                type="text"
                value={newChannelName}
                onChange={(e) => setNewChannelName(e.target.value)}
                placeholder="channel-name (e.g. playlists)"
                required
                className="w-full rounded-2xl bg-[var(--bg-elevated)] border border-[var(--border-hairline)] px-4 py-2.5 text-sm text-[var(--text-primary)]"
              />
              <input
                type="text"
                value={newChannelTopic}
                onChange={(e) => setNewChannelTopic(e.target.value)}
                placeholder="Topic (optional)"
                className="w-full rounded-2xl bg-[var(--bg-elevated)] border border-[var(--border-hairline)] px-4 py-2.5 text-sm text-[var(--text-primary)]"
              />
              <button
                type="submit"
                className="w-full min-h-[44px] rounded-2xl text-sm font-semibold text-white cursor-pointer"
                style={{ backgroundColor: 'var(--vibe-accent)' }}
              >
                Create Channel
              </button>
            </form>
          </div>
        </div>
      )}

      {/* New DM / Group Modal */}
      {showNewDmModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 backdrop-blur-sm p-4">
          <div className="w-full max-w-md rounded-3xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] p-5 shadow-2xl">
            <div className="flex items-center justify-between pb-3 border-b border-[var(--border-hairline)]">
              <h3 className="text-base font-bold text-[var(--text-primary)]">Start a Chat</h3>
              <button
                type="button"
                onClick={() => setShowNewDmModal(false)}
                className="min-w-[40px] min-h-[40px] rounded-xl flex items-center justify-center text-[var(--text-muted)] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="mt-3 flex items-center gap-1 p-1 rounded-xl bg-[var(--bg-elevated)]">
              <button
                type="button"
                onClick={() => setGroupMode(false)}
                className={`flex-1 py-2 rounded-lg text-xs font-semibold cursor-pointer ${
                  !groupMode ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-sm' : 'text-[var(--text-muted)]'
                }`}
              >
                1:1 DM
              </button>
              <button
                type="button"
                onClick={() => setGroupMode(true)}
                className={`flex-1 py-2 rounded-lg text-xs font-semibold cursor-pointer ${
                  groupMode ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-sm' : 'text-[var(--text-muted)]'
                }`}
              >
                Group Chat
              </button>
            </div>

            {groupMode && (
              <input
                type="text"
                value={groupName}
                onChange={(e) => setGroupName(e.target.value)}
                placeholder="Group name (e.g. Friday Night Crew)"
                className="mt-3 w-full rounded-2xl bg-[var(--bg-elevated)] border border-[var(--border-hairline)] px-4 py-2.5 text-sm text-[var(--text-primary)]"
              />
            )}

            <div className="mt-3 max-h-60 overflow-y-auto space-y-1.5">
              {acceptedFriends.length === 0 ? (
                <p className="text-xs text-[var(--text-muted)] py-6 text-center">
                  Only friends can DM by default. Add a friend from your Profile tab first!
                </p>
              ) : (
                acceptedFriends.map((friend) => {
                  const picked = selectedFriends.includes(friend.id);
                  return (
                    <button
                      key={friend.id}
                      type="button"
                      onClick={() => {
                        if (!groupMode) {
                          handleStartDmOrGroup(friend.id);
                        } else {
                          setSelectedFriends((prev) =>
                            picked ? prev.filter((id) => id !== friend.id) : [...prev, friend.id]
                          );
                        }
                      }}
                      className={`w-full flex items-center justify-between gap-3 px-3 py-2.5 rounded-2xl border transition cursor-pointer ${
                        picked
                          ? 'border-[var(--vibe-accent)] bg-[var(--vibe-accent-soft)]'
                          : 'border-transparent hover:bg-[var(--bg-elevated)]'
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <Avatar src={friend.avatar_url} name={friend.display_name} size="sm" />
                        <div className="text-left">
                          <p className="text-sm font-semibold text-[var(--text-primary)]">
                            {friend.display_name}
                          </p>
                          <p className="text-xs text-[var(--text-muted)]">@{friend.username}</p>
                        </div>
                      </div>
                      {groupMode && (
                        <span className="text-xs font-semibold text-[var(--vibe-accent)]">
                          {picked ? 'Selected' : 'Add'}
                        </span>
                      )}
                    </button>
                  );
                })
              )}
            </div>

            {groupMode && (
              <button
                type="button"
                disabled={selectedFriends.length === 0}
                onClick={() => handleStartDmOrGroup()}
                className="mt-4 w-full min-h-[44px] rounded-2xl text-sm font-semibold text-white disabled:opacity-40 cursor-pointer"
                style={{ backgroundColor: 'var(--vibe-accent)' }}
              >
                Create Group ({selectedFriends.length})
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
