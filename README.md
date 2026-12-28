# Music World

[Open Music World](https://nicjams.github.io/musicWorld/) and press **Play**. Choose a session under Band, click a player for a solo, or use You to sit in on computer keys or MIDI. Use Room to take the same band to another stage. The Music tab offers 19 improvisation protocols and a public-domain score shelf. Dropped files are parsed in the browser.

| Session | Ensemble | Space |
| --- | --- | --- |
| [Glass Garden](https://nicjams.github.io/musicWorld/#atrium) | Neo-soul | Tall windows and hillside greenery inspired by [FKJ’s home sessions](https://hypebeast.com/2020/9/fkj-ylang-ylang-ep-live-session-video-stream) |
| [Room 24](https://nicjams.github.io/musicWorld/#lockout) | Garage rock | A stage and drum riser based on [Secret Studios SF](https://www.secretstudios.com/by-the-hour) |
| [Ribbon Sound](https://nicjams.github.io/musicWorld/#ribbon) | Jazz | Close tracking room with tape and console |
| [Alder Hall](https://nicjams.github.io/musicWorld/#scoring) | Chamber | High ceilings, wood reflectors and stereo microphones |

The spaces are original interpretations. All performers are fictional. The improvisation engine plans a bar at a time using each player's traits, harmony and recent notes.

## Development

Serve this folder with `python3 -m http.server 8940 --bind 127.0.0.1` and open http://localhost:8940/. No build or API keys are required. WebGL and Web Audio are required. The first performance may download a 32 MB SoundFont. Use HTTPS or localhost for AudioWorklet and MIDI.

Run `npm test` with Node 22.12 or later. Visit tests/models.html and tests/guitar.html through the server for browser checks. The venue markup in venues/index.html supplies the room controls to the main page.

## Publication

Keep this repository independent. The [catalog](sheetMusic/catalog.json) lists the historical edition and Mutopia reference for each included CC0 transcription. Only reviewed MIDI files with a corresponding digest in tests/assets.json belong here. Check a new score's composition, edition, arrangement and transcription before adding it. Run the publication check against the staged tree before pushing to main.

Three.js and its addons include the [MIT notice](venues/vendor/three/LICENSE.txt). The [vendor](vendor/) directory contains GeneralUser GS, SpessaSynth, alphaTab and fflate with their license files. The SoundFont supplies instrument sounds. The 3D props and rooms are built in JavaScript.
