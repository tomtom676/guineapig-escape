// =====================================================================
//  LEVEL 4 – The Sahara (across the desert from Morocco to Senegal)
// ---------------------------------------------------------------------
//  Draw the map between the backticks ` `. One character = one tile.
//
//  Legend:    .  empty (a space works too)
//             #  sand (build dunes by stacking it; sand hanging over
//                empty space is drawn as sandstone rock)
//             -  nomad tent roof (solid from below too, down arrow = drop down)
//             ^  scorpion (deadly)
//             o  grain of wheat
//             *  this level's hidden outfit (pick it up, then finish the level)
//             E  fennec fox (walks back and forth, touching its side
//                is deadly, but you can ride on top of it)
//             V  camel: walks back and forth – jump on its back and ride it
//                (e.g. over scorpions). Friendly – bumping into it is fine.
//                It turns around at walls (#), so put a dune at each end.
//             J  dung beetle pushing a ball – ride on the ball! It turns at
//                walls and before quicksand.
//             L  crumbly sand bridge: falls away soon after you step on it
//                (grows back after a while) – keep running! Looks best
//                spanning a gap between two dunes of the same height.
//             I  date palm (the I is where the trunk stands): its leaves
//                2 tiles above the I are springy and bounce you up high
//             ~  oasis water (shallow, you can walk through it)
//             A  mud-brick wall of a desert town house (solid, like #)
//             P  player start (the guinea pig arrives on a camel)
//             G  goal: the minibus to Dakar (keep about 7 tiles free to the
//                right of it for the bus)
//
//  Now and then a sandstorm blows from the right and pushes the guinea pig
//  back – hide behind a wall, under a tent or palm, or ride the camel.
//  The sky turns into a sunset as you go.
//
//  Rows don't have to be the same length. The player jumps about
//  3 tiles high and clears about 4 tiles across.
//  An empty column in the bottom rows is quicksand: fall in and the guinea
//  pig slowly sinks – close to the edge it can still jump out (quick!).
//  Settings for all the new things: SAH in js/sahara.js.
//
//  The third value is the look of the level: "sahara".
// =====================================================================
LEVEL("The Sahara", `
............................................................................................................................................................................
............................................................................................................................................................................
............................................................................................................................................................................
............................................................................................................................................................................
............................................................................................................................................................................
............................................................................................................................................................................
..............................................................o*............................................................................................................
..............................................................o.............................................................................................................
..................................................................................................................oo........................................................
..................................................................o..............................................AAAA..o....................................................
.............................o..o...............o..o........................................o............o.......AAAA.----.........................o........................
.....................o..............o.......##LLLLLLLL##................................................AAA......AAAA......AAA...........o.........##.......................
................o...###............###.....###........###...........................##............##....AAA..AA..AAAA......AAA..AA................###.......................
........P....o.....####..V.^^^^^^..###.....###........###o....I.............E.......##.J.^^^^^^^..##....AAA..AA.oAAAA......AAA.oAA............^^..###......o...G............
##############################################........##########~~~~~###################################################################...############..###################
##############################################........##################################################################################...############..###################
`, "sahara");
