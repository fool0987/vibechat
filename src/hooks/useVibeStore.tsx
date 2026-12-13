import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { compressImageForUpload } from '../lib/imageCompression';
import { STORY_GRADIENTS } from '../lib/presets';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import { LIMITS, normalizeChannelName, normalizeUsername, sanitizePlainText } from '../lib/validation';
import { useApplyTheme } from './useTheme';
import type {
  Channel,
  DmThread,
  Friendship,
  Message,
  MessageReaction,
  Profile,
  ProfilePost,
  ReportPayload,
  Server,
  Story,
} from '../types';

export type AuthModeState = 'loading' | 'unconfigured' | 'signed_out' | 'needs_onboarding' | 'ready';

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
  typingUsers: Record<string, string[]>;
  activeTarget: { type: 'channel' | 'dm'; id: string } | null;
  toast: { id: number; text: string; kind: 'info' | 'error' | 'success' } | null;
  showToast: (text: string, kind?: 'info' | 'error' | 'success') => void;
  setActiveTarget: (target: { type: 'channel' | 'dm'; id: string } | null) => void;
  loadOlderMessages: () => Promise<void>;
  sendTypingSignal: (targetType: 'channel' | 'dm', targetId: string) => void;
  signInWithEmail: (email: string, password: string, isSignUp: boolean) => Promise<void>;
  signInWithGoogle: () => Promise<void>;
  signOut: () => Promise<void>;
  completeOnboarding: (input: OnboardingInput) => Promise<void>;
  updateProfile: (
    patch: Partial<Pick<Profile, 'display_name' | 'bio' | 'theme' | 'accent_color'>>,
    avatarFile?: File | null
  ) => Promise<void>;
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

const PAGE_SIZE = 30;
const STORAGE_PREFIX = 'storage://';

async function resolveStorageUrl(rawUrl: string | null): Promise<string | null> {
  if (!rawUrl) return null;
  if (!rawUrl.startsWith(STORAGE_PREFIX) || !supabase) return rawUrl;

  const rest = rawUrl.slice(STORAGE_PREFIX.length);
  const slashIdx = rest.indexOf('/');
  if (slashIdx <= 0) return null;

  const bucket = rest.slice(0, slashIdx);
  const path = rest.slice(slashIdx + 1);

  if (bucket === 'avatars') {
    return supabase.storage.from('avatars').getPublicUrl(path).data.publicUrl;
  }

  const { data } = await supabase.storage.from(bucket).createSignedUrl(path, 60 * 60 * 24);
  return data?.signedUrl ?? null;
}

