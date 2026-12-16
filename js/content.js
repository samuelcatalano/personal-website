// All site copy. Every user-facing string exists in en and pt (tests/content.test.mjs enforces it).
export const SECTIONS = ['hero', 'journey', 'stack', 'articles', 'repos', 'recs', 'contact'];

export const stops = [
  { id: 'hero', section: 'hero', year: 'HELLO', country: 'BR' },
  { id: 'puc', section: 'journey', year: '2003', country: 'BR', brand: { initials: 'PUC', color: '#1e3a8a' } },
  { id: 'arizona', section: 'journey', year: '2011', country: 'BR', brand: { initials: 'AP', color: '#b91c1c' } },
  { id: 'insane', section: 'journey', year: '2012', country: 'BR', brand: { initials: 'IG', color: '#7b2cbf' } },
  { id: 'taqtile', section: 'journey', year: '2014', country: 'BR', brand: { initials: 'TQ', color: '#0e7490' } },
  { id: 'mira', section: 'journey', year: '2017', country: 'BR', brand: { initials: 'ME', color: '#c2410c' } },
  { id: 'reclame', section: 'journey', year: '2017', country: 'BR', brand: { initials: 'RA', color: '#15803d' } },
  { id: 'move', section: 'journey', year: '2019', country: 'UK' },
  { id: 'millimetric', section: 'journey', year: '2020', country: 'UK', brand: { initials: 'MM', color: '#2b59c3' } },
  { id: 'xdesign', section: 'journey', year: '2020', country: 'UK', brand: { initials: 'XD', color: '#be123c' } },
  { id: 'olm', section: 'journey', year: '2021', country: 'UK', brand: { initials: 'OLM', color: '#0f766e' } },
  { id: 'toGlasgow', section: 'journey', year: '2023', country: 'UK', milestone: true },
  { id: 'glasgow', section: 'journey', year: '2023', country: 'UK', brand: { initials: 'OLM', color: '#0f766e' } },
  { id: 'tribal', section: 'journey', year: '2024', current: true, country: 'UK', brand: { initials: 'TW', color: '#e2001a' } },
  { id: 'backLondon', section: 'journey', year: '2024', country: 'UK', milestone: true },
  { id: 'stack', section: 'stack', year: 'STACK', country: 'UK' },
  { id: 'articles', section: 'articles', year: 'WRITE', country: 'UK' },
  { id: 'repos', section: 'repos', year: 'CODE', country: 'UK' },
  { id: 'recs', section: 'recs', year: 'KIND', country: 'UK' },
  { id: 'contact', section: 'contact', year: 'NOW', country: 'UK' },
];

export const sectionStart = (section) => stops.findIndex(s => s.section === section);
// What the hero bus's dot-matrix destination board reads at a stop: [route number, destination]. The board fits
// about 12 characters of destination and 2–3 of number. lang is 'en' or 'pt'; i18n[lang].stops[stop.id] has title/place.
// Journey stops: the year's last two digits are the route number, the company (or, at a move, the city) the destination.
// Section stops have no year: their word (HELLO, STACK, NOW…) is the destination, as on a bus that is not in service.
export const boardFor = (stop, lang) => {
  const t = i18n[lang]?.stops[stop.id];
  if (!t) return ['', stop.year];
  if (stop.milestone || stop.id === 'move') return [stop.year.slice(-2), t.place];
  const name = t.title.split(' — ')[0];
  return [stop.year.slice(-2), name.length > 14 ? name.split(' ')[0] : name]; // ponytail: first word when long; fine for the current names
};
// The closing transit diagram: the journey stops as one line, placed by the city he lived in (Tribal is a London job
// taken while still in Glasgow). The start and each move are interchanges and carry the city's name; the current job is
// "now"; every station shows its year. level 1 = the Glasgow branch.
export const transitLine = (lang) => {
  const ui = i18n[lang].ui, cityOf = { 'São Paulo': 'sp', London: 'ldn', Glasgow: 'gla' };
  let city = null;
  return stops.filter((s) => s.section === 'journey').map((s) => {
    const first = city === null || s.milestone || s.id === 'move';
    if (first) city = cityOf[i18n.en.stops[s.id].place];
    const c = city;
    return {
      id: s.id, country: s.country, level: c === 'gla' ? 1 : 0, kind: s.current ? 'now' : first ? 'interchange' : 'station',
      year: s.current ? `${s.year} – ${ui.ongoing}` : s.year, city: first ? ui.cities[c] : '',
    };
  });
};
// The year a stop shows. A stop that is still going (current: Tribal) reads "2024 – now/hoje"; the stored year stays a number, because it orders the route and dates the tools.
export const yearText = (st, ui) => (st.current && ui ? `${st.year} – ${ui.ongoing}` : st.year);
// The same year as HTML for narrow spots (journey list, intro timeline): "now" stacks under the year instead of wrapping mid-phrase.
export const yearStack = (st, ui) => (st.current && ui ? `${st.year}<small class="yr-now">${ui.ongoing}</small>` : st.year);

export const links = {
  email: 'mailto:samuel.catalano@gmail.com',
  linkedin: 'https://www.linkedin.com/in/samuelcatalano',
  github: 'https://github.com/samuelcatalano',
  medium: 'https://medium.com/@samuelcatalano',
  source: 'https://github.com/samuelcatalano/personal-website',
  cv: 'assets/samuel-catalano-cv.pdf', // address and phone redacted from the source CV
};

export const articles = [
  { title: 'Mastering the Art of Backend Hiring', url: 'https://medium.com/thefreshwrites/mastering-the-art-of-backend-hiring-essential-questions-for-interviewers-and-candidates-e0deb436f8ff' },
  { title: 'Quarkus and the MicroProfile Fault Tolerance API', url: 'https://medium.com/thefreshwrites/quarkus-and-a-microprofile-fault-tolerance-api-fee82de09616' },
  { title: 'Mapping Entities to DTOs and vice versa in Java', url: 'https://medium.com/thefreshwrites/mapping-entities-to-dtos-and-vice-versa-in-java-fe126f6bb6b2' },
];

