import { people, POSITIONS, type Position } from './roster';
export { POSITIONS };

export interface Player {
  id: string;
  name: string;
  year: number;
  position: Position;
  aliases: string[];
}
export type Lineup = (Player | null)[];
export type Mode = 'classic' | 'daily' | 'practice';
export type Clue = 'earlier' | 'later' | 'same' | 'correct';
export const LIMIT = 5;
export const ROSTER: Player[] = people.flatMap(([id, name, year, positions, aliases = []]) =>
  positions.map(position => ({ id, name, year, position, aliases })));
const pools = POSITIONS.map(pos => ROSTER.filter(p => p.position === pos));
export const empty = (): Lineup => POSITIONS.map(() => null);
export const classicTeam = () => ['curry','jordan','lebron','duncan','hakeem']
  .map((id,i) => pools[i].find(p => p.id === id)!);

// Seeded, using the roster's fixed order (locale-dependent sorting would change a puzzle).
export function practiceTeam(seed: number) {
  const result: Player[] = [];
  for (const pool of pools) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    const choices = pool.filter(p => !result.some(x => x.id === p.id));
    result.push(choices[Math.floor((seed / 4294967296) * choices.length)]);
  }
  return result;
}
export function dailyTeam(day: string) {
  const seed = [...day].reduce((n,c) => Math.imul(n ^ c.charCodeAt(0), 16777619) >>> 0, 2166136261);
  return practiceTeam(seed);
}
export function easternDay(now = new Date()) {
  return new Intl.DateTimeFormat('sv-SE', {
    timeZone:'America/New_York', year:'numeric', month:'2-digit', day:'2-digit',
  }).format(now);
}
export function compare(guess: Player, answer: Player): Clue {
  if (guess.id === answer.id && guess.position === answer.position) return 'correct';
  if (answer.year === guess.year) return 'same';
  return answer.year < guess.year ? 'earlier' : 'later';
}
export function clueText(guess: Player, target: Player) {
  return { earlier: 'Before ' + guess.year, later: 'After ' + guess.year,
    same: 'Also ' + guess.year, correct: 'Locked' }[compare(guess, target)];
}
export function candidates(index: number, attempts: Player[][], answer: Player[]) {
  const clues = attempts.map(row => compare(row[index], answer[index]));
  const taken = new Set(attempts.flatMap(row => row.filter((p,i) =>
    i !== index && compare(p,answer[i]) === 'correct').map(p => p.id)));
  return pools[index].filter(p => !taken.has(p.id) &&
    attempts.every((row,j) => compare(row[index],p) === clues[j]))
    .sort((a,b) => a.year - b.year || a.name.localeCompare(b.name));
}
const normalize = (s:string) => s.normalize('NFD').toLowerCase().replace(/[^a-z0-9]/g,'');
export function matchesSearch(player: Player, text: string) {
  const query = normalize(text);
  return [player.name, ...player.aliases, String(player.year)].some(s => normalize(s).includes(query));
}
export function isLegal(row: Lineup, history: Player[][], target: Player[]): row is Player[] {
  return history.length < LIMIT && row.length === POSITIONS.length &&
    new Set(row.map(p => p?.id)).size === POSITIONS.length &&
    POSITIONS.every((pos,i) => row[i]?.position === pos &&
      candidates(i,history,target).some(p => p.id === row[i]?.id));
}
export function victory(row: Player[] | undefined, target: Player[]) {
  return !!row && row.length === POSITIONS.length && row.every((p,i) => compare(p,target[i]) === 'correct');
}

export interface Round { history: Player[][]; picks: Lineup }
export function fresh(): Round { return { history:[], picks:empty() }; }
export function readRound(key: string, target: Player[], seed?: number): Round {
  // Only store IDs. Reconstruct and validate, so an outdated save can't trap a player.
  try {
    const raw = JSON.parse(localStorage.getItem(key) || 'null');
    if (!raw || raw.seed !== seed || !Array.isArray(raw.rows) || raw.rows.length > LIMIT) return fresh();
    const history: Player[][] = [];
    const decode = (ids: unknown) => {
      if (!Array.isArray(ids) || ids.length !== POSITIONS.length) return empty();
      return POSITIONS.map((_,i) => pools[i].find(p => p.id === ids[i]) || null);
    };
    for (const ids of raw.rows) {
      const row = decode(ids);
      if (victory(history.at(-1),target) || !isLegal(row,history,target)) return fresh();
      history.push(row);
    }
    const last = history.at(-1);
    if (last && (victory(last,target) || history.length === LIMIT)) return { history, picks:last };
    const picks = empty();
    last?.forEach((p,i) => { if (compare(p,target[i]) === 'correct') picks[i] = p; });
    decode(raw.picks).forEach((p,i) => {
      if (!p || picks[i] || picks.some(x => x?.id === p.id)) return;
      if (candidates(i,history,target).some(x => x.id === p.id)) picks[i] = p;
    });
    return {history,picks};
  } catch { return fresh(); }
}
export function saveRound(key: string, round: Round, seed?: number) {
  const ids = (row: Lineup) => row.map(p => p?.id || null);
  try {
    localStorage.setItem(key,JSON.stringify({ seed, rows:round.history.map(ids), picks:ids(round.picks) }));
    return true;
  } catch { return false; }
}
