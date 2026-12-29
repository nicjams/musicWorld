# Music World

[Open Music World](https://nicjams.github.io/musicWorld/) and select a thumbnail to preview a mode. Click the large preview to begin.

- **Take a tour** walks through the four modes.
- **Watch a performance** starts Glass Garden with a projection driven by the band’s notes.
- **Learning studio** teaches a songbook theme one bar at a time. The metronome plays through the demonstration, the one-measure count-in and your turn. Each note is graded by pitch and onset timing at the selected speed. A clean take advances automatically. Otherwise the same bar repeats. On drums, use the labeled pads or click the kit directly.
- **Performance session** lets you choose an instrument, band and room. Play the on-screen keys, type the letters or connect a MIDI keyboard.
- **Recording session** layers up to six tracks in a 1, 2, 4 or 8 bar loop. Live order gives four count-in beats and one pass per track. Walk around with the arrow keys or touch joystick to select a nearby instrument. In the MIDI editor each column is a sixteenth note. Select a note to adjust its length or velocity. The browser stores one project locally. Export MIDI before replacing it or clearing browser data.

## Playing an instrument

Choose an instrument in **You** and turn on **Play with the band**. The instructions and starting octave change with the instrument. In **My instrument**, press a letter or tap and hold a label. Use Z and X to change octave and Shift for a stronger attack. The pitch strip stays together when controls are too close together or the instrument has no fixed pitches. Hide the labels with **Show keys on my instrument**. The sidebar and MIDI still work.

**My kit** gives drummers a separate overhead view. Click the 3D kit or its letters. A plays kick, S snare, D closed hi-hat and F open hi-hat. Congas and percussion have their own layout.

Under **You → Watching**, turn **Notes over the players** on or off. Click a musician’s roll to choose note names, a horizontal roll, a falling keyboard or LilyDrums lanes for percussion. Each musician and instrument remembers its own view.


Choose a session under Band, click a player for a solo, or use You to sit in on computer keys or MIDI. Use Room to take the same band to another stage. The Music tab offers 19 improvisation protocols and a public-domain score shelf. Dropped files are parsed in the browser.

## Ambient landscapes

Choose **Ambient landscapes** on the homepage and click a picture. The music starts at once. Each place has a resident quartet whose instruments, clothes, scale and way of playing come from the land around it.

| Place | Quartet | Instruments | How the landscape plays |
| --- | --- | --- | --- |
| [Willow Meadow](https://nicjams.github.io/musicWorld/#meadow) | Still August | Bamboo flute, wind harp, singing bowls, steel tongue drum | One breath to a phrase, and room for an answer. 48 bpm, D major pentatonic |
| [Tern Cove](https://nicjams.github.io/musicWorld/#cove) | Slack Tide | Shell horn, tide harp, sea-glass bells, driftwood marimba | Phrases climb the beach for four bars and slide back for four. The horn calls from the top of the wave. 54 bpm, C major pentatonic |
| [Ember Canyon](https://nicjams.github.io/musicWorld/#canyon) | Long Shadow | Canyon flute, slide guitar, singing stones, clay pots | A call, its echo from the near wall, a fainter one from the far wall, then quiet. 44 bpm, A minor pentatonic |
| [Aurora Tarn](https://nicjams.github.io/musicWorld/#tarn) | Blue Hour | Wordless voice, cello, glass harp, ice bells | Very long notes that overlap. The bells remember the tune three bars late. 42 bpm, E major pentatonic |
| [Fern Hollow](https://nicjams.github.io/musicWorld/#hollow) | Slow Rain | Reed, nylon guitar, bamboo chimes, copper rain drum | Single drops gather into a pattern and clear again. 58 bpm, D minor pentatonic |

Six CC0 themes cycle continuously in each place, each with a statement of 24 bars and a transition of 12. Segue requests wait for the next four-bar boundary. **Room → Time of day** moves the sun. After dusk the lanterns come on, with fireflies in the meadow and the hollow and an aurora over the tarn.

In **Room → Nature sounds**, mix eleven layers, among them surf, terns, a campfire, dripping leaves and singing lake ice. The browser synthesizes them live. Every landscape starts with a mix of its own and remembers your changes. The same mixer works in other venues during playback.

The land, plants, water and sky are drawn by `venues/js/wild.js`. A new place supplies its shape as a function and as GLSL, so grass can follow the visitor and water knows its depth. Its way of playing is a short function in `js/mind/places.js`, its sounds are rows in `js/sound/resonance.js`, and a venue, band and set list with the same id tie them together.

| Session | Ensemble | Space |
| --- | --- | --- |
| [Glass Garden](https://nicjams.github.io/musicWorld/#atrium) | Neo-soul | Glass on three sides, looking past a terrace and a pond to jungle cliffs and waterfalls, inspired by [FKJ’s home sessions](https://hypebeast.com/2020/9/fkj-ylang-ylang-ep-live-session-video-stream) |
| [Room 24](https://nicjams.github.io/musicWorld/#lockout) | Garage rock | A stage and drum riser based on [Secret Studios SF](https://www.secretstudios.com/by-the-hour) |
| [Ribbon Sound](https://nicjams.github.io/musicWorld/#ribbon) | Jazz | Close tracking room with tape and console |
| [Alder Hall](https://nicjams.github.io/musicWorld/#scoring) | Chamber | High ceilings, wood reflectors and stereo microphones |

The spaces are original interpretations. All performers are fictional. The improvisation engine plans a bar at a time using each player's traits, harmony and recent notes.

## Glass Garden lighting

In Glass Garden, use **Room → Glass Garden shaders** to compare the new lighting and materials with the original scene. The preference is saved in this browser. **House lights** fades the daylight, inside and out: at the low end the lanterns and fireflies come on. Reduced-motion mode freezes the dust and disables string vibration.

The view outside is a real landscape, so it shifts as you move: `venues/js/venues/hillside.js` makes the garden on its ledge and `gorge.js` the cliffs, waterfalls and mist across the valley. The door on the left stands open: walk out to the terrace, round the pond and up to the edge. Projections float on the glass instead of hanging on a cloth.

The GLSL additions in `js/glass/` extend the existing Three.js materials. The electric guitar, bass and fretless bass use screen-space strings driven by the fingering engine. The original materials and solid strings return when the switch is off or the band moves to another venue. The light shafts and window reflections are approximations. On slower devices, use adaptive detail or switch off the shaders.

## Playing along

Choose **Room → Browse** for 49 venue previews sorted into six groups. The current band travels with you, except between the ambient landscapes, where you meet the band that lives there. **Room → Detail** offers adaptive rendering or a higher fixed resolution within the pixel budget. Direct room and song links bypass the homepage.

Enable **You → Play with the band** to look toward the others over your instrument. Use **Follow the music** to return to spectator cameras, or **My instrument** to return to your seat. Choose a musician or the current lead under **Follow**. The guide displays a bar at a time with a moving cursor. Staff notation approximates durations from live events. Piano roll, note names and chords offer alternate views. The player you follow remains audible.

## Live sets

Under **Band**, choose a band and enable **Play the live set**. Pick an opener or press **Play** to start at the top. Each of the 27 songbook bands has a six-song set drawn from the 51 CC0 originals. Custom lineups use free jams.

The players trade solos and sometimes stretch a chorus. Between songs they improvise over a chord change, shift the tempo and preview the next melody. Press **Segue** or select a song during playback to cue a change at the next four-bar boundary. The last tune ends with a final chord.

Edit the running orders in `data/setlists.js`. Run `node tests/concert.mjs` to check every set and the manual cues.

## DJ & Electronic

Change a player's instrument in **Band** or pick your own in **You**. The vinyl rig plays synthesized scratches, Push plays FM plucks, the twin decks use detuned saws and the performance controller plays swelling chords. The acid sequencer covers bass and the drum machine maps percussion to GM notes and a second row starting at middle C. The decks perform generated notes and do not load records or Ableton projects.

Enable **Play with the band** to tap the on-screen keyboard or use the letter keys. Z and X change octaves. The keyboard also highlights incoming MIDI notes in range.

## Development

Serve this folder with `python3 -m http.server 8940 --bind 127.0.0.1` and open http://localhost:8940/. No build or API keys are required. WebGL and Web Audio are required. The first performance may download a 32 MB SoundFont. Use HTTPS or localhost for AudioWorklet and MIDI.

Run `npm test` with Node 22.12 or later. Visit tests/models.html, tests/electronic.html and tests/guitar.html through the server for browser checks. The venue markup in venues/index.html supplies the room controls to the main page.

## Publication

Keep this repository independent. The [catalog](sheetMusic/catalog.json) lists the historical edition and Mutopia reference for each included CC0 transcription. Only reviewed MIDI files with a corresponding digest in tests/assets.json belong here. Check a new score's composition, edition, arrangement and transcription before adding it. Run the publication check against the staged tree before pushing to main.

Three.js and its addons include the [MIT notice](venues/vendor/three/LICENSE.txt). The [vendor](vendor/) directory contains GeneralUser GS, SpessaSynth, alphaTab and fflate with their license files. The SoundFont supplies instrument sounds. The 3D props and rooms are built in JavaScript.

## Original songbook

Open **Music → Originals** to choose from three instrumentals in each of the 17 styles. Each chart has a written theme in four-bar sections, an improvised chorus, a return and an ending. Use **Next** to move through the collection. **Download MIDI** exports a reproducible multitrack performance. MIDI playback depends on the receiving instrument.

The 51 original compositions in [data/originals.js](data/originals.js) and their supplied MIDI arrangements are dedicated to the public domain under [CC0 1.0 Universal](https://creativecommons.org/publicdomain/zero/1.0/). This dedication applies only to the new music. Other assets and software retain their own terms.

| Style | Songs |
| --- | --- |
| Jam | [Kites at Low Tide](https://nicjams.github.io/musicWorld/?song=kites-at-low-tide) · [Porchlight Relay](https://nicjams.github.io/musicWorld/?song=porchlight-relay) · [Floating Point](https://nicjams.github.io/musicWorld/?song=floating-point) |
| Rock | [Flint Avenue](https://nicjams.github.io/musicWorld/?song=flint-avenue) · [Switchback Radio](https://nicjams.github.io/musicWorld/?song=switchback-radio) · [Blue Motel Sign](https://nicjams.github.io/musicWorld/?song=blue-motel-sign) |
| Funk | [Palm Reader](https://nicjams.github.io/musicWorld/?song=palm-reader) · [Loose Change Jar](https://nicjams.github.io/musicWorld/?song=loose-change-jar) · [Three Green Lights](https://nicjams.github.io/musicWorld/?song=three-green-lights) |
| Swing | [The Last Umbrella](https://nicjams.github.io/musicWorld/?song=the-last-umbrella) · [Counterfeit Moon](https://nicjams.github.io/musicWorld/?song=counterfeit-moon) · [Elevator to Seven](https://nicjams.github.io/musicWorld/?song=elevator-to-seven) |
| Ballad | [Letter from Inverness](https://nicjams.github.io/musicWorld/?song=letter-from-inverness) · [Still a Table for Two](https://nicjams.github.io/musicWorld/?song=still-a-table-for-two) · [Paper Lantern Ferry](https://nicjams.github.io/musicWorld/?song=paper-lantern-ferry) |
| Bossa nova | [Lime on the Rim](https://nicjams.github.io/musicWorld/?song=lime-on-the-rim) · [Sidewalk Atlas](https://nicjams.github.io/musicWorld/?song=sidewalk-atlas) · [Half a Papaya](https://nicjams.github.io/musicWorld/?song=half-a-papaya) |
| Shuffle | [Cinderblock Shoes](https://nicjams.github.io/musicWorld/?song=cinderblock-shoes) · [Nickel Arcade](https://nicjams.github.io/musicWorld/?song=nickel-arcade) · [One More Crossing](https://nicjams.github.io/musicWorld/?song=one-more-crossing) |
| Slow blues | [The Fan Is Still Turning](https://nicjams.github.io/musicWorld/?song=the-fan-is-still-turning) · [Rust on the Mailbox](https://nicjams.github.io/musicWorld/?song=rust-on-the-mailbox) · [Velvet Toolbox](https://nicjams.github.io/musicWorld/?song=velvet-toolbox) |
| Bluegrass | [Switchgrass Hollow](https://nicjams.github.io/musicWorld/?song=switchgrass-hollow) · [Borrowed Mule](https://nicjams.github.io/musicWorld/?song=borrowed-mule) · [The Crooked Stile](https://nicjams.github.io/musicWorld/?song=the-crooked-stile) |
| Trance fusion | [Mirrors at Exit Nine](https://nicjams.github.io/musicWorld/?song=mirrors-at-exit-nine) · [Folding Laser](https://nicjams.github.io/musicWorld/?song=folding-laser) · [Copper Satellite](https://nicjams.github.io/musicWorld/?song=copper-satellite) |
| Reggae | [Coconut Telegraph Pole](https://nicjams.github.io/musicWorld/?song=coconut-telegraph-pole) · [Tin Roof Rain](https://nicjams.github.io/musicWorld/?song=tin-roof-rain) · [Westbound Mango](https://nicjams.github.io/musicWorld/?song=westbound-mango) |
| Afrobeat | [Yellow Bicycle Club](https://nicjams.github.io/musicWorld/?song=yellow-bicycle-club) · [Market at Four](https://nicjams.github.io/musicWorld/?song=market-at-four) · [Red Dust Compass](https://nicjams.github.io/musicWorld/?song=red-dust-compass) |
| Waltz | [Snow in the Arcade](https://nicjams.github.io/musicWorld/?song=snow-in-the-arcade) · [Winding the Clock](https://nicjams.github.io/musicWorld/?song=winding-the-clock) · [Raincoat Carousel](https://nicjams.github.io/musicWorld/?song=raincoat-carousel) |
| Chamber | [Three Small Courtyards](https://nicjams.github.io/musicWorld/?song=three-small-courtyards) · [Ink on Vellum](https://nicjams.github.io/musicWorld/?song=ink-on-vellum) · [Small Hours Fugato](https://nicjams.github.io/musicWorld/?song=small-hours-fugato) |
| Free | [Island without North](https://nicjams.github.io/musicWorld/?song=island-without-north) · [A Door in the Fog](https://nicjams.github.io/musicWorld/?song=a-door-in-the-fog) · [Sparks under Ice](https://nicjams.github.io/musicWorld/?song=sparks-under-ice) |
| Second line | [Brass Buttons Loose](https://nicjams.github.io/musicWorld/?song=brass-buttons-loose) · [Parade for a Pigeon](https://nicjams.github.io/musicWorld/?song=parade-for-a-pigeon) · [Pocketful of Pecan Shells](https://nicjams.github.io/musicWorld/?song=pocketful-of-pecan-shells) |
| Train beat | [Signal Box No. 6](https://nicjams.github.io/musicWorld/?song=signal-box-no-6) · [Trestle in the Pines](https://nicjams.github.io/musicWorld/?song=trestle-in-the-pines) · [County Line Whistle](https://nicjams.github.io/musicWorld/?song=county-line-whistle) |
