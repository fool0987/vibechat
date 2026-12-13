import React, { useState } from 'react';
import { useNavigate } from 'react-router';
import { MessageCircle } from 'lucide-react';
import { useVibe } from '../hooks/useVibeStore';
import { ChannelList } from '../components/ChannelList';
import { ChatRoom } from '../components/ChatRoom';
import { CreateStoryModal } from '../components/CreateStoryModal';
import { StoryRing } from '../components/StoryRing';
import { StoryViewerModal } from '../components/StoryViewerModal';

export const ChatsPage: React.FC = () => {
  const navigate = useNavigate();
  const { activeTarget, setActiveTarget, threads } = useVibe();
  const [mobileRoomOpen, setMobileRoomOpen] = useState(false);
  const [storyAuthorId, setStoryAuthorId] = useState<string | null>(null);
  const [createStoryOpen, setCreateStoryOpen] = useState(false);

  const dmTarget =
    activeTarget?.type === 'dm'
      ? activeTarget
      : threads[0]
      ? { type: 'dm' as const, id: threads[0].id }
      : null;

  const handleSelectTarget = (target: { type: 'channel' | 'dm'; id: string }) => {
    setActiveTarget(target);
    setMobileRoomOpen(true);
  };

  return (
    <div className="flex flex-col h-full">
      {/* Stories Ring Row (hidden on mobile when inside an active chat) */}
      <div className={mobileRoomOpen ? 'hidden md:block' : 'block'}>
        <StoryRing
          onOpenStory={(authorId) => setStoryAuthorId(authorId)}
          onCreateStory={() => setCreateStoryOpen(true)}
        />
      </div>

      {/* Main Split View */}
      <div className="flex-1 min-h-0 grid grid-cols-1 md:grid-cols-[290px_1fr]">
        <div
          className={`min-h-0 border-r border-[var(--border-hairline)] ${
            mobileRoomOpen ? 'hidden md:block' : 'block'
          }`}
        >
          <ChannelList
            mode="chats"
            selectedServerId={null}
            onSelectServer={() => {}}
            onSelectTarget={handleSelectTarget}
          />
        </div>

        <div className={`min-h-0 ${mobileRoomOpen ? 'block' : 'hidden md:block'}`}>
          {dmTarget ? (
            <ChatRoom
              target={dmTarget}
              onBackMobile={() => setMobileRoomOpen(false)}
              onOpenProfile={(uid) => navigate(`/profile/${uid}`)}
            />
          ) : (
            <div className="h-full flex flex-col items-center justify-center p-6 text-center">
              <div className="w-14 h-14 rounded-3xl bg-[var(--vibe-accent-soft)] flex items-center justify-center text-[var(--vibe-accent)] mb-3">
                <MessageCircle className="w-7 h-7" />
              </div>
              <p className="text-base font-bold text-[var(--text-primary)]">
                It&apos;s quiet here… say hi 👋
              </p>
              <p className="text-sm text-[var(--text-muted)] mt-1 max-w-xs">
                Pick a friend from your chats or start a new group chat.
              </p>
            </div>
          )}
        </div>
      </div>

      <StoryViewerModal
        authorId={storyAuthorId}
        onClose={() => setStoryAuthorId(null)}
        onReplySent={() => setMobileRoomOpen(true)}
      />
      <CreateStoryModal open={createStoryOpen} onClose={() => setCreateStoryOpen(false)} />
    </div>
  );
};
