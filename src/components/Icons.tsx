interface IconProps {
  size?: number;
  className?: string;
}

const common = (size: number) => ({
  width: size,
  height: size,
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.6,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
  'aria-hidden': true,
});

export const IconPlay = ({ size = 18, className }: IconProps) => (
  <svg {...common(size)} className={className}>
    <path d="M8 5.5v13l11-6.5z" fill="currentColor" stroke="none" />
  </svg>
);

export const IconPause = ({ size = 18, className }: IconProps) => (
  <svg {...common(size)} className={className}>
    <rect x="7" y="5" width="3.4" height="14" rx="1" fill="currentColor" stroke="none" />
    <rect x="13.6" y="5" width="3.4" height="14" rx="1" fill="currentColor" stroke="none" />
  </svg>
);

export const IconPrev = ({ size = 18, className }: IconProps) => (
  <svg {...common(size)} className={className}>
    <path d="M18 6v12L9 12z" fill="currentColor" stroke="none" />
    <path d="M6 5v14" />
  </svg>
);

export const IconNext = ({ size = 18, className }: IconProps) => (
  <svg {...common(size)} className={className}>
    <path d="M6 6v12l9-6z" fill="currentColor" stroke="none" />
    <path d="M18 5v14" />
  </svg>
);

export const IconSearch = ({ size = 16, className }: IconProps) => (
  <svg {...common(size)} className={className}>
    <circle cx="11" cy="11" r="6.5" />
    <path d="m16 16 4 4" />
  </svg>
);

export const IconLogout = ({ size = 16, className }: IconProps) => (
  <svg {...common(size)} className={className}>
    <path d="M14 4h4a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-4" />
    <path d="M10 8l-4 4 4 4" />
    <path d="M6 12h10" />
  </svg>
);

export const IconMusic = ({ size = 16, className }: IconProps) => (
  <svg {...common(size)} className={className}>
    <path d="M9 18V5l11-2v13" />
    <circle cx="6" cy="18" r="3" />
    <circle cx="17" cy="16" r="3" />
  </svg>
);

export const IconVideo = ({ size = 16, className }: IconProps) => (
  <svg {...common(size)} className={className}>
    <rect x="3" y="6" width="13" height="12" rx="2" />
    <path d="m16 10 5-3v10l-5-3z" />
  </svg>
);

export const IconPhoto = ({ size = 16, className }: IconProps) => (
  <svg {...common(size)} className={className}>
    <rect x="3" y="4" width="18" height="16" rx="2" />
    <circle cx="8.5" cy="9.5" r="1.6" />
    <path d="m4 17 5-5 4 4 3-3 4 4" />
  </svg>
);

export const IconUser = ({ size = 16, className }: IconProps) => (
  <svg {...common(size)} className={className}>
    <circle cx="12" cy="8" r="3.5" />
    <path d="M5 20c1.4-3.4 4-5 7-5s5.6 1.6 7 5" />
  </svg>
);

export const IconUsers = ({ size = 16, className }: IconProps) => (
  <svg {...common(size)} className={className}>
    <circle cx="9" cy="8.5" r="3" />
    <path d="M3.5 19c1.1-2.8 3.1-4.2 5.5-4.2s4.4 1.4 5.5 4.2" />
    <path d="M16 5.9a3 3 0 0 1 0 5.2" />
    <path d="M17.5 15.2c1.6.5 2.7 1.8 3.4 3.8" />
  </svg>
);

export const IconDisc = ({ size = 16, className }: IconProps) => (
  <svg {...common(size)} className={className}>
    <circle cx="12" cy="12" r="9" />
    <circle cx="12" cy="12" r="3.2" />
    <circle cx="12" cy="12" r="0.8" fill="currentColor" stroke="none" />
  </svg>
);

export const IconLayers = ({ size = 16, className }: IconProps) => (
  <svg {...common(size)} className={className}>
    <path d="m12 3 9 5-9 5-9-5z" />
    <path d="m3 13 9 5 9-5" />
    <path d="m3 17.5 9 5 9-5" opacity="0.5" />
  </svg>
);

export const IconTag = ({ size = 16, className }: IconProps) => (
  <svg {...common(size)} className={className}>
    <path d="M3 12V4h8l9 9-8 8z" />
    <circle cx="7.5" cy="7.5" r="1.2" fill="currentColor" stroke="none" />
  </svg>
);

export const IconClose = ({ size = 16, className }: IconProps) => (
  <svg {...common(size)} className={className}>
    <path d="m6 6 12 12M18 6 6 18" />
  </svg>
);

export const IconChevron = ({ size = 16, className }: IconProps) => (
  <svg {...common(size)} className={className}>
    <path d="m9 6 6 6-6 6" />
  </svg>
);

export const IconSidebar = ({ size = 16, className }: IconProps) => (
  <svg {...common(size)} className={className}>
    <rect x="3" y="4" width="18" height="16" rx="2.5" />
    <path d="M9.5 4v16" />
  </svg>
);

export const IconCheck = ({ size = 16, className }: IconProps) => (
  <svg {...common(size)} className={className}>
    <path d="m5 12.5 4.5 4.5L19 7" />
  </svg>
);

export const IconPlus = ({ size = 16, className }: IconProps) => (
  <svg {...common(size)} className={className}>
    <path d="M12 5v14M5 12h14" />
  </svg>
);

