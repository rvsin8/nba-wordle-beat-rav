import { useEffect, useRef, useState } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { ArrowRight, CalendarDays, Check, ChevronRight, CircleHelp, LockKeyhole, Shuffle, X } from 'lucide-react';
import {
  candidates, classicTeam, clueText, compare, dailyTeam, easternDay, isLegal, LIMIT,
  POSITIONS, practiceTeam, readRound, saveRound, victory, type Mode, type Player,
} from './engine';
import { keepCorrectPlayers } from './utils/lineup';
import { GameGrid, History } from './components/GameGrid';
import { PlayerSelectionModal } from './components/PlayerSelectionModal';
import { ResultBanner } from './components/ResultBanner';
import { HiddenTeamReveal } from './components/HiddenTeamReveal';

const names = {daily:'Daily', classic:'Rav’s five', practice:'Practice'};
const roles = ['Point guard','Shooting guard','Small forward','Power forward','Center'];
const newSeed = () => Math.floor(Math.random() * 4294967296);
function practiceSeed() {
  try {
    const old = localStorage.getItem('beat-rav:seed');
    if (old && /^\d{1,10}$/.test(old)) return Number(old);
  } catch {}
  return newSeed();
}

function Instructions() {
  return <Dialog.Root>
    <Dialog.Trigger className="help" aria-label="How to play"><CircleHelp size={19}/><span>How to play</span></Dialog.Trigger>
    <Dialog.Portal>
      <Dialog.Overlay className="overlay"/>
      <Dialog.Content className="dialog rules">
        <div className="dialog-head">
          <Dialog.Title>How to play</Dialog.Title>
          <Dialog.Close className="icon-btn" aria-label="Close instructions"><X/></Dialog.Close>
        </div>
        <Dialog.Description>Find all five hidden players in five guesses.</Dialog.Description>
        <ol>
          <li>Tap a court spot or position. Pick five different players and submit the lineup together.</li>
          <li>Correct picks lock in. Each miss tells you whether the target was drafted before, after or in the same year as your pick.</li>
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

export default function App() {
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
  useEffect(() => {
    try { localStorage.setItem('beat-rav:seed',String(seed)); } catch {}
  }, [seed]);
  return <>
    <header>
      <div className="topbar">
        <div className="brand" aria-label="Beat Rav">
          <svg width="49" height="38" viewBox="0 0 49 38" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.6">
            <path d="M3 11h16M0 19h18M6 27h12" strokeWidth="3.5"/>
            <g transform="rotate(28 29 19)">
              <circle cx="29" cy="19" r="17" fill="#ff6028"/>
              <path d="M12 19h34M29 2v34M18 6Q33 19 18 32M40 6Q25 19 40 32"/>
            </g>
          </svg>BEAT RAV
        </div>
        <nav aria-label="Game mode">{(Object.keys(names) as Mode[]).map(m =>
          <button key={m} aria-pressed={mode === m} onClick={() => {
            if (m === 'daily') setDay(easternDay());
            setMode(m);
          }}>{names[m]}</button>
        )}</nav>
        <Instructions/>
      </div>
    </header>
    <Game key={gameKey} storageKey={key} mode={mode} day={day} seed={seed} onNext={startPractice}/>
  </>;
}

function Game({ mode, day, seed, storageKey, onNext }: {
  mode: Mode; day: string; seed: number; storageKey: string; onNext: () => void;
}) {
  const [target] = useState(() => mode === 'classic' ? classicTeam() :
    mode === 'daily' ? dailyTeam(day) : practiceTeam(seed));
  const [round,setRound] = useState(() => readRound(storageKey,target,mode === 'practice' ? seed : undefined));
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
  const date = new Date(day + 'T12:00:00Z').toLocaleDateString('en-US', {
    weekday:'short', month:'short', day:'numeric', timeZone:'UTC',
  });
  const label = mode === 'daily' ? 'Daily · ' + day : names[mode];

  useEffect(() => () => { if (timer.current !== null) clearTimeout(timer.current); }, []);
  useEffect(() => { saveRound(storageKey,round,mode === 'practice' ? seed : undefined); }, [storageKey,round,mode,seed]);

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
    <div className="intro">
      <div>
        <h1>{done ? (won ? <>You beat <em>Rav!</em></> : <>Rav <em>wins.</em></>) :
          <>Find the <em>starting five</em></>}</h1>
        <p>{done ? (won ? `You found all five in ${history.length} ${history.length === 1 ? 'guess' : 'guesses'}.` :
          `You found ${hits} of 5. Here’s the hidden lineup.`) :
          'Five guesses. Use NBA draft years to narrow your picks.'}</p>
      </div>
      <div className="date">{mode === 'daily' ? <><CalendarDays size={17}/>{date}</> :
        mode === 'classic' ? 'Rav’s original lineup' : <><Shuffle size={17}/>Practice</>}</div>
    </div>

    <div className="board">
      <GameGrid currentAttempt={done ? target : picks} attempts={history} hiddenTeam={target}
        done={done} isRevealing={revealing} onTileClick={choose}/>
      <section className="sheet" aria-label="Lineup">
        <div className="score" role="status" aria-live="polite">
          <h2>{done ? 'Hidden lineup' : `Guess ${number} of ${LIMIT}`}</h2>
          <span>{done || last ? <><LockKeyhole size={15}/>{hits} of 5 found</> : `${count} of 5 picked`}</span>
        </div>
        {done && last ? <>
          <HiddenTeamReveal hiddenTeam={target} last={last}/>
          <ResultBanner won={won} attempts={history} target={target} label={label} onNext={onNext}/>
        </> : <>
          <div className={`lineup ${revealing ? 'reveal' : ''}`}>
            {POSITIONS.map((pos,i) => {
              const p = picks[i];
              const solved = locked(i);
              const hint = last && !solved ? clueText(last[i],target[i]) : null;
              const left = candidates(i,history,target).length;
              return <button type="button" key={pos} className={`line ${solved ? 'locked' : ''}`}
                disabled={revealing || !!solved} onClick={() => choose(i)}>
                <b className="pos">{pos}</b>
                <span className="pick">
                  {p ? p.name : roles[i]}
                  {p && <small>{p.year} draft</small>}
                  {!p && hint && <small className="hint">{hint} · {left} left</small>}
                </span>
                {solved ? <span className="lock-note"><Check size={18}/> Locked</span> :
                  <span className="pick-action">{p ? 'Edit' : 'Pick'}<ChevronRight size={16}/></span>}
              </button>;
            })}
          </div>
          <button className="action" disabled={revealing || count !== 5} onClick={submit}>
            {revealing ? 'Checking…' : count === 5 ? 'Submit lineup' : `Pick ${5-count} more ${count === 4 ? 'player' : 'players'}`}
            <ArrowRight size={21}/>
          </button>
        </>}
      </section>
    </div>
    <History attempts={history} target={target}/>
    {selecting !== null && <PlayerSelectionModal position={POSITIONS[selecting]}
      availablePlayers={candidates(selecting,history,target)} picks={picks} onSelect={pick}
      onClose={() => setSelecting(null)} onClear={() => pick(null)}/>}
  </main>;
}
