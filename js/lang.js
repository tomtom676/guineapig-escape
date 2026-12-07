'use strict';
// =====================================================================
//  lang.js – the game in English or Czech
//    On the start screen: the CZ | EN button in the top right corner
//    (or the L key) switches the language. The choice is saved; the
//    first time, the game picks Czech if the browser is set to Czech.
//  How it works: all texts in the game are written in English; tr() looks
//  them up in LANG_CS below and gives the Czech text when Czech is on.
//  {0}, {1} … in a text are filled in with numbers or names.
//  To change a translation, just edit the right-hand side below. A text
//  that isn't in the list stays in English.
//  (Signs in the levels – TAXI, CABLE CAR, EURO EXPRESS … – stay as they
//  are, like real signs in those places.)
// =====================================================================

const LANG_CS = {
  // ---- start screen and shop ----
  'GUINEAPIG ESCAPE': 'ÚTĚK MORČETE',
  'HELP': 'POMOC',
  'QUIT': 'KONEC',
  'ACCESSORIES': 'DOPLŇKY',
  'PLAYING': 'HRAJEŠ',
  'owned': 'tvoje',
  'No accessory': 'Bez doplňku',
  'Find it in level {0} ({1})!': 'Najdi ho v levelu {0} ({1})!',
  'Find it in level {0}!': 'Najdi ho v levelu {0}!',
  '{0} off': '{0} – sundáno',
  '{0} on!': '{0} – nasazeno!',
  '{0} selected!': 'Vybráno: {0}!',
  'You bought {0}!': 'Koupeno: {0}!',
  'Not enough grains – you need {0} more.': 'Málo zrní – potřebuješ ještě {0}.',
  'LONDON': 'LONDÝN',
  'home!': 'domov!',
  'Atlantic': 'Atlantik',
  'Caribbean': 'Karibik',
  'Amazon': 'Amazonie',
  'No maps found – check the maps/ folder and index.html': 'Žádné mapy – zkontroluj složku maps/ a index.html',
  // the guinea pigs
  'Biscuit': 'Sušenka', 'Ginger': 'Zrzek', 'Chocolate': 'Čokoláda', 'Snowball': 'Sněhulka', 'Midnight': 'Půlnoc',
  'Panda': 'Panda', 'Smoky': 'Kouřík', 'Swirly': 'Kudrnka', 'Vanilla': 'Vanilka', 'Golden Royal': 'Zlatý král',
  // the accessories
  'Red Bow': 'Červená mašle', 'Bowler Hat': 'Buřinka', 'Moroccan Fez': 'Marocký fez', 'Desert Turban': 'Pouštní turban',
  'Kente Scarf': 'Šátek kente', 'Pirate Hat': 'Pirátský klobouk', 'Hawaiian Lei': 'Havajský věnec',
  'Explorer Helmet': 'Cestovatelská helma', 'Peruvian Chullo': 'Peruánská čepice',
  // the levels
  'Escape the House': 'Útěk z domu', 'London Streets': 'Londýnské ulice', 'Strait of Gibraltar': 'Gibraltarský průliv',
  'The Sahara': 'Sahara', 'African Harbour': 'Africký přístav', 'Container Ship': 'Kontejnerová loď',
  'Caribbean Harbour': 'Karibský přístav', 'Amazon Jungle': 'Amazonská džungle', 'The Andes – Home': 'Andy – domov',
  // the world map drawn behind the start screen and the journey map
  'A T L A N T I C   O C E A N': 'A T L A N T S K Ý   O C E Á N',
  'P A C I F I C': 'T I C H Ý   O C E Á N',
  'SOUTH AMERICA': 'JIŽNÍ AMERIKA', 'NORTH AMERICA': 'SEVERNÍ AMERIKA', 'AFRICA': 'AFRIKA', 'EUROPE': 'EVROPA',
  'compass N': 'S',                                                  // north on the compass (S = sever)
  // ---- the new outfit shown off at home ----
  'NEW OUTFIT!': 'NOVÝ DOPLNĚK!',
  'It\'s on! (take it off in the accessory row: ENTER)': 'Máš ho na sobě! (sundáš ho v řadě doplňků: ENTER)',
  'press any key': 'stiskni libovolnou klávesu',
  // ---- the map of the journey ----
  'THE WAY HOME TO PERU': 'CESTA DOMŮ DO PERU',
  'HOME': 'DOMŮ',
  'Travelling to {0}…': 'Na cestě: {0}…',
  'Level {0}:  {1}': 'Level {0}:  {1}',
  '🎁 New accessory: {0} – put it on at HOME': '🎁 Nový doplněk: {0} – nasaď si ho na úvodní obrazovce',
  // ---- in a level ----
  'Level {0}/{1}: {2}': 'Level {0}/{1}: {2}',
  'TEST: {0}': 'TEST: {0}',
  'The cat flap is locked – find the key!': 'Kočičí dvířka jsou zamčená – najdi klíč!',
  'Locked – find the key!': 'Zamčeno – najdi klíč!',
  '🎁 {0}! Finish the level to keep it': '🎁 {0}! Dokonči level a bude tvůj',
  'EXIT': 'ODEJÍT',
  'OUCH!': 'AU!',
  'CHOMP!': 'CHRUP!',
  'Ouch!': 'Au!',
  'Try again…': 'Zkus to znovu…',
  'Level complete!': 'Level dokončen!',
  'Test map – restarting': 'Testovací mapa – znovu',
  'All aboard the Euro Express!': 'Nastupovat do Euro Expressu!',
  'You escaped through the cat flap!': 'Pryč kočičími dvířky!',
  '+{0} bonus grains': '+{0} zrní navíc',
  'Home at last! Welcome back to Peru!': 'Konečně doma! Vítej zpátky v Peru!',
  'Land ho! Welcome to the tropics!': 'Země na obzoru! Vítej v tropech!',
  'Stowed away on the ship!': 'Schovaný na lodi!',
  'Off to the Sahara by camel!': 'Na velbloudovi na Saharu!',
  'Next stop: the Amazon!': 'Další zastávka: Amazonie!',
  'Next stop: Dakar!': 'Další zastávka: Dakar!',
  'WELCOME HOME!': 'VÍTEJ DOMA!',
  'You win!': 'Vítězství!',
  'Grains: {0}   Deaths: {1}': 'Zrní: {0}   Smrti: {1}',
  '🎁 New accessory: {0}!': '🎁 Nový doplněk: {0}!',
  // ---- pause, quitting ----
  'Paused': 'Pauza',
  'Quit the game?': 'Ukončit hru?',
  'Your progress is saved.': 'Postup je uložený.',
  'Resume': 'Pokračovat',
  'Restart level': 'Začít level znovu',
  'Map of the journey': 'Mapa cesty',
  'Start screen': 'Úvodní obrazovka',
  'Quit game': 'Ukončit hru',
  'Quit': 'Ukončit',
  'Cancel': 'Zrušit',
  '↑ ↓ choose   ·   ENTER ok   ·   ESC back': '↑ ↓ vybrat   ·   ENTER ok   ·   ESC zpět',
  'Thanks for playing!': 'Díky za hraní!',
  'Your progress is saved – you can close this tab now.': 'Postup je uložený – teď můžeš kartu zavřít.',
  'Press any key or click to play again': 'Stiskni klávesu nebo klikni a hraj znovu',
  // ---- the help card ----
  'HOW TO PLAY': 'JAK HRÁT',
  'click anywhere or press H to close': 'zavřeš kliknutím nebo klávesou H',
  'START SCREEN': 'ÚVODNÍ OBRAZOVKA',
  'choose a guinea pig / accessory': 'vyber morče / doplněk',
  'guinea pigs  ↔  accessories': 'morčata  ↔  doplňky',
  'ENTER / click': 'ENTER / klik',
  'buy, play as it, put it on': 'koupit, hrát za něj, nasadit',
  'SPACE': 'MEZERNÍK',
  'start the game': 'spustit hru',
  'ESC / QUIT': 'ESC / KONEC',
  'quit the game': 'ukončit hru',
  'switch language': 'přepnout jazyk',
  'MAP OF THE JOURNEY': 'MAPA CESTY',
  '← → / click': '← → / klik',
  'choose a level': 'vyber level',
  'SPACE / ENTER': 'MEZERNÍK / ENTER',
  'play it (again)': 'hrát (znovu)',
  'skip the trip to the next stop': 'přeskočit cestu na další zastávku',
  'ESC / HOME': 'ESC / DOMŮ',
  'back to the start screen': 'zpět na úvodní obrazovku',
  'IN A LEVEL': 'V LEVELU',
  '← →  or  A D': '← →  nebo  A D',
  'move': 'chůze',
  'SPACE / ↑ / W': 'MEZERNÍK / ↑ / W',
  'jump – hold it to jump higher': 'skok – čím déle držíš, tím výš',
  'drop down through a platform': 'seskočit z plošiny dolů',
  'restart the level': 'začít level znovu',
  'sound on / off': 'zvuk zapnout / vypnout',
  'music on / off': 'hudba zapnout / vypnout',
  'pause: resume, restart, map, quit': 'pauza (pokračovat, znovu, mapa…)',
  'EXIT button': 'tlačítko ODEJÍT',
  'leave the level (back to the map)': 'odejít z levelu (zpět na mapu)',
  'TIPS': 'TIPY',
  'grains buy guinea pigs – 315 in all, each counts once': 'za zrní koupíš morčata – je ho 315, každé platí jednou',
  'a locked door needs the key first': 'zamčené dveře otevře jen klíč',
  'avoid the vacuum\'s sides – ride on top!': 'vysavači se vyhni z boku – svez se na něm!',
  'the cat chases you – thumbtacks stop it': 'kočka tě honí – zastaví ji připínáčky',
  'finished levels can be played again': 'dokončené levely můžeš hrát znovu',
  'find the outfit hidden in every level': 'v každém levelu je schovaný doplněk',
};

