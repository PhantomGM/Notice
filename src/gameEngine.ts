import { GameContext, NoticeboardPost } from './types';

// The AI Logic has been moved to server.ts to prevent exposing API keys.

export interface ActionResult {
  narrative: string;
  dangerDelta: number;
  npcUpdates: { name: string; affinityDelta: number; notes: string }[];
}

export async function generatePersonas(): Promise<string[]> {
  try {
    const res = await fetch('/api/personas');
    if (!res.ok) throw new Error(`Server error: ${res.status}`);
    return await res.json();
  } catch (e) {
    console.error("Failed to generate personas", e);
    return [
      "A disgraced alchemist looking for a quiet place to brew.",
      "A monster hunter on a strictly mandated vacation.",
      "A normal human who took a wrong turn at Albuquerque.",
      "A former familiar whose witch mysteriously vanished.",
      "A traveling merchant selling cursed trinkets."
    ];
  }
}

export async function generateDailyPost(context: GameContext): Promise<Omit<NoticeboardPost, 'id' | 'rotation' | 'color' | 'x' | 'y' | 'day'>> {
  try {
    const res = await fetch('/api/daily-post', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ context })
    });
    if (!res.ok) throw new Error(`Server error: ${res.status}`);
    return await res.json();
  } catch (e) {
    console.error("Failed to generate post", e);
    return {
      category: "Notices",
      content: "The noticeboard seems to be malfunctioning today. Please ignore the whispering.",
      author: "Village Council"
    };
  }
}

export async function resolvePlayerAction(action: string, context: GameContext): Promise<ActionResult> {
  try {
    const res = await fetch('/api/resolve-action', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action, context })
    });
    if (!res.ok) throw new Error(`Server error: ${res.status}`);
    return await res.json();
  } catch (e) {
    console.error("Failed to resolve action", e);
    return {
      narrative: "A thick fog rolls in, obscuring your actions. Nothing seems to have changed, but you feel uneasy.",
      dangerDelta: 5,
      npcUpdates: []
    };
  }
}

export async function generateFinale(context: GameContext) {
  try {
    const res = await fetch('/api/finale', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ context })
    });
    if (!res.ok) throw new Error(`Server error: ${res.status}`);
    return await res.json();
  } catch (e) {
    console.error("Failed to generate finale", e);
    return {
      title: "The Fog Consumes",
      narrative: "The fog rolls in, thicker than ever before. The village of Wytch Elm-on-the-Water fades into myth, and you along with it.",
      isWin: false
    };
  }
}
