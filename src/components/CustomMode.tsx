import { useState, useEffect, useRef, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Slider } from '@/components/ui/slider';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { AUDIO_THEMES } from '@/lib/audio/engine';
import { CustomGameConfig, validateCustomConfig, ARENA_PRESETS, loadCustomPresets, saveCustomPreset, deleteCustomPreset, CustomPreset, decodeShareCodeToConfig, DEFAULT_CUSTOM_CONFIG } from '@/lib/game/customConfig';
import { createSaveSlot } from '@/lib/game/saveSlotManager';
import { toast } from '@/hooks/use-toast';
import { loadLastConfigDB, saveLastConfigDB, clearLastConfigDB } from '@/lib/game/customSessionDB';
import { autoGenerateSlotName, renameSaveSlot, duplicateSaveSlot } from '@/lib/game/saveSlotManager';
import { exportSessionAsFile, importSessionFromFile, generateShareURL } from '@/lib/game/exportImport';
import { SaveSlot } from '@/lib/game/customSessionDB';
import { SaveSlotPicker } from '@/components/SaveSlotPicker';
import { ConsoleModule, ConsolePage, LitButton, RubberKey, StatusLamp, TapeLabel } from '@/components/sonar/ConsoleParts';
import { cn } from '@/lib/utils';

