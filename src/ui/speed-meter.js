/** Small box for the tests on real devices, shown with ?fps in the address. */
export function showSpeed(game) {
  const box = document.createElement('div');
  box.id = 'speed-meter';
  document.body.append(box);
  const { viewport } = game;
  const gl = viewport.renderer.getContext();
  const details = gl.getExtension('WEBGL_debug_renderer_info');
  const graphics = gl.getParameter(details ? details.UNMASKED_RENDERER_WEBGL : gl.RENDERER);
  const { info } = viewport.renderer;
  info.autoReset = false;
  let pictures = 0;
  let busy = 0;
  let start = performance.now();
  const draw = viewport.render;
  viewport.render = (...values) => {
    info.reset();
    const before = performance.now();
    draw.apply(viewport, values);
    busy += performance.now() - before;
    pictures++;
  };
  setInterval(() => {
    const seconds = (performance.now() - start) / 1000;
    const { width, height } = viewport.canvas;
    const { triangles, calls } = info.render;
    box.textContent = [
      `${Math.round(pictures / seconds)} fps · ${game.quality} (${game.qualityChoice})`,
      `${width}×${height} · scale ${viewport.resolutionScale.toFixed(2)}`,
      `${(triangles / 1e6).toFixed(2)} M triangles · ${calls} calls`,
      `processor ${(busy / Math.max(1, pictures)).toFixed(1)} ms`,
      graphics,
    ].join('\n');
    pictures = 0;
    busy = 0;
    start = performance.now();
  }, 1000);
}
