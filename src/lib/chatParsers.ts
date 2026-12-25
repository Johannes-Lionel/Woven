import { BLUEPRINT_LIMITS, type ParsedChatResult, type ParsedMessage } from '../types/chat';

function cleanInvisibleChars(raw: string): string {
  return raw
    .replace(/^\uFEFF/, '')
    .replace(/[\u200E\u200F\u202A-\u202E\u2066-\u2069]/g, '')
    .replace(/[\u00A0\u202F]/g, ' ')
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n');
}

function clamp(text: string, max: number): string {
  const trimmed = text.trim();
  return trimmed.length > max ? `${trimmed.slice(0, max - 1)}…` : trimmed;
}

function parseWhatsAppDate(
  datePart: string,
  timePart: string,
  preferDayFirst: boolean,
): Date {
  const dateMatch = datePart.trim().match(/^(\d{1,4})[./-](\d{1,2})[./-](\d{1,4})$/);
  const timeMatch = timePart
    .trim()
    .match(/^(\d{1,2}):(\d{2})(?::(\d{2}))?\s*(am|pm|a\.m\.|p\.m\.)?$/i);

  let year = new Date().getFullYear();
  let month = 0;
  let day = 1;

  if (dateMatch) {
    const a = Number(dateMatch[1]);
    const b = Number(dateMatch[2]);
    const c = Number(dateMatch[3]);

    if (dateMatch[1].length === 4) {
      // YYYY-MM-DD
      year = a;
      month = b - 1;
      day = c;
    } else {
      year = c < 100 ? (c < 70 ? 2000 + c : 1900 + c) : c;
      if (a > 12 && b <= 12) {
        day = a;
        month = b - 1;
      } else if (b > 12 && a <= 12) {
        month = a - 1;
        day = b;
      } else if (preferDayFirst) {
        day = a;
        month = b - 1;
      } else {
        month = a - 1;
        day = b;
      }
    }
  }

  let hours = 12;
  let minutes = 0;
  let seconds = 0;

  if (timeMatch) {
    hours = Number(timeMatch[1]);
    minutes = Number(timeMatch[2]);
    seconds = timeMatch[3] ? Number(timeMatch[3]) : 0;
    const meridiem = timeMatch[4]?.toLowerCase().replace(/\./g, '');
    if (meridiem === 'pm' && hours < 12) hours += 12;
    if (meridiem === 'am' && hours === 12) hours = 0;
  }

  const parsed = new Date(year, Math.max(0, Math.min(11, month)), Math.max(1, Math.min(31, day)), hours, minutes, seconds);
  return Number.isNaN(parsed.getTime()) ? new Date() : parsed;
}

function detectWhatsAppMedia(text: string): { isMedia: boolean; label: string } {
  const lower = text.trim().toLowerCase();
  if (lower === '<media omitted>' || lower === 'media omitted') {
    return { isMedia: true, label: 'Media omitted' };
  }
  const iosMedia = lower.match(/^(image|video|audio|sticker|gif|document|contact card)\s+omitted$/);
  if (iosMedia) {
    const kind = iosMedia[1];
    return { isMedia: true, label: `${kind[0].toUpperCase()}${kind.slice(1)} omitted` };
  }
  if (lower.endsWith('(file attached)')) {
    return { isMedia: true, label: clamp(text.replace(/\(file attached\)/i, '').trim() || 'Attachment', BLUEPRINT_LIMITS.MEDIA_LABEL_MAX) };
  }
  return { isMedia: false, label: '' };
}

/**
 * Parses Android and iOS WhatsApp .txt exports.
 */
