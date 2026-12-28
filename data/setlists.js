import { SONGS } from './originals.js';

// Running order from opener to closer. Stable song slugs survive catalog reordering.
const program = {
  // Glass Garden
  "atrium": ["palm-reader","coconut-telegraph-pole","porchlight-relay","yellow-bicycle-club","three-green-lights","kites-at-low-tide"],
  // Static Valley
  "lockout": ["flint-avenue","switchback-radio","cinderblock-shoes","blue-motel-sign","trestle-in-the-pines","kites-at-low-tide"],
  // Third Set
  "ribbon": ["the-last-umbrella","half-a-papaya","still-a-table-for-two","snow-in-the-arcade","counterfeit-moon","elevator-to-seven"],
  // Alder Ensemble
  "scoring": ["three-small-courtyards","ink-on-vellum","winding-the-clock","island-without-north","small-hours-fugato","raincoat-carousel"],
  // Long Distance
  "group-0": ["kites-at-low-tide","signal-box-no-6","westbound-mango","the-fan-is-still-turning","porchlight-relay","floating-point"],
  // The Relays
  "group-1": ["porchlight-relay","palm-reader","tin-roof-rain","kites-at-low-tide","yellow-bicycle-club","floating-point"],
  // Prism Quartet
  "group-2": ["floating-point","loose-change-jar","lime-on-the-rim","sparks-under-ice","porchlight-relay","kites-at-low-tide"],
  // Late Arrival
  "group-3": ["loose-change-jar","three-green-lights","market-at-four","porchlight-relay","palm-reader","yellow-bicycle-club"],
  // Cobalt
  "group-4": ["mirrors-at-exit-nine","folding-laser","red-dust-compass","sparks-under-ice","floating-point","copper-satellite"],
  // Switchyard
  "group-5": ["switchback-radio","loose-change-jar","folding-laser","flint-avenue","blue-motel-sign","floating-point"],
  // Ivy Room
  "group-6": ["signal-box-no-6","kites-at-low-tide","cinderblock-shoes","porchlight-relay","trestle-in-the-pines","switchback-radio"],
  // Copper Line
  "group-7": ["cinderblock-shoes","flint-avenue","rust-on-the-mailbox","kites-at-low-tide","westbound-mango","porchlight-relay"],
  // Sun Atlas
  "group-8": ["the-last-umbrella","nickel-arcade","letter-from-inverness","lime-on-the-rim","kites-at-low-tide","elevator-to-seven"],
  // Radio Grove
  "group-9": ["kites-at-low-tide","market-at-four","coconut-telegraph-pole","loose-change-jar","tin-roof-rain","porchlight-relay"],
  // South Wharf
  "group-10": ["nickel-arcade","cinderblock-shoes","the-fan-is-still-turning","one-more-crossing","rust-on-the-mailbox","switchback-radio"],
  // Bright Mile
  "group-11": ["folding-laser","palm-reader","yellow-bicycle-club","mirrors-at-exit-nine","loose-change-jar","copper-satellite"],
  // Slow Orbit
  "group-12": ["copper-satellite","mirrors-at-exit-nine","a-door-in-the-fog","folding-laser","porchlight-relay","floating-point"],
  // Ground Effect
  "group-13": ["blue-motel-sign","flint-avenue","loose-change-jar","switchback-radio","red-dust-compass","kites-at-low-tide"],
  // Two Wires
  "group-14": ["switchback-radio","cinderblock-shoes","one-more-crossing","flint-avenue","kites-at-low-tide","blue-motel-sign"],
  // Night Coach
  "group-15": ["snow-in-the-arcade","sidewalk-atlas","winding-the-clock","letter-from-inverness","half-a-papaya","raincoat-carousel"],
  // Five Corners
  "group-16": ["elevator-to-seven","lime-on-the-rim","snow-in-the-arcade","counterfeit-moon","nickel-arcade","the-last-umbrella"],
  // Porch Light
  "group-17": ["switchgrass-hollow","signal-box-no-6","the-crooked-stile","trestle-in-the-pines","borrowed-mule","county-line-whistle"],
  // Pocket Theory
  "group-18": ["three-green-lights","loose-change-jar","yellow-bicycle-club","red-dust-compass","palm-reader","market-at-four"],
  // Grid Shift
  "group-19": ["folding-laser","copper-satellite","sparks-under-ice","mirrors-at-exit-nine","red-dust-compass","floating-point"],
  // Space Between
  "group-20": ["one-more-crossing","rust-on-the-mailbox","cinderblock-shoes","velvet-toolbox","the-fan-is-still-turning","nickel-arcade"],
  // Low Tide
  "group-21": ["letter-from-inverness","paper-lantern-ferry","sidewalk-atlas","island-without-north","still-a-table-for-two","the-last-umbrella"],
  // Parade Route
  "group-22": ["brass-buttons-loose","nickel-arcade","parade-for-a-pigeon","market-at-four","pocketful-of-pecan-shells","elevator-to-seven"],
};
const titles = new Map(SONGS.map(s => [s.id,s]));
export const SETS = Object.fromEntries(Object.entries(program).map(([id,slugs]) =>
  [id,slugs.map(slug=>{
    if(!titles.has(slug)) throw Error('Missing song '+slug);
    return titles.get(slug);
  })]
));

