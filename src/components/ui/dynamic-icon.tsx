import {
  Activity,
  Bone,
  BookMarked,
  BookOpen,
  Brain,
  Bug,
  ChartLine,
  ClipboardCheck,
  ClipboardList,
  Cpu,
  Dna,
  FlaskConical,
  GraduationCap,
  HeartPulse,
  Languages,
  Library,
  Microscope,
  Pill,
  ScanLine,
  ScanSearch,
  ShieldPlus,
  Stethoscope,
  Syringe,
  type LucideIcon,
  type LucideProps,
} from "lucide-react";

/** Whitelisted icon names that admins can assign to departments and categories. */
export const ICONS: Record<string, LucideIcon> = {
  dna: Dna,
  "heart-pulse": HeartPulse,
  "shield-plus": ShieldPlus,
  "flask-conical": FlaskConical,
  activity: Activity,
  "scan-line": ScanLine,
  "book-open": BookOpen,
  library: Library,
  stethoscope: Stethoscope,
  microscope: Microscope,
  pill: Pill,
  bug: Bug,
  syringe: Syringe,
  brain: Brain,
  bone: Bone,
  languages: Languages,
  "clipboard-list": ClipboardList,
  "clipboard-check": ClipboardCheck,
  "chart-line": ChartLine,
  "scan-search": ScanSearch,
  cpu: Cpu,
  "graduation-cap": GraduationCap,
  "book-marked": BookMarked,
};

export const ICON_NAMES = Object.keys(ICONS);

export function DynamicIcon({ name, ...props }: { name: string | null | undefined } & LucideProps) {
  const Icon = (name && ICONS[name]) || BookOpen;
  return <Icon aria-hidden {...props} />;
}
