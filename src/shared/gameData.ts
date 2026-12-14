export type CardCategory = 'suspect' | 'weapon' | 'location';

export interface GameCard {
  id: string;
  name: string;
  subtitle?: string;
  category: CardCategory;
  iconKey: string;
}

export type GamePhase =
  | 'LOBBY'
  | 'ACCUSING'
  | 'OBJECTION_OPEN'
  | 'SELECTING_CLUE'
  | 'CLUE_REVIEW'
  | 'NO_OBJECTION'
  | 'GAME_OVER';

export interface RoomSettings {
  turnSeconds: number; // 0 = unlimited, or 30, 45, 60, 90
  objectionSeconds: number; // 15, 20, 30
}

export interface CustomDeckInput {
  suspects: string[];
  weapons: string[];
  locations: string[];
}

export interface ClientPlayer {
  id: string;
  name: string;
  connected: boolean;
  eliminated: boolean;
  cardCount: number;
  revealedCards: GameCard[];
}

export interface AccusationPayload {
  accuserId: string;
  accuserName: string;
  suspect: GameCard;
  weapon: GameCard;
  location: GameCard;
}

export interface PrivateCluePayload {
  fromPlayerId: string;
  fromPlayerName: string;
  card: GameCard;
}

export interface CaseLogEntry {
  id: string;
  turnNumber: number;
  type: 'accusation' | 'objection' | 'no_objection' | 'elimination' | 'timeout' | 'victory';
  message: string;
  timestamp: number;
}

export interface GameOverPayload {
  winnerId: string | null;
  winnerName: string | null;
  secretEnvelope: {
    suspect: GameCard;
    weapon: GameCard;
    location: GameCard;
  };
  reason: string;
}

export interface ClientRoomState {
  code: string;
  phase: GamePhase;
  hostId: string;
  myId: string;
  settings: RoomSettings;
  customDeck: CustomDeckInput;
  players: ClientPlayer[];
  myHand: GameCard[];
  boardDeck: {
    suspects: GameCard[];
    weapons: GameCard[];
    locations: GameCard[];
  };
  currentTurnPlayerId: string | null;
  turnNumber: number;
  phaseEndsAt: number | null;
  activeAccusation: AccusationPayload | null;
  objectorId: string | null;
  objectorName: string | null;
  passedPlayerIds: string[];
  matchingCardsForMe: GameCard[];
  privateClue: PrivateCluePayload | null;
  caseLog: CaseLogEntry[];
  gameOver: GameOverPayload | null;
}

export const DEFAULT_SUSPECTS: Array<{ name: string; subtitle: string; iconKey: string }> = [
  { name: 'د. طارق', subtitle: 'الطبيب الخاص', iconKey: 'stethoscope' },
  { name: 'سارة', subtitle: 'مهندسة القصر', iconKey: 'compass' },
  { name: 'فهد', subtitle: 'رجل الأعمال', iconKey: 'briefcase' },
  { name: 'نورة', subtitle: 'المحامية', iconKey: 'scale' },
  { name: 'خالد', subtitle: 'كبير الطهاة', iconKey: 'utensils' },
  { name: 'ليلى', subtitle: 'الرسامة', iconKey: 'palette' },
  { name: 'سلطان', subtitle: 'القبطان المتقاعد', iconKey: 'anchor' },
  { name: 'ريم', subtitle: 'الصحفية', iconKey: 'newspaper' },
  { name: 'عمر', subtitle: 'مدرب الفروسية', iconKey: 'trophy' },
  { name: 'مها', subtitle: 'عالمة الآثار', iconKey: 'scroll' },
  { name: 'فيصل', subtitle: 'الطيار الخاص', iconKey: 'plane' },
  { name: 'الجوهرة', subtitle: 'مديرة القصر', iconKey: 'key' },
];

