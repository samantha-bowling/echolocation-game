import { Trophy, Clock, Target, Zap } from 'lucide-react';
import { calculateScore, formatRank, getRankColor } from '@/lib/game/scoring';

// A guess on the contact (not the centre), with 2 of 6 pings to spare.
// Built from the real scoring so the example can't drift from the rules.
const EXAMPLE_GUESS = { accuracy: 100, hit: true, bullseye: false, missDistance: 0 };
const EXAMPLE = calculateScore(EXAMPLE_GUESS, { pingsUsed: 4, totalPings: 6, timeSeconds: 28.5 });

export function TutorialScoreExample() {
  const c = EXAMPLE.components;
  const color = getRankColor(EXAMPLE.rank);
  return (
    <div className="space-y-4 animate-scale-in">
      {/* Rank Badge */}
      <div className="flex items-center justify-center gap-3">
        <div className={`flex items-center justify-center w-16 h-16 rounded-lg border-2 ${color.bg} ${color.border}`}>
          <span className={`text-3xl font-bold ${color.text}`}>{formatRank(EXAMPLE.rank)}</span>
        </div>
        <div className="text-left">
          <div className="text-sm text-muted-foreground">Total Score</div>
          <div className="text-3xl font-bold">{EXAMPLE.total}</div>
        </div>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-2 gap-3">
        <div className="flat-card p-3 space-y-1">
          <div className="flex items-center gap-2">
            <Target className="w-4 h-4 text-primary" />
            <span className="text-xs text-muted-foreground">Accuracy</span>
          </div>
          <div className="text-2xl font-bold">{EXAMPLE_GUESS.accuracy}%</div>
        </div>

        <div className="flat-card p-3 space-y-1">
          <div className="flex items-center gap-2">
            <Zap className="w-4 h-4 text-primary" />
            <span className="text-xs text-muted-foreground">Pings</span>
          </div>
          <div className="text-2xl font-bold">4/6</div>
        </div>

        <div className="flat-card p-3 space-y-1">
          <div className="flex items-center gap-2">
            <Clock className="w-4 h-4 text-primary" />
            <span className="text-xs text-muted-foreground">Time</span>
          </div>
          <div className="text-2xl font-bold">28.5s</div>
        </div>

        <div className="flat-card p-3 space-y-1">
          <div className="flex items-center gap-2">
            <Trophy className="w-4 h-4 text-primary" />
            <span className="text-xs text-muted-foreground">On Contact</span>
          </div>
          <div className="text-2xl font-bold text-echo-success">Yes</div>
        </div>
      </div>

      {/* Score Breakdown */}
      <div className="flat-card p-4 space-y-2">
        <h3 className="text-sm font-semibold mb-3">Score Breakdown</h3>

        <div className="space-y-2 text-sm">
          <div className="flex justify-between">
            <span className="text-muted-foreground">Accuracy (100% × 6)</span>
            <span className="font-medium text-echo-success">+{c.accuracy}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-muted-foreground">On contact</span>
            <span className="font-medium text-echo-success">+{c.hitBonus}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-muted-foreground">Spare pings (2)</span>
            <span className="font-medium text-echo-success">+{c.sparePingBonus}</span>
          </div>
          <div className="flex justify-between border-t border-border pt-2 font-bold">
            <span>Final Score</span>
            <span>{EXAMPLE.total}</span>
          </div>
        </div>
      </div>

      {/* Scoring Tips */}
      <div className="text-xs text-muted-foreground space-y-1">
        <p>• <span className="font-medium">Land on the contact:</span> 600 for accuracy plus 200 for a hit, and 100 more for a bullseye in its centre third</p>
        <p>• <span className="font-medium">Spend your pings:</span> each leftover ping is only worth 30, so listening always pays</p>
        <p>• <span className="font-medium">Challenge mode:</span> up to +150 for finishing under 20 seconds; after a minute you lose 3 per second</p>
        <p>• <span className="font-medium">Regular levels</span> need a B (a guess just off the rim). <span className="font-medium">Boss levels</span> need an A: land on the contact</p>
      </div>
    </div>
  );
}
