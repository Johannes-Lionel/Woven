import { ArrowLeft, FileText, Upload, X } from 'lucide-react';
import { useRef, useState, type DragEvent } from 'react';
import {
  autoParseChatExport,
  getSampleTelegramExport,
  getSampleWhatsAppExport,
  parseTelegramJson,
  parseWhatsAppText,
} from '../lib/chatParsers';
import { formatDividerDate } from '../lib/pastel';
import { BLUEPRINT_LIMITS, type Conversation, type ParsedChatResult } from '../types/chat';

interface ImportModalProps {
  open: boolean;
  targetConversation?: Conversation | null;
  onClose: () => void;
  onConfirmImport: (params: {
    parsed: ParsedChatResult;
    title: string;
    selfSenderName: string;
    targetConversation: Conversation | null;
    onProgress: (saved: number, total: number) => void;
  }) => Promise<void>;
}

type FormatHint = 'auto' | 'whatsapp' | 'telegram';

export function ImportModal({
  open,
  targetConversation = null,
  onClose,
  onConfirmImport,
}: ImportModalProps) {
  const [formatHint, setFormatHint] = useState<FormatHint>('auto');
  const [rawText, setRawText] = useState('');
  const [fileName, setFileName] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [parsed, setParsed] = useState<ParsedChatResult | null>(null);
  const [title, setTitle] = useState('');
  const [selfName, setSelfName] = useState('');
  const [dragging, setDragging] = useState(false);
  const [importing, setImporting] = useState(false);
  const [progress, setProgress] = useState<{ saved: number; total: number } | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  if (!open) return null;

  const clearAndClose = () => {
    setFormatHint('auto');
    setRawText('');
    setFileName('');
    setError(null);
    setParsed(null);
    setTitle('');
    setSelfName('');
    setProgress(null);
    onClose();
  };

  const resetAndClose = () => {
    if (importing) return;
    clearAndClose();
  };

  const runParse = (input: string, hint: FormatHint, name = '') => {
    setError(null);
    try {
      const result =
        hint === 'whatsapp'
          ? parseWhatsAppText(input)
          : hint === 'telegram'
          ? parseTelegramJson(input)
          : autoParseChatExport(input, name);

      setParsed(result);
      setTitle(targetConversation ? targetConversation.title : result.suggestedTitle);
      setSelfName(
        targetConversation
          ? targetConversation.selfSenderName
          : result.participants[result.participants.length - 1] || 'You',
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not parse this chat export.');
    }
  };

  const handleFile = (file: File) => {
    setFileName(file.name);
    const reader = new FileReader();
    reader.onload = () => {
      const content = typeof reader.result === 'string' ? reader.result : '';
      setRawText(content);
      runParse(content, formatHint, file.name);
    };
    reader.onerror = () => {
      setError('Could not read the selected file.');
    };
    reader.readAsText(file);
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) handleFile(file);
  };

  const handleConfirm = async () => {
    if (!parsed || importing) return;
    setImporting(true);
    setError(null);
    setProgress({ saved: 0, total: parsed.messages.length });
    try {
      await onConfirmImport({
        parsed,
        title: title.trim() || parsed.suggestedTitle,
        selfSenderName: selfName || parsed.participants[0] || 'You',
        targetConversation,
        onProgress: (saved, total) => setProgress({ saved, total }),
      });
      setImporting(false);
      clearAndClose();
    } catch (err) {
      setImporting(false);
      setProgress(null);
      setError(err instanceof Error ? err.message : 'Failed to save imported messages.');
    }
  };

  const pct = progress && progress.total > 0 ? Math.round((progress.saved / progress.total) * 100) : 0;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F172A]/35 dark:bg-black/60 backdrop-blur-[2px] p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="import-modal-title"
    >
      <div className="w-full max-w-xl rounded-2xl bg-white dark:bg-[#171B24] border border-[#E4E8F0] dark:border-[#262D3B] shadow-[0_24px_64px_rgba(15,23,42,0.14)] overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#EDF0F5] dark:border-[#232936]">
          <div className="flex items-center gap-2">
            {parsed && !importing && (
              <button
                type="button"
                onClick={() => {
                  setParsed(null);
                  setError(null);
                }}
                aria-label="Back to input"
                className="-ml-1.5 inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#687285] hover:bg-[#F2F4F8] dark:hover:bg-[#222836]"
              >
                <ArrowLeft className="h-4 w-4" />
              </button>
            )}
            <h2
              id="import-modal-title"
              className="font-display text-lg font-semibold text-[#1D2430] dark:text-[#ECEFF4]"
            >
              {targetConversation ? `Import into ${targetConversation.title}` : 'Import chat'}
            </h2>
          </div>

          <button
            type="button"
            onClick={resetAndClose}
            disabled={importing}
            aria-label="Close"
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#758093] hover:bg-[#F2F4F8] dark:hover:bg-[#222836] hover:text-[#1D2430] dark:hover:text-[#ECEFF4] disabled:opacity-40"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="p-6 space-y-5 max-h-[75vh] overflow-y-auto">
          {!parsed ? (
            <>
              {/* Source selector */}
              <div className="flex items-center gap-1 rounded-xl bg-[#F1F3F7] dark:bg-[#1E2330] p-1">
                {(['auto', 'whatsapp', 'telegram'] as const).map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => {
                      setFormatHint(mode);
                      setError(null);
                    }}
                    className={`flex-1 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                      formatHint === mode
                        ? 'bg-white dark:bg-[#2A3142] text-[#1D2430] dark:text-[#ECEFF4] shadow-[0_1px_2px_rgba(15,23,42,0.06)]'
                        : 'text-[#626C7E] dark:text-[#8F99AC] hover:text-[#1D2430] dark:hover:text-[#ECEFF4]'
                    }`}
                  >
                    {mode === 'auto'
                      ? 'Auto-detect'
                      : mode === 'whatsapp'
                      ? 'WhatsApp (.txt)'
                      : 'Telegram (.json)'}
                  </button>
                ))}
              </div>

              {/* Drop zone */}
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragging(true);
                }}
                onDragLeave={() => setDragging(false)}
                onDrop={handleDrop}
                className={`rounded-2xl border border-dashed p-6 text-center transition-colors ${
                  dragging
                    ? 'border-[#466B60] dark:border-[#8BB8A8] bg-[#EEF5F1] dark:bg-[#1F2E28]'
                    : 'border-[#CFD6E3] dark:border-[#2E3648] bg-[#F8FAFC] dark:bg-[#1C212C]'
                }`}
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".txt,.json,text/plain,application/json"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) handleFile(file);
                    e.target.value = '';
                  }}
                />
                <Upload className="mx-auto h-6 w-6 text-[#6B768A] dark:text-[#8690A5]" strokeWidth={1.6} />
                <p className="mt-2.5 text-sm font-medium text-[#2A3342] dark:text-[#DCE2EC]">
                  {fileName ? fileName : 'Drop your export file here'}
                </p>
                <p className="mt-1 text-xs text-[#788296] dark:text-[#7D879B]">
                  WhatsApp “Export Chat” (.txt) or Telegram Desktop JSON (result.json)
                </p>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-white dark:bg-[#262D3B] border border-[#DDE2EC] dark:border-[#343C4E] px-4 py-2 text-xs font-medium text-[#2A3342] dark:text-[#E2E7F0] hover:bg-[#F3F5F9] dark:hover:bg-[#2D3546] transition-colors"
                >
                  <FileText className="h-3.5 w-3.5" strokeWidth={1.75} />
                  Choose file
                </button>
              </div>

              {/* Paste fallback */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label
                    htmlFor="import-paste-area"
                    className="text-xs font-medium text-[#545E72] dark:text-[#98A2B5]"
                  >
                    Or paste exported text
                  </label>
                  <div className="flex items-center gap-3 text-[11px]">
                    <button
                      type="button"
                      onClick={() => {
                        const sample = getSampleWhatsAppExport();
                        setRawText(sample);
                        setFormatHint('whatsapp');
                        setFileName('');
                        setError(null);
                      }}
                      className="text-[#466B60] dark:text-[#8BB8A8] hover:underline"
                    >
                      Try WhatsApp sample
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const sample = getSampleTelegramExport();
                        setRawText(sample);
                        setFormatHint('telegram');
                        setFileName('');
                        setError(null);
                      }}
                      className="text-[#3B6C94] dark:text-[#88BBE4] hover:underline"
                    >
                      Try Telegram sample
                    </button>
                  </div>
                </div>
                <textarea
                  id="import-paste-area"
                  rows={5}
                  value={rawText}
                  onChange={(e) => {
                    setRawText(e.target.value);
                    setError(null);
                  }}
                  placeholder="12/18/25, 09:15 AM - Maya: Morning! Still on for Saturday?"
                  className="w-full rounded-xl bg-[#F8FAFC] dark:bg-[#1C212C] border border-[#E2E6EE] dark:border-[#283040] px-3.5 py-2.5 font-mono text-xs leading-relaxed text-[#1D2430] dark:text-[#ECEFF4] placeholder:text-[#8A94A6] dark:placeholder:text-[#667085] focus:border-[#78998E] focus:outline-none"
                />
              </div>

              {error && (
                <p className="text-xs text-[#B44A4A] dark:text-[#E59292]" role="alert">
                  {error}
                </p>
              )}

              <div className="flex items-center justify-end gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={resetAndClose}
                  className="rounded-xl px-4 py-2 text-sm font-medium text-[#606B7F] dark:text-[#96A0B5] hover:bg-[#F2F4F8] dark:hover:bg-[#222836] transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => runParse(rawText, formatHint, fileName)}
                  disabled={!rawText.trim()}
                  className="rounded-xl bg-[#466B60] dark:bg-[#8BB8A8] px-5 py-2 text-sm font-medium text-white dark:text-[#11211B] transition-opacity hover:opacity-90 disabled:opacity-40"
                >
                  Preview chat
                </button>
              </div>
            </>
          ) : (
            <>
              {/* Summary metadata (unboxed, zero pills) */}
              <div className="flex flex-wrap items-center gap-2 text-xs text-[#616C80] dark:text-[#96A0B5]">
                <span className="font-medium text-[#1D2430] dark:text-[#ECEFF4]">
                  {parsed.platform === 'whatsapp' ? 'WhatsApp' : 'Telegram'}
                </span>
                <span aria-hidden="true">·</span>
                <span className="tabular-nums">
                  {parsed.messages.length} {parsed.messages.length === 1 ? 'message' : 'messages'}
                </span>
                {parsed.dateRange.start && parsed.dateRange.end && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span>
                      {formatDividerDate(parsed.dateRange.start)} –{' '}
                      {formatDividerDate(parsed.dateRange.end)}
                    </span>
                  </>
                )}
              </div>

              {parsed.truncated && (
                <p className="rounded-xl bg-[#F4EFE4] dark:bg-[#2F2A1F] px-3.5 py-2.5 text-xs text-[#6B5A2C] dark:text-[#E0CA93]">
                  Found {parsed.totalFound} messages. Importing the most recent{' '}
                  {BLUEPRINT_LIMITS.MAX_IMPORT_MESSAGES} so your chat stays fast and clean.
                </p>
              )}

              {/* Title input (only when creating a new conversation) */}
              {!targetConversation && (
                <div className="space-y-1.5">
                  <label
                    htmlFor="import-chat-title"
                    className="text-xs font-medium text-[#545E72] dark:text-[#98A2B5]"
                  >
                    Conversation name
                  </label>
                  <input
                    id="import-chat-title"
                    type="text"
                    value={title}
                    onChange={(e) => setTitle(e.target.value.slice(0, BLUEPRINT_LIMITS.TITLE_MAX))}
                    className="w-full rounded-xl bg-[#F8FAFC] dark:bg-[#1C212C] border border-[#E2E6EE] dark:border-[#283040] px-3.5 py-2 text-sm text-[#1D2430] dark:text-[#ECEFF4] focus:border-[#78998E] focus:outline-none"
                  />
                </div>
              )}

              {/* Participant selector: Who are you? */}
              <div className="space-y-2">
                <span className="block text-xs font-medium text-[#545E72] dark:text-[#98A2B5]">
                  Which name is you?
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {parsed.participants.map((person) => {
                    const active = selfName === person;
                    return (
                      <button
                        key={person}
                        type="button"
                        onClick={() => setSelfName(person)}
                        className={`rounded-xl px-3.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                          active
                            ? 'bg-[#D6EADF] dark:bg-[#243C33] text-[#173227] dark:text-[#DDF0E7]'
                            : 'bg-[#F1F3F7] dark:bg-[#1E2430] text-[#556074] dark:text-[#9AA4B8] hover:bg-[#E7EBF2] dark:hover:bg-[#262D3D]'
                        }`}
                      >
                        {person}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Compact message preview */}
              <div className="rounded-xl bg-[#F6F7FA] dark:bg-[#11141B] border border-[#E9EDF4] dark:border-[#232936] p-3.5 space-y-2">
                {parsed.messages.slice(0, 4).map((m, idx) => {
                  const isMe = m.senderName === selfName;
                  return (
                    <div
                      key={idx}
                      className={`flex ${
                        m.messageType === 'system'
                          ? 'justify-center'
                          : isMe
                          ? 'justify-end'
                          : 'justify-start'
                      }`}
                    >
                      {m.messageType === 'system' ? (
                        <span className="text-[11px] italic text-[#7B8599]">{m.text}</span>
                      ) : (
                        <div
                          className={`max-w-[82%] rounded-xl px-3 py-1.5 text-xs ${
                            isMe
                              ? 'bg-[#D6EADF] dark:bg-[#233A31] text-[#173227] dark:text-[#E2F1EA]'
                              : 'bg-white dark:bg-[#1C212C] text-[#2A3342] dark:text-[#DFE5EE]'
                          }`}
                        >
                          <span className="font-medium opacity-70">{m.senderName}: </span>
                          <span>{m.text.length > 110 ? `${m.text.slice(0, 110)}…` : m.text}</span>
                        </div>
                      )}
                    </div>
                  );
                })}
                {parsed.messages.length > 4 && (
                  <p className="pt-1 text-center text-[11px] text-[#808A9C]">
                    and {parsed.messages.length - 4} more messages
                  </p>
                )}
              </div>

              {importing && progress && (
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs text-[#5B6579] dark:text-[#98A2B5]">
                    <span>Saving messages…</span>
                    <span className="font-mono tabular-nums">{pct}%</span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#E8ECF3] dark:bg-[#232936]">
                    <div
                      className="h-full rounded-full bg-[#466B60] dark:bg-[#8BB8A8] transition-all duration-200"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              )}

              {error && (
                <p className="text-xs text-[#B44A4A] dark:text-[#E59292]" role="alert">
                  {error}
                </p>
              )}

              <div className="flex items-center justify-end gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={resetAndClose}
                  disabled={importing}
                  className="rounded-xl px-4 py-2 text-sm font-medium text-[#606B7F] dark:text-[#96A0B5] hover:bg-[#F2F4F8] dark:hover:bg-[#222836] disabled:opacity-40"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => void handleConfirm()}
                  disabled={importing}
                  className="rounded-xl bg-[#466B60] dark:bg-[#8BB8A8] px-5 py-2 text-sm font-medium text-white dark:text-[#11211B] transition-opacity hover:opacity-90 disabled:opacity-60"
                >
                  {importing
                    ? 'Importing…'
                    : targetConversation
                    ? 'Append messages'
                    : 'Import & open chat'}
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
