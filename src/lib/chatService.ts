import type { User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  endBefore,
  getDoc,
  getDocs,
  increment,
  limitToLast,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  writeBatch,
  type QueryDocumentSnapshot,
} from 'firebase/firestore';
import {
  BLUEPRINT_LIMITS,
  type ChatMessage,
  type Conversation,
  type ConversationInvite,
  type MessageSource,
  type ParsedMessage,
  type Platform,
  type ReplyTarget,
  type ThemePreference,
  type UserProfile,
} from '../types/chat';
import { db, handleFirestoreError, OperationType } from './firebase';

function makeSafeId(prefix: string): string {
  const random =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().replace(/-/g, '').slice(0, 16)
      : Math.random().toString(36).slice(2, 14) + Date.now().toString(36).slice(-4);
  return `${prefix}_${random}`.slice(0, BLUEPRINT_LIMITS.ID_MAX);
}

function makeInviteCode(): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const length = 10;
  let result = '';
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    const bytes = new Uint8Array(length);
    crypto.getRandomValues(bytes);
    for (let i = 0; i < length; i++) {
      result += alphabet[bytes[i] % alphabet.length];
    }
  } else {
    for (let i = 0; i < length; i++) {
      result += alphabet[Math.floor(Math.random() * alphabet.length)];
    }
  }
  return result;
}

function clip(value: string, max: number): string {
  const trimmed = value.trim();
  return trimmed.length > max ? trimmed.slice(0, max) : trimmed;
}

function sanitizeDisplayName(name: string | null | undefined, fallback = 'You'): string {
  const cleaned = clip(name || fallback, BLUEPRINT_LIMITS.DISPLAY_NAME_MAX);
  return cleaned || fallback;
}

function sanitizeParticipants(list: string[], fallbackName: string): string[] {
  const unique: string[] = [];
  const seen = new Set<string>();
  for (const item of list) {
    const name = clip(item, BLUEPRINT_LIMITS.SENDER_NAME_MAX);
    if (!name || seen.has(name.toLowerCase())) continue;
    seen.add(name.toLowerCase());
    unique.push(name);
    if (unique.length >= BLUEPRINT_LIMITS.PARTICIPANTS_MAX) break;
  }
  if (unique.length === 0) {
    unique.push(sanitizeDisplayName(fallbackName));
  }
  return unique;
}

