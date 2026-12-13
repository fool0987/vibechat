import React, { useState } from 'react';
import { useNavigate } from 'react-router';
import { Hash } from 'lucide-react';
import { useVibe } from '../hooks/useVibeStore';
import { ChannelList } from '../components/ChannelList';
import { ChatRoom } from '../components/ChatRoom';

export const ServersPage: React.FC = () => {
  const navigate = useNavigate();
  const { servers, channels, activeTarget, setActiveTarget } = useVibe();
  const [selectedServerId, setSelectedServerId] = useState<string | null>(servers[0]?.id ?? null);
  const [mobileRoomOpen, setMobileRoomOpen] = useState(false);

  const activeServerId = selectedServerId ?? servers[0]?.id ?? null;
  const fallbackChannel = channels.find((c) => c.server_id === activeServerId) ?? channels[0] ?? null;

  const channelTarget =
    activeTarget?.type === 'channel'
      ? activeTarget
      : fallbackChannel
      ? { type: 'channel' as const, id: fallbackChannel.id }
      : null;

  const handleSelectServer = (srvId: string) => {
    setSelectedServerId(srvId);
    const firstCh = channels.find((c) => c.server_id === srvId);
    if (firstCh) {
      setActiveTarget({ type: 'channel', id: firstCh.id });
    }
  };

  const handleSelectTarget = (target: { type: 'channel' | 'dm'; id: string }) => {
    setActiveTarget(target);
    setMobileRoomOpen(true);
  };

  return (
    <div className="h-full grid grid-cols-1 md:grid-cols-[290px_1fr]">
      <div
        className={`min-h-0 border-r border-[var(--border-hairline)] ${
          mobileRoomOpen ? 'hidden md:block' : 'block'
        }`}
      >
        <ChannelList
          mode="servers"
          selectedServerId={activeServerId}
          onSelectServer={handleSelectServer}
          onSelectTarget={handleSelectTarget}
        />
      </div>

      <div className={`min-h-0 ${mobileRoomOpen ? 'block' : 'hidden md:block'}`}>
        {channelTarget ? (
          <ChatRoom
            target={channelTarget}
            onBackMobile={() => setMobileRoomOpen(false)}
            onOpenProfile={(uid) => navigate(`/profile/${uid}`)}
          />
        ) : (
          <div className="h-full flex flex-col items-center justify-center p-6 text-center">
            <div className="w-14 h-14 rounded-3xl bg-[var(--vibe-accent-soft)] flex items-center justify-center text-[var(--vibe-accent)] mb-3">
              <Hash className="w-7 h-7" />
            </div>
            <p className="text-base font-bold text-[var(--text-primary)]">
              Create or join a Hangout ✨
            </p>
            <p className="text-sm text-[var(--text-muted)] mt-1 max-w-xs">
              Hangouts are private servers for your friend group with #general, #memes, and more.
            </p>
          </div>
        )}
      </div>
    </div>
  );
};
