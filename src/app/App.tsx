import { useEffect, useRef, useState } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { ArrowRight, Check, CircleHelp, X } from 'lucide-react';
import {
  candidates, classicTeam, compare, dailyTeam, easternDay, isLegal, LIMIT,
  POSITIONS, practiceTeam, readRound, saveRound, victory, type Mode, type Player, type Round,
} from './engine';
import { keepCorrectPlayers } from './utils/lineup';
import { GameGrid, History } from './components/GameGrid';
import { PlayerSelectionModal } from './components/PlayerSelectionModal';
import { ResultBanner } from './components/ResultBanner';
import brand from '../assets/lineup/brand.webp';

type Session = Map<Mode, { id: string; round: Round }>;
const names = {daily:'Daily', classic:'Rav’s five', practice:'Practice'};
const newSeed = () => Math.floor(Math.random() * 4294967296);
function practiceSeed() {
  try {
    const saved = JSON.parse(localStorage.getItem('beat-rav:v1:practice') || 'null');
    if (Number.isInteger(saved?.seed) && saved.seed >= 0 && saved.seed <= 0xffffffff) return saved.seed;
    const old = localStorage.getItem('beat-rav:seed');
    if (old && /^\d{1,10}$/.test(old)) return Number(old);
  } catch {}
  return newSeed();
}

function Instructions() {
  return <Dialog.Root>
    <Dialog.Trigger className="help" aria-label="How to play"><CircleHelp aria-hidden="true"/></Dialog.Trigger>
    <Dialog.Portal>
      <Dialog.Overlay className="overlay"/>
      <Dialog.Content className="dialog rules">
        <div className="dialog-head">
          <Dialog.Title>How to play</Dialog.Title>
          <Dialog.Close className="icon-btn" aria-label="Close instructions"><X/></Dialog.Close>
        </div>
        <Dialog.Description>Find all five hidden players in five guesses.</Dialog.Description>
        <ol>
          <li>Tap a blue silhouette or choose “Pick a player”. Pick five different players and submit the lineup together.</li>
          <li>Correct picks turn red and lock in. Each miss tells you whether the target was drafted before, after or in the same year as your pick.</li>
          <li>Only possible picks remain in the list. Try a year near the middle to narrow the field faster.</li>
        </ol>
        <p><b>Daily</b> gives everyone the same team. A new lineup arrives at midnight in New York. Reload to start a new day.</p>
        <p><b>Rav’s five</b> is the original lineup. <b>Practice</b> gives you a fresh team after each game.</p>
        <p>Years refer to the NBA draft, including supplemental picks. Your browser saves progress when local storage is available.</p>
        <Dialog.Close className="action">Got it <Check size={18}/></Dialog.Close>
      </Dialog.Content>
    </Dialog.Portal>
  </Dialog.Root>;
}

export function Header({ mode, onMode }: { mode: Mode; onMode: (mode: Mode) => void }) {
  return <header>
    <img className="brand" src={brand} alt="Beat Rav" width="304" height="54"/>
    <nav aria-label="Game mode">
      {(Object.keys(names) as Mode[]).map(m =>
        <button key={m} aria-pressed={mode === m} onClick={() => onMode(m)}>{names[m]}</button>
      )}
    </nav>
    <Instructions/>
  </header>;
}

export default function App() {
  // One unsaved round per mode, released when this app unmounts.
  const [session] = useState<Session>(() => new Map());
  const [mode,setMode] = useState<Mode>('daily');
  const [day,setDay] = useState(() => easternDay());
  const [seed,setSeed] = useState(practiceSeed);
  const key = 'beat-rav:v1:' + (mode === 'daily' ? day : mode);
  const gameKey = mode === 'practice' ? key + ':' + seed : key;
  const startPractice = () => {
    const next = newSeed();
    setSeed(next === seed ? (seed + 1) >>> 0 : next);
    setMode('practice');
  };
  return <>
    <Header mode={mode} onMode={next => {
      if (next === 'daily') setDay(easternDay());
      setMode(next);
    }}/>
    <Game key={gameKey} session={session} storageKey={key} mode={mode} day={day} seed={seed} onNext={startPractice}/>
  </>;
}

