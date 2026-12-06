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

export function IconXray(props: IconProps) {
  return (
    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...props}>
      <rect x="2.5" y="4.5" width="15" height="11" rx="2" />
      <rect x="6" y="7.5" width="8" height="5" rx="0.8" />
      <path d="M10 4.5V7.5M10 12.5V15.5M2.5 10H6M14 10H17.5" />
    </svg>
  );
}

export function IconHeadlight(props: IconProps) {
  return (
    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...props}>
      <path d="M8.5 5.5C5.2 5.5 3 7.4 3 10C3 12.6 5.2 14.5 8.5 14.5H10V5.5H8.5Z" />
      <path d="M13 7H17.5M13 10H18M13 13H17.5" />
    </svg>
  );
}

export function IconSpoiler(props: IconProps) {
  return (
    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...props}>
      <path d="M3 7.5L17 5.5L15.8 9.2L4.2 10.2L3 7.5Z" />
      <path d="M7.5 10V15M13 9.5V15M4.5 15H16" />
    </svg>
  );
}

export function IconLighting(props: IconProps) {
  return (
    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...props}>
      <path d="M6 4.5H14L15.5 8H4.5L6 4.5Z" />
      <path d="M6.5 10.5L4.5 15.5M10 10.5V16M13.5 10.5L15.5 15.5" />
    </svg>
  );
}

export function IconRoute(props: IconProps) {
  return (
    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...props}>
      <circle cx="5" cy="15" r="2.2" />
      <circle cx="15" cy="5" r="2.2" />
      <path d="M7.2 15H11C12.7 15 14 13.7 14 12C14 10.3 12.7 9 11 9H8.5C6.8 9 5.5 7.7 5.5 6C5.5 4.3 6.8 3 8.5 3H12.8" />
    </svg>
  );
}

export function IconTradeIn(props: IconProps) {
  return (
    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...props}>
      <path d="M3.5 7H16.5L13.2 3.8" />
      <path d="M16.5 13H3.5L6.8 16.2" />
    </svg>
  );
}

export function IconCompare(props: IconProps) {
  return (
    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...props}>
      <rect x="2.5" y="4" width="4.2" height="12" rx="1" />
      <rect x="7.9" y="4" width="4.2" height="12" rx="1" />
      <rect x="13.3" y="4" width="4.2" height="12" rx="1" />
    </svg>
  );
}

export function IconShieldCheck(props: IconProps) {
  return (
    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...props}>
      <path d="M10 2.5L16.5 5.2V9.8C16.5 13.8 13.7 16.7 10 17.8C6.3 16.7 3.5 13.8 3.5 9.8V5.2L10 2.5Z" />
      <path d="M7.2 10.1L9.2 12.1L13.1 8.1" />
    </svg>
  );
}

export function IconGullwingDoor(props: IconProps) {
  return (
    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...props}>
      <path d="M7 10.5L2.5 5.5L5.8 5L9 9" />
      <path d="M13 10.5L17.5 5.5L14.2 5L11 9" />
      <rect x="6" y="10.5" width="8" height="4.5" rx="1.5" />
      <path d="M5 15.5H15" />
    </svg>
  );
}

export function IconVolumeOn(props: IconProps) {
  return (
    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...props}>
      <path d="M3.5 8H6.8L10.5 4.8V15.2L6.8 12H3.5V8Z" />
      <path d="M13.5 7.2C14.7 8.4 14.7 11.6 13.5 12.8" />
      <path d="M15.8 5.2C18 7.5 18 12.5 15.8 14.8" />
    </svg>
  );
}

export function IconVolumeOff(props: IconProps) {
  return (
    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...props}>
      <path d="M3.5 8H6.8L10.5 4.8V15.2L6.8 12H3.5V8Z" />
      <path d="M13.5 7.5L17.5 12.5M17.5 7.5L13.5 12.5" />
    </svg>
  );
}

export function IconFleet(props: IconProps) {
  return (
    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...props}>
      <rect x="2.5" y="9" width="15" height="6" rx="1.5" />
      <path d="M5 9L6.8 5.2H13.2L15 9" />
      <circle cx="5.8" cy="15.2" r="1.4" />
      <circle cx="14.2" cy="15.2" r="1.4" />
      <path d="M7.5 2.8H12.5" />
    </svg>
  );
}

export function IconBrakeCaliper(props: IconProps) {
  return (
    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...props}>
      <circle cx="10" cy="10" r="6.8" />
      <circle cx="10" cy="10" r="2.2" />
      <path d="M14.2 5.4A6.8 6.8 0 0 1 16.8 10.6L14.2 10.6A4.2 4.2 0 0 0 12.6 7.1Z" fill="currentColor" />
    </svg>
  );
}

export function IconTrackCircuit(props: IconProps) {
  return (
    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...props}>
      <path d="M4.5 14.5C2.8 14.5 2.5 12.2 3.8 10.8L8.2 6.2C9.4 4.9 11.4 4.2 13.4 4.6C16.2 5.2 17.4 7.7 16.6 10.2C15.9 12.3 14.1 13.4 12.1 13.1C10.5 12.8 9.6 11.4 8.2 11.6C6.9 11.8 6.2 14.5 4.5 14.5Z" />
      <circle cx="13.5" cy="7.5" r="1.2" fill="currentColor" />
    </svg>
  );
}

