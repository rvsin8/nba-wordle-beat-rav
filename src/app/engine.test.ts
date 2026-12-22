import { describe, expect, it } from 'vitest';
import {
  POSITIONS, ROSTER, candidates, classicTeam, compare, dailyTeam, matchesSearch, practiceTeam,
} from './engine';

const player = (name: string) => ROSTER.find(p => p.name === name)!;

describe('roster and challenges', () => {
  it('uses full names and shares an identity across eligible positions', () => {
    expect(new Set(ROSTER.map(p => p.id)).size).toBe(119);
    expect(new Set(ROSTER.map(p => p.name)).size).toBe(119);
    for (const pos of POSITIONS) {
      const pool = ROSTER.filter(p => p.position === pos);
      expect(pool).toHaveLength(25);
      expect(new Set(pool.map(p => p.id)).size).toBe(25);
    }
    for (const p of ROSTER) {
      expect(p.name).toMatch(/\S+\s+\S+/);
      expect(p.id).toBe(player(p.name).id);
      expect(p.year).toBe(player(p.name).year);
    }
  });

  it('preserves the original five and supports full names and nicknames', () => {
    expect(classicTeam().map(p => p.name)).toEqual([
      'Stephen Curry', 'Michael Jordan', 'LeBron James', 'Tim Duncan', 'Hakeem Olajuwon',
    ]);
    const curry = player('Stephen Curry');
    for (const name of ['Stephen Curry', 'CURRY', 'Steph Curry']) {
      expect(matchesSearch(curry, name)).toBe(true);
    }
    expect(matchesSearch(curry, 'Jordan')).toBe(false);
    expect(ROSTER.filter(p => matchesSearch(p, 'Shaq'))).toHaveLength(1);
  });

  it('generates repeatable, varied lineups with five different players', () => {
    const days = ['2026-12-22', '2026-12-23', '2027-01-01', '2028-02-29'];
    const daily = days.map(dailyTeam);
    const practice = Array.from({ length: 300 }, (_, i) => practiceTeam(i));
    expect(days.map(dailyTeam)).toEqual(daily);
    expect(practiceTeam(42)).toEqual(practice[42]);
    for (const teams of [daily, practice]) {
      expect(new Set(teams.map(team => team.map(p => p.id).join('|'))).size).toBeGreaterThan(1);
      for (const team of teams) {
        expect(team.map(p => p.position)).toEqual(POSITIONS);
        expect(new Set(team.map(p => p.id)).size).toBe(5);
      }
    }
  });
});

describe('draft clues', () => {
  it('intersects both directions, keeps solved slots and distinguishes same-year players', () => {
    const answer = classicTeam();
    const first = [...answer], second = [...answer];
    first[0] = player('Chris Paul');
    second[0] = player('Kyrie Irving');
    expect(compare(first[0], answer[0])).toBe('later');
    expect(compare(second[0], answer[0])).toBe('earlier');
    expect(compare(first[1], answer[1])).toBe('correct');
    const remaining = candidates(0, [first, second], answer);
    expect(remaining).toContainEqual(answer[0]);
    expect(remaining.every(p => p.position === 'PG' && p.year > 2005 && p.year < 2011)).toBe(true);
    expect(candidates(1, [first, second], answer)).toEqual([answer[1]]);

    const target = [...answer], attempt = [...answer];
    target[1] = player('Kobe Bryant');
    attempt[1] = player('Ray Allen');
    expect(compare(attempt[1], target[1])).toBe('same');
    const sameYear = candidates(1, [attempt], target);
    expect(sameYear).toContainEqual(target[1]);
    expect(sameYear).not.toContainEqual(attempt[1]);
    expect(sameYear.every(p => p.year === 1996)).toBe(true);
  });
});

describe('clues for the whole roster', () => {
  it('keeps the real answer for every same-position guess and rules out misses', () => {
    for (let i = 0; i < POSITIONS.length; i++) {
      const pool = ROSTER.filter(p => p.position === POSITIONS[i]);
      for (const goal of pool) for (const guess of pool) {
        const target = classicTeam(), row = classicTeam();
        target[i] = goal;
        row[i] = guess;
        const next = candidates(i,[row],target);
        expect(next).toContain(goal);
        if (goal === guess) expect(next).toEqual([goal]);
        else expect(next).not.toContain(guess);
        expect(next.every(p => compare(guess,p) === compare(guess,goal))).toBe(true);
      }
    }
  });
});
