import type {
  ComingSoonTopic,
  EventHighlight,
  PortalAction,
  StoryBeatSpec,
  TopicDetails,
} from '@/types';

export const COMING_SOON_TOPICS: Record<ComingSoonTopic, TopicDetails> = {
  register: {
    id: 'register',
    label: 'Register',
    headline: 'Crew Registration',
    subtitle: 'The Ship’s Manifest Opens Shortly',
    lore: 'Our quartermasters are sealing the passage ledgers by lantern light. Registration portals for solo voyagers and full festival crews will drop anchor very soon.',
    coordinates: '18°13′N · 64°55′W',
  },
  events: {
    id: 'events',
    label: 'Events',
    headline: 'Events & Competitions',
    subtitle: '40+ Flagship Challenges on the Horizon',
    lore: 'From midnight hackathons and robotics duels to thunderous pro-nights and cultural showdowns — the complete Synapse’27 event roster is being charted and will be unveiled soon.',
    coordinates: '19°04′N · 72°52′E',
  },
  about: {
    id: 'about',
    label: 'About',
    headline: 'The Legend of Synapse’27',
    subtitle: 'Chronicles of the Annual Voyage',
    lore: 'Born from fearless creativity and boundless ambition, the full story, legacy timeline, and crew behind Synapse’27 are being inscribed into the Captain’s Log. Coming soon.',
    coordinates: '23°11′N · 72°37′E',
  },
  sponsors: {
    id: 'sponsors',
    label: 'Sponsor View',
    headline: 'Sponsor View & Fleet Patrons',
    subtitle: 'Allies of the Black Sails',
    lore: 'Our guild of visionary sponsors, tech partners, and festival patrons is assembling at Port Synapse. The complete Sponsor View showcase and partnership deck will arrive soon.',
    coordinates: '17°56′N · 76°50′W',
  },
};

export const STORY_BEATS: readonly StoryBeatSpec[] = [
  {
    id: 'chapter-1',
    align: 'left',
    icon: 'compass',
    chapter: 'Chapter I · The Gathering Fleet',
    heading: 'Where Innovation Sails Uncharted Waters',
    body: 'Synapse’27 summons builders, artists, performers, and dreamers from across the seven seas for an unforgettable annual techno-cultural odyssey.',
    range: [0.1, 0.16, 0.28, 0.35],
  },
  {
    id: 'chapter-2',
    align: 'right',
    icon: 'anchor',
    chapter: 'Chapter II · Docking at Skull Harbor',
    heading: 'Three Days of Fire, Code & Spectacle',
    body: 'Step onto the timbered piers of Skull Harbor — home to intense flagship hackathons, electrifying pro-nights, robotics clashes, and theatrical showcases.',
    range: [0.4, 0.46, 0.6, 0.67],
    stats: [
      { value: '40+', label: 'Events' },
      { value: '3 Nights', label: 'Pro-Shows' },
      { value: '10K+', label: 'Crew' },
    ],
  },
  {
    id: 'chapter-3',
    align: 'left',
    icon: 'flame',
    chapter: 'Chapter III · Port Synapse',
    heading: 'Welcome to the Heart of the Festival',
    body: 'Lanterns glow along the bustling boardwalk as crews gather before the main stage. Continue scrolling to enter the Captain’s Command Deck and explore what awaits.',
    range: [0.72, 0.78, 0.9, 0.97],
  },
];

export const EVENT_HIGHLIGHTS: readonly EventHighlight[] = [
  {
    id: 'dates',
    icon: 'calendar',
    title: 'Dates & Voyage',
    description:
      'Setting sail in Spring 2027 across 3 full days and starlit pro-nights packed with non-stop action.',
  },
  {
    id: 'tech',
    icon: 'flame',
    title: 'Tech & Code Duels',
    description:
      '24-hour hackathons, AI & cyber battles, autonomous robotics, and rapid-fire innovation showdowns.',
  },
  {
    id: 'cultural',
    icon: 'crown',
    title: 'Cultural & Pro-Nights',
    description:
      'Electrifying celebrity concerts, battle of the bands, street dance arenas, and open-air theatre.',
  },
  {
    id: 'bounty',
    icon: 'trophy',
    title: 'The Grand Bounty',
    description:
      'Compete for prestigious trophies, exclusive treasure prize pools, and lifelong festival glory.',
  },
];

export const PORTAL_ACTIONS: readonly PortalAction[] = [
  {
    topic: 'register',
    domId: 'btn-register',
    title: 'Register',
    subtitle: 'Claim your passage',
    icon: 'anchor',
    featured: true,
  },
  {
    topic: 'events',
    domId: 'btn-events',
    title: 'Events',
    subtitle: 'Explore the roster',
    icon: 'scroll',
  },
  {
    topic: 'about',
    domId: 'btn-about',
    title: 'About',
    subtitle: 'Read the legend',
    icon: 'info',
  },
  {
    topic: 'sponsors',
    domId: 'btn-sponsor-view',
    title: 'Sponsor View',
    subtitle: 'Meet our fleet patrons',
    icon: 'users',
  },
];
