import { useState } from 'react';
import { signInWithPopup } from 'firebase/auth';
import { auth, googleProvider } from '../lib/firebase';
import { LogoMark } from './Logo';
import { ThemeToggle } from './ThemeToggle';

interface SignInViewProps {
  isDark: boolean;
  onToggleTheme: () => void;
}

export function SignInView({ isDark, onToggleTheme }: SignInViewProps) {
  const [signingIn, setSigningIn] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSignIn = async () => {
    setSigningIn(true);
    setError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to sign in right now.';
      if (!msg.includes('popup-closed-by-user')) {
        setError('Sign-in was interrupted. Please try again.');
      }
    } finally {
      setSigningIn(false);
    }
  };

  return (
    <div className="min-h-dvh flex flex-col bg-[#F6F7FA] dark:bg-[#11141B] text-[#1D2430] dark:text-[#ECEFF4]">
      <header className="flex items-center justify-between px-6 sm:px-10 py-5">
        <div className="flex items-center gap-2.5">
          <LogoMark className="w-7 h-7" />
          <span className="font-display text-lg font-semibold tracking-tight whitespace-nowrap">
            Woven
          </span>
        </div>
        <ThemeToggle isDark={isDark} onToggle={onToggleTheme} />
      </header>

      <main className="flex-1 flex items-center justify-center px-6 pb-16">
        <div className="w-full max-w-4xl grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-14 items-center">
          {/* Left column: serene headline & sign in */}
          <div className="lg:col-span-6 space-y-6">
            <h1
              className="font-display text-[clamp(2rem,3.6vw,3rem)] font-semibold leading-[1.12] tracking-tight text-[#1D2430] dark:text-[#ECEFF4]"
              style={{ textWrap: 'balance' }}
            >
              Bring your chats together and keep talking.
            </h1>

            <p className="text-[15px] leading-relaxed text-[#5C6677] dark:text-[#98A2B3] max-w-md">
              Import exported WhatsApp and Telegram conversations into a calm, minimal inbox, then pick up right where you left off.
            </p>

            <div className="pt-2 space-y-3">
              <button
                type="button"
                onClick={handleSignIn}
                disabled={signingIn}
                className="inline-flex w-full sm:w-auto items-center justify-center gap-3 rounded-xl bg-[#466B60] dark:bg-[#8BB8A8] px-6 py-3 text-sm font-medium text-white dark:text-[#11211B] transition-opacity hover:opacity-90 disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#466B60] dark:focus-visible:outline-[#8BB8A8] whitespace-nowrap"
              >
                <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                  <path
                    fill="currentColor"
                    d="M21.35 11.1h-9.18v2.73h5.51c-.24 1.43-1.46 3.55-5.51 3.55-3.32 0-6.02-2.75-6.02-6.13s2.7-6.13 6.02-6.13c1.89 0 3.15.81 3.88 1.5l2.64-2.55C17.05 2.52 14.84 1.5 12.17 1.5 6.82 1.5 2.5 5.83 2.5 11.25S6.82 21 12.17 21c5.58 0 9.28-3.92 9.28-9.45 0-.64-.07-1.12-.1-1.45Z"
                  />
                </svg>
                {signingIn ? 'Signing in…' : 'Continue with Google'}
              </button>

              {error && (
                <p className="text-xs text-[#B44A4A] dark:text-[#E59292]" role="alert">
                  {error}
                </p>
              )}

              <p className="text-xs text-[#758093] dark:text-[#7E899B] pt-1">
                WhatsApp .txt · Telegram .json · Private &amp; synced
              </p>
            </div>
          </div>

          {/* Right column: calm abstract pastel chat preview */}
          <div className="lg:col-span-6 hidden sm:block">
            <div className="rounded-2xl bg-white dark:bg-[#171B24] border border-[#E5E9F0] dark:border-[#242B38] p-7 space-y-5">
              <div className="flex items-center justify-between pb-4 border-b border-[#EDF0F5] dark:border-[#222835]">
                <div className="flex items-center gap-3">
                  <div className="h-9 w-9 rounded-full bg-[#DCECE4] dark:bg-[#233830] text-[#234A3C] dark:text-[#A9D6C3] flex items-center justify-center text-xs font-medium">
                    ML
                  </div>
                  <div>
                    <div className="text-sm font-medium text-[#1D2430] dark:text-[#ECEFF4]">Maya Lin</div>
                    <div className="text-xs text-[#758093] dark:text-[#7E899B]">WhatsApp · Imported Dec 19</div>
                  </div>
                </div>
              </div>

              <div className="space-y-3">
                <div className="flex justify-start">
                  <div className="max-w-[78%] rounded-2xl rounded-bl-md bg-[#F2F4F8] dark:bg-[#202634] px-4 py-2.5 text-sm text-[#262E3D] dark:text-[#DFE4EC]">
                    Still on for the Saturday ceramics class?
                  </div>
                </div>
                <div className="flex justify-end">
                  <div className="max-w-[78%] rounded-2xl rounded-br-md bg-[#D6EADF] dark:bg-[#253D34] px-4 py-2.5 text-sm text-[#183127] dark:text-[#E2F1EA]">
                    Yes — saved two spots right by the window.
                  </div>
                </div>

                <div className="flex items-center gap-3 py-1.5">
                  <div className="h-px flex-1 bg-[#EAEFF5] dark:bg-[#232A38]" />
                  <span className="text-[11px] text-[#7E8899] dark:text-[#7B8597] whitespace-nowrap">
                    Continued in Woven
                  </span>
                  <div className="h-px flex-1 bg-[#EAEFF5] dark:bg-[#232A38]" />
                </div>

                <div className="flex justify-end">
                  <div className="max-w-[78%] rounded-2xl rounded-br-md bg-[#DCE8F4] dark:bg-[#223447] px-4 py-2.5 text-sm text-[#1D354A] dark:text-[#DFEDF9]">
                    Heading out now, see you in ten minutes.
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
