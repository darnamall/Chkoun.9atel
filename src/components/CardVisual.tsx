import {
  Anchor,
  Bed,
  Box,
  Briefcase,
  Building2,
  Car,
  Compass,
  Crosshair,
  Dices,
  DoorOpen,
  Droplet,
  Feather,
  FileText,
  Film,
  Flame,
  FlaskConical,
  KeyRound,
  Lamp,
  Landmark,
  Layers,
  Link2,
  Lock,
  MapPin,
  Moon,
  Music,
  Newspaper,
  Palette,
  Plane,
  Scale,
  Scissors,
  ScrollText,
  Shield,
  Sofa,
  Sparkles,
  Star,
  Stethoscope,
  Sun,
  Sword,
  Trees,
  Trophy,
  User,
  Utensils,
  Wand2,
  Waves,
  Wine,
  Wrench,
  Zap,
  BookOpen,
} from 'lucide-react';
import type { CardCategory, GameCard } from '../shared/gameData';

export function CardCategoryIcon({
  iconKey,
  category,
  className = 'w-5 h-5',
}: {
  iconKey: string;
  category: CardCategory;
  className?: string;
}) {
  switch (iconKey) {
    case 'stethoscope': return <Stethoscope className={className} />;
    case 'compass': return <Compass className={className} />;
    case 'briefcase': return <Briefcase className={className} />;
    case 'scale': return <Scale className={className} />;
    case 'utensils': return <Utensils className={className} />;
    case 'palette': return <Palette className={className} />;
    case 'anchor': return <Anchor className={className} />;
    case 'newspaper': return <Newspaper className={className} />;
    case 'trophy': return <Trophy className={className} />;
    case 'scroll': return <ScrollText className={className} />;
    case 'plane': return <Plane className={className} />;
    case 'key': return <KeyRound className={className} />;
    case 'sword': return <Sword className={className} />;
    case 'flame': return <Flame className={className} />;
    case 'flask': return <FlaskConical className={className} />;
    case 'link': return <Link2 className={className} />;
    case 'wrench': return <Wrench className={className} />;
    case 'landmark': return <Landmark className={className} />;
    case 'crosshair': return <Crosshair className={className} />;
    case 'scissors': return <Scissors className={className} />;
    case 'wine': return <Wine className={className} />;
    case 'wand': return <Wand2 className={className} />;
    case 'zap': return <Zap className={className} />;
    case 'feather': return <Feather className={className} />;
    case 'book': return <BookOpen className={className} />;
    case 'sofa': return <Sofa className={className} />;
    case 'trees': return <Trees className={className} />;
    case 'lock': return <Lock className={className} />;
    case 'waves': return <Waves className={className} />;
    case 'door': return <DoorOpen className={className} />;
    case 'lamp': return <Lamp className={className} />;
    case 'bed': return <Bed className={className} />;
    case 'moon': return <Moon className={className} />;
    case 'car': return <Car className={className} />;
    case 'film': return <Film className={className} />;
    case 'star': return <Star className={className} />;
    case 'dice': return <Dices className={className} />;
    case 'box': return <Box className={className} />;
    case 'droplet': return <Droplet className={className} />;
    case 'music': return <Music className={className} />;
    case 'layers': return <Layers className={className} />;
    case 'sun': return <Sun className={className} />;
    case 'shield': return <Shield className={className} />;
    case 'castle': return <Building2 className={className} />;
    case 'map': return <MapPin className={className} />;
    case 'sparkles': return <Sparkles className={className} />;
    default:
      if (category === 'suspect') return <User className={className} />;
      if (category === 'weapon') return <Sword className={className} />;
      if (category === 'location') return <MapPin className={className} />;
      return <FileText className={className} />;
  }
}

export const CATEGORY_LABELS: Record<CardCategory, string> = {
  suspect: 'مشتبه به',
  weapon: 'أداة جريمة',
  location: 'مكان',
};

const CATEGORY_STYLES: Record<
  CardCategory,
  { border: string; surface: string; iconBg: string; labelText: string }
> = {
  suspect: {
    border: 'border-rose-500/35',
    surface: 'bg-[#191520]',
    iconBg: 'bg-rose-500/15 text-rose-300',
    labelText: 'text-rose-300',
  },
  weapon: {
    border: 'border-amber-500/35',
    surface: 'bg-[#1B1915]',
    iconBg: 'bg-amber-500/15 text-amber-300',
    labelText: 'text-amber-300',
  },
  location: {
    border: 'border-emerald-500/35',
    surface: 'bg-[#131C1B]',
    iconBg: 'bg-emerald-500/15 text-emerald-300',
    labelText: 'text-emerald-300',
  },
};

export function CardVisual({
  card,
  selected = false,
  disabled = false,
  compact = false,
  onClick,
  noteTag,
}: {
  card: GameCard;
  selected?: boolean;
  disabled?: boolean;
  compact?: boolean;
  onClick?: () => void;
  noteTag?: string | null;
}) {
  const style = CATEGORY_STYLES[card.category];
  const interactive = Boolean(onClick) && !disabled;

  const baseClass = `w-full text-right rounded-xl border transition-all duration-150 ${
    compact ? 'p-3' : 'p-4'
  } ${style.surface} ${
    selected
      ? 'border-amber-400 ring-2 ring-amber-400/35 shadow-lg shadow-amber-950/30 -translate-y-0.5'
      : `${style.border}`
  } ${
    interactive
      ? 'cursor-pointer hover:border-white/30 active:scale-[0.98]'
      : disabled
      ? 'opacity-50 cursor-not-allowed'
      : ''
  }`;

  const inner = (
    <div className="flex items-start justify-between gap-3">
      <div className="min-w-0 flex-1">
        <div className={`text-[11px] font-medium ${style.labelText} flex items-center gap-1.5`}>
          <span>{CATEGORY_LABELS[card.category]}</span>
          {noteTag && (
            <>
              <span aria-hidden="true" className="text-white/30">·</span>
              <span className="text-slate-300">{noteTag}</span>
            </>
          )}
        </div>
        <div className={`font-display font-bold text-[#F3EFE6] mt-1 truncate ${compact ? 'text-sm' : 'text-base'}`}>
          {card.name}
        </div>
        {card.subtitle && !compact && (
          <div className="text-xs text-slate-400 mt-0.5 truncate">{card.subtitle}</div>
        )}
      </div>
      <div
        className={`shrink-0 rounded-lg flex items-center justify-center ${
          compact ? 'w-9 h-9' : 'w-10 h-10'
        } ${style.iconBg}`}
      >
        <CardCategoryIcon iconKey={card.iconKey} category={card.category} className={compact ? 'w-4 h-4' : 'w-5 h-5'} />
      </div>
    </div>
  );

  if (onClick) {
    return (
      <button type="button" onClick={onClick} disabled={disabled} className={baseClass}>
        {inner}
      </button>
    );
  }

  return <div className={baseClass}>{inner}</div>;
}
