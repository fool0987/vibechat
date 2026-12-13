export type ThemeMode = 'dark' | 'light' | 'neon';

export type FriendshipStatus = 'pending' | 'accepted' | 'blocked';

export interface Profile {
  id: string;
  username: string;
  display_name: string;
  avatar_url: string | null;
  bio: string;
  accent_color: string;
  theme: ThemeMode;
  created_at: string;
  is_online?: boolean;
}

export interface Friendship {
  id: string;
  requester_id: string;
  addressee_id: string;
  status: FriendshipStatus;
  created_at: string;
  other_profile?: Profile;
}

export interface Server {
  id: string;
  name: string;
  icon_emoji: string;
  description: string;
  invite_code: string;
  owner_id: string;
  created_at: string;
  member_count?: number;
}

export interface Channel {
  id: string;
  server_id: string;
  name: string;
  topic: string;
  position: number;
  unread_count?: number;
}

export interface DmThread {
  id: string;
  is_group: boolean;
  name: string | null;
  last_message_at: string;
  participants: Profile[];
  last_message_preview?: string;
  unread_count?: number;
}

export interface MessageReaction {
  message_id: string;
  user_id: string;
  emoji: string;
}

export interface Message {
  id: string;
  channel_id: string | null;
  thread_id: string | null;
  author_id: string;
  author?: Profile;
  content: string;
  image_url: string | null;
  gif_url: string | null;
  reply_to_id: string | null;
  reply_to?: Message | null;
  edited_at: string | null;
  created_at: string;
  reactions: MessageReaction[];
  read_by_ids?: string[];
}

export interface Story {
  id: string;
  author_id: string;
  author?: Profile;
  media_url: string | null;
  text_content: string | null;
  bg_gradient: string;
  created_at: string;
  expires_at: string;
  viewed?: boolean;
}

export interface ProfilePost {
  id: string;
  author_id: string;
  image_url: string;
  caption: string;
  created_at: string;
}

export interface ReportPayload {
  target_user_id: string | null;
  message_id: string | null;
  reason: string;
}
