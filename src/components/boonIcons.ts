import { Battery, Crosshair, Dice6, Ear, Eye, Hand, Move, Music, Rocket, RotateCcw, Shield, Sparkles, Target, Timer, Zap, type LucideIcon } from 'lucide-react';

// Explicit map keeps the bundle small: a wildcard `import * as Icons` pulls in
// every lucide icon (~750 KB). Add an entry here when a boon uses a new icon.
const BOON_ICONS: Record<string, LucideIcon> = {
  Battery, Crosshair, Dice6, Ear, Eye, Hand, Move, Music, Rocket, RotateCcw, Shield, Sparkles, Target, Timer, Zap,
};

export function getBoonIcon(name: string): LucideIcon {
  return BOON_ICONS[name] ?? Sparkles;
}
