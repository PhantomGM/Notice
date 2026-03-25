import React, { useState, useEffect, useRef } from 'react';
import { GameState, GameContext, NoticeboardPost, LogEntry, NPC } from './types';
import { generatePersonas, generateDailyPost, resolvePlayerAction, generateFinale } from './gameEngine';
import { Send, AlertTriangle, Clock, Users, ScrollText, Skull, Trophy, Loader2 } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

const COLORS = ['bg-yellow-200', 'bg-pink-200', 'bg-blue-200', 'bg-green-200', 'bg-purple-200'];
const ACTIONS_PER_DAY = 2;

export default function App() {
  const [gameState, setGameState] = useState<GameState>('setup');
  const [personas, setPersonas] = useState<string[]>([]);
  const [customPersona, setCustomPersona] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [isProcessing, setIsProcessing] = useState(false);

  const [context, setContext] = useState<GameContext>({
    persona: '',
    day: 1,
    dangerMeter: 20,
    npcs: {},
    history: []
  });

  const [posts, setPosts] = useState<NoticeboardPost[]>([]);
  const [logs, setLogs] = useState<LogEntry[]>([]);
  const [actionsRemaining, setActionsRemaining] = useState(ACTIONS_PER_DAY);
  const [input, setInput] = useState('');
  const [finale, setFinale] = useState<{title: string, narrative: string, isWin: boolean} | null>(null);

  const logEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (gameState === 'setup') {
      generatePersonas().then(p => {
        setPersonas(p);
        setIsLoading(false);
      });
    }
  }, [gameState]);

  useEffect(() => {
    logEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [logs]);

  const addLog = (type: LogEntry['type'], content: string) => {
    setLogs(prev => [...prev, { id: Math.random().toString(36).substring(7), type, content, timestamp: new Date() }]);
  };

  const startGame = async (selectedPersona: string) => {
    setIsLoading(true);
    const initialContext = { ...context, persona: selectedPersona };
    setContext(initialContext);
    setGameState('playing');
    
    addLog('system', `Welcome to Wytch Elm-on-the-Water. You are: ${selectedPersona}`);
    await advanceDay(initialContext);
    setIsLoading(false);
  };

  const advanceDay = async (currentContext: GameContext) => {
    setIsProcessing(true);
    try {
      const postData = await generateDailyPost(currentContext);
      
      const newPost: NoticeboardPost = {
        ...postData,
        day: currentContext.day,
        id: Math.random().toString(36).substring(7),
        rotation: Math.floor(Math.random() * 10) - 5,
        color: COLORS[Math.floor(Math.random() * COLORS.length)],
        x: Math.floor(Math.random() * 60) + 10, // 10% to 70%
        y: Math.floor(Math.random() * 60) + 10, // 10% to 70%
      };

      setPosts(prev => [...prev, newPost]);
      addLog('post', `[NEW POST: ${newPost.category}] ${newPost.content} - ${newPost.author}`);
    } catch (e) {
      addLog('system', 'Something went wrong fetching the daily post.');
    } finally {
      setIsProcessing(false);
    }
  };

  const handleAction = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() || isProcessing) return;

    const userAction = input.trim();
    setInput('');
    addLog('player', userAction);
    setIsProcessing(true);

    try {
      const result = await resolvePlayerAction(userAction, context);
      
      addLog('gm', result.narrative);

      // Update Context
      const newDanger = Math.max(0, Math.min(100, context.dangerMeter + result.dangerDelta));
      const newNpcs = { ...context.npcs };
      
      result.npcUpdates.forEach((update: { name: string, affinityDelta: number, notes: string }) => {
        if (!newNpcs[update.name]) {
          newNpcs[update.name] = { name: update.name, affinity: 0, notes: '' };
        }
        newNpcs[update.name].affinity = Math.max(-100, Math.min(100, newNpcs[update.name].affinity + update.affinityDelta));
        newNpcs[update.name].notes = update.notes;
      });

      const MAX_HISTORY = 10;
      const newHistory = [
        ...context.history.slice(-MAX_HISTORY),
        { role: 'user' as const, text: userAction },
        { role: 'model' as const, text: result.narrative }
      ];

      const updatedContext = {
        ...context,
        dangerMeter: newDanger,
        npcs: newNpcs,
        history: newHistory
      };

      setContext(updatedContext);

      const newActionsRemaining = actionsRemaining - 1;
      setActionsRemaining(newActionsRemaining);

      if (newActionsRemaining <= 0) {
        const nextDay = updatedContext.day + 1;
        if (nextDay > 13) {
          // Trigger Finale
          const finaleResult = await generateFinale(updatedContext);
          setFinale(finaleResult);
          setGameState('game_over');
        } else {
          const nextContext = { ...updatedContext, day: nextDay };
          setContext(nextContext);
          setActionsRemaining(ACTIONS_PER_DAY);
          addLog('system', `--- Dawn of Day ${nextDay} ---`);
          // Note: advanceDay sets isProcessing natively, so we can await it
          await advanceDay(nextContext);
        }
      }
    } catch (err) {
      console.error('Action failed:', err);
      addLog('system', 'Something went wrong processing your action. Please try again.');
    } finally {
      setIsProcessing(false);
    }
  };

  if (gameState === 'setup') {
    return (
      <div className="min-h-screen bg-stone-900 text-stone-200 flex flex-col items-center justify-center p-8 font-sans">
        <div className="max-w-2xl w-full space-y-8">
          <div className="text-center space-y-4">
            <h1 className="text-5xl font-serif font-bold text-amber-500">The Village Noticeboard</h1>
            <p className="text-xl text-stone-400">Welcome to Wytch Elm-on-the-Water.</p>
          </div>

          {isLoading ? (
            <div className="flex flex-col items-center justify-center py-12 space-y-4">
              <Loader2 className="w-12 h-12 animate-spin text-amber-500" />
              <p className="text-stone-400 animate-pulse">Generating your new life...</p>
            </div>
          ) : (
            <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="space-y-6">
              <h2 className="text-2xl font-semibold border-b border-stone-700 pb-2">Choose your Persona:</h2>
              <div className="grid gap-4">
                {personas.map((p, i) => (
                  <button
                    key={i}
                    onClick={() => startGame(p)}
                    className="p-4 text-left bg-stone-800 hover:bg-stone-700 border border-stone-700 rounded-lg transition-colors"
                  >
                    {p}
                  </button>
                ))}
              </div>
              <div className="pt-4 border-t border-stone-700">
                <p className="mb-2 text-sm text-stone-400">Or write your own:</p>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={customPersona}
                    onChange={(e) => setCustomPersona(e.target.value)}
                    placeholder="A baker with a terrible secret..."
                    className="flex-1 bg-stone-800 border border-stone-700 rounded-lg px-4 py-2 focus:outline-none focus:border-amber-500"
                  />
                  <button
                    onClick={() => customPersona.trim() && startGame(customPersona)}
                    disabled={!customPersona.trim()}
                    className="px-6 py-2 bg-amber-600 hover:bg-amber-500 disabled:opacity-50 text-white font-semibold rounded-lg transition-colors"
                  >
                    Start
                  </button>
                </div>
              </div>
            </motion.div>
          )}
        </div>
      </div>
    );
  }

  if (gameState === 'game_over' && finale) {
    return (
      <div className="min-h-screen bg-stone-900 text-stone-200 flex flex-col items-center justify-center p-8 font-sans">
        <motion.div initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} className="max-w-2xl w-full bg-stone-800 p-8 rounded-2xl border border-stone-700 shadow-2xl text-center space-y-6">
          {finale.isWin ? <Trophy className="w-20 h-20 mx-auto text-amber-500" /> : <Skull className="w-20 h-20 mx-auto text-red-500" />}
          <h1 className="text-4xl font-serif font-bold">{finale.title}</h1>
          <p className="text-lg text-stone-300 leading-relaxed">{finale.narrative}</p>
          <button onClick={() => window.location.reload()} className="mt-8 px-8 py-3 bg-stone-700 hover:bg-stone-600 rounded-lg font-semibold transition-colors">
            Play Again
          </button>
        </motion.div>
      </div>
    );
  }

  return (
    <div className="flex h-screen w-full bg-stone-900 overflow-hidden font-sans text-stone-200">
      {/* Left: Corkboard */}
      <div className="w-2/3 h-full relative corkboard p-8 overflow-hidden">
        <AnimatePresence>
          {posts.map((post, i) => (
            <motion.div
              key={post.id}
              initial={{ opacity: 0, scale: 0.5, y: -50 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              className={`absolute w-64 p-4 ${post.color} text-stone-900 sticky-note flex flex-col`}
              style={{
                left: `${post.x}%`,
                top: `${post.y}%`,
                transform: `rotate(${post.rotation}deg)`,
                zIndex: i
              }}
            >
              <div className="w-3 h-3 rounded-full bg-red-500 shadow-sm mx-auto mb-2 -mt-2 border border-red-700"></div>
              <span className="text-xs font-bold uppercase tracking-wider opacity-60 mb-1">{post.category}</span>
              <p className="font-serif text-sm leading-relaxed flex-1">{post.content}</p>
              <span className="text-xs font-semibold mt-4 text-right italic">- {post.author}</span>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>

      {/* Right: Control Panel */}
      <div className="w-1/3 h-full flex flex-col bg-stone-900 border-l border-stone-800 shadow-2xl z-10">
        
        {/* Stats Header */}
        <div className="p-4 bg-stone-950 border-b border-stone-800 flex justify-between items-center">
          <div className="flex items-center gap-2">
            <Clock className="w-4 h-4 text-amber-500" />
            <span className="text-sm font-semibold">Day {context.day}/13</span>
          </div>
          <div className="flex items-center gap-2">
            <ScrollText className="w-4 h-4 text-blue-400" />
            <span className="text-sm font-semibold">Actions Remaining: {actionsRemaining}</span>
          </div>
        </div>

        {/* NPC Tracker */}
        {Object.keys(context.npcs).length > 0 && (
          <div className="px-4 py-2 bg-stone-900 border-b border-stone-800 max-h-32 overflow-y-auto">
            <div className="flex items-center gap-2 mb-2">
              <Users className="w-4 h-4 text-stone-400" />
              <span className="text-xs font-bold text-stone-400 uppercase tracking-wider">Known Villagers</span>
            </div>
            <div className="space-y-2">
              {Object.values(context.npcs).map((npc: NPC) => (
                <div key={npc.name} className="flex justify-between items-center text-xs">
                  <span className="font-semibold">{npc.name}</span>
                  <div className="flex items-center gap-2">
                    <span className="truncate max-w-[120px] text-stone-500 italic" title={npc.notes}>{npc.notes}</span>
                    <span className={`font-mono ${npc.affinity > 0 ? 'text-green-400' : npc.affinity < 0 ? 'text-red-400' : 'text-stone-400'}`}>
                      {npc.affinity > 0 ? '+' : ''}{npc.affinity}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Log Area */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {logs.map(log => (
            <motion.div 
              initial={{ opacity: 0, y: 10 }} 
              animate={{ opacity: 1, y: 0 }} 
              key={log.id} 
              className={`text-sm p-3 rounded-lg ${
                log.type === 'system' ? 'bg-stone-800 text-stone-400 italic text-center' :
                log.type === 'post' ? 'bg-amber-900/30 border border-amber-700/50 text-amber-200' :
                log.type === 'player' ? 'bg-blue-900/30 border border-blue-700/50 text-blue-200 ml-8' :
                'bg-stone-800 border border-stone-700 text-stone-300 mr-8'
              }`}
            >
              {log.content}
            </motion.div>
          ))}
          {isProcessing && (
            <div className="flex items-center gap-2 text-stone-500 text-sm p-3">
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>The village is reacting...</span>
            </div>
          )}
          <div ref={logEndRef} />
        </div>

        {/* Input Area */}
        <form onSubmit={handleAction} className="p-4 bg-stone-950 border-t border-stone-800">
          <div className="relative">
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              disabled={isProcessing}
              placeholder="Take an action or reply to a post..."
              className="w-full bg-stone-900 border border-stone-700 rounded-lg pl-4 pr-12 py-3 focus:outline-none focus:border-amber-500 disabled:opacity-50 text-sm"
            />
            <button
              type="submit"
              disabled={!input.trim() || isProcessing}
              className="absolute right-2 top-1/2 -translate-y-1/2 p-2 text-stone-400 hover:text-amber-500 disabled:opacity-50 transition-colors"
            >
              <Send className="w-4 h-4" />
            </button>
          </div>
          <p className="text-xs text-stone-600 mt-2 text-center">
            Try: "I pin a reply to the warning..." or "I wait by the board at midnight..."
          </p>
        </form>

      </div>
    </div>
  );
}
