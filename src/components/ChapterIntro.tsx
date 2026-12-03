import { useState, useEffect } from 'react';
import { X, Radio, Target, Crosshair, Info, Lightbulb } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { ChapterConfig } from '@/lib/game/chapters';
import { markChapterIntroSeen } from '@/lib/game/chapterStats';

interface ChapterIntroProps {
  chapter: ChapterConfig;
  onClose: () => void;
}

export function ChapterIntro({ chapter, onClose }: ChapterIntroProps) {
  const [isVisible, setIsVisible] = useState(false);

  useEffect(() => {
    setIsVisible(true);
  }, []);

  const handleClose = () => {
    markChapterIntroSeen(chapter.id);
    setIsVisible(false);
    setTimeout(onClose, 300);
  };

  const getMechanicDetails = () => {
    switch (chapter.specialMechanic) {
      case 'shrinking_target':
        return {
          title: 'Shrinking Target',
          description: 'The contact gets smaller with every ping. Each ping you spend makes it harder to land on.',
          icon: '🎯',
          gameplayImpact: `The contact starts at ${chapter.targetSize}px and shrinks by ${chapter.mechanicDetails?.shrinkAmount || 3}px with every ping, down to ${chapter.mechanicDetails?.minTargetSize || 40}px. Your guess is judged against its final size, and you no longer get replays.`,
          strategyTip: 'More pings make you more certain but leave a smaller contact to hit. If you already know where it is, stop pinging and place your guess.',
        };
      case 'moving_target':
        return {
          title: 'Moving Target',
          description: 'The contact drifts between pings. Your latest echo is the only one that is current.',
          icon: '🌊',
          gameplayImpact: `Before each new ping, the contact moves ${chapter.mechanicDetails?.moveDistance || 30}px in a random direction. Older echoes point to where it used to be; your last echo tells you where it is now, and it stays put once you stop pinging.`,
          strategyTip: 'Trust your most recent echo over the earlier ones. Ping close to where you last heard it so the drift stays small next to the distance you are listening across.',
        };
      case 'phantom_targets':
        return {
          title: 'Phantom Echoes',
          description: 'Hidden decoys answer your pings too. Listen for the one that rings true.',
          icon: '👻',
          gameplayImpact: `${chapter.mechanicDetails?.phantomCount || 2} hidden decoys share the water with the real target, and you can't see any of them. Every ping brings back an echo from each contact. Decoys give themselves away: early on they're dry (no echo tail), then their tail cuts off after one faint echo, then they sound flatter than the real echo, and the boss's decoys sound right but always land after it. Levels 7 to 9 keep an extra ping to sort them out.`,
          strategyTip: 'Use your first ping to pick out the real echo, then follow only that one. Does it ring out, or stop short? Is it the highest, or the first to land?',
        };
      case 'combined_challenge':
        return {
          title: 'Ultimate Challenge',
          description: 'All mechanics combined! Shrinking, moving, and phantom targets.',
          icon: '⚡',
          gameplayImpact: `The contact shrinks by ${chapter.mechanicDetails?.shrinkAmount || 3}px with every ping, drifts ${chapter.mechanicDetails?.moveDistance || 30}px before each new one, and ${chapter.mechanicDetails?.phantomCount || 2} hidden decoys answer every ping, flatter than the real echo or landing after it.`,
          strategyTip: 'Pick out the real echo first (not flat, not last), follow your newest echo, and stop pinging once you are sure: every extra ping shrinks the contact.',
        };
      default:
        return {
          title: 'Classic Mode',
          description: 'Learn the fundamentals of echolocation.',
          icon: '🔵',
          gameplayImpact: null,
          strategyTip: null,
        };
    }
  };

  const mechanic = getMechanicDetails();

  return (
    <div
      className={`fixed inset-0 z-50 flex items-center justify-center p-4 transition-all duration-300 ${
        isVisible ? 'opacity-100' : 'opacity-0'
      }`}
      style={{
        background: `linear-gradient(135deg, ${chapter.theme.primary}20, ${chapter.theme.secondary}30)`,
        backdropFilter: 'blur(10px)',
      }}
    >
      <div
        className={`relative max-w-2xl w-full bg-card/95 backdrop-blur-sm rounded-2xl border-2 p-8 shadow-2xl transition-all duration-300 ${
          isVisible ? 'scale-100' : 'scale-95'
        }`}
        style={{
          borderColor: chapter.theme.primary,
        }}
      >
        {/* Close Button */}
        <button
          onClick={handleClose}
          className="absolute top-4 right-4 p-2 hover:bg-secondary/50 rounded-full transition-colors"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Content */}
        <div className="space-y-6 text-center">
          {/* Chapter Badge */}
          <div
            className="inline-block px-4 py-1 rounded-full text-sm font-semibold"
            style={{
              background: `${chapter.theme.primary}30`,
              color: chapter.theme.primary,
            }}
          >
            Chapter {chapter.id}
          </div>

          {/* Chapter Title */}
          <h2
            className="text-5xl font-display font-bold tracking-tight"
            style={{ color: chapter.theme.primary }}
          >
            {chapter.name}
          </h2>

          {/* Description */}
          <p className="text-xl text-muted-foreground">{chapter.description}</p>

          {/* Mechanic Preview */}
          {chapter.specialMechanic && (
            <div
              className="relative p-6 rounded-xl border-2 space-y-4 animate-pulse"
              style={{
                borderColor: `${chapter.theme.secondary}50`,
                background: `${chapter.theme.primary}10`,
              }}
            >
              <div className="text-6xl">{mechanic.icon}</div>
              <h3 className="text-2xl font-display font-bold text-foreground">
                {mechanic.title}
              </h3>
              <p className="text-muted-foreground">{mechanic.description}</p>
            </div>
          )}

          {/* Gameplay Impact */}
          {mechanic.gameplayImpact && (
            <div
              className="p-5 rounded-xl border-2 space-y-3 text-left"
              style={{
                borderColor: chapter.theme.primary,
                background: `${chapter.theme.primary}08`,
              }}
            >
              <div className="flex items-center gap-2">
                <Info className="w-5 h-5" style={{ color: chapter.theme.primary }} />
                <h4 className="font-semibold text-foreground">How It Works</h4>
              </div>
              <p className="text-sm text-muted-foreground leading-relaxed">
                {mechanic.gameplayImpact}
              </p>
            </div>
          )}

          {/* Strategy Tip */}
          {mechanic.strategyTip && (
            <div
              className="p-5 rounded-xl border space-y-3 text-left"
              style={{
                borderColor: `${chapter.theme.secondary}40`,
                background: `${chapter.theme.secondary}12`,
              }}
            >
              <div className="flex items-center gap-2">
                <Lightbulb className="w-5 h-5" style={{ color: chapter.theme.secondary }} />
                <h4 className="font-semibold text-foreground">Strategy Tip</h4>
              </div>
              <p className="text-sm text-muted-foreground leading-relaxed">
                {mechanic.strategyTip}
              </p>
            </div>
          )}

          {/* Stats Preview */}
          <div className="grid grid-cols-3 gap-4 pt-4">
            <div
              className="p-4 rounded-lg space-y-2"
              style={{ background: `${chapter.theme.primary}15` }}
            >
              <Radio className="w-6 h-6 mx-auto" style={{ color: chapter.theme.primary }} />
              <div className="text-2xl font-bold text-foreground">{chapter.basePings}</div>
              <div className="text-xs text-muted-foreground">Starting Pings</div>
            </div>
            <div
              className="p-4 rounded-lg space-y-2"
              style={{ background: `${chapter.theme.primary}15` }}
            >
              <Target className="w-6 h-6 mx-auto" style={{ color: chapter.theme.primary }} />
              <div className="text-2xl font-bold text-foreground">10</div>
              <div className="text-xs text-muted-foreground">Levels</div>
            </div>
            <div
              className="p-4 rounded-lg space-y-2"
              style={{ background: `${chapter.theme.primary}15` }}
            >
              <Crosshair className="w-6 h-6 mx-auto" style={{ color: chapter.theme.primary }} />
              <div className="text-2xl font-bold text-foreground">
                {chapter.targetSize}px
              </div>
              {/* Visual preview circle */}
              <div className="flex items-center justify-center py-2">
                <div
                  className="rounded-full border-2"
                  style={{
                    width: `${chapter.targetSize}px`,
                    height: `${chapter.targetSize}px`,
                    borderColor: chapter.theme.primary,
                    background: `${chapter.theme.primary}20`,
                  }}
                />
              </div>
              <div className="text-xs text-muted-foreground">Target Size</div>
            </div>
          </div>

          {/* CTA */}
          <Button
            size="lg"
            className="w-full h-14 text-lg font-semibold"
            style={{
              background: chapter.theme.primary,
              color: 'white',
            }}
            onClick={handleClose}
          >
            Begin Chapter {chapter.id}
          </Button>
        </div>
      </div>
    </div>
  );
}
