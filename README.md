# Möwenfunk / Seagull Radio

![The seagull stands on an island and aims a long leap for the letter O in SOS. Yellow bars below the posts show three dashes.](screenshot.png)

Learn Morse code by hopping a seagull across the sea. Tap for a short hop, hold for a long leap: the gaps between the posts are the code. Once you know a letter, its posts sink and you jump from memory. Plays in the browser on phone and desktop, in English and German.

Morsen lernen als Browserspiel: Eine Möwe hüpft über Pfähle im Meer. Kurz tippen ist ein kleiner Hüpfer, lang halten ein weiter Sprung, und die Abstände der Pfähle sind der Morsecode. Nach je zehn Wörtern lädt ein Hafen zum Aufhören ein.

## Run it

Plain JavaScript, no build, no dependencies. Open `index.html`, or serve the folder:

    python3 -m http.server 8000

Run the tests of the learning logic with Node.js:

    node --test

## Files

- `data.js`: codes, letter frequencies, memory aids and words per language
- `engine.js`: memory model, choice of words, save format (no DOM)
- `hop.js`: the game itself (drawing, hops, demonstration)
- `game.js`: saving, sound, input, menu with logbook
- `texts.js`: interface texts

Progress lives in the cookie `moewenfunk`, or in localStorage where cookies are blocked (for example on `file://`). Nothing leaves the browser.

Letter frequencies: [Wikipedia, Letter frequency](https://en.wikipedia.org/wiki/Letter_frequency)

## License

[MIT](LICENSE). The fonts Lilita One and Nunito in `fonts/` are under the SIL Open Font License, see the texts next to them.
