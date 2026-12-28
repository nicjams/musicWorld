// SPDX-License-Identifier: CC0-1.0
// Music World songbook. Each row has its own changes and melody, one word per bar.
// Scale degrees 1–7, 8 = upper tonic, 9 a b c = ninth through twelfth, 0 = lower seventh.
// A dot is a rest. An underscore sustains. Each word subdivides one measure evenly.
export const SONGS = [];
function set(style, backing, rows) {
  for (const [title, key, mode, bpm, lead, changes, theme, form] of rows) {
    const id = title.toLowerCase().replace(/[^a-z0-9]+/g,'-');
    const instruments = [lead, ...backing.split(' ').filter(i=>i!==lead)];
    SONGS.push({id,title,style,key,mode,bpm,instruments,changes:changes.split(' '),theme:theme.split(' '),form});
  }
}
set('jam','rhodes guitar bass drums',[
  ['Kites at Low Tide','A','mixolydian',106,'guitar','I7 IV I7 bVII IV ii7 bVII I7','.35_6_53 4_68__65 .35_7_85 2___..32 18_65_43 2_46_8__ 987_5_42 3_21____','ABAB'],
  ['Porchlight Relay','D','dorian',96,'tenor','i7 i7 IV9 IV9 bVII IV9 i7 i7','1__35.45 7_53_2.. 4__68.98 6_42_1.. 7.27.257 68_9a_86 5__32103 1____...','AABA'],
  ['Floating Point','G','lydian',119,'violin','Imaj7 II iii7 II vi7 II V Imaj7','5.432_35 6_49_654 3579___8 6_42____ 3.612_35 4_69_864 5.75.432 1__5_8__','ABBA']
]);
set('rock','guitar hammond bass drums',[
  ['Flint Avenue','E','minor',128,'guitar','i bIII iv bVII i bVI iv i','1.1.35_1 3_3.57_3 4.4.68_6 7___52.. 1.1.35_8 a_98_6__ 4_65.432 1__1....','AABB'],
  ['Switchback Radio','B','mixolydian',146,'harmonica','I bVII IV I IV bVII v I','58__5.35 7_42_0.. 46__4.24 3_21____ 8.86_4.6 7.79_7.4 5__752_0 1___1_..','ABAB'],
  ['Blue Motel Sign','C','major',104,'guitar','vi IV I V ii vi V I','3___65_3 4_18_6__ 5358__53 2___..12 4___98_6 5_3a_9__ 875_2_70 1_______','ABBA']
]);
set('funk','clavinet bass drums percussion',[
  ['Palm Reader','A','dorian',98,'alto','i9 IV9 i9 i9 IV9 bVII i7 i9','....3.5__..7.5.. 6..4.2......4... ....3.5__..7.8.7 5__...3..1...1.. .46.8.64 7_..29.7 8.57.53. 1..1_...','AABA'],
  ['Loose Change Jar','E','mixolydian',112,'guitar','I9 I9 IV9 I9 bVII IV9 v7 I9','1.....3..5....7. ..5...3.1__....1 4.....6..8....9. ..8...6.5__..... 7.77..42 .6.68..4 .5.27_53 1_..1...','ABAB'],
  ['Three Green Lights','D','minor',89,'trumpet','i7 bVImaj7 iv7 i7 bIII bVII iv7 i7','5__55......3.1.. ..6....18__..6.5 4__44......2.1.. ..3.....5___.... 7.9.7_53 2..472.. 4.86_4.3 1___..1.','ABBA']
]);
set('swing','steinway upright drums',[
  ['The Last Umbrella','Bb','major',172,'tenor','Imaj7 vi7 ii7 V7 iii7 vi7 ii7 I6','.3579_87 6_31.356 48_65432 0_25__.. .579b_a9 8_65.368 9a86_420 1___..5.','AABA'],
  ['Counterfeit Moon','F','minor',148,'trumpet','i6 iv7 bVII7 bIIImaj7 bVImaj7 iiø V7 i6','53_12_35 6_86.432 0_242_47 5___..35 68_a9_86 4_21.246 5_975_42 31____..','ABAB'],
  ['Elevator to Seven','Eb','major',196,'clarinet','I6 iii7 IVmaj7 I6 vi7 II7 V7 I6','1356_531 3579_753 468a_864 5310_1.. .68a_cba 9_64.246 79_54207 8__5.3..','ABBA']
]);
set('ballad','steinway upright drums',[
  ['Letter from Inverness','Db','major',64,'flugelhorn','Imaj7 iii7 vi7 IVmaj7 ii7 V7 Imaj7 I6','..35____ 7__65_32 3___1_.. 6_____54 2_46____ 9__87_52 3___5_32 1_______','ABAB'],
  ['Still a Table for Two','G','minor',58,'tenor','i7 bIII iv7 V7 bVImaj7 iv7 V7 i','5___3_2_ 3__57___ 6_4___31 2_____.. 8___6_5_ 4__68___ 9_7__5_2 1_______','AABA'],
  ['Paper Lantern Ferry','A','major',72,'cello','IVmaj7 I6 ii7 iii7 vi7 IVmaj7 V7 Imaj7','4__3_1.. 5___23__ 6__5_2.. 7___35__ 8_9a__98 6__54_32 5___0_2_ 1_____..','ABBA']
]);
set('bossa','classical rhodes upright drums',[
  ['Lime on the Rim','D','major',132,'flute','Imaj7 vi7 ii9 V7 iii7 vi7 ii7 I6','.3_565_3 1__6.356 4_6.9_86 7___52.. .5_798_5 3__8.568 9_6.4_32 1_____..','ABAB'],
  ['Sidewalk Atlas','E','minor',116,'classical','i9 iv7 bVII7 bIIImaj7 bVImaj7 iiø V7 i6','3_59_8.5 6_48__.. 7_29_7.4 5_37__.. 68a__986 4_2.6_42 .75_42_0 1_______','AABA'],
  ['Half a Papaya','F','major',144,'alto','I6 IVmaj7 iii7 vi7 ii7 V7 IVmaj7 I6','5..3_235 6..4_346 7_9_5.73 6___31.. 4..6_894 5..7_9a7 8_6_4.62 3_1___..','ABBA']
]);
set('shuffle','guitar steinway bass drums',[
  ['Cinderblock Shoes','A','mixolydian',118,'harmonica','I7 IV7 I7 I7 IV7 IV7 I7 I7 V7 IV7 I7 I7','1.351.35 4__16_41 3.571.35 1___..35 4.684.68 6__48_64 5.875.35 3___..32 2.575.92 4_64.421 3.5_7_53 1___1...','ABC'],
  ['Nickel Arcade','C','major',136,'guitar','I6 I6 IV I vi ii7 V7 I6','.3356_53 1_13.5.. .4468_64 3_35.8.. a_86.356 9_64.246 5_70_250 1___3_1.','AABA'],
  ['One More Crossing','G','minor',102,'tenor','i7 iv7 i7 bIII iv7 bVI V7 i','5_31..15 6_42..46 5_31..13 7___5_.. 8_64..48 a_86..6a 9_75_2.0 1_______','ABAB']
]);
set('blues','hammond bass drums',[
  ['The Fan Is Still Turning','E','dorian',56,'guitar','i7 IV9 i7 i7 IV9 IV9 i7 i7 v7 IV9 i7 i7','..35__7___53 4_____.2_4__ 3__1_____... ...1_235_3__ ..46__8___64 6_____..54__ 3__5__1_____ ......7_8_7_ 5__2__7___52 4_____.6_4__ 35_3__2__0__ 1________...','ABC'],
  ['Rust on the Mailbox','Bb','mixolydian',68,'harmonica','I7 IV7 I7 I7 IV7 IV7 I7 I7 V7 IV7 I7 I7','5__5_3..1___ 6__6_4..1___ 3_____.5_7__ 5________... 8__8_6..4___ 6__4__..2___ 3_____.1_3__ 5________.35 7__9__7__5__ 6__8__6__4__ 5__3__21_0__ 1_____1.....','ABC'],
  ['Velvet Toolbox','C','minor',61,'tenor','i7 iv7 i7 i7 iv7 iv7 i7 bVImaj7 iiø V7 i7 i7','..13_5___3__ 4__6____4_2_ 3_____1_____ .......5_7__ 8__6_4___6__ 4__2____1_2_ 3_____5_____ ..68_a___8__ 6__4__2_____ 5__7__9__75_ 3__2____0_2_ 1___________','ABC']
]);
set('bluegrass','mandolin acoustic upright',[
  ['Switchgrass Hollow','G','major',152,'banjo','I IV I V I vi V I','13531535 46864864 53123565 27542750 13531568 a8653686 97542750 13531_..','AABB'],
  ['Borrowed Mule','D','mixolydian',136,'violin','I bVII IV I IV I bVII I','5_835653 42702472 14686421 3_521_.. 468a9864 35898753 42754270 13538___','ABAB'],
  ['The Crooked Stile','A','minor',144,'mandolin','i bIII iv i bVI bVII v i','15352353 75357975 46865424 31351_.. 8_68a865 7_579754 25754202 13531___','AABA']
]);
set('trance','virus prophet bass drums',[
  ['Mirrors at Exit Nine','F#','minor',138,'jp8000','i i bVI bVII i iv bVI i','1.58.58. 1.59.58. 6.8a.8a. 7.99.75. 1.58.58a 4.68.68b a98.68a9 8___5_3.','AABB'],
  ['Folding Laser','C','dorian',129,'prophet','i7 IV9 i7 bVII IV9 v7 bVII i7','.15.81.5 .46.94.6 .15.a1.5 .27.92.7 6_8_9_86 5_7_9_75 42.79.74 1___8___','ABAB'],
  ['Copper Satellite','E','major',142,'virus','I V vi IV ii IV V I','35853585 25752575 13631363 14641464 24689462 468a9864 579b9752 8_3_5_8_','ABBA']
]);
set('reggae','guitar hammond bass drums',[
  ['Coconut Telegraph Pole','G','major',78,'trumpet','I iii7 IV V vi IV V I','.3.5__31 .7.5__32 .4.6__48 7___..52 .6.8__65 .4.1__24 5.7.2_0. 1_____..','ABAB'],
  ['Tin Roof Rain','D','minor',70,'guitar','i bVII iv i bVI bVII iv i','..5_31.3 2__0..02 ..6_42.4 3__1.... ..8_a8.6 7__9..75 4_64.432 1___..1.','AABA'],
  ['Westbound Mango','A','mixolydian',86,'alto','I7 IV I7 bVII IV v7 IV I7','1_.3..57 6_.4..21 3_5_7.85 2___.... 4_.6..89 7_.5..27 6_4_2.42 3__21___','ABBA']
]);
set('afro','guitar bass drums percussion',[
  ['Yellow Bicycle Club','E','dorian',114,'tenor','i7 IV9 i7 IV9 bVII IV9 v7 i7','1..5.3.5 6.4..6.4 1..5.7.5 8.6..4.. 7..2.4.7 6.8..6.4 5..7.2.5 3.1..1..','ABAB'],
  ['Market at Four','C','mixolydian',124,'trumpet','I9 I9 bVII IV9 I9 v7 IV9 I9','.35.7.35 .57.8.57 .24.7.42 6_.46_.. .35.8.35 .57.9.75 .46.8.64 3_.51_..','AABA'],
  ['Red Dust Compass','B','minor',104,'guitar','i7 iv7 i7 bVII bVI bVII iv7 i7','15.3.155 46.1.466 15.7.135 27.4.272 68.a.688 79.5.797 48.6.421 35.1.1__','AABB']
]);
set('waltz','steinway upright drums',[
  ['Snow in the Arcade','Eb','major',128,'vibraphone','Imaj7 iii7 vi7 I7 IVmaj7 ii7 V7 I6','3_5_98 7__5_3 6_8_a9 8_____ 4_6_a9 8__6_4 5_7_20 1_____','AABA'],
  ['Winding the Clock','D','minor',108,'violin','i iv V7 i bVI iv V7 i','5_3123 4_6124 5_7297 5__3__ 8_6a86 4_8642 5_2072 1_____','ABAB'],
  ['Raincoat Carousel','Ab','major',156,'clarinet','I vi ii V iii IV V I','.13531 .36863 .24642 5_20__ .35795 .468a8 975420 1_5_8_','ABBA']
]);
set('chamber','viola cello steinway',[
  ['Three Small Courtyards','F','major',88,'flute','I vi iii IV ii vi V I','1_35_321 6___3_1_ 7_59_753 4_______ 2_46_432 8___6_3_ 5_97_520 1_______','ABBA'],
  ['Ink on Vellum','B','minor',74,'violin','i v bVI bIII iv i V7 i','5___3_12 7_5_2___ 6___4_31 3_5_7___ 8_46_864 5_13_531 2_57_920 1_____..','AABA'],
  ['Small Hours Fugato','C','dorian',116,'oboe','i7 IV9 bVII i7 IV9 v7 bVII i7','1352_431 4685_764 7249_752 3_1_5___ 6849_864 5798_752 4275_420 13578___','AABB']
]);
set('free','vibraphone cello percussion',[
  ['Island without North','C','lydian',61,'flute','Imaj7 II Imaj7 iii7 II vi7 II Imaj7','1_____.. ...4_9__ .73___.. 5______3 ...9_4.. 6___..18 .42__9_. 8_______','ABBA'],
  ['A Door in the Fog','F','minor',73,'tenor','i bII i iv bVI i v i','.5...31_ 6______4 ..8__3.. 4_..6_.. a.8...6_ 5____.13 ..2...7_ 1_______','ABAB'],
  ['Sparks under Ice','D','dorian',92,'vibraphone','i7 v7 IV9 i7 bVII v7 IV9 i7','1.9..35. ..72.... 6..84..2 3_____.. .27.9..4 5..27... 86..42.. 1...8___','AABA']
]);
set('second-line','trombone tuba drums percussion',[
  ['Brass Buttons Loose','Bb','major',104,'trumpet','I IV I V vi II7 V7 I6','3.35.653 4.46.864 5_31.35. 2_0_..12 6.68.a86 9.94.642 5_72.520 1__1....','AABB'],
  ['Parade for a Pigeon','F','mixolydian',118,'clarinet','I7 I7 IV7 I7 bVII IV7 v7 I7','.153.153 57_8.753 .486.486 53_1..35 .274.297 68_6.421 2752.750 1_3_5_1.','ABAB'],
  ['Pocketful of Pecan Shells','Eb','minor',94,'trombone','i7 bIII iv7 i7 bVI bVII V7 i7','1_35..15 7_53..37 4_68..46 5_31..13 6.8a_865 7.29_754 5_72.520 1_..1___','AABA']
]);
set('train','acoustic upright drums',[
  ['Signal Box No. 6','G','major',126,'harmonica','I I IV V I IV V I','13.513.5 6_53.1.. 46.846.8 7_52.0.. 13.513.8 6_48.6.. 75207542 1_1_1_..','AABB'],
  ['Trestle in the Pines','A','minor',114,'dobro','i bVII i v bVI iv v i','5_31.135 4_20.024 3_15.357 2___..52 6_38.68a 8_64.468 7_52.750 1_______','ABAB'],
  ['County Line Whistle','D','mixolydian',144,'violin','I IV bVII I IV I bVII I','8_535138 6_424146 7_424702 35131_.. 8_646148 a_53513a 97542750 13538_..','ABBA']
]);
