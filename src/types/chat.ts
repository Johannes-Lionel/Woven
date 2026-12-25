import type { Timestamp } from 'firebase/firestore';

export type Platform = 'whatsapp' | 'telegram' | 'direct';
export type MessageSource = 'whatsapp' | 'telegram' | 'live';
export type MessageType = 'text' | 'media' | 'system';
export type ThemePreference = 'light' | 'dark' | 'system';

/**
 * Volumetric & structural constraints mirrored verbatim from firebase-blueprint.json
 */
export const BLUEPRINT_LIMITS = {
  ID_PATTERN: /^[a-zA-Z0-9_-]+$/,
  ID_MAX: 128,
  DISPLAY_NAME_MAX: 80,
  PHOTO_URL_MAX: 500,
  TITLE_MAX: 120,
  SENDER_NAME_MAX: 80,
  MESSAGE_TEXT_MAX: 4000,
  LAST_MESSAGE_TEXT_MAX: 240,
  MEDIA_LABEL_MAX: 120,
  REPLY_TEXT_MAX: 200,
  PARTICIPANTS_MAX: 20,
  MEMBER_IDS_MAX: 10,
  INVITE_CODE_MIN: 8,
  INVITE_CODE_MAX: 32,
  MAX_IMPORT_MESSAGES: 800,
} as const;

export interface UserProfile {
  uid: string;
  displayName: string;
  photoURL: string;
  theme: ThemePreference;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface Conversation {
  id: string;
  ownerId: string;
  title: string;
  platform: Platform;
  selfSenderName: string;
  participants: string[];
  memberIds: string[];
  lastMessageText: string;
  lastMessageSender: string;
  lastMessageAt: Timestamp;
  messageCount: number;
  isArchived: boolean;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface ConversationMember {
  uid: string;
  displayName: string;
  role: 'owner' | 'member';
  inviteCodeUsed: string;
  joinedAt: Timestamp;
}

export interface ChatMessage {
  id: string;
  conversationId: string;
  authorUid: string;
  senderName: string;
  text: string;
  messageType: MessageType;
  mediaLabel: string;
  replyToSender: string;
  replyToText: string;
  sentAt: Timestamp;
  seq: number;
  source: MessageSource;
  createdAt: Timestamp;
}

export interface ConversationInvite {
  code: string;
  conversationId: string;
  ownerId: string;
  title: string;
  platform: Platform;
  active: boolean;
  createdAt: Timestamp;
}

export interface ParsedMessage {
  senderName: string;
  text: string;
  sentAt: Date;
  messageType: MessageType;
  mediaLabel: string;
  replyToSender: string;
  replyToText: string;
}

export interface ParsedChatResult {
  platform: 'whatsapp' | 'telegram';
  suggestedTitle: string;
  participants: string[];
  messages: ParsedMessage[];
  totalFound: number;
  truncated: boolean;
  dateRange: {
    start: Date | null;
    end: Date | null;
  };
}

export interface ReplyTarget {
  senderName: string;
  text: string;
}
