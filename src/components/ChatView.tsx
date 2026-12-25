import type { User } from 'firebase/auth';
import {
  Archive,
  ArchiveRestore,
  ChevronLeft,
  ChevronUp,
  Image as ImageIcon,
  MessageSquarePlus,
  MoreHorizontal,
  Pencil,
  Reply,
  Search,
  Send,
  Share2,
  Trash2,
  Upload,
  UserCheck,
  UserPlus,
  X,
} from 'lucide-react';
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
} from 'react';
import {
  formatDividerDate,
  formatTime,
  getAvatarTone,
  getInitials,
  getPlatformMeta,
  isSameDay,
} from '../lib/pastel';
import {
  BLUEPRINT_LIMITS,
  type ChatMessage,
  type Conversation,
  type ReplyTarget,
} from '../types/chat';
import { LogoMark } from './Logo';

interface ChatViewProps {
  user: User;
  conversation: Conversation | null;
  messages: ChatMessage[];
  loadingMessages: boolean;
  hasEarlier: boolean;
  loadingEarlier: boolean;
  onLoadEarlier: () => void;
  onSendMessage: (text: string, replyTo: ReplyTarget | null) => Promise<void>;
  onDeleteMessage: (messageId: string) => void;
  onBackMobile: () => void;
  onOpenImport: () => void;
  onOpenImportMore: () => void;
  onOpenNew: () => void;
  onOpenJoin: () => void;
  onOpenShare: () => void;
  onOpenRename: () => void;
  onOpenSwitchSelf: () => void;
  onToggleArchive: () => void;
  onRequestDeleteConversation: () => void;
}

