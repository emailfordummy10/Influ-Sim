/** All progression data lives here, separate from the 3D world, so new systems (money, shop) plug in as actions. */
export const CONTENT = {
  vlog: { name: 'Vlog ชีวิตห้องเช่า', base: 7, captions: ['ย้ายมาอยู่คนเดียววันแรก', 'รีวิวห้องเช่าแบบจริงใจ', 'หนึ่งวันของคนเริ่มต้นใหม่'] },
  food: { name: 'กินข้าวโชว์', base: 8, captions: ['บะหมี่ถ้วยสูตรลับ', 'อยู่รอดด้วยงบจำกัด', 'ของในตู้เย็นทำอะไรได้บ้าง'] },
  game: { name: 'สตรีมเกม', base: 6, captions: ['เล่นเกมบนคอมรุ่นคุณปู่', 'เฟรมเรตต่ำแต่ใจสู้', 'ด่านนี้ต้องผ่านคืนนี้'] },
  dance: { name: 'เต้นตามเทรนด์', base: 9, captions: ['ท่าใหม่ซ้อมสามรอบ', 'เต้นหน้าพัดลม', 'ห้องแคบแต่ขอเต้น'] },
} as const;

export type ContentType = keyof typeof CONTENT;

export interface Post { id: number; type: ContentType; caption: string; day: number; likes: number; views: number; gain: number }

export interface GameState {
  minutes: number; // since 00:00 of day 1
  energy: number;
  meals: number;
  followers: number;
  posts: Post[];
  draft: ContentType | null;
  fan: boolean;
  lamp: boolean;
  curtain: boolean; // true = open
}

export const NEW_GAME: GameState = {
  minutes: 16 * 60 + 30, energy: 80, meals: 3, followers: 0, posts: [], draft: null, fan: true, lamp: false, curtain: true,
};

export type Action =
  | { type: 'tick'; minutes: number }
  | { type: 'toggle'; key: 'fan' | 'lamp' | 'curtain' }
  | { type: 'eat' }
  | { type: 'sleep' }
  | { type: 'record'; content: ContentType }
  | { type: 'publish'; caption: string; random: number }
  | { type: 'discard' }
  | { type: 'reset' };

export const RECORD_COST = 25;
export const dayOf = (m: number) => Math.floor(m / 1440) + 1;
export const clock = (m: number) => `${String(Math.floor((m % 1440) / 60)).padStart(2, '0')}:${String(Math.floor(m % 60)).padStart(2, '0')}`;
export const isPrime = (m: number) => m % 1440 >= 18 * 60 && m % 1440 < 22 * 60;

function advance(s: GameState, minutes: number): GameState {
  const next = s.minutes + minutes;
  return { ...s, minutes: next, meals: dayOf(next) > dayOf(s.minutes) ? 3 : s.meals };
}

export function reducer(s: GameState, a: Action): GameState {
  switch (a.type) {
    case 'tick': return advance(s, a.minutes);
    case 'toggle': return { ...s, [a.key]: !s[a.key] };
    case 'eat':
      if (s.meals <= 0 || s.energy >= 100) return s;
      return advance({ ...s, meals: s.meals - 1, energy: Math.min(100, s.energy + 25) }, 20);
    case 'sleep': {
      const wake = 7 * 60;
      const today = s.minutes % 1440;
      const skip = today < wake ? wake - today : 1440 - today + wake;
      return { ...advance(s, skip), energy: 100, meals: 3, lamp: false };
    }
    case 'record':
      if (s.energy < RECORD_COST || s.draft) return s;
      return advance({ ...s, energy: s.energy - RECORD_COST, draft: a.content }, 60);
    case 'publish': {
      if (!s.draft) return s;
      const fresh = s.posts[0]?.type === s.draft ? 0.6 : 1;
      const prime = isPrime(s.minutes) ? 1.5 : 1;
      const gain = Math.max(1, Math.round((CONTENT[s.draft].base * (0.6 + a.random * 0.8) + s.followers * 0.05) * fresh * prime));
      const post: Post = {
        id: (s.posts[0]?.id ?? 0) + 1, type: s.draft, caption: a.caption, day: dayOf(s.minutes), gain,
        likes: Math.round(gain * (1.5 + a.random)), views: Math.round(gain * (9 + a.random * 8)),
      };
      return { ...s, followers: s.followers + gain, posts: [post, ...s.posts].slice(0, 30), draft: null };
    }
    case 'discard': return { ...s, draft: null };
    case 'reset': return NEW_GAME;
  }
}

const KEY = 'influencer-sim:v1';
export function load(): GameState {
  try {
    const raw = localStorage.getItem(KEY);
    const saved = raw ? JSON.parse(raw) : null;
    if (saved && typeof saved.minutes === 'number' && Array.isArray(saved.posts)) return { ...NEW_GAME, ...saved };
  } catch { /* storage unavailable: start fresh */ }
  return NEW_GAME;
}
export function save(s: GameState) {
  try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* ignore */ }
}
