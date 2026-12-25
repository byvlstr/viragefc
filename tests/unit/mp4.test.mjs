/** The video file has the boxes that players need, and they point at the right pictures. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { writeMp4 } from '../../src/video/mp4.js';

const CONTAINERS = ['moov', 'trak', 'mdia', 'minf', 'stbl'];

function readBoxes(bytes, from = 0, to = bytes.length, boxes = {}) {
  const view = new DataView(bytes.buffer, bytes.byteOffset);
  for (let start = from; start < to;) {
    const size = view.getUint32(start);
    const name = String.fromCharCode(...bytes.subarray(start + 4, start + 8));
    assert.ok(size >= 8 && start + size <= to, `${name} has a wrong size`);
    boxes[name] = { start: start + 8, end: start + size };
    if (CONTAINERS.includes(name)) readBoxes(bytes, start + 8, start + size, boxes);
    start += size;
  }
  return boxes;
}

async function writeSample(times) {
  const samples = times.map((time, index) => ({
    data: new Uint8Array(index + 3).fill(index + 1),
    isKey: index % 2 === 0,
    time,
  }));
  const description = new Uint8Array([1, 100, 0, 40]);
  const film = { width: 720, height: 1280, framesPerSecond: 30, description, samples };
  const bytes = new Uint8Array(await new Blob(writeMp4(film)).arrayBuffer());
  const view = new DataView(bytes.buffer);
  const boxes = readBoxes(bytes);
  const numbers = (name) => {
    const { start, end } = boxes[name];
    return Array.from({ length: (end - start) / 4 }, (_, i) => view.getInt32(start + i * 4));
  };
  return { bytes, boxes, numbers };
}

test('the tables describe every picture, and the header comes first', async () => {
  const { bytes, boxes, numbers } = await writeSample([0, 1, 2, 3]);
  assert.deepEqual(numbers('stsz'), [0, 0, 4, 3, 4, 5, 6]);
  assert.deepEqual(numbers('stss'), [0, 2, 1, 3]);
  assert.deepEqual(numbers('stts'), [0, 1, 4, 512]);
  const [, , firstPicture] = numbers('stco');
  assert.equal(firstPicture, boxes.mdat.start);
  assert.equal(bytes[firstPicture], 1);
  assert.ok(boxes.moov.start < boxes.mdat.start);
  assert.equal(boxes.ctts, undefined);
});

test('pictures sent in another order keep their place in time', async () => {
  const { numbers } = await writeSample([0, 3, 1, 2]);
  assert.deepEqual(numbers('ctts').slice(1), [4, 1, 0, 1, 1024, 1, -512, 1, -512]);
});
