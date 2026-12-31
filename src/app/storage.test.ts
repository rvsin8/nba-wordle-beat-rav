import { beforeEach, describe, expect, it } from 'vitest';
import { classicTeam, easternDay, fresh, isLegal, readRound, ROSTER, saveRound } from './engine';
describe('daily progress', () => {
  beforeEach(() => localStorage.clear());
  it('rolls over at Eastern midnight in winter and summer', () => {
    expect(easternDay(new Date('2026-12-23T04:59:59Z'))).toBe('2026-12-22');
    expect(easternDay(new Date('2026-12-23T05:00:00Z'))).toBe('2026-12-23');
    expect(easternDay(new Date('2026-06-23T03:59:59Z'))).toBe('2026-06-22');
    expect(easternDay(new Date('2026-06-23T04:00:00Z'))).toBe('2026-06-23');
  });
  it('rejects duplicates, invalid positions and a stale practice save', () => {
    const answer = classicTeam();
    const invalid = [...answer];
    invalid[0] = answer[3];
    expect(isLegal(invalid,[],answer)).toBe(false);
    invalid[0] = answer[0];
    invalid[3] = ROSTER.find(p => p.name === 'Anthony Davis' && p.position === 'PF')!;
    invalid[4] = ROSTER.find(p => p.name === 'Anthony Davis' && p.position === 'C')!;
    expect(isLegal(invalid,[],answer)).toBe(false);
    saveRound('test',{history:[invalid],picks:invalid},44);
    expect(readRound('test',answer,44)).toEqual(fresh());
    saveRound('test',{history:[answer],picks:answer},44);
    expect(readRound('test',answer,45)).toEqual(fresh());
    expect(readRound('test',answer,44).history).toEqual([answer]);
    localStorage.setItem('test','{');
    expect(readRound('test',answer)).toEqual(fresh());
  });
});

it('rejects rows with an extra player or a non-array container', () => {
  const answer = classicTeam();
  const ids = answer.map(p => p.id);
  for (const row of [[...ids,'curry'],{...ids}]) {
    localStorage.setItem('bad',JSON.stringify({rows:[row],picks:ids}));
    expect(readRound('bad',answer)).toEqual(fresh());
  }
});