export function CustomMode() {
  const navigate = useNavigate();
  
  const [pingsMode, setPingsMode] = useState<'limited' | 'unlimited'>('limited');
  const [pingsCount, setPingsCount] = useState(5);
  const [showPingLocations, setShowPingLocations] = useState(true);
  const [pingReplaysEnabled, setPingReplaysEnabled] = useState(false);
  const [replaysCount, setReplaysCount] = useState(0);
  const [targetSize, setTargetSize] = useState([100]);
  const [movementMode, setMovementMode] = useState<'static' | 'after-pings'>('static');
  const [movementTrigger, setMovementTrigger] = useState(3);
  const [timerEnabled, setTimerEnabled] = useState(true);
  const [noiseLevel, setNoiseLevel] = useState([0]);
  const [decoys, setDecoys] = useState(false);
  const [theme, setTheme] = useState('sonar');
  const [arenaSize, setArenaSize] = useState<'small' | 'medium' | 'large'>('medium');
  const [numberOfRounds, setNumberOfRounds] = useState(1);
  const [hintsEnabled, setHintsEnabled] = useState(false);
  const [hintLevel, setHintLevel] = useState<'basic' | 'detailed'>('basic');
  
  // Preset management
  const [presets, setPresets] = useState<Record<string, CustomPreset>>({});
  const [showSaveDialog, setShowSaveDialog] = useState(false);
  const [presetName, setPresetName] = useState('');
  const [showImportDialog, setShowImportDialog] = useState(false);
  const [importCode, setImportCode] = useState('');
  const [importError, setImportError] = useState('');
  
  // Win condition
  const [winConditionType, setWinConditionType] = useState<'none' | 'proximity'>('none');
  const [proximityThreshold, setProximityThreshold] = useState(80);
  const [enforceWinCondition, setEnforceWinCondition] = useState(true);

  // Session state
  const [sessionLoading, setSessionLoading] = useState(true);
  
  // Rename/Duplicate dialog state
  const [showRenameDialog, setShowRenameDialog] = useState(false);
  const [showDuplicateDialog, setShowDuplicateDialog] = useState(false);
  const [selectedSlot, setSelectedSlot] = useState<SaveSlot | null>(null);
  const [newSlotName, setNewSlotName] = useState('');

  // Export/Import state
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [showShareDialog, setShowShareDialog] = useState(false);
  const [shareUrl, setShareUrl] = useState('');

  useEffect(() => {
    setPresets(loadCustomPresets());
    
    // Load last used config
    const loadData = async () => {
      const lastConfig = await loadLastConfigDB();
      if (lastConfig) {
        loadConfigIntoState(lastConfig);
      }
      
      setSessionLoading(false);
    };
    
    loadData();
  }, []);

  const loadConfigIntoState = (config: CustomGameConfig) => {
    setPingsMode(config.pingsMode);
    setPingsCount(config.pingsCount);
    setShowPingLocations(config.showPingLocations ?? true);
    setPingReplaysEnabled(config.pingReplaysEnabled ?? false);
    setReplaysCount(config.replaysCount ?? 0);
    setTargetSize([config.targetSize]);
    setMovementMode(config.movementMode);
    setMovementTrigger(config.movementTrigger || 3);
    setTimerEnabled(config.timerEnabled);
    setTheme(config.theme);
    setNoiseLevel([config.noiseLevel]);
    setDecoys(config.decoys);
    setArenaSize(config.arenaSize);
    setNumberOfRounds(config.numberOfRounds);
    setHintsEnabled(config.hintsEnabled);
    setHintLevel(config.hintLevel);
    setWinConditionType(config.winCondition?.type || 'none');
    setProximityThreshold(config.winCondition?.proximityThreshold || 80);
    setEnforceWinCondition(config.enforceWinCondition ?? true);
  };

  const handleBegin = async () => {
    const config: CustomGameConfig = {
      pingsMode,
      pingsCount,
      showPingLocations,
      pingReplaysEnabled,
      replaysCount,
      targetSize: targetSize[0],
      movementMode,
      movementTrigger,
      timerEnabled,
      theme,
      noiseLevel: noiseLevel[0],
      decoys,
      arenaSize,
      numberOfRounds,
      hintsEnabled,
      hintLevel,
      winCondition: winConditionType === 'none' ? { type: 'none' } : {
        type: winConditionType,
        proximityThreshold,
      },
      enforceWinCondition,
    };

    const validatedConfig = validateCustomConfig(config);
    await saveLastConfigDB(validatedConfig);

    // Generate new slot name
    const slotName = await autoGenerateSlotName();

    navigate('/custom-game', { 
      state: { 
        config: validatedConfig,
        createNewSlot: true,
        slotName 
      } 
    });
  };

  // SaveSlotPicker handlers
  const handleSelectSlot = (slotId: string) => {
    navigate('/custom-game', { state: { slotId, resumeSession: true } });
  };

  const handleNewGame = () => {
    toast({ 
      title: 'Configure Settings', 
      description: 'Set up your game below and click Begin Custom Round' 
    });
  };

  const handleExportSlot = (slot: SaveSlot) => {
    exportSessionAsFile(slot.session, `${slot.name}.json`);
  };

  const handleShareSlot = async (slot: SaveSlot) => {
    try {
      const url = await generateShareURL(slot.session);
      setShareUrl(url);
      setShowShareDialog(true);
    } catch (error) {
      console.error('Failed to generate share URL:', error);
      toast({ title: 'Error', description: 'Failed to generate share URL.', variant: 'destructive' });
    }
  };

  const handleRenameSlot = (slot: SaveSlot) => {
    setSelectedSlot(slot);
    setNewSlotName(slot.name);
    setShowRenameDialog(true);
  };

  const handleRenameConfirm = async () => {
    if (!selectedSlot || !newSlotName.trim()) return;
    
    try {
      await renameSaveSlot(selectedSlot.id, newSlotName.trim());
      setShowRenameDialog(false);
      setSelectedSlot(null);
      setNewSlotName('');
      toast({ title: 'Renamed', description: `Save renamed to "${newSlotName}"` });
      window.dispatchEvent(new Event('storage'));
    } catch (error) {
      console.error('Failed to rename slot:', error);
      toast({ title: 'Error', description: 'Failed to rename save.', variant: 'destructive' });
    }
  };

  const handleDuplicateSlot = (slot: SaveSlot) => {
    setSelectedSlot(slot);
    setNewSlotName(`${slot.name} (Copy)`);
    setShowDuplicateDialog(true);
  };

  const handleDuplicateConfirm = async () => {
    if (!selectedSlot || !newSlotName.trim()) return;
    
    try {
      await duplicateSaveSlot(selectedSlot.id, newSlotName.trim());
      setShowDuplicateDialog(false);
      setSelectedSlot(null);
      setNewSlotName('');
      toast({ title: 'Duplicated', description: `Created "${newSlotName}"` });
      window.dispatchEvent(new Event('storage'));
    } catch (error) {
      console.error('Failed to duplicate slot:', error);
      toast({ title: 'Error', description: 'Failed to duplicate save.', variant: 'destructive' });
    }
  };

  const handleResetToDefaults = async () => {
    loadConfigIntoState(DEFAULT_CUSTOM_CONFIG);
    await clearLastConfigDB();
    toast({
      title: 'Reset to Defaults',
      description: 'All settings have been reset to default values.',
    });
  };

  // Export/Import handlers

  const handleImportSession = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    try {
      const session = await importSessionFromFile(file);
      const slotName = await autoGenerateSlotName();
      await createSaveSlot(`${slotName} (Imported)`, session);

      toast({
        title: 'Game Imported',
        description: 'Successfully imported game from file',
        duration: 2000,
      });
      
      window.dispatchEvent(new Event('storage'));

      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    } catch (error) {
      console.error('Import failed:', error);
      toast({
        title: 'Import Failed',
        description: error instanceof Error ? error.message : 'Failed to import game',
        variant: 'destructive',
      });

      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };


  const handleCopyShareUrl = () => {
    navigator.clipboard.writeText(shareUrl);
    toast({
      title: 'Link Copied',
      description: 'Share link copied to clipboard',
      duration: 2000,
    });
  };

  const handleSavePreset = () => {
    if (!presetName.trim()) return;
    
    const config: CustomGameConfig = {
      pingsMode,
      pingsCount,
      showPingLocations,
      pingReplaysEnabled,
      replaysCount,
      targetSize: targetSize[0],
      movementMode,
      movementTrigger,
      timerEnabled,
      theme,
      noiseLevel: noiseLevel[0],
      decoys,
      arenaSize,
      numberOfRounds,
      hintsEnabled,
      hintLevel,
      winCondition: winConditionType === 'none' ? { type: 'none' } : {
        type: winConditionType,
        proximityThreshold,
      },
      enforceWinCondition,
    };
    
    saveCustomPreset(presetName.trim(), config);
    setPresets(loadCustomPresets());
    setShowSaveDialog(false);
    setPresetName('');
  };

  const loadPreset = (preset: CustomPreset) => {
    loadConfigIntoState(preset.config);
  };

  const handleDeletePreset = (name: string) => {
    deleteCustomPreset(name);
    setPresets(loadCustomPresets());
  };

  const handleImportConfig = () => {
    const decoded = decodeShareCodeToConfig(importCode);
    if (decoded) {
      loadConfigIntoState(decoded);
      
      setShowImportDialog(false);
      setImportCode('');
      setImportError('');
      toast({ title: 'Configuration imported successfully!' });
    } else {
      setImportError('Invalid share code. Please check and try again.');
    }
  };

  const loadPresetConfig = (preset: 'easy' | 'normal' | 'hard') => {
    switch (preset) {
      case 'easy':
        setPingsMode('unlimited');
        setPingsCount(10);
        setTargetSize([120]);
        setTimerEnabled(false);
        setHintsEnabled(true);
        setHintLevel('detailed');
        setArenaSize('medium');
        setMovementMode('static');
        setMovementTrigger(3);
        setDecoys(false);
        setNoiseLevel([0]);
        setNumberOfRounds(1);
        setWinConditionType('none');
        toast({
          title: "Easy Mode Loaded",
          description: "Settings configured for learning and practice",
        });
        break;
        
      case 'normal':
        setPingsMode('limited');
        setPingsCount(5);
        setTargetSize([100]);
        setTimerEnabled(true);
        setHintsEnabled(true);
        setHintLevel('basic');
        setArenaSize('medium');
        setMovementMode('static');
        setMovementTrigger(3);
        setDecoys(false);
        setNoiseLevel([0]);
        setNumberOfRounds(1);
        setWinConditionType('none');
        toast({
          title: "Normal Mode Loaded",
          description: "Balanced difficulty settings",
        });
        break;
        
      case 'hard':
        setPingsMode('limited');
        setPingsCount(3);
        setTargetSize([60]);
        setTimerEnabled(true);
        setHintsEnabled(false);
        setHintLevel('basic');
        setArenaSize('large');
        setMovementMode('after-pings');
        setMovementTrigger(2);
        setDecoys(false);
        setNoiseLevel([20]);
        setNumberOfRounds(1);
        setWinConditionType('proximity');
        setProximityThreshold(90);
        toast({
          title: "Hard Mode Loaded",
          description: "Challenge mode for experienced players",
        });
        break;
    }
  };

  const ROUND_OPTIONS = [1, 3, 5, 10, 25, -1];
  const QUICK = [
    { id: 'easy' as const, label: 'EASY', note: 'unlimited pings · big contact · hints · no clock' },
    { id: 'normal' as const, label: 'NORMAL', note: '5 pings · 100px · clock on · basic hints' },
    { id: 'hard' as const, label: 'HARD', note: '3 pings · 60px · large arena · no hints' },
  ];

  return (
    <ConsolePage
      title="DIVE PLANNER"
      onBack={() => navigate('/')}
      right={<RubberKey className="h-12 text-base" onClick={() => navigate('/logbook?tab=custom')}>LOGBOOK</RubberKey>}
    >
      <input ref={fileInputRef} type="file" accept=".json" className="hidden" onChange={handleImportSession} />

      <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-6 items-start">
        {/* Column 1: saved dives and presets */}
        <div className="flex flex-col gap-6">
          {!sessionLoading && (
            <ConsoleModule label="SAVED DIVES" className="px-5 py-5">
              <SaveSlotPicker
                onSelectSlot={handleSelectSlot}
                onNewGame={handleNewGame}
                onExportSlot={handleExportSlot}
                onShareSlot={handleShareSlot}
                onRenameSlot={handleRenameSlot}
                onDuplicateSlot={handleDuplicateSlot}
              />
            </ConsoleModule>
          )}
          <ConsoleModule label="QUICK SETUPS" className="px-5 py-5 gap-4">
            {QUICK.map((q, i) => (
              <button key={q.id} type="button" onClick={() => loadPresetConfig(q.id)} className="bg-transparent border-0 p-0 text-left cursor-pointer flex flex-col gap-1 group">
                <TapeLabel className="self-start text-lg group-hover:brightness-110" rotate={[-1.5, 1, -0.8][i]}>{q.label}</TapeLabel>
                <span className="font-typewriter text-sm text-sonar-dim pl-2">{q.note}</span>
              </button>
            ))}
          </ConsoleModule>
          <ConsoleModule label="MY PRESETS" className="px-5 py-5 gap-4">
            {Object.keys(presets).length === 0
              ? <span className="font-typewriter text-sm text-sonar-dim">None saved yet.</span>
              : (
                <div className="flex flex-wrap gap-3">
                  {Object.entries(presets).map(([name, preset]) => (
                    <span key={name} className="inline-flex items-center gap-1">
                      <button type="button" onClick={() => loadPreset(preset)} className="sonar-dymo !rotate-0 border-0 cursor-pointer">{name.toUpperCase()}</button>
                      <button type="button" onClick={() => handleDeletePreset(name)} aria-label={`Delete preset ${name}`} className="bg-transparent border-0 text-sonar-dim hover:text-sonar-text cursor-pointer px-1">✕</button>
                    </span>
                  ))}
                </div>
              )}
            <RubberKey className="self-start h-11 text-sm" onClick={() => setShowSaveDialog(true)}>SAVE CURRENT</RubberKey>
          </ConsoleModule>
        </div>

        {/* Column 2: rules and pings */}
        <div className="flex flex-col gap-6">
          <ConsoleModule label="RULES" className="px-5 py-5 gap-5">
            <PlannerRow label="ROUNDS" note={numberOfRounds === -1 ? 'Cozy: rounds until you stop' : numberOfRounds === 1 ? 'One round' : `${numberOfRounds} rounds, scores add up`}>
              <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Rounds">
                {ROUND_OPTIONS.map(n => (
                  <SegmentKey key={n} active={numberOfRounds === n} onClick={() => setNumberOfRounds(n)}>{n === -1 ? 'COZY' : n}</SegmentKey>
                ))}
              </div>
            </PlannerRow>
            <PlannerRow label="CHALLENGE" note={winConditionType === 'none' ? 'Play for score' : `Land at ${proximityThreshold}% accuracy or better (100% is on the contact)`}>
              <div className="flex gap-2" role="radiogroup" aria-label="Challenge">
                <SegmentKey active={winConditionType === 'none'} onClick={() => setWinConditionType('none')}>NONE</SegmentKey>
                <SegmentKey active={winConditionType === 'proximity'} onClick={() => setWinConditionType('proximity')}>ACCURACY</SegmentKey>
              </div>
            </PlannerRow>
            {winConditionType === 'proximity' && (
              <>
                <Fader label="REQUIRED ACCURACY" value={proximityThreshold} display={`${proximityThreshold}%`} min={50} max={100} step={5} onChange={setProximityThreshold} />
                <PlannerSwitch label="MUST MEET IT TO ADVANCE" checked={enforceWinCondition} onChange={setEnforceWinCondition} />
              </>
            )}
            <PlannerSwitch label="CLOCK" note={timerEnabled ? 'Time scores: up to +150 under 20s' : 'No clock, take your time'} checked={timerEnabled} onChange={setTimerEnabled} />
          </ConsoleModule>

          <ConsoleModule label="PINGS" className="px-5 py-5 gap-5">
            <PlannerSwitch label="UNLIMITED PINGS" checked={pingsMode === 'unlimited'} onChange={(v) => setPingsMode(v ? 'unlimited' : 'limited')} />
            {pingsMode === 'limited' && <Fader label="PINGS" value={pingsCount} display={String(pingsCount)} min={1} max={20} step={1} onChange={setPingsCount} />}
            <PlannerSwitch label="SHOW WHERE I PINGED" note={showPingLocations ? 'Numbered marks on the scope' : 'Hardcore: no marks, ears only'} checked={showPingLocations} onChange={setShowPingLocations} />
            <PlannerSwitch label="REPLAYS" note={pingReplaysEnabled ? `Click a mark to hear it again (${replaysCount === 0 ? 'unlimited' : replaysCount})` : 'Remember what you heard'} checked={pingReplaysEnabled} onChange={setPingReplaysEnabled} />
            {pingReplaysEnabled && <Fader label="REPLAYS" value={replaysCount} display={replaysCount === 0 ? 'UNLIMITED' : String(replaysCount)} min={0} max={10} step={1} onChange={setReplaysCount} />}
          </ConsoleModule>
        </div>

        {/* Column 3: contact, audio, assists, dive */}
        <div className="flex flex-col gap-6">
          <ConsoleModule label="CONTACT" className="px-5 py-5 gap-5">
            <div className="flex items-center gap-5">
              <div className="flex-1"><Fader label="SIZE" value={targetSize[0]} display={`${targetSize[0]}PX`} min={40} max={150} step={10} onChange={(v) => setTargetSize([v])} /></div>
              <span aria-hidden="true" className="sonar-scope rounded-lg w-[92px] h-[92px] flex-none flex items-center justify-center">
                <span className="rounded-full border-2 border-sonar-phosphor/70" style={{ width: targetSize[0] * 0.55, height: targetSize[0] * 0.55, boxShadow: '0 0 10px rgb(var(--sonar-phosphor) / 0.35)' }} />
              </span>
            </div>
            <PlannerRow label="MOVEMENT" note={movementMode === 'static' ? 'Stays put' : `Drifts once you've sent ${movementTrigger} pings`}>
              <div className="flex gap-2" role="radiogroup" aria-label="Movement">
                <SegmentKey active={movementMode === 'static'} onClick={() => setMovementMode('static')}>STILL</SegmentKey>
                <SegmentKey active={movementMode === 'after-pings'} onClick={() => setMovementMode('after-pings')}>DRIFTS</SegmentKey>
              </div>
            </PlannerRow>
            {movementMode === 'after-pings' && (
              <Fader label="DRIFT AFTER" value={movementTrigger} display={`${movementTrigger} PINGS`} min={2} max={pingsMode === 'unlimited' ? 10 : Math.max(2, pingsCount - 1)} step={1} onChange={setMovementTrigger} />
            )}
          </ConsoleModule>

          <ConsoleModule label="AUDIO · ASSISTS" className="px-5 py-5 gap-5">
            <div role="radiogroup" aria-label="Sound theme" className="grid grid-cols-2 gap-3">
              {AUDIO_THEMES.map(t => (
                <button key={t.id} type="button" role="radio" aria-checked={theme === t.id} onClick={() => setTheme(t.id)} className="flex items-center gap-2.5 bg-transparent border-0 p-0 cursor-pointer text-left">
                  <StatusLamp color={theme === t.id ? 'green' : 'off'} size={12} />
                  <span className={cn('font-label text-xs tracking-[0.12em]', theme === t.id ? 'text-sonar-text' : 'text-sonar-dim')}>{t.name.toUpperCase()}</span>
                </button>
              ))}
            </div>
            <PlannerSwitch label="DECOYS" note="Two hidden fakes answer every ping (clipped and flat)" checked={decoys} onChange={setDecoys} />
            <PlannerRow label="ARENA">
              <div className="flex gap-2" role="radiogroup" aria-label="Arena size">
                {(Object.keys(ARENA_PRESETS) as Array<keyof typeof ARENA_PRESETS>).map(size => (
                  <SegmentKey key={size} active={arenaSize === size} onClick={() => setArenaSize(size)}>{size.toUpperCase()}</SegmentKey>
                ))}
              </div>
            </PlannerRow>
            <PlannerSwitch label="HINTS" checked={hintsEnabled} onChange={setHintsEnabled} />
            {hintsEnabled && (
              <div className="flex gap-2" role="radiogroup" aria-label="Hint detail">
                <SegmentKey active={hintLevel === 'basic'} onClick={() => setHintLevel('basic')}>BASIC</SegmentKey>
                <SegmentKey active={hintLevel === 'detailed'} onClick={() => setHintLevel('detailed')}>DETAILED</SegmentKey>
              </div>
            )}
          </ConsoleModule>

          <div className="flex flex-wrap items-end gap-5">
            <LitButton color="green" width={260} height={88} className="text-[30px]" onClick={handleBegin}>
              <span>DIVE</span>
              <span className="text-[12px] tracking-[0.22em] mt-1">{numberOfRounds === -1 ? 'COZY ROUNDS' : `${numberOfRounds} ROUND${numberOfRounds === 1 ? '' : 'S'}`}</span>
            </LitButton>
            <RubberKey className="h-12 text-sm mb-1" onClick={handleResetToDefaults}>DEFAULTS</RubberKey>
          </div>
        </div>
      </div>

      {/* Save Preset Dialog */}
      <Dialog open={showSaveDialog} onOpenChange={setShowSaveDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Save Preset</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="preset-name">Preset Name</Label>
              <Input
                id="preset-name"
                value={presetName}
                onChange={(e) => setPresetName(e.target.value)}
                placeholder="e.g., Expert Challenge"
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleSavePreset();
                  if (e.key === 'Escape') setShowSaveDialog(false);
                }}
                autoFocus
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowSaveDialog(false)}>
              Cancel
            </Button>
            <Button onClick={handleSavePreset} disabled={!presetName.trim()}>
              Save Preset
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Import Dialog */}
      {showImportDialog && (
        <div className="fixed inset-0 bg-background/80 backdrop-blur-sm z-50 flex items-center justify-center p-6">
          <div className="frosted-modal max-w-md w-full space-y-6 animate-scale-in">
            <div className="flex items-center justify-between">
              <h3 className="text-heading-2">Import Configuration</h3>
              <Button
                variant="ghost"
                size="icon"
                onClick={() => {
                  setShowImportDialog(false);
                  setImportCode('');
                  setImportError('');
                }}
              >
                ×
              </Button>
            </div>
            
            <div className="space-y-3">
              <p className="text-small text-muted-foreground">
                Paste a share code to load its configuration:
              </p>
              
              <input
                type="text"
                value={importCode}
                onChange={(e) => {
                  setImportCode(e.target.value);
                  setImportError('');
                }}
                placeholder="ECHO-xxxxx..."
                className="w-full px-4 py-3 bg-card border border-border rounded-lg text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary font-mono text-tiny"
              />
              
              {importError && (
                <p className="text-tiny text-destructive">{importError}</p>
              )}
            </div>
            
            <div className="flex gap-3">
              <Button
                variant="secondary"
                className="flex-1"
                onClick={() => {
                  setShowImportDialog(false);
                  setImportCode('');
                  setImportError('');
                }}
              >
                Cancel
              </Button>
              <Button
                className="flex-1"
                onClick={handleImportConfig}
                disabled={!importCode.trim()}
              >
                Import
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Share URL Dialog */}
      <Dialog open={showShareDialog} onOpenChange={setShowShareDialog}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Share Game</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <p className="text-small text-muted-foreground">
              Anyone with this link can import and play your saved game.
            </p>
            
            <div className="flex items-center gap-2">
              <Input
                value={shareUrl}
                readOnly
                className="flex-1 font-mono text-tiny"
                onClick={(e) => e.currentTarget.select()}
              />
              <Button onClick={handleCopyShareUrl} size="sm">
                Copy
              </Button>
            </div>
            
            <div className="flat-card bg-warning/10 border-warning/30 p-3">
              <p className="text-tiny text-warning-foreground flex items-start gap-2">
                <span className="text-base">⚠️</span>
                <span>Share link contains your full game state. Only share with trusted people.</span>
              </p>
            </div>
          </div>
          <DialogFooter>
            <Button onClick={() => setShowShareDialog(false)}>
              Done
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Rename Dialog */}
      <Dialog open={showRenameDialog} onOpenChange={setShowRenameDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Rename Save</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <Input
              value={newSlotName}
              onChange={(e) => setNewSlotName(e.target.value)}
              placeholder="Enter new name"
              autoFocus
              onKeyDown={(e) => {
                if (e.key === 'Enter') handleRenameConfirm();
                if (e.key === 'Escape') setShowRenameDialog(false);
              }}
            />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowRenameDialog(false)}>
              Cancel
            </Button>
            <Button onClick={handleRenameConfirm} disabled={!newSlotName.trim()}>
              Rename
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Duplicate Dialog */}
      <Dialog open={showDuplicateDialog} onOpenChange={setShowDuplicateDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Duplicate Save</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <Input
              value={newSlotName}
              onChange={(e) => setNewSlotName(e.target.value)}
              placeholder="Enter name for copy"
              autoFocus
              onKeyDown={(e) => {
                if (e.key === 'Enter') handleDuplicateConfirm();
                if (e.key === 'Escape') setShowDuplicateDialog(false);
              }}
            />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowDuplicateDialog(false)}>
              Cancel
            </Button>
            <Button onClick={handleDuplicateConfirm} disabled={!newSlotName.trim()}>
              Duplicate
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </ConsolePage>
  );
}

