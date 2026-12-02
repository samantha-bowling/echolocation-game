import { describe, it, expect } from 'vitest';
import { BOONS, applyBoonEffects, NO_BOON_EFFECTS } from '../boons';
import type { SpecialMechanic } from '../chapters';

const MECHANICS: SpecialMechanic[] = ['shrinking_target', 'moving_target', 'phantom_targets', 'combined_challenge'];

describe('applyBoonEffects', () => {
  it('every boon changes something in at least one chapter', () => {
    for (const boon of BOONS) {
      const changed = MECHANICS.some(mechanic => {
        const base = NO_BOON_EFFECTS(4, 0);
        const applied = applyBoonEffects(4, 0, [boon.id], mechanic);
        return JSON.stringify(base) !== JSON.stringify(applied);
      });
      expect(changed, `${boon.id} has no effect`).toBe(true);
    }
  });

  it('applies a zero time-penalty multiplier (Second Wind)', () => {
    expect(applyBoonEffects(4, 0, ['second_wind']).timePenaltyMultiplier).toBe(0);
  });

  it('adds pings and replays', () => {
    expect(applyBoonEffects(4, 0, ['conservation']).pings).toBe(6);
    expect(applyBoonEffects(4, 0, ['echo_memory']).replays).toBe(3);
    expect(applyBoonEffects(3, 0, ['speed_demon']).pings).toBe(2);
  });

  it('leaves unlimited replays unlimited', () => {
    expect(applyBoonEffects(4, -1, ['risk_reward']).replays).toBe(-1);
  });

  it("limits Beginner's Luck to shrinking chapters", () => {
    expect(applyBoonEffects(4, 0, ['beginners_luck'], 'shrinking_target').radiusMultiplier).toBeCloseTo(1.3);
    expect(applyBoonEffects(4, 0, ['beginners_luck'], 'moving_target').radiusMultiplier).toBe(1);
  });

  it('flags visual boons', () => {
    expect(applyBoonEffects(4, 0, ['phantom_sight']).phantomVisibility).toBe(true);
    expect(applyBoonEffects(4, 0, ['motion_tracker']).showTrail).toBe(true);
  });
});

describe('boon icons', () => {
  it('every boon icon is in the explicit icon map', async () => {
    const { getBoonIcon } = await import('@/components/boonIcons');
    const fallback = getBoonIcon('__missing__');
    for (const boon of BOONS) {
      if (boon.icon === 'Sparkles') continue;
      expect(getBoonIcon(boon.icon), `${boon.id} icon "${boon.icon}" missing`).not.toBe(fallback);
    }
  });
});