export function ChatView({
  user,
  conversation,
  messages,
  loadingMessages,
  hasEarlier,
  loadingEarlier,
  onLoadEarlier,
  onSendMessage,
  onDeleteMessage,
  onBackMobile,
  onOpenImport,
  onOpenImportMore,
  onOpenNew,
  onOpenJoin,
  onOpenShare,
  onOpenRename,
  onOpenSwitchSelf,
  onToggleArchive,
  onRequestDeleteConversation,
}: ChatViewProps) {
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [replyTo, setReplyTo] = useState<ReplyTarget | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  const bottomRef = useRef<HTMLDivElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);
  const prevConvIdRef = useRef<string | null>(null);
  const prevMsgCountRef = useRef<number>(0);

  // Close dropdown menu when clicking outside
  useEffect(() => {
    if (!menuOpen) return;
    const handleClick = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, [menuOpen]);

  // Reset local transient state on conversation change
  useEffect(() => {
    setDraft('');
    setReplyTo(null);
    setMenuOpen(false);
    setSearchOpen(false);
    setSearchQuery('');
  }, [conversation?.id]);

  // Auto-scroll to bottom on initial load or when a new message arrives at the end
  useEffect(() => {
    if (!conversation) return;
    const isNewConv = prevConvIdRef.current !== conversation.id;
    const grew = messages.length > prevMsgCountRef.current;

    if ((isNewConv && messages.length > 0) || (grew && !loadingEarlier)) {
      bottomRef.current?.scrollIntoView({ behavior: isNewConv ? 'auto' : 'smooth' });
    }
    prevConvIdRef.current = conversation.id;
    prevMsgCountRef.current = messages.length;
  }, [conversation, messages.length, loadingEarlier]);

  // Auto-resize textarea smoothly
  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 148)}px`;
  }, [draft]);

  const sortedMessages = useMemo(() => {
    return [...messages].sort((a, b) => {
      const ta = a.sentAt ? a.sentAt.toMillis() : Date.now();
      const tb = b.sentAt ? b.sentAt.toMillis() : Date.now();
      if (ta !== tb) return ta - tb;
      return a.seq - b.seq;
    });
  }, [messages]);

  const displayedMessages = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return sortedMessages;
    return sortedMessages.filter(
      (m) =>
        m.text.toLowerCase().includes(q) ||
        m.senderName.toLowerCase().includes(q),
    );
  }, [sortedMessages, searchQuery]);

  if (!conversation) {
    return (
      <main className="flex flex-1 flex-col items-center justify-center bg-[#F6F7FA] dark:bg-[#11141B] px-6">
        <div className="w-full max-w-md text-center space-y-6">
          <div className="mx-auto flex justify-center">
            <LogoMark className="h-12 w-12" />
          </div>
          <div className="space-y-2">
            <h1
              className="font-display text-2xl font-semibold tracking-tight text-[#1D2430] dark:text-[#ECEFF4]"
              style={{ textWrap: 'balance' }}
            >
              Your chats, all in one calm place
            </h1>
            <p className="text-sm leading-relaxed text-[#616C80] dark:text-[#929CB0]">
              Select a conversation from the left, or import a WhatsApp or Telegram export to continue texting.
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
            <button
              type="button"
              onClick={onOpenImport}
              className="inline-flex items-center gap-2 rounded-xl bg-[#466B60] dark:bg-[#8BB8A8] px-5 py-2.5 text-sm font-medium text-white dark:text-[#11211B] transition-opacity hover:opacity-90 whitespace-nowrap"
            >
              <Upload className="h-4 w-4" strokeWidth={1.75} />
              Import chat
            </button>
            <button
              type="button"
              onClick={onOpenNew}
              className="inline-flex items-center gap-2 rounded-xl bg-white dark:bg-[#191E28] border border-[#E2E6EE] dark:border-[#272E3E] px-4 py-2.5 text-sm font-medium text-[#2A3342] dark:text-[#DFE4EE] hover:bg-[#F2F4F8] dark:hover:bg-[#222836] transition-colors whitespace-nowrap"
            >
              <MessageSquarePlus className="h-4 w-4" strokeWidth={1.75} />
              New chat
            </button>
            <button
              type="button"
              onClick={onOpenJoin}
              className="inline-flex items-center gap-2 rounded-xl px-3.5 py-2.5 text-sm font-medium text-[#5A6478] dark:text-[#96A0B5] hover:bg-[#ECEFF5] dark:hover:bg-[#1D2330] transition-colors whitespace-nowrap"
            >
              <UserPlus className="h-4 w-4" strokeWidth={1.75} />
              Join with code
            </button>
          </div>
        </div>
      </main>
    );
  }

  const isOwner = conversation.ownerId === user.uid;
  const platformMeta = getPlatformMeta(conversation.platform);
  const avatarTone = getAvatarTone(conversation.title);
  const isGroup = conversation.participants.length > 2 || conversation.memberIds.length > 2;

  const isOutgoingMessage = (msg: ChatMessage) => {
    if (msg.source === 'live') {
      return msg.authorUid === user.uid;
    }
    return (
      msg.senderName.trim().toLowerCase() ===
      conversation.selfSenderName.trim().toLowerCase()
    );
  };

  const handleSubmit = async () => {
    const trimmed = draft.trim();
    if (!trimmed || sending) return;
    setSending(true);
    try {
      const currentReply = replyTo;
      setDraft('');
      setReplyTo(null);
      await onSendMessage(trimmed, currentReply);
      textareaRef.current?.focus();
    } finally {
      setSending(false);
    }
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      void handleSubmit();
    }
  };

  // Find the first index where live messages begin after imported history
  let firstLiveAfterImportIdx = -1;
  for (let i = 1; i < displayedMessages.length; i++) {
    if (
      displayedMessages[i].source === 'live' &&
      displayedMessages[i - 1].source !== 'live'
    ) {
      firstLiveAfterImportIdx = i;
      break;
    }
  }

  const outgoingBubbleClass =
    conversation.platform === 'telegram'
      ? 'bg-[#DCEAF6] text-[#1C364D] dark:bg-[#223548] dark:text-[#DFEDF9]'
      : conversation.platform === 'direct'
      ? 'bg-[#E6E2F5] text-[#2B2549] dark:bg-[#302B46] dark:text-[#E8E4F8]'
      : 'bg-[#D6EADF] text-[#173227] dark:bg-[#233A31] dark:text-[#E2F1EA]';

  return (
    <main className="flex flex-1 flex-col min-w-0 bg-[#F6F7FA] dark:bg-[#11141B]">
      {/* Single-row calm conversation header */}
      <header className="flex h-16 shrink-0 items-center justify-between gap-4 border-b border-[#E4E8F0] dark:border-[#232936] bg-white/85 dark:bg-[#151922]/90 backdrop-blur-sm px-4 sm:px-6 z-20">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onBackMobile}
            aria-label="Back to chats"
            className="md:hidden -ml-1.5 inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-[#5C6677] dark:text-[#98A2B3] hover:bg-[#ECEFF5] dark:hover:bg-[#222836]"
          >
            <ChevronLeft className="h-5 w-5" />
          </button>

          <div
            className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-xs font-semibold ${avatarTone.bg} ${avatarTone.text}`}
          >
            {getInitials(conversation.title)}
          </div>

          <div className="min-w-0">
            <h2 className="truncate font-display text-[15px] font-semibold tracking-tight text-[#1D2430] dark:text-[#ECEFF4]">
              {conversation.title}
            </h2>
            <div className="flex items-center gap-1.5 text-xs text-[#737E92] dark:text-[#8690A5] truncate">
              <span className={platformMeta.textClass}>{platformMeta.label}</span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">
                {conversation.messageCount} {conversation.messageCount === 1 ? 'message' : 'messages'}
              </span>
              {conversation.memberIds.length > 1 && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="tabular-nums">{conversation.memberIds.length} joined</span>
                </>
              )}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => {
              setSearchOpen((prev) => !prev);
              setSearchQuery('');
            }}
            aria-label="Search messages"
            title="Search messages"
            className={`inline-flex h-9 w-9 items-center justify-center rounded-xl transition-colors ${
              searchOpen
                ? 'bg-[#E4EFEA] dark:bg-[#22342C] text-[#28473B] dark:text-[#A9D6C3]'
                : 'text-[#5C6677] dark:text-[#98A2B3] hover:bg-[#ECEFF5] dark:hover:bg-[#222836]'
            }`}
          >
            <Search className="h-[18px] w-[18px]" strokeWidth={1.75} />
          </button>

          <div className="relative" ref={menuRef}>
            <button
              type="button"
              onClick={() => setMenuOpen((prev) => !prev)}
              aria-label="Conversation options"
              className="inline-flex h-9 w-9 items-center justify-center rounded-xl text-[#5C6677] dark:text-[#98A2B3] hover:bg-[#ECEFF5] dark:hover:bg-[#222836] transition-colors"
            >
              <MoreHorizontal className="h-5 w-5" strokeWidth={1.75} />
            </button>

            {menuOpen && (
              <div className="absolute right-0 mt-1.5 w-52 rounded-xl bg-white dark:bg-[#1B202B] border border-[#E4E8F0] dark:border-[#293040] py-1.5 shadow-[0_10px_30px_rgba(15,23,42,0.08)] dark:shadow-[0_12px_32px_rgba(0,0,0,0.4)] z-30">
                {isOwner && (
                  <>
                    <MenuButton
                      icon={Share2}
                      label="Share invite code"
                      onClick={() => {
                        setMenuOpen(false);
                        onOpenShare();
                      }}
                    />
                    <MenuButton
                      icon={Upload}
                      label="Import more history"
                      onClick={() => {
                        setMenuOpen(false);
                        onOpenImportMore();
                      }}
                    />
                    <MenuButton
                      icon={Pencil}
                      label="Rename chat"
                      onClick={() => {
                        setMenuOpen(false);
                        onOpenRename();
                      }}
                    />
                    {conversation.participants.length > 0 && (
                      <MenuButton
                        icon={UserCheck}
                        label="Change who is me"
                        onClick={() => {
                          setMenuOpen(false);
                          onOpenSwitchSelf();
                        }}
                      />
                    )}
                    <MenuButton
                      icon={conversation.isArchived ? ArchiveRestore : Archive}
                      label={conversation.isArchived ? 'Unarchive chat' : 'Archive chat'}
                      onClick={() => {
                        setMenuOpen(false);
                        onToggleArchive();
                      }}
                    />
                    <div className="my-1 h-px bg-[#EDF0F5] dark:bg-[#262D3B]" />
                    <MenuButton
                      icon={Trash2}
                      label="Delete conversation"
                      danger
                      onClick={() => {
                        setMenuOpen(false);
                        onRequestDeleteConversation();
                      }}
                    />
                  </>
                )}
                {!isOwner && (
                  <p className="px-3.5 py-2 text-xs text-[#788296] dark:text-[#848FA4]">
                    Shared by the conversation owner.
                  </p>
                )}
              </div>
            )}
          </div>
        </div>
      </header>

      {/* Expandable inline message search bar */}
      {searchOpen && (
        <div className="shrink-0 border-b border-[#E4E8F0] dark:border-[#232936] bg-white/70 dark:bg-[#151922]/70 px-4 sm:px-6 py-2.5">
          <div className="mx-auto flex max-w-3xl items-center gap-2">
            <Search className="h-4 w-4 text-[#808A9C]" strokeWidth={1.75} />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              autoFocus
              placeholder="Find a message in this chat…"
              className="flex-1 bg-transparent text-sm text-[#1D2430] dark:text-[#ECEFF4] placeholder:text-[#8A94A6] dark:placeholder:text-[#6B7589] focus:outline-none"
            />
            {searchQuery && (
              <span className="font-mono text-[11px] tabular-nums text-[#7C8699]">
                {displayedMessages.length} found
              </span>
            )}
            <button
              type="button"
              onClick={() => {
                setSearchOpen(false);
                setSearchQuery('');
              }}
              aria-label="Close message search"
              className="rounded-lg p-1 text-[#788296] hover:text-[#1D2430] dark:hover:text-[#ECEFF4]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      {/* Scrollable message stream */}
      <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-6">
        <div className="mx-auto max-w-3xl space-y-1">
          {hasEarlier && !searchQuery && (
            <div className="flex justify-center pb-4">
              <button
                type="button"
                onClick={onLoadEarlier}
                disabled={loadingEarlier}
                className="inline-flex items-center gap-1.5 rounded-xl bg-white dark:bg-[#1A1F2B] border border-[#E4E8F0] dark:border-[#272E3E] px-3.5 py-1.5 text-xs font-medium text-[#566074] dark:text-[#A1ABBE] hover:bg-[#F2F4F8] dark:hover:bg-[#222836] transition-colors disabled:opacity-60"
              >
                <ChevronUp className="h-3.5 w-3.5" />
                {loadingEarlier ? 'Loading…' : 'Load earlier messages'}
              </button>
            </div>
          )}

          {loadingMessages ? (
            <div className="space-y-4 py-8">
              {[0, 1, 2, 3].map((i) => (
                <div
                  key={i}
                  className={`flex ${i % 2 === 1 ? 'justify-end' : 'justify-start'}`}
                >
                  <div
                    className={`h-11 rounded-2xl animate-pulse bg-[#EAEFF5] dark:bg-[#1B202C] ${
                      i % 2 === 0 ? 'w-64' : 'w-52'
                    }`}
                  />
                </div>
              ))}
            </div>
          ) : displayedMessages.length === 0 ? (
            <div className="py-20 text-center space-y-2">
              <p className="text-sm font-medium text-[#4D576B] dark:text-[#B3BCCB]">
                {searchQuery ? 'No messages match your search' : 'Start the conversation'}
              </p>
              <p className="text-xs text-[#7D879B] dark:text-[#788296]">
                {searchQuery
                  ? 'Try another word or clear the filter.'
                  : 'Send a message below or import history from the menu.'}
              </p>
            </div>
          ) : (
            displayedMessages.map((msg, idx) => {
              const prev = displayedMessages[idx - 1];
              const msgDate = msg.sentAt ? msg.sentAt.toDate() : new Date();
              const prevDate = prev?.sentAt ? prev.sentAt.toDate() : null;
              const showDateDivider = !prevDate || !isSameDay(msgDate, prevDate);
              const showContinuedDivider = !searchQuery && idx === firstLiveAfterImportIdx;

              const outgoing = isOutgoingMessage(msg);
              const isGroupedWithPrev =
                !showDateDivider &&
                !showContinuedDivider &&
                prev &&
                prev.messageType !== 'system' &&
                msg.messageType !== 'system' &&
                prev.senderName === msg.senderName &&
                prev.source === msg.source &&
                msgDate.getTime() - (prevDate?.getTime() ?? 0) < 5 * 60 * 1000;

              const canDelete = isOwner || msg.authorUid === user.uid;

              return (
                <div key={msg.id}>
                  {showDateDivider && (
                    <div className="flex items-center gap-3 py-4">
                      <div className="h-px flex-1 bg-[#E5E9F0] dark:bg-[#222836]" />
                      <span className="text-[11px] font-medium text-[#7A8499] dark:text-[#7B859A] whitespace-nowrap">
                        {formatDividerDate(msgDate)}
                      </span>
                      <div className="h-px flex-1 bg-[#E5E9F0] dark:bg-[#222836]" />
                    </div>
                  )}

                  {showContinuedDivider && (
                    <div className="flex items-center gap-3 py-3.5">
                      <div className="h-px flex-1 bg-[#D6E3DC] dark:bg-[#243830]" />
                      <span className="text-[11px] font-medium text-[#466B60] dark:text-[#8BB8A8] whitespace-nowrap">
                        Imported from {platformMeta.label} · Continued below
                      </span>
                      <div className="h-px flex-1 bg-[#D6E3DC] dark:bg-[#243830]" />
                    </div>
                  )}

                  {msg.messageType === 'system' ? (
                    <div className="py-2 text-center">
                      <span className="text-xs italic text-[#7B8599] dark:text-[#7C869A]">
                        {msg.text}
                      </span>
                    </div>
                  ) : (
                    <div
                      className={`group flex flex-col ${
                        outgoing ? 'items-end' : 'items-start'
                      } ${isGroupedWithPrev ? 'mt-0.5' : 'mt-3'}`}
                    >
                      {!outgoing && isGroup && !isGroupedWithPrev && (
                        <span className="mb-1 ml-1 text-[11px] font-medium text-[#6C778C] dark:text-[#8F99AE]">
                          {msg.senderName}
                        </span>
                      )}

                      <div
                        className={`flex max-w-[85%] sm:max-w-[74%] items-end gap-1.5 ${
                          outgoing ? 'flex-row-reverse' : 'flex-row'
                        }`}
                      >
                        <div
                          className={`rounded-2xl px-3.5 py-2 text-[14px] leading-[1.52] whitespace-pre-wrap break-words ${
                            outgoing
                              ? `${outgoingBubbleClass} rounded-br-md`
                              : 'bg-white dark:bg-[#1B202C] text-[#1E2532] dark:text-[#E7EBF3] border border-[#E6EAF2] dark:border-[#262D3C] rounded-bl-md'
                          }`}
                        >
                          {msg.replyToText && (
                            <div className="mb-1.5 rounded-lg bg-black/[0.045] dark:bg-white/[0.06] px-2.5 py-1.5 text-xs">
                              {msg.replyToSender && (
                                <div className="font-medium opacity-80 truncate">
                                  {msg.replyToSender}
                                </div>
                              )}
                              <div className="opacity-70 line-clamp-2">{msg.replyToText}</div>
                            </div>
                          )}

                          {msg.messageType === 'media' ? (
                            <div className="inline-flex items-center gap-1.5 text-sm italic opacity-85">
                              <ImageIcon className="h-3.5 w-3.5 shrink-0" strokeWidth={1.75} />
                              <span>{msg.mediaLabel || msg.text}</span>
                            </div>
                          ) : (
                            <span>{msg.text}</span>
                          )}

                          <div
                            className={`mt-1 flex items-center justify-end gap-1 font-mono text-[10px] tabular-nums opacity-60`}
                          >
                            <span>{formatTime(msgDate)}</span>
                          </div>
                        </div>

                        {/* Subtle hover-only actions */}
                        <div className="flex items-center gap-0.5 opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity pb-1">
                          <button
                            type="button"
                            onClick={() => {
                              setReplyTo({ senderName: msg.senderName, text: msg.text });
                              textareaRef.current?.focus();
                            }}
                            aria-label="Reply to message"
                            title="Reply"
                            className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-[#7D879B] hover:bg-[#E7EBF2] dark:hover:bg-[#222836] hover:text-[#1D2430] dark:hover:text-[#ECEFF4]"
                          >
                            <Reply className="h-3.5 w-3.5" strokeWidth={1.75} />
                          </button>
                          {canDelete && (
                            <button
                              type="button"
                              onClick={() => onDeleteMessage(msg.id)}
                              aria-label="Delete message"
                              title="Delete"
                              className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-[#7D879B] hover:bg-[#F5E5E5] dark:hover:bg-[#3A2426] hover:text-[#B44A4A] dark:hover:text-[#E59292]"
                            >
                              <Trash2 className="h-3.5 w-3.5" strokeWidth={1.75} />
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              );
            })
          )}
          <div ref={bottomRef} />
        </div>
      </div>

      {/* Calm pinned message composer */}
      <footer className="shrink-0 border-t border-[#E4E8F0] dark:border-[#232936] bg-white/90 dark:bg-[#151922]/90 backdrop-blur-sm px-4 sm:px-6 py-3">
        <div className="mx-auto max-w-3xl space-y-2">
          {replyTo && (
            <div className="flex items-center justify-between gap-3 rounded-xl bg-[#EEF2F7] dark:bg-[#1D2330] px-3.5 py-2 text-xs">
              <div className="min-w-0">
                <span className="font-medium text-[#466B60] dark:text-[#8BB8A8]">
                  Replying to {replyTo.senderName}
                </span>
                <p className="truncate text-[#5E687B] dark:text-[#96A0B5]">{replyTo.text}</p>
              </div>
              <button
                type="button"
                onClick={() => setReplyTo(null)}
                aria-label="Cancel reply"
                className="shrink-0 rounded-lg p-1 text-[#7B8599] hover:text-[#1D2430] dark:hover:text-[#ECEFF4]"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          )}

          <div className="flex items-end gap-2.5 rounded-2xl bg-[#F4F6FA] dark:bg-[#1C212C] border border-[#E2E6EE] dark:border-[#283040] px-3.5 py-2 focus-within:border-[#78998E] dark:focus-within:border-[#6D9889] transition-colors">
            <textarea
              ref={textareaRef}
              rows={1}
              value={draft}
              onChange={(e) => setDraft(e.target.value.slice(0, BLUEPRINT_LIMITS.MESSAGE_TEXT_MAX))}
              onKeyDown={handleKeyDown}
              placeholder={`Message ${conversation.title}…`}
              aria-label="Message input"
              className="max-h-36 flex-1 resize-none bg-transparent py-1.5 text-sm leading-relaxed text-[#1D2430] dark:text-[#ECEFF4] placeholder:text-[#8590A3] dark:placeholder:text-[#687285] focus:outline-none"
            />
            <button
              type="button"
              onClick={() => void handleSubmit()}
              disabled={!draft.trim() || sending}
              aria-label="Send message"
              className="mb-0.5 inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#466B60] dark:bg-[#8BB8A8] text-white dark:text-[#11211B] transition-opacity hover:opacity-90 disabled:opacity-35 disabled:cursor-not-allowed focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#466B60]"
            >
              <Send className="h-4 w-4" strokeWidth={1.9} />
            </button>
          </div>
        </div>
      </footer>
    </main>
  );
}

function MenuButton({
  icon: Icon,
  label,
  onClick,
  danger = false,
}: {
  icon: typeof Share2;
  label: string;
  onClick: () => void;
  danger?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex w-full items-center gap-2.5 px-3.5 py-2 text-left text-xs font-medium transition-colors ${
        danger
          ? 'text-[#B44A4A] dark:text-[#E59292] hover:bg-[#F9EDED] dark:hover:bg-[#332022]'
          : 'text-[#313B4D] dark:text-[#D3DAE7] hover:bg-[#F2F4F8] dark:hover:bg-[#242B3A]'
      }`}
    >
      <Icon className="h-3.5 w-3.5 shrink-0" strokeWidth={1.75} />
      <span className="whitespace-nowrap">{label}</span>
    </button>
  );
}
