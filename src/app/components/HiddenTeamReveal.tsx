import { Check } from 'lucide-react';
import { compare, type Player } from '../engine';

export function HiddenTeamReveal({ hiddenTeam, last }: { hiddenTeam: Player[]; last: Player[] }) {
  return <div className="lineup" aria-label="The hidden team">
    {hiddenTeam.map((p,i) => {
      const hit = compare(last[i],p) === 'correct';
      return <div key={p.position} className={`line ${hit ? 'locked' : ''}`}>
        <b className="pos">{p.position}</b>
        <span className="pick">{p.name}<small>{p.year} draft</small></span>
        {hit ? <Check aria-label="correct"/> : <span className="miss">Missed</span>}
      </div>;
    })}
  </div>;
}
