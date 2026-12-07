// =====================================================================
//  LEVEL 2 – London Streets
// ---------------------------------------------------------------------
//  Draw the map between the backticks ` `. One character = one tile.
//
//  Legend:    .  empty (a space works too)
//             #  ground / wall
//             -  ledge (solid from below too, down arrow = drop down)
//             ^  hazard (iron railings with spikes)
//             o  grain of wheat
//             *  this level's hidden outfit (pick it up, then finish the level)
//             E  enemy: pigeon (walks back and forth, touching its side
//                is deadly, but you can ride on top of it)
//             F  pigeon flying up in the air (back and forth about 5 tiles
//                each way) – it drops poo when the guinea pig comes near;
//                watch the shadow on the ground and get out of the way!
//             Z  black taxi        X  red telephone box   W  double-decker bus
//             Y  wheelie bin       Q  red post box
//                (all solid – jump on top; draw each in the shape you want,
//                 e.g. a taxi 3 wide and 2 tall = two rows of ZZZ)
//             M  a side street going back between the houses, with a zebra
//                crossing 3 tiles wide (put the M in the row the guinea pig walks
//                in, in the middle of the crossing). Cars come out of the street
//                towards you – wait for a gap, then run across! You can jump
//                over a car, but now and then a red double-decker bus comes
//                too – that's far too tall, so wait until it has gone.
//             P  player start
//             A  the front door of the house from level 1 (only for looks –
//                the guinea pig has just come out through its cat flap)
//             R  the Euro Express train: its door is the goal. The train is
//                long, keep the platform around R free (about 16 tiles to
//                the left and to the end of the map on the right)
//             G  goal (signpost) – not used here, the train is the goal
//             K  key, D front door, S sofa, H chair, B bookcase,
//             T table, C cat tree, U suitcases (see README.txt)
//
//  Rows don't have to be the same length. The player jumps about
//  3 tiles high and clears about 4 tiles across.
//  An empty column in the bottom rows is a hole – fall in and it's over.
//
//  The third value is the look of the level: "city".
// =====================================================================
LEVEL("London Streets", `
....................................................................................................................
....................................................................................................................
....................................................................................................................
....................................................................................................................
....................................................................................................................
................................................F.........F.........................................................
....................................................................................................................
....................................................................................................................
....................................................................................................................
....................................................................................................................
............o.............................o.............o..o*.........................o.............................
...........ZZZZZ.....................XX.................ZZZZZ.......................ZZZZZ.....o........o...o........
..........ZZZZZZZ........o.........o.XXo...............ZZZZZZZ........o............ZZZZZZZ..........................
...AP...o.ZZZZZZZ.o........^^^...E.Y.XX..^^^.......o...ZZZZZZZ^^^^....M....oMo.....ZZZZZZZ.Q......^^...........R....
####################...#############################...########################...####################...###########
####################...#############################...########################...####################...###########
`, "city");