export const IconUpload = ({ size = 16, className }: IconProps) => (
  <svg {...common(size)} className={className}>
    <path d="M12 16V4" />
    <path d="m7.5 8.5 4.5-4.5 4.5 4.5" />
    <path d="M4 15v3.5A1.5 1.5 0 0 0 5.5 20h13a1.5 1.5 0 0 0 1.5-1.5V15" />
  </svg>
);

export const IconDownload = ({ size = 16, className }: IconProps) => (
  <svg {...common(size)} className={className}>
    <path d="M12 4v12" />
    <path d="m7.5 11.5 4.5 4.5 4.5-4.5" />
    <path d="M4 15v3.5A1.5 1.5 0 0 0 5.5 20h13a1.5 1.5 0 0 0 1.5-1.5V15" />
  </svg>
);

export const IconMore = ({ size = 16, className }: IconProps) => (
  <svg {...common(size)} className={className}>
    <circle cx="5" cy="12" r="1.5" fill="currentColor" stroke="none" />
    <circle cx="12" cy="12" r="1.5" fill="currentColor" stroke="none" />
    <circle cx="19" cy="12" r="1.5" fill="currentColor" stroke="none" />
  </svg>
);

export const IconPencil = ({ size = 16, className }: IconProps) => (
  <svg {...common(size)} className={className}>
    <path d="M4 20h4l10.5-10.5a2.1 2.1 0 0 0-3-3L5 17v3z" />
    <path d="m13.5 6.5 3 3" />
  </svg>
);

export const IconTrash = ({ size = 16, className }: IconProps) => (
  <svg {...common(size)} className={className}>
    <path d="M4 7h16" />
    <path d="M9 7V5h6v2" />
    <path d="M6 7l1 13h10l1-13" />
    <path d="M10 11v5M14 11v5" />
  </svg>
);

export const IconShield = ({ size = 16, className }: IconProps) => (
  <svg {...common(size)} className={className}>
    <path d="M12 3 5 6v5c0 4.2 2.8 7.6 7 10 4.2-2.4 7-5.8 7-10V6z" />
    <path d="m9 12 2 2 4-4" />
  </svg>
);

export const IconHeart = ({ size = 16, className, filled = false }: IconProps & { filled?: boolean }) => (
  <svg {...common(size)} className={className}>
    <path
      d="M12 20.2S4.5 15.6 4.5 10.4A4.4 4.4 0 0 1 12 7.2a4.4 4.4 0 0 1 7.5 3.2c0 5.2-7.5 9.8-7.5 9.8z"
      fill={filled ? 'currentColor' : 'none'}
    />
  </svg>
);

export const IconShuffle = ({ size = 16, className }: IconProps) => (
  <svg {...common(size)} className={className}>
    <path d="M3 7h3.2l9.6 10H21" />
    <path d="M3 17h3.2L15.8 7H21" />
    <path d="m18 4 3 3-3 3" />
    <path d="m18 14 3 3-3 3" />
  </svg>
);

export const IconRepeat = ({ size = 16, className }: IconProps) => (
  <svg {...common(size)} className={className}>
    <path d="M17 3.5 20.5 7 17 10.5" />
    <path d="M3.5 11V9.5a2.5 2.5 0 0 1 2.5-2.5h14.5" />
    <path d="M7 20.5 3.5 17 7 13.5" />
    <path d="M20.5 13v1.5a2.5 2.5 0 0 1-2.5 2.5H3.5" />
  </svg>
);

export const IconVolume = ({ size = 16, className }: IconProps) => (
  <svg {...common(size)} className={className}>
    <path d="M4 9.5v5h3.4l4.6 3.8V5.7L7.4 9.5z" fill="currentColor" stroke="none" />
    <path d="M15.5 9.2a4 4 0 0 1 0 5.6" />
    <path d="M18.2 6.6a7.6 7.6 0 0 1 0 10.8" />
  </svg>
);

export const IconVolumeMuted = ({ size = 16, className }: IconProps) => (
  <svg {...common(size)} className={className}>
    <path d="M4 9.5v5h3.4l4.6 3.8V5.7L7.4 9.5z" fill="currentColor" stroke="none" />
    <path d="m16 9.5 5 5M21 9.5l-5 5" />
  </svg>
);

export const IconSubtitles = ({ size = 16, className }: IconProps) => (
  <svg {...common(size)} className={className}>
    <rect x="3" y="5" width="18" height="14" rx="3" />
    <path d="M7 10h5M7 14h4M14.5 10H17M13 14h4" />
  </svg>
);

export const IconCompass = ({ size = 16, className }: IconProps) => (
  <svg {...common(size)} className={className}>
    <circle cx="12" cy="12" r="9" />
    <path d="m15.5 8.5-2.2 4.8-4.8 2.2 2.2-4.8z" />
  </svg>
);

export const IconWaveform = ({ size = 16, className }: IconProps) => (
  <svg {...common(size)} className={className}>
    <path d="M4 10v4M8 6.5v11M12 8.5v7M16 4.5v15M20 9v6" />
  </svg>
);

export const IconExpand = ({ size = 16, className }: IconProps) => (
  <svg {...common(size)} className={className}>
    <path d="M9 4H4v5" />
    <path d="M15 4h5v5" />
    <path d="M9 20H4v-5" />
    <path d="M15 20h5v-5" />
  </svg>
);

export const IconCollapse = ({ size = 16, className }: IconProps) => (
  <svg {...common(size)} className={className}>
    <path d="M4 9h5V4" />
    <path d="M20 9h-5V4" />
    <path d="M4 15h5v5" />
    <path d="M20 15h-5v5" />
  </svg>
);
