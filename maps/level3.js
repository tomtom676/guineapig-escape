// =====================================================================
//  LEVEL 3 – Strait of Gibraltar (from Spain over the sea to Morocco)
// ---------------------------------------------------------------------
//  Draw the map between the backticks ` `. One character = one tile.
//
//  Legend:    .  empty (a space works too)
//             #  ground / wall (left half = Spain, right half = Morocco)
//                a short bit of ground (1–3 tiles) alone in the sea = a buoy
//             -  ledge: roof tiles in Spain; in Morocco a market stall with
//                a striped awning (when the ground is 2–4 tiles below it),
//                otherwise a rug hung up to air
//             ^  on land: prickly pear cactus
//                in the row just above the bottom two rows: the SEA (deadly waves)
//             o  grain of wheat
//             *  this level's hidden outfit (pick it up, then finish the level)
//             E  on land: Barbary macaque (walks back and forth, touching its
//                side is deadly, but you can ride on top of it)
//                in the sea row (^^^E^^^): a little boat – ride it across!
//                Boats turn around at the shore, at rocks (#) in the sea and
//                when they bump into another boat – then hop over to that one.
//             L  cable car station. Two L's = one cable car: the red cabin rides
//                between them, stand on its roof. The L is where the roof is
//                when the cabin waits at that station (the lower L = bottom station).
//             J  dolphin (in the sea row): jumps out of the water now and then –
//                land on it and it bounces you up high
//             V  flying fish (in the sea row): leaps out of the waves – it's
//                harmless, the guinea pig can touch it.
//             F  seagull flying above (drops poo like the London pigeons –
//                watch its shadow)
//             P  player start
//             G  goal: the camels that take the guinea pig to the Sahara
//                (keep about 8 tiles free to the right of it for the caravan)
//
//  Rows don't have to be the same length. The player jumps about
//  3 tiles high and clears about 4 tiles across.
//  Settings for all the new things: GIB in js/gibraltar.js.
//
//  The third value is the look of the level: "gibraltar".
// =====================================================================
LEVEL("Strait of Gibraltar", `
......................................................................................................................................................
......................................................................................................................................................
......................................................................................................................................................
......................................................................................................................................................
........................L...o...oo......................F.............................................................................................
.....................o....########....................................o*..............................................................................
..........................########....................................o....................................---........................................
..........................##########..................................................................................................................
..........................##########....................................................................oo.....o.......oo.............................
............L.............############.................................................................----...----....----...........o................
..........................############.................o............................o................................................##...............
..P..o..o.......^...E.....############..^.o...o.................o.................................o................E..........o...^..##..o..G.........
################################################................##..........##..................######################################################
################################################^^^E^^^^^^^^E^^^##^^^^J^^^^^##^^E^^^^V^^^^^V^^^^######################################################
######################################################################################################################################################
######################################################################################################################################################
`, "gibraltar");
