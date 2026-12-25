import { onAuthStateChanged, signOut, type User } from 'firebase/auth';
import {
  collection,
  limit,
  limitToLast,
  onSnapshot,
  orderBy,
  query,
  where,
  type QueryDocumentSnapshot,
} from 'firebase/firestore';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ChatView } from './components/ChatView';
import {
  ConfirmDeleteDialog,
  JoinByCodeDialog,
  NewChatDialog,
  RenameDialog,
  ShareInviteDialog,
  SwitchSelfDialog,
} from './components/Dialogs';
import { ErrorBoundary } from './components/ErrorBoundary';
import { ImportModal } from './components/ImportModal';
import { Sidebar } from './components/Sidebar';
import { SignInView } from './components/SignInView';
import {
  createConversation,
  createConversationInvite,
  deleteChatMessage,
  deleteConversationWithMessages,
  ensureUserProfile,
  importMessagesIntoConversation,
  joinConversationByInvite,
  loadEarlierMessages,
  previewInviteCode,
  revokeInviteCode,
  sendLiveMessage,
  updateConversationMeta,
  updateUserTheme,
} from './lib/chatService';
import {
  auth,
  db,
  formatReadableFirestoreError,
  handleFirestoreError,
  OperationType,
  testConnection,
} from './lib/firebase';
import type {
  ChatMessage,
  Conversation,
  ConversationInvite,
  ParsedChatResult,
  Platform,
  ReplyTarget,
} from './types/chat';

const MESSAGE_PAGE_SIZE = 100;

function getInitialDarkMode(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const saved = localStorage.getItem('woven-theme');
    if (saved === 'dark') return true;
    if (saved === 'light') return false;
    return window.matchMedia('(prefers-color-scheme: dark)').matches;
  } catch {
    return false;
  }
}