export function parseWhatsAppText(rawInput: string): ParsedChatResult {
  const text = cleanInvisibleChars(rawInput);
  const lines = text.split('\n');

  // Regex supports:
  // iOS:     [25/12/2025, 10:15:30 AM] Name: Message
  // Android: 12/25/25, 10:15 AM - Name: Message
  // EU:      25.12.2025, 10:15 - Name: Message
  const headerRegex =
    /^(?:\[)?(\d{1,4}[./-]\d{1,2}[./-]\d{1,4}),?\s+(\d{1,2}:\d{2}(?::\d{2})?(?:\s*(?:am|pm|a\.m\.|p\.m\.))?)(?:\]\s*|\s*[-–—]\s*)(.*)$/i;

  // Infer DD/MM vs MM/DD across the whole file first
  let dmyVotes = 0;
  let mdyVotes = 0;
  for (const line of lines) {
    const m = line.match(headerRegex);
    if (!m) continue;
    const dm = m[1].match(/^(\d{1,2})[./-](\d{1,2})[./-]\d{2,4}$/);
    if (!dm) continue;
    const first = Number(dm[1]);
    const second = Number(dm[2]);
    if (first > 12 && second <= 12) dmyVotes++;
    if (second > 12 && first <= 12) mdyVotes++;
  }
  const preferDayFirst = dmyVotes >= mdyVotes && dmyVotes > 0;

  const allMessages: ParsedMessage[] = [];
  let current: ParsedMessage | null = null;

  for (const rawLine of lines) {
    const match = rawLine.match(headerRegex);
    if (match) {
      if (current) {
        current.text = clamp(current.text, BLUEPRINT_LIMITS.MESSAGE_TEXT_MAX);
        if (current.text.length > 0) allMessages.push(current);
      }

      const [, datePart, timePart, rest] = match;
      const sentAt = parseWhatsAppDate(datePart, timePart, preferDayFirst);

      // Check for "Sender: message" separator
      const colonIdx = rest.indexOf(': ');
      if (colonIdx > 0 && colonIdx <= 60) {
        const sender = clamp(rest.slice(0, colonIdx), BLUEPRINT_LIMITS.SENDER_NAME_MAX);
        const body = rest.slice(colonIdx + 2);
        const media = detectWhatsAppMedia(body);

        current = {
          senderName: sender || 'Unknown',
          text: media.isMedia ? media.label : body,
          sentAt,
          messageType: media.isMedia ? 'media' : 'text',
          mediaLabel: media.isMedia ? media.label : '',
          replyToSender: '',
          replyToText: '',
        };
      } else {
        const body = rest.trim();
        current = {
          senderName: 'System',
          text: body || 'System notice',
          sentAt,
          messageType: 'system',
          mediaLabel: '',
          replyToSender: '',
          replyToText: '',
        };
      }
    } else if (current) {
      current.text = `${current.text}\n${rawLine}`;
    }
  }

  if (current) {
    current.text = clamp(current.text, BLUEPRINT_LIMITS.MESSAGE_TEXT_MAX);
    if (current.text.length > 0) allMessages.push(current);
  }

  if (allMessages.length === 0) {
    throw new Error(
      'No WhatsApp messages found. Make sure you paste or upload a standard WhatsApp .txt chat export.',
    );
  }

  return finalizeParsedChat('whatsapp', allMessages, '');
}

interface TelegramTextEntity {
  type?: string;
  text?: string;
}

interface TelegramRawMessage {
  id?: number;
  type?: string;
  date?: string;
  date_unixtime?: string | number;
  from?: string;
  actor?: string;
  action?: string;
  title?: string;
  text?: string | Array<string | TelegramTextEntity>;
  media_type?: string;
  photo?: string;
  file?: string;
  file_name?: string;
  sticker_emoji?: string;
  reply_to_message_id?: number;
}

interface TelegramExportJson {
  name?: string;
  type?: string;
  messages?: TelegramRawMessage[];
}

function flattenTelegramText(text: TelegramRawMessage['text']): string {
  if (typeof text === 'string') return text;
  if (!Array.isArray(text)) return '';
  return text
    .map((part) => {
      if (typeof part === 'string') return part;
      if (part && typeof part === 'object' && typeof part.text === 'string') return part.text;
      return '';
    })
    .join('');
}

function parseTelegramDate(msg: TelegramRawMessage): Date {
  if (msg.date_unixtime !== undefined) {
    const unix = Number(msg.date_unixtime);
    if (!Number.isNaN(unix) && unix > 0) {
      return new Date(unix * 1000);
    }
  }
  if (msg.date) {
    const parsed = new Date(msg.date);
    if (!Number.isNaN(parsed.getTime())) return parsed;
  }
  return new Date();
}

