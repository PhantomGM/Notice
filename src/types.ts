export type GameState = 'setup' | 'playing' | 'game_over';

export interface NPC {
  name: string;
  affinity: number;
  notes: string;
}

export interface NoticeboardPost {
  id: string;
  day: number;
  category: string;
  content: string;
  author: string;
  rotation: number;
  color: string;
  x: number;
  y: number;
}

export interface LogEntry {
  id: string;
  type: 'system' | 'post' | 'player' | 'gm' | 'event';
  content: string;
  timestamp: Date;
}

export interface GameContext {
  persona: string;
  day: number;
  dangerMeter: number;
  npcs: Record<string, NPC>;
  history: { role: 'user' | 'model', text: string }[];
}