function WovenApp() {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [isDark, setIsDark] = useState<boolean>(getInitialDarkMode);

  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [loadingConvs, setLoadingConvs] = useState(true);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [mobileShowChat, setMobileShowChat] = useState(false);

  const [liveMessages, setLiveMessages] = useState<ChatMessage[]>([]);
  const [earlierMessages, setEarlierMessages] = useState<ChatMessage[]>([]);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [hasEarlier, setHasEarlier] = useState(false);
  const [loadingEarlier, setLoadingEarlier] = useState(false);
  const oldestDocRef = useRef<QueryDocumentSnapshot | null>(null);

  // Dialog & modal state
  const [importModalOpen, setImportModalOpen] = useState(false);
  const [importTargetConv, setImportTargetConv] = useState<Conversation | null>(null);
  const [newDialogOpen, setNewDialogOpen] = useState(false);
  const [joinDialogOpen, setJoinDialogOpen] = useState(false);
  const [shareDialogOpen, setShareDialogOpen] = useState(false);
  const [shareInvite, setShareInvite] = useState<ConversationInvite | null>(null);
  const [shareBusy, setShareBusy] = useState(false);
  const [renameDialogOpen, setRenameDialogOpen] = useState(false);
  const [switchSelfOpen, setSwitchSelfOpen] = useState(false);
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);

  const [toast, setToast] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const showToast = useCallback((message: string) => {
    setToast(message);
    if (toastTimerRef.current) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
    }, 3200);
  }, []);

  // Sync dark mode class on <html>
  useEffect(() => {
    document.documentElement.classList.toggle('dark', isDark);
    try {
      localStorage.setItem('woven-theme', isDark ? 'dark' : 'light');
    } catch {
      // ignore storage errors
    }
  }, [isDark]);

  // Verify Firestore connectivity on boot
  useEffect(() => {
    void testConnection();
  }, []);

  // Auth readiness gate
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      if (!nextUser) {
        setConversations([]);
        setSelectedId(null);
        setLiveMessages([]);
        setEarlierMessages([]);
        setLoadingConvs(false);
      } else {
        void ensureUserProfile(nextUser, isDark ? 'dark' : 'light')
          .then((profile) => {
            if (profile?.theme === 'dark') setIsDark(true);
            if (profile?.theme === 'light') setIsDark(false);
          })
          .catch(() => {
            // Handled by structured logger inside ensureUserProfile
          });
      }
    });
    return unsubscribe;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Subscribe to conversations list for the authenticated user
  const uid = user?.uid ?? null;
  useEffect(() => {
    if (!authReady || !uid) return;
    setLoadingConvs(true);

    const path = 'conversations';
    const q = query(
      collection(db, path),
      where('memberIds', 'array-contains', uid),
      limit(60),
    );

    const unsubscribe = onSnapshot(
      q,
      (snap) => {
        const list = snap.docs
          .map((d) => d.data() as Conversation)
          .sort((a, b) => {
            const ta = a.lastMessageAt ? a.lastMessageAt.toMillis() : 0;
            const tb = b.lastMessageAt ? b.lastMessageAt.toMillis() : 0;
            return tb - ta;
          });
        setConversations(list);
        setLoadingConvs(false);
        setSelectedId((prev) => {
          if (prev && list.some((c) => c.id === prev)) return prev;
          return prev;
        });
      },
      (error) => {
        setLoadingConvs(false);
        showToast(formatReadableFirestoreError(error));
        handleFirestoreError(error, OperationType.LIST, path);
      },
    );

    return unsubscribe;
  }, [authReady, uid, showToast]);

  // Subscribe to the latest messages of the selected conversation
  useEffect(() => {
    if (!authReady || !uid || !selectedId) {
      setLiveMessages([]);
      setEarlierMessages([]);
      setHasEarlier(false);
      oldestDocRef.current = null;
      return;
    }

    setLoadingMessages(true);
    setEarlierMessages([]);
    oldestDocRef.current = null;

    const path = `conversations/${selectedId}/messages`;
    const q = query(
      collection(db, path),
      orderBy('sentAt', 'asc'),
      limitToLast(MESSAGE_PAGE_SIZE),
    );

    const unsubscribe = onSnapshot(
      q,
      (snap) => {
        const msgs = snap.docs.map((d) => d.data() as ChatMessage);
        setLiveMessages(msgs);
        setLoadingMessages(false);
        if (!oldestDocRef.current && snap.docs.length > 0) {
          oldestDocRef.current = snap.docs[0];
          setHasEarlier(snap.docs.length >= MESSAGE_PAGE_SIZE);
        }
      },
      (error) => {
        setLoadingMessages(false);
        showToast(formatReadableFirestoreError(error));
        handleFirestoreError(error, OperationType.LIST, path);
      },
    );

    return unsubscribe;
  }, [authReady, uid, selectedId, showToast]);

  const selectedConversation = useMemo(
    () => conversations.find((c) => c.id === selectedId) ?? null,
    [conversations, selectedId],
  );

  // Deduplicate merged earlier + live messages cleanly
  const allMessages = useMemo(() => {
    const byId = new Map<string, ChatMessage>();
    for (const m of earlierMessages) byId.set(m.id, m);
    for (const m of liveMessages) byId.set(m.id, m);
    return Array.from(byId.values());
  }, [earlierMessages, liveMessages]);

  const handleToggleTheme = () => {
    const next = !isDark;
    setIsDark(next);
    if (user) {
      void updateUserTheme(user.uid, next ? 'dark' : 'light').catch(() => {
        // Keep local preference even if profile write fails
      });
    }
  };

  const handleSelectConversation = (id: string) => {
    setSelectedId(id);
    setMobileShowChat(true);
    setShareInvite(null);
  };

  const handleLoadEarlier = async () => {
    if (!selectedId || !oldestDocRef.current || loadingEarlier) return;
    setLoadingEarlier(true);
    try {
      const res = await loadEarlierMessages(selectedId, oldestDocRef.current, 60);
      if (res.firstDoc) oldestDocRef.current = res.firstDoc;
      setHasEarlier(res.hasMore);
      if (res.messages.length > 0) {
        setEarlierMessages((prev) => [...res.messages, ...prev]);
      }
    } catch (error) {
      showToast(formatReadableFirestoreError(error));
    } finally {
      setLoadingEarlier(false);
    }
  };

  const handleConfirmImport = async ({
    parsed,
    title,
    selfSenderName,
    targetConversation,
    onProgress,
  }: {
    parsed: ParsedChatResult;
    title: string;
    selfSenderName: string;
    targetConversation: Conversation | null;
    onProgress: (saved: number, total: number) => void;
  }) => {
    if (!user) return;
    let convId = targetConversation?.id ?? '';
    let existingParticipants: string[] = targetConversation?.participants ?? [];
    let existingCount = targetConversation?.messageCount ?? 0;

    if (!convId) {
      convId = await createConversation({
        owner: user,
        title,
        platform: parsed.platform,
        selfSenderName,
        participants: parsed.participants,
      });
      existingParticipants = parsed.participants;
      existingCount = 0;
    }

    const saved = await importMessagesIntoConversation({
      conversationId: convId,
      ownerUid: user.uid,
      source: parsed.platform,
      messages: parsed.messages,
      existingParticipants,
      existingMessageCount: existingCount,
      onProgress,
    });

    setSelectedId(convId);
    setMobileShowChat(true);
    showToast(`Imported ${saved} ${saved === 1 ? 'message' : 'messages'}`);
  };

  const handleCreateDirectChat = async (title: string, platform: Platform) => {
    if (!user) return;
    const displayName = user.displayName || user.email?.split('@')[0] || 'You';
    try {
      const convId = await createConversation({
        owner: user,
        title,
        platform,
        selfSenderName: displayName,
        participants: [displayName],
      });
      setSelectedId(convId);
      setMobileShowChat(true);
      showToast('Conversation created');
    } catch (error) {
      showToast(formatReadableFirestoreError(error));
    }
  };

  const handleSendMessage = async (text: string, replyTo: ReplyTarget | null) => {
    if (!user || !selectedConversation) return;
    const senderName =
      selectedConversation.ownerId === user.uid
        ? selectedConversation.selfSenderName
        : user.displayName || user.email?.split('@')[0] || 'Member';
    try {
      await sendLiveMessage({
        conversation: selectedConversation,
        user,
        senderName,
        text,
        replyTo,
      });
    } catch (error) {
      showToast(formatReadableFirestoreError(error));
    }
  };

  const handleDeleteMessage = async (messageId: string) => {
    if (!selectedId) return;
    try {
      await deleteChatMessage(selectedId, messageId);
      setEarlierMessages((prev) => prev.filter((m) => m.id !== messageId));
      showToast('Message deleted');
    } catch (error) {
      showToast(formatReadableFirestoreError(error));
    }
  };

  const handleCreateInvite = async () => {
    if (!user || !selectedConversation) return;
    setShareBusy(true);
    try {
      const invite = await createConversationInvite(selectedConversation, user.uid);
      setShareInvite(invite);
      showToast('Invite code created');
    } catch (error) {
      showToast(formatReadableFirestoreError(error));
    } finally {
      setShareBusy(false);
    }
  };

  const handleRevokeInvite = async (code: string) => {
    setShareBusy(true);
    try {
      await revokeInviteCode(code);
      setShareInvite(null);
      showToast('Invite code disabled');
    } catch (error) {
      showToast(formatReadableFirestoreError(error));
    } finally {
      setShareBusy(false);
    }
  };

  const handleJoinInvite = async (invite: ConversationInvite) => {
    if (!user) return;
    const convId = await joinConversationByInvite(invite, user);
    setSelectedId(convId);
    setMobileShowChat(true);
    showToast(`Joined ${invite.title}`);
  };

  const handleRename = async (newTitle: string) => {
    if (!selectedConversation) return;
    try {
      await updateConversationMeta(selectedConversation.id, { title: newTitle });
      showToast('Conversation renamed');
    } catch (error) {
      showToast(formatReadableFirestoreError(error));
    }
  };

  const handleSwitchSelf = async (selfName: string) => {
    if (!selectedConversation) return;
    try {
      await updateConversationMeta(selectedConversation.id, { selfSenderName: selfName });
      showToast(`Viewing messages as ${selfName}`);
    } catch (error) {
      showToast(formatReadableFirestoreError(error));
    }
  };

  const handleToggleArchive = async () => {
    if (!selectedConversation) return;
    const next = !selectedConversation.isArchived;
    try {
      await updateConversationMeta(selectedConversation.id, { isArchived: next });
      showToast(next ? 'Chat archived' : 'Chat restored');
      if (next) setSelectedId(null);
    } catch (error) {
      showToast(formatReadableFirestoreError(error));
    }
  };

  const handleDeleteConversation = async () => {
    if (!selectedConversation) return;
    const id = selectedConversation.id;
    try {
      await deleteConversationWithMessages(id);
      setSelectedId(null);
      setMobileShowChat(false);
      showToast('Conversation deleted');
    } catch (error) {
      showToast(formatReadableFirestoreError(error));
    }
  };

  const handleSignOut = async () => {
    try {
      await signOut(auth);
    } catch {
      showToast('Could not sign out right now.');
    }
  };

  if (!authReady) {
    return (
      <div className="min-h-dvh flex items-center justify-center bg-[#F6F7FA] dark:bg-[#11141B]">
        <div className="h-5 w-5 rounded-full border-2 border-[#C8D4CE] dark:border-[#2C3A34] border-t-[#466B60] dark:border-t-[#8BB8A8] animate-spin" />
      </div>
    );
  }

  if (!user) {
    return <SignInView isDark={isDark} onToggleTheme={handleToggleTheme} />;
  }

  return (
    <div className="flex h-dvh w-full overflow-hidden bg-[#F6F7FA] dark:bg-[#11141B] text-[#1D2430] dark:text-[#ECEFF4]">
      {/* Sidebar (full width on mobile list view, fixed 312px on desktop) */}
      <div
        className={`${
          mobileShowChat ? 'hidden md:flex' : 'flex'
        } w-full md:w-[312px] shrink-0 h-full`}
      >
        <Sidebar
          user={user}
          conversations={conversations}
          selectedId={selectedId}
          loading={loadingConvs}
          isDark={isDark}
          onToggleTheme={handleToggleTheme}
          onSelect={handleSelectConversation}
          onOpenImport={() => {
            setImportTargetConv(null);
            setImportModalOpen(true);
          }}
          onOpenNew={() => setNewDialogOpen(true)}
          onOpenJoin={() => setJoinDialogOpen(true)}
          onSignOut={() => void handleSignOut()}
        />
      </div>

      {/* Main chat canvas */}
      <div
        className={`${
          mobileShowChat ? 'flex' : 'hidden md:flex'
        } flex-1 min-w-0 h-full`}
      >
        <ChatView
          user={user}
          conversation={selectedConversation}
          messages={allMessages}
          loadingMessages={loadingMessages}
          hasEarlier={hasEarlier}
          loadingEarlier={loadingEarlier}
          onLoadEarlier={() => void handleLoadEarlier()}
          onSendMessage={handleSendMessage}
          onDeleteMessage={(msgId) => void handleDeleteMessage(msgId)}
          onBackMobile={() => setMobileShowChat(false)}
          onOpenImport={() => {
            setImportTargetConv(null);
            setImportModalOpen(true);
          }}
          onOpenImportMore={() => {
            if (selectedConversation) {
              setImportTargetConv(selectedConversation);
              setImportModalOpen(true);
            }
          }}
          onOpenNew={() => setNewDialogOpen(true)}
          onOpenJoin={() => setJoinDialogOpen(true)}
          onOpenShare={() => setShareDialogOpen(true)}
          onOpenRename={() => setRenameDialogOpen(true)}
          onOpenSwitchSelf={() => setSwitchSelfOpen(true)}
          onToggleArchive={() => void handleToggleArchive()}
          onRequestDeleteConversation={() => setDeleteConfirmOpen(true)}
        />
      </div>

      {/* Modals */}
      <ImportModal
        open={importModalOpen}
        targetConversation={importTargetConv}
        onClose={() => {
          setImportModalOpen(false);
          setImportTargetConv(null);
        }}
        onConfirmImport={handleConfirmImport}
      />

      <NewChatDialog
        open={newDialogOpen}
        onClose={() => setNewDialogOpen(false)}
        onCreate={handleCreateDirectChat}
      />

      <JoinByCodeDialog
        open={joinDialogOpen}
        onClose={() => setJoinDialogOpen(false)}
        onPreview={previewInviteCode}
        onJoin={handleJoinInvite}
      />

      <ShareInviteDialog
        open={shareDialogOpen}
        conversation={selectedConversation}
        invite={shareInvite}
        busy={shareBusy}
        onClose={() => setShareDialogOpen(false)}
        onCreateInvite={handleCreateInvite}
        onRevokeInvite={handleRevokeInvite}
      />

      <RenameDialog
        key={selectedConversation?.id ? `${selectedConversation.id}-${renameDialogOpen}` : 'rename'}
        open={renameDialogOpen && !!selectedConversation}
        initialTitle={selectedConversation?.title ?? ''}
        onClose={() => setRenameDialogOpen(false)}
        onSave={handleRename}
      />

      <SwitchSelfDialog
        key={selectedConversation?.id ? `${selectedConversation.id}-${switchSelfOpen}` : 'self'}
        open={switchSelfOpen && !!selectedConversation}
        participants={selectedConversation?.participants ?? []}
        currentSelf={selectedConversation?.selfSenderName ?? ''}
        onClose={() => setSwitchSelfOpen(false)}
        onSave={handleSwitchSelf}
      />

      <ConfirmDeleteDialog
        open={deleteConfirmOpen && !!selectedConversation}
        title={selectedConversation?.title ?? ''}
        onClose={() => setDeleteConfirmOpen(false)}
        onConfirm={handleDeleteConversation}
      />

      {/* Quiet feedback toast */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 left-1/2 z-50 -translate-x-1/2 rounded-xl bg-[#1F2735] dark:bg-[#ECEFF4] px-4 py-2 text-xs font-medium text-white dark:text-[#141821] shadow-[0_8px_24px_rgba(15,23,42,0.18)] whitespace-nowrap"
        >
          {toast}
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <WovenApp />
    </ErrorBoundary>
  );
}
