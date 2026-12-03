export type TutorialStep = 
  | 'welcome'
  | 'first-ping'
  | 'interpret-sound'
  | 'audio-cues'
  | 'multiple-pings'
  | 'place-guess'
  | 'scoring'
  | 'complete';

export interface TutorialState {
  currentStep: TutorialStep;
  completed: boolean;
  skipped: boolean;
  pingCount: number;
  replaysUsed: number;
}

const TUTORIAL_STORAGE_KEY = 'echo_tutorial_state';
const TUTORIAL_COMPLETED_KEY = 'echo_tutorial_completed';

export const TUTORIAL_STEPS: Record<TutorialStep, {
  title: string;
  description: string;
  action?: string;
}> = {
  welcome: {
    title: 'Welcome aboard',
    description: 'One dive, every control explained. Somewhere on the scope is a contact you can only find by ear. Put your headphones on.',
    action: 'Start Tutorial',
  },
  'first-ping': {
    title: 'Send your first ping',
    description: 'Click anywhere on the scope to send a ping from that spot. The echo comes back from the contact: which way it is, and roughly how far.',
    action: 'Continue',
  },
  'interpret-sound': {
    title: 'Reading the echo',
    description: 'Listen carefully! The game uses binaural 3D audio with HRTF to help you locate targets. Every cue is relative to where you pinged: LEFT/RIGHT tells you which side of your ping the target is on, PITCH tells you up or down (higher pitch = target ABOVE where you pinged, lower pitch = target BELOW), and VOLUME shows distance. With headphones, you can also sense depth and direction naturally.',
    action: 'Got it',
  },
  'audio-cues': {
    title: 'Hearing in 3D',
    description: 'Click each of the 8 practice pings to hear how different positions sound. The first 4 demonstrate isolated cues, while the corners show how LEFT/RIGHT (panning), VOLUME (distance), and PITCH (direction: higher = target above, lower = target below) combine to create 3D audio. Try the corners to hear combinations!',
    action: 'Continue',
  },
  'multiple-pings': {
    title: 'Close in',
    description: 'You have 6 pings. Ping from wherever you think the contact is: the closer you ping, the sharper the echo. After most of your pings, a hint may appear.',
    action: 'Continue',
  },
  'place-guess': {
    title: 'Mark the contact',
    description: 'When you\'re confident, press PLACE GUESS, then click the scope where you think the contact is.',
    action: 'Continue',
  },
  scoring: {
    title: 'Your score',
    description: 'Your score is about landing on the contact: up to 600 for accuracy, +200 for a hit and +100 more for a bullseye in its centre third. Leftover pings add only 30 each, so spend them. In Challenge mode, finishing under 20 seconds adds up to +150. Regular levels need a B (a guess just off the rim); level 10 of each chapter is a boss with fewer pings and a smaller contact, and you have to land on it.',
    action: 'Continue',
  },
  complete: {
    title: 'Ready to dive',
    description: 'Training complete. Mission 1 is waiting.',
    action: 'Start Game',
  },
};

export function getTutorialState(): TutorialState {
  try {
    const saved = localStorage.getItem(TUTORIAL_STORAGE_KEY);
    if (saved) {
      return JSON.parse(saved);
    }
  } catch (error) {
    console.error('Failed to load tutorial state:', error);
  }
  
  return {
    currentStep: 'welcome',
    completed: false,
    skipped: false,
    pingCount: 0,
    replaysUsed: 0,
  };
}

export function saveTutorialState(state: TutorialState): void {
  try {
    localStorage.setItem(TUTORIAL_STORAGE_KEY, JSON.stringify(state));
  } catch (error) {
    console.error('Failed to save tutorial state:', error);
  }
}

export function isTutorialCompleted(): boolean {
  return localStorage.getItem(TUTORIAL_COMPLETED_KEY) === 'true';
}

export function markTutorialCompleted(): void {
  localStorage.setItem(TUTORIAL_COMPLETED_KEY, 'true');
}

export function resetTutorial(): void {
  localStorage.removeItem(TUTORIAL_STORAGE_KEY);
  localStorage.removeItem(TUTORIAL_COMPLETED_KEY);
}

export function getNextStep(currentStep: TutorialStep, pingCount: number = 0): TutorialStep {
  const stepOrder: TutorialStep[] = [
    'welcome',
    'first-ping',
    'interpret-sound',
    'audio-cues',
    'multiple-pings',
    'place-guess',
    'scoring',
    'complete',
  ];

  const currentIndex = stepOrder.indexOf(currentStep);
  
  // Special logic for ping-dependent steps
  if (currentStep === 'first-ping' && pingCount >= 1) {
    return 'interpret-sound';
  }
  if (currentStep === 'interpret-sound' && pingCount >= 2) {
    return 'audio-cues';
  }
  if (currentStep === 'multiple-pings' && pingCount >= 4) {
    return 'place-guess';
  }

  if (currentIndex < stepOrder.length - 1) {
    return stepOrder[currentIndex + 1];
  }
  
  return 'complete';
}