export function Game({ mode, day, seed, storageKey, onNext, session }: {
  mode: Mode; day: string; seed: number; storageKey: string; onNext: () => void; session?: Session;
}) {
  const [target] = useState(() => mode === 'classic' ? classicTeam() :
    mode === 'daily' ? dailyTeam(day) : practiceTeam(seed));
  const id = mode === 'practice' ? storageKey + ':' + seed : storageKey;
  const [round,setRound] = useState(() => {
    const pending = session?.get(mode);
    return pending?.id === id ? pending.round :
      readRound(storageKey,target,mode === 'practice' ? seed : undefined);
  });
  const [temporary,setTemporary] = useState(false);
  const {history,picks} = round;
  const [selecting,setSelecting] = useState<number | null>(null);
  const [revealing,setRevealing] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const last = history.at(-1);
  const won = victory(last,target);
  const done = won || history.length === LIMIT;
  const count = picks.filter(Boolean).length;
  const hits = last?.filter((p,i) => compare(p,target[i]) === 'correct').length || 0;
  const number = Math.min(history.length + (done ? 0 : 1), LIMIT);
  const locked = (i:number) => last && compare(last[i],target[i]) === 'correct';
  const label = mode === 'daily' ? 'Daily · ' + day : names[mode];

  useEffect(() => () => { if (timer.current !== null) clearTimeout(timer.current); }, []);
  useEffect(() => {
    const saved = saveRound(storageKey,round,mode === 'practice' ? seed : undefined);
    if (saved) session?.delete(mode);
    else session?.set(mode,{id,round});
    setTemporary(!saved);
  }, [storageKey,round,mode,seed,id,session]);

  function choose(i:number) {
    if (!done && !locked(i) && timer.current === null) setSelecting(i);
  }
  function pick(player: Player|null) {
    if (selecting === null || done || locked(selecting) || timer.current !== null) return;
    const i = selecting;
    if (player && (picks.some((p,j) => i !== j && p?.id === player.id) ||
      !candidates(i,history,target).some(x => x.id === player.id && x.position === player.position))) return;
    const next = [...picks];
    next[i] = player;
    setRound({history,picks:next});
    setSelecting(null);
  }
  function submit() {
    if (done || timer.current !== null || !isLegal(picks,history,target)) return;
    const rows = [...history,picks];
    const finished = rows.length === LIMIT || victory(picks,target);
    setSelecting(null);
    setRound({history:rows, picks:finished ? picks : keepCorrectPlayers(picks,target)});
    // Commit first, then debounce input briefly. Leaving the tab never loses a submitted guess.
    if (!finished) {
      setRevealing(true);
      timer.current = setTimeout(() => {
        timer.current = null;
        setRevealing(false);
      },window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 400);
    }
  }

  return <main>
    <div className="intro" role="status" aria-live="polite" aria-atomic="true">
      <h1>{done ? (won ? <>You beat <em>Rav!</em></> : <>Rav <em>wins.</em></>) : <>Starting <em>five</em></>}</h1>
      {done ? <p>{won ? `You found all five in ${history.length} ${history.length === 1 ? 'guess' : 'guesses'}.` :
        `You found ${hits} of 5. Here’s the hidden lineup.`}</p> :
        <p className={hits ? 'progress has-locks' : 'progress'}>
          <span>Guess {number} of {LIMIT}</span>
          <span aria-hidden="true">·</span>
          <span>{hits} locked</span>
        </p>}
    </div>
    <GameGrid currentAttempt={done ? target : picks} attempts={history} hiddenTeam={target}
      done={done} isRevealing={revealing} onTileClick={choose}/>
    {done ? <ResultBanner won={won} attempts={history} target={target} label={label} onNext={onNext}/> :
      <button className="action" disabled={revealing}
        onClick={count === POSITIONS.length ? submit : () => choose(picks.indexOf(null))}>
        {revealing ? 'Checking…' : count === POSITIONS.length ? 'Submit lineup' : 'Pick a player'}
        <ArrowRight aria-hidden="true"/>
      </button>}
    {temporary && <p className="storage-note" role="status">
      Progress stays in this tab. Reloading may lose your picks.
    </p>}
    <History attempts={history} target={target}/>
    {selecting !== null && <PlayerSelectionModal position={POSITIONS[selecting]}
      availablePlayers={candidates(selecting,history,target)} picks={picks} onSelect={pick}
      onClose={() => setSelecting(null)} onClear={() => pick(null)}/>}
  </main>;
}
