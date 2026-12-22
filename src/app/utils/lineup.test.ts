import { describe, it, expect } from 'vitest';
import { keepCorrectPlayers } from './lineup';
import { classicTeam, ROSTER } from '../engine';
const team = classicTeam();
describe('earned lineup progress', () => {
 it('carries correct choices and clears wrong or empty slots without mutating the attempt', () => {
  const wrong = ROSTER.find(p => p.name === 'Kobe Bryant')!;
  const attempt = [team[0],wrong,null,team[3],null];
  expect(keepCorrectPlayers(attempt,team)).toEqual([team[0],null,null,team[3],null]);
  expect(attempt).toEqual([team[0],wrong,null,team[3],null]);
 });
 it('requires both the player and position to match', () => {
  expect(keepCorrectPlayers([{...team[0],position:'SG'}],team)).toEqual([null,null,null,null,null]);
 });
 it('handles all-correct and empty lineups', () => {
  expect(keepCorrectPlayers(team,team)).toEqual(team);
  expect(keepCorrectPlayers([],team)).toEqual([null,null,null,null,null]);
 });
});
