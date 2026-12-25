import type { User } from 'firebase/auth';
import {
  Archive,
  LogOut,
  MessageSquarePlus,
  Search,
  Upload,
  UserPlus,
  X,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { formatListDate, getAvatarTone, getInitials, getPlatformMeta } from '../lib/pastel';
import type { Conversation, Platform } from '../types/chat';
import { LogoMark } from './Logo';
import { ThemeToggle } from './ThemeToggle';

type FilterTab = 'all' | Platform | 'archived';

interface SidebarProps {
  user: User;
  conversations: Conversation[];
  selectedId: string | null;
  loading: boolean;
  isDark: boolean;
  onToggleTheme: () => void;
  onSelect: (id: string) => void;
  onOpenImport: () => void;
  onOpenNew: () => void;
  onOpenJoin: () => void;
  onSignOut: () => void;
}

const FILTER_TABS: Array<{ id: FilterTab; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'whatsapp', label: 'WhatsApp' },
  { id: 'telegram', label: 'Telegram' },
  { id: 'direct', label: 'Direct' },
];

export function Sidebar({
  user,
  conversations,
  selectedId,
  loading,
  isDark,
  onToggleTheme,
  onSelect,
  onOpenImport,
  onOpenNew,
  onOpenJoin,
  onSignOut,
}: SidebarProps) {
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<FilterTab>('all');

  const archivedCount = useMemo(
    () => conversations.filter((c) => c.isArchived).length,
    [conversations],
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return conversations.filter((conv) => {
      if (filter === 'archived') {
        if (!conv.isArchived) return false;
      } else {
        if (conv.isArchived) return false;
        if (filter !== 'all' && conv.platform !== filter) return false;
      }
      if (!q) return true;
      return (
        conv.title.toLowerCase().includes(q) ||
        conv.lastMessageText.toLowerCase().includes(q) ||
        conv.participants.some((p) => p.toLowerCase().includes(q))
      );
    });
  }, [conversations, filter, search]);

  const userName = user.displayName || user.email?.split('@')[0] || 'Account';
  const userTone = getAvatarTone(user.uid);

  return (
    <aside className="flex h-full w-full flex-col bg-[#F1F3F7] dark:bg-[#151922] border-r border-[#E4E8F0] dark:border-[#232936]">
      {/* Top header row */}
      <div className="flex h-16 shrink-0 items-center justify-between px-4 border-b border-[#E4E8F0] dark:border-[#232936]">
        <div className="flex items-center gap-2.5 min-w-0">
          <LogoMark className="h-7 w-7 shrink-0" />
          <span className="font-display text-lg font-semibold tracking-tight text-[#1D2430] dark:text-[#ECEFF4] whitespace-nowrap">
            Woven
          </span>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <ThemeToggle isDark={isDark} onToggle={onToggleTheme} />
          <button
            type="button"
            onClick={onOpenImport}
            className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-[#466B60] dark:bg-[#8BB8A8] px-3 text-xs font-medium text-white dark:text-[#11211B] transition-opacity hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#466B60] whitespace-nowrap shrink-0"
          >
            <Upload className="h-3.5 w-3.5 shrink-0" strokeWidth={2} />
            Import
          </button>
        </div>
      </div>

      {/* Search & filter controls */}
      <div className="shrink-0 space-y-2.5 px-3 pt-3 pb-2">
        <div className="relative">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#808A9C] dark:text-[#6E788A]"
            strokeWidth={1.75}
          />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search chats…"
            aria-label="Search conversations"
            className="w-full rounded-xl bg-white dark:bg-[#1C212C] border border-[#E2E6EE] dark:border-[#272E3D] py-2 pl-9 pr-8 text-sm text-[#1D2430] dark:text-[#ECEFF4] placeholder:text-[#8A94A6] dark:placeholder:text-[#687285] focus:border-[#78998E] dark:focus:border-[#6D9889] focus:outline-none transition-colors"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch('')}
              aria-label="Clear search"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-0.5 text-[#808A9C] hover:text-[#1D2430] dark:hover:text-[#ECEFF4]"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        <div className="flex items-center gap-0.5 rounded-xl bg-[#E7EAF1] dark:bg-[#1D222E] p-1">
          {FILTER_TABS.map((tab) => {
            const active = filter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilter(tab.id)}
                className={`flex-1 rounded-lg px-2 py-1.5 text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-white dark:bg-[#2A3142] text-[#1D2430] dark:text-[#ECEFF4] shadow-[0_1px_2px_rgba(15,23,42,0.06)]'
                    : 'text-[#626C7E] dark:text-[#8F99AC] hover:text-[#1D2430] dark:hover:text-[#ECEFF4]'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {archivedCount > 0 && (
          <button
            type="button"
            onClick={() => setFilter(filter === 'archived' ? 'all' : 'archived')}
            className={`flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-xs transition-colors ${
              filter === 'archived'
                ? 'bg-[#E5EAE7] dark:bg-[#22312B] text-[#264237] dark:text-[#A9D6C3]'
                : 'text-[#697488] dark:text-[#8A94A8] hover:bg-[#E7EAF1] dark:hover:bg-[#1D222E]'
            }`}
          >
            <span className="inline-flex items-center gap-1.5">
              <Archive className="h-3.5 w-3.5" strokeWidth={1.75} />
              Archived
            </span>
            <span className="font-mono text-[11px] tabular-nums">{archivedCount}</span>
          </button>
        )}
      </div>

      {/* Conversation list */}
      <div className="flex-1 overflow-y-auto px-2 py-1.5 space-y-0.5">
        {loading ? (
          <div className="space-y-1.5 px-1 pt-1">
            {[0, 1, 2, 3].map((i) => (
              <div
                key={i}
                className="flex items-center gap-3 rounded-xl px-2.5 py-3 animate-pulse"
              >
                <div className="h-10 w-10 shrink-0 rounded-full bg-[#E3E7EF] dark:bg-[#212734]" />
                <div className="flex-1 space-y-2">
                  <div className="h-3.5 w-28 rounded bg-[#E3E7EF] dark:bg-[#212734]" />
                  <div className="h-3 w-44 rounded bg-[#E8ECF3] dark:bg-[#1D2330]" />
                </div>
              </div>
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="px-4 py-12 text-center space-y-2">
            <p className="text-sm font-medium text-[#465063] dark:text-[#B8C1D1]">
              {search
                ? 'No matching chats'
                : filter === 'archived'
                ? 'No archived chats'
                : 'No chats yet'}
            </p>
            <p className="text-xs leading-relaxed text-[#7A8497] dark:text-[#788296]">
              {search
                ? 'Try a different name or keyword.'
                : 'Import a WhatsApp .txt or Telegram .json export to get started.'}
            </p>
          </div>
        ) : (
          filtered.map((conv) => {
            const isSelected = conv.id === selectedId;
            const tone = getAvatarTone(conv.title);
            const platformMeta = getPlatformMeta(conv.platform);
            const timeLabel = conv.lastMessageAt
              ? formatListDate(conv.lastMessageAt.toDate())
              : '';

            return (
              <button
                key={conv.id}
                type="button"
                onClick={() => onSelect(conv.id)}
                className={`flex w-full items-start gap-3 rounded-xl px-2.5 py-2.5 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#466B60] ${
                  isSelected
                    ? 'bg-[#E4EFEA] dark:bg-[#20302A]'
                    : 'hover:bg-[#E8EBF2] dark:hover:bg-[#1C222E]'
                }`}
              >
                <div
                  className={`mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-xs font-semibold ${tone.bg} ${tone.text}`}
                >
                  {getInitials(conv.title)}
                </div>

                <div className="min-w-0 flex-1">
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="truncate text-sm font-medium text-[#1D2430] dark:text-[#ECEFF4]">
                      {conv.title}
                    </span>
                    <span className="shrink-0 font-mono text-[11px] tabular-nums text-[#7C8699] dark:text-[#788296]">
                      {timeLabel}
                    </span>
                  </div>

                  <p className="mt-0.5 truncate text-xs text-[#616C80] dark:text-[#909AAF]">
                    {conv.lastMessageText
                      ? conv.lastMessageSender
                        ? `${conv.lastMessageSender}: ${conv.lastMessageText}`
                        : conv.lastMessageText
                      : 'No messages yet'}
                  </p>

                  <div className="mt-1 flex items-center gap-1.5 text-[11px] text-[#7D879A] dark:text-[#747E93]">
                    <span className={platformMeta.textClass}>{platformMeta.label}</span>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">
                      {conv.messageCount} {conv.messageCount === 1 ? 'msg' : 'msgs'}
                    </span>
                    {conv.memberIds.length > 1 && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>Shared</span>
                      </>
                    )}
                  </div>
                </div>
              </button>
            );
          })
        )}
      </div>

      {/* Bottom quick actions & account bar */}
      <div className="shrink-0 border-t border-[#E4E8F0] dark:border-[#232936] p-3 space-y-2.5">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onOpenNew}
            className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-white dark:bg-[#1C212C] border border-[#E2E6EE] dark:border-[#293040] px-2.5 py-2 text-xs font-medium text-[#2A3342] dark:text-[#DCE2EC] hover:bg-[#F7F9FC] dark:hover:bg-[#232936] transition-colors whitespace-nowrap"
          >
            <MessageSquarePlus className="h-3.5 w-3.5 shrink-0" strokeWidth={1.75} />
            New chat
          </button>
          <button
            type="button"
            onClick={onOpenJoin}
            className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-white dark:bg-[#1C212C] border border-[#E2E6EE] dark:border-[#293040] px-2.5 py-2 text-xs font-medium text-[#2A3342] dark:text-[#DCE2EC] hover:bg-[#F7F9FC] dark:hover:bg-[#232936] transition-colors whitespace-nowrap"
          >
            <UserPlus className="h-3.5 w-3.5 shrink-0" strokeWidth={1.75} />
            Join code
          </button>
        </div>

        <div className="flex items-center justify-between gap-2 px-1">
          <div className="flex items-center gap-2.5 min-w-0">
            {user.photoURL ? (
              <img
                src={user.photoURL}
                alt={userName}
                referrerPolicy="no-referrer"
                className="h-7 w-7 rounded-full object-cover shrink-0"
              />
            ) : (
              <div
                className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[11px] font-semibold ${userTone.bg} ${userTone.text}`}
              >
                {getInitials(userName)}
              </div>
            )}
            <span className="truncate text-xs font-medium text-[#3E4759] dark:text-[#C5CDDC]">
              {userName}
            </span>
          </div>

          <button
            type="button"
            onClick={onSignOut}
            aria-label="Sign out"
            title="Sign out"
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[#758093] dark:text-[#8690A4] hover:bg-[#E4E8F0] dark:hover:bg-[#222836] hover:text-[#1D2430] dark:hover:text-[#ECEFF4] transition-colors"
          >
            <LogOut className="h-4 w-4" strokeWidth={1.75} />
          </button>
        </div>
      </div>
    </aside>
  );
}
