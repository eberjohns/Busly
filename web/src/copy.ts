/**
 * All student-facing strings live in this file.
 * Rules:
 * - Estimates, never "prediction", "live", "tracking", or "real-time".
 * - Minutes only ("4 min", "Now"), never seconds.
 * - Minimal text; no report counts, confidence, or limit-reached messages.
 */
export const APP_NAME = 'BUSLY';

export const copy = {
  appName: APP_NAME,
  upcoming: 'Upcoming buses',
  filters: {
    all: 'All',
    vadakke: 'Vadakke',
    shakthan: 'Shakthan',
  },
  destinations: {
    vadakke: 'Vadakke Stand',
    shakthan: 'Shakthan Stand',
  },
  unknownBus: 'Unknown bus',
  now: 'Now',
  minutes: (n: number): string => `${n} min`,
  noEstimate: '—',
  emptyList: 'No buses yet',
  offline: 'Offline',
  more: 'More',
  less: 'Less',
  addBus: 'Add bus',
  meetTeam: 'Meet the team',
  addToHome: 'Add to Home Screen',

  // Navigation & menu
  loadingLabel: 'Loading',
  menuLabel: 'Menu',
  backLabel: 'Back',
  closeLabel: 'Close',
  editBusLabel: 'Edit bus sighting',
  changeStop: 'Change stop',
  privacy: 'Privacy',

  // Stop picker
  stopPickerTitle: 'Where do you board?',

  // Add / Edit form
  addTitle: 'Add Bus',
  editTitle: 'Edit Bus',
  busName: 'Bus Name (optional)',
  busNamePlaceholder: 'e.g. KLM Travels',
  destination: 'Destination',
  seenAt: 'Seen at',
  useMyLocation: 'Use my location',
  locationSaved: 'Location added',
  alreadyOnBus: "I'm already on the bus",
  submit: 'Submit',
  update: 'Update',

  // Confirmation
  sentTitle: 'Submitted!',
  sentBody: 'Thanks, your report is in.',
  queuedBody: "Will send when you're online.",
  failTitle: "Couldn't submit",
  failBody: 'Please try again.',
  retry: 'Try again',
  done: 'Done',

  // Feedback modal
  fbTitle: 'Did this bus arrive?',
  yes: 'Yes',
  no: 'No',
  fbIncorrect: 'Something incorrect?',
  reasons: {
    wrong_timing: 'Wrong timing',
    wrong_destination: 'Wrong destination',
    didnt_stop: "Didn't stop",
    wasnt_waiting: "Wasn't waiting",
  },
  dismiss: 'Dismiss',

  // Meet the team
  teamTitle: 'Meet the Team',
  tagline: 'Smarter Bus Info. Together.',
  teamLine: 'A student initiative to make college commute easier.',
  teamTransparency:
    "Student reports help keep this accurate. We don't collect names or contact details.",
  contactUs: 'Contact Us',
  contactSoon: 'Contact details will be added before public launch.',
  batch: "B.Tech CSE Batch '27",

  // Privacy (placeholder until O-06)
  privacyTitle: 'Privacy',
  privacyPoints: [
    'No accounts, names, phone numbers, or emails are collected.',
    'A random device ID is saved locally and stored on the server only as a one-way hash. Your preferred boarding stop stays on your device.',
    'Location is optional and only requested when you tap the pin icon next to "Seen at" (rounded coordinates stored with your sighting).',
    'Reports are kept for service analysis. Hosting providers may log technical details such as IP addresses for security.',
  ],
} as const;
