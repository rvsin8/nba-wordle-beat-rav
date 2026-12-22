import { compare, type Lineup, type Player } from '../engine';

export function keepCorrectPlayers(attempt: Lineup, target: Player[]): Lineup {
  return target.map((player,i) => {
    const guess = attempt[i];
    return guess && compare(guess,player) === 'correct' ? guess : null;
  });
}
