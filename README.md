# Guineapig Escape

**▶ Play online: <https://tomtom676.github.io/guineapig-escape/>**

## Contents

- [Running](#running)
- [Language (English / Čeština)](#language-english--čeština)
- [Choose your guinea pig](#choose-your-guinea-pig)
- [Map of the journey](#map-of-the-journey-playing-levels-again)
- [Accessories](#accessories)
- [Controls](#controls)
- [Pause and quitting](#pause-and-quitting)
- [Maps](#maps)
- [New level](#new-level)
- [Quick map testing](#quick-map-testing)
- [If a map doesn't load](#if-a-map-doesnt-load)
- [When the guinea pig comes to grief](#when-the-guinea-pig-comes-to-grief)
- [Sounds](#sounds)
- [Changing the physics](#changing-the-physics)
- [License](#license)

## Running

Double-click `index.html`. The game opens in your browser, nothing to install.
Press **Space** to start.

## Language (English / Čeština)

On the start screen, click **CZ** or **EN** in the top right corner (or press
**L** on the start screen or the map). The choice is saved; the first time,
the game is in Czech if the browser is set to Czech. All the Czech texts are
in `LANG_CS` in `js/lang.js` – edit them there.

## Choose your guinea pig

On the start screen there is a shop with guinea pigs to play as. Grains you
collect in finished levels go into your wallet (top right) and are saved in
the browser, so you can save up over several games.

| Key | Action |
|---|---|
| ← → | browse |
| Enter | buy (if you have enough grains) / select one you own (you can also click a card with the mouse) |
| Space | start the game with the selected guinea pig |

Three cards show at a time – ← → (or the ‹ › arrows) slide along.

There are no bonus grains: the grains lying in the levels are all there is –
**315 in all**, exactly enough to buy every guinea pig (longer level = more
grains). Each grain counts only once: the ones you've already brought home are
see-through when you play a level again. (If you add or remove grains in a
map, keep the total at 315.)

| Guinea pig | Price |
|---|---|
| Biscuit | free |
| Ginger | 10 |
| Chocolate | 15 |
| Snowball | 20 |
| Midnight | 25 |
| Panda | 30 |
| Smoky | 35 |
| Swirly | 45 |
| Vanilla | 60 – vanilla coloured with a white blaze, a bit bigger than the others |
| Golden Royal | 75 – the prettiest: gold fur, a crown and sparkles |

Chocolate, Midnight, Smoky and Vanilla are one-colour guinea pigs.
The guinea pigs and prices are in `SKINS` at the top of `js/shop.js`.

## Map of the journey (playing levels again)

Once you've finished the first level, **Space** on the start screen opens the
map of the way home to Peru. Every level you've reached is a stop:

| Key | Action |
|---|---|
| ← → | choose a stop (or click it with the mouse) |
| Space | play it (Enter or a second click works too) |
| Esc | back to the start screen |

Finished levels have a green tick and can be played again any time, e.g. to
collect grains you missed. The pause menu in a level (Esc) also takes you back
to the map, and so does Space after you win the whole game.

The route isn't shown all at once: on the map and on the start screen you
only see the part you've already travelled. After each level the next bit is
drawn as the guinea pig walks (or sails) to the next stop.

## Accessories

Every level has one accessory hidden in it, floating in a shining bubble
(a `*` in the map). Pick it up and finish the level and it's yours (die before
the end and it's back in its bubble). The game then takes you straight home
(the start screen) and shows it off – your guinea pig is already wearing it
(Enter in the accessory row takes it off). Space goes on to the map. After the
last level this happens when you press Space on the "You win!" screen.

The accessories:

1. Red Bow
2. Bowler Hat
3. Moroccan Fez
4. Desert Turban
5. Kente Scarf
6. Pirate Hat
7. Hawaiian Lei
8. Explorer Helmet
9. Peruvian Chullo

On the start screen press **↓** to get to the row of accessories, **← →** to
choose, **Enter** (or a click) to put it on / take it off, **↑** to go back to
the guinea pigs. Any guinea pig can wear it.
The accessories are drawn in `js/accessories.js`.

## Controls

| Key | Action |
|---|---|
| ← → / A D | move |
| Space / ↑ / W | jump (the longer you hold it, the higher) |
| ↓ / S | drop down through a platform |
| R | restart level |
| M | sound on/off |
| N | music on/off |
| H (or HELP button) | help card with all the controls and tips (the texts are in `HELP_SECTIONS` in `js/help.js`) |
| Esc / P / ❚❚ | pause menu (see below) |

## Pause and quitting

*(`js/pause.js`)*

In a level, **Esc** or **P** (or the ❚❚ button next to HELP) pauses the game:

> Resume · Restart level · Map of the journey · Start screen · Quit game

↑ ↓ choose, Enter or Space = OK, Esc = resume (or click with the mouse).

The **EXIT** button (next to ❚❚) leaves the level straight away: back to the
map of the journey, or to the start screen before you have the map.

On the start screen, **Esc** or the **QUIT** button (top right) asks
"Quit the game?". Your progress is always saved. The browser closes the tab if
it allows it; if not, a goodbye screen says you can close it now (any key or a
click there starts the game again).

## Maps

Maps are in the `maps/` folder (`level1.js`, `level2.js`, ...). Open them in
any text editor (Notepad, VS Code...). A map is drawn with characters between
backticks `` ` ``:

| Char | Meaning | Char | Meaning |
|---|---|---|---|
| `.` | empty (or space) | `o` | grain of wheat |
| `#` | ground / wall | `E` | robot vacuum (avoid it!) |
| `-` | platform | `P` | player start |
| `^` | spikes | `G` | goal (flag) |
| `K` | key | `D` | front door (goal = its cat flap) |
| `S` | sofa | `H` | chair |
| `B` | bookcase | `T` | table (stand on it like a platform) |
| `C` | cat tree platform (like a platform, with a post down to the floor; the highest one has a sleeping cat) | | |

**The cat:** touch it and it wakes up (meow!) and chases the guinea pig all the
way to the door. It jumps high (even up through table tops and cat tree
platforms), but runs slower than the guinea pig. It never steps on thumbtacks –
it stops at their edge, so thumbtacks keep you safe. If it catches you, the
level restarts and the cat is asleep again. Its speed and jump are in `CAT` at
the end of `js/enemy.js`.

**The robot vacuum `E`** can't be stopped: touching it from the side ends the
attempt, but the guinea pig can land on top and ride along. A vacuum written in
a row of thumbtacks (`^^^E^^^`) drives right over them, so it can carry the
guinea pig across a floor full of thumbtacks.

**Furniture:** draw it with its letter in the shape you want, e.g. a sofa
6 wide and 2 tall = two rows of `SSSSSS`. Sofa, chair and bookcase are solid,
the table top works like a platform and its legs reach the floor.

**Keys and doors:** if a level has a key `K`, its goal stays locked until the
guinea pig picks up the key. With a front door `D`, the key unlocks the cat
flap at the bottom of the door and the guinea pig escapes through it. The door
is big (about 4 tiles wide, 9 tall), so leave room around `D`.

The player jumps about **3 tiles** high and clears a gap of about **4 tiles**.

### Level look

An optional third value after the map sets the look of the level:

```js
LEVEL("Name", ` ... `, "house");  // indoors: wooden floor, shelves,
                                  // thumbtacks instead of spikes,
                                  // the guinea pig starts in its cage
LEVEL("Name", ` ... `);           // outdoors (default)
```

Looks: `"house"`, `"city"`, `"gibraltar"`, `"sahara"`, `"africa"`, `"ship"`,
`"cargo"`, `"harbour"`, `"jungle"`, `"andes"` (all in `js/themes.js`,
`"house"` in `js/game.js`). Extra letters for each look are described in
[New level](#new-level) below.

### Why `.js` and not `.txt`?

For security reasons, the browser won't let a page opened from disk read other
files. It is allowed to load a `.js` file, though, so the map is "wrapped" in
``LEVEL("Name", ` ... `);`` and otherwise it's plain text.

## New level

1. Copy e.g. `maps/level3.js` to `maps/level10.js` and edit the map.
2. Add this line to `index.html` (order of the lines = order of the levels):
   ```html
   <script src="maps/level10.js"></script>
   ```
3. Add a stop for it on the map of the journey: `WORLD_STOPS` at the top of
   `js/worldmap.js` (one line per level, in the same order).

If you put a level in the middle, also raise `"version"` in `js/shop.js`
(`loadSave()` then moves the finished levels on by one place), and add an
accessory for it at the same place in `ACCESSORIES` (`js/accessories.js`).

### Extra letters – city (level 2)

- **`M`** – a side street between the houses with a zebra crossing (3 tiles
  wide, the `M` goes in the middle, in the row the guinea pig walks in). Cars
  come out of the misty street far back, get bigger as they come and drive
  across the crossing towards you – hit while they cross = "Ouch!". Wait for a
  gap and run across. A car can be jumped over; now and then a red
  double-decker bus comes instead, and that one is too tall to jump – wait for
  it to pass. Settings: `TRAFFIC` in `js/traffic.js` (`BUS_CHANCE` = how often
  a bus).
- **`Z`** black taxi, **`X`** red telephone box, **`W`** red double-decker
  bus, **`Y`** wheelie bin, **`Q`** red post box – solid like the sofa, draw
  them in the shape you want. They look best like this: phone box 2×3, bin and
  post box 1×1, and the taxi 7 wide and 3 tall with the top row only over the
  middle (the cabin):
  ```
  .ZZZZZ.
  ZZZZZZZ
  ZZZZZZZ
  ```
  They're drawn in `js/street.js`.
- **`F`** – a pigeon flying high up: it drops poo when the guinea pig comes
  near (a shadow on the ground shows where it lands – a hit is "Ouch!").
  Settings are in `BIRDS` at the top of `js/birds.js`.
- **`A`** – the front door of the house from level 1 (only for looks).
- **`R`** – the Euro Express train – its door is the goal; the guinea pig hops
  in and the train drives off. Keep the platform around it free.

### Extra letters – Gibraltar (`"gibraltar"`, level 3)

The row of `^` just above the bottom two rows is the sea, and an `E` in it
(`^^^E^^^`) is a boat you can ride across.

- **`L`** cable car station (two `L`'s = one cable car)
- **`J`** dolphin that bounces you up
- **`V`** flying fish (harmless)
- **`F`** seagull

The goal (`G`) is a camel caravan. Full legend in `maps/level3.js`, settings:
`GIB` in `js/gibraltar.js`.

### Extra letters – Sahara (`"sahara"`, level 4)

Holes are quicksand (you sink slowly – jump out near the edge before it's too
late), `^` is a scorpion and `E` a fennec fox.

- **`V`** camel to ride
- **`J`** dung beetle with a ball to ride
- **`L`** crumbling sandstone
- **`I`** date palm with springy leaves
- **`~`** oasis water
- **`A`** mud-brick house wall

Sandstorms push you back now and then; the goal (`G`) is a minibus to Dakar.
Full legend in `maps/level4.js`, settings: `SAH` in `js/sahara.js`.

### Extra letters – Dakar harbour (`"africa"`, level 5)

- **`J`** pirogue rocking in the water
- **`L`** stops of the container route (a truck brings a container to the
  first `L`, cranes carry it on from `L` to `L`; you ride inside)
- **`V`** forklift (ride its roof, avoid the forks)
- **`M`** fish market stall
- **`O`** spot where waves splash over the quay
- **`R`** springy mooring rope

The goal (`G`) is a container the crane lifts onto a ship. Full legend in
`maps/level5.js`, settings: `DKR` in `js/dakar.js`.

### Extra letters – container ship (`"cargo"`, level 6)

`#` above the deck is stacked containers and holes are open cargo hatches.

- **`N`** walk-through container
- **`I`** frozen reefer (slippery roof)
- **`R`** barrel (rolls to and fro as the ship rocks)
- **`V`** fan (blows you up)
- **`F`** giant shark leaping over the ship
- **`O`** wave

The ship rocks gently all the time (you slide a little), and a storm and night
come as you go. The goal (`G`) is a net of bananas lifted ashore. Full legend
in `maps/level6.js`, settings: `CSH` in `js/cargoship.js`.

### Extra letters – Caribbean harbour town (`"harbour"`, level 7)

`#` above the ground is stacked fruit crates, `E` a crab, `^` sea urchins.

- **`K`** concrete quay
- **`N`** colourful wooden house
- **`A`** coconut palm (drops coconuts)
- **`M`** hammock (springy)
- **`R`** washing line (springy)
- **`D`** steel drum (bounces you and plays a note)
- **`J`** sea turtle (surfaces, dives)

It goes from dawn to morning; the goal (`G`) is a seaplane. Full legend in
`maps/level7.js`, settings: `CRB` in `js/caribbean.js`.

### Extra letters – Andes (`"andes"`, the last level, home in Peru, level 9)

`#` on the ground is green terraces and higher up Inca stone walls, `E` a
llama, `^` woolly cacti.

- **`A`** alpaca (soft and springy)
- **`Q`** rope bridge (a row of `Q`'s over a hole – it sags)
- **`R`** Inca temple door (boulders roll out to the left)
- **`F`** geyser (its water column carries you up)
- **`Z`** zip line (two `Z`'s: from the higher left one down to the right one)
- **`W`** condor route (a row of `W`'s – ride on its back across a chasm)

It's dawn above a sea of clouds; the goal (`G`) is home with the guinea pig
family – and fireworks. Full legend in `maps/level9.js`, settings: `AND` in
`js/andes.js`.

## Quick map testing

Drag a map file (`.js`, or even a plain `.txt` with just the map) into the game
window with your mouse. The map starts right away and repeats when you finish
it. Edit, save, drag it in again.

## If a map doesn't load

Most likely a backtick `` ` `` or a bracket is missing at the end of the file.
Press **F12** in the browser and check the **Console** tab for the error.

## When the guinea pig comes to grief

It depends on what happened (`js/deaths.js`):

- **water** – it splashes, flails and sinks
- **deep gorge** – it tumbles away into the dark
- **thorns and cacti** – "OUCH!", it jumps up and drops off the screen
- **an animal** – knocks it flying with stars
- **a car, vacuum or boulder** – squashes it flat
- **a dropping or fruit** – leaves it dizzy and covered in it
- **a coconut** – gives it a bump
- **the eel** – zaps it (X-ray, then sooty and frizzy)
- **a piranha or shark** – "CHOMP!"
- **quicksand** – just a paw waving

How long each takes: `DEATH_TIME` in `js/deaths.js`.

## Sounds

All sounds are made by the game itself (no sound files). **M** = sound on/off,
**N** = music on/off.

### Music

Every place has music typical for it (`js/music.js`): Greensleeves in the
house, London Bridge in London, the Habanera at Gibraltar, Arabic oud in the
Sahara, kora in Dakar, the shanty Drunken Sailor on the ship, calypso in the
Caribbean, carimbó in the Amazon and a huayno in the Andes.
`MUSIC.VOLUME` = loudness; each tune (notes, chords, tempo, instruments) is in
`STYLES` – you can write your own melody there.

### Ambient sounds

Every place has its own sounds around you (`js/ambient.js`), coming from the
left or the right, muffled when far away:

| Place | Sounds |
|---|---|
| house | clock, cuckoo clock, a dog outside, sparrows, a passing car |
| London | car horns, Big Ben, buses, bicycle bells, a siren, pigeons, people chatting |
| Gibraltar | gulls, ships' horns, waves, a buoy bell, macaques |
| Sahara | gusts of wind, larks, camels, ravens, caravan bells, flies |
| Dakar | gulls, ships' horns, the market, drums, cranes, a rooster |
| the ship | waves on the hull, creaking, chains, the ship's horn – thunder and howling wind in the storm |
| Caribbean | gulls, parrots, a steel band, ships' horns, a ship's bell |
| jungle | parrots, macaws, the screaming piha, toucans, howler monkeys, frogs, a woodpecker, cicadas |
| Andes | pan pipes, a hawk, wind, the church bell, llama bells |

Which sounds a place has and how often: `AMB_PLACES` at the bottom of
`js/ambient.js`. Louder / quieter: `AMBX.CALLS` (all of them), `AMB_LOUDER`
(one sound). The animals also make their noises when you're near them.

Other volumes: `SOUND` in `js/sound.js` and `SFX` in `js/sfx.js`
(`SFX.AMBIENCE = 0` turns all the background sounds off).

## Changing the physics

Speed, jump strength, gravity etc. are at the top of `js/player.js`.

## License

Copyright (C) 2026 Tomáš Průša

Guineapig Escape is free software under the
[GNU General Public License v3.0](LICENSE). You may play, change and share it,
but if you share a changed version, you must share its source code under the
same license. It comes with no warranty.
