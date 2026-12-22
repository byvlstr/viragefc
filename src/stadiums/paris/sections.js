import { superellipse } from '../../bowl/curves.js';
import { parabolicRise } from '../../bowl/rise.js';

/** Seating-plan pixels to metres (the plan is slightly stretched). */
const toMetres = ([x, y]) => [(x - 831.5) / 5.89, (y - 557) / 6.05];

const landmarks = [
  [831.5, 150],
  [1393, 353],
  [1440, 557],
  [1393, 772],
  [831.5, 940],
  [262, 761],
  [228, 557],
  [266, 358],
].map(toMetres);

export const curve = superellipse({ halfLength: 75, halfWidth: 43.5, exponent: 3.2, landmarks });

const position = (pixel) => curve.nearest(...toMetres(pixel));

/** Rows in front of the lower walkway, then rows of the whole lower tier. */
const FRONT = 11;
const LOWER = 19;
const MIDDLE = 11;
const UPPER = 23;

/** `from` and `to` are pixels on the limits of the block, clockwise. */
const block = (name, from, to, fromRow, toRow) => ({
  name,
  start: position(from),
  end: position(to),
  fromRow,
  toRow,
});

// Limits shared by several lower blocks, named after the two blocks they separate.
const limit = {
  '110/111': [363, 392],
  '109/110': [398, 340],
  '108/109': [476, 296],
  '102/103': [1185, 297],
  '101/102': [1240, 333],
  '101/129': [1298, 388],
  '125/126': [1295, 738],
  '124/125': [1240, 780],
  '123/124': [1191, 823],
  '116/117': [446, 814],
  '115/116': [402, 785],
  '114/115': [361, 727],
};

const lowerBlocks = [
  block('109', limit['109/110'], limit['108/109'], 0, LOWER),
  block('108', limit['108/109'], [635, 283], 0, FRONT),
  block('107', [635, 283], [766, 273], 0, FRONT),
  block('106', [766, 273], [818, 272], 0, FRONT),
  block('105', [843, 272], [895, 273], 0, FRONT),
  block('104', [895, 273], [1024, 283], 0, FRONT),
  block('103', [1024, 283], limit['102/103'], 0, FRONT),
  // The plan gives no number to the blocks behind the walkway.
  block('', limit['108/109'], [592, 240], FRONT, LOWER),
  block('', [592, 240], [728, 229], FRONT, LOWER),
  block('', [728, 229], [831, 228], FRONT, LOWER),
  block('', [831, 228], [932, 230], FRONT, LOWER),
  block('', [932, 230], [1061, 241], FRONT, LOWER),
  block('', [1061, 241], limit['102/103'], FRONT, LOWER),
  block('102', limit['102/103'], limit['101/102'], 0, LOWER),
  block('101', limit['101/102'], limit['101/129'], 0, LOWER),
  block('129', limit['101/129'], [1300, 465], 0, FRONT),
  block('129', limit['101/129'], [1345, 488], FRONT, LOWER),
  block('128', [1300, 465], [1318, 546], 0, FRONT),
  block('128', [1345, 488], [1345, 546], FRONT, LOWER),
  block('127', [1318, 568], [1300, 651], 0, FRONT),
  block('127', [1345, 568], [1345, 624], FRONT, LOWER),
  block('126', [1300, 651], limit['125/126'], 0, FRONT),
  block('126', [1345, 624], limit['125/126'], FRONT, LOWER),
  block('125', limit['125/126'], limit['124/125'], 0, LOWER),
  block('124', limit['124/125'], limit['123/124'], 0, LOWER),
  block('123', limit['123/124'], [1024, 840], 0, FRONT),
  block('123', limit['123/124'], [1064, 880], FRONT, LOWER),
  block('122', [1024, 840], [860, 846], 0, FRONT),
  block('122', [1064, 880], [860, 890], FRONT, LOWER),
  block('118', [795, 846], [634, 840], 0, FRONT),
  block('118', [795, 890], [587, 880], FRONT, LOWER),
  block('117', [634, 840], limit['116/117'], 0, FRONT),
  block('117', [587, 880], limit['116/117'], FRONT, LOWER),
  block('116', limit['116/117'], limit['115/116'], 0, LOWER),
  block('115', limit['115/116'], limit['114/115'], 0, LOWER),
  block('114', limit['114/115'], [364, 652], 0, FRONT),
  block('114', limit['114/115'], [316, 631], FRONT, LOWER),
  block('113', [364, 652], [343, 557], 0, FRONT),
  block('113', [316, 631], [316, 557], FRONT, LOWER),
  block('112', [343, 557], [364, 463], 0, FRONT),
  block('112', [316, 557], [316, 488], FRONT, LOWER),
  block('111', [364, 463], limit['110/111'], 0, FRONT),
  block('111', [316, 488], limit['110/111'], FRONT, LOWER),
  block('110', limit['110/111'], limit['109/110'], 0, LOWER),
];