function describeTelegramMedia(msg: TelegramRawMessage): string {
  if (msg.media_type === 'voice_message') return 'Voice message';
  if (msg.media_type === 'video_message') return 'Video message';
  if (msg.media_type === 'video_file') return msg.file_name || 'Video';
  if (msg.media_type === 'audio_file') return msg.file_name || 'Audio file';
  if (msg.media_type === 'sticker') return msg.sticker_emoji ? `Sticker ${msg.sticker_emoji}` : 'Sticker';
  if (msg.media_type === 'animation') return 'GIF';
  if (msg.photo) return 'Photo';
  if (msg.file) return msg.file_name || 'File attachment';
  return '';
}

/**
 * Parses Telegram Desktop JSON exports (`result.json`).
 */
export function parseTelegramJson(rawInput: string): ParsedChatResult {
  let parsed: TelegramExportJson;
  try {
    parsed = JSON.parse(cleanInvisibleChars(rawInput)) as TelegramExportJson;
  } catch {
    throw new Error(
      'Invalid JSON format. Export your Telegram chat as JSON ("result.json") from Telegram Desktop.',
    );
  }

  if (!parsed || !Array.isArray(parsed.messages)) {
    throw new Error('This JSON file does not contain a Telegram "messages" array.');
  }

  // Index messages by ID so reply previews resolve cleanly
  const byId = new Map<number, { sender: string; text: string }>();
  for (const raw of parsed.messages) {
    if (typeof raw.id === 'number') {
      const txt = flattenTelegramText(raw.text).trim() || describeTelegramMedia(raw);
      byId.set(raw.id, {
        sender: clamp(raw.from || raw.actor || 'Unknown', BLUEPRINT_LIMITS.SENDER_NAME_MAX),
        text: clamp(txt, BLUEPRINT_LIMITS.REPLY_TEXT_MAX),
      });
    }
  }

  const allMessages: ParsedMessage[] = [];
  for (const raw of parsed.messages) {
    const sentAt = parseTelegramDate(raw);
    const bodyText = flattenTelegramText(raw.text).trim();

    if (raw.type === 'service') {
      const actor = raw.actor || 'Telegram';
      const actionText = raw.action ? raw.action.replace(/_/g, ' ') : 'updated the chat';
      const summary = raw.title ? `${actor}: ${actionText} (${raw.title})` : `${actor} ${actionText}`;
      allMessages.push({
        senderName: 'System',
        text: clamp(summary, BLUEPRINT_LIMITS.MESSAGE_TEXT_MAX),
        sentAt,
        messageType: 'system',
        mediaLabel: '',
        replyToSender: '',
        replyToText: '',
      });
      continue;
    }

    const mediaLabel = describeTelegramMedia(raw);
    const hasMedia = mediaLabel.length > 0;
    const finalText = bodyText || mediaLabel;
    if (!finalText) continue;

    const replyTarget =
      typeof raw.reply_to_message_id === 'number' ? byId.get(raw.reply_to_message_id) : undefined;

    allMessages.push({
      senderName: clamp(raw.from || raw.actor || 'Unknown', BLUEPRINT_LIMITS.SENDER_NAME_MAX),
      text: clamp(finalText, BLUEPRINT_LIMITS.MESSAGE_TEXT_MAX),
      sentAt,
      messageType: hasMedia && !bodyText ? 'media' : 'text',
      mediaLabel: clamp(mediaLabel, BLUEPRINT_LIMITS.MEDIA_LABEL_MAX),
      replyToSender: replyTarget ? replyTarget.sender : '',
      replyToText: replyTarget ? replyTarget.text : '',
    });
  }

  if (allMessages.length === 0) {
    throw new Error('No readable messages were found inside this Telegram export.');
  }

  return finalizeParsedChat('telegram', allMessages, parsed.name || '');
}