export async function ensureUserProfile(
  user: User,
  fallbackTheme: ThemePreference,
): Promise<UserProfile | null> {
  const path = `users/${user.uid}`;
  try {
    const ref = doc(db, 'users', user.uid);
    const snap = await getDoc(ref);
    if (snap.exists()) {
      return snap.data() as UserProfile;
    }

    const displayName = sanitizeDisplayName(user.displayName || user.email?.split('@')[0], 'Member');
    const photoURL = clip(user.photoURL || '', BLUEPRINT_LIMITS.PHOTO_URL_MAX);

    await setDoc(ref, {
      uid: user.uid,
      displayName,
      photoURL,
      theme: fallbackTheme,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    const created = await getDoc(ref);
    return created.exists() ? (created.data() as UserProfile) : null;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function updateUserTheme(uid: string, theme: ThemePreference): Promise<void> {
  const path = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), {
      theme,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function createConversation(params: {
  owner: User;
  title: string;
  platform: Platform;
  selfSenderName: string;
  participants: string[];
}): Promise<string> {
  const conversationId = makeSafeId('conv');
  const path = `conversations/${conversationId}`;
  const displayName = sanitizeDisplayName(params.owner.displayName || params.selfSenderName, 'You');
  const title = clip(params.title || 'New conversation', BLUEPRINT_LIMITS.TITLE_MAX);
  const selfSenderName = clip(params.selfSenderName || displayName, BLUEPRINT_LIMITS.SENDER_NAME_MAX);
  const participants = sanitizeParticipants(params.participants, selfSenderName);

  try {
    const batch = writeBatch(db);
    const convRef = doc(db, 'conversations', conversationId);
    const memberRef = doc(db, 'conversations', conversationId, 'members', params.owner.uid);

    batch.set(convRef, {
      id: conversationId,
      ownerId: params.owner.uid,
      title,
      platform: params.platform,
      selfSenderName,
      participants,
      memberIds: [params.owner.uid],
      lastMessageText: '',
      lastMessageSender: '',
      lastMessageAt: serverTimestamp(),
      messageCount: 0,
      isArchived: false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    batch.set(memberRef, {
      uid: params.owner.uid,
      displayName,
      role: 'owner',
      inviteCodeUsed: '',
      joinedAt: serverTimestamp(),
    });

    await batch.commit();
    return conversationId;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function importMessagesIntoConversation(params: {
  conversationId: string;
  ownerUid: string;
  source: 'whatsapp' | 'telegram';
  messages: ParsedMessage[];
  existingParticipants: string[];
  existingMessageCount: number;
  onProgress?: (saved: number, total: number) => void;
}): Promise<number> {
  const { conversationId, ownerUid, source, messages, existingParticipants, existingMessageCount, onProgress } = params;
  if (messages.length === 0) return 0;

  const CHUNK_SIZE = 300;
  let saved = 0;

  const mergedParticipants = sanitizeParticipants(
    [
      ...existingParticipants,
      ...messages
        .filter((m) => m.messageType !== 'system' && m.senderName !== 'System')
        .map((m) => m.senderName),
    ],
    'You',
  );

  for (let i = 0; i < messages.length; i += CHUNK_SIZE) {
    const chunk = messages.slice(i, i + CHUNK_SIZE);
    const batch = writeBatch(db);
    const path = `conversations/${conversationId}/messages`;

    chunk.forEach((msg, offset) => {
      const seq = Math.min(9_999_999, existingMessageCount + i + offset);
      const messageId = makeSafeId('msg');
      const ref = doc(db, 'conversations', conversationId, 'messages', messageId);

      // Ensure strictly monotonic fallback timestamp when sentAt is missing
      const validDate = Number.isNaN(msg.sentAt.getTime()) ? new Date() : msg.sentAt;
      const msgTimestamp = Timestamp.fromDate(validDate);

      batch.set(ref, {
        id: messageId,
        conversationId,
        authorUid: ownerUid,
        senderName: clip(msg.senderName || 'Unknown', BLUEPRINT_LIMITS.SENDER_NAME_MAX),
        text: clip(msg.text || ' ', BLUEPRINT_LIMITS.MESSAGE_TEXT_MAX) || '…',
        messageType: msg.messageType,
        mediaLabel: clip(msg.mediaLabel || '', BLUEPRINT_LIMITS.MEDIA_LABEL_MAX),
        replyToSender: clip(msg.replyToSender || '', BLUEPRINT_LIMITS.SENDER_NAME_MAX),
        replyToText: clip(msg.replyToText || '', BLUEPRINT_LIMITS.REPLY_TEXT_MAX),
        sentAt: msgTimestamp,
        seq,
        source: source as MessageSource,
        createdAt: serverTimestamp(),
      });
    });

    try {
      await batch.commit();
      saved += chunk.length;
      onProgress?.(saved, messages.length);
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, path);
    }
  }

  // Update conversation preview with latest imported message
  const lastMsg = messages[messages.length - 1];
  const lastDate = Number.isNaN(lastMsg.sentAt.getTime()) ? new Date() : lastMsg.sentAt;
  const convPath = `conversations/${conversationId}`;
  try {
    await updateDoc(doc(db, 'conversations', conversationId), {
      participants: mergedParticipants,
      lastMessageText: clip(lastMsg.text, BLUEPRINT_LIMITS.LAST_MESSAGE_TEXT_MAX),
      lastMessageSender: clip(lastMsg.senderName || 'Unknown', BLUEPRINT_LIMITS.SENDER_NAME_MAX),
      lastMessageAt: Timestamp.fromDate(lastDate),
      messageCount: existingMessageCount + saved,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, convPath);
  }

  return saved;
}

export async function sendLiveMessage(params: {
  conversation: Conversation;
  user: User;
  senderName: string;
  text: string;
  replyTo?: ReplyTarget | null;
}): Promise<void> {
  const { conversation, user, senderName, text, replyTo } = params;
  const cleanedText = clip(text, BLUEPRINT_LIMITS.MESSAGE_TEXT_MAX);
  if (!cleanedText) return;

  const messageId = makeSafeId('msg');
  const convPath = `conversations/${conversation.id}`;
  const safeSender = clip(senderName || user.displayName || 'You', BLUEPRINT_LIMITS.SENDER_NAME_MAX);
  const seq = Math.min(9_999_999, Math.max(0, conversation.messageCount + 1));

  try {
    const batch = writeBatch(db);
    const msgRef = doc(db, 'conversations', conversation.id, 'messages', messageId);
    const convRef = doc(db, 'conversations', conversation.id);

    batch.set(msgRef, {
      id: messageId,
      conversationId: conversation.id,
      authorUid: user.uid,
      senderName: safeSender,
      text: cleanedText,
      messageType: 'text',
      mediaLabel: '',
      replyToSender: replyTo ? clip(replyTo.senderName, BLUEPRINT_LIMITS.SENDER_NAME_MAX) : '',
      replyToText: replyTo ? clip(replyTo.text, BLUEPRINT_LIMITS.REPLY_TEXT_MAX) : '',
      sentAt: serverTimestamp(),
      seq,
      source: 'live',
      createdAt: serverTimestamp(),
    });

    batch.update(convRef, {
      lastMessageText: clip(cleanedText, BLUEPRINT_LIMITS.LAST_MESSAGE_TEXT_MAX),
      lastMessageSender: safeSender,
      lastMessageAt: serverTimestamp(),
      messageCount: increment(1),
      updatedAt: serverTimestamp(),
    });

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, convPath);
  }
}

export async function deleteChatMessage(conversationId: string, messageId: string): Promise<void> {
  const path = `conversations/${conversationId}/messages/${messageId}`;
  try {
    await deleteDoc(doc(db, 'conversations', conversationId, 'messages', messageId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function updateConversationMeta(
  conversationId: string,
  updates: {
    title?: string;
    selfSenderName?: string;
    isArchived?: boolean;
  },
): Promise<void> {
  const path = `conversations/${conversationId}`;
  const payload: Record<string, unknown> = {
    updatedAt: serverTimestamp(),
  };
  if (updates.title !== undefined) {
    const cleaned = clip(updates.title, BLUEPRINT_LIMITS.TITLE_MAX);
    if (cleaned) payload.title = cleaned;
  }
  if (updates.selfSenderName !== undefined) {
    const cleaned = clip(updates.selfSenderName, BLUEPRINT_LIMITS.SENDER_NAME_MAX);
    if (cleaned) payload.selfSenderName = cleaned;
  }
  if (updates.isArchived !== undefined) {
    payload.isArchived = updates.isArchived;
  }

  try {
    await updateDoc(doc(db, 'conversations', conversationId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteConversationWithMessages(conversationId: string): Promise<void> {
  const convPath = `conversations/${conversationId}`;
  try {
    // Delete messages in chunks first so no orphan subcollection documents remain
    const messagesRef = collection(db, 'conversations', conversationId, 'messages');
    let hasMore = true;
    while (hasMore) {
      const snap = await getDocs(query(messagesRef, orderBy('sentAt', 'asc'), limitToLast(300)));
      if (snap.empty) {
        hasMore = false;
        break;
      }
      const batch = writeBatch(db);
      snap.docs.forEach((d) => batch.delete(d.ref));
      await batch.commit();
      if (snap.size < 300) hasMore = false;
    }

    await deleteDoc(doc(db, 'conversations', conversationId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, convPath);
  }
}

export async function loadEarlierMessages(
  conversationId: string,
  oldestDoc: QueryDocumentSnapshot,
  pageSize = 60,
): Promise<{ messages: ChatMessage[]; firstDoc: QueryDocumentSnapshot | null; hasMore: boolean }> {
  const path = `conversations/${conversationId}/messages`;
  try {
    const q = query(
      collection(db, 'conversations', conversationId, 'messages'),
      orderBy('sentAt', 'asc'),
      endBefore(oldestDoc),
      limitToLast(pageSize),
    );
    const snap = await getDocs(q);
    const messages = snap.docs.map((d) => d.data() as ChatMessage);
    return {
      messages,
      firstDoc: snap.docs[0] ?? null,
      hasMore: snap.size >= pageSize,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createConversationInvite(
  conversation: Conversation,
  ownerUid: string,
): Promise<ConversationInvite> {
  const code = makeInviteCode();
  const path = `invites/${code}`;
  try {
    const inviteRef = doc(db, 'invites', code);
    await setDoc(inviteRef, {
      code,
      conversationId: conversation.id,
      ownerId: ownerUid,
      title: clip(conversation.title, BLUEPRINT_LIMITS.TITLE_MAX),
      platform: conversation.platform,
      active: true,
      createdAt: serverTimestamp(),
    });
    const snap = await getDoc(inviteRef);
    return snap.data() as ConversationInvite;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function revokeInviteCode(code: string): Promise<void> {
  const cleanCode = code.trim().toUpperCase();
  const path = `invites/${cleanCode}`;
  try {
    await updateDoc(doc(db, 'invites', cleanCode), {
      active: false,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function previewInviteCode(code: string): Promise<ConversationInvite | null> {
  const cleanCode = code.trim().toUpperCase();
  if (
    cleanCode.length < BLUEPRINT_LIMITS.INVITE_CODE_MIN ||
    cleanCode.length > BLUEPRINT_LIMITS.INVITE_CODE_MAX ||
    !BLUEPRINT_LIMITS.ID_PATTERN.test(cleanCode)
  ) {
    return null;
  }
  const path = `invites/${cleanCode}`;
  try {
    const snap = await getDoc(doc(db, 'invites', cleanCode));
    if (!snap.exists()) return null;
    const data = snap.data() as ConversationInvite;
    return data.active ? data : null;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function joinConversationByInvite(
  invite: ConversationInvite,
  user: User,
): Promise<string> {
  const convRef = doc(db, 'conversations', invite.conversationId);
  const memberRef = doc(db, 'conversations', invite.conversationId, 'members', user.uid);
  const path = `conversations/${invite.conversationId}`;

  try {
    const convSnap = await getDoc(convRef);
    if (!convSnap.exists()) {
      throw new Error('This conversation no longer exists.');
    }
    const conv = convSnap.data() as Conversation;
    if (conv.memberIds.includes(user.uid)) {
      return conv.id;
    }
    if (conv.memberIds.length >= BLUEPRINT_LIMITS.MEMBER_IDS_MAX) {
      throw new Error('This conversation has reached its participant limit.');
    }

    const batch = writeBatch(db);
    batch.set(memberRef, {
      uid: user.uid,
      displayName: sanitizeDisplayName(user.displayName || user.email?.split('@')[0], 'Member'),
      role: 'member',
      inviteCodeUsed: invite.code,
      joinedAt: serverTimestamp(),
    });

    batch.update(convRef, {
      memberIds: [...conv.memberIds, user.uid],
      updatedAt: serverTimestamp(),
    });

    await batch.commit();
    return conv.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}
