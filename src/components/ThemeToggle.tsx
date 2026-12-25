import { Moon, Sun } from 'lucide-react';

interface ThemeToggleProps {
  isDark: boolean;
  onToggle: () => void;
  className?: string;
}

export function ThemeToggle({ isDark, onToggle, className = '' }: ThemeToggleProps) {
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
      title={isDark ? 'Light mode' : 'Dark mode'}
      className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-[#5C6677] dark:text-[#98A2B3] hover:bg-[#ECEFF5] dark:hover:bg-[#222836] hover:text-[#1D2430] dark:hover:text-[#ECEFF4] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#466B60] dark:focus-visible:outline-[#8BB8A8] ${className}`}
    >
      {isDark ? <Sun className="h-[18px] w-[18px]" strokeWidth={1.75} /> : <Moon className="h-[18px] w-[18px]" strokeWidth={1.75} />}
    </button>
  );
}
