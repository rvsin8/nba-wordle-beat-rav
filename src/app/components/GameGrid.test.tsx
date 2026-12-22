import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, it, expect, vi } from 'vitest';
import { GameGrid, History } from './GameGrid';
import { classicTeam, empty, ROSTER } from '../engine';

const team = classicTeam();
const base = { attempts: [], currentAttempt: empty(), hiddenTeam: team, done:false, isRevealing:false };
describe('accessible team court', () => {
  it('supports choosing positions from the keyboard', async () => {
    const select = vi.fn();
    render(<GameGrid {...base} onTileClick={select}/>);
    expect(screen.getAllByRole('button')).toHaveLength(5);
    await userEvent.tab();
    expect(screen.getByRole('button', {name:'Court PG, Choose player'})).toHaveFocus();
    await userEvent.keyboard('{Enter}');
    expect(select).toHaveBeenCalledWith(0);
  });
  it('labels solved positions and history without relying on color', () => {
    const first = [...team];
    first[1] = ROSTER.find(p => p.name === 'Kobe Bryant')!;
    render(<><GameGrid {...base} currentAttempt={[team[0], null, ...team.slice(2)]}
      attempts={[first]} onTileClick={vi.fn()}/><History attempts={[first]} target={team}/></>);
    expect(screen.getByRole('button',{ name: 'Court PG, Stephen Curry, locked' })).toBeDisabled();
    expect(screen.getByRole('button',{ name: 'Court SG, Choose player' })).toBeEnabled();
    expect(screen.getByText('Before 1996')).toBeInTheDocument();
    expect(screen.getByText('4 / 5 correct')).toBeInTheDocument();
  });
  it('prevents editing during reveal', () => {
    render(<GameGrid {...base} isRevealing onTileClick={vi.fn()}/>);
    screen.getAllByRole('button').forEach(button => expect(button).toBeDisabled());
  });
});
