export type AppStage = 'intro' | 'video' | 'explore';

export type ComingSoonTopic = 'register' | 'events' | 'about' | 'sponsors';

export interface TopicDetails {
  readonly id: ComingSoonTopic;
  readonly label: string;
  readonly headline: string;
  readonly subtitle: string;
  readonly lore: string;
  readonly coordinates: string;
}

export interface StoryBeatSpec {
  readonly id: string;
  readonly align: 'left' | 'right';
  readonly chapter: string;
  readonly heading: string;
  readonly body: string;
  readonly icon: 'compass' | 'anchor' | 'flame';
  readonly range: readonly [start: number, peakStart: number, peakEnd: number, end: number];
  readonly stats?: ReadonlyArray<{ readonly value: string; readonly label: string }>;
}

export interface EventHighlight {
  readonly id: string;
  readonly icon: 'calendar' | 'flame' | 'crown' | 'trophy';
  readonly title: string;
  readonly description: string;
}

export interface PortalAction {
  readonly topic: ComingSoonTopic;
  readonly domId: string;
  readonly title: string;
  readonly subtitle: string;
  readonly icon: 'anchor' | 'scroll' | 'info' | 'users';
  readonly featured?: boolean;
}