const LANG_COLOR = { Java: '#b07219', Kotlin: '#a97bff', Go: '#00add8', Groovy: '#4298b8' };
export const repos = [
  { name: 'quarkus-fault-tolerance', lang: 'Java · Quarkus' },
  { name: 'kerno-kotlin-challenge', lang: 'Kotlin · Quarkus · Kafka' },
].map(r => ({ ...r, url: `https://github.com/samuelcatalano/${r.name}`, color: LANG_COLOR[r.lang.split(' · ')[0]] }));

// Grouped like tube lines: one colour per line, each tool a station. Names live in i18n sections.stack.groups.
export const stackGroups = [
  { id: 'core', color: '#d4352e', items: ['Java', 'Spring Boot', 'Quarkus', 'JUnit · Mockito'] },
  { id: 'messaging', color: '#1f3fbf', items: ['Kafka', 'Debezium', 'ActiveMQ', 'SNS/SQS'] },
  { id: 'cloud', color: '#0c7a3d', items: ['AWS Lambda', 'Docker', 'Kubernetes', 'Terraform'] },
  { id: 'data', color: '#4a4640', items: ['PostgreSQL', 'MySQL', 'MongoDB', 'Cassandra'] }, // the fourth group is neutral: the brand has three hues
];
// Third-party 3D models that ship in the runtime and need attribution; kept in sync with ASSET_SOURCES.md by tests/content.test.mjs.
const BY = ['CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/'], NCSA = ['CC BY-NC-SA 4.0', 'https://creativecommons.org/licenses/by-nc-sa/4.0/'];
export const credits = [
  { name: 'Mini Cooper S Hardtop 2011', author: 'Nieve5677', url: 'https://sketchfab.com/iori308408', lic: BY },
  { name: 'London Black Cab (LTI TX4)', author: 'Nieve5677', url: 'https://sketchfab.com/iori308408', lic: BY },
  { name: 'Toyota Corolla 2020', author: 'ItsDiyor', lic: BY },
  { name: 'Honda HR-V e:HEV 2022', author: 'tonielpro520', url: 'https://sketchfab.com/tonielpro520', lic: BY },
  { name: 'Mercedes-Benz E63 AMG S Wagon 2018', author: 'SINNIK', url: 'https://sketchfab.com/sinnik', lic: BY },
  { name: 'Volkswagen T-Cross 2021', author: 'Ddiaz Design', url: 'https://sketchfab.com/ddiaz-design', lic: NCSA },
  { name: 'Nissan Qashqai 2018', author: 'Ddiaz Design', url: 'https://sketchfab.com/ddiaz-design', lic: NCSA },
  { name: 'Land Rover Range Rover Supercharged 2008', author: 'Ddiaz Design', url: 'https://sketchfab.com/ddiaz-design', lic: NCSA },
  { name: 'Realistic Tree', author: 'Daniel', url: 'https://sketchfab.com/danielpetrov', lic: BY },
];
export const stack = stackGroups.flatMap(g => g.items);