// which language is on: 'cs' or 'en' (the first time: Czech if the browser is Czech or Slovak)
function lang() {
  if (save.lang !== 'cs' && save.lang !== 'en') save.lang = /^(cs|sk)/i.test(navigator.language || '') ? 'cs' : 'en';
  return save.lang;
}
// the text in the language that's on; {0}, {1} … are filled in with the extra values
function tr(s, ...args) {
  let r = lang() === 'cs' && Object.prototype.hasOwnProperty.call(LANG_CS, s) ? LANG_CS[s] : s;
  if (args.length) r = r.replace(/\{(\d)\}/g, (m, i) => (args[i] !== undefined ? args[i] : m));
  return r;
}
function setLang(l) {
  if (l === lang()) return;
  save.lang = l; writeSave();
  titleMapCanvas = null;                                             // the map behind the start screen has words on it: draw it again
  if (typeof playShopTick === 'function') playShopTick();
}

// ---------------------------------------------------------------------
//  The CZ | EN button on the start screen (left of QUIT), and the L key
// ---------------------------------------------------------------------
function langButton() {
  if (game.state !== 'title' || game.showcase) return null;
  return { x: VIEW_W - 124 - 8 - 92, y: 22, w: 92, h: 32 };
}
addEventListener('keydown', e => {
  if (e.code !== 'KeyL' || e.repeat) return;
  if (game.state === 'title' || game.state === 'map') setLang(lang() === 'cs' ? 'en' : 'cs');
});
addEventListener('click', e => {
  if (e.target.id !== 'game') return;
  if ((typeof help !== 'undefined' && help.open) || (typeof pause !== 'undefined' && pause.open)) return;
  const b = langButton();
  if (!b) return;
  const r = e.target.getBoundingClientRect();
  const mx = (e.clientX - r.left) * VIEW_W / r.width, my = (e.clientY - r.top) * VIEW_H / r.height;
  if (mx < b.x || mx > b.x + b.w || my < b.y || my > b.y + b.h) return;
  setLang(mx < b.x + b.w / 2 ? 'cs' : 'en');                         // left half = CZ, right half = EN
  e.stopPropagation();
}, true);
function drawLangButton() {
  const b = langButton();
  if (!b || (typeof help !== 'undefined' && help.open) || (typeof pause !== 'undefined' && pause.open)) return;
  hudPill(b.x, b.y, b.w, b.h);
  const half = b.w / 2;
  ['cs', 'en'].forEach((l, i) => {
    const on = lang() === l, x = b.x + 4 + i * (half - 4);
    if (on) { ctx.fillStyle = '#ffe066'; fillRound(x, b.y + 4, half - 4, b.h - 8, (b.h - 8) / 2); }
    text(l === 'cs' ? 'CZ' : 'EN', x + (half - 4) / 2, b.y + b.h / 2 + 1, 15, 'center', on ? '#2b2f3f' : '#cbd5e1');
  });
}
