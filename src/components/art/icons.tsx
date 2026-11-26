import * as React from "react";

type P = React.SVGProps<SVGSVGElement> & { size?: number };

function Icon({ size = 22, children, ...rest }: P) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round" aria-hidden {...rest}>
      {children}
    </svg>
  );
}

export const ArrowIcon = (p: P) => <Icon {...p}><path d="M5 12h14M13 6l6 6-6 6" /></Icon>;
export const CheckIcon = (p: P) => <Icon {...p}><path d="M5 12.5l4.5 4.5L19 7.5" /></Icon>;
export const QrIcon = (p: P) => <Icon {...p}><rect x="3" y="3" width="7" height="7" rx="1.5" /><rect x="14" y="3" width="7" height="7" rx="1.5" /><rect x="3" y="14" width="7" height="7" rx="1.5" /><path d="M14 14h3v3h-3zM20 14v.01M14 20h3M20 17v4" /></Icon>;
export const MicIcon = (p: P) => <Icon {...p}><rect x="9" y="3" width="6" height="11" rx="3" /><path d="M5 11a7 7 0 0014 0M12 18v3" /></Icon>;
export const ShieldIcon = (p: P) => <Icon {...p}><path d="M12 3l8 3v6c0 4.5-3.2 8-8 9-4.8-1-8-4.5-8-9V6z" /><path d="M8.5 12l2.5 2.5L15.5 10" /></Icon>;
export const PillIcon = (p: P) => <Icon {...p}><rect x="2.5" y="8.5" width="19" height="7" rx="3.5" transform="rotate(-35 12 12)" /><path d="M9.5 8.8l5 6.4" /></Icon>;
export const HeartIcon = (p: P) => <Icon {...p}><path d="M12 20s-7.5-4.6-7.5-10A4.2 4.2 0 0112 7.6 4.2 4.2 0 0119.5 10c0 5.4-7.5 10-7.5 10z" /></Icon>;
export const PulseIcon = (p: P) => <Icon {...p}><path d="M3 12h4l2.5-6 4 12 2.5-6H21" /></Icon>;
export const StethoscopeIcon = (p: P) => <Icon {...p}><path d="M6 3v6a4 4 0 008 0V3M4.5 3H8M12 3h3.5M10 13v2a5 5 0 0010 0v-1" /><circle cx="20" cy="12" r="2" /></Icon>;
export const PenIcon = (p: P) => <Icon {...p}><path d="M4 20l4-1 11-11a2.1 2.1 0 00-3-3L5 16z" /><path d="M14 7l3 3" /></Icon>;
export const BookIcon = (p: P) => <Icon {...p}><path d="M4 5.5A2.5 2.5 0 016.5 3H20v16H6.5A2.5 2.5 0 004 21.5z" /><path d="M8 7h8M8 11h6" /></Icon>;
export const PhoneIcon = (p: P) => <Icon {...p}><rect x="6.5" y="2.5" width="11" height="19" rx="2.5" /><path d="M11 18.5h2" /></Icon>;
export const KeyIcon = (p: P) => <Icon {...p}><circle cx="8" cy="15" r="4" /><path d="M11 12l8-8M16 7l2 2M14 9l2 2" /></Icon>;
export const LogIcon = (p: P) => <Icon {...p}><path d="M6 3h9l4 4v14H6z" /><path d="M14 3v5h5M9 12h7M9 16h7" /></Icon>;
export const ChatIcon = (p: P) => <Icon {...p}><path d="M4 5h16v11H9l-5 4z" /></Icon>;
export const UsersIcon = (p: P) => <Icon {...p}><circle cx="9" cy="8" r="3.2" /><path d="M3 20c0-3.3 2.7-5.5 6-5.5s6 2.2 6 5.5M16 5.3a3 3 0 010 5.4M18.5 14.8c1.6.8 2.5 2.4 2.5 5.2" /></Icon>;
export const SendIcon = (p: P) => <Icon {...p}><path d="M4 12l16-8-6 17-3-7z" /></Icon>;
export const MenuIcon = (p: P) => <Icon {...p}><path d="M4 7h16M4 12h16M4 17h16" /></Icon>;
export const CloseIcon = (p: P) => <Icon {...p}><path d="M6 6l12 12M18 6L6 18" /></Icon>;
export const CrossIcon = (p: P) => <Icon {...p}><path d="M9 3h6v6h6v6h-6v6H9v-6H3V9h6z" /></Icon>;
export const AlertIcon = (p: P) => <Icon {...p}><path d="M12 3l10 18H2z" /><path d="M12 10v5M12 18v.01" /></Icon>;
