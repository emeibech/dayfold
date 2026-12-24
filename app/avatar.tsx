import Image from 'next/image';
import { usePreferences } from './preferences-provider';

export function Avatar({ large = false }: { large?: boolean }) {
  const { preferences } = usePreferences();
  const className = `shrink-0 rounded-full bg-secondary ${large ? 'size-20' : 'size-12'}`;
  if (preferences.avatar) {
    return <Image unoptimized src={preferences.avatar} alt="Profile picture" width={256} height={256} className={className} />;
  }
  return (
    <svg aria-hidden="true" className={className} viewBox="0 0 64 64">
      <circle cx="32" cy="32" r="32" fill="var(--accent)" />
      <g fill="var(--on-accent)">
        <circle cx="32" cy="24" r="11" />
        <path d="M8 64c0-15 10-24 24-24s24 9 24 24Z" />
      </g>
    </svg>
  );
}