// CC0-1.0. Pitch contours in D major pentatonic, one step per breathing phrase.
SETS.meadow=[
  ['First Light',[0,1,2,4,3,2,1,0],0],
  ['A Way Through Reeds',[2,3,4,3,5,4,2,1],2],
  ['Heron Crossing',[3,5,4,3,2,1,3,2],3],
  ['Long Grass',[4,3,1,0,1,2,3,1],4],
  ['Water Mirror',[1,2,4,5,4,2,3,1],3],
  ['The Quiet Bank',[2,1,0,3,2,0,1,0],0]
].map(([title,contour,root])=>({title,contour,root,id:title.toLowerCase().replaceAll(' ','-'),
  key:'D',mode:'major',style:'ballad',bpm:48}));

// CC0-1.0. The same form for the other landscapes: contours in the scale of the place.
const themes=(key,mode,bpm,songs)=>songs.map(([title,contour,root])=>({title,contour,root,
  id:title.toLowerCase().replace(/[^a-z]+/g,'-'),key,mode,style:'ballad',bpm}));
SETS.cove=themes('C','major',54,[
  ['Low Water',[0,1,3,4,4,3,1,0],0],
  ['Terns Turning',[2,4,5,6,5,4,3,1],2],
  ['What the Tide Left',[1,2,3,5,4,2,2,0],0],
  ['Bell Buoy',[4,3,4,5,6,4,3,2],1],
  ['Salt on the Strings',[2,3,5,4,5,3,1,1],2],
  ['Harbor Light, Far Off',[3,2,1,3,4,2,1,0],0]
]);
SETS.canyon=themes('A','minor',44,[
  ['Last Sun on the Rim',[4,3,2,1,3,2,1,0],0],
  ['The Wall Answers',[2,4,3,2,5,3,2,1],1],
  ['Dry Wash',[1,0,2,1,3,2,0,0],0],
  ['Ringtail',[3,5,4,2,4,3,1,2],2],
  ['Heat Leaving Stone',[5,4,3,3,2,1,2,0],1],
  ['Coals',[2,1,0,1,2,0,1,0],0]
]);
SETS.tarn=themes('E','major',42,[
  ['Black Ice',[2,2,1,3,4,3,2,1],0],
  ['Green Curtain',[4,5,6,5,4,3,4,2],2],
  ['Lamp in the Far Cabin',[1,2,3,2,4,2,1,0],0],
  ['Breath You Can See',[3,4,3,5,4,2,3,1],1],
  ['The Lake Settles',[5,3,4,2,3,1,2,0],2],
  ['Short Noon',[2,4,5,6,4,3,2,2],0]
]);
SETS.hollow=themes('D','minor',58,[
  ['Drip Line',[3,1,4,2,5,3,2,0],0],
  ['Under Bamboo',[1,2,4,3,2,4,3,1],1],
  ['Moss Steps',[0,2,1,3,2,4,1,0],0],
  ['Pond Rings',[4,3,5,4,3,2,4,2],2],
  ['Maple, Briefly',[5,4,2,3,5,4,2,1],1],
  ['After the Rain Stops',[2,3,1,2,0,1,2,0],0]
]);
