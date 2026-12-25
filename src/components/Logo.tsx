interface LogoMarkProps {
  className?: string;
}

export function LogoMark({ className = 'w-7 h-7' }: LogoMarkProps) {
  return (
    <svg
      viewBox="0 0 32 32"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <rect width="32" height="32" rx="10" className="fill-[#DCECE4] dark:fill-[#22352E]" />
      <path
        d="M8.5 13.5C8.5 10.7386 10.7386 8.5 13.5 8.5H16C18.7614 8.5 21 10.7386 21 13.5C21 16.2614 18.7614 18.5 16 18.5H13.5L9.5 22V18.08C8.87686 16.92 8.5 15.26 8.5 13.5Z"
        className="fill-[#466B60] dark:fill-[#8BB8A8]"
        fillOpacity="0.88"
      />
      <path
        d="M23.5 17.5C23.5 15.0147 21.4853 13 19 13H17.5C15.0147 13 13 15.0147 13 17.5C13 19.9853 15.0147 22 17.5 22H19.5L22.5 24.5V21.52C23.12 20.42 23.5 19.01 23.5 17.5Z"
        className="fill-[#8FA9C7] dark:fill-[#88BBE4]"
        fillOpacity="0.82"
      />
    </svg>
  );
}
