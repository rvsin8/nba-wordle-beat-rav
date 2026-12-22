import { Check, Plus } from 'lucide-react';
import { POSITIONS, compare, clueText, type Lineup, type Player } from '../engine';

export function CourtLines() {
  return <svg className="court-lines" viewBox="0 0 600 490" preserveAspectRatio="none" aria-hidden="true" fill="none">
    <g stroke="currentColor" strokeWidth="2.5">
      <path d="M18 16H582V474H18Z" />
      <path d="M51 474V352A253 253 0 0 1 549 352V474"/>
      <path d="M211 474V263H389V474" fill="#bd3816" fillOpacity=".42"/>
      <path d="M233 474V263H367V474"/>
      <path d="M233 263A67 67 0 0 1 367 263"/>
      <path d="M367 263A67 67 0 0 1 233 263" strokeDasharray="11 9"/>
      <path d="M233 16A67 67 0 0 0 367 16M252 433V420A48 48 0 0 1 348 420V433"/>
      <path d="M269 437h62M300 437v-7" strokeWidth="5"/>
      <circle cx="300" cy="420" r="10" strokeWidth="4"/>
      <path d="M199 304h12m-12 30h12m-12 30h12m-12 30h12m178-90h12m-12 30h12m-12 30h12m-12 30h12"/>
    </g>
  </svg>;
}

interface Props {
  currentAttempt: Lineup;
  attempts: Player[][];
  hiddenTeam: Player[];
  onTileClick: (i: number) => void;
  isRevealing: boolean;
  done: boolean;
}
const shortName = (p:Player) => {
  const surname = p.name.replace(/ Jr\.$/,'').split(' ').at(-1)!;
  return surname.length > 12 ? p.name.split(' ')[0] : surname;
};

export function GameGrid({ currentAttempt, attempts, hiddenTeam, onTileClick, isRevealing, done }: Props) {
  const last = attempts.at(-1);
  return <div className="court" role="group" aria-label="Starting five on court">
    <CourtLines/>
    {POSITIONS.map((pos,i) => {
      const p = currentAttempt[i];
      const solved = last && compare(last[i],hiddenTeam[i]) === 'correct';
      const name = p ? shortName(p) : pos;
      return <button key={pos} type="button" disabled={isRevealing || done || !!solved}
        className={`spot ${pos} ${p ? 'filled' : ''} ${solved ? 'solved' : ''}`}
        aria-label={`Court ${pos}, ${p?.name || 'Choose player'}${solved ? ', locked' : ''}`}
        onClick={() => onTileClick(i)}>
        <span className="disc">{solved ? <Check strokeWidth={3}/> : p ? pos : <Plus strokeWidth={2.7}/>}</span>
        <span className="tag">{name}</span>
      </button>;
    })}
  </div>;
}

export function History({ attempts, target }: { attempts: Player[][]; target: Player[] }) {
  if (!attempts.length) return null;
  return <section className="history" aria-label="Guess history">
    <h2>Guess history</h2>
    {attempts.map((row,j) => <details key={j}>
      <summary>Guess {j + 1}<span>{row.filter((p,i) => compare(p,target[i]) === 'correct').length} / 5 correct</span></summary>
      {row.map((p,i) => <div key={p.position} className="history-pick">
        <b>{p.position}</b><span>{p.name} ({p.year})</span>
        <strong className={compare(p,target[i])}>{clueText(p,target[i])}</strong>
      </div>)}
    </details>)}
  </section>;
}