function finalizeParsedChat(
  platform: 'whatsapp' | 'telegram',
  rawMessages: ParsedMessage[],
  exportName: string,
): ParsedChatResult {
  const totalFound = rawMessages.length;
  const max = BLUEPRINT_LIMITS.MAX_IMPORT_MESSAGES;
  const truncated = totalFound > max;
  // Keep the most recent messages when capped so the user picks up where they left off
  const messages = truncated ? rawMessages.slice(totalFound - max) : rawMessages;

  const participantSet = new Set<string>();
  for (const msg of messages) {
    if (msg.messageType !== 'system' && msg.senderName && msg.senderName !== 'System') {
      participantSet.add(msg.senderName);
      if (participantSet.size >= BLUEPRINT_LIMITS.PARTICIPANTS_MAX) break;
    }
  }
  const participants = Array.from(participantSet);
  if (participants.length === 0) {
    participants.push('You');
  }

  let suggestedTitle = exportName.trim();
  if (!suggestedTitle) {
    if (participants.length === 1) {
      suggestedTitle = participants[0];
    } else if (participants.length === 2) {
      suggestedTitle = `${participants[0]} & ${participants[1]}`;
    } else {
      suggestedTitle = `${participants[0]}, ${participants[1]} +${participants.length - 2}`;
    }
  }
  suggestedTitle = clamp(suggestedTitle, BLUEPRINT_LIMITS.TITLE_MAX);

  const start = messages[0]?.sentAt ?? null;
  const end = messages[messages.length - 1]?.sentAt ?? null;

  return {
    platform,
    suggestedTitle,
    participants,
    messages,
    totalFound,
    truncated,
    dateRange: { start, end },
  };
}

export function autoParseChatExport(rawInput: string, fileName = ''): ParsedChatResult {
  const trimmed = cleanInvisibleChars(rawInput).trim();
  if (!trimmed) {
    throw new Error('Paste chat text or choose a .txt / .json export file.');
  }

  const lowerName = fileName.toLowerCase();
  if (lowerName.endsWith('.json') || trimmed.startsWith('{')) {
    return parseTelegramJson(trimmed);
  }
  return parseWhatsAppText(trimmed);
}

export function getSampleWhatsAppExport(): string {
  return [
    '12/18/25, 09:14 AM - Messages and calls are end-to-end encrypted.',
    '12/18/25, 09:15 AM - Maya Lin: Morning! Did you end up checking out that ceramics studio near the park?',
    '12/18/25, 09:17 AM - Jordan: Yes, finally went yesterday evening. The morning light inside is unreal.',
    '12/18/25, 09:18 AM - Maya Lin: Oh nice! Are they still running the Saturday wheel-throwing class?',
    '12/18/25, 09:19 AM - Jordan: Still open, two spots left for this weekend.\nWant me to hold both?',
    '12/18/25, 09:20 AM - Maya Lin: Definitely — grab them before they fill up!',
    '12/19/25, 06:42 PM - Maya Lin: <Media omitted>',
    '12/19/25, 06:43 PM - Maya Lin: Also picked up oat milk and matcha for Saturday morning.',
    '12/19/25, 06:45 PM - Jordan: Perfect, see you at 10am sharp.',
  ].join('\n');
}

export function getSampleTelegramExport(): string {
  return JSON.stringify(
    {
      name: 'Lisbon Trip Planning',
      type: 'private_group',
      id: 4928173,
      messages: [
        {
          id: 101,
          type: 'service',
          date: '2025-12-20T14:00:00',
          actor: 'Elena',
          action: 'create_group',
          title: 'Lisbon Trip Planning',
        },
        {
          id: 102,
          type: 'message',
          date: '2025-12-20T14:05:00',
          from: 'Elena',
          text: 'Saved three quiet guesthouses in Príncipe Real. Sending the shortlist shortly.',
        },
        {
          id: 103,
          type: 'message',
          date: '2025-12-20T14:08:00',
          from: 'Samir',
          reply_to_message_id: 102,
          text: 'Love Príncipe Real — easy walk to the botanical garden too.',
        },
        {
          id: 104,
          type: 'message',
          date: '2025-12-20T14:12:00',
          from: 'Alex',
          text: [
            'Count me in. ',
            { type: 'bold', text: 'Direct flights' },
            ' look lowest on Tuesday morning.',
          ],
        },
        {
          id: 105,
          type: 'message',
          date: '2025-12-21T09:30:00',
          from: 'Elena',
          photo: 'photos/guesthouse.jpg',
          text: 'Here is the courtyard view from the second place.',
        },
      ],
    },
    null,
    2,
  );
}
