/**
 * English copy — the source of truth for the key shape. `es.ts` is typed
 * against this object, so a key added here that is missing there is a compile
 * error rather than a `chore.mow-lawn` showing up on somebody's screen.
 *
 * Voice (spec §1): warm, short, never shaming. A reminder is patient. A nudge
 * invites. Nothing here counts what somebody failed to do.
 */
export const en = {
  app: {
    name: 'Homy',
    tagline: 'A kinder way to share the house',
  },

  common: {
    done: 'Done',
    cancel: 'Cancel',
    save: 'Save',
    next: 'Next',
    back: 'Back',
    close: 'Close',
    retry: 'Try again',
    undo: 'Undo',
    loading: 'Just a moment…',
    skip: 'Skip for now',
    // `pts` reads the same in both languages, which keeps the points badge free
    // of i18next's plural machinery for a string that is almost always a number.
    points: '{{count}} pts',
    today: 'Today',
    yesterday: 'Yesterday',
    language: 'Language',
    english: 'English',
    spanish: 'Español',
    /** The end of a paginated list, when there is another page to ask for. */
    showMore: 'Show more',
    /** What tapping the scrim behind a sheet is called, for a screen reader. */
    dismissSheet: 'Close this sheet',
    /**
     * A date nobody needs the year of: "Sat 20 Sep". Built from the three parts
     * rather than from `Intl.DateTimeFormat`, because Hermes has shipped
     * without parts of `Intl` before (spec §2) and a feed heading that reads
     * `undefined` is worse than one that is a little plain.
     */
    dayMonth: '{{weekday}} {{day}} {{month}}',
    /** The same date with no weekday, for a chart axis where space is short. */
    dayShort: '{{day}} {{month}}',
    /** Month names, short enough for an axis tick. */
    monthShort: {
      jan: 'Jan',
      feb: 'Feb',
      mar: 'Mar',
      apr: 'Apr',
      may: 'May',
      jun: 'Jun',
      jul: 'Jul',
      aug: 'Aug',
      sep: 'Sep',
      oct: 'Oct',
      nov: 'Nov',
      dec: 'Dec',
    },
  },

  nav: {
    home: 'Home',
    activity: 'Activity',
    scan: 'Scan',
    stats: 'Stats',
    household: 'Home base',
  },

  auth: {
    welcomeTitle: 'Welcome to Homy',
    welcomeCaption: 'noun · the quiet agreement that keeps a home running',
    welcomeBody: 'Share the chores, see who did what, and keep it fair — one tap at a time.',
    signIn: 'Sign in',
    signUp: 'Create an account',
    email: 'Email',
    password: 'Password',
    name: 'Your name',
    haveAccount: 'Already have an account?',
    noAccount: 'New here?',
    signInTitle: 'Welcome back',
    signInCaption: 'verb · to step through your own front door',
    signUpTitle: 'Make yourself at home',
    signUpCaption: 'noun · the first of a household',
    namePlaceholder: 'Ana',
    emailPlaceholder: 'you@example.com',
    passwordHint: 'At least {{count}} characters.',
    signOut: 'Sign out',
    notYou: 'Not you?',
    /** Field-level problems, keyed by `CredentialProblem`. */
    validation: {
      nameRequired: 'Homy needs something to call you.',
      nameTooLong: 'A little shorter, please — {{count}} characters at most.',
      emailRequired: 'Your email address goes here.',
      emailInvalid: 'That does not look like an email address.',
      emailTooLong: 'That address is too long to be real.',
      passwordRequired: 'Your password goes here.',
      passwordTooShort: 'At least {{count}} characters, to keep the house shut.',
    },
    /** Answers from `/api/auth/*`, keyed by `AuthErrorKey`. */
    errors: {
      invalidCredentials: 'That email and password do not go together.',
      emailTaken: 'There is already an account with that address. Sign in instead?',
      invalidEmail: 'That address was refused. Check it for a typo.',
      passwordTooShort: 'That password is shorter than this home allows.',
      passwordTooLong: 'That password is longer than this home allows.',
      rateLimited: 'Too many tries. Give it a few minutes.',
      unreachable: 'Homy cannot reach your home server. Check the connection and try again.',
      generic: 'Something went wrong on our side. Try again in a moment.',
    },
  },

  onboarding: {
    startTitle: 'One more step',
    startCaption: 'verb · to set something gently in motion',
    createHousehold: 'Start a home',
    createHouseholdBody: 'Name it, pick a few chores, invite the others.',
    joinHousehold: 'Join with a code',
    joinHouseholdBody: 'Someone already started one and sent you eight letters.',
    householdName: 'What do you call home?',
    householdNamePlaceholder: 'The Ruiz house',
    householdNameRequired: 'Give your home a name — anything you all call it.',
    timezone: 'Time zone',
    timezoneDetected: 'Taken from this device. You can change it in settings later.',
    pickChoresTitle: 'Pick your chores',
    pickChoresCaption: 'you can add, rename or retire any of them later',
    pickChoresBody: 'The usual ones are already ticked. Tap to add or drop any of them.',
    pickChoresCount_one: '{{count}} chosen',
    pickChoresCount_other: '{{count}} chosen',
    pickChoresNone: 'Nothing ticked yet — you can also start empty and add chores later.',
    createIt: 'Create our home',
    inviteCode: 'Invite code',
    inviteCodePlaceholder: 'ABCD-EFGH',
    inviteCodeHint: 'Eight letters and numbers. Dashes and capitals do not matter.',
    inviteCodeRequired: 'Eight characters, as they were sent to you.',
    joinIt: 'Join this home',
    notificationsTitle: 'Want a gentle nudge?',
    notificationsCaption: 'never more than one per chore, never at night',
    notificationsBody:
      'Homy can tell you when a chore is waiting for you, and when somebody thanks you.',
    notificationsAsk: 'Your phone will ask for permission the next time you open Homy.',
    /** On the web, by what the browser can do (`PushAvailability`). */
    notificationsWeb: 'Your browser will ask for permission as soon as you say yes.',
    notificationsHomeScreen:
      'On an iPhone, nudges need Homy on your Home Screen: tap Share, then Add to Home Screen, and open Homy from there.',
    notificationsServerOff:
      'This Homy server does not send nudges to browsers. Whoever runs it can turn them on.',
    notificationsUnsupported:
      'This browser cannot receive nudges. Your answer is kept for when you open Homy somewhere that can.',
    enableNotifications: 'Yes, nudge me',
  },

  /** The session gate, when the API takes too long or does not answer at all. */
  connection: {
    loadingTitle: 'Opening up',
    loadingBody: 'Getting your home in order.',
    unreachableTitle: 'Cannot reach your home',
    unreachableCaption: 'noun · a door that nobody is answering',
    unreachableBody:
      'Homy could not reach the server at {{url}}. It may be starting up, or the address may be wrong.',
  },

  home: {
    greetingMorning: 'Good morning, {{name}}',
    greetingAfternoon: 'Good afternoon, {{name}}',
    greetingEvening: 'Good evening, {{name}}',
    todayTitle: 'Today',
    todayCaption: 'what is waiting for you',
    quickLogTitle: 'Quick log',
    quickLogCaption: 'tap once — that is the whole thing',
    overdue: 'Was due {{when}}',
    dueToday: 'Due today',
    pass: 'Pass it on',
    emptyTodayTitle: 'Nothing waiting',
    emptyTodayBody: 'The house is in order. Log anything you did anyway.',
    emptyChoresTitle: 'No chores yet',
    emptyChoresBody: 'Add the first one and it will show up here as a tile.',
    myPoints: 'Your points',
    pointsCaption: 'banked in this home',
    /** The two halves of Today: yours and the rest of the house's. */
    groupMine: 'Yours',
    groupOthers: 'Everyone else',
    /** Whose turn a task is, under its name. */
    assignedTo: "{{name}}'s turn",
    anyone: 'Anyone can do this',
    /** How long ago an overdue task was due; both fill `overdue`'s `when`. */
    whenYesterday: 'yesterday',
    whenDays: '{{count}} days ago',
    /** A quiet count beside the Today header when something has been waiting. */
    overdueCount_one: '{{count}} waiting a while',
    overdueCount_other: '{{count}} waiting a while',
    loadFailed: 'Today could not be loaded.',
    logHint: 'Logs it as done',
    openChoreHint: 'Hold to open the chore',
    /** The way into chore management from the quick-log grid. */
    manage: 'Manage',
    manageHint: 'Add, edit or retire chores',
    /** The household pill, which is a door from T12 onwards. */
    switchHint: 'Switch to another home, or start one',
    /** The way into "Plan your day", beside Today. */
    planDay: 'Plan your day',
    planDayHint: 'Choose chores to put into Today',
  },

  planDay: {
    title: 'Plan your day',
    caption: 'what gets done today',
    body: 'Tick the chores for today. Each one shows up in Today once, and its usual schedule stays as it is.',
    forLabel: 'Who is it for?',
    /** The reader's own chip among the members. */
    self: '{{name}} (you)',
    /** The tag on a chore that is already due today or overdue. */
    inToday: 'Today',
    inTodayLabel: 'Already in Today',
    none: 'Nothing ticked yet.',
    submitNone: 'Plan chores',
    submit_one: 'Plan {{count}} chore',
    submit_other: 'Plan {{count}} chores',
    submitHint: 'Puts them in Today for {{name}}',
    emptyTitle: 'No chores to plan',
    emptyBody: 'Add a chore first, and it will be here to plan.',
    loadFailed: 'The chores could not be loaded.',
  },

  logging: {
    successTitle: 'Nicely done',
    successBody: '{{chore}} is taken care of.',
    earned: '+{{points}} points',
    passBonus: '+{{points}} bonus for covering someone',
    streak: 'Streak of {{count}}',
    undoHint: 'Undo within {{seconds}} s',
    scanTitle: 'Point at a sticker',
    scanCaption: 'the QR logs the chore for you',
    scanInvalid: 'That code is not one of ours',
    scanRetry: 'Look for the small Homy mark under the code.',

    /** The success sheet, from the tap to the last thing it says. */
    pendingTitle: 'Logging it',
    pendingBody: 'Writing it down for you.',
    balance: 'Balance: {{points}}',
    failedTitle: 'Not logged',
    undoing: 'Taking it back…',
    undoneTitle: 'Taken back',
    undoneBody: 'The points went back, and {{chore}} is waiting again.',
    undoRefusedTitle: 'Still logged',

    /** The scanner, in each of the states it can open in. */
    scanFrameHint: 'Hold the sticker inside the frame.',
    scanPermissionTitle: 'Homy needs the camera',
    scanPermissionBody: 'Only to read the little square on a sticker. No photo is kept.',
    scanPermissionAsk: 'Allow the camera',
    scanBlockedTitle: 'The camera is switched off',
    scanBlockedBody:
      'Your device settings decide this one. Allow the camera for Homy and come back.',
    scanOpenSettings: 'Open settings',
    scanUnsupportedTitle: 'No camera here',
    scanUnsupportedBody:
      'This preview runs in a browser. Typing the code does exactly the same thing.',
    manualTitle: 'Type the code instead',
    manualLabel: 'Code or link',
    manualBody: 'The characters printed under the QR, or the whole link.',
    manualPlaceholder: 'Paste or type the code',
    manualSubmit: 'Log this chore',
  },

  activity: {
    title: 'Activity',
    caption: 'the house, in order of who did what',
    kudos: 'Say thanks',
    kudosGiven: 'You said thanks',
    emptyTitle: 'Nothing here yet',
    emptyBody: 'The first chore anybody logs shows up here.',

    /** How an entry names the person who did it. */
    you: 'You',
    loggedMeta: '{{name}} · {{time}}',
    passedMeta: '{{name}} passed it to {{to}} · {{time}}',
    passedMetaNobody: '{{name}} passed it on · {{time}}',
    /** What a pass cost the person who paid for it. */
    passCost: '−{{count}} pts',
    passLabel: 'Passed on',

    /** Where a log came from, when it was not a tap on Home. */
    sourceQr: 'Scanned',
    sourceLink: 'From a link',
    sourceWidget: 'From the widget',

    /** How long ago, inside today; older entries show the clock instead. */
    justNow: 'Just now',
    minutesAgo: '{{count}} min ago',
    hoursAgo: '{{count}} h ago',

    /** Kudos: one small emoji per person per entry. */
    kudosHint: 'Adds your thanks to this one',
    kudosRemoveHint: 'Takes your thanks back',
    kudosCount_one: '{{count}} said thanks',
    kudosCount_other: '{{count}} said thanks',
    kudosNone: 'Nobody has said thanks yet',
    kudosFailed: 'Your thanks did not go through.',
    kudosOpen: 'Choose a thank-you',
    kudosClose: 'Never mind',
    /**
     * The five kudos have names so a screen reader announces five different
     * buttons rather than five identical ones. Keys are positional against
     * `REACTION_EMOJIS` in `@homy/domain`.
     */
    emoji: {
      heart: 'Green heart',
      sprig: 'Sprig',
      sparkle: 'Sparkle',
      hands: 'Raised hands',
      cat: 'Cat',
    },
    kudosOwn: 'You cannot thank your own entry.',

    /** Undo, for the logger, inside the API's day-long window (spec §3.1). */
    undoHint: 'Takes the log back and returns the points',
    undone: 'Taken back. The points went with it.',

    loadFailed: 'The feed could not be loaded.',
    older: 'Older entries',
    end: 'That is the whole story so far.',
  },

  stats: {
    title: 'How it is going',
    caption: 'noun · a picture of the load, not a scoreboard',
    period7: '7 days',
    period30: '30 days',
    period90: '90 days',
    /**
     * The longest period `stats.summary` answers is 366 days (spec §4), so the
     * chip says a year rather than promising "all time" and being refused.
     */
    periodYear: 'Past year',
    periodLabel: 'Period',
    balanceTitle: 'Balance',
    balanceHarmony: 'In harmony',
    balanceTilted: 'Slightly tilted',
    balanceOff: 'Out of balance',
    balanceUnknown: 'Not enough yet',
    shareTitle: 'Who did what',
    streaksTitle: 'Streaks',
    emptyTitle: 'Nothing to show yet',
    emptyBody: 'Log a few chores and the picture fills in.',

    balanceCaption: 'noun · how evenly the house is carrying itself',
    balanceScore: '{{score}} out of 100',
    balanceUnknownBody: 'A balance needs two people and something logged between them.',
    balanceSummary: 'Balance {{score}} out of 100 — {{label}}.',

    shareCaption: 'every share of the load, named and counted',
    shareSummary: 'Share of the load: {{parts}}.',
    sharePart: '{{name}} {{percent}} per cent',
    memberShare: '{{percent}}% of the load',
    memberLogs_one: '{{count}} logged',
    memberLogs_other: '{{count}} logged',
    memberPasses_one: '{{count}} passed on',
    memberPasses_other: '{{count}} passed on',
    memberEffort: '{{count}} pts of effort',
    memberLeft: 'No longer here',

    seriesTitle: 'Over time',
    seriesCaptionDays: 'one column a day',
    seriesCaptionWeeks: 'one column a week',
    seriesSummary:
      '{{total}} chores logged from {{from}} to {{to}}. Busiest: {{peakDay}} with {{peak}}.',
    seriesAxisMax: '{{count}} a day, at most',
    seriesAxisMaxWeek: '{{count}} a week, at most',

    choresTitle: 'Most done',
    choresCaption: 'and who has been doing them',
    choreSummary: '{{chore}}: {{parts}}.',
    chorePart: '{{name}} {{count}}',

    streaksCaption: 'the same person, the same chore, again and again',
    streakEntry_one: '{{count}} in a row',
    streakEntry_other: '{{count}} in a row',
    streaksEmpty: 'No runs going right now.',

    totalsTitle: 'The period',
    totalLogs_one: '{{count}} chore logged',
    totalLogs_other: '{{count}} chores logged',
    totalPoints_one: '{{count}} point earned',
    totalPoints_other: '{{count}} points earned',
    activeDays_one: '{{count}} day with something on it',
    activeDays_other: '{{count}} days with something on them',

    legendTitle: 'Colours',
    chartEmpty: 'Nothing was logged in this period.',
    loadFailed: 'The picture could not be loaded.',
  },

  /** Spending points to hand a turn to the next person (spec §3.1). */
  pass: {
    action: 'Pass it on',
    actionHint: 'Costs {{count}} points and gives the turn to the next person',
    sheetTitle: 'Pass this on?',
    sheetCaption: 'verb · to hand a turn to the next pair of hands',
    cost: 'It costs {{count}} points',
    balanceNow: 'You have {{count}}',
    balanceAfter: 'You would be left with {{count}}',
    receiver: 'It goes to {{name}}',
    receiverTwice: 'They take this turn, and their own one after it.',
    confirm: 'Yes, pass it on',
    passed: 'Passed to {{name}}',
    passedFrom: '{{name}} passed this one to you',
    cannotTitle: 'Not this one',
    dismiss: 'Close this sheet',
  },

  /** The points ledger, reached from the balance on Home. */
  points: {
    title: 'Your points',
    caption: 'noun · everything the house has paid you, and everything you spent',
    balanceTitle: 'Banked right now',
    ledgerTitle: 'Every movement',
    ledgerCaption: 'newest first',
    emptyTitle: 'Nothing banked yet',
    emptyBody: 'Log a chore and the first line appears here.',
    loadFailed: 'Your points could not be loaded.',
    openHint: 'See every point you have earned and spent',
    reasonChoreLog: 'Logged {{chore}}',
    reasonChoreLogPlain: 'Logged a chore',
    reasonPassSpent: 'Passed {{chore}} on',
    reasonPassSpentPlain: 'Passed a chore on',
    reasonPassBonus: 'Covered {{chore}} for somebody',
    reasonPassBonusPlain: 'Covered a chore for somebody',
    reasonUndo: 'Took {{chore}} back',
    reasonUndoPlain: 'Took a log back',
    earnedLabel_one: '{{count}} point in',
    earnedLabel_other: '{{count}} points in',
    spentLabel_one: '{{count}} point out',
    spentLabel_other: '{{count}} points out',
  },

  household: {
    title: 'Home base',
    caption: 'the people, the code, and everything else',
    members: 'Members',
    invite: 'Invite someone',
    inviteBody: 'Share this code. It changes whenever somebody leaves.',
    copyCode: 'Copy code',
    chores: 'Chores',
    stickers: 'Sticker sheet',
    settings: 'Settings',
    switchHousehold: 'Switch home',
    leave: 'Leave this home',
    owner: 'Owner',
    member: 'Member',
    emptyTitle: 'Just you so far',
    emptyBody: 'Share the invite code and the house fills up.',

    /** The members list. */
    membersCaption: 'who lives here, and what each has banked',
    you: 'You',
    memberPoints: '{{count}} pts banked',
    memberHint: 'Asks whether to remove this person from the home',
    removeCaption: 'verb · to take somebody off the list, kindly',
    removeTitle: 'Remove {{name}}?',
    removeBody:
      'They lose this home straight away. Everything they logged stays in the history, and so do their points.',
    removeDetail: 'The invite code changes too, so the one they were given stops working.',
    removeConfirm: 'Yes, remove them',
    removed: '{{name}} is no longer in this home.',

    /** The invite card. */
    inviteCaption: 'eight characters, good until somebody leaves',
    share: 'Share it',
    codeCopied: 'Code copied.',
    copyFailed: 'The code could not be copied. Read it out instead.',
    shareFailed: 'Sharing is not available here. Copy the code instead.',
    shareMessage: 'Join {{household}} on Homy. The invite code is {{code}}.',
    regenerate: 'New code',
    regenerateTitle: 'Make a new code?',
    regenerateBody:
      'The current code stops working at once. Anybody you already sent it to will need the new one.',
    regenerateConfirm: 'Yes, make a new one',
    regenerated: 'New code ready.',

    /** The household's own settings, which only its owner may change. */
    settingsTitle: 'This home',
    settingsCaption: 'its name, its clock, and when it nudges',
    editSettings: 'Edit this home',
    nameLabel: 'Name',
    nameRequired: 'Give your home a name — anything you all call it.',
    timezoneLabel: 'Time zone',
    timezoneValue: 'Time zone · {{zone}}',
    timezoneHint: 'An IANA name like Europe/Madrid. It decides when today ends for everybody here.',
    timezoneInvalid: 'That is not a time zone Homy knows.',
    useDeviceTimezone: 'Use this device',
    reminderLabel: 'Default reminder time',
    reminderValue: 'Reminds at {{time}} unless a chore says otherwise',
    reminderHint: 'Used by any chore that has no time of its own. Twenty-four hour, like 09:00.',
    reminderInvalid: 'Write the time as HH:mm, like 09:00.',
    settingsSaved: 'Saved.',
    ownerOnly: 'Only the owner can change these.',

    /** Leaving, and signing out — the two doors on this screen. */
    leaveTitle: 'Leave this home?',
    leaveBody:
      'You stop seeing its chores, its feed and its stats. Everything you logged stays in the history.',
    leaveHeir: '{{name}} becomes the owner.',
    leaveLast: 'You are the last one here. The home stays standing, and its code still works.',
    leaveConfirm: 'Yes, leave',
    left: 'You left {{household}}.',
    signOutTitle: 'Sign out?',
    signOutBody:
      'Homy forgets this session on this device. Your home and everything in it stays exactly as it is.',
    signOutConfirm: 'Yes, sign out',
    signOutHint: 'Ends this session on this device',

    /** The switcher. */
    switchCaption: 'noun · the other roofs you are under',
    current: 'You are here',
    switchTo: 'Look at this home instead',
    memberCountOne: 'Just you',
    memberCount: '{{count}} people',
    createAnother: 'Start another home',
    createAnotherBody: 'A second household, with its own chores and its own people.',
    joinAnother: 'Join another with a code',
    joinAnotherBody: 'Somebody sent you eight letters for a different home.',
    multipleBlocked: 'This plan keeps you to one home.',

    loadFailed: 'This home could not be loaded.',
  },

  chores: {
    newTitle: 'A new chore',
    editTitle: 'Edit chore',
    name: 'Name',
    icon: 'Icon',
    area: 'Where',
    effort: 'Effort',
    repeat: 'Repeat',
    repeatNever: 'Only once',
    repeatInterval: 'Every {{count}} days',
    repeatWeekly: 'Certain weekdays',
    repeatMonthly: 'A day each month',
    assignment: 'Who does it',
    assignmentAnyone: 'Anyone',
    assignmentFixed: 'One person',
    assignmentRotate: 'Take turns',
    reminder: 'Remind at',
    favorite: 'Show on Home',
    archive: 'Retire this chore',
    qrTitle: 'Its sticker',
    qrBody: 'Print it, stick it where the chore happens, scan it when it is done.',

    /** The manage screen: everything the house keeps, and everything it retired. */
    manageTitle: 'Your chores',
    manageCaption: 'noun · the short list a home runs on',
    manageActive: 'In use',
    manageArchived: 'Retired',
    manageArchivedCaption: 'still in the history, out of the way',
    newChore: 'Add a chore',
    stickerSheet: 'Sticker sheet',
    manageEmptyTitle: 'No chores yet',
    manageEmptyBody: 'Add the first one and it turns up on Home straight away.',
    archivedEmptyTitle: 'Nothing retired',
    archivedEmptyBody: 'A chore you retire waits here in case you want it back.',
    loadFailed: 'Your chores could not be loaded.',
    notFoundTitle: 'That chore is gone',
    notFoundBody: 'It may have been retired and removed, or it belongs to another home.',

    /** The detail screen. */
    detailCaption: 'noun · one job, and everything the house agreed about it',
    scheduleTitle: 'Its schedule',
    historyTitle: 'Its history',
    lastDoneLabel: 'Last logged',
    edit: 'Edit this chore',
    openDetail: 'Open',
    openSticker: 'Show its sticker',
    unarchive: 'Bring it back',
    unarchiveHint: 'Puts it back on Home, with a fresh turn from today',
    archiveHint: 'Keeps the history, takes it off Home',
    archivedTitle: 'Retired',
    archivedToday: 'Retired today',
    archivedYesterday: 'Retired yesterday',
    archivedDays: 'Retired {{count}} days ago',
    archivedNotice: 'This chore is retired. Bring it back to log it again.',
    favoriteHint: 'Favourites come first in the quick-log grid',
    points: '{{count}} pts a time',
    noOpenTask: 'No turn open',
    nextUp: 'Next up',
    dueTomorrow: 'Due tomorrow',
    dueInDays: 'Due in {{count}} days',
    lastDoneNever: 'Not logged yet',
    lastDoneToday: 'Last done today',
    lastDoneYesterday: 'Last done yesterday',
    lastDoneDays: 'Last done {{count}} days ago',

    /** The editor. */
    namePlaceholder: 'Water the plants',
    nameHint: 'What you would call it out loud.',
    iconCaption: 'pick the one you will recognise on a sticker',
    effortCaption: 'what it is worth each time',
    effort1: 'A minute',
    effort2: 'Quick',
    effort3: 'A proper job',
    effort4: 'Takes a while',
    effort5: 'The big one',
    repeatCaption: 'leave it on "only once" if it is a one-off',
    repeatDaily: 'Every day',
    repeatWeeklyDays: 'Every {{days}}',
    repeatMonthlyDay: 'Day {{day}} of each month',
    repeatMonthlyLast: 'The last day of each month',
    everyDays: 'How often',
    everyDaysValue: 'Every {{count}} days',
    everyDaysOne: 'Every day',
    fewerDays: 'Less often',
    moreDays: 'More often',
    weekdays: 'Which days',
    /**
     * Short enough for a chip. Named rather than numbered because i18next's
     * key types only flatten string keys; `chore-labels.ts` maps the ISO
     * weekday number (1 = Monday, spec §3.1) onto these.
     */
    weekdayShort: {
      mon: 'Mon',
      tue: 'Tue',
      wed: 'Wed',
      thu: 'Thu',
      fri: 'Fri',
      sat: 'Sat',
      sun: 'Sun',
    },
    /** The same seven, spelled out, for the screen reader and the summary. */
    weekdayLong: {
      mon: 'Monday',
      tue: 'Tuesday',
      wed: 'Wednesday',
      thu: 'Thursday',
      fri: 'Friday',
      sat: 'Saturday',
      sun: 'Sunday',
    },
    dayOfMonth: 'Which day',
    dayOfMonthLast: 'Last',
    dayOfMonthValue: 'Day {{day}}',
    assignmentCaption: 'anyone may log it either way — this is only whose turn it is',
    assignmentGone: 'Nobody in this home',
    assignmentRotateSummary: '{{names}} — {{period}}',
    pickPerson: 'Whose chore is it',
    pickRotation: 'Who takes turns',
    pickRotationHint: 'Pick at least two people; turns follow this order.',
    rotationPeriod: 'A turn lasts',
    rotationOccurrence: 'one turn each time',
    rotationWeek: 'one turn a week',
    rotationMonth: 'one turn a month',
    reminderOn: 'Send a reminder',
    reminderBody: 'Only for whoever the turn belongs to, and never at night.',
    reminderNone: 'No reminder',
    reminderAt: 'Reminds at {{time}}',
    reminderLabel: 'Time',
    reminderPlaceholder: '09:00',
    reminderHint: 'Twenty-four hour time, like 08:30.',
    saveNew: 'Add this chore',
    saveEdit: 'Save changes',
    /** Field problems, keyed by `ChoreFormProblem`. */
    validation: {
      nameRequired: 'Give the chore a name.',
      nameTooLong: 'A little shorter, please — {{count}} characters at most.',
      weekdaysRequired: 'Pick at least one day of the week.',
      personRequired: 'Pick whose chore it is.',
      rotationTooSmall: 'Taking turns needs at least two people.',
      reminderInvalid: 'Write the time as HH:mm, like 08:30.',
    },
  },

  stickers: {
    title: 'Sticker sheet',
    caption: 'noun · a QR on the fridge door, and one tap becomes none',
    body: 'Pick the chores you want stickers for, print the sheet, and cut along the guides.',
    pickTitle: 'Which chores',
    selectAll: 'Pick all',
    clearAll: 'Clear',
    selectedCount_one: '{{count}} picked',
    selectedCount_other: '{{count}} picked',
    /**
     * Two keys and a branch at the call site rather than a `_one`/`_other`
     * pair: "One A4 sheet" is not the same sentence with a different number in
     * it, so there is nothing for `{{count}}` to interpolate.
     */
    sheetsOne: 'One A4 sheet',
    sheetsMany: '{{count}} A4 sheets',
    previewTitle: 'How it will print',
    previewCaption: 'A4 · twelve 60 mm stickers a sheet',
    print: 'Print the sheet',
    printFailed: 'The print window could not be opened. Your browser may have blocked it.',
    emptyTitle: 'Nothing picked yet',
    emptyBody: 'Tap a chore above and its sticker appears here.',
    noChoresTitle: 'No chores to print',
    noChoresBody: 'Add a chore first — every chore gets its own sticker automatically.',
    unsupportedTitle: 'Printing lives in the browser',
    unsupportedBody:
      'Homy cannot reach a printer from the phone app yet. Open Homy in a browser on a computer and print the sheet from there.',
    cutHint: 'Cut along the thin line around each sticker.',
    documentTitle: 'Homy stickers — {{household}}',
  },

  /** The Android home-screen widget and the app-icon shortcuts (spec §6). */
  widget: {
    title: 'On your home screen',
    caption: 'a widget and a long press, for the chores you do most',
    androidBody:
      'Add the Homy widget from your launcher and your four favourite chores sit on the home screen — one tap logs one. Long-press the Homy icon for the same shortcuts and the scanner.',
    otherBody:
      'The home-screen widget is Android only for now. Long-press the Homy icon for the scanner and your favourite chores.',
    webBody:
      'A home-screen widget belongs to a phone. Install Homy on Android and your four favourite chores sit one tap away.',
    favouritesHint:
      'It shows the chores you have starred, then the rest in your own order. Star a chore to move it up.',
    /** Drawn by the widget itself, so it is written down in the snapshot. */
    empty: 'Open Homy to pick your chores.',
    scanShortcut: 'Scan a sticker',
    scanShortcutHint: 'Point the camera at a chore',
    linkInvalid: 'That shortcut is out of date',
    linkInvalidBody:
      'The chore it pointed at is not here any more. Remove the widget and add it again.',
  },

  settings: {
    profileTitle: 'You',
    profileCaption: 'name, colour, language',
    notificationsTitle: 'Nudges',
    notificationsCaption: 'each one can be turned off on its own',
    notifyActivity: 'When somebody logs a chore',
    notifyReminders: 'When one of mine is waiting',
    notifyFairness: 'When the load tilts',
    notifyKudos: 'When somebody thanks me',

    /** What each switch actually means, under its title. */
    notifyActivityBody: 'One quiet line when anybody in this home ticks something off.',
    notifyRemindersBody: 'A patient note when a turn of yours is waiting, never at night.',
    notifyFairnessBody: 'A gentle nudge when one person has been carrying a run of the same chore.',
    notifyKudosBody: 'When somebody says thanks for something you did.',
    prefsSection: 'What Homy tells you',
    prefsCaption: 'these are for this home only',
    prefsFailed: 'That switch did not save. It is back as it was.',
    prefsLoadFailed: 'Your nudge settings could not be loaded.',

    /** The operating system has the last word, so it gets its own section. */
    permissionSection: 'This device',
    permissionCaption: 'what your phone allows',
    permissionChecking: 'Asking your phone…',
    permissionGranted: 'Your phone lets Homy nudge you.',
    permissionAskable: 'Your phone has not been asked yet.',
    permissionBlocked: 'Your phone is holding Homy’s nudges back.',
    permissionDenied: 'Your phone said no. Its own settings are the only way to change that.',
    permissionUnsupported:
      'This browser cannot receive nudges, whatever these switches say. Most current browsers can, and so can Homy added to an iPhone’s Home Screen.',
    permissionHomeScreen:
      'On an iPhone, nudges only reach Homy from the Home Screen. Tap Share, then Add to Home Screen, and open Homy from there.',
    permissionServerOff:
      'This Homy server does not send nudges to browsers. Whoever runs it can turn them on.',
    permissionDeniedBrowser:
      'Only this site’s notification settings in your browser can change that — on an iPhone, Settings → Notifications → Homy.',
    permissionAsk: 'Ask my phone',
    permissionOpenSettings: 'Open phone settings',
    permissionFootnote:
      'The switches above decide what Homy would send. Your phone decides whether it arrives.',

    /** The profile screen. */
    profileSection: 'Your name',
    profileNameHint: 'What the others see beside everything you log.',
    profileSave: 'Save your name',
    profileSaved: 'Saved.',
    emailLabel: 'Signed in as',
    colourSection: 'Your colour',
    colourCaption: 'the one on your face, and on your share of the charts',
    colourOption: 'Colour {{number}}',
    languageSection: 'Language',
    languageCaption: 'changes here at once, and in what Homy sends you',
    languageDevice: 'Follow this device',
    languageFailed:
      'The language changed here, but the server could not be told. Nudges may arrive in the old one.',
    profileLoadFailed: 'Your profile could not be loaded.',
  },

  error: {
    title: 'That did not work',
    generic: 'Something went wrong on our side. Try again in a moment.',
    offline: 'No connection. Homy will try again when you are back.',
    // Every `reason` the API can send back (spec §4). Keep in step with
    // `DOMAIN_ERROR_REASONS` and `AppErrorReason`.
    not_authenticated: 'Please sign in again.',
    not_a_member: 'You are not in this home any more.',
    owner_required: 'Only the owner can do that.',
    not_owner: 'That log belongs to somebody else.',
    not_assignee: 'It is not your turn for this one.',
    invalid_invite_code: 'That code does not open anything.',
    household_not_found: 'That home is gone.',
    member_not_found: 'That person is not in this home.',
    user_not_found: 'No account matches that.',
    cannot_remove_self: 'Use "Leave this home" instead.',
    invite_code_unavailable: 'Could not make a new code. Try again.',
    rate_limited: 'Too many tries. Give it a minute.',
    chore_not_found: 'That chore is gone.',
    task_not_found: 'That task is gone.',
    log_not_found: 'That entry is gone.',
    log_undone: 'That entry was taken back.',
    invalid_period: 'That date range does not work.',
    invalid_assignment: 'Pick at least one person to take turns.',
    task_not_open: 'That one is already done.',
    not_rotating: 'Only chores that take turns can be passed on.',
    already_passed: 'This one has already been passed on once.',
    insufficient_points: 'Not enough points to pass it on yet.',
    no_receiver: 'Nobody else is in the rotation right now.',
    done_at_out_of_range: 'Pick a moment within the last week.',
    undo_window_expired: 'Undo only lasts a day.',
    already_undone: 'You already took that one back.',
    undo_would_overdraw: 'Those points are already spent.',
    chore_archived: 'That chore was retired.',
    web_push_disabled: 'This server does not send nudges to browsers.',
    invalid_push_subscription:
      'This browser’s notification details were not accepted. Try again later.',
  },

  /**
   * What each tile in the icon picker *is*, for a screen reader — the picker
   * shows nothing but the drawing, and a grid of thirty-six unlabelled buttons
   * is unusable without eyes. Keys must match `ICON_KEYS` in `@homy/domain`.
   */
  icon: {
    dishes: 'Plate and cutlery',
    'cooking-pot': 'Cooking pot',
    fridge: 'Fridge',
    table: 'Table',
    trash: 'Bin',
    'washing-machine': 'Washing machine',
    hanger: 'Coat hanger',
    iron: 'Folded shirt',
    broom: 'Broom',
    vacuum: 'Vacuum',
    mop: 'Mop',
    duster: 'Feather duster',
    window: 'Window',
    bed: 'Bed',
    toilet: 'Toilet',
    shower: 'Shower',
    'watering-can': 'Water drop',
    recycling: 'Recycling',
    lawn: 'Plant',
    'pet-bowl': 'Pet bowl',
    'dog-walk': 'Dog',
    'litter-box': 'Paw print',
    groceries: 'Shopping trolley',
    mailbox: 'Letterbox',
    sparkle: 'Sparkle',
    leaf: 'Leaf',
    heart: 'Heart',
    star: 'Star',
    box: 'Box',
    car: 'Car',
    baby: 'Baby',
    book: 'Book',
    wrench: 'Spanner',
    lightbulb: 'Light bulb',
    bottle: 'Jar',
    cat: 'Cat',
  },

  /** Areas a chore can belong to (`@homy/domain` `CHORE_AREAS`). */
  area: {
    kitchen: 'Kitchen',
    laundry: 'Laundry',
    cleaning: 'Cleaning',
    bathroom: 'Bathroom',
    outdoor: 'Outdoors',
    pets: 'Pets',
    errands: 'Errands',
  },

  /**
   * Catalog chores are stored by key, not by name: the API writes
   * `chore.<catalogKey>` into `chore.name` so every member reads the same
   * household in their own language (spec §3.1). Keys must match
   * `CHORE_CATALOG` exactly.
   */
  chore: {
    'wash-dishes': 'Wash the dishes',
    'cook-dinner': 'Cook dinner',
    'clean-fridge': 'Clean the fridge',
    'wipe-table': 'Wipe the table',
    'take-out-trash': 'Take out the trash',
    'run-laundry': 'Run the laundry',
    'hang-laundry': 'Hang the laundry',
    'iron-clothes': 'Iron the clothes',
    'sweep-floors': 'Sweep the floors',
    'vacuum-floors': 'Vacuum the floors',
    'mop-floors': 'Mop the floors',
    'dust-surfaces': 'Dust the surfaces',
    'clean-windows': 'Clean the windows',
    'make-beds': 'Make the beds',
    'clean-toilet': 'Clean the toilet',
    'clean-shower': 'Clean the shower',
    'water-plants': 'Water the plants',
    'sort-recycling': 'Sort the recycling',
    'mow-lawn': 'Mow the lawn',
    'feed-pets': 'Feed the pets',
    'walk-dog': 'Walk the dog',
    'clean-litter-box': 'Clean the litter box',
    'buy-groceries': 'Buy the groceries',
    'collect-mail': 'Collect the mail',
  },

  /** Only rendered by the `/_design` gallery, which never ships to a store. */
  design: {
    title: 'Design gallery',
    caption: 'every token, atom and illustration in one scroll',
    colors: 'Colours',
    memberColors: 'Member colours',
    memberColorsCaption: 'avatar fill · chart hue',
    contrast: 'Contrast',
    contrastCaption: 'painted hue beside the one that carries text',
    typography: 'Type',
    spacingRadius: 'Spacing & radius',
    shadows: 'Shadows',
    atoms: 'Atoms',
    molecules: 'Molecules',
    organisms: 'Organisms',
    icons: 'Icon registry',
    mascot: 'Mascot',
    sprigs: 'Botanicals',
    sampleTitle: 'The pantry shelf',
    sampleCaption: 'noun · where the jars live',
    sampleBody: 'Nunito at sixteen, the size everything readable is set in.',
  },
} as const;

export type Translation = typeof en;