/** A labelled planner setting with an optional note under it. */
function PlannerRow({ label, note, children }: { label: string; note?: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-2">
      <span className="font-label text-xs tracking-[0.16em] text-sonar-text">{label}</span>
      {children}
      {note && <span className="font-typewriter text-sm text-sonar-dim">{note}</span>}
    </div>
  );
}

/** On/off setting: label and note on the left, a lever on the right. */
function PlannerSwitch({ label, note, checked, onChange }: { label: string; note?: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <div className="flex items-center justify-between gap-4">
      <span className="flex flex-col gap-1 min-w-0">
        <span className="font-label text-xs tracking-[0.16em] text-sonar-text">{label}</span>
        {note && <span className="font-typewriter text-sm text-sonar-dim">{note}</span>}
      </span>
      <Switch checked={checked} onCheckedChange={onChange} aria-label={label.toLowerCase()} />
    </div>
  );
}

/** Slider with its reading in a little phosphor window. */
function Fader({ label, value, display, min, max, step, onChange }: { label: string; value: number; display: string; min: number; max: number; step: number; onChange: (v: number) => void }) {
  return (
    <div className="flex flex-col gap-2.5">
      <span className="flex items-center justify-between gap-3">
        <span className="font-label text-xs tracking-[0.16em] text-sonar-text">{label}</span>
        <span className="rounded bg-[#070707] px-2 py-0.5 font-label text-sm tracking-[0.1em] sonar-phosphor-text" style={{ boxShadow: 'inset 0 2px 4px rgba(0,0,0,1)' }}>{display}</span>
      </span>
      <Slider value={[value]} onValueChange={(v) => onChange(v[0])} min={min} max={max} step={step} aria-label={label.toLowerCase()} />
    </div>
  );
}

/** One key in a row of mutually exclusive choices. */
function SegmentKey({ active, onClick, children }: { active: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <RubberKey role="radio" aria-checked={active} onClick={onClick} className={cn('h-10 px-3 text-sm gap-2', active && 'text-sonar-amber')}>
      <StatusLamp color={active ? 'amber' : 'off'} size={8} />{children}
    </RubberKey>
  );
}
