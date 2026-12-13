import React, { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, Send, X } from 'lucide-react';
import { formatRelativeTime, isSafeMediaUrl } from '../lib/validation';
import { useVibe } from '../hooks/useVibeStore';
import { Avatar } from './Avatar';

interface StoryViewerModalProps {
  authorId: string | null;
  onClose: () => void;
  onReplySent?: () => void;
}

export const StoryViewerModal: React.FC<StoryViewerModalProps> = ({
  authorId,
  onClose,
  onReplySent,
}) => {
  const { stories, profiles, me, markStoryViewed, replyToStoryViaDm } = useVibe();
  const [index, setIndex] = useState(0);
  const [replyText, setReplyText] = useState('');
  const [sending, setSending] = useState(false);

  const authorStories = authorId ? stories.filter((s) => s.author_id === authorId) : [];
  const current = authorStories[index] ?? null;
  const author = authorId ? profiles[authorId] : null;

  useEffect(() => {
    setIndex(0);
  }, [authorId]);

  useEffect(() => {
    if (current && !current.viewed) {
      markStoryViewed(current.id);
    }
  }, [current, markStoryViewed]);

  if (!authorId || !current || !author) return null;

  const isMine = me?.id === author.id;

  const handlePrev = () => {
    if (index > 0) setIndex((i) => i - 1);
  };

  const handleNext = () => {
    if (index < authorStories.length - 1) {
      setIndex((i) => i + 1);
    } else {
      onClose();
    }
  };

  const handleReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!replyText.trim() || sending) return;
    setSending(true);
    try {
      await replyToStoryViaDm(author.id, current.text_content ?? '', replyText);
      setReplyText('');
      onClose();
      onReplySent?.();
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 backdrop-blur-md p-0 sm:p-4">
      <div className="relative w-full h-full sm:h-[85vh] sm:max-w-[420px] sm:rounded-3xl overflow-hidden bg-slate-950 shadow-2xl flex flex-col">
        {/* Progress bars */}
        <div className="absolute top-3 left-3 right-3 z-20 flex items-center gap-1.5">
          {authorStories.map((st, idx) => (
            <div key={st.id} className="h-1 flex-1 rounded-full bg-white/25 overflow-hidden">
              <div
                className={`h-full rounded-full bg-white transition-all duration-300 ${
                  idx <= index ? 'w-full' : 'w-0'
                }`}
              />
            </div>
          ))}
        </div>

        {/* Header */}
        <div className="absolute top-7 left-3 right-3 z-20 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <Avatar src={author.avatar_url} name={author.display_name} size="sm" />
            <div>
              <p className="text-sm font-semibold text-white leading-tight">{author.display_name}</p>
              <p className="text-xs text-white/75">{formatRelativeTime(current.created_at)}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close story"
            className="min-w-[44px] min-h-[44px] rounded-full bg-black/35 text-white flex items-center justify-center hover:bg-black/55 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Story Canvas */}
        <div
          className={`relative flex-1 flex items-center justify-center bg-gradient-to-br ${current.bg_gradient}`}
        >
          {isSafeMediaUrl(current.media_url) && (
            <img
              src={current.media_url!}
              alt={current.text_content ?? `${author.display_name}'s story`}
              referrerPolicy="no-referrer"
              className="absolute inset-0 w-full h-full object-cover"
            />
          )}

          {/* Scrim for contrast */}
          <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/15 to-black/45 pointer-events-none" />

          {current.text_content && (
            <div className="relative z-10 px-7 text-center">
              <p className="text-xl font-bold text-white leading-snug drop-shadow-md">
                {current.text_content}
              </p>
            </div>
          )}

          {/* Tap zones */}
          <button
            type="button"
            onClick={handlePrev}
            aria-label="Previous story"
            className="absolute inset-y-16 left-0 w-1/3 z-10 flex items-center justify-start pl-2 opacity-0 hover:opacity-100 transition cursor-pointer"
          >
            {index > 0 && (
              <span className="w-9 h-9 rounded-full bg-black/40 text-white flex items-center justify-center">
                <ChevronLeft className="w-5 h-5" />
              </span>
            )}
          </button>
          <button
            type="button"
            onClick={handleNext}
            aria-label="Next story"
            className="absolute inset-y-16 right-0 w-1/3 z-10 flex items-center justify-end pr-2 opacity-0 hover:opacity-100 transition cursor-pointer"
          >
            <span className="w-9 h-9 rounded-full bg-black/40 text-white flex items-center justify-center">
              <ChevronRight className="w-5 h-5" />
            </span>
          </button>
        </div>

        {/* Bottom DM reply */}
        {!isMine && (
          <form
            onSubmit={handleReply}
            className="relative z-20 p-3 bg-black/65 backdrop-blur-md flex items-center gap-2 pb-safe"
          >
            <input
              type="text"
              value={replyText}
              onChange={(e) => setReplyText(e.target.value)}
              placeholder={`Reply to ${author.display_name.split(' ')[0]}...`}
              className="flex-1 min-h-[44px] rounded-2xl bg-white/15 px-4 text-sm text-white placeholder:text-white/65 border border-white/15 focus:outline-none focus:border-white/40"
            />
            <button
              type="submit"
              disabled={!replyText.trim() || sending}
              aria-label="Send story reply"
              className="min-w-[44px] min-h-[44px] rounded-2xl flex items-center justify-center text-white disabled:opacity-40 cursor-pointer"
              style={{ backgroundColor: 'var(--vibe-accent)' }}
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        )}
      </div>
    </div>
  );
};
