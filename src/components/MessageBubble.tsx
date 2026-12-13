import React, { useState } from 'react';
import { Ban, Check, CheckCheck, CornerUpLeft, Flag, ImageOff, Pencil, SmilePlus, Trash2, X } from 'lucide-react';
import { QUICK_EMOJIS } from '../lib/demoData';
import { formatTimeClock, isSafeMediaUrl } from '../lib/validation';
import { useVibe } from '../hooks/useVibeStore';
import type { Message, Profile } from '../types';
import { Avatar } from './Avatar';

interface MessageBubbleProps {
  message: Message;
  author?: Profile;
  replyToMessage?: Message | null;
  replyToAuthor?: Profile;
  isOwn: boolean;
  isDm: boolean;
  onReply: (msg: Message) => void;
  onReport: (msg: Message) => void;
  onOpenProfile?: (userId: string) => void;
}

export const MessageBubble: React.FC<MessageBubbleProps> = ({
  message,
  author,
  replyToMessage,
  replyToAuthor,
  isOwn,
  isDm,
  onReply,
  onReport,
  onOpenProfile,
}) => {
  const { me, toggleReaction, editMessage, deleteMessage, blockUser } = useVibe();
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(message.content);
  const [mediaFailed, setMediaFailed] = useState(false);

  const authorName = author?.display_name ?? 'Friend';
  const mentionsMe = me ? message.content.toLowerCase().includes(`@${me.username.toLowerCase()}`) : false;

  // Group reactions by emoji
  const reactionCounts = new Map<string, { count: number; mine: boolean }>();
  message.reactions.forEach((r) => {
    const entry = reactionCounts.get(r.emoji) ?? { count: 0, mine: false };
    entry.count += 1;
    if (me && r.user_id === me.id) entry.mine = true;
    reactionCounts.set(r.emoji, entry);
  });

  const renderPlainTextWithMentions = (text: string) => {
    const parts = text.split(/(@[a-z0-9_]+)/gi);
    return parts.map((part, idx) => {
      if (part.startsWith('@') && part.length > 1) {
        const isMeTag = me && part.slice(1).toLowerCase() === me.username.toLowerCase();
        return (
          <span
            key={idx}
            className={`font-semibold rounded px-1 py-0.5 ${
              isMeTag
                ? 'bg-[var(--vibe-accent)] text-white'
                : isOwn
                ? 'bg-white/20 text-white'
                : 'bg-[var(--vibe-accent-soft)] text-[var(--vibe-accent)]'
            }`}
          >
            {part}
          </span>
        );
      }
      return <React.Fragment key={idx}>{part}</React.Fragment>;
    });
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft.trim()) return;
    await editMessage(message.id, draft);
    setEditing(false);
  };

  const mediaUrl = message.image_url || message.gif_url;
  const hasSafeMedia = !mediaFailed && isSafeMediaUrl(mediaUrl);

  return (
    <div
      className={`group flex gap-2.5 px-3 sm:px-5 py-1.5 transition-colors ${
        isOwn ? 'flex-row-reverse' : 'flex-row'
      } ${mentionsMe ? 'bg-[var(--vibe-accent-soft)]' : ''}`}
    >
      {!isOwn && (
        <button
          type="button"
          onClick={() => author && onOpenProfile?.(author.id)}
          className="self-end mb-1 cursor-pointer shrink-0"
          aria-label={`View ${authorName}'s profile`}
        >
          <Avatar
            src={author?.avatar_url}
            name={authorName}
            size="sm"
            accentColor={author?.accent_color}
          />
        </button>
      )}

      <div className={`flex flex-col max-w-[78%] sm:max-w-[66%] ${isOwn ? 'items-end' : 'items-start'}`}>
        {/* Author & timestamp line */}
        <div className={`flex items-center gap-1.5 mb-1 px-1 text-[11px] text-[var(--text-muted)] ${isOwn ? 'flex-row-reverse' : ''}`}>
          {!isOwn && (
            <button
              type="button"
              onClick={() => author && onOpenProfile?.(author.id)}
              className="font-semibold text-[var(--text-secondary)] hover:underline cursor-pointer"
            >
              {authorName}
            </button>
          )}
          <span className="font-mono-tabular">{formatTimeClock(message.created_at)}</span>
          {message.edited_at && <span>· edited</span>}
        </div>

        {/* Reply reference */}
        {replyToMessage && (
          <div className="mb-1 px-3 py-1.5 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-hairline)] text-xs text-[var(--text-secondary)] max-w-full truncate">
            <span className="font-semibold text-[var(--text-primary)]">
              {replyToAuthor?.display_name ?? 'Someone'}:{' '}
            </span>
            <span>{replyToMessage.content || '📷 Media'}</span>
          </div>
        )}

        {/* Bubble */}
        <div
          className={`relative rounded-2xl px-3.5 py-2.5 text-[15px] leading-relaxed break-words ${
            isOwn
              ? 'text-white rounded-br-md'
              : 'bg-[var(--bg-surface)] text-[var(--text-primary)] border border-[var(--border-hairline)] rounded-bl-md'
          }`}
          style={
            isOwn
              ? {
                  background: 'linear-gradient(135deg, var(--vibe-accent), #ec4899)',
                }
              : undefined
          }
        >
          {editing ? (
            <form onSubmit={handleSaveEdit} className="space-y-2 min-w-[200px]">
              <input
                type="text"
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                autoFocus
                className="w-full rounded-xl bg-black/25 px-3 py-1.5 text-sm text-white placeholder:text-white/60 focus:outline-none"
              />
              <div className="flex items-center justify-end gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    setEditing(false);
                    setDraft(message.content);
                  }}
                  className="p-1.5 rounded-lg bg-black/25 hover:bg-black/40 cursor-pointer"
                  aria-label="Cancel edit"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
                <button
                  type="submit"
                  className="p-1.5 rounded-lg bg-white/25 hover:bg-white/35 cursor-pointer"
                  aria-label="Save edit"
                >
                  <Check className="w-3.5 h-3.5" />
                </button>
              </div>
            </form>
          ) : (
            <>
              {mediaUrl && (
                <div className="mb-2 rounded-xl overflow-hidden bg-black/20">
                  {hasSafeMedia ? (
                    <img
                      src={mediaUrl}
                      alt="Chat attachment"
                      referrerPolicy="no-referrer"
                      onError={() => setMediaFailed(true)}
                      className="max-h-72 w-full object-cover rounded-xl"
                    />
                  ) : (
                    <div className="flex items-center gap-2 p-4 text-xs opacity-80">
                      <ImageOff className="w-4 h-4" />
                      <span>Media unavailable</span>
                    </div>
                  )}
                </div>
              )}

              {message.content && (
                <p className="whitespace-pre-wrap">{renderPlainTextWithMentions(message.content)}</p>
              )}
            </>
          )}
        </div>

        {/* Reactions Row */}
        {reactionCounts.size > 0 && (
          <div className={`flex flex-wrap items-center gap-1 mt-1 ${isOwn ? 'justify-end' : 'justify-start'}`}>
            {Array.from(reactionCounts.entries()).map(([emoji, info]) => (
              <button
                key={emoji}
                type="button"
                onClick={() => toggleReaction(message.id, emoji)}
                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-xs border transition cursor-pointer ${
                  info.mine
                    ? 'border-[var(--vibe-accent)] bg-[var(--vibe-accent-soft)] text-[var(--text-primary)]'
                    : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-secondary)]'
                }`}
              >
                <span>{emoji}</span>
                <span className="font-mono-tabular text-[11px]">{info.count}</span>
              </button>
            ))}
          </div>
        )}

        {/* Action Toolbar + DM Read Receipt */}
        <div
          className={`flex items-center gap-1 mt-1 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 focus-within:opacity-100 transition-opacity ${
            isOwn ? 'flex-row-reverse' : ''
          }`}
        >
          <div className="relative">
            <button
              type="button"
              onClick={() => setShowEmojiPicker((v) => !v)}
              aria-label="React to message"
              className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] cursor-pointer"
            >
              <SmilePlus className="w-3.5 h-3.5" />
            </button>

            {showEmojiPicker && (
              <div
                className={`absolute bottom-8 z-30 flex items-center gap-1 p-1.5 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] shadow-xl ${
                  isOwn ? 'right-0' : 'left-0'
                }`}
              >
                {QUICK_EMOJIS.map((em) => (
                  <button
                    key={em}
                    type="button"
                    onClick={() => {
                      toggleReaction(message.id, em);
                      setShowEmojiPicker(false);
                    }}
                    className="w-8 h-8 rounded-xl hover:bg-[var(--bg-elevated)] flex items-center justify-center text-base cursor-pointer transition-transform hover:scale-110"
                  >
                    {em}
                  </button>
                ))}
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={() => onReply(message)}
            aria-label="Reply to message"
            className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] cursor-pointer"
          >
            <CornerUpLeft className="w-3.5 h-3.5" />
          </button>

          {isOwn ? (
            <>
              <button
                type="button"
                onClick={() => {
                  setDraft(message.content);
                  setEditing(true);
                }}
                aria-label="Edit message"
                className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] cursor-pointer"
              >
                <Pencil className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => deleteMessage(message.id)}
                aria-label="Delete message"
                className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-rose-400 hover:bg-[var(--bg-elevated)] cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={() => onReport(message)}
                aria-label="Report message"
                className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-amber-400 hover:bg-[var(--bg-elevated)] cursor-pointer"
              >
                <Flag className="w-3.5 h-3.5" />
              </button>
              {author && (
                <button
                  type="button"
                  onClick={() => blockUser(author.id)}
                  aria-label={`Block ${author.display_name}`}
                  className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-rose-400 hover:bg-[var(--bg-elevated)] cursor-pointer"
                >
                  <Ban className="w-3.5 h-3.5" />
                </button>
              )}
            </>
          )}

          {isOwn && isDm && (
            <span className="inline-flex items-center gap-0.5 text-[11px] text-[var(--text-muted)] px-1">
              {(message.read_by_ids?.length ?? 1) > 1 ? (
                <>
                  <CheckCheck className="w-3.5 h-3.5 text-cyan-400" />
                  <span>Seen</span>
                </>
              ) : (
                <>
                  <Check className="w-3.5 h-3.5" />
                  <span>Sent</span>
                </>
              )}
            </span>
          )}
        </div>
      </div>
    </div>
  );
};
