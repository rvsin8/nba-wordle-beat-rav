import type { CSSProperties } from 'react';
import { Check, ChevronDown } from 'lucide-react';
import { POSITIONS, candidates, compare, clueText, type Lineup, type Player } from '../engine';

interface Props {
  currentAttempt: Lineup;
  attempts: Player[][];
  hiddenTeam: Player[];
  onTileClick: (i: number) => void;
  isRevealing: boolean;
  done: boolean;
}

const roles = ['Point guard', 'Shooting guard', 'Small forward', 'Power forward', 'Center'];
const sprites = import.meta.glob<string>('../../assets/lineup/*.webp', { eager: true, import: 'default' });
function artwork(position: string, player: Player | null, locked: boolean) {
  const state = locked ? '-locked' : player ? '-picked' : '';
  const filename = locked && player?.id === 'devin-booker' ? 'booker' : position.toLowerCase() + state;
  return {
    src: sprites[`../../assets/lineup/${filename}.webp`],
    needsShadow: filename === 'sg' || filename.includes('-'),
  };
}

export function GameGrid({ currentAttempt, attempts, hiddenTeam, onTileClick, isRevealing, done }: Props) {
  const last = attempts.at(-1);
  return <div className="court" role="group" aria-label={done ? 'The hidden lineup' : 'Starting five on court'}>
    {POSITIONS.map((pos,i) => {
      const p = currentAttempt[i];
      const solved = !!last && compare(last[i],hiddenTeam[i]) === 'correct';
      const sprite = artwork(pos,p,solved);
      const hint = last ? clueText(last[i],hiddenTeam[i]) : roles[i];
      const detail = solved ? 'Locked' : done ? 'Missed' : p ? `${p.year} draft` :
        `${candidates(i,attempts,hiddenTeam).length} left`;
      return <button key={pos} type="button" className="spot"
        disabled={isRevealing || done || solved}
        aria-label={`Court ${pos}, ${p?.name || 'Choose player'}${solved ? ', locked' : ''}`}
        aria-describedby={`clue-${pos}`} onClick={() => onTileClick(i)}>
        <span className={sprite.needsShadow ? 'sprite grounded' : 'sprite'} aria-hidden="true"
          style={{'--offset': `${20*i}%`} as CSSProperties}>
          <img src={sprite.src} alt="" width="230" height="440" draggable="false"/>
          <b>{pos}</b>
        </span>
        <span className="caption" id={`clue-${pos}`}>
          <b>{pos}</b>
          <span className="player-name">{p?.name ?? hint}</span>
          <span className="detail">{solved && <Check strokeWidth={3} aria-hidden="true"/>}
            {detail}{done && p && <span className="answer-year"> · {p.year}</span>}
          </span>
        </span>
      </button>;
    })}
  </div>;
}

export function History({ attempts, target }: { attempts: Player[][]; target: Player[] }) {
  return <details className="history">
    <summary>Guess history <ChevronDown aria-hidden="true"/></summary>
    {!attempts.length && <p>Your lineups and draft clues will appear here after your first guess.</p>}
    {attempts.map((row,j) => <details key={j}>
      <summary>Guess {j + 1}<span>{row.filter((p,i) => compare(p,target[i]) === 'correct').length} / 5 correct</span>
        <ChevronDown aria-hidden="true"/>
      </summary>
      {row.map((p,i) => <div key={p.position} className="history-pick">
        <b>{p.position}</b><span>{p.name} ({p.year})</span>
        <strong className={compare(p,target[i])}>{clueText(p,target[i])}</strong>
      </div>)}
    </details>)}
  </details>;
}
