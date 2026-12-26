/** The banners of the contest are made of large pixels, like a real tifo, and stay light. */
const PIXELS = 96;
const PIXEL_SIZE = 8;

/** Turns an image, given by its address, into large pixels. A second time changes nothing. */
export async function pixelizeImage(src) {
  const image = new Image();
  image.src = src;
  await image.decode();
  const longest = Math.max(image.width, image.height);
  if (longest === PIXELS * PIXEL_SIZE && src.startsWith('data:image/png')) return src;
  const [width, height] = [image.width, image.height].map((size) =>
    Math.max(1, Math.round((size * PIXELS) / longest)),
  );
  const small = Object.assign(document.createElement('canvas'), { width, height });
  const smallContext = small.getContext('2d');
  smallContext.imageSmoothingQuality = 'high';
  smallContext.drawImage(image, 0, 0, width, height);
  const large = Object.assign(document.createElement('canvas'), {
    width: width * PIXEL_SIZE,
    height: height * PIXEL_SIZE,
  });
  const context = large.getContext('2d');
  context.imageSmoothingEnabled = false;
  context.drawImage(small, 0, 0, large.width, large.height);
  return large.toDataURL('image/png');
}
