import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  DEMO_CHANNELS,
  DEMO_FRIENDSHIPS,
  DEMO_ME_ID,
  DEMO_MESSAGES,
  DEMO_POSTS,
  DEMO_PROFILES,
  DEMO_SERVERS,
  DEMO_STORIES,
  DEMO_THREADS,
  STORY_GRADIENTS,
} from '../lib/demoData';
import { compressImageForUpload } from '../lib/imageCompression';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import { LIMITS, normalizeChannelName, normalizeUsername, sanitizePlainText } from '../lib/validation';
import { useApplyTheme } from './useTheme';
import type {
  Channel,
  DmThread,
  Friendship,
  Message,
  Profile,
  ProfilePost,
  ReportPayload,
  Server,
  Story,
  ThemeMode,
} from '../types';

export type AuthModeState = 'loading' | 'signed_out' | 'needs_onboarding' | 'ready';

interface SendMessageInput {
  channelId?: string | null;
  threadId?: string | null;
  content: string;
  imageFile?: File | null;
  gifUrl?: string | null;
  replyToId?: string | null;
}

interface CreateStoryInput {
  textContent?: string;
  imageFile?: File | null;
  bgGradient?: string;
}

interface OnboardingInput {
  username: string;
  displayName: string;
  bio: string;
  avatarFile?: File | null;
}

interface VibeContextValue {
  mode: 'demo' | 'supabase';
  authState: AuthModeState;
  me: Profile | null;
  profiles: Record<string, Profile>;
  friendships: Friendship[];
  servers: Server[];
  channels: Channel[];
  threads: DmThread[];
  messages: Message[];
  hasMoreMessages: boolean;
  stories: Story[];
  posts: ProfilePost[];
  onlineUserIds: Set<string>;
  typingUsers: Record<string, string[]>; // targetId -> usernames
  activeTarget: { type: 'channel' | 'dm'; id: string } | null;
  toast: { id: number; text: string; kind: 'info' | 'error' | 'success' } | null;
  showToast: (text: string, kind?: 'info' | 'error' | 'success') => void;
  setActiveTarget: (target: { type: 'channel' | 'dm'; id: string } | null) => void;
  loadOlderMessages: () => Promise<void>;
  sendTypingSignal: (targetType: 'channel' | 'dm', targetId: string) => void;
  enterDemoMode: () => void;
  signInWithEmail: (email: string, password: string, isSignUp: boolean) => Promise<void>;
  signInWithGoogle: () => Promise<void>;
  signOut: () => Promise<void>;
  completeOnboarding: (input: OnboardingInput) => Promise<void>;
  updateProfile: (patch: Partial<Pick<Profile, 'display_name' | 'bio' | 'theme' | 'accent_color'>>, avatarFile?: File | null) => Promise<void>;
  sendMessage: (input: SendMessageInput) => Promise<void>;
  editMessage: (messageId: string, newContent: string) => Promise<void>;
  deleteMessage: (messageId: string) => Promise<void>;
  toggleReaction: (messageId: string, emoji: string) => Promise<void>;
  createServer: (name: string, emoji: string, description: string) => Promise<Server | null>;
  joinServerByCode: (code: string) => Promise<void>;
  createChannel: (serverId: string, name: string, topic: string) => Promise<void>;
  createOrOpenDm: (friendId: string) => Promise<string | null>;
  createGroupChat: (name: string, friendIds: string[]) => Promise<string | null>;
  sendFriendRequest: (username: string) => Promise<void>;
  respondFriendRequest: (friendshipId: string, action: 'accepted' | 'declined' | 'blocked') => Promise<void>;
  blockUser: (targetUserId: string) => Promise<void>;
  unblockUser: (friendshipId: string) => Promise<void>;
  createStory: (input: CreateStoryInput) => Promise<void>;
  markStoryViewed: (storyId: string) => void;
  replyToStoryViaDm: (authorId: string, storySnippet: string, replyText: string) => Promise<void>;
  createProfilePost: (imageFile: File, caption: string) => Promise<void>;
  submitReport: (payload: ReportPayload) => Promise<void>;
  deleteMyAccount: () => Promise<void>;
}

const VibeContext = createContext<VibeContextValue | null>(null);

const DEMO_STORAGE_KEY = 'vibe_demo_state_v1';
const PAGE_SIZE = 30;

