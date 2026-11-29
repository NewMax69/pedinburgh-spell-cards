export type SpellStatus = "edited" | "draft" | "failed";

export interface Spell {
  id: string;
  name: string;
  /** Второе название через «/», если оно есть в таблице */
  altName?: string;
  level: number;
  school: string;
  ritual: boolean;
  casting: string;
  range: string;
  duration: string;
  components: string;
  /** Художественное вступление (первый абзац авторского описания) */
  art: string;
  /** Абзацы механики */
  body: string[];
  /** Абзац «На высоких уровнях…» */
  upgrade: string;
  /** Официальное описание из таблицы (до авторской адаптации) */
  official?: string;
  /** Классы, которым доступно заклинание (из TTG Club) */
  classes?: string[];
  status: SpellStatus;
  source?: string;
  /** URL или idb:<key> */
  image?: string;
  custom?: boolean;
  /** Переопределённые элементы оформления (для своих карточек) */
  theme?: CardTheme;
  showArt?: boolean;
  showUpgrade?: boolean;
  showComponents?: boolean;
  /** Вместо строки компонентов под названием — художественное описание */
  artInHeader?: boolean;
  createdAt?: number;
  updatedAt?: number;
}

export interface CardTheme {
  header: string;
  accent: string;
  ink: string;
  paper: string;
  /** Цвет обводки рамки иллюстрации и бейджа */
  frame?: string;
  /** Заливка бейджа уровня */
  badge?: string;
  title?: string;
  body?: string;
  footer?: string;
}

export const DEFAULT_THEME: CardTheme = {
  header: "#B9F3B7",
  accent: "#B9F3B7",
  ink: "#141313",
  paper: "#FFFFFF",
  frame: "#141313",
  badge: "#141313",
  title: "#141313",
  body: "#141313",
  footer: "#141313",
};

export interface SpellRow {
  name: string;
  level: number;
  ritual: string;
  school: string;
  casting: string;
  range: string;
  duration: string;
  components: string;
  description: string;
  upgrade: string;
  overhaul: string;
  status: string;
  source: string;
  prompt: string;
}

export interface RenderOptions {
  theme?: CardTheme;
  showUpgrade?: boolean;
  showArt?: boolean;
  showComponents?: boolean;
  artInHeader?: boolean;
  units?: "m" | "ft";
  showSchool?: boolean;
  showBadge?: boolean;
}
