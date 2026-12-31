import { fireEvent, render, screen, within, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import App from './App';
import { classicTeam, candidates, POSITIONS, type Player } from './engine';

const btn = (name:RegExp|string) => screen.getByRole('button',{name});
const open = (pos:string) => fireEvent.click(btn(new RegExp('^Court ' + pos + ',')));
function pick(pos:string, name:string) {
  open(pos);
  fireEvent.change(screen.getByRole('searchbox'),{target:{value:name}});
  const dialog = within(screen.getByRole('dialog'));
  fireEvent.click(dialog.getByRole('button',{name:new RegExp(name)}));
}
function startClassic() {
  const view = render(<App/>);
  fireEvent.click(btn('Rav’s five'));
  return view;
}
const correct = classicTeam();
describe('playable lineup', () => {
  beforeEach(() => localStorage.clear());
  it('opens the first empty position and enables submission only for a full lineup', () => {
    startClassic();
    pick('SG','Michael Jordan');
    for (const player of correct.filter(p => p.position !== 'SG')) {
      expect(screen.queryByRole('button',{name:'Submit lineup'})).toBeNull();
      fireEvent.click(btn('Pick a player'));
      const search = screen.getByRole('searchbox',{name:`Search ${player.position} players`});
      fireEvent.change(search,{target:{value:player.name}});
      fireEvent.keyDown(search,{key:'Enter'});
    }
    fireEvent.click(btn('Submit lineup'));
    expect(screen.getByText('You found all five in 1 guess.')).toBeVisible();
    const history = screen.getByText('Guess history');
    fireEvent.click(history);
    fireEvent.click(screen.getByText('5 / 5 correct'));
    expect(screen.getByText('Stephen Curry (2009)')).toBeVisible();
  });
  it('prevents duplicate picks across positions and permits editing', () => {
    startClassic();
    pick('PF','Anthony Davis');
    open('C');
    expect(btn(/Anthony Davis.*At PF/)).toBeDisabled();
    fireEvent.click(btn('Close player selection'));
    open('PF');
    fireEvent.click(btn('Remove Anthony Davis'));
    open('C');
    expect(btn(/Anthony Davis/)).toBeEnabled();
  });
  it('accepts one guess, preserves the locks, filters the clues and restores a game after reload', async () => {
    const view = startClassic();
    correct.forEach((p,i) => pick(p.position,i === 1 ? 'Kobe Bryant' : p.name));
    const submit = btn('Submit lineup');
    fireEvent.click(submit);
    fireEvent.click(submit);
    expect(screen.getByText('Guess 2 of 5')).toBeVisible();
    expect(btn(/^Court PG,/)).toBeDisabled();
    expect(btn(/^Court SG,/)).toBeDisabled();
    await waitFor(() => expect(btn(/^Court SG,/)).toBeEnabled());
    view.unmount();
    startClassic();
    expect(screen.getByText('Guess 2 of 5')).toBeVisible();
    expect(btn(/^Court PG,/)).toBeDisabled();
    open('SG');
    expect(screen.queryByRole('button',{name:/Kobe Bryant/})).toBeNull();
    fireEvent.change(screen.getByRole('searchbox'),{target:{value:'MJ'}});
    fireEvent.click(btn(/Michael Jordan/));
    fireEvent.click(btn('Submit lineup'));
    expect(screen.getByText('You found all five in 2 guesses.')).toBeVisible();
    fireEvent.click(btn('New practice game'));
    expect(screen.getByText('Guess 1 of 5')).toBeVisible();
    expect(btn('Practice')).toHaveAttribute('aria-pressed','true');
  });
  it('ends after five misses and reveals the answer', async () => {
    startClassic();
    const history:Player[][] = [];
    for (let n=0;n<5;n++) {
      const wrong = candidates(0,history,correct)[0];
      if (n===0) correct.slice(1).forEach(p => pick(p.position,p.name));
      pick(POSITIONS[0],wrong.name);
      history.push([wrong,...correct.slice(1)]);
      fireEvent.click(btn('Submit lineup'));
      if (n<4) await waitFor(() => expect(btn(/^Court PG,/)).toBeEnabled());
    }
    expect(screen.getByText(/You found 4 of 5/)).toBeVisible();
    expect(btn(/^Court PG, Stephen Curry/)).toBeDisabled();
    expect(screen.getByText('Missed')).toBeVisible();
  },12000);
  it('clears a pending reveal and preserves progress when switching modes', () => {
    const view = startClassic();
    correct.forEach((p,i) => pick(p.position,i === 1 ? 'Kobe Bryant' : p.name));
    const spy = vi.spyOn(window,'clearTimeout');
    fireEvent.click(btn('Submit lineup'));
    view.unmount();
    expect(spy).toHaveBeenCalled();
    spy.mockRestore();
    render(<App/>);
    expect(screen.getByText('Guess 1 of 5')).toBeVisible();
    fireEvent.click(btn('Rav’s five'));
    expect(screen.getByText('Guess 2 of 5')).toBeVisible();
  });
});

describe('progress with restricted browser storage', () => {
  beforeEach(() => localStorage.clear());
  it('keeps distinct rounds on write failure and saves them when storage recovers', () => {
    const blocked = vi.spyOn(Storage.prototype,'setItem').mockImplementation(() => {
      throw new DOMException('Read only','QuotaExceededError');
    });
    const view = startClassic();
    try {
      expect(screen.getByText(/Progress stays in this tab/)).toBeVisible();
      correct.forEach((p,i) => pick(p.position,i === 1 ? 'Kobe Bryant' : p.name));
      fireEvent.click(btn('Submit lineup'));
      fireEvent.click(btn('Practice'));
      expect(screen.getByText('Guess 1 of 5')).toBeVisible();
      pick('PG','Magic Johnson');
      fireEvent.click(btn('Rav’s five'));
      expect(screen.getByText('Guess 2 of 5')).toBeVisible();
      expect(btn(/^Court PG, Stephen Curry/)).toBeDisabled();
      fireEvent.click(btn('Practice'));
      expect(btn(/^Court PG, Magic Johnson/)).toBeVisible();
    } finally { blocked.mockRestore(); }
    fireEvent.click(btn('Rav’s five'));
    expect(screen.queryByText(/Progress stays in this tab/)).toBeNull();
    view.unmount();
    startClassic();
    expect(screen.getByText('Guess 2 of 5')).toBeVisible();
  },12000);

  it('restores the practice seed from the same record as the picks', () => {
    localStorage.setItem('beat-rav:seed','123');
    localStorage.setItem('beat-rav:v1:practice', JSON.stringify({
      seed:0,rows:[],picks:['curry',null,null,null,null],
    }));
    render(<App/>);
    fireEvent.click(btn('Practice'));
    expect(btn(/^Court PG, Stephen Curry/)).toBeVisible();
    expect(JSON.parse(localStorage.getItem('beat-rav:v1:practice')!).seed).toBe(0);
  });
});