export function IconCarbonAero(props: IconProps) {
  return (
    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...props}>
      <path d="M2.5 12.5C5.5 7.5 10.5 5.5 17.5 5.5L15.8 11.2H2.5Z" />
      <path d="M4.5 14.8H16.5" />
      <path d="M7.5 11.2V14.8M12.5 11.2V14.8" />
    </svg>
  );
}

export function IconGhostTelemetry(props: IconProps) {
  return (
    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...props}>
      <path d="M2.5 14.5L6.5 9.5L10 11.8L14 5.5L17.5 7.5" />
      <path d="M2.5 15.8L6.5 12.2L10 13.6L14 8.8L17.5 10.2" strokeDasharray="2.2 2.2" />
      <circle cx="14" cy="5.5" r="1.2" fill="currentColor" />
    </svg>
  );
}

export function IconTaxShield(props: IconProps) {
  return (
    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...props}>
      <path d="M10 2.5L16.5 5.2V10.1C16.5 13.9 13.6 16.8 10 17.8C6.4 16.8 3.5 13.9 3.5 10.1V5.2L10 2.5Z" />
      <path d="M7.2 11.5L12.8 7.5" />
      <circle cx="7.6" cy="8" r="1" fill="currentColor" />
      <circle cx="12.4" cy="11.4" r="1" fill="currentColor" />
    </svg>
  );
}

export function IconPosterExport(props: IconProps) {
  return (
    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...props}>
      <rect x="2.5" y="3.5" width="15" height="11" rx="1.5" />
      <path d="M5.5 11.5L8.5 8.5L11 10.8L13.5 8.2L15.5 10.2" />
      <circle cx="6.8" cy="6.8" r="1" fill="currentColor" />
      <path d="M10 14.5V17.5M7.5 17.5H12.5" />
    </svg>
  );
}

export function IconSwapArrows(props: IconProps) {
  return (
    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...props}>
      <path d="M3.5 7H16.5M13.5 4L16.5 7L13.5 10" />
      <path d="M16.5 13H3.5M6.5 10L3.5 13L6.5 16" />
    </svg>
  );
}

export function IconPinBuild(props: IconProps) {
  return (
    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...props}>
      <path d="M6.5 3.5H13.5L12.5 8.5L15 11V12.5H5V11L7.5 8.5L6.5 3.5Z" />
      <path d="M10 12.5V17.5" />
    </svg>
  );
}

export function IconSteeringWheel(props: IconProps) {
  return (
    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...props}>
      <circle cx="10" cy="10" r="7.2" />
      <circle cx="10" cy="10" r="2" />
      <path d="M3.2 8.8H8M12 8.8H16.8M10 12V17" />
    </svg>
  );
}

export function IconLinkShare(props: IconProps) {
  return (
    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...props}>
      <path d="M8.5 11.5L11.5 8.5" />
      <path d="M11 6L13 4A2.8 2.8 0 0 1 17 8L15 10" />
      <path d="M9 14L7 16A2.8 2.8 0 0 1 3 12L5 10" />
    </svg>
  );
}

export function IconHotspotPin(props: IconProps) {
  return (
    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...props}>
      <circle cx="10" cy="10" r="2.6" fill="currentColor" />
      <circle cx="10" cy="10" r="6.5" strokeDasharray="3 2.2" />
    </svg>
  );
}

export function IconFlagCheckered(props: IconProps) {
  return (
    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...props}>
      <path d="M4.5 3V17.5" />
      <path d="M4.5 3.5H15.5L13.5 7L15.5 10.5H4.5" />
      <path d="M8.2 3.5V10.5M11.8 3.5V10.5M4.5 7H13.5" />
    </svg>
  );
}

export function IconCockpitView(props: IconProps) {
  return (
    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...props}>
      <path d="M2.5 12.5C3.5 7.2 6.2 4.5 10 4.5C13.8 4.5 16.5 7.2 17.5 12.5" />
      <path d="M3 13.5H17" />
      <rect x="6.5" y="10" width="7" height="3.5" rx="0.8" />
    </svg>
  );
}

export function IconReset(props: IconProps) {
  return (
    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...props}>
      <path d="M4.2 8.5A6.2 6.2 0 1 1 5.5 14" />
      <path d="M3.5 4.5V8.8H7.8" />
    </svg>
  );
}

export function IconChevronLeft(props: IconProps) {
  return (
    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...props}>
      <path d="M12.5 4.5L7 10L12.5 15.5" />
    </svg>
  );
}

export function IconChevronRight(props: IconProps) {
  return (
    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...props}>
      <path d="M7.5 4.5L13 10L7.5 15.5" />
    </svg>
  );
}

export function IconCameraTour(props: IconProps) {
  return (
    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...props}>
      <rect x="2.5" y="5.5" width="10.5" height="9" rx="1.6" />
      <path d="M13 8.4L17.5 6.2V13.8L13 11.6" />
      <circle cx="7.7" cy="10" r="1.6" />
    </svg>
  );
}
