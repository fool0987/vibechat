import React, { useState } from 'react';
import { isSafeMediaUrl } from '../lib/validation';

interface AvatarProps {
  src?: string | null;
  name: string;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  isOnline?: boolean;
  storyRing?: 'unviewed' | 'viewed' | 'none';
  accentColor?: string;
  className?: string;
}

const SIZE_CLASSES: Record<NonNullable<AvatarProps['size']>, string> = {
  xs: 'w-7 h-7 text-xs',
  sm: 'w-9 h-9 text-xs',
  md: 'w-11 h-11 text-sm',
  lg: 'w-14 h-14 text-base',
  xl: 'w-20 h-20 text-xl',
};

const DOT_CLASSES: Record<NonNullable<AvatarProps['size']>, string> = {
  xs: 'w-2 h-2 border',
  sm: 'w-2.5 h-2.5 border-2',
  md: 'w-3 h-3 border-2',
  lg: 'w-3.5 h-3.5 border-2',
  xl: 'w-4 h-4 border-2',
};

export const Avatar: React.FC<AvatarProps> = ({
  src,
  name,
  size = 'md',
  isOnline = false,
  storyRing = 'none',
  accentColor = '#a855f7',
  className = '',
}) => {
  const [imgError, setImgError] = useState(false);
  const safeSrc = !imgError && isSafeMediaUrl(src) ? src! : null;

  const initials = name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? '')
    .join('') || '?';

  const ringWrapper =
    storyRing === 'unviewed'
      ? 'p-[2.5px] bg-gradient-to-tr from-violet-500 via-fuchsia-500 to-cyan-400 rounded-full'
      : storyRing === 'viewed'
      ? 'p-[2px] bg-[var(--border-hairline)] rounded-full'
      : '';

  const innerAvatar = (
    <div
      className={`relative rounded-full overflow-hidden flex items-center justify-center font-semibold select-none shrink-0 ${SIZE_CLASSES[size]} ${
        storyRing !== 'none' ? 'ring-2 ring-[var(--bg-canvas)]' : ''
      }`}
      style={{
        background: safeSrc
          ? 'var(--bg-elevated)'
          : `linear-gradient(135deg, ${accentColor}cc, #ec4899cc)`,
        color: '#ffffff',
      }}
    >
      {safeSrc ? (
        <img
          src={safeSrc}
          alt={name}
          referrerPolicy="no-referrer"
          onError={() => setImgError(true)}
          className="w-full h-full object-cover"
        />
      ) : (
        <span>{initials}</span>
      )}
    </div>
  );

  return (
    <div className={`relative inline-flex shrink-0 ${ringWrapper} ${className}`}>
      {innerAvatar}
      {isOnline && (
        <span
          aria-label="Online"
          className={`absolute bottom-0 right-0 rounded-full bg-emerald-400 border-[var(--bg-canvas)] ${DOT_CLASSES[size]}`}
        />
      )}
    </div>
  );
};
