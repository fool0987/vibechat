import React from 'react';
import { Plus } from 'lucide-react';
import { useVibe } from '../hooks/useVibeStore';
import type { Profile, Story } from '../types';
import { Avatar } from './Avatar';

interface StoryRingProps {
  onOpenStory: (authorId: string) => void;
  onCreateStory: () => void;
}

export const StoryRing: React.FC<StoryRingProps> = ({ onOpenStory, onCreateStory }) => {
  const { me, profiles, stories } = useVibe();

  // Group active stories by author
  const grouped = new Map<string, { author: Profile; stories: Story[]; hasUnviewed: boolean }>();
  stories.forEach((s) => {
    const author = profiles[s.author_id];
    if (!author) return;
    const entry = grouped.get(s.author_id) ?? { author, stories: [], hasUnviewed: false };
    entry.stories.push(s);
    if (!s.viewed) entry.hasUnviewed = true;
    grouped.set(s.author_id, entry);
  });

  const myStories = me ? grouped.get(me.id) : undefined;
  const friendEntries = Array.from(grouped.values()).filter((e) => e.author.id !== me?.id);

  return (
    <div className="flex items-center gap-3.5 overflow-x-auto px-4 py-3 border-b border-[var(--border-hairline)] no-scrollbar">
      {/* Self Story / Add Story */}
      {me && (
        <div className="flex flex-col items-center gap-1.5 shrink-0">
          <div className="relative">
            <button
              type="button"
              onClick={() => (myStories ? onOpenStory(me.id) : onCreateStory())}
              className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-full focus-visible:outline-2 focus-visible:outline-[var(--vibe-accent)] cursor-pointer transition-transform active:scale-95"
              aria-label={myStories ? 'View your story' : 'Add a story'}
            >
              <Avatar
                src={me.avatar_url}
                name={me.display_name}
                size="lg"
                accentColor={me.accent_color}
                storyRing={myStories ? (myStories.hasUnviewed ? 'unviewed' : 'viewed') : 'none'}
              />
            </button>
            <button
              type="button"
              onClick={onCreateStory}
              aria-label="Create new story"
              className="absolute -bottom-0.5 -right-0.5 w-6 h-6 rounded-full flex items-center justify-center text-white border-2 border-[var(--bg-canvas)] shadow-md cursor-pointer transition-transform hover:scale-105"
              style={{ backgroundColor: 'var(--vibe-accent)' }}
            >
              <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
            </button>
          </div>
          <span className="text-[11px] font-medium text-[var(--text-secondary)] max-w-[64px] truncate">
            Your vibe
          </span>
        </div>
      )}

      {/* Friends Stories */}
      {friendEntries.map(({ author, hasUnviewed }) => (
        <button
          key={author.id}
          type="button"
          onClick={() => onOpenStory(author.id)}
          className="flex flex-col items-center gap-1.5 shrink-0 min-w-[44px] min-h-[44px] cursor-pointer transition-transform active:scale-95 focus-visible:outline-2 focus-visible:outline-[var(--vibe-accent)] rounded-xl"
        >
          <Avatar
            src={author.avatar_url}
            name={author.display_name}
            size="lg"
            accentColor={author.accent_color}
            storyRing={hasUnviewed ? 'unviewed' : 'viewed'}
          />
          <span className="text-[11px] font-medium text-[var(--text-primary)] max-w-[66px] truncate">
            {author.display_name.split(' ')[0]}
          </span>
        </button>
      ))}

      {friendEntries.length === 0 && (
        <button
          type="button"
          onClick={onCreateStory}
          className="text-xs text-[var(--text-muted)] hover:text-[var(--text-primary)] px-3 py-2 rounded-2xl border border-dashed border-[var(--border-hairline)] transition cursor-pointer whitespace-nowrap"
        >
          Drop a 24h story for friends ✨
        </button>
      )}
    </div>
  );
};
