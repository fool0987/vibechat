import React, { useState } from 'react';
import { Clock, Plus, Sparkles } from 'lucide-react';
import { formatRelativeTime, isSafeMediaUrl } from '../lib/validation';
import { useVibe } from '../hooks/useVibeStore';
import { Avatar } from '../components/Avatar';
import { CreateStoryModal } from '../components/CreateStoryModal';
import { StoryViewerModal } from '../components/StoryViewerModal';

export const StoriesPage: React.FC = () => {
  const { stories, profiles } = useVibe();
  const [viewerAuthorId, setViewerAuthorId] = useState<string | null>(null);
  const [createOpen, setCreateOpen] = useState(false);

  return (
    <div className="h-full overflow-y-auto p-4 sm:p-6 space-y-6">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-[var(--text-primary)]">
            24h Stories
          </h1>
          <p className="text-xs sm:text-sm text-[var(--text-muted)] mt-0.5">
            Snapshot moments from your friends · automatically vanish after 24 hours
          </p>
        </div>
        <button
          type="button"
          onClick={() => setCreateOpen(true)}
          className="inline-flex items-center gap-2 rounded-2xl px-4 py-2.5 text-sm font-semibold text-white cursor-pointer whitespace-nowrap shrink-0 transition active:scale-95"
          style={{ backgroundColor: 'var(--vibe-accent)' }}
        >
          <Plus className="w-4 h-4" />
          <span>Post Story</span>
        </button>
      </div>

      {stories.length === 0 ? (
        <div className="rounded-3xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] p-10 text-center space-y-3">
          <div className="w-14 h-14 rounded-3xl bg-[var(--vibe-accent-soft)] flex items-center justify-center text-[var(--vibe-accent)] mx-auto">
            <Sparkles className="w-7 h-7" />
          </div>
          <h2 className="text-base font-bold text-[var(--text-primary)]">No stories right now</h2>
          <p className="text-sm text-[var(--text-muted)] max-w-sm mx-auto">
            Be the first in your circle to drop a quick photo or thought for the next 24 hours.
          </p>
          <button
            type="button"
            onClick={() => setCreateOpen(true)}
            className="inline-flex items-center gap-2 rounded-2xl px-5 py-2.5 text-sm font-semibold text-white cursor-pointer"
            style={{ backgroundColor: 'var(--vibe-accent)' }}
          >
            Share your vibe ✨
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
          {stories.map((story) => {
            const author = profiles[story.author_id];
            if (!author) return null;
            const hasPhoto = isSafeMediaUrl(story.media_url);

            return (
              <button
                key={story.id}
                type="button"
                onClick={() => setViewerAuthorId(author.id)}
                className={`group relative aspect-[9/14] rounded-3xl overflow-hidden text-left border transition-transform hover:-translate-y-0.5 cursor-pointer bg-gradient-to-br ${story.bg_gradient} ${
                  story.viewed
                    ? 'border-[var(--border-hairline)]'
                    : 'border-[var(--vibe-accent)] ring-2 ring-[var(--vibe-accent)]/35'
                }`}
              >
                {hasPhoto && (
                  <img
                    src={story.media_url!}
                    alt={story.text_content ?? author.display_name}
                    referrerPolicy="no-referrer"
                    className="absolute inset-0 w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                  />
                )}

                <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-black/45" />

                <div className="relative z-10 h-full flex flex-col justify-between p-3.5">
                  <div className="flex items-center gap-2">
                    <Avatar
                      src={author.avatar_url}
                      name={author.display_name}
                      size="sm"
                      storyRing={story.viewed ? 'viewed' : 'unviewed'}
                      accentColor={author.accent_color}
                    />
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-white truncate">{author.display_name}</p>
                      <p className="text-[11px] text-white/75 flex items-center gap-1">
                        <Clock className="w-3 h-3" />
                        <span>{formatRelativeTime(story.created_at)}</span>
                      </p>
                    </div>
                  </div>

                  {story.text_content && (
                    <p className="text-sm font-semibold text-white leading-snug line-clamp-4 drop-shadow">
                      {story.text_content}
                    </p>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      )}

      <StoryViewerModal authorId={viewerAuthorId} onClose={() => setViewerAuthorId(null)} />
      <CreateStoryModal open={createOpen} onClose={() => setCreateOpen(false)} />
    </div>
  );
};
