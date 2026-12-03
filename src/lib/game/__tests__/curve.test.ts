import { describe, it, expect } from 'vitest';
import { getLevelConfig, CHAPTERS } from '../chapters';
import { resetProgressIfScoringChanged, SCORING_VERSION } from '../scoringVersion';

const levels = Array.from({ length: 50 }, (_, i) => {
  const level = i + 1;
  return getLevelConfig(Math.floor(i / 10) + 1, level);
});

describe('level curve', () => {
  it('shrinks the contact through levels 1-9 of every chapter', () => {
    for (let ch = 0; ch < 5; ch++) {
      const sizes = levels.slice(ch * 10, ch * 10 + 9).map(l => l.targetSize);
      for (let i = 1; i < sizes.length; i++) expect(sizes[i]).toBeLessThan(sizes[i - 1]);
    }
  });

  it('never adds pings as a chapter goes on, and bosses have the fewest', () => {
    for (let ch = 0; ch < 5; ch++) {
      const pings = levels.slice(ch * 10, ch * 10 + 10).map(l => l.pings);
      for (let i = 1; i < pings.length; i++) expect(pings[i]).toBeLessThanOrEqual(pings[i - 1]);
      expect(pings[9]).toBe(Math.min(...pings));
    }
  });

  it('opens each chapter easier than the previous one ended (sawtooth)', () => {
    for (let ch = 1; ch < 5; ch++) {
      expect(levels[ch * 10].targetSize).toBeGreaterThan(levels[ch * 10 - 2].targetSize);
    }
  });

  it('gives decoy chapters an extra ping in levels 7-9', () => {
    expect(levels[36].pings).toBe(levels[26].pings + 1);
    expect(levels[46].pings).toBe(levels[26].pings + 1);
  });

  it('shows each chapter’s first level in its display fields', () => {
    for (const chapter of CHAPTERS) {
      const first = getLevelConfig(chapter.id, (chapter.id - 1) * 10 + 1);
      expect(chapter.targetSize).toBe(first.targetSize);
      expect(chapter.basePings).toBe(first.pings);
    }
  });
});

describe('resetProgressIfScoringChanged', () => {
  const makeStorage = (entries: Record<string, string>) => {
    const map = new Map(Object.entries(entries));
    return {
      getItem: (k: string) => map.get(k) ?? null,
      setItem: (k: string, v: string) => void map.set(k, v),
      removeItem: (k: string) => void map.delete(k),
      map,
    };
  };

  it('clears progress once, keeps settings', () => {
    const storage = makeStorage({ echo_classic_progress: '{"level":12}', echo_volume: '0.5' });
    expect(resetProgressIfScoringChanged(storage as unknown as Storage)).toBe(true);
    expect(storage.map.has('echo_classic_progress')).toBe(false);
    expect(storage.map.get('echo_volume')).toBe('0.5');
    expect(storage.map.get('echo_scoring_version')).toBe(String(SCORING_VERSION));
    storage.setItem('echo_classic_progress', '{"level":3}');
    expect(resetProgressIfScoringChanged(storage as unknown as Storage)).toBe(false);
    expect(storage.map.has('echo_classic_progress')).toBe(true);
  });
});
