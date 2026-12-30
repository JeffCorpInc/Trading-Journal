// Exact 18-property schema & 11-view configuration replicated from Notion: "medhi_jaff Journal"

export const JOURNAL_META = {
  title: 'medhi_jaff Journal',
  subtitle: 'LOCAL TRADING TERMINAL // SQLITE ENGINE',
  notionDatabaseId: '6c5a4080-5aad-838d-9a06-01b989a499f4',
};

export const DISPLAY_COLUMN_ORDER = [
  'Date',
  'Asset',
  'Result',
  'Position',
  'Target RR',
  'RR Achieved',
  'Narrative',
  'Session',
  'Session Profile',
  'Entry Model',
  'Trade Type',
  'News',
  'Weekly Profile',
  'Emotions',
  'Screenshot',
  'Remarks',
  'Location',
  'Key Take-Away',
];

export const SELECT_OPTIONS = {
  Result: [
    { name: 'W', color: 'green' },
    { name: 'L', color: 'red' },
    { name: 'BE', color: 'blue' },
  ],
  Position: [
    { name: 'Long', color: 'blue' },
    { name: 'Short', color: 'red' },
  ],
  Narrative: [],
  Session: [
    { name: 'Asia', color: 'blue' },
    { name: 'London', color: 'green' },
    { name: 'London Lunch', color: 'orange' },
    { name: 'New York AM', color: 'yellow' },
    { name: 'New York PM', color: 'purple' },
  ],
  'Session Profile': [
    { name: 'London Continuation', color: 'blue' },
    { name: 'London Reversal', color: 'gray' },
    { name: 'London Lunch Continuation', color: 'orange' },
    { name: 'London Lunch Reversal', color: 'yellow' },
    { name: 'New York Continuation', color: 'purple' },
    { name: 'New York Reversal', color: 'green' },
    { name: 'N/A', color: 'brown' },
  ],
  'Entry Model': [],
  'Trade Type': [
    { name: 'Swing', color: 'orange' },
    { name: 'Intra-Day', color: 'red' },
    { name: 'Intra-Session', color: 'default' },
  ],
  News: [],
  'Weekly Profile': [],
  Location: [],
};

export const JOURNAL_VIEWS = [
  { id: 'cockpit', name: 'Terminal Cockpit', type: 'cockpit', shortcut: '0' },
  { id: 'journal', name: 'Journal', type: 'table', shortcut: '1' },
  { id: 'win-rate', name: 'Win-Rate', type: 'donut', shortcut: '2' },
  { id: 'realized-gain', name: 'Realized Gain', type: 'line', shortcut: '3' },
  { id: 'average-rr', name: 'Average RR', type: 'number', shortcut: '4' },
  { id: 'weekly-rr', name: 'Weekly RR', type: 'bar', shortcut: '5' },
  { id: 'monthly-rr', name: 'Monthly RR', type: 'column', shortcut: '6' },
  { id: 'calendar', name: 'Calendar', type: 'calendar', shortcut: '7' },
  { id: 'sessions', name: 'Sessions', type: 'bar', shortcut: '8' },
  { id: 'entry-models', name: 'Entry Models', type: 'column', shortcut: '9' },
  { id: 'narratives', name: 'Narratives', type: 'donut', shortcut: '-' },
  { id: 'key-take-aways', name: 'Key Take-Aways', type: 'list', shortcut: '=' },
];

export const INITIAL_NOTION_TRADES = [
  {
    id: '3d2a4080-5aad-80c1-9d7c-fd5aca81a423',
    asset: 'XAUUSD',
    dateStart: '2026-09-04',
    dateEnd: null,
    result: 'W',
    position: 'Short',
    targetRR: 2,
    rrAchieved: 14,
    narrative: '',
    session: 'New York PM',
    sessionProfile: '',
    entryModel: '',
    tradeType: '',
    news: '',
    weeklyProfile: '',
    emotions: '',
    screenshots: [],
    remarks: '',
    location: '',
    keyTakeAway: '',
    notes: '',
    createdAt: '2026-09-05T09:45:00.000Z',
    updatedAt: '2026-09-05T09:45:47.406Z',
  },
];