export const VibeProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [mode, setMode] = useState<'demo' | 'supabase'>(isSupabaseConfigured ? 'supabase' : 'demo');
  const [authState, setAuthState] = useState<AuthModeState>(isSupabaseConfigured ? 'loading' : 'ready');

  const [meId, setMeId] = useState<string>(DEMO_ME_ID);
  const [profiles, setProfiles] = useState<Record<string, Profile>>(DEMO_PROFILES);
  const [friendships, setFriendships] = useState<Friendship[]>(DEMO_FRIENDSHIPS);
  const [servers, setServers] = useState<Server[]>(DEMO_SERVERS);
  const [channels, setChannels] = useState<Channel[]>(DEMO_CHANNELS);
  const [threads, setThreads] = useState<DmThread[]>(DEMO_THREADS);
  const [messages, setMessages] = useState<Message[]>(DEMO_MESSAGES);
  const [hasMoreMessages, setHasMoreMessages] = useState(false);
  const [stories, setStories] = useState<Story[]>(DEMO_STORIES);
  const [posts, setPosts] = useState<ProfilePost[]>(DEMO_POSTS);

  const [onlineUserIds, setOnlineUserIds] = useState<Set<string>>(
    () => new Set([DEMO_ME_ID, '00000000-0000-4000-8000-000000000002', '00000000-0000-4000-8000-000000000003', '00000000-0000-4000-8000-000000000005'])
  );
  const [typingUsers, setTypingUsers] = useState<Record<string, string[]>>({});
  const [activeTarget, setActiveTargetState] = useState<{ type: 'channel' | 'dm'; id: string } | null>({
    type: 'dm',
    id: 'dm-1',
  });
  const [toast, setToast] = useState<{ id: number; text: string; kind: 'info' | 'error' | 'success' } | null>(null);
  const typingTimersRef = useRef<Record<string, number>>({});
  const presenceChannelRef = useRef<ReturnType<NonNullable<typeof supabase>['channel']> | null>(null);

  const me = profiles[meId] ?? null;

  useApplyTheme(me?.theme ?? 'dark', me?.accent_color ?? '#a855f7');

  const showToast = useCallback((text: string, kind: 'info' | 'error' | 'success' = 'info') => {
    const id = Date.now();
    setToast({ id, text, kind });
    window.setTimeout(() => {
      setToast((prev) => (prev?.id === id ? null : prev));
    }, 3400);
  }, []);

  // Load persisted demo state if in demo mode
  useEffect(() => {
    if (mode !== 'demo') return;
    try {
      const saved = localStorage.getItem(DEMO_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed.profiles) setProfiles(parsed.profiles);
        if (parsed.friendships) setFriendships(parsed.friendships);
        if (parsed.servers) setServers(parsed.servers);
        if (parsed.channels) setChannels(parsed.channels);
        if (parsed.threads) setThreads(parsed.threads);
        if (parsed.messages) setMessages(parsed.messages);
        if (parsed.stories) setStories(parsed.stories);
        if (parsed.posts) setPosts(parsed.posts);
      }
    } catch {
      // Ignore corrupt local cache
    }
  }, [mode]);

  // Persist demo state safely
  useEffect(() => {
    if (mode !== 'demo') return;
    try {
      localStorage.setItem(
        DEMO_STORAGE_KEY,
        JSON.stringify({ profiles, friendships, servers, channels, threads, messages, stories, posts })
      );
    } catch {
      // Ignore storage quota errors
    }
  }, [mode, profiles, friendships, servers, channels, threads, messages, stories, posts]);

  // Load all initial Supabase data for authenticated user
  const hydrateSupabaseData = useCallback(async (uid: string) => {
    if (!supabase) return;
    setMeId(uid);

    const { data: myProfile, error: profErr } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', uid)
      .maybeSingle();

    if (profErr) {
      showToast(profErr.message, 'error');
      return;
    }

    if (!myProfile) {
      setAuthState('needs_onboarding');
      return;
    }

    const profileMap: Record<string, Profile> = { [myProfile.id]: myProfile };

    // Load friendships + profiles of friends/pending
    const { data: frRows } = await supabase
      .from('friendships')
      .select('*')
      .or(`requester_id.eq.${uid},addressee_id.eq.${uid}`);

    const otherIds = new Set<string>();
    (frRows ?? []).forEach((f) => {
      otherIds.add(f.requester_id === uid ? f.addressee_id : f.requester_id);
    });

    // Load servers & channels
    const { data: memberRows } = await supabase
      .from('server_members')
      .select('server_id')
      .eq('user_id', uid);

    const serverIds = (memberRows ?? []).map((m) => m.server_id);
    let srvRows: Server[] = [];
    let chRows: Channel[] = [];

    if (serverIds.length > 0) {
      const [{ data: srvs }, { data: chs }] = await Promise.all([
        supabase.from('servers').select('*').in('id', serverIds).order('created_at', { ascending: true }),
        supabase.from('channels').select('*').in('server_id', serverIds).order('position', { ascending: true }),
      ]);
      srvRows = srvs ?? [];
      chRows = chs ?? [];
    }

    // Load DM threads & participants
    const { data: myThreadLinks } = await supabase
      .from('dm_participants')
      .select('thread_id')
      .eq('user_id', uid);

    const threadIds = (myThreadLinks ?? []).map((t) => t.thread_id);
    let dmRows: DmThread[] = [];
    if (threadIds.length > 0) {
      const [{ data: tData }, { data: pData }] = await Promise.all([
        supabase.from('dm_threads').select('*').in('id', threadIds).order('last_message_at', { ascending: false }),
        supabase.from('dm_participants').select('thread_id, user_id').in('thread_id', threadIds),
      ]);
      (pData ?? []).forEach((p) => otherIds.add(p.user_id));

      if (otherIds.size > 0) {
        const { data: extraProfiles } = await supabase
          .from('profiles')
          .select('*')
          .in('id', Array.from(otherIds));
        (extraProfiles ?? []).forEach((p) => {
          profileMap[p.id] = p;
        });
      }

      dmRows = (tData ?? []).map((t) => ({
        ...t,
        participants: (pData ?? [])
          .filter((p) => p.thread_id === t.id)
          .map((p) => profileMap[p.user_id])
          .filter(Boolean),
      }));
    } else if (otherIds.size > 0) {
      const { data: extraProfiles } = await supabase
        .from('profiles')
        .select('*')
        .in('id', Array.from(otherIds));
      (extraProfiles ?? []).forEach((p) => {
        profileMap[p.id] = p;
      });
    }

    // Load non-expired stories (expires_at > now())
    const { data: storyRows } = await supabase
      .from('stories')
      .select('*')
      .gt('expires_at', new Date().toISOString())
      .order('created_at', { ascending: false });

    // Load profile posts
    const { data: postRows } = await supabase
      .from('profile_posts')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(60);

    setProfiles(profileMap);
    setFriendships(frRows ?? []);
    setServers(srvRows);
    setChannels(chRows);
    setThreads(dmRows);
    setStories(storyRows ?? []);
    setPosts(postRows ?? []);

    if (dmRows.length > 0) {
      setActiveTargetState({ type: 'dm', id: dmRows[0].id });
    } else if (chRows.length > 0) {
      setActiveTargetState({ type: 'channel', id: chRows[0].id });
    } else {
      setActiveTargetState(null);
    }

    setAuthState('ready');
  }, [showToast]);

  // Listen to Supabase Auth state
  useEffect(() => {
    if (mode !== 'supabase' || !supabase) return;

    supabase.auth.getSession().then(({ data }) => {
      if (data.session?.user) {
        hydrateSupabaseData(data.session.user.id);
      } else {
        setAuthState('signed_out');
      }
    });

    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => {
      if (session?.user) {
        hydrateSupabaseData(session.user.id);
      } else {
        setAuthState('signed_out');
      }
    });

    return () => {
      sub.subscription.unsubscribe();
    };
  }, [mode, hydrateSupabaseData]);

  // Fetch paginated messages (30 at a time) for active target in Supabase mode
  const fetchMessagesForTarget = useCallback(
    async (target: { type: 'channel' | 'dm'; id: string }, beforeIso?: string) => {
      if (mode !== 'supabase' || !supabase) return;

      const col = target.type === 'channel' ? 'channel_id' : 'thread_id';
      let query = supabase
        .from('messages')
        .select('*, message_reactions(*)')
        .eq(col, target.id)
        .order('created_at', { ascending: false })
        .limit(PAGE_SIZE);

      if (beforeIso) {
        query = query.lt('created_at', beforeIso);
      }

      const { data, error } = await query;
      if (error) {
        showToast(error.message, 'error');
        return;
      }

      const rows = (data ?? []).reverse().map((m) => ({
        ...m,
        reactions: m.message_reactions ?? [],
      })) as Message[];

      // Ensure we have author profiles
      const missingIds = Array.from(new Set(rows.map((r) => r.author_id))).filter((id) => !profiles[id]);
      if (missingIds.length > 0) {
        const { data: pRows } = await supabase.from('profiles').select('*').in('id', missingIds);
        if (pRows) {
          setProfiles((prev) => {
            const next = { ...prev };
            pRows.forEach((p) => {
              next[p.id] = p;
            });
            return next;
          });
        }
      }

      setHasMoreMessages((data ?? []).length === PAGE_SIZE);
      if (beforeIso) {
        setMessages((prev) => [...rows, ...prev]);
      } else {
        setMessages(rows);
      }
    },
    [mode, profiles, showToast]
  );

  // Realtime subscription: max 2 lightweight channels (messages + presence/typing)
  useEffect(() => {
    const sb = supabase;
    if (mode !== 'supabase' || !sb || authState !== 'ready' || !activeTarget) return;

    fetchMessagesForTarget(activeTarget);

    const filterCol = activeTarget.type === 'channel' ? 'channel_id' : 'thread_id';
    const msgChannel = sb
      .channel(`vibe-msgs:${activeTarget.type}:${activeTarget.id}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'messages',
          filter: `${filterCol}=eq.${activeTarget.id}`,
        },
        (payload) => {
          if (payload.eventType === 'INSERT') {
            const incoming = { ...(payload.new as Message), reactions: [] };
            setMessages((prev) => (prev.some((m) => m.id === incoming.id) ? prev : [...prev, incoming]));
          } else if (payload.eventType === 'UPDATE') {
            const updated = payload.new as Message;
            setMessages((prev) =>
              prev.map((m) => (m.id === updated.id ? { ...m, ...updated } : m))
            );
          } else if (payload.eventType === 'DELETE') {
            const deletedId = (payload.old as { id: string }).id;
            setMessages((prev) => prev.filter((m) => m.id !== deletedId));
          }
        }
      )
      .subscribe();

    // Presence & typing broadcast channel
    const presenceChannel = sb.channel(`vibe-presence:${activeTarget.type}:${activeTarget.id}`, {
      config: { presence: { key: meId } },
    });

    presenceChannel
      .on('presence', { event: 'sync' }, () => {
        const state = presenceChannel.presenceState();
        setOnlineUserIds(new Set(Object.keys(state)));
      })
      .on('broadcast', { event: 'typing' }, ({ payload }) => {
        const uname = payload?.username as string | undefined;
        if (!uname || uname === me?.username) return;
        const key = activeTarget.id;
        setTypingUsers((prev) => {
          const list = prev[key] ?? [];
          return list.includes(uname) ? prev : { ...prev, [key]: [...list, uname] };
        });
        window.clearTimeout(typingTimersRef.current[`${key}:${uname}`]);
        typingTimersRef.current[`${key}:${uname}`] = window.setTimeout(() => {
          setTypingUsers((prev) => ({
            ...prev,
            [key]: (prev[key] ?? []).filter((u) => u !== uname),
          }));
        }, 2500);
      })
      .subscribe(async (status) => {
        if (status === 'SUBSCRIBED') {
          await presenceChannel.track({ user_id: meId, online_at: new Date().toISOString() });
        }
      });

    presenceChannelRef.current = presenceChannel;

    return () => {
      sb.removeChannel(msgChannel);
      sb.removeChannel(presenceChannel);
      presenceChannelRef.current = null;
    };
  }, [mode, authState, activeTarget, meId, me?.username, fetchMessagesForTarget]);

  const setActiveTarget = useCallback((target: { type: 'channel' | 'dm'; id: string } | null) => {
    setActiveTargetState(target);
    if (!target) return;
    if (target.type === 'dm') {
      setThreads((prev) => prev.map((t) => (t.id === target.id ? { ...t, unread_count: 0 } : t)));
    } else {
      setChannels((prev) => prev.map((c) => (c.id === target.id ? { ...c, unread_count: 0 } : c)));
    }
  }, []);

  const loadOlderMessages = useCallback(async () => {
    if (!activeTarget || messages.length === 0) return;
    if (mode === 'demo') {
      setHasMoreMessages(false);
      return;
    }
    await fetchMessagesForTarget(activeTarget, messages[0].created_at);
  }, [activeTarget, messages, mode, fetchMessagesForTarget]);

  const sendTypingSignal = useCallback(
    (targetType: 'channel' | 'dm', targetId: string) => {
      if (mode === 'supabase' && presenceChannelRef.current && me) {
        presenceChannelRef.current.send({
          type: 'broadcast',
          event: 'typing',
          payload: { targetType, targetId, username: me.username },
        });
      }
    },
    [mode, me]
  );

  const enterDemoMode = useCallback(() => {
    setMode('demo');
    setMeId(DEMO_ME_ID);
    setProfiles(DEMO_PROFILES);
    setFriendships(DEMO_FRIENDSHIPS);
    setServers(DEMO_SERVERS);
    setChannels(DEMO_CHANNELS);
    setThreads(DEMO_THREADS);
    setMessages(DEMO_MESSAGES);
    setStories(DEMO_STORIES);
    setPosts(DEMO_POSTS);
    setActiveTargetState({ type: 'dm', id: 'dm-1' });
    setAuthState('ready');
    showToast('Entered Vibe Demo Mode — everything saves locally ✨', 'info');
  }, [showToast]);

  const signInWithEmail = useCallback(
    async (email: string, password: string, isSignUp: boolean) => {
      if (!supabase) return;
      const { error } = isSignUp
        ? await supabase.auth.signUp({ email, password })
        : await supabase.auth.signInWithPassword({ email, password });

      if (error) {
        showToast(error.message, 'error');
        throw error;
      }
      if (isSignUp) {
        showToast('Account created! Check your inbox if email confirmation is enabled.', 'success');
      }
    },
    [showToast]
  );

  const signInWithGoogle = useCallback(async () => {
    if (!supabase) return;
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: window.location.origin },
    });
    if (error) showToast(error.message, 'error');
  }, [showToast]);

  const signOut = useCallback(async () => {
    if (mode === 'supabase' && supabase) {
      await supabase.auth.signOut();
      setAuthState('signed_out');
    } else {
      setAuthState('signed_out');
    }
  }, [mode]);

  const uploadMedia = useCallback(
    async (bucket: 'avatars' | 'chat-media' | 'stories', path: string, file: File): Promise<string> => {
      const compressed = await compressImageForUpload(file);
      if (mode === 'demo' || !supabase) {
        // Convert compressed blob to data URL for demo persistence
        return await new Promise<string>((resolve) => {
          const reader = new FileReader();
          reader.onloadend = () => resolve((reader.result as string) || compressed.previewUrl);
          reader.readAsDataURL(compressed.blob);
        });
      }

      const fullPath = `${path}.${compressed.extension}`;
      const { error } = await supabase.storage.from(bucket).upload(fullPath, compressed.blob, {
        contentType: compressed.contentType,
        upsert: true,
      });
      if (error) throw error;

      if (bucket === 'avatars') {
        const { data } = supabase.storage.from(bucket).getPublicUrl(fullPath);
        return data.publicUrl;
      }
      const { data: signed, error: signErr } = await supabase.storage
        .from(bucket)
        .createSignedUrl(fullPath, 60 * 60 * 24 * 7);
      if (signErr || !signed) throw signErr ?? new Error('Could not sign media URL');
      return signed.signedUrl;
    },
    [mode]
  );

  const completeOnboarding = useCallback(
    async (input: OnboardingInput) => {
      const username = normalizeUsername(input.username);
      const displayName = sanitizePlainText(input.displayName.trim(), LIMITS.DISPLAY_NAME_MAX);
      const bio = sanitizePlainText(input.bio.trim(), LIMITS.BIO_MAX);

      if (username.length < LIMITS.USERNAME_MIN) {
        showToast('Username needs at least 3 characters (letters, numbers, underscores).', 'error');
        return;
      }
      if (!displayName) {
        showToast('Pick a display name so friends recognize you.', 'error');
        return;
      }

      let avatarUrl: string | null = null;
      if (input.avatarFile) {
        avatarUrl = await uploadMedia('avatars', `${meId}/avatar-${Date.now()}`, input.avatarFile);
      }

      if (mode === 'supabase' && supabase) {
        const { error } = await supabase.from('profiles').insert({
          id: meId,
          username,
          display_name: displayName,
          bio,
          avatar_url: avatarUrl,
          theme: 'dark',
          accent_color: '#a855f7',
        });
        if (error) {
          showToast(error.message, 'error');
          throw error;
        }
        await hydrateSupabaseData(meId);
      }
    },
    [meId, mode, uploadMedia, hydrateSupabaseData, showToast]
  );

  const updateProfile = useCallback(
    async (
      patch: Partial<Pick<Profile, 'display_name' | 'bio' | 'theme' | 'accent_color'>>,
      avatarFile?: File | null
    ) => {
      if (!me) return;
      let avatarUrl = me.avatar_url;
      if (avatarFile) {
        avatarUrl = await uploadMedia('avatars', `${me.id}/avatar-${Date.now()}`, avatarFile);
      }

      const cleanPatch: Partial<Profile> = {
        ...patch,
        avatar_url: avatarUrl,
        ...(patch.display_name !== undefined
          ? { display_name: sanitizePlainText(patch.display_name.trim(), LIMITS.DISPLAY_NAME_MAX) }
          : {}),
        ...(patch.bio !== undefined ? { bio: sanitizePlainText(patch.bio, LIMITS.BIO_MAX) } : {}),
      };

      if (mode === 'supabase' && supabase) {
        const { error } = await supabase.from('profiles').update(cleanPatch).eq('id', me.id);
        if (error) {
          showToast(error.message, 'error');
          return;
        }
      }

      setProfiles((prev) => ({
        ...prev,
        [me.id]: { ...prev[me.id], ...cleanPatch },
      }));
      showToast('Profile updated ✨', 'success');
    },
    [me, mode, uploadMedia, showToast]
  );

  const sendMessage = useCallback(
    async (input: SendMessageInput) => {
      if (!me) return;
      const content = sanitizePlainText(input.content.trim(), LIMITS.MESSAGE_MAX);
      if (!content && !input.imageFile && !input.gifUrl) return;

      const targetId = input.channelId || input.threadId;
      if (!targetId) return;

      let imageUrl: string | null = null;
      if (input.imageFile) {
        imageUrl = await uploadMedia('chat-media', `${targetId}/${me.id}/${Date.now()}`, input.imageFile);
      }

      const gifUrl = input.gifUrl?.trim() || null;

      if (mode === 'supabase' && supabase) {
        const { data, error } = await supabase
          .from('messages')
          .insert({
            channel_id: input.channelId ?? null,
            thread_id: input.threadId ?? null,
            author_id: me.id,
            content,
            image_url: imageUrl,
            gif_url: gifUrl,
            reply_to_id: input.replyToId ?? null,
          })
          .select('*')
          .single();
        if (error) {
          showToast(error.message, 'error');
          return;
        }
        const inserted: Message = { ...data, reactions: [] };
        setMessages((prev) => (prev.some((m) => m.id === inserted.id) ? prev : [...prev, inserted]));
        return;
      }

      const newMsg: Message = {
        id: `msg-${Date.now()}`,
        channel_id: input.channelId ?? null,
        thread_id: input.threadId ?? null,
        author_id: me.id,
        content,
        image_url: imageUrl,
        gif_url: gifUrl,
        reply_to_id: input.replyToId ?? null,
        edited_at: null,
        created_at: new Date().toISOString(),
        reactions: [],
        read_by_ids: [me.id],
      };
      setMessages((prev) => [...prev, newMsg]);
      if (input.threadId) {
        setThreads((prev) =>
          prev.map((t) =>
            t.id === input.threadId
              ? {
                  ...t,
                  last_message_at: newMsg.created_at,
                  last_message_preview: content || (imageUrl ? '📷 Photo' : '🎞️ GIF'),
                }
              : t
          )
        );
      }
    },
    [me, mode, uploadMedia, showToast]
  );

  const editMessage = useCallback(
    async (messageId: string, newContent: string) => {
      const clean = sanitizePlainText(newContent.trim(), LIMITS.MESSAGE_MAX);
      if (!clean) return;
      const editedAt = new Date().toISOString();

      if (mode === 'supabase' && supabase) {
        const { error } = await supabase
          .from('messages')
          .update({ content: clean, edited_at: editedAt })
          .eq('id', messageId);
        if (error) {
          showToast(error.message, 'error');
          return;
        }
      }
      setMessages((prev) =>
        prev.map((m) => (m.id === messageId ? { ...m, content: clean, edited_at: editedAt } : m))
      );
    },
    [mode, showToast]
  );

  const deleteMessage = useCallback(
    async (messageId: string) => {
      if (mode === 'supabase' && supabase) {
        const { error } = await supabase.from('messages').delete().eq('id', messageId);
        if (error) {
          showToast(error.message, 'error');
          return;
        }
      }
      setMessages((prev) => prev.filter((m) => m.id !== messageId));
      showToast('Message deleted', 'info');
    },
    [mode, showToast]
  );

  const toggleReaction = useCallback(
    async (messageId: string, emoji: string) => {
      if (!me) return;
      const target = messages.find((m) => m.id === messageId);
      const exists = target?.reactions.some((r) => r.user_id === me.id && r.emoji === emoji);

      if (mode === 'supabase' && supabase) {
        if (exists) {
          await supabase
            .from('message_reactions')
            .delete()
            .match({ message_id: messageId, user_id: me.id, emoji });
        } else {
          await supabase
            .from('message_reactions')
            .insert({ message_id: messageId, user_id: me.id, emoji });
        }
      }

      setMessages((prev) =>
        prev.map((m) => {
          if (m.id !== messageId) return m;
          const nextReactions = exists
            ? m.reactions.filter((r) => !(r.user_id === me.id && r.emoji === emoji))
            : [...m.reactions, { message_id: messageId, user_id: me.id, emoji }];
          return { ...m, reactions: nextReactions };
        })
      );
    },
    [me, messages, mode]
  );

  const createServer = useCallback(
    async (name: string, emoji: string, description: string): Promise<Server | null> => {
      if (!me) return null;
      const cleanName = sanitizePlainText(name.trim(), LIMITS.SERVER_NAME_MAX);
      if (!cleanName) return null;
      const cleanDesc = sanitizePlainText(description.trim(), 200);
      const inviteCode = Math.random().toString(36).substring(2, 8).toUpperCase();

      if (mode === 'supabase' && supabase) {
        const { data: srv, error } = await supabase
          .from('servers')
          .insert({ name: cleanName, icon_emoji: emoji || '✨', description: cleanDesc, owner_id: me.id, invite_code: inviteCode })
          .select('*')
          .single();
        if (error || !srv) {
          showToast(error?.message ?? 'Could not create hangout', 'error');
          return null;
        }
        await supabase.from('server_members').insert({ server_id: srv.id, user_id: me.id, role: 'owner' });
        const { data: chs } = await supabase
          .from('channels')
          .insert([
            { server_id: srv.id, name: 'general', topic: 'hang out & say hi', position: 0 },
            { server_id: srv.id, name: 'memes', topic: 'drop your best finds', position: 1 },
          ])
          .select('*');
        setServers((prev) => [...prev, srv]);
        if (chs) {
          setChannels((prev) => [...prev, ...chs]);
          setActiveTargetState({ type: 'channel', id: chs[0].id });
        }
        showToast(`Created ${cleanName} ✨`, 'success');
        return srv;
      }

      const srv: Server = {
        id: `srv-${Date.now()}`,
        name: cleanName,
        icon_emoji: emoji || '✨',
        description: cleanDesc,
        invite_code: inviteCode,
        owner_id: me.id,
        created_at: new Date().toISOString(),
        member_count: 1,
      };
      const chGeneral: Channel = {
        id: `ch-${Date.now()}-1`,
        server_id: srv.id,
        name: 'general',
        topic: 'hang out & say hi',
        position: 0,
      };
      const chMemes: Channel = {
        id: `ch-${Date.now()}-2`,
        server_id: srv.id,
        name: 'memes',
        topic: 'drop your best finds',
        position: 1,
      };
      setServers((prev) => [...prev, srv]);
      setChannels((prev) => [...prev, chGeneral, chMemes]);
      setActiveTargetState({ type: 'channel', id: chGeneral.id });
      showToast(`Created ${cleanName} · Invite: ${inviteCode}`, 'success');
      return srv;
    },
    [me, mode, showToast]
  );

  const joinServerByCode = useCallback(
    async (code: string) => {
      const clean = code.trim().toUpperCase();
      if (!clean) return;
      if (mode === 'supabase' && supabase) {
        const { data: serverId, error } = await supabase.rpc('join_server_by_invite', { p_invite_code: clean });
        if (error) {
          showToast(error.message, 'error');
          return;
        }
        if (me) await hydrateSupabaseData(me.id);
        const firstCh = channels.find((c) => c.server_id === serverId);
        if (firstCh) setActiveTargetState({ type: 'channel', id: firstCh.id });
        showToast('Joined hangout!', 'success');
        return;
      }

      const existing = servers.find((s) => s.invite_code.toUpperCase() === clean);
      if (existing) {
        const ch = channels.find((c) => c.server_id === existing.id);
        if (ch) setActiveTargetState({ type: 'channel', id: ch.id });
        showToast(`Already in ${existing.name}`, 'info');
        return;
      }
      const newSrv: Server = {
        id: `srv-${Date.now()}`,
        name: `Hangout ${clean}`,
        icon_emoji: '🪩',
        description: 'Joined via invite code',
        invite_code: clean,
        owner_id: '00000000-0000-4000-8000-000000000002',
        created_at: new Date().toISOString(),
        member_count: 5,
      };
      const ch: Channel = {
        id: `ch-${Date.now()}`,
        server_id: newSrv.id,
        name: 'general',
        topic: 'welcome!',
        position: 0,
      };
      setServers((prev) => [...prev, newSrv]);
      setChannels((prev) => [...prev, ch]);
      setActiveTargetState({ type: 'channel', id: ch.id });
      showToast(`Joined ${newSrv.name} 🎉`, 'success');
    },
    [mode, me, hydrateSupabaseData, channels, servers, showToast]
  );

  const createChannel = useCallback(
    async (serverId: string, name: string, topic: string) => {
      const cleanName = normalizeChannelName(name);
      if (!cleanName) {
        showToast('Channel name can use letters, numbers, and dashes.', 'error');
        return;
      }
      const cleanTopic = sanitizePlainText(topic.trim(), 120);
      const pos = channels.filter((c) => c.server_id === serverId).length;

      if (mode === 'supabase' && supabase) {
        const { data, error } = await supabase
          .from('channels')
          .insert({ server_id: serverId, name: cleanName, topic: cleanTopic, position: pos })
          .select('*')
          .single();
        if (error || !data) {
          showToast(error?.message ?? 'Could not create channel', 'error');
          return;
        }
        setChannels((prev) => [...prev, data]);
        setActiveTargetState({ type: 'channel', id: data.id });
        return;
      }

      const ch: Channel = {
        id: `ch-${Date.now()}`,
        server_id: serverId,
        name: cleanName,
        topic: cleanTopic,
        position: pos,
      };
      setChannels((prev) => [...prev, ch]);
      setActiveTargetState({ type: 'channel', id: ch.id });
      showToast(`#${cleanName} added`, 'success');
    },
    [channels, mode, showToast]
  );

  const createOrOpenDm = useCallback(
    async (friendId: string): Promise<string | null> => {
      if (!me) return null;
      const existing = threads.find(
        (t) => !t.is_group && t.participants.some((p) => p.id === friendId)
      );
      if (existing) {
        setActiveTargetState({ type: 'dm', id: existing.id });
        return existing.id;
      }

      const friend = profiles[friendId];
      if (!friend) return null;

      if (mode === 'supabase' && supabase) {
        const { data: thread, error } = await supabase
          .from('dm_threads')
          .insert({ is_group: false, created_by: me.id })
          .select('*')
          .single();
        if (error || !thread) {
          showToast(error?.message ?? 'Could not start DM', 'error');
          return null;
        }
        await supabase.from('dm_participants').insert([
          { thread_id: thread.id, user_id: me.id },
          { thread_id: thread.id, user_id: friendId },
        ]);
        const newThread: DmThread = { ...thread, participants: [me, friend] };
        setThreads((prev) => [newThread, ...prev]);
        setActiveTargetState({ type: 'dm', id: thread.id });
        return thread.id;
      }

      const newThread: DmThread = {
        id: `dm-${Date.now()}`,
        is_group: false,
        name: null,
        last_message_at: new Date().toISOString(),
        participants: [me, friend],
        last_message_preview: '',
        unread_count: 0,
      };
      setThreads((prev) => [newThread, ...prev]);
      setActiveTargetState({ type: 'dm', id: newThread.id });
      return newThread.id;
    },
    [me, threads, profiles, mode, showToast]
  );

  const createGroupChat = useCallback(
    async (name: string, friendIds: string[]): Promise<string | null> => {
      if (!me || friendIds.length === 0) return null;
      const cleanName = sanitizePlainText(name.trim(), 50) || 'Squad Chat';

      if (mode === 'supabase' && supabase) {
        const { data: thread, error } = await supabase
          .from('dm_threads')
          .insert({ is_group: true, name: cleanName, created_by: me.id })
          .select('*')
          .single();
        if (error || !thread) {
          showToast(error?.message ?? 'Could not create group', 'error');
          return null;
        }
        const rows = [me.id, ...friendIds].map((uid) => ({ thread_id: thread.id, user_id: uid }));
        await supabase.from('dm_participants').insert(rows);
        const newThread: DmThread = {
          ...thread,
          participants: [me, ...friendIds.map((id) => profiles[id]).filter(Boolean)],
        };
        setThreads((prev) => [newThread, ...prev]);
        setActiveTargetState({ type: 'dm', id: thread.id });
        return thread.id;
      }

      const newThread: DmThread = {
        id: `dm-${Date.now()}`,
        is_group: true,
        name: cleanName,
        last_message_at: new Date().toISOString(),
        participants: [me, ...friendIds.map((id) => profiles[id]).filter(Boolean)],
        last_message_preview: 'Group created ✨',
      };
      setThreads((prev) => [newThread, ...prev]);
      setActiveTargetState({ type: 'dm', id: newThread.id });
      return newThread.id;
    },
    [me, mode, profiles, showToast]
  );

  const sendFriendRequest = useCallback(
    async (username: string) => {
      if (!me) return;
      const clean = normalizeUsername(username);
      if (!clean || clean === me.username) {
        showToast('Enter a friend’s @username (not your own).', 'error');
        return;
      }

      if (mode === 'supabase' && supabase) {
        const { data: target } = await supabase
          .from('profiles')
          .select('*')
          .eq('username', clean)
          .maybeSingle();
        if (!target) {
          showToast(`No user found with @${clean}`, 'error');
          return;
        }
        const { data: fr, error } = await supabase
          .from('friendships')
          .insert({ requester_id: me.id, addressee_id: target.id, status: 'pending' })
          .select('*')
          .single();
        if (error) {
          showToast(error.message, 'error');
          return;
        }
        setProfiles((prev) => ({ ...prev, [target.id]: target }));
        setFriendships((prev) => [...prev, fr]);
        showToast(`Friend request sent to @${clean}`, 'success');
        return;
      }

      const match = Object.values(profiles).find((p) => p.username === clean);
      if (!match) {
        showToast(`Try "@sam_k" or "@zoe_spins" in Demo Mode`, 'info');
        return;
      }
      const exists = friendships.some(
        (f) =>
          (f.requester_id === me.id && f.addressee_id === match.id) ||
          (f.requester_id === match.id && f.addressee_id === me.id)
      );
      if (exists) {
        showToast(`You already have a connection with @${clean}`, 'info');
        return;
      }
      setFriendships((prev) => [
        ...prev,
        {
          id: `fr-${Date.now()}`,
          requester_id: me.id,
          addressee_id: match.id,
          status: 'pending',
          created_at: new Date().toISOString(),
        },
      ]);
      showToast(`Friend request sent to @${clean}`, 'success');
    },
    [me, mode, profiles, friendships, showToast]
  );

  const respondFriendRequest = useCallback(
    async (friendshipId: string, action: 'accepted' | 'declined' | 'blocked') => {
      if (action === 'declined') {
        if (mode === 'supabase' && supabase) {
          await supabase.from('friendships').delete().eq('id', friendshipId);
        }
        setFriendships((prev) => prev.filter((f) => f.id !== friendshipId));
        showToast('Request removed', 'info');
        return;
      }

      if (mode === 'supabase' && supabase) {
        const { error } = await supabase.from('friendships').update({ status: action }).eq('id', friendshipId);
        if (error) {
          showToast(error.message, 'error');
          return;
        }
      }
      setFriendships((prev) =>
        prev.map((f) => (f.id === friendshipId ? { ...f, status: action } : f))
      );
      showToast(action === 'accepted' ? 'Friend added! Say hi 👋' : 'User blocked', 'success');
    },
    [mode, showToast]
  );

  const blockUser = useCallback(
    async (targetUserId: string) => {
      if (!me || targetUserId === me.id) return;
      const existing = friendships.find(
        (f) =>
          (f.requester_id === me.id && f.addressee_id === targetUserId) ||
          (f.requester_id === targetUserId && f.addressee_id === me.id)
      );

      if (existing) {
        if (mode === 'supabase' && supabase) {
          await supabase
            .from('friendships')
            .update({ status: 'blocked', requester_id: me.id, addressee_id: targetUserId })
            .eq('id', existing.id);
        }
        setFriendships((prev) =>
          prev.map((f) =>
            f.id === existing.id
              ? { ...f, status: 'blocked', requester_id: me.id, addressee_id: targetUserId }
              : f
          )
        );
      } else {
        if (mode === 'supabase' && supabase) {
          const { data } = await supabase
            .from('friendships')
            .insert({ requester_id: me.id, addressee_id: targetUserId, status: 'blocked' })
            .select('*')
            .single();
          if (data) setFriendships((prev) => [...prev, data]);
        } else {
          setFriendships((prev) => [
            ...prev,
            {
              id: `fr-${Date.now()}`,
              requester_id: me.id,
              addressee_id: targetUserId,
              status: 'blocked',
              created_at: new Date().toISOString(),
            },
          ]);
        }
      }
      showToast('User blocked. Their messages and stories are hidden.', 'info');
    },
    [me, friendships, mode, showToast]
  );

  const unblockUser = useCallback(
    async (friendshipId: string) => {
      if (mode === 'supabase' && supabase) {
        await supabase.from('friendships').delete().eq('id', friendshipId);
      }
      setFriendships((prev) => prev.filter((f) => f.id !== friendshipId));
      showToast('User unblocked', 'info');
    },
    [mode, showToast]
  );

  const createStory = useCallback(
    async (input: CreateStoryInput) => {
      if (!me) return;
      const textContent = input.textContent ? sanitizePlainText(input.textContent.trim(), LIMITS.STORY_TEXT_MAX) : null;
      let mediaUrl: string | null = null;
      if (input.imageFile) {
        mediaUrl = await uploadMedia('stories', `${me.id}/${Date.now()}`, input.imageFile);
      }
      if (!textContent && !mediaUrl) return;

      const bgGradient = input.bgGradient || STORY_GRADIENTS[0];
      const expiresAt = new Date(Date.now() + 24 * 3600_000).toISOString();

      if (mode === 'supabase' && supabase) {
        const { data, error } = await supabase
          .from('stories')
          .insert({
            author_id: me.id,
            media_url: mediaUrl,
            text_content: textContent,
            bg_gradient: bgGradient,
            expires_at: expiresAt,
          })
          .select('*')
          .single();
        if (error || !data) {
          showToast(error?.message ?? 'Could not share story', 'error');
          return;
        }
        setStories((prev) => [data, ...prev]);
        showToast('Story posted for 24h ✨', 'success');
        return;
      }

      const story: Story = {
        id: `st-${Date.now()}`,
        author_id: me.id,
        media_url: mediaUrl,
        text_content: textContent,
        bg_gradient: bgGradient,
        created_at: new Date().toISOString(),
        expires_at: expiresAt,
        viewed: false,
      };
      setStories((prev) => [story, ...prev]);
      showToast('Story posted for 24h ✨', 'success');
    },
    [me, mode, uploadMedia, showToast]
  );

  const markStoryViewed = useCallback((storyId: string) => {
    setStories((prev) => prev.map((s) => (s.id === storyId ? { ...s, viewed: true } : s)));
  }, []);

  const replyToStoryViaDm = useCallback(
    async (authorId: string, storySnippet: string, replyText: string) => {
      const clean = sanitizePlainText(replyText.trim(), LIMITS.MESSAGE_MAX);
      if (!clean) return;
      const threadId = await createOrOpenDm(authorId);
      if (!threadId) return;
      const prefix = storySnippet ? `Replied to story ("${storySnippet.slice(0, 48)}"): ` : 'Replied to your story: ';
      await sendMessage({ threadId, content: `${prefix}${clean}` });
      showToast('Reply sent via DM 💌', 'success');
    },
    [createOrOpenDm, sendMessage, showToast]
  );

  const createProfilePost = useCallback(
    async (imageFile: File, caption: string) => {
      if (!me) return;
      const cleanCaption = sanitizePlainText(caption.trim(), LIMITS.CAPTION_MAX);
      const imageUrl = await uploadMedia('avatars', `${me.id}/post-${Date.now()}`, imageFile);

      if (mode === 'supabase' && supabase) {
        const { data, error } = await supabase
          .from('profile_posts')
          .insert({ author_id: me.id, image_url: imageUrl, caption: cleanCaption })
          .select('*')
          .single();
        if (error || !data) {
          showToast(error?.message ?? 'Could not add photo', 'error');
          return;
        }
        setPosts((prev) => [data, ...prev]);
        showToast('Added to your grid 📸', 'success');
        return;
      }

      const post: ProfilePost = {
        id: `post-${Date.now()}`,
        author_id: me.id,
        image_url: imageUrl,
        caption: cleanCaption,
        created_at: new Date().toISOString(),
      };
      setPosts((prev) => [post, ...prev]);
      showToast('Added to your grid 📸', 'success');
    },
    [me, mode, uploadMedia, showToast]
  );

  const submitReport = useCallback(
    async (payload: ReportPayload) => {
      const reason = sanitizePlainText(payload.reason.trim(), LIMITS.REPORT_MAX);
      if (reason.length < 3) {
        showToast('Please add a brief reason for the report.', 'error');
        return;
      }
      if (mode === 'supabase' && supabase && me) {
        const { error } = await supabase.from('reports').insert({
          reporter_id: me.id,
          target_user_id: payload.target_user_id,
          message_id: payload.message_id,
          reason,
        });
        if (error) {
          showToast(error.message, 'error');
          return;
        }
      }
      showToast('Report submitted. Thank you for keeping Vibe safe.', 'success');
    },
    [mode, me, showToast]
  );

  const deleteMyAccount = useCallback(async () => {
    if (mode === 'supabase' && supabase) {
      const { error } = await supabase.rpc('delete_my_account');
      if (error) {
        showToast(error.message, 'error');
        return;
      }
      await supabase.auth.signOut();
      setAuthState('signed_out');
      showToast('Account and data permanently deleted.', 'info');
      return;
    }

    localStorage.removeItem(DEMO_STORAGE_KEY);
    setAuthState('signed_out');
    showToast('Demo data cleared.', 'info');
  }, [mode, showToast]);

  // Filter out blocked users & expired stories everywhere
  const blockedUserIds = useMemo(() => {
    const set = new Set<string>();
    friendships.forEach((f) => {
      if (f.status === 'blocked') {
        set.add(f.requester_id === meId ? f.addressee_id : f.requester_id);
      }
    });
    return set;
  }, [friendships, meId]);

  const visibleStories = useMemo(() => {
    const nowIso = new Date().toISOString();
    return stories.filter((s) => s.expires_at > nowIso && !blockedUserIds.has(s.author_id));
  }, [stories, blockedUserIds]);

  const visibleMessages = useMemo(() => {
    return messages.filter((m) => !blockedUserIds.has(m.author_id));
  }, [messages, blockedUserIds]);

  const value: VibeContextValue = {
    mode,
    authState,
    me,
    profiles,
    friendships,
    servers,
    channels,
    threads,
    messages: visibleMessages,
    hasMoreMessages,
    stories: visibleStories,
    posts,
    onlineUserIds,
    typingUsers,
    activeTarget,
    toast,
    showToast,
    setActiveTarget,
    loadOlderMessages,
    sendTypingSignal,
    enterDemoMode,
    signInWithEmail,
    signInWithGoogle,
    signOut,
    completeOnboarding,
    updateProfile,
    sendMessage,
    editMessage,
    deleteMessage,
    toggleReaction,
    createServer,
    joinServerByCode,
    createChannel,
    createOrOpenDm,
    createGroupChat,
    sendFriendRequest,
    respondFriendRequest,
    blockUser,
    unblockUser,
    createStory,
    markStoryViewed,
    replyToStoryViaDm,
    createProfilePost,
    submitReport,
    deleteMyAccount,
  };

  return <VibeContext.Provider value={value}>{children}</VibeContext.Provider>;
};

export function useVibe() {
  const ctx = useContext(VibeContext);
  if (!ctx) throw new Error('useVibe must be used within VibeProvider');
  return ctx;
}
