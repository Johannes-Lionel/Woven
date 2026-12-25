import { Check, Copy, X } from 'lucide-react';
import { useState } from 'react';
import { BLUEPRINT_LIMITS, type Conversation, type ConversationInvite, type Platform } from '../types/chat';

function ModalShell({
  title,
  onClose,
  children,
}: {
  title: string;
  onClose: () => void;
  children: React.ReactNode;
}) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F172A]/35 dark:bg-black/60 backdrop-blur-[2px] p-4"
      role="dialog"
      aria-modal="true"
    >
      <div className="w-full max-w-md rounded-2xl bg-white dark:bg-[#171B24] border border-[#E4E8F0] dark:border-[#262D3B] shadow-[0_24px_64px_rgba(15,23,42,0.14)] overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-[#EDF0F5] dark:border-[#232936]">
          <h2 className="font-display text-base font-semibold text-[#1D2430] dark:text-[#ECEFF4]">
            {title}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#758093] hover:bg-[#F2F4F8] dark:hover:bg-[#222836]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="p-5">{children}</div>
      </div>
    </div>
  );
}

export function NewChatDialog({
  open,
  onClose,
  onCreate,
}: {
  open: boolean;
  onClose: () => void;
  onCreate: (title: string, platform: Platform) => Promise<void>;
}) {
  const [title, setTitle] = useState('');
  const [platform, setPlatform] = useState<Platform>('direct');
  const [busy, setBusy] = useState(false);

  if (!open) return null;

  const submit = async () => {
    const clean = title.trim();
    if (!clean || busy) return;
    setBusy(true);
    try {
      await onCreate(clean, platform);
      setTitle('');
      setPlatform('direct');
      onClose();
    } finally {
      setBusy(false);
    }
  };

  return (
    <ModalShell title="New conversation" onClose={onClose}>
      <div className="space-y-4">
        <div className="space-y-1.5">
          <label htmlFor="new-chat-title" className="text-xs font-medium text-[#545E72] dark:text-[#98A2B5]">
            Chat name
          </label>
          <input
            id="new-chat-title"
            type="text"
            autoFocus
            value={title}
            onChange={(e) => setTitle(e.target.value.slice(0, BLUEPRINT_LIMITS.TITLE_MAX))}
            onKeyDown={(e) => {
              if (e.key === 'Enter') void submit();
            }}
            placeholder="e.g. Weekend plans"
            className="w-full rounded-xl bg-[#F8FAFC] dark:bg-[#1C212C] border border-[#E2E6EE] dark:border-[#283040] px-3.5 py-2 text-sm text-[#1D2430] dark:text-[#ECEFF4] focus:border-[#78998E] focus:outline-none"
          />
        </div>

        <div className="flex justify-end gap-2 pt-1">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl px-4 py-2 text-sm font-medium text-[#606B7F] dark:text-[#96A0B5] hover:bg-[#F2F4F8] dark:hover:bg-[#222836]"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={!title.trim() || busy}
            onClick={() => void submit()}
            className="rounded-xl bg-[#466B60] dark:bg-[#8BB8A8] px-5 py-2 text-sm font-medium text-white dark:text-[#11211B] hover:opacity-90 disabled:opacity-40"
          >
            {busy ? 'Creating…' : 'Create'}
          </button>
        </div>
      </div>
    </ModalShell>
  );
}

export function ShareInviteDialog({
  open,
  conversation,
  invite,
  busy,
  onClose,
  onCreateInvite,
  onRevokeInvite,
}: {
  open: boolean;
  conversation: Conversation | null;
  invite: ConversationInvite | null;
  busy: boolean;
  onClose: () => void;
  onCreateInvite: () => Promise<void>;
  onRevokeInvite: (code: string) => Promise<void>;
}) {
  const [copied, setCopied] = useState(false);

  if (!open || !conversation) return null;

  const handleCopy = async () => {
    if (!invite) return;
    try {
      await navigator.clipboard.writeText(invite.code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard fallback ignored quietly
    }
  };

  return (
    <ModalShell title="Share invite code" onClose={onClose}>
      <div className="space-y-4">
        <p className="text-xs leading-relaxed text-[#616C80] dark:text-[#96A0B5]">
          Anyone signed into Woven with this code can join <span className="font-medium text-[#1D2430] dark:text-[#ECEFF4]">{conversation.title}</span> and continue texting in real time.
        </p>

        {invite && invite.active ? (
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2 rounded-xl bg-[#F2F5F3] dark:bg-[#1C2824] border border-[#DCE7E1] dark:border-[#2B3D36] px-4 py-3">
              <span className="font-mono text-base font-medium tracking-wider text-[#1F3A30] dark:text-[#BFE2D2]">
                {invite.code}
              </span>
              <button
                type="button"
                onClick={() => void handleCopy()}
                className="inline-flex items-center gap-1.5 rounded-lg bg-white dark:bg-[#273832] px-3 py-1.5 text-xs font-medium text-[#29493C] dark:text-[#CFEADE] hover:opacity-90"
              >
                {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                {copied ? 'Copied' : 'Copy'}
              </button>
            </div>

            <div className="flex items-center justify-between pt-1">
              <button
                type="button"
                disabled={busy}
                onClick={() => void onRevokeInvite(invite.code)}
                className="text-xs font-medium text-[#B44A4A] dark:text-[#E59292] hover:underline disabled:opacity-40"
              >
                Disable code
              </button>
              <button
                type="button"
                onClick={onClose}
                className="rounded-xl bg-[#466B60] dark:bg-[#8BB8A8] px-4 py-2 text-xs font-medium text-white dark:text-[#11211B]"
              >
                Done
              </button>
            </div>
          </div>
        ) : (
          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl px-4 py-2 text-sm font-medium text-[#606B7F] dark:text-[#96A0B5] hover:bg-[#F2F4F8] dark:hover:bg-[#222836]"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => void onCreateInvite()}
              className="rounded-xl bg-[#466B60] dark:bg-[#8BB8A8] px-5 py-2 text-sm font-medium text-white dark:text-[#11211B] hover:opacity-90 disabled:opacity-50"
            >
              {busy ? 'Generating…' : 'Generate code'}
            </button>
          </div>
        )}
      </div>
    </ModalShell>
  );
}

export function JoinByCodeDialog({
  open,
  onClose,
  onPreview,
  onJoin,
}: {
  open: boolean;
  onClose: () => void;
  onPreview: (code: string) => Promise<ConversationInvite | null>;
  onJoin: (invite: ConversationInvite) => Promise<void>;
}) {
  const [code, setCode] = useState('');
  const [preview, setPreview] = useState<ConversationInvite | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  const resetClose = () => {
    setCode('');
    setPreview(null);
    setError(null);
    onClose();
  };

  const handleLookup = async () => {
    const clean = code.trim().toUpperCase();
    if (clean.length < 8) {
      setError('Enter a valid invite code (at least 8 characters).');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const found = await onPreview(clean);
      if (!found) {
        setError('No active conversation was found for this code.');
      } else {
        setPreview(found);
      }
    } catch {
      setError('Unable to check that code right now.');
    } finally {
      setBusy(false);
    }
  };

  const handleJoin = async () => {
    if (!preview || busy) return;
    setBusy(true);
    setError(null);
    try {
      await onJoin(preview);
      resetClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to join conversation.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <ModalShell title="Join with invite code" onClose={resetClose}>
      <div className="space-y-4">
        {!preview ? (
          <>
            <div className="space-y-1.5">
              <label htmlFor="join-code-input" className="text-xs font-medium text-[#545E72] dark:text-[#98A2B5]">
                Invite code
              </label>
              <input
                id="join-code-input"
                type="text"
                autoFocus
                value={code}
                onChange={(e) => {
                  setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9_-]/g, '').slice(0, 32));
                  setError(null);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') void handleLookup();
                }}
                placeholder="ABCD1234EF"
                className="w-full rounded-xl bg-[#F8FAFC] dark:bg-[#1C212C] border border-[#E2E6EE] dark:border-[#283040] px-3.5 py-2.5 font-mono text-sm tracking-wider text-[#1D2430] dark:text-[#ECEFF4] focus:border-[#78998E] focus:outline-none"
              />
            </div>
            {error && <p className="text-xs text-[#B44A4A] dark:text-[#E59292]">{error}</p>}
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={resetClose}
                className="rounded-xl px-4 py-2 text-sm font-medium text-[#606B7F] dark:text-[#96A0B5] hover:bg-[#F2F4F8] dark:hover:bg-[#222836]"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={!code.trim() || busy}
                onClick={() => void handleLookup()}
                className="rounded-xl bg-[#466B60] dark:bg-[#8BB8A8] px-5 py-2 text-sm font-medium text-white dark:text-[#11211B] hover:opacity-90 disabled:opacity-40"
              >
                {busy ? 'Checking…' : 'Find chat'}
              </button>
            </div>
          </>
        ) : (
          <>
            <div className="rounded-xl bg-[#F4F6FA] dark:bg-[#1C212C] p-4 space-y-1">
              <p className="text-sm font-medium text-[#1D2430] dark:text-[#ECEFF4]">
                {preview.title}
              </p>
              <p className="text-xs text-[#6B768B] dark:text-[#909AAF]">
                {preview.platform === 'whatsapp'
                  ? 'WhatsApp import'
                  : preview.platform === 'telegram'
                  ? 'Telegram import'
                  : 'Direct chat'}
              </p>
            </div>
            {error && <p className="text-xs text-[#B44A4A] dark:text-[#E59292]">{error}</p>}
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setPreview(null)}
                className="rounded-xl px-4 py-2 text-sm font-medium text-[#606B7F] dark:text-[#96A0B5] hover:bg-[#F2F4F8] dark:hover:bg-[#222836]"
              >
                Back
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleJoin()}
                className="rounded-xl bg-[#466B60] dark:bg-[#8BB8A8] px-5 py-2 text-sm font-medium text-white dark:text-[#11211B] hover:opacity-90 disabled:opacity-50"
              >
                {busy ? 'Joining…' : 'Join conversation'}
              </button>
            </div>
          </>
        )}
      </div>
    </ModalShell>
  );
}

export function RenameDialog({
  open,
  initialTitle,
  onClose,
  onSave,
}: {
  open: boolean;
  initialTitle: string;
  onClose: () => void;
  onSave: (title: string) => Promise<void>;
}) {
  const [title, setTitle] = useState(initialTitle);
  const [busy, setBusy] = useState(false);

  if (!open) return null;

  const submit = async () => {
    const clean = title.trim();
    if (!clean || busy) return;
    setBusy(true);
    try {
      await onSave(clean);
      onClose();
    } finally {
      setBusy(false);
    }
  };

  return (
    <ModalShell title="Rename conversation" onClose={onClose}>
      <div className="space-y-4">
        <input
          type="text"
          autoFocus
          value={title}
          onChange={(e) => setTitle(e.target.value.slice(0, BLUEPRINT_LIMITS.TITLE_MAX))}
          onKeyDown={(e) => {
            if (e.key === 'Enter') void submit();
          }}
          className="w-full rounded-xl bg-[#F8FAFC] dark:bg-[#1C212C] border border-[#E2E6EE] dark:border-[#283040] px-3.5 py-2 text-sm text-[#1D2430] dark:text-[#ECEFF4] focus:border-[#78998E] focus:outline-none"
        />
        <div className="flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl px-4 py-2 text-sm font-medium text-[#606B7F] dark:text-[#96A0B5] hover:bg-[#F2F4F8] dark:hover:bg-[#222836]"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={!title.trim() || busy}
            onClick={() => void submit()}
            className="rounded-xl bg-[#466B60] dark:bg-[#8BB8A8] px-5 py-2 text-sm font-medium text-white dark:text-[#11211B] disabled:opacity-40"
          >
            Save
          </button>
        </div>
      </div>
    </ModalShell>
  );
}

export function SwitchSelfDialog({
  open,
  participants,
  currentSelf,
  onClose,
  onSave,
}: {
  open: boolean;
  participants: string[];
  currentSelf: string;
  onClose: () => void;
  onSave: (name: string) => Promise<void>;
}) {
  const [selected, setSelected] = useState(currentSelf);
  const [busy, setBusy] = useState(false);

  if (!open) return null;

  const submit = async () => {
    if (!selected || busy) return;
    setBusy(true);
    try {
      await onSave(selected);
      onClose();
    } finally {
      setBusy(false);
    }
  };

  return (
    <ModalShell title="Which imported name is you?" onClose={onClose}>
      <div className="space-y-4">
        <p className="text-xs leading-relaxed text-[#616C80] dark:text-[#96A0B5]">
          Messages from this participant align on the right side as your sent messages.
        </p>
        <div className="flex flex-wrap gap-1.5">
          {participants.map((p) => (
            <button
              key={p}
              type="button"
              onClick={() => setSelected(p)}
              className={`rounded-xl px-3.5 py-1.5 text-xs font-medium transition-colors ${
                selected === p
                  ? 'bg-[#D6EADF] dark:bg-[#243C33] text-[#173227] dark:text-[#DDF0E7]'
                  : 'bg-[#F1F3F7] dark:bg-[#1E2430] text-[#556074] dark:text-[#9AA4B8]'
              }`}
            >
              {p}
            </button>
          ))}
        </div>
        <div className="flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl px-4 py-2 text-sm font-medium text-[#606B7F] dark:text-[#96A0B5] hover:bg-[#F2F4F8] dark:hover:bg-[#222836]"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => void submit()}
            className="rounded-xl bg-[#466B60] dark:bg-[#8BB8A8] px-5 py-2 text-sm font-medium text-white dark:text-[#11211B]"
          >
            Save
          </button>
        </div>
      </div>
    </ModalShell>
  );
}

