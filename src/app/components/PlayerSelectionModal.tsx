import * as Dialog from '@radix-ui/react-dialog';
import { Check, Search, X } from 'lucide-react';
import { useRef, useState } from 'react';
import { matchesSearch, type Player, type Lineup } from '../engine';

interface Props {
  position: Player['position'];
  availablePlayers: Player[];
  picks?: Lineup;
  onSelect: (player: Player) => void;
  onClear?: () => void;
  onClose: () => void;
}

export function PlayerSelectionModal({ position, availablePlayers, picks = [], onSelect, onClear, onClose }: Props) {
  const [query,setQuery] = useState('');
  const searchInput = useRef<HTMLInputElement>(null);
  const [returnFocus] = useState(() => document.activeElement as HTMLElement | null);
  const list = availablePlayers.filter(p => p.position === position && matchesSearch(p,query));
  const current = picks.find(p => p?.position === position);
  const used = (p:Player) => picks.find(x => x?.position !== position && x?.id === p.id);
  const count = list.filter(p => !used(p)).length;
  return <Dialog.Root open onOpenChange={open => { if (!open) onClose(); }}>
    <Dialog.Portal>
      <Dialog.Overlay className="overlay"/>
      <Dialog.Content className="dialog picker"
        onOpenAutoFocus={e => { e.preventDefault(); searchInput.current?.focus(); }}
        onCloseAutoFocus={e => { e.preventDefault(); returnFocus?.focus(); }}>
        <div className="dialog-head">
          <Dialog.Title>SELECT {position}</Dialog.Title>
          <Dialog.Close className="icon-btn" aria-label="Close player selection"><X/></Dialog.Close>
        </div>
        <Dialog.Description>Only players who fit your draft clues appear here.</Dialog.Description>
        <label className="search"><Search size={19}/>
          <input type="search" ref={searchInput} aria-label={`Search ${position} players`} value={query}
            placeholder="Name, nickname or draft year" onChange={e => setQuery(e.target.value)}
            onKeyDown={e => {
              if (e.key === 'Enter' && count === 1 && !e.nativeEvent.isComposing)
                onSelect(list.find(p => !used(p))!);
            }}/>
        </label>
        <div className="list-head">
          <span role="status">{count} player{count === 1 ? '' : 's'} available</span>
          <span>NBA draft</span>
        </div>
        <div className="players" key={query}>
          {list.length === 0 && <p className="empty">No players found</p>}
          {list.map(p => {
            const existing = used(p);
            return <button key={p.id} disabled={!!existing} onClick={() => onSelect(p)}
              aria-pressed={current?.id === p.id} className="player-option">
              <span>{p.name}</span>
              {existing && <small>At {existing.position}</small>}
              {current?.id === p.id && <Check size={17}/>}
              <span className="draft-year">{p.year}</span>
            </button>;
          })}
        </div>
        {current && onClear && <button onClick={onClear} className="clear">Remove {current.name}</button>}
      </Dialog.Content>
    </Dialog.Portal>
  </Dialog.Root>;
}
