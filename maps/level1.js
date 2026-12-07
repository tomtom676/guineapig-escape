// =====================================================================
//  LEVEL 1 – the guinea pig escapes from the house
// ---------------------------------------------------------------------
//  Draw the map between the backticks ` `. One character = one tile.
//
//  Legend:    .  empty (a space works too)
//             #  ground / wall
//             -  platform (solid from below too, down arrow = drop down)
//             ^  spikes
//             o  grain of wheat
//             *  this level's hidden outfit (pick it up, then finish the level)
//             E  robot vacuum (drives back and forth, can't be stopped –
//                touching its side is deadly, but you can ride on top of it;
//                put it in a row of ^ and it drives over the thumbtacks)
//             P  player start
//             G  goal (flag)
//             K  key (opens the door D)
//             D  front door – the goal is its cat flap, which opens with the key
//             S  sofa, H  chair, B  bookcase (solid furniture)
//             T  table (stand on it like a platform)
//             C  cat tree platform (like a platform; the highest one has a sleeping cat –
//                touch it and it wakes up and chases you to the door!)
//
//  Rows don't have to be the same length. Leave room at the top for jumping,
//  the player jumps about 3 tiles high and clears about 4 tiles across.
//
//  The optional third value is the look of the level: "house" or "outdoor".
//  In the house: # = wooden floor, - = wall shelf, ^ = thumbtacks,
//  and the guinea pig starts in its cage (around P).
// =====================================================================

LEVEL("Escape the House", `
########################################################################################################
........................................................................................................
........................................................................................................
........................................................................................................
........................................................................................................
................................K.......................................................................
.............................CCCC.......................................................................
..........................o.............................................................................
.......................CCCC...........................................................---...............
..................o.................................................................o...................
.................CCCC.................o.o*....BBB..........................o.....BBBB....o..............
............o.........................TTTTTT..BBB.............o...........TTTT...BBBB.......o...........
.........SSSSSS.....o.........................BBB.....o..........................BBBB....SSSSSS.........
..P....o.SSSSSS.........^^^........HH.........BBBo..^^HH^^^^^^E^^^^^^^HH....o.^^^BBBB....SSSSSS.....D...
########################################################################################################
########################################################################################################
`, "house");