// [name, from, to, first row]
const middleLimits = [
  ['310', [266, 358], [338, 267]],
  ['309', [338, 267], [438, 202]],
  ['308', [446, 222], [612, 190]],
  ['307', [612, 190], [725, 180]],
  ['306', [725, 180], [937, 183]],
  ['304', [937, 183], [1048, 193]],
  ['303', [1048, 193], [1210, 222]],
  ['302', [1217, 200], [1320, 268]],
  ['301', [1320, 268], [1393, 353]],
  ['329', [1393, 353], [1440, 489]],
  ['328', [1440, 489], [1440, 563]],
  ['327', [1440, 563], [1440, 633]],
  ['326', [1440, 633], [1393, 772]],
  ['325', [1393, 772], [1322, 855]],
  ['324', [1322, 855], [1227, 918]],
  ['323', [1222, 905], [1013, 935]],
  ['322', [1013, 935], [942, 940]],
  ['320', [942, 940], [713, 940], 3],
  ['318', [713, 940], [648, 937]],
  ['317', [648, 937], [416, 900]],
  ['316', [414, 908], [335, 851]],
  ['315', [335, 851], [262, 761]],
  ['314', [262, 761], [228, 634]],
  ['313', [228, 634], [222, 558]],
  ['312', [222, 558], [228, 485]],
  ['311', [228, 485], [266, 358]],
];

const upperLimits = [
  ['407', [427, 175], [720, 105]],
  ['406', [720, 105], [830, 100]],
  ['405', [830, 100], [942, 106]],
  ['404', [942, 106], [1226, 172]],
  ['429', [1417, 345], [1470, 489]],
  ['426', [1470, 633], [1417, 781]],
  ['423', [1235, 935], [1019, 990]],
  ['422', [1019, 990], [944, 1010]],
  ['421', [944, 1010], [860, 1012]],
  ['420', [860, 1012], [800, 1012]],
  ['419', [800, 1012], [711, 1010]],
  ['418', [711, 1010], [643, 1000]],
  ['417', [643, 1000], [404, 925]],
  ['414', [238, 770], [190, 634]],
  ['411', [190, 485], [238, 349]],
];

/** 3xx blocks that run all the way to the back of the stand. */
const fullDepth = new Set([
  '302',
  '301',
  '328',
  '327',
  '325',
  '324',
  '316',
  '315',
  '313',
  '312',
  '310',
  '309',
]);

const upperEntrances = [
  [543, 193],
  [684, 174],
  [830, 170],
  [978, 180],
  [1120, 195],
  [1248, 225],
  [1352, 305],
  [1397, 385],
  [1407, 527],
  [1407, 597],
  [1396, 738],
  [1362, 803],
  [1252, 897],
  [1112, 937],
  [538, 934],
  [374, 881],
  [300, 811],
  [264, 724],
  [257, 597],
  [257, 523],
  [267, 397],
  [305, 306],
  [402, 231],
].map((pixel) => ({ t: position(pixel), halfWidth: 1.35, fromRow: 7, toRow: 11 }));

const lowerEntrances = Array.from({ length: 20 }, (_, index) => ({
  t: curve.fromArcLength(((index + 0.5) / 20) * curve.perimeter(10), 10),
  halfWidth: 1.2,
  fromRow: FRONT,
  toRow: FRONT + 3,
})).filter((entrance) => Math.abs(entrance.t - 4.5) > 0.16);

const tunnel = (pixel, halfWidth, toRow) => ({
  t: position(pixel),
  halfWidth,
  fromRow: 0,
  toRow,
  floorHeight: 0,
});

const upperDeckRise = parabolicRise(0.5, 0.0032);
const upperDeckHeight = 11.6;

export const sections = [
  {
    tier: 0,
    offset: 0.9,
    backOffset: 16.6,
    rowDepth: 0.8,
    rowCount: LOWER,
    baseHeight: 1.5,
    rise: parabolicRise(0.31, 0.0042),
    blocks: lowerBlocks,
    cutouts: [
      ...lowerEntrances,
      tunnel([830, 275], 2.05, FRONT),
      tunnel([1320, 557], 1.8, LOWER),
      tunnel([828, 870], 5.3, LOWER),
      tunnel([428, 364], 1.9, 6),
      tunnel([1235, 366], 1.9, 6),
      tunnel([1230, 752], 1.9, 6),
      tunnel([430, 752], 1.9, 6),
    ],
  },
  {
    tier: 1,
    hasLedBand: true,
    offset: 16.8,
    backOffset: 25.4,
    rowDepth: 0.78,
    rowCount: MIDDLE,
    baseHeight: upperDeckHeight,
    rise: upperDeckRise,
    blocks: middleLimits.map(([name, from, to, firstRow = 0]) =>
      block(name, from, to, firstRow, MIDDLE),
    ),
    cutouts: upperEntrances,
  },
  {
    // Same deck as the 3xx blocks: rows simply carry on.
    tier: 2,
    continuesPrevious: true,
    rowNumberOffset: MIDDLE,
    offset: 25.4,
    backOffset: 43.9,
    rowDepth: 0.78,
    rowCount: UPPER,
    baseHeight: upperDeckHeight + upperDeckRise(MIDDLE),
    rise: (row) => upperDeckRise(MIDDLE + row) - upperDeckRise(MIDDLE),
    blocks: [...upperLimits, ...middleLimits.filter(([name]) => fullDepth.has(name))].map(
      ([name, from, to]) => block(name, from, to, 0, UPPER),
    ),
    cutouts: [],
  },
];