export function ConfirmDeleteDialog({
  open,
  title,
  onClose,
  onConfirm,
}: {
  open: boolean;
  title: string;
  onClose: () => void;
  onConfirm: () => Promise<void>;
}) {
  const [busy, setBusy] = useState(false);

  if (!open) return null;

  const submit = async () => {
    setBusy(true);
    try {
      await onConfirm();
      onClose();
    } finally {
      setBusy(false);
    }
  };

  return (
    <ModalShell title="Delete conversation?" onClose={onClose}>
      <div className="space-y-4">
        <p className="text-sm leading-relaxed text-[#586276] dark:text-[#9BA5B8]">
          This permanently removes <span className="font-medium text-[#1D2430] dark:text-[#ECEFF4]">{title}</span> and all of its messages.
        </p>
        <div className="flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            disabled={busy}
            className="rounded-xl px-4 py-2 text-sm font-medium text-[#606B7F] dark:text-[#96A0B5] hover:bg-[#F2F4F8] dark:hover:bg-[#222836]"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => void submit()}
            className="rounded-xl bg-[#B85252] dark:bg-[#D17A7A] px-5 py-2 text-sm font-medium text-white dark:text-[#1D0F0F] hover:opacity-90 disabled:opacity-50"
          >
            {busy ? 'Deleting…' : 'Delete'}
          </button>
        </div>
      </div>
    </ModalShell>
  );
}