export const VibeProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [authState, setAuthState] = useState<AuthModeState>(
    isSupabaseConfigured ? 'loading' : 'unconfigured'
  );

  const [meId, setMeId] = useState<string>('');
  const [profiles, setProfiles] = useState<Record<string, Profile>>({});
  const [friendships, setFriendships] = useState<Friendship[]>([]);
  const [servers, setServers] = useState<Server[]>([]);
  const [channels, setChannels] = useState<Channel[]>([]);
  const [threads, setThreads] = useState<DmThread[]>([]);
  const [threadReadMap, setThreadReadMap] = useState<Record<string, Record<string, string>>>({});
  const [messages, setMessages] = useState<Message[]>([]);
  const [hasMoreMessages, setHasMoreMessages] = useState(false);
  const [stories, setStories] = useState<Story[]>([]);
  const [posts, setPosts] = useState<ProfilePost[]>([]);

  const [onlineUserIds, setOnlineUserIds] = useState<Set<string>>(() => new Set());
  const [typingUsers, setTypingUsers] = useState<Record<string, string[]>>({});
  const [activeTarget, setActiveTargetState] = useState<{ type: 'channel' | 'dm'; id: string } | null>(null);
  const [toast, setToast] = useState<{ id: number; text: string; kind: 'info' | 'error' | 'success' } | null>(null);

  const typingTimersRef = useRef<Record<string, number>>({});
  const presenceChannelRef = useRef<ReturnType<NonNullable<typeof supabase>['channel']> | null>(null);
  const profilesRef = useRef(profiles);
  profilesRef.current = profiles;

  const me = meId ? profiles[meId] ?? null : null;

  useApplyTheme(me?.theme ?? 'dark', me?.accent_color ?? '#a855f7');

  const showToast = useCallback((text: string, kind: 'info' | 'error' | 'success' = 'info') => {
    const id = Date.now();
    setToast({ id, text, kind });
    window.setTimeout(() => {
      setToast((prev) => (prev?.id === id ? null : prev));
    }, 3400);
  }, []);

  const resetAllState = useCallback(() => {
    setMeId('');
    setProfiles({});
    setFriendships([]);
    setServers([]);
    setChannels([]);
    setThreads([]);
    setThreadReadMap({});
    setMessages([]);
    setHasMoreMessages(false);
    setStories([]);
    setPosts([]);
    setOnlineUserIds(new Set());
    setTypingUsers({});
    setActiveTargetState(null);
  }, []);

  const hydrateSupabaseData = useCallback(
    async (uid: string, preserveActiveTarget = false): Promise<{ channels: Channel[]; threads: DmThread[] } | null> => {
      if (!supabase) return null;
      setMeId(uid);

      const { data: myProfile, error: profErr } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', uid)
        .maybeSingle();

      if (profErr) {
        showToast(profErr.message, 'error');
        return null;
      }

      if (!myProfile) {
        setAuthState('needs_onboarding');
        return null;
      }

      const profileMap: Record<string, Profile> = { [myProfile.id]: myProfile };

      const { data: frRows } = await supabase
        .from('friendships')
        .select('*')
        .or(`requester_id.eq.${uid},addressee_id.eq.${uid}`);

      const otherIds = new Set<string>();
      (frRows ?? []).forEach((f) => {
        otherIds.add(f.requester_id === uid ? f.addressee_id : f.requester_id);
      });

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

      const { data: myThreadLinks } = await supabase
        .from('dm_participants')
        .select('thread_id')
        .eq('user_id', uid);

      const threadIds = (myThreadLinks ?? []).map((t) => t.thread_id);
      let dmRows: DmThread[] = [];
      const readMap: Record<string, Record<string, string>> = {};

      if (threadIds.length > 0) {
        const [{ data: tData }, { data: pData }] = await Promise.all([
          supabase.from('dm_threads').select('*').in('id', threadIds).order('last_message_at', { ascending: false }),
          supabase.from('dm_participants').select('thread_id, user_id, last_read_at').in('thread_id', threadIds),
        ]);

        (pData ?? []).forEach((p) => {
          otherIds.add(p.user_id);
          if (!readMap[p.thread_id]) readMap[p.thread_id] = {};
          readMap[p.thread_id][p.user_id] = p.last_read_at;
        });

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

      const { data: storyRows } = await supabase
        .from('stories')
        .select('*')
        .gt('expires_at', new Date().toISOString())
        .order('created_at', { ascending: false });

      const resolvedStories = await Promise.all(
        (storyRows ?? []).map(async (s) => ({
          ...s,
          media_url: await resolveStorageUrl(s.media_url),
        }))
      );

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
      setThreadReadMap(readMap);
      setStories(resolvedStories);
      setPosts(postRows ?? []);

      if (!preserveActiveTarget) {
        if (dmRows.length > 0) {
          setActiveTargetState({ type: 'dm', id: dmRows[0].id });
        } else if (chRows.length > 0) {
          setActiveTargetState({ type: 'channel', id: chRows[0].id });
        } else {
          setActiveTargetState(null);
        }
      }

      setAuthState('ready');
      return { channels: chRows, threads: dmRows };
    },
    [showToast]
  );

  // Listen to Supabase Auth state
  useEffect(() => {
    const sb = supabase;
    if (!isSupabaseConfigured || !sb) {
      setAuthState('unconfigured');
      return;
    }

    sb.auth.getSession().then(({ data }) => {
      if (data.session?.user) {
        hydrateSupabaseData(data.session.user.id);
      } else {
        setAuthState('signed_out');
      }
    });

    const { data: sub } = sb.auth.onAuthStateChange((_event, session) => {
      if (session?.user) {
        hydrateSupabaseData(session.user.id);
      } else {
        resetAllState();
        setAuthState('signed_out');
      }
    });

    return () => {
      sub.subscription.unsubscribe();
    };
  }, [hydrateSupabaseData, resetAllState]);

  // Lightweight user-level Realtime channel for incoming friend requests & read receipts
  useEffect(() => {
    const sb = supabase;
    if (!sb || authState !== 'ready' || !meId) return;

    const userChannel = sb
      .channel(`vibe-user:${meId}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'friendships' },
        async (payload) => {
          const row = (payload.new || payload.old) as Partial<Friendship> | null;
          if (!row || (row.requester_id !== meId && row.addressee_id !== meId)) return;

          if (payload.eventType === 'DELETE') {
            setFriendships((prev) => prev.filter((f) => f.id !== row.id));
            return;
          }

          const fr = payload.new as Friendship;
          const otherId = fr.requester_id === meId ? fr.addressee_id : fr.requester_id;
          if (!profilesRef.current[otherId]) {
            const { data: prof } = await sb.from('profiles').select('*').eq('id', otherId).maybeSingle();
            if (prof) {
              setProfiles((prev) => ({ ...prev, [prof.id]: prof }));
            }
          }
          setFriendships((prev) =>
            prev.some((f) => f.id === fr.id)
              ? prev.map((f) => (f.id === fr.id ? fr : f))
              : [...prev, fr]
          );
        }
      )
      .on(
        'postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'dm_participants' },
        (payload) => {
          const updated = payload.new as { thread_id: string; user_id: string; last_read_at: string };
          setThreadReadMap((prev) => ({
            ...prev,
            [updated.thread_id]: {
              ...(prev[updated.thread_id] ?? {}),
              [updated.user_id]: updated.last_read_at,
            },
          }));
        }
      )
      .subscribe();

    return () => {
      sb.removeChannel(userChannel);
    };
  }, [authState, meId]);

  const fetchMessagesForTarget = useCallback(
    async (target: { type: 'channel' | 'dm'; id: string }, beforeIso?: string) => {
      if (!supabase) return;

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

      const rawRows = (data ?? []).reverse();
      const rows = (await Promise.all(
        rawRows.map(async (m) => ({
          ...m,
          image_url: await resolveStorageUrl(m.image_url),
          reactions: (m.message_reactions ?? []) as MessageReaction[],
        }))
      )) as Message[];

      const missingIds = Array.from(new Set(rows.map((r) => r.author_id))).filter(
        (id) => !profilesRef.current[id]
      );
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
    [showToast]
  );

  // Mark DM thread read when opened
  const markThreadRead = useCallback(
    async (threadId: string) => {
      if (!supabase || !meId) return;
      const nowIso = new Date().toISOString();
      await supabase
        .from('dm_participants')
        .update({ last_read_at: nowIso })
        .eq('thread_id', threadId)
        .eq('user_id', meId);

      setThreadReadMap((prev) => ({
        ...prev,
        [threadId]: { ...(prev[threadId] ?? {}), [meId]: nowIso },
      }));
    },
    [meId]
  );

  // Realtime subscription for active chat room (messages + reactions + presence/typing)
  useEffect(() => {
    const sb = supabase;
    if (!sb || authState !== 'ready' || !activeTarget) return;

    fetchMessagesForTarget(activeTarget);
    if (activeTarget.type === 'dm') {
      markThreadRead(activeTarget.id);
    }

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
        async (payload) => {
          if (payload.eventType === 'INSERT') {
            const raw = payload.new as Message;
            const resolvedImg = await resolveStorageUrl(raw.image_url);
            const incoming: Message = { ...raw, image_url: resolvedImg, reactions: [] };
            if (!profilesRef.current[incoming.author_id]) {
              const { data: prof } = await sb
                .from('profiles')
                .select('*')
                .eq('id', incoming.author_id)
                .maybeSingle();
              if (prof) setProfiles((prev) => ({ ...prev, [prof.id]: prof }));
            }
            setMessages((prev) => (prev.some((m) => m.id === incoming.id) ? prev : [...prev, incoming]));
            if (activeTarget.type === 'dm' && incoming.author_id !== meId) {
              markThreadRead(activeTarget.id);
            }
          } else if (payload.eventType === 'UPDATE') {
            const updated = payload.new as Message;
            setMessages((prev) =>
              prev.map((m) => (m.id === updated.id ? { ...m, content: updated.content, edited_at: updated.edited_at } : m))
            );
          } else if (payload.eventType === 'DELETE') {
            const deletedId = (payload.old as { id: string }).id;
            setMessages((prev) => prev.filter((m) => m.id !== deletedId));
          }
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'message_reactions' },
        (payload) => {
          if (payload.eventType === 'INSERT') {
            const reaction = payload.new as MessageReaction;
            setMessages((prev) =>
              prev.map((m) => {
                if (m.id !== reaction.message_id) return m;
                const exists = m.reactions.some(
                  (r) => r.user_id === reaction.user_id && r.emoji === reaction.emoji
                );
                return exists ? m : { ...m, reactions: [...m.reactions, reaction] };
              })
            );
          } else if (payload.eventType === 'DELETE') {
            const reaction = payload.old as MessageReaction;
            setMessages((prev) =>
              prev.map((m) =>
                m.id === reaction.message_id
                  ? {
                      ...m,
                      reactions: m.reactions.filter(
                        (r) => !(r.user_id === reaction.user_id && r.emoji === reaction.emoji)
                      ),
                    }
                  : m
              )
            );
          }
        }
      )
      .subscribe();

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
  }, [authState, activeTarget, meId, me?.username, fetchMessagesForTarget, markThreadRead]);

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
    await fetchMessagesForTarget(activeTarget, messages[0].created_at);
  }, [activeTarget, messages, fetchMessagesForTarget]);

  const sendTypingSignal = useCallback(
    (targetType: 'channel' | 'dm', targetId: string) => {
      if (presenceChannelRef.current && me) {
        presenceChannelRef.current.send({
          type: 'broadcast',
          event: 'typing',
          payload: { targetType, targetId, username: me.username },
        });
      }
    },
    [me]
  );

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
    if (!supabase) return;
    await supabase.auth.signOut();
    resetAllState();
    setAuthState('signed_out');
  }, [resetAllState]);

  const uploadMedia = useCallback(
    async (bucket: 'avatars' | 'chat-media' | 'stories', path: string, file: File): Promise<string> => {
      if (!supabase) throw new Error('Supabase is not configured');
      const compressed = await compressImageForUpload(file);
      const fullPath = `${path}.${compressed.extension}`;
      const { error } = await supabase.storage.from(bucket).upload(fullPath, compressed.blob, {
        contentType: compressed.contentType,
        upsert: true,
      });
      if (error) throw error;

      if (bucket === 'avatars') {
        return supabase.storage.from('avatars').getPublicUrl(fullPath).data.publicUrl;
      }
      // Store canonical storage:// URI in Postgres so signed URLs are freshly issued on read
      return `${STORAGE_PREFIX}${bucket}/${fullPath}`;
    },
    []
  );

  const completeOnboarding = useCallback(
    async (input: OnboardingInput) => {
      if (!supabase || !meId) return;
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
    },
    [meId, uploadMedia, hydrateSupabaseData, showToast]
  );

  const updateProfile = useCallback(
    async (
      patch: Partial<Pick<Profile, 'display_name' | 'bio' | 'theme' | 'accent_color'>>,
      avatarFile?: File | null
    ) => {
      if (!me || !supabase) return;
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

      const { error } = await supabase.from('profiles').update(cleanPatch).eq('id', me.id);
      if (error) {
        showToast(error.message, 'error');
        return;
      }

      setProfiles((prev) => ({
        ...prev,
        [me.id]: { ...prev[me.id], ...cleanPatch },
      }));
      showToast('Profile updated ✨', 'success');
    },
    [me, uploadMedia, showToast]
  );

  const sendMessage = useCallback(
    async (input: SendMessageInput) => {
      if (!me || !supabase) return;
      const content = sanitizePlainText(input.content.trim(), LIMITS.MESSAGE_MAX);
      if (!content && !input.imageFile && !input.gifUrl) return;

      const targetId = input.channelId || input.threadId;
      if (!targetId) return;

      let storedImageRef: string | null = null;
      if (input.imageFile) {
        storedImageRef = await uploadMedia('chat-media', `${targetId}/${me.id}/${Date.now()}`, input.imageFile);
      }

      const gifUrl = input.gifUrl?.trim() || null;

      const { data, error } = await supabase
        .from('messages')
        .insert({
          channel_id: input.channelId ?? null,
          thread_id: input.threadId ?? null,
          author_id: me.id,
          content,
          image_url: storedImageRef,
          gif_url: gifUrl,
          reply_to_id: input.replyToId ?? null,
        })
        .select('*')
        .single();

      if (error) {
        showToast(error.message, 'error');
        return;
      }

      const resolvedImg = await resolveStorageUrl(data.image_url);
      const inserted: Message = { ...data, image_url: resolvedImg, reactions: [] };
      setMessages((prev) => (prev.some((m) => m.id === inserted.id) ? prev : [...prev, inserted]));

      if (input.threadId) {
        setThreads((prev) =>
          prev.map((t) =>
            t.id === input.threadId
              ? {
                  ...t,
                  last_message_at: inserted.created_at,
                  last_message_preview: content || (resolvedImg ? '📷 Photo' : '🎞️ GIF'),
                }
              : t
          )
        );
      }
    },
    [me, uploadMedia, showToast]
  );

  const editMessage = useCallback(
    async (messageId: string, newContent: string) => {
      if (!supabase) return;
      const clean = sanitizePlainText(newContent.trim(), LIMITS.MESSAGE_MAX);
      if (!clean) return;
      const editedAt = new Date().toISOString();

      const { error } = await supabase
        .from('messages')
        .update({ content: clean, edited_at: editedAt })
        .eq('id', messageId);

      if (error) {
        showToast(error.message, 'error');
        return;
      }

      setMessages((prev) =>
        prev.map((m) => (m.id === messageId ? { ...m, content: clean, edited_at: editedAt } : m))
      );
    },
    [showToast]
  );

  const deleteMessage = useCallback(
    async (messageId: string) => {
      if (!supabase) return;
      const { error } = await supabase.from('messages').delete().eq('id', messageId);
      if (error) {
        showToast(error.message, 'error');
        return;
      }
      setMessages((prev) => prev.filter((m) => m.id !== messageId));
      showToast('Message deleted', 'info');
    },
    [showToast]
  );

  const toggleReaction = useCallback(
    async (messageId: string, emoji: string) => {
      if (!me || !supabase) return;
      const target = messages.find((m) => m.id === messageId);
      const exists = target?.reactions.some((r) => r.user_id === me.id && r.emoji === emoji);

      if (exists) {
        const { error } = await supabase
          .from('message_reactions')
          .delete()
          .match({ message_id: messageId, user_id: me.id, emoji });
        if (error) {
          showToast(error.message, 'error');
          return;
        }
      } else {
        const { error } = await supabase
          .from('message_reactions')
          .insert({ message_id: messageId, user_id: me.id, emoji });
        if (error) {
          showToast(error.message, 'error');
          return;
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
    [me, messages, showToast]
  );

  const createServer = useCallback(
    async (name: string, emoji: string, description: string): Promise<Server | null> => {
      if (!me || !supabase) return null;
      const cleanName = sanitizePlainText(name.trim(), LIMITS.SERVER_NAME_MAX);
      if (!cleanName) return null;
      const cleanDesc = sanitizePlainText(description.trim(), 200);
      const inviteCode = Math.random().toString(36).substring(2, 8).toUpperCase();

      const { data: srv, error } = await supabase
        .from('servers')
        .insert({
          name: cleanName,
          icon_emoji: emoji || '✨',
          description: cleanDesc,
          owner_id: me.id,
          invite_code: inviteCode,
        })
        .select('*')
        .single();

      if (error || !srv) {
        showToast(error?.message ?? 'Could not create hangout', 'error');
        return null;
      }

      const { error: memErr } = await supabase
        .from('server_members')
        .insert({ server_id: srv.id, user_id: me.id, role: 'owner' });

      if (memErr) {
        showToast(memErr.message, 'error');
        return null;
      }

      const { data: chs } = await supabase
        .from('channels')
        .insert([
          { server_id: srv.id, name: 'general', topic: 'hang out & say hi', position: 0 },
          { server_id: srv.id, name: 'memes', topic: 'drop your best finds', position: 1 },
        ])
        .select('*');

      setServers((prev) => [...prev, srv]);
      if (chs && chs.length > 0) {
        setChannels((prev) => [...prev, ...chs]);
        setActiveTargetState({ type: 'channel', id: chs[0].id });
      }
      showToast(`Created ${cleanName} ✨`, 'success');
      return srv;
    },
    [me, showToast]
  );

  const joinServerByCode = useCallback(
    async (code: string) => {
      if (!supabase || !me) return;
      const clean = code.trim().toUpperCase();
      if (!clean) return;

      const { data: serverId, error } = await supabase.rpc('join_server_by_invite', {
        p_invite_code: clean,
      });
      if (error) {
        showToast(error.message, 'error');
        return;
      }

      const hydrated = await hydrateSupabaseData(me.id, true);
      const firstCh = hydrated?.channels.find((c) => c.server_id === serverId);
      if (firstCh) {
        setActiveTargetState({ type: 'channel', id: firstCh.id });
      }
      showToast('Joined hangout!', 'success');
    },
    [me, hydrateSupabaseData, showToast]
  );

  const createChannel = useCallback(
    async (serverId: string, name: string, topic: string) => {
      if (!supabase) return;
      const cleanName = normalizeChannelName(name);
      if (!cleanName) {
        showToast('Channel name can use letters, numbers, and dashes.', 'error');
        return;
      }
      const cleanTopic = sanitizePlainText(topic.trim(), 120);
      const pos = channels.filter((c) => c.server_id === serverId).length;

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
      showToast(`#${cleanName} added`, 'success');
    },
    [channels, showToast]
  );

  const createOrOpenDm = useCallback(
    async (friendId: string): Promise<string | null> => {
      if (!me || !supabase) return null;
      const existing = threads.find(
        (t) => !t.is_group && t.participants.some((p) => p.id === friendId)
      );
      if (existing) {
        setActiveTargetState({ type: 'dm', id: existing.id });
        return existing.id;
      }

      const friend = profiles[friendId];
      if (!friend) return null;

      const { data: thread, error } = await supabase
        .from('dm_threads')
        .insert({ is_group: false, created_by: me.id })
        .select('*')
        .single();

      if (error || !thread) {
        showToast(error?.message ?? 'Could not start DM', 'error');
        return null;
      }

      const { error: partErr } = await supabase.from('dm_participants').insert([
        { thread_id: thread.id, user_id: me.id },
        { thread_id: thread.id, user_id: friendId },
      ]);

      if (partErr) {
        showToast('Only friends can DM each other.', 'error');
        return null;
      }

      const newThread: DmThread = { ...thread, participants: [me, friend] };
      setThreads((prev) => [newThread, ...prev]);
      setActiveTargetState({ type: 'dm', id: thread.id });
      return thread.id;
    },
    [me, threads, profiles, showToast]
  );

  const createGroupChat = useCallback(
    async (name: string, friendIds: string[]): Promise<string | null> => {
      if (!me || !supabase || friendIds.length === 0) return null;
      const cleanName = sanitizePlainText(name.trim(), 50) || 'Squad Chat';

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
      const { error: partErr } = await supabase.from('dm_participants').insert(rows);
      if (partErr) {
        showToast(partErr.message, 'error');
        return null;
      }

      const newThread: DmThread = {
        ...thread,
        participants: [me, ...friendIds.map((id) => profiles[id]).filter(Boolean)],
      };
      setThreads((prev) => [newThread, ...prev]);
      setActiveTargetState({ type: 'dm', id: thread.id });
      return thread.id;
    },
    [me, profiles, showToast]
  );

  const sendFriendRequest = useCallback(
    async (username: string) => {
      if (!me || !supabase) return;
      const clean = normalizeUsername(username);
      if (!clean || clean === me.username) {
        showToast('Enter a friend’s @username (not your own).', 'error');
        return;
      }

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
    },
    [me, showToast]
  );

  const respondFriendRequest = useCallback(
    async (friendshipId: string, action: 'accepted' | 'declined' | 'blocked') => {
      if (!supabase) return;
      if (action === 'declined') {
        const { error } = await supabase.from('friendships').delete().eq('id', friendshipId);
        if (error) {
          showToast(error.message, 'error');
          return;
        }
        setFriendships((prev) => prev.filter((f) => f.id !== friendshipId));
        showToast('Request removed', 'info');
        return;
      }

      const { error } = await supabase
        .from('friendships')
        .update({ status: action })
        .eq('id', friendshipId);

      if (error) {
        showToast(error.message, 'error');
        return;
      }

      setFriendships((prev) =>
        prev.map((f) => (f.id === friendshipId ? { ...f, status: action } : f))
      );
      showToast(action === 'accepted' ? 'Friend added! Say hi 👋' : 'User blocked', 'success');
    },
    [showToast]
  );

  const blockUser = useCallback(
    async (targetUserId: string) => {
      if (!me || !supabase || targetUserId === me.id) return;
      const existing = friendships.find(
        (f) =>
          (f.requester_id === me.id && f.addressee_id === targetUserId) ||
          (f.requester_id === targetUserId && f.addressee_id === me.id)
      );

      if (existing) {
        const { error } = await supabase
          .from('friendships')
          .update({ status: 'blocked', requester_id: me.id, addressee_id: targetUserId })
          .eq('id', existing.id);
        if (error) {
          showToast(error.message, 'error');
          return;
        }
        setFriendships((prev) =>
          prev.map((f) =>
            f.id === existing.id
              ? { ...f, status: 'blocked', requester_id: me.id, addressee_id: targetUserId }
              : f
          )
        );
      } else {
        const { data, error } = await supabase
          .from('friendships')
          .insert({ requester_id: me.id, addressee_id: targetUserId, status: 'blocked' })
          .select('*')
          .single();
        if (error) {
          showToast(error.message, 'error');
          return;
        }
        if (data) setFriendships((prev) => [...prev, data]);
      }

      showToast('User blocked. Their messages and stories are hidden.', 'info');
    },
    [me, friendships, showToast]
  );

  const unblockUser = useCallback(
    async (friendshipId: string) => {
      if (!supabase) return;
      const { error } = await supabase.from('friendships').delete().eq('id', friendshipId);
      if (error) {
        showToast(error.message, 'error');
        return;
      }
      setFriendships((prev) => prev.filter((f) => f.id !== friendshipId));
      showToast('User unblocked', 'info');
    },
    [showToast]
  );

  const createStory = useCallback(
    async (input: CreateStoryInput) => {
      if (!me || !supabase) return;
      const textContent = input.textContent
        ? sanitizePlainText(input.textContent.trim(), LIMITS.STORY_TEXT_MAX)
        : null;
      let storedMediaRef: string | null = null;
      if (input.imageFile) {
        storedMediaRef = await uploadMedia('stories', `${me.id}/${Date.now()}`, input.imageFile);
      }
      if (!textContent && !storedMediaRef) return;

      const bgGradient = input.bgGradient || STORY_GRADIENTS[0];
      const expiresAt = new Date(Date.now() + 24 * 3600_000).toISOString();

      const { data, error } = await supabase
        .from('stories')
        .insert({
          author_id: me.id,
          media_url: storedMediaRef,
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

      const resolvedMedia = await resolveStorageUrl(data.media_url);
      setStories((prev) => [{ ...data, media_url: resolvedMedia }, ...prev]);
      showToast('Story posted for 24h ✨', 'success');
    },
    [me, uploadMedia, showToast]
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
      const prefix = storySnippet
        ? `Replied to story ("${storySnippet.slice(0, 48)}"): `
        : 'Replied to your story: ';
      await sendMessage({ threadId, content: `${prefix}${clean}` });
      showToast('Reply sent via DM 💌', 'success');
    },
    [createOrOpenDm, sendMessage, showToast]
  );

  const createProfilePost = useCallback(
    async (imageFile: File, caption: string) => {
      if (!me || !supabase) return;
      const cleanCaption = sanitizePlainText(caption.trim(), LIMITS.CAPTION_MAX);
      const imageUrl = await uploadMedia('avatars', `${me.id}/post-${Date.now()}`, imageFile);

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
    },
    [me, uploadMedia, showToast]
  );

  const submitReport = useCallback(
    async (payload: ReportPayload) => {
      if (!supabase || !me) return;
      const reason = sanitizePlainText(payload.reason.trim(), LIMITS.REPORT_MAX);
      if (reason.length < 3) {
        showToast('Please add a brief reason for the report.', 'error');
        return;
      }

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
      showToast('Report submitted. Thank you for keeping Vibe safe.', 'success');
    },
    [me, showToast]
  );

  const deleteMyAccount = useCallback(async () => {
    if (!supabase) return;
    const { error } = await supabase.rpc('delete_my_account');
    if (error) {
      showToast(error.message, 'error');
      return;
    }
    await supabase.auth.signOut();
    resetAllState();
    setAuthState('signed_out');
    showToast('Account and data permanently deleted.', 'info');
  }, [resetAllState, showToast]);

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

  // Attach live read_by_ids to DM messages from threadReadMap
  const visibleMessages = useMemo(() => {
    return messages
      .filter((m) => !blockedUserIds.has(m.author_id))
      .map((m) => {
        if (!m.thread_id) return m;
        const readers = threadReadMap[m.thread_id] ?? {};
        const readByIds = Object.entries(readers)
          .filter(([, readAt]) => readAt >= m.created_at)
          .map(([uid]) => uid);
        return { ...m, read_by_ids: readByIds.length > 0 ? readByIds : [m.author_id] };
      });
  }, [messages, blockedUserIds, threadReadMap]);

  const value: VibeContextValue = {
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