export const DEFAULT_WEAPONS: Array<{ name: string; subtitle: string; iconKey: string }> = [
  { name: 'خنجر أثري', subtitle: 'سلاح حاد', iconKey: 'sword' },
  { name: 'شمعدان نحاسي', subtitle: 'ثقيل وصلب', iconKey: 'flame' },
  { name: 'زجاجة سم', subtitle: 'سم سريع المفعول', iconKey: 'flask' },
  { name: 'حبل حريري', subtitle: 'أداة خنق', iconKey: 'link' },
  { name: 'مفتاح إنجليزي', subtitle: 'أداة معدنية', iconKey: 'wrench' },
  { name: 'تمثال رخامي', subtitle: 'تحفة ثقيلة', iconKey: 'landmark' },
  { name: 'مسدس كاتم', subtitle: 'عيار صامت', iconKey: 'crosshair' },
  { name: 'مقص حديقة', subtitle: 'نصل مزدوج', iconKey: 'scissors' },
  { name: 'كأس مكسور', subtitle: 'زجاج كريستال', iconKey: 'wine' },
  { name: 'عصا بلياردو', subtitle: 'خشب صلب', iconKey: 'wand' },
  { name: 'سلك كهربائي', subtitle: 'تيار مكشوف', iconKey: 'zap' },
  { name: 'وسادة مخملية', subtitle: 'كتم الأنفاس', iconKey: 'feather' },
];

export const DEFAULT_LOCATIONS: Array<{ name: string; subtitle: string; iconKey: string }> = [
  { name: 'المكتبة القديمة', subtitle: 'الطابق الثاني', iconKey: 'book' },
  { name: 'قاعة الطعام', subtitle: 'الجناح الشرقي', iconKey: 'utensils' },
  { name: 'غرفة المعيشة', subtitle: 'البهو الأوسط', iconKey: 'sofa' },
  { name: 'المطبخ الملكي', subtitle: 'الطابق الأرضي', iconKey: 'flame' },
  { name: 'الحديقة الخلفية', subtitle: 'الفناء الخارجي', iconKey: 'trees' },
  { name: 'القبو السري', subtitle: 'تحت الأرض', iconKey: 'lock' },
  { name: 'المسبح الداخلي', subtitle: 'الجناح الغربي', iconKey: 'waves' },
  { name: 'الممر الشرقي', subtitle: 'رواق اللوحات', iconKey: 'door' },
  { name: 'مكتب القصر', subtitle: 'جناح المالك', iconKey: 'lamp' },
  { name: 'غرفة الضيوف', subtitle: 'الطابق العلوي', iconKey: 'bed' },
  { name: 'الشرفة المطلة', subtitle: 'الواجهة الأمامية', iconKey: 'moon' },
  { name: 'المرآب', subtitle: 'البوابة الجانبية', iconKey: 'car' },
  { name: 'غرفة السينما', subtitle: 'القبو العلوي', iconKey: 'film' },
  { name: 'سطح القصر', subtitle: 'أعلى البرج', iconKey: 'star' },
  { name: 'غرفة الألعاب', subtitle: 'طاولة البلياردو', iconKey: 'dice' },
  { name: 'مخزن المؤن', subtitle: 'خلف المطبخ', iconKey: 'box' },
  { name: 'الحمام الرخامي', subtitle: 'الجناح الملكي', iconKey: 'droplet' },
  { name: 'غرفة الموسيقى', subtitle: 'البيانو الكبير', iconKey: 'music' },
  { name: 'الدرج الحلزوني', subtitle: 'قلب القصر', iconKey: 'layers' },
  { name: 'البيت الزجاجي', subtitle: 'حديقة الزهور', iconKey: 'sun' },
  { name: 'غرفة الخزنة', subtitle: 'الباب الحديدي', iconKey: 'shield' },
  { name: 'البهو الرئيسي', subtitle: 'المدخل الكبير', iconKey: 'castle' },
  { name: 'غرفة الخرائط', subtitle: 'برج المراقبة', iconKey: 'map' },
];

export const MAX_PLAYERS = 11;
export const MIN_PLAYERS = 3;

export function getRequiredCardCounts(playerCount: number) {
  return {
    suspects: playerCount + 1,
    weapons: playerCount + 1,
    locations: playerCount * 2 + 1,
    total: playerCount * 4 + 3,
  };
}
