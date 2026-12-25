/**
 * Countries in the order of the picker. `flag` is the background of the small flag, `place` the way
 * to say "in this country" in French, `english` and `emoji` are used outside the game.
 */
export const COUNTRIES = {
  fr: {
    name: 'France',
    place: 'en France',
    english: 'France',
    emoji: '🇫🇷',
    flag: 'linear-gradient(90deg, #1f3f94 33.4%, #fff 33.4% 66.7%, #e1000f 66.7%)',
  },
  mc: {
    name: 'Monaco',
    place: 'à Monaco',
    english: 'Monaco',
    emoji: '🇲🇨',
    flag: 'linear-gradient(#ce1126 50%, #fff 50%)',
  },
  de: {
    name: 'Allemagne',
    place: 'en Allemagne',
    english: 'Germany',
    emoji: '🇩🇪',
    flag: 'linear-gradient(#111 33.4%, #d00 33.4% 66.7%, #ffce00 66.7%)',
  },
  es: {
    name: 'Espagne',
    place: 'en Espagne',
    english: 'Spain',
    emoji: '🇪🇸',
    flag: 'linear-gradient(#aa151b 25%, #f1bf00 25% 75%, #aa151b 75%)',
  },
  en: {
    name: 'Angleterre',
    place: 'en Angleterre',
    english: 'England',
    emoji: '🏴󠁧󠁢󠁥󠁮󠁧󠁿',
    flag:
      'linear-gradient(90deg, transparent 41%, #ce1124 41% 59%, transparent 59%), ' +
      'linear-gradient(#fff 38%, #ce1124 38% 62%, #fff 62%)',
  },
  it: {
    name: 'Italie',
    place: 'en Italie',
    english: 'Italy',
    emoji: '🇮🇹',
    flag: 'linear-gradient(90deg, #008c45 33.4%, #f4f5f0 33.4% 66.7%, #cd212a 66.7%)',
  },
};
