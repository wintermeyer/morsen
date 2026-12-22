// Sprachdaten: Morsecode, Buchstabenhäufigkeit, Merkhilfen, Schiffe, Wörter.
(function (root) {
  const CODE = {
    A: '.-', B: '-...', C: '-.-.', D: '-..', E: '.', F: '..-.', G: '--.', H: '....', I: '..',
    J: '.---', K: '-.-', L: '.-..', M: '--', N: '-.', O: '---', P: '.--.', Q: '--.-', R: '.-.',
    S: '...', T: '-', U: '..-', V: '...-', W: '.--', X: '-..-', Y: '-.--', Z: '--..',
    'Ä': '.-.-', 'Ö': '---.', 'Ü': '..--', 'ß': '...--..',
    1: '.----', 2: '..---', 3: '...--', 4: '....-', 5: '.....',
    6: '-....', 7: '--...', 8: '---..', 9: '----.', 0: '-----',
  };

  // Prozent aller Buchstaben. Quelle: en.wikipedia.org/wiki/Letter_frequency
  // (Deutsch dort nach Beutelspacher, Kryptologie, 2005).
  const FREQ = {
    de: {
      A: 6.516, B: 1.886, C: 2.732, D: 5.076, E: 16.396, F: 1.656, G: 3.009, H: 4.577, I: 6.55,
      J: 0.268, K: 1.417, L: 3.437, M: 2.534, N: 9.776, O: 2.594, P: 0.67, Q: 0.018, R: 7.003,
      S: 7.27, T: 6.154, U: 4.166, V: 0.846, W: 1.921, X: 0.034, Y: 0.039, Z: 1.134,
      'Ä': 0.578, 'Ö': 0.443, 'Ü': 0.995, 'ß': 0.307,
    },
    en: {
      A: 8.167, B: 1.492, C: 2.782, D: 4.253, E: 12.702, F: 2.228, G: 2.015, H: 6.094, I: 6.966,
      J: 0.153, K: 0.772, L: 4.025, M: 2.406, N: 6.749, O: 7.507, P: 1.929, Q: 0.095, R: 5.987,
      S: 6.327, T: 9.056, U: 2.758, V: 0.978, W: 2.36, X: 0.15, Y: 1.974, Z: 0.074,
    },
  };

  // Silben mit | getrennt, eine Silbe je Signal.
  // Deutsch: Silbe mit O oder Ö = lang. Englisch: betonte Silbe (groß) = lang.
  const HINT = {
    de: {
      A: 'A|tom', B: 'Boh|nen|sup|pe', C: 'Co|ca|Co|la', D: 'Do|sen|fisch', E: 'Ei',
      F: 'Feu|er|dros|sel', G: 'Gold|pro|be', H: 'Hüh|ner|ei|er', I: 'I|gel',
      J: 'Jet|mo|tor|boot', K: 'Klos|ter|hof', L: 'Li|mo|na|de', M: 'Mo|tor', N: 'Nord|licht',
      O: 'Obst|kom|pott', P: 'Per|Mo|tor|rad', Q: 'Quoll|knob|lauch|brot', R: 'Re|vol|ver',
      S: 'See|gur|ke', T: 'Ton', U: 'U|ni|form', V: 'Ven|ti|la|tor', W: 'Wind|mo|tor',
      X: 'Xo|xi|xe|xo', Y: 'Yo|ga|po|po', Z: 'Zoo|kon|zer|te', 'Ä': 'Ätz|mons|ter|rock',
      'Ö': 'Ö|ko|mo|de', 'Ü': 'Ü|ber|mo|tor', 'ß': 'Spaß|ge|rät|Mo|tor|i|gel',
    },
    en: {
      A: 'a|PART', B: 'BEAU|ti|ful|ly', C: 'CO|ca|CO|la', D: 'DOG|did|it', E: 'eh',
      F: 'fit|a|FAN|in', G: 'GOOD|GRA|vy', H: 'hip|pi|ty|hop', I: 'i|bis', J: 'a|JUM|BO|JET',
      K: 'KANG|a|ROO', L: 'li|NO|le|um', M: 'MMM|MMM', N: 'NOO|dle', O: 'OLD|OAK|OAR',
      P: 'a|POO|PY|smell', Q: 'GOD|SAVE|the|QUEEN', R: 'ro|TA|tion', S: 'snick|er|snack',
      T: 'TEA', U: 'un|der|WEAR', V: 'vic|to|ry|VEE', W: 'a|WHOLE|WHALE', X: 'X|marks|the|SPOT',
      Y: 'YEL|low|YO|YO', Z: 'ZINC|ZOO|keep|er',
    },
  };

  const WORDS = {
    de: ('SOS so esse neon nonne seen sonnen es see ost osten ostsee sonne tonne ton note noten oase essen rot sorte sterne an na as see saat satt nass tanne ansage sense ei in es er im nie sie sein eis nein eine reise riese niere insel tee nest rest ast tasse tante ratte tier ' +
      'stein seite saite nase rasen sirene ernte anis arsen satire rein seinen sinn irre renn rad rade ader erde ende ' +
      'sand hand hund hase nadel hai haar hut heute stunde huhn schiff schule stadt land lied leise leiter lustig licht ' +
      'nacht dach ich nicht acht tuch buch rauch auge regen gans geist igel tango mond motor sonne hose rose dose tomate ' +
      'gold tor oma opa boot brot butter biber bier bad wal wind wasser wolke welle wetter fisch feuer fest frosch flasche ' +
      'gabel gurke hafen kaffee kuchen katze kapitän käse kamel karte kino keks koffer leuchtturm matrose möwe morse ' +
      'muschel papagei pirat pinguin pizza pudel pfanne quark qualle quatsch reh ruder rum sahne salat schatz seehund ' +
      'segel sturm strand socke suppe tanz taxi hexe axt torte turm uhr ufer vogel vater vulkan wurst zahn zebra ziege zug ' +
      'zwiebel yoga yak jacke jaguar joghurt jubel müll tür grün fünf übung bär säge mädchen löffel öl öse löwe könig ' +
      'straße fuß spaß groß süß weiß gruß anker').split(' '),
    en: ('SOS so seen none neon sense nonsense see toe toes toss set one ones nose noon soon too toe tie tea eat oat ate at an ant net ten neat it tie tin nine tiny note one tone ton not into onion ion nation station ' +
      'sea sit set seat nest nose stone toast sun son tent test stain satin rain train rat rose art star store sir ' +
      'short shirt shore ship hat hot horse heart earth hen this that these other hand head red road dear radio dinner ' +
      'island sand sailor lion lord land doll hello shell salt soda lead candle cloud school duck luck clock coast ' +
      'moon mouse mud mast mermaid music lemon melon camel cream wind wave water whale window snow owl wool food fish ' +
      'fog foot frog fire flag flute golf goat gull ghost gold sugar yell yes yoga yard party pirate penguin pizza pie ' +
      'paper parrot octopus captain boat bear beach bell bird bottle butter bubble banana cabbage very violin river ' +
      'volcano kayak kick king cookie milk monkey anchor jacket jam jelly juice joke box fox taxi pixel waltz zebra zoo ' +
      'puzzle queen quiz quick quack squid lighthouse signal morse lobster').split(' '),
  };

  const api = { CODE, FREQ, HINT, WORDS };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.MorseData = api;
})(typeof window === 'undefined' ? globalThis : window);