export const i18n = {
  en: {
    ui: {
      nav: { journey: 'Journey', stack: 'Stack', articles: 'Writing', repos: 'Code', recs: 'Recommendations', contact: 'Contact' },
      controlAuto: 'Guided Tour', controlQuick: 'Auto Ride', controlOptions: 'Options', controlHide: 'Hide the Interface', more: 'More', controlPhoto: 'Save Postcard', controlSound: 'City Sound', controlMusic: 'Music', music: 'Music: an original score that follows the journey', controlVoice: 'Stop Announcements', theme: 'Switch Between Day and Night', auto: 'Guided tour: stops at each career stop for a few seconds, then drives on', sound: 'Sound: city, weather and traffic', photo: 'Save a postcard of this view', progressEmpty: 'Start with the first stop · auto ride ≈ {quick} s', nextStop: 'Next stop', ticketSince: 'since {year}', ticketStops: '{n} stops', ticketStopOne: '{n} stop', voice: 'Voice: announce each stop', speak: 'Now arriving at {title}. Please mind the gap.', svcAll: 'Good service on all lines', speakTour: 'Now arriving at {title}. {role}. {dates}. Please mind the gap.', speakChange: 'Change here for {place}.', speakEnd: 'This vehicle terminates here. All change, please.', dateTo: 'to', tabWaiting: '{route} · Waiting at {place}', speakStart: 'Hold tight, please!', speakEndNight: 'This N83 terminates here. Last vehicle of the night: all change.', speakLang: 'This vehicle now speaks English.', speakRain: 'Delays due to rain.', greetMorning: 'Good morning.', greetAfternoon: 'Good afternoon.', greetEvening: 'Good evening.', stopRequest: 'Request Stop', speakCalling: 'This is the {route}, calling at {a}, {b} and {c}.', quickProgress: 'Auto ride: {count}/{total} main stops', reset: 'Start the Route Again', resetConfirm: 'Clear your progress for this visit?', foundHint: { hide: 'Press H to hide the panel.', postcard: 'Save a postcard of this view.' }, recap: { title: 'Return ticket', stops: 'Stops', cities: 'Cities', tools: 'Tools seen', found: 'Found', skipped: 'Skipped the ride? The {total} career stops are waiting.', route: 'Career route stops', visited: 'Visited', notVisited: 'Not visited' }, found: { hide: 'Found it: the city without the panel.', postcard: 'Found it: a postcard for the passport.' }, lang: 'Switch Language',
      zones: { br: 'Brazil', uk: 'United Kingdom' }, cities: { sp: 'São Paulo', ldn: 'London', gla: 'Glasgow' }, ongoing: 'now', arriving: 'Now arriving', quick: 'Auto ride: one steady drive through the whole route, with no stops', hide: 'Hide the interface and see the city', hideShort: 'Hide the Interface', show: 'Show the Interface', passport: 'Passport', progress: '{count} of {total} career stops visited', finalStop: 'Final stop', finishComplete: 'You visited all {total} career stops. Thanks for riding.', finishContinue: 'You visited {count} of {total} career stops. The full route is in Journey.', credits: { link: 'Credits and How It Was Made', title: 'Credits', intro: 'Third-party 3D models, used under their licences and converted, merged and compressed for the web.', built: 'How it was made', items: ['Plain HTML, CSS and ES modules, bundled for static hosting by Vite.', 'Three.js draws the city: instanced buildings that gain detail up close, and authored landmarks.', 'Automated tests run on every push.', 'The buses, buildings and landmarks are original work; people use CC0 base meshes.'], close: 'Close' }, led: { welcomeBack: 'Welcome back', notInService: 'Not in service', warm: 'Engine warming up', allAboard: 'All aboard', eta: '{place} · ~{min} min', gap: 'Mind the gap', rain: 'Delayed: rain', end: 'All change', stop: 'Stop requested', horn: 'Beep beep', final: 'Final stop. Thanks for riding', count: 'Stops {count}/{total}', found: 'Found something' }, clock: 'London right now', photoSaved: 'Postcard saved', ticket: { save: 'Save Ticket', saved: 'Ticket saved' },
      // Developer view (js/devmode.js, key D): live telemetry of the 3D city; every value is measured on the visitor's device
      dev: {
        title: 'Journey engine', live: 'Live', close: 'Close the developer view', open: 'Open the developer view (D)',
        fps: 'FPS', frame: 'Frame time', calls: 'Draw calls', tris: 'Triangles', renderer: 'Renderer', status: 'Status',
        state: { smooth: 'Smooth', steady: 'Steady', heavy: 'Heavy', idle: 'Idle' },
        graph: 'Recent frames', budget: '60 fps budget',
        rows: { streaming: 'City streaming', chunks: 'City chunks', detailed: 'Detailed cells', lods: 'Landmark LODs', shaders: 'Shader programs', buffers: 'Geometries · textures on GPU', gpu: 'GPU', resolution: 'Render size', ready: 'City ready', settled: 'All assets loaded' },
        building: 'Building', idle: 'Idle', chunksValue: '{near} near · {total} total',
        hint: 'Measured live on this device. Press D to close.',
      }, loading: 'Warming up the vehicle…', intro: { owner: 'Samuel Catalano', ticket: 'Travel ticket', ticketReturn: 'Return ticket', validated: 'Validated {time}', boarded: 'Boarded', routeLabel: 'Career route', ticketNumber: 'Ticket No. 0083', passenger: 'Passenger: you', stages: { vehicles: 'Painting the buses…', landmarks: 'Raising the landmarks…', npc: 'Sending the crowd out…', buildings: 'Building the skyline…', vegetation: 'Planting the trees…', city: 'Setting the scene…', facades: 'Finishing the facades…' }, photo: 'Photographing {city}…', touches: 'Final touches…', tips: ['Press H to hide the panel and see the city.', 'Choose Guided tour and the bus drives itself.', 'Auto ride drives the whole route in one steady pass, with no stops.', 'Click a year on the line to jump straight there.', 'Every stop has a button to save a postcard of the view.'], ready: 'All aboard', start: 'Start the Journey', loadingBtn: 'Preparing your journey…', loadingProgress: 'Loading {stage} · {percent}%', firstVisit: 'First journey', finishing: 'Getting ready to depart…', loaded: 'Ready to depart.', greet: { morning: 'Good morning', afternoon: 'Good afternoon', evening: 'Good evening' }, eyebrow: 'The career journey', direct: 'Professional profile', skipCv: 'Skip to CV / Summary', from: 'From', via: 'Via', to: 'To', cv: 'CV', title: 'Every career has a journey', sub: 'Senior backend & platform engineer, 17+ years: from São Paulo to the UK.', hint: 'Scroll down to move forward, up to go back.', keyboardHint: 'Or use {←} {→}', t_hint: 'Swipe to drive', skip: 'Skip', d1: 'São Paulo', d2: 'London', d3: 'Glasgow' }, scrollHint: { page: 'Page', pageAction: 'Scroll to move the bus', panel: 'Panel', panelAction: 'Scroll to read' }, navLabel: 'Sections', beforeLondon: 'Before London', present: 'Present', skip: 'Skip to content', footer: 'Designed and built by Samuel Catalano.',
      signpost: { saoPaulo: 'São Paulo', london: 'London', km: '9,480 km' }, // 3D fingerpost on the plaza over the SP -> London tunnel
      controlHowTo: 'How to use this site',
      // The opening after Start the Journey: a title card on black (it may use {city} and {year} of the first career stop), then the crane down to São Paulo
      opening: {
        card: ['Every career', 'has a journey'], ocean: 'Atlantic Ocean', skip: 'Skip intro',
        map: {
          ireland: 'Ireland', irishSea: 'Irish Sea', scotland: 'Scotland', england: 'England', northSea: 'North Sea',
          dublin: 'Dublin', belfast: 'Belfast', edinburgh: 'Edinburgh', manchester: 'Manchester', cardiff: 'Cardiff', newcastle: 'Newcastle',
          canada: 'Canada', unitedStates: 'United States', brazil: 'Brazil', spain: 'Spain', algeria: 'Algeria',
        },
      },
      onboarding: {
        boardTitle: 'All aboard', boardBody: 'Choose a short guide or head straight into the city.', boardGroup: 'Passenger guide', guide: 'Show me around', guideDetail: '5 steps · learn the controls at your pace.', explore: 'Explore on my own', exploreDetail: 'Skip the guide · choose a stop or scroll freely.', ridePreviewTitle: 'Ride options', autoRide: 'Auto Ride', autoRideDetail: '≈100 seconds · one steady pass with no stops.', guidedRide: 'Guided Tour', guidedRideDetail: '≈1–2 minutes · pauses at every stop; voice can add time.',
        brand: 'Passenger Guide', region: 'Route 83 passenger guide', step: 'Step {n} of {total}', next: 'Next', last: 'Finish', back: 'Back', skip: 'Skip tour', gotIt: 'Got it', closeTip: 'Dismiss tip', done: 'Done',
        steps: {
          move: { title: 'Let’s get moving', body: 'Scroll to drive forward, scroll back to reverse. The arrow keys work too.', cue: 'Scroll down or press →' },
          stops: { title: 'Every stop tells a story', body: 'Each stop is a chapter of my career. Open Journey to meet the first one.' },
          time: { title: 'Travel through time', body: 'Pick any chapter to jump straight to it. The counter beside Journey tracks the stops you have seen.' },
          ride: { title: 'Enjoy the ride', body: 'Let the bus drive with one of these, or keep driving yourself. Try one, or press Next.', modes: [['auto', 'Auto Ride', 'one steady pass, no stops'], ['guided', 'Guided Tour', 'stops at every chapter']] },
          city: { title: 'Enjoy the city', body: 'Press H to hide the interface and watch the city. Press H or Esc to bring it back.', bodyHidden: 'The city is yours. Press H, Esc or this button to bring the interface back.' },
        },
        pass: { title: 'Route 83 — Passenger Pass', stamp: 'Ready to explore', line: 'Orientation complete.', route: '{stops} stops. Three cities. One career journey.', tools: 'Options holds postcards, city sound and announcements. Day or night and language sit beside it.', cv: 'Download CV', go: 'Continue my journey' },
        tips: { stopRequest: 'Press B to request the next stop.', postcard: 'Like this view? Options → Save Postcard keeps it.', night: 'Prefer the night bus? Switch day and night here.', weather: 'The weather is drawn at random on every visit. Chance of rain: 25% in São Paulo, 45% in London, 70% in Glasgow.', lang: 'This site also speaks Portuguese.', stack: 'Pick a tool to see where I used it.', writing: 'Articles open on Medium in a new tab.', code: 'Repositories open on GitHub in a new tab.', contact: 'Pick a reason and your mail app opens with a draft.' },
      },
    },
    sections: {
      hero: { title: 'Samuel Catalano', role: 'Senior Software Engineer', value: 'Backend engineer for systems that keep working after launch.', proof: 'Samuel is a committed, serious and extremely responsible professional.', tagline: 'Ranked #1 Software Engineer in the world according to my parents.', availability: 'Now boarding: backend and platform conversations. Plenty of seats upstairs.', facts: [{ label: 'Experience', value: '17+ years building software' }, { label: 'Stack', value: 'Java · Spring Boot · Quarkus · SQL · NoSQL · AWS · AI' }, { label: 'London', value: 'Moved in 2019 · Glasgow 2023\u2060–\u206024' }] },
      journey: { title: 'Journey', intro: 'Each stop is a degree, a job or a move.' },
      stack: { title: 'Stack', intro: 'The tools I reach for when a system has to keep working after launch.', groups: { core: 'Core', messaging: 'Messaging', cloud: 'Cloud', data: 'Data' } },
      articles: { title: 'Writing', intro: 'Practical engineering notes on Medium.', more: 'All Articles', src: 'Medium' },
      repos: { title: 'Code', intro: 'This site first, then two repositories.', more: 'All Repositories', featured: {
        title: 'This site', lead: 'A 3D city that drives through my career as you scroll.',
        points: ['Three.js on native ES modules: no framework, static files on GitHub Pages.', 'Buildings are generated from lot data and batched; city cells are prepared in a Web Worker and swapped by distance.', 'The text is plain HTML and stands on its own, with reduced-motion support. Tests run on every push.'],
        source: 'Source on GitHub', dev: 'Developer view (D)' }, descriptions: {
        'quarkus-fault-tolerance': 'Timeouts, retries, fallbacks and a circuit breaker against a deliberately slow API.',
        'kerno-kotlin-challenge': 'A Kafka consumer in Kotlin and Quarkus that stores workloads in PostgreSQL.',
      } },
      recs: { title: 'Recommendations', intro: 'What people I worked with say.' },
      contact: { title: 'Last stop: Wembley', intro: 'Always glad to talk about backend and platform work.', summary: 'From a Computer Science degree to senior backend and platform engineering: 17+ years building software.', email: 'Email', subject: 'Stop requested: let\'s talk', why: 'What brings you here?', reasons: [{ label: 'Hiring a senior backend engineer', subject: 'Hiring: senior backend engineer', body: 'Hi Samuel,\n\nI am hiring for a senior backend engineer and your site caught my eye. Could we talk?\n\nCompany:\nRole or link:\n' }, { label: 'Backend or platform advice', subject: 'Question about backend or platform work', body: 'Hi Samuel,\n\nI have a question about backend or platform work:\n\n' }, { label: 'Just saying hi', subject: 'Hello from the vehicle', body: 'Hi Samuel,\n\nJust stopping by to say hi from the vehicle.\n' }], linkedin: 'LinkedIn', github: 'GitHub', cv: 'Download CV' },
    },
    stops: {
      puc: { title: 'PUC-SP', role: 'BSc Computer Science', dates: '2003 – 2008', place: 'São Paulo', body: 'Computer Science degree with a specialisation in software development.' },
      arizona: { title: 'Arizona Premedia', role: 'Java Web Developer', dates: 'May 2011 – Feb 2012', place: 'São Paulo', body: 'Built Arizona.Retail, which creates and lays out tabloids for large Brazilian retailers and sends them to print.' },
      insane: { title: 'Insane Games', role: 'Mobile Application Developer', dates: 'Mar 2012 – Oct 2013', place: 'São Paulo', body: 'Built iOS and Android apps with Appcelerator Titanium and managed them in the stores.' },
      taqtile: { title: 'Taqtile', role: 'Mobile Software Engineer', dates: 'Jan 2014 – Feb 2016', place: 'São Paulo', body: 'Operations team for US clients: fixes, improvements and new features in shipped iOS and Android apps.' },
      mira: { title: 'Mira Educação', role: 'Software Engineer', dates: 'Jan 2017 – Aug 2017', place: 'São Paulo', body: 'Built APIs for the mobile team of a public-education platform. My first microservices with Spring Boot.' },
      reclame: { title: 'Reclame AQUI', role: 'Software Engineer', dates: 'Dec 2017 – Apr 2020', place: 'São Paulo', body: "Backend for Brazil's largest consumer-complaint platform: public complaints that never expose the consumer, alerts to companies and automated rankings. Java 11, Spring Boot, Keycloak." },
      move: { title: 'Moved to London', role: 'Relocation', dates: '2019', place: 'London', body: 'Left São Paulo for London, starting the next chapter of my career.' },
      millimetric: { title: 'Millimetric.ai', role: 'Senior Java Engineer', dates: 'Apr 2020 – Nov 2020', place: 'London', body: 'A platform that analyses business metrics around the clock and shows, in real time, when, where and why something is unusual. Spring Boot, Cassandra.' },
      xdesign: { title: 'xDesign', role: 'Senior Java Software Engineer', dates: 'Nov 2020 – May 2021', place: 'London', body: "Integrated Onfido document upload into FanDuel's US onboarding, with the extracted data cross-checked against the application form to verify identity. AWS Lambda, SNS/SQS, Terraform." },
      olm: { title: 'OLM Systems — London', role: 'Software Developer III', dates: 'Jul 2021 – Dec 2022', place: 'London', body: 'CP-IS helps health and social care protect vulnerable children by sharing information securely. I built its APIs in Quarkus, integrated with Kafka, Debezium, PostgreSQL and SFTP.' },
      glasgow: { title: 'OLM Systems — Glasgow', role: 'Software Developer III', dates: 'Jan 2023 – Feb 2024', place: 'Glasgow', body: 'Moved to Glasgow for the next phase of CP-IS. I lived in Glasgow from 2023 until October 2024, when I moved back to London. Quarkus, Kafka, Debezium.' },
      toGlasgow: { title: 'Moved to Glasgow', role: 'Relocation', dates: '2023', place: 'Glasgow', body: 'Left London for Glasgow, starting the next phase of CP-IS.' },
      backLondon: { title: 'Moved back to London', role: 'Relocation', dates: 'Oct 2024', place: 'London', body: 'Moved back to London in October 2024, and kept working at Tribal Worldwide.' },
      tribal: { title: 'Tribal Worldwide London', role: 'Senior Software Developer', dates: 'Jun 2024 – Present', place: 'London', body: "Since June 2024 I've been part of the team leading AI implementation, structuring new AI-enabled microservices: agent instructions, reusable skills and MCP integrations. I also build the APIs that import, archive and export Volkswagen's vehicle stock data. Spring Boot, MongoDB, ActiveMQ." },
    },
    recs: [
      { name: 'Romeu Ivolela Neto', role: 'Product Manager at UOL', quote: 'Samuel is a committed, serious and extremely responsible professional. Always strive for excellence in your work, improving the project with your technical talent and colleagues with your friendliness and ease of relationship.' },
      { name: 'Decio di Napoli', role: 'Architect at Estudio Arquitetural', quote: 'Samuel is the kind of professional whose knowledge and performance result in extreme quality. Reliable and very serious.' },
    ],
  },
  pt: {
    ui: {
      nav: { journey: 'Trajetória', stack: 'Stack', articles: 'Artigos', repos: 'Código', recs: 'Recomendações', contact: 'Contato' },
      controlAuto: 'Tour guiado', controlQuick: 'Automático', controlOptions: 'Opções', controlHide: 'Esconder a interface', more: 'Mais', controlPhoto: 'Salvar cartão-postal', controlSound: 'Sons da cidade', controlMusic: 'Música', music: 'Música: trilha original que acompanha a jornada', controlVoice: 'Anúncios das paradas', theme: 'Alternar entre dia e noite', auto: 'Tour guiado: para em cada parada da carreira por alguns segundos e segue', sound: 'Som: cidade, clima e trânsito', photo: 'Salvar um cartão-postal desta vista', progressEmpty: 'Comece pela primeira parada · passeio automático ≈ {quick} s', nextStop: 'Próxima parada', ticketSince: 'desde {year}', ticketStops: '{n} paradas', ticketStopOne: '{n} parada', voice: 'Voz: anunciar cada parada', speak: 'Chegando em {title}. Cuidado com o vão.', svcAll: 'Serviço normal em todas as linhas', speakTour: 'Chegando em {title}. {role}. {dates}. Cuidado com o vão.', speakChange: 'Baldeação aqui para {place}.', speakEnd: 'Esta é a parada final. Todos desembarcam, por favor.', dateTo: 'até', tabWaiting: '{route} · Esperando em {place}', speakStart: 'Segurem-se, por favor!', speakEndNight: 'Este N83 termina aqui. Último veículo da noite: todos desembarcam.', speakLang: 'Este veículo agora fala português.', speakRain: 'Atrasos por causa da chuva.', greetMorning: 'Bom dia.', greetAfternoon: 'Boa tarde.', greetEvening: 'Boa noite.', stopRequest: 'Pedir parada', speakCalling: 'Este é o {route}, com paradas em {a}, {b} e {c}.', quickProgress: 'Passeio automático: {count}/{total} paradas principais', reset: 'Recomeçar o percurso', resetConfirm: 'Apagar o progresso desta visita?', foundHint: { hide: 'Tecla H esconde o painel.', postcard: 'Salve um cartão-postal desta vista.' }, recap: { title: 'Bilhete de volta', stops: 'Paradas', cities: 'Cidades', tools: 'Ferramentas vistas', found: 'Achados', skipped: 'Pulou a viagem? As {total} paradas da carreira estão esperando.', route: 'Paradas da rota da carreira', visited: 'Visitada', notVisited: 'Não visitada' }, found: { hide: 'Achado: a cidade sem o painel.', postcard: 'Achado: um cartão-postal para o passaporte.' }, lang: 'Trocar idioma',
      zones: { br: 'Brasil', uk: 'Reino Unido' }, cities: { sp: 'São Paulo', ldn: 'Londres', gla: 'Glasgow' }, ongoing: 'hoje', arriving: 'Chegando em', quick: 'Passeio automático: uma viagem contínua pela rota inteira, sem paradas', hide: 'Esconder a interface e ver a cidade', hideShort: 'Esconder a interface', show: 'Mostrar a interface', passport: 'Passaporte', progress: '{count} de {total} paradas da carreira visitadas', finalStop: 'Fim da linha', finishComplete: 'Você visitou todas as {total} paradas da carreira. Obrigado pela viagem.', finishContinue: 'Você visitou {count} de {total} paradas da carreira. O percurso completo está em Trajetória.', credits: { link: 'Créditos e como foi feito', title: 'Créditos', intro: 'Modelos 3D de terceiros, usados sob suas licenças e convertidos, unidos e comprimidos para a web.', built: 'Como foi feito', items: ['HTML, CSS e módulos ES, compilados pelo Vite para hospedagem estática.', 'O Three.js desenha a cidade: prédios instanciados que ganham detalhe de perto e marcos autorais.', 'Testes automatizados rodam a cada push.', 'Os ônibus, prédios e marcos são trabalho original; as pessoas usam malhas-base CC0.'], close: 'Fechar' }, led: { welcomeBack: 'Bem-vindo de volta', notInService: 'Fora de serviço', warm: 'Motor aquecendo', allAboard: 'Todos a bordo', eta: '{place} · ~{min} min', gap: 'Atenção ao vão', rain: 'Atraso: chuva', end: 'Fim de linha', stop: 'Parada pedida', horn: 'Pi pi', final: 'Fim de linha. Obrigado pela viagem', count: 'Paradas {count}/{total}', found: 'Achado encontrado' }, clock: 'Agora em Londres', photoSaved: 'Cartão-postal salvo', ticket: { save: 'Salvar bilhete', saved: 'Bilhete salvo' },
      dev: {
        title: 'Motor da jornada', live: 'Ao vivo', close: 'Fechar a visão de desenvolvedor', open: 'Abrir a visão de desenvolvedor (D)',
        fps: 'FPS', frame: 'Quadro', calls: 'Draw calls', tris: 'Triângulos', renderer: 'Renderer', status: 'Status',
        state: { smooth: 'Fluido', steady: 'Estável', heavy: 'Pesado', idle: 'Em repouso' },
        graph: 'Quadros recentes', budget: 'Meta de 60 fps',
        rows: { streaming: 'Streaming da cidade', chunks: 'Chunks da cidade', detailed: 'Células detalhadas', lods: 'LODs dos marcos', shaders: 'Programas de shader', buffers: 'Geometrias · texturas na GPU', gpu: 'GPU', resolution: 'Tamanho do render', ready: 'Cidade pronta', settled: 'Tudo carregado' },
        building: 'Construindo', idle: 'Ocioso', chunksValue: '{near} perto · {total} no total',
        hint: 'Medido ao vivo neste aparelho. Aperte D para fechar.',
      }, loading: 'Esquentando o veículo…', intro: { owner: 'Samuel Catalano', ticket: 'Bilhete de viagem', ticketReturn: 'Bilhete de volta', validated: 'Validado {time}', boarded: 'Embarcado', routeLabel: 'Rota da carreira', ticketNumber: 'Bilhete nº 0083', passenger: 'Passageiro: você', stages: { vehicles: 'Pintando os ônibus…', landmarks: 'Erguendo os marcos…', npc: 'Colocando o povo na rua…', buildings: 'Erguendo os prédios…', vegetation: 'Plantando as árvores…', city: 'Montando o cenário…', facades: 'Dando acabamento às fachadas…' }, photo: 'Fotografando {city}…', touches: 'Últimos retoques…', tips: ['Aperte H para esconder o painel e ver a cidade.', 'Escolha Tour guiado e o ônibus anda sozinho.', 'O Passeio automático percorre a rota inteira, sem paradas.', 'Clique num ano da linha para ir direto até ele.', 'Cada parada tem um botão para salvar um cartão-postal da vista.'], ready: 'Todos a bordo', start: 'Começar a viagem', loadingBtn: 'Preparando sua viagem…', loadingProgress: 'Carregando {stage} · {percent}%', firstVisit: 'Primeira viagem', finishing: 'Preparando a partida…', loaded: 'Tudo pronto para partir.', greet: { morning: 'Bom dia', afternoon: 'Boa tarde', evening: 'Boa noite' }, eyebrow: 'A jornada de uma carreira', direct: 'Perfil profissional', skipCv: 'Pular para o CV / Ver Currículo', from: 'De', via: 'Via', to: 'Para', cv: 'CV', title: 'Toda carreira é uma jornada', sub: 'Engenheiro sênior de backend e plataforma, 17+ anos: de São Paulo ao Reino Unido.', hint: 'Role para baixo para avançar e para cima para voltar.', keyboardHint: 'Ou use {←} {→}', t_hint: 'Deslize para dirigir', skip: 'Pular', d1: 'São Paulo', d2: 'Londres', d3: 'Glasgow' }, scrollHint: { page: 'Página', pageAction: 'Role para mover o ônibus', panel: 'Painel', panelAction: 'Role para ler' }, navLabel: 'Seções', beforeLondon: 'Antes de Londres', present: 'Atual', skip: 'Pular para o conteúdo', footer: 'Projetado e construído por Samuel Catalano.',
      signpost: { saoPaulo: 'São Paulo', london: 'Londres', km: '9.480 km' },
      controlHowTo: 'Como usar este site',
      opening: {
        card: ['Toda carreira', 'é uma jornada'], ocean: 'Oceano Atlântico', skip: 'Pular abertura',
        map: {
          ireland: 'Irlanda', irishSea: 'Mar da Irlanda', scotland: 'Escócia', england: 'Inglaterra', northSea: 'Mar do Norte',
          dublin: 'Dublin', belfast: 'Belfast', edinburgh: 'Edimburgo', manchester: 'Manchester', cardiff: 'Cardiff', newcastle: 'Newcastle',
          canada: 'Canadá', unitedStates: 'Estados Unidos', brazil: 'Brasil', spain: 'Espanha', algeria: 'Argélia',
        },
      },
      onboarding: {
        boardTitle: 'Todos a bordo', boardBody: 'Escolha uma orientação breve ou vá direto para a cidade.', boardGroup: 'Guia do passageiro', guide: 'Mostre-me o caminho', guideDetail: '5 etapas · conheça os controles no seu ritmo.', explore: 'Explorar sozinho', exploreDetail: 'Pule o guia · escolha uma parada ou role livremente.', ridePreviewTitle: 'Opções de passeio', autoRide: 'Automático', autoRideDetail: '≈100 segundos · trajeto contínuo, sem paradas.', guidedRide: 'Tour guiado', guidedRideDetail: '≈1–2 minutos · para em cada etapa; avisos de voz podem aumentar o tempo.',
        brand: 'Guia do passageiro', region: 'Guia do passageiro da linha 83', step: 'Etapa {n} de {total}', next: 'Próxima', last: 'Concluir', back: 'Voltar', skip: 'Pular guia', gotIt: 'Entendi', closeTip: 'Dispensar dica', done: 'Pronto',
        steps: {
          move: { title: 'Vamos nos mover', body: 'Role para avançar e role de volta para voltar. As setas do teclado também funcionam.', cue: 'Role para baixo ou aperte →' },
          stops: { title: 'Cada parada conta uma história', body: 'Cada parada é um capítulo da minha carreira. Abra Journey para conhecer a primeira.' },
          time: { title: 'Viaje no tempo', body: 'Escolha um capítulo para ir direto a ele. O contador ao lado de Journey mostra as paradas que você já viu.' },
          ride: { title: 'Aproveite o passeio', body: 'Deixe o ônibus dirigir com um destes ou continue dirigindo você. Experimente um ou aperte Próxima.', modes: [['auto', 'Automático', 'um trajeto contínuo, sem paradas'], ['guided', 'Tour guiado', 'para em cada capítulo']] },
          city: { title: 'Aproveite a cidade', body: 'Aperte H para esconder a interface e ver a cidade. Aperte H ou Esc para trazê-la de volta.', bodyHidden: 'A cidade é sua. Aperte H, Esc ou este botão para trazer a interface de volta.' },
        },
        pass: { title: 'Linha 83 — Passe do passageiro', stamp: 'Pronto para explorar', line: 'Orientação concluída.', route: '{stops} paradas. Três cidades. Uma jornada de carreira.', tools: 'Opções reúne cartão-postal, sons da cidade e anúncios das paradas. Dia ou noite e idioma ficam ao lado.', cv: 'Baixar CV', go: 'Continuar minha viagem' },
        tips: { stopRequest: 'Aperte B para pedir a próxima parada.', postcard: 'Gostou da vista? Opções → Salvar cartão-postal guarda a imagem.', night: 'Prefere o ônibus da noite? Alterne dia e noite aqui.', weather: 'O clima é sorteado a cada visita. Chance de chuva: 25% em São Paulo, 45% em Londres, 70% em Glasgow.', lang: 'Este site também fala inglês.', stack: 'Escolha uma ferramenta para ver onde a usei.', writing: 'Os artigos abrem no Medium em uma nova aba.', code: 'Os repositórios abrem no GitHub em uma nova aba.', contact: 'Escolha um motivo e seu app de e-mail abre com um rascunho.' },
      },
    },
    sections: {
      hero: { title: 'Samuel Catalano', role: 'Engenheiro de Software Sênior', value: 'Engenheiro backend para sistemas que continuam funcionando depois do lançamento.', proof: 'Samuel é um profissional comprometido, sério e extremamente responsável.', tagline: 'Engenheiro de software nº 1 do mundo, segundo meus pais.', availability: 'Embarque aberto: conversas sobre backend e plataforma. Ainda tem lugar no andar de cima.', facts: [{ label: 'Experiência', value: '17+ anos construindo software' }, { label: 'Stack', value: 'Java · Spring Boot · Quarkus · SQL · NoSQL · AWS · AI' }, { label: 'Londres', value: 'Mudou em 2019 · Glasgow 2023\u2060–\u206024' }] },
      journey: { title: 'Trajetória', intro: 'Cada parada é um curso, um emprego ou uma mudança.' },
      stack: { title: 'Stack', intro: 'As ferramentas que uso quando um sistema precisa continuar funcionando depois do lançamento.', groups: { core: 'Base', messaging: 'Mensageria', cloud: 'Nuvem', data: 'Dados' } },
      articles: { title: 'Artigos', intro: 'Notas práticas de engenharia no Medium.', more: 'Todos os artigos', src: 'Medium' },
      repos: { title: 'Código', intro: 'Primeiro este site, depois dois repositórios.', more: 'Todos os repositórios', featured: {
        title: 'Este site', lead: 'Uma cidade 3D que percorre minha carreira enquanto você rola a página.',
        points: ['Three.js em módulos ES nativos: sem framework, em arquivos estáticos no GitHub Pages.', 'Os prédios são gerados a partir de dados dos lotes e agrupados; as células da cidade são preparadas num Web Worker e trocadas pela distância.', 'O texto é HTML puro e funciona sozinho, com suporte a movimento reduzido. Os testes rodam a cada push.'],
        source: 'Código no GitHub', dev: 'Visão de desenvolvedor (D)' }, descriptions: {
        'quarkus-fault-tolerance': 'Timeouts, retries, fallbacks e circuit breaker contra uma API propositalmente lenta.',
        'kerno-kotlin-challenge': 'Um consumidor Kafka em Kotlin e Quarkus que grava workloads no PostgreSQL.',
      } },
      recs: { title: 'Recomendações', intro: 'O que dizem pessoas que trabalharam comigo.' },
      contact: { title: 'Última parada: Wembley', intro: 'Sempre feliz em conversar sobre backend e plataforma.', summary: 'Da graduação em Ciência da Computação à engenharia backend e de plataforma sênior: mais de 17 anos construindo software.', email: 'E-mail', subject: 'Parada solicitada: vamos conversar', why: 'O que te traz aqui?', reasons: [{ label: 'Contratar um backend sênior', subject: 'Vaga: engenheiro backend sênior', body: 'Oi, Samuel,\n\nEstou contratando um engenheiro backend sênior e seu site chamou minha atenção. Podemos conversar?\n\nEmpresa:\nVaga ou link:\n' }, { label: 'Conselho sobre backend ou plataforma', subject: 'Pergunta sobre backend ou plataforma', body: 'Oi, Samuel,\n\nTenho uma pergunta sobre backend ou plataforma:\n\n' }, { label: 'Só dizer oi', subject: 'Um oi do veículo', body: 'Oi, Samuel,\n\nPassando só para dar um oi do veículo.\n' }], linkedin: 'LinkedIn', github: 'GitHub', cv: 'Baixar CV' },
    },
    stops: {
      puc: { title: 'PUC-SP', role: 'Bacharelado em Ciência da Computação', dates: '2003 – 2008', place: 'São Paulo', body: 'Ciência da Computação com especialização em desenvolvimento de software.' },
      arizona: { title: 'Arizona Premedia', role: 'Desenvolvedor Java Web', dates: 'mai 2011 – fev 2012', place: 'São Paulo', body: 'Construí o Arizona.Retail, que cria e diagrama tabloides para grandes varejistas e envia para a gráfica.' },
      insane: { title: 'Insane Games', role: 'Desenvolvedor Mobile', dates: 'mar 2012 – out 2013', place: 'São Paulo', body: 'Apps iOS e Android com Appcelerator Titanium, publicados e mantidos nas lojas.' },
      taqtile: { title: 'Taqtile', role: 'Engenheiro de Software Mobile', dates: 'jan 2014 – fev 2016', place: 'São Paulo', body: 'Time de operações para clientes dos EUA: correções, melhorias e novas funcionalidades em apps iOS e Android já publicados.' },
      mira: { title: 'Mira Educação', role: 'Engenheiro de Software', dates: 'jan 2017 – ago 2017', place: 'São Paulo', body: 'APIs para o time mobile de uma plataforma de educação pública. Meus primeiros microsserviços com Spring Boot.' },
      reclame: { title: 'Reclame AQUI', role: 'Engenheiro de Software', dates: 'dez 2017 – abr 2020', place: 'São Paulo', body: 'Backend da maior plataforma de reclamações de consumidores do Brasil: queixas públicas sem expor o consumidor, aviso às empresas e rankings automáticos. Java 11, Spring Boot, Keycloak.' },
      move: { title: 'Mudança para Londres', role: 'Mudança', dates: '2019', place: 'Londres', body: 'Deixei São Paulo rumo a Londres, começando o próximo capítulo da minha carreira.' },
      millimetric: { title: 'Millimetric.ai', role: 'Engenheiro Java Sênior', dates: 'abr 2020 – nov 2020', place: 'Londres', body: 'Plataforma que analisa métricas de negócio 24 horas por dia e aponta, em tempo real, quando, onde e por que algo foge do normal. Spring Boot, Cassandra.' },
      xdesign: { title: 'xDesign', role: 'Engenheiro de Software Java Sênior', dates: 'nov 2020 – mai 2021', place: 'Londres', body: 'Integrei o envio de documentos via Onfido ao cadastro da FanDuel nos EUA, com os dados extraídos cruzados com o formulário para verificar a identidade. AWS Lambda, SNS/SQS, Terraform.' },
      olm: { title: 'OLM Systems — Londres', role: 'Desenvolvedor de Software III', dates: 'jul 2021 – dez 2022', place: 'Londres', body: 'CP-IS: ajuda a saúde e a assistência social a proteger crianças vulneráveis, compartilhando informações com segurança. Construí as APIs em Quarkus, integradas a Kafka, Debezium, PostgreSQL e SFTP.' },
      glasgow: { title: 'OLM Systems — Glasgow', role: 'Desenvolvedor de Software III', dates: 'jan 2023 – fev 2024', place: 'Glasgow', body: 'Mudei para Glasgow em 2023 para a próxima fase do CP-IS e morei em Glasgow de 2023 até outubro de 2024, quando voltei para Londres. Quarkus, Kafka, Debezium.' },
      toGlasgow: { title: 'Mudança para Glasgow', role: 'Mudança', dates: '2023', place: 'Glasgow', body: 'Deixei Londres rumo a Glasgow, para a próxima fase do CP-IS.' },
      backLondon: { title: 'Volta para Londres', role: 'Mudança', dates: 'out 2024', place: 'Londres', body: 'Voltei para Londres em outubro de 2024 e continuei na Tribal Worldwide.' },
      tribal: { title: 'Tribal Worldwide London', role: 'Desenvolvedor de Software Sênior', dates: 'jun 2024 – atual', place: 'Londres', body: 'Desde junho de 2024, faço parte do time que lidera a implementação de IA, estruturando novos microsserviços: instruções para agentes, skills reutilizáveis e integrações MCP. Também construo as APIs que importam, arquivam e exportam o estoque de veículos da Volkswagen. Spring Boot, MongoDB, ActiveMQ.' },
    },
    recs: [
      { name: 'Romeu Ivolela Neto', role: 'Product Manager na UOL', quote: 'Samuel é um profissional comprometido, sério e extremamente responsável. Sempre busca a excelência em seu trabalho, melhorando o projeto com seu talento técnico e os colegas com sua simpatia e facilidade de relacionamento.' },
      { name: 'Decio di Napoli', role: 'Arquiteto no Estudio Arquitetural', quote: 'Samuel é o tipo de profissional cujo conhecimento e desempenho resultam em qualidade extrema. Confiável e muito sério.' },
    ],
  },
};

// Which journey stops mention each tool, derived from the English stop copy so it never drifts from the text. Tools the copy never names stay unlinked.
export const toolStops = Object.fromEntries(stack.map((tool) => {
  const re = new RegExp(`\\b${tool}\\b`, 'i');
  return [tool, stops.filter(st => st.section === 'journey' && re.test(`${i18n.en.stops[st.id].role} ${i18n.en.stops[st.id].body}`)).map(st => st.id)];
}));

// The ticket a tool shows in the stack: its first year and how many journey stops mention it; null when the copy never names it.
export const toolSpan = (tool) => {
  const ids = toolStops[tool] || [];
  return ids.length ? { since: Math.min(...ids.map(id => +stops.find(st => st.id === id).year)), count: ids.length } : null;
};
// city of a stop: drives the accent colour, the ticket stamp and the arrival banner
export const cityOf = (st) => (st.country === 'BR' ? 'sp' : st.id === 'glasgow' || st.id === 'toGlasgow' ? 'gla' : 'ldn');
// the quick tour: one stop per chapter of the career
export const QUICK = ['puc', 'mira', 'move', 'xdesign', 'toGlasgow', 'glasgow', 'backLondon', 'contact'];
