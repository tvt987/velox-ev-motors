import type { SVGProps } from 'react';

type IconProps = SVGProps<SVGSVGElement>;

export function IconVeloxMark(props: IconProps) {
  return (
    <svg viewBox="0 0 32 32" fill="none" aria-hidden="true" {...props}>
      <path d="M3 7H9.8L16 23.2L22.2 7H29L18.8 28H13.2L3 7Z" fill="currentColor" />
      <rect x="10.5" y="29" width="11" height="2.2" fill="#84cc16" />
    </svg>
  );
}

export function IconCube3D(props: IconProps) {
  return (
    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true" {...props}>
      <path d="M10 2.5L17 6.5V13.5L10 17.5L3 13.5V6.5L10 2.5Z" />
      <path d="M10 10L17 6.5M10 10L3 6.5M10 10V17.5" />
    </svg>
  );
}

export function IconAeroWind(props: IconProps) {
  return (
    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" aria-hidden="true" {...props}>
      <path d="M2.5 7H13.5C15.1 7 16.2 5.9 16.2 4.5C16.2 3.3 15.2 2.4 14 2.4" />
      <path d="M2.5 10.5H16.5C17.6 10.5 18.5 11.4 18.5 12.5C18.5 13.7 17.6 14.5 16.4 14.5" />
      <path d="M2.5 14H10.5" />
    </svg>
  );
}

export function IconChassis(props: IconProps) {
  return (
    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true" {...props}>
      <rect x="5" y="2.5" width="10" height="15" rx="2.5" />
      <rect x="7.5" y="5.5" width="5" height="9" rx="1" />
      <path d="M2.5 5.5H5M15 5.5H17.5M2.5 14.5H5M15 14.5H17.5" />
    </svg>
  );
}

export function IconBolt(props: IconProps) {
  return (
    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" aria-hidden="true" {...props}>
      <path d="M11 2L4.5 11H10L9 18L15.5 9H10L11 2Z" />
    </svg>
  );
}

export function IconGauge(props: IconProps) {
  return (
    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" aria-hidden="true" {...props}>
      <path d="M3.5 14.5A7.5 7.5 0 1 1 16.5 14.5" />
      <path d="M10 11L13.5 7.5" />
      <circle cx="10" cy="11.5" r="1.2" fill="currentColor" />
    </svg>
  );
}

export function IconThermometer(props: IconProps) {
  return (
    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" aria-hidden="true" {...props}>
      <path d="M12 11.4V4.5A2 2 0 0 0 8 4.5V11.4A3.5 3.5 0 1 0 12 11.4Z" />
      <path d="M10 7.5V14" />
    </svg>
  );
}

export function IconLidar(props: IconProps) {
  return (
    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" aria-hidden="true" {...props}>
      <circle cx="10" cy="10" r="2.2" />
      <path d="M5.5 5.5A6.5 6.5 0 0 1 14.5 5.5" />
      <path d="M3.2 3.2A9.8 9.8 0 0 1 16.8 3.2" />
      <path d="M6.5 15.5H13.5" />
    </svg>
  );
}

export function IconCheck(props: IconProps) {
  return (
    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...props}>
      <path d="M4.5 10.5L8.2 14.2L15.8 6.2" />
    </svg>
  );
}

export function IconBookmark(props: IconProps) {
  return (
    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" aria-hidden="true" {...props}>
      <path d="M5 3.5H15V17L10 13.5L5 17V3.5Z" />
    </svg>
  );
}

export function IconPrinter(props: IconProps) {
  return (
    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" aria-hidden="true" {...props}>
      <path d="M6 7V3.5H14V7" />
      <rect x="3" y="7" width="14" height="6.5" rx="1.2" />
      <path d="M6 11.5H14V16.5H6V11.5Z" />
    </svg>
  );
}

export function IconDownload(props: IconProps) {
  return (
    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...props}>
      <path d="M10 3.5V12.5M10 12.5L6.5 9M10 12.5L13.5 9" />
      <path d="M3.5 15.5H16.5" />
    </svg>
  );
}

export function IconCalendar(props: IconProps) {
  return (
    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" aria-hidden="true" {...props}>
      <rect x="3" y="4.5" width="14" height="12.5" rx="1.5" />
      <path d="M6.5 2.5V5.5M13.5 2.5V5.5M3 8.5H17" />
    </svg>
  );
}

export function IconMapPin(props: IconProps) {
  return (
    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" aria-hidden="true" {...props}>
      <path d="M10 17.5C10 17.5 15.5 12.4 15.5 8A5.5 5.5 0 1 0 4.5 8C4.5 12.4 10 17.5 10 17.5Z" />
      <circle cx="10" cy="8" r="2" />
    </svg>
  );
}

export function IconSun(props: IconProps) {
  return (
    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" aria-hidden="true" {...props}>
      <circle cx="10" cy="10" r="3.5" />
      <path d="M10 2.5V4.2M10 15.8V17.5M2.5 10H4.2M15.8 10H17.5M4.7 4.7L5.9 5.9M14.1 14.1L15.3 15.3M15.3 4.7L14.1 5.9M5.9 14.1L4.7 15.3" />
    </svg>
  );
}

export function IconMoon(props: IconProps) {
  return (
    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" aria-hidden="true" {...props}>
      <path d="M15.8 12.6A6.5 6.5 0 0 1 7.4 4.2A6.5 6.5 0 1 0 15.8 12.6Z" />
    </svg>
  );
}

export function IconOrbit(props: IconProps) {
  return (
    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" aria-hidden="true" {...props}>
      <ellipse cx="10" cy="10" rx="7.5" ry="3.6" />
      <path d="M15.2 6.8L17.5 8.5L15 10" />
      <circle cx="10" cy="10" r="1.5" fill="currentColor" />
    </svg>
  );
}

export function IconMenu(props: IconProps) {
  return (
    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true" {...props}>
      <path d="M3 5.5H17M3 10H17M3 14.5H17" />
    </svg>
  );
}

export function IconClose(props: IconProps) {
  return (
    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true" {...props}>
      <path d="M5 5L15 15M15 5L5 15" />
    </svg>
  );
}

export function IconCopy(props: IconProps) {
  return (
    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" aria-hidden="true" {...props}>
      <rect x="7" y="7" width="9.5" height="9.5" rx="1.2" />
      <path d="M13 7V4.5A1 1 0 0 0 12 3.5H4.5A1 1 0 0 0 3.5 4.5V12A1 1 0 0 0 4.5 13H7" />
    </svg>
  );
}

export function IconTrash(props: IconProps) {
  return (
    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...props}>
      <path d="M3.5 5.5H16.5M8 5.5V3.5H12V5.5M5.5 5.5L6.3 16.5H13.7L14.5 5.5" />
    </svg>
  );
}
