import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Copy,
  Hash,
  ImagePlus,
  Send,
  Smile,
  Sparkles,
  Users,
  X,
} from 'lucide-react';
import { QUICK_EMOJIS } from '../lib/demoData';
import { LIMITS, isSafeMediaUrl } from '../lib/validation';
import { useVibe } from '../hooks/useVibeStore';
import type { Message } from '../types';
import { Avatar } from './Avatar';
import { MessageBubble } from './MessageBubble';
import { ReportModal } from './ReportModal';

interface ChatRoomProps {
  target: { type: 'channel' | 'dm'; id: string };
  onBackMobile?: () => void;
  onOpenProfile?: (userId: string) => void;
}

export const ChatRoom: React.FC<ChatRoomProps> = ({
  target,
  onBackMobile,
  onOpenProfile,
}) => {
  const {
    me,
    profiles,
    channels,
    servers,
    threads,
    messages,
    hasMoreMessages,
    onlineUserIds,
    typingUsers,
    loadOlderMessages,
    sendTypingSignal,
    sendMessage,
    showToast,
  } = useVibe();

  const [text, setText] = useState('');
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [gifInputOpen, setGifInputOpen] = useState(false);
  const [gifUrl, setGifUrl] = useState('');
  const [emojiDrawerOpen, setEmojiDrawerOpen] = useState(false);
  const [replyTo, setReplyTo] = useState<Message | null>(null);
  const [reportTarget, setReportTarget] = useState<{
    userId: string | null;
    messageId: string | null;
    label: string;
  } | null>(null);
  const [sending, setSending] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const bottomRef = useRef<HTMLDivElement | null>(null);

  const channel = target.type === 'channel' ? channels.find((c) => c.id === target.id) : null;
  const server = channel ? servers.find((s) => s.id === channel.server_id) : null;
  const thread = target.type === 'dm' ? threads.find((t) => t.id === target.id) : null;

  const otherParticipant = useMemo(() => {
    if (!thread || thread.is_group || !me) return null;
    return thread.participants.find((p) => p.id !== me.id) ?? thread.participants[0] ?? null;
  }, [thread, me]);

  const roomMessages = useMemo(() => {
    return messages.filter((m) =>
      target.type === 'channel' ? m.channel_id === target.id : m.thread_id === target.id
    );
  }, [messages, target]);

  const messageById = useMemo(() => {
    const map = new Map<string, Message>();
    roomMessages.forEach((m) => map.set(m.id, m));
    return map;
  }, [roomMessages]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [target.id, roomMessages.length]);

  const activeTypers = typingUsers[target.id] ?? [];

  const handleImagePick = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      showToast('Only images are supported (no video uploads).', 'error');
      return;
    }
    setImageFile(file);
    setImagePreview(URL.createObjectURL(file));
  };

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (sending) return;
    const cleanGif = gifUrl.trim();
    if (cleanGif && !isSafeMediaUrl(cleanGif)) {
      showToast('Please paste a valid https:// GIF link.', 'error');
      return;
    }
    if (!text.trim() && !imageFile && !cleanGif) return;

    setSending(true);
    try {
      await sendMessage({
        channelId: target.type === 'channel' ? target.id : null,
        threadId: target.type === 'dm' ? target.id : null,
        content: text,
        imageFile,
        gifUrl: cleanGif || null,
        replyToId: replyTo?.id ?? null,
      });
      setText('');
      setImageFile(null);
      setImagePreview(null);
      setGifUrl('');
      setGifInputOpen(false);
      setReplyTo(null);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to send message', 'error');
    } finally {
      setSending(false);
    }
  };

  const copyInviteCode = async () => {
    if (!server) return;
    try {
      await navigator.clipboard.writeText(server.invite_code);
      showToast(`Invite code ${server.invite_code} copied!`, 'success');
    } catch {
      showToast(`Invite code: ${server.invite_code}`, 'info');
    }
  };

  const title =
    target.type === 'channel'
      ? channel?.name ?? 'channel'
      : thread?.is_group
      ? thread.name ?? 'Group Chat'
      : otherParticipant?.display_name ?? 'Direct Message';

  const subtitle =
    target.type === 'channel'
      ? channel?.topic || server?.name || ''
      : thread?.is_group
      ? `${thread.participants.length} members`
      : otherParticipant
      ? `@${otherParticipant.username} · ${
          onlineUserIds.has(otherParticipant.id) ? 'Online now' : 'Away'
        }`
      : '';

  return (
    <div className="flex flex-col h-full bg-[var(--bg-canvas)]">
      {/* Header */}
      <header className="sticky top-0 z-20 flex items-center justify-between gap-3 px-4 py-3 bg-[var(--bg-glass)] backdrop-blur-md border-b border-[var(--border-hairline)]">
        <div className="flex items-center gap-3 min-w-0">
          {onBackMobile && (
            <button
              type="button"
              onClick={onBackMobile}
              aria-label="Back to list"
              className="md:hidden min-w-[40px] min-h-[40px] -ml-1 rounded-xl flex items-center justify-center text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] cursor-pointer"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
          )}

          {target.type === 'channel' ? (
            <div className="w-10 h-10 rounded-2xl bg-[var(--bg-elevated)] border border-[var(--border-hairline)] flex items-center justify-center text-[var(--vibe-accent)] shrink-0">
              <Hash className="w-5 h-5" />
            </div>
          ) : thread?.is_group ? (
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-violet-500/25 to-cyan-500/25 border border-[var(--border-hairline)] flex items-center justify-center text-[var(--text-primary)] shrink-0">
              <Users className="w-5 h-5" />
            </div>
          ) : (
            <button
              type="button"
              onClick={() => otherParticipant && onOpenProfile?.(otherParticipant.id)}
              className="cursor-pointer shrink-0"
            >
              <Avatar
                src={otherParticipant?.avatar_url}
                name={title}
                size="sm"
                isOnline={otherParticipant ? onlineUserIds.has(otherParticipant.id) : false}
                accentColor={otherParticipant?.accent_color}
              />
            </button>
          )}

          <div className="min-w-0">
            <h2 className="text-base font-bold text-[var(--text-primary)] truncate">{title}</h2>
            {subtitle && (
              <p className="text-xs text-[var(--text-muted)] truncate">{subtitle}</p>
            )}
          </div>
        </div>

        {server && (
          <button
            type="button"
            onClick={copyInviteCode}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-hairline)] text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Copy className="w-3.5 h-3.5" />
            <span className="font-mono-tabular">{server.invite_code}</span>
          </button>
        )}
      </header>

      {/* Message Feed */}
      <div className="flex-1 overflow-y-auto py-4 space-y-1">
        {hasMoreMessages && (
          <div className="flex justify-center pb-3">
            <button
              type="button"
              onClick={loadOlderMessages}
              className="px-4 py-1.5 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-hairline)] text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
            >
              Load older messages
            </button>
          </div>
        )}

        {roomMessages.length === 0 ? (
          <div className="h-full min-h-[260px] flex flex-col items-center justify-center text-center px-6">
            <div className="w-14 h-14 rounded-3xl bg-[var(--vibe-accent-soft)] flex items-center justify-center text-2xl mb-3">
              👋
            </div>
            <p className="text-base font-bold text-[var(--text-primary)]">
              It&apos;s quiet here… say hi 👋
            </p>
            <p className="text-sm text-[var(--text-muted)] mt-1 max-w-xs">
              Drop a message, share a compressed pic, or paste a GIF link to kick things off.
            </p>
            <div className="flex items-center gap-2 mt-4">
              {['hey everyone 👋', 'what’s the move today? ✨'].map((starter) => (
                <button
                  key={starter}
                  type="button"
                  onClick={() => setText(starter)}
                  className="px-3.5 py-2 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-xs font-medium text-[var(--text-primary)] hover:border-[var(--vibe-accent)] cursor-pointer"
                >
                  {starter}
                </button>
              ))}
            </div>
          </div>
        ) : (
          roomMessages.map((msg) => {
            const replyTarget = msg.reply_to_id ? messageById.get(msg.reply_to_id) ?? null : null;
            return (
              <MessageBubble
                key={msg.id}
                message={msg}
                author={profiles[msg.author_id]}
                replyToMessage={replyTarget}
                replyToAuthor={replyTarget ? profiles[replyTarget.author_id] : undefined}
                isOwn={me?.id === msg.author_id}
                isDm={target.type === 'dm'}
                onReply={(m) => setReplyTo(m)}
                onReport={(m) =>
                  setReportTarget({
                    userId: m.author_id,
                    messageId: m.id,
                    label: 'message',
                  })
                }
                onOpenProfile={onOpenProfile}
              />
            );
          })
        )}
        <div ref={bottomRef} />
      </div>

      {/* Typing Indicator */}
      {activeTypers.length > 0 && (
        <div className="px-5 py-1 text-xs text-[var(--text-muted)] flex items-center gap-1.5">
          <Sparkles className="w-3.5 h-3.5 text-[var(--vibe-accent)]" />
          <span>{activeTypers.join(', ')} typing...</span>
        </div>
      )}

      {/* Composer */}
      <div className="p-3 sm:p-4 border-t border-[var(--border-hairline)] bg-[var(--bg-glass)] backdrop-blur-md">
        {replyTo && (
          <div className="mb-2 flex items-center justify-between px-3 py-2 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-hairline)] text-xs">
            <span className="truncate text-[var(--text-secondary)]">
              Replying to{' '}
              <strong className="text-[var(--text-primary)]">
                {profiles[replyTo.author_id]?.display_name ?? 'friend'}
              </strong>
              : {replyTo.content || 'Media'}
            </span>
            <button
              type="button"
              onClick={() => setReplyTo(null)}
              aria-label="Cancel reply"
              className="p-1 text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {imagePreview && (
          <div className="mb-2 relative inline-block">
            <img
              src={imagePreview}
              alt="Upload preview"
              className="h-24 w-24 object-cover rounded-2xl border border-[var(--border-hairline)]"
            />
            <button
              type="button"
              onClick={() => {
                setImageFile(null);
                setImagePreview(null);
              }}
              aria-label="Remove image"
              className="absolute -top-2 -right-2 w-6 h-6 rounded-full bg-slate-900 text-white flex items-center justify-center shadow-md cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {gifInputOpen && (
          <div className="mb-2 flex items-center gap-2">
            <input
              type="url"
              value={gifUrl}
              onChange={(e) => setGifUrl(e.target.value)}
              placeholder="Paste a direct GIF image link (https://...gif)"
              className="flex-1 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-hairline)] px-3 py-2 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--vibe-accent)]"
            />
            <button
              type="button"
              onClick={() => {
                setGifUrl('');
                setGifInputOpen(false);
              }}
              className="p-2 rounded-xl text-[var(--text-muted)] hover:bg-[var(--bg-elevated)] cursor-pointer"
              aria-label="Close GIF input"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {emojiDrawerOpen && (
          <div className="mb-2 flex flex-wrap gap-1.5 p-2 rounded-2xl bg-[var(--bg-elevated)] border border-[var(--border-hairline)]">
            {[...QUICK_EMOJIS, '✌️', '🫶', '🍵', '🎧', '💿', '🛹', '🪩', '💬'].map((em) => (
              <button
                key={em}
                type="button"
                onClick={() => setText((prev) => prev + em)}
                className="w-9 h-9 rounded-xl hover:bg-[var(--bg-surface)] flex items-center justify-center text-lg cursor-pointer"
              >
                {em}
              </button>
            ))}
          </div>
        )}

        <form onSubmit={handleSend} className="flex items-center gap-2">
          <input
            ref={fileInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp,image/gif"
            onChange={handleImagePick}
            className="hidden"
          />

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            aria-label="Upload image"
            className="min-w-[44px] min-h-[44px] rounded-2xl bg-[var(--bg-elevated)] border border-[var(--border-hairline)] flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer shrink-0"
          >
            <ImagePlus className="w-5 h-5" />
          </button>

          <button
            type="button"
            onClick={() => setGifInputOpen((v) => !v)}
            aria-label="Attach GIF link"
            className={`min-w-[44px] min-h-[44px] rounded-2xl border flex items-center justify-center text-xs font-bold cursor-pointer shrink-0 ${
              gifInputOpen
                ? 'border-[var(--vibe-accent)] bg-[var(--vibe-accent-soft)] text-[var(--vibe-accent)]'
                : 'border-[var(--border-hairline)] bg-[var(--bg-elevated)] text-[var(--text-secondary)]'
            }`}
          >
            GIF
          </button>

          <div className="flex-1 relative flex items-center">
            <input
              type="text"
              value={text}
              onChange={(e) => {
                setText(e.target.value.slice(0, LIMITS.MESSAGE_MAX));
                sendTypingSignal(target.type, target.id);
              }}
              placeholder={`Message ${target.type === 'channel' ? `#${title}` : title}...`}
              className="w-full min-h-[44px] rounded-2xl bg-[var(--bg-elevated)] border border-[var(--border-hairline)] pl-4 pr-11 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--vibe-accent)]"
            />
            <button
              type="button"
              onClick={() => setEmojiDrawerOpen((v) => !v)}
              aria-label="Toggle emoji picker"
              className="absolute right-2 min-w-[36px] min-h-[36px] rounded-xl flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
            >
              <Smile className="w-5 h-5" />
            </button>
          </div>

          <button
            type="submit"
            disabled={sending || (!text.trim() && !imageFile && !gifUrl.trim())}
            aria-label="Send message"
            className="min-w-[44px] min-h-[44px] rounded-2xl flex items-center justify-center text-white disabled:opacity-40 cursor-pointer transition-transform active:scale-95 shrink-0"
            style={{ backgroundColor: 'var(--vibe-accent)' }}
          >
            <Send className="w-4 h-4" />
          </button>
        </form>
      </div>

      <ReportModal target={reportTarget} onClose={() => setReportTarget(null)} />
    </div>
  );
};
