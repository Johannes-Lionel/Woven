import type { Platform } from '../types/chat';

interface PastelAvatarTone {
  bg: string;
  text: string;
}

const PASTEL_AVATAR_TONES: PastelAvatarTone[] = [
  {
    bg: 'bg-[#DCECE4] dark:bg-[#233830]',
    text: 'text-[#234A3C] dark:text-[#A9D6C3]',
  },
  {
    bg: 'bg-[#DCE8F4] dark:bg-[#223244]',
    text: 'text-[#244664] dark:text-[#A8CBE8]',
  },
  {
    bg: 'bg-[#E6E2F4] dark:bg-[#2F2B43]',
    text: 'text-[#3C3463] dark:text-[#C5BCEB]',
  },
  {
    bg: 'bg-[#F3E5DE] dark:bg-[#3C2E28]',
    text: 'text-[#5E3A2B] dark:text-[#E5BEAC]',
  },
  {
    bg: 'bg-[#F2E2E9] dark:bg-[#3C2A33]',
    text: 'text-[#5F3246] dark:text-[#E6B8CC]',
  },
  {
    bg: 'bg-[#F1ECDB] dark:bg-[#3A3525]',
    text: 'text-[#584D24] dark:text-[#E0D19E]',
  },
];

export function getAvatarTone(seed: string): PastelAvatarTone {
  let hash = 0;
  for (let i = 0; i < seed.length; i++) {
    hash = (hash * 31 + seed.charCodeAt(i)) | 0;
  }
  const index = Math.abs(hash) % PASTEL_AVATAR_TONES.length;
  return PASTEL_AVATAR_TONES[index];
}

export function getInitials(name: string): string {
  const cleaned = name.trim();
  if (!cleaned) return '?';
  const parts = cleaned.split(/\s+/).filter(Boolean);
  if (parts.length === 1) {
    return parts[0].slice(0, 2).toUpperCase();
  }
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export function getPlatformMeta(platform: Platform): {
  label: string;
  textClass: string;
  dotColor: string;
} {
  switch (platform) {
    case 'whatsapp':
      return {
        label: 'WhatsApp',
        textClass: 'text-[#3A755C] dark:text-[#86C3A6]',
        dotColor: '#6EB092',
      };
    case 'telegram':
      return {
        label: 'Telegram',
        textClass: 'text-[#3B6C94] dark:text-[#88BBE4]',
        dotColor: '#72A8D4',
      };
    default:
      return {
        label: 'Direct',
        textClass: 'text-[#5F5691] dark:text-[#B3ABE0]',
        dotColor: '#988FD1',
      };
  }
}

export function formatTime(date: Date): string {
  return date.toLocaleTimeString(undefined, {
    hour: 'numeric',
    minute: '2-digit',
  });
}

export function formatListDate(date: Date): string {
  const now = new Date();
  const isToday =
    date.getFullYear() === now.getFullYear() &&
    date.getMonth() === now.getMonth() &&
    date.getDate() === now.getDate();

  if (isToday) {
    return formatTime(date);
  }

  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  const isYesterday =
    date.getFullYear() === yesterday.getFullYear() &&
    date.getMonth() === yesterday.getMonth() &&
    date.getDate() === yesterday.getDate();

  if (isYesterday) return 'Yesterday';

  const sameYear = date.getFullYear() === now.getFullYear();
  return date.toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    ...(sameYear ? {} : { year: 'numeric' }),
  });
}

export function formatDividerDate(date: Date): string {
  const now = new Date();
  const isToday =
    date.getFullYear() === now.getFullYear() &&
    date.getMonth() === now.getMonth() &&
    date.getDate() === now.getDate();
  if (isToday) return 'Today';

  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  const isYesterday =
    date.getFullYear() === yesterday.getFullYear() &&
    date.getMonth() === yesterday.getMonth() &&
    date.getDate() === yesterday.getDate();
  if (isYesterday) return 'Yesterday';

  return date.toLocaleDateString(undefined, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: date.getFullYear() === now.getFullYear() ? undefined : 'numeric',
  });
}

export function isSameDay(a: Date, b: Date): boolean {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}
