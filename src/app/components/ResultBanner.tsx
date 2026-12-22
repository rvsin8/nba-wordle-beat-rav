import { ArrowRight, Copy } from 'lucide-react';
import { useState } from 'react';
import { compare, type Player } from '../engine';

interface Props {
  won: boolean;
  attempts: Player[][];
  target: Player[];
  label: string;
  onNext: () => void;
}

export function ResultBanner({ won, attempts, target, label, onNext }: Props) {
  const [status,setStatus] = useState('Copy score');
  const score = attempts.map(row => row.filter((p,i) => compare(p,target[i]) === 'correct').length);
  const result = 'Beat Rav · ' + label + '\n' + (won ? 'Solved in ' + attempts.length + '/5' : score.at(-1) + '/5 players found') +
    '\nCorrect picks: ' + score.join(' → ');
  async function copy() {
    try {
      await navigator.clipboard.writeText(result);
      setStatus('Copied');
    } catch { setStatus('Select text'); }
  }
  return <div className="results">
    <button className="action" onClick={onNext}>New practice game <ArrowRight size={20}/></button>
    {status === 'Select text'
      ? <textarea aria-label="Score to share" readOnly value={result} onFocus={e => e.target.select()}/>
      : <button className="copy" onClick={copy}><Copy size={16}/> {status}</button>}
  </div>;
}
