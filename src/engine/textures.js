import * as THREE from 'three';

/** Draws a texture on a canvas. Colour textures repeat and stay sharp at grazing angles. */
function drawTexture(width, height, draw, { isColor = true, anisotropy = 8, repeat = true } = {}) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  draw(canvas.getContext('2d'), width, height);
  const texture = new THREE.CanvasTexture(canvas);
  if (repeat) texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  if (isColor) texture.colorSpace = THREE.SRGBColorSpace;
  if (anisotropy) texture.anisotropy = anisotropy;
  return texture;
}

/** Fine grain for asphalt, sand and running track. */
export function grainTexture() {
  const draw = (context, width, height) => {
    const image = context.createImageData(width, height);
    for (let i = 0; i < image.data.length; i += 4) {
      const value = 205 + Math.random() * 50;
      image.data[i] = image.data[i + 1] = image.data[i + 2] = value;
      image.data[i + 3] = 255;
    }
    context.putImageData(image, 0, 0);
  };
  return drawTexture(256, 256, draw, { isColor: false, anisotropy: 0 });
}

/** Grain for the ground, repeated over a large surface. */
export function groundGrain() {
  const grain = grainTexture();
  grain.repeat.set(60, 60);
  return grain;
}

/** Lit hospitality boxes with silhouettes behind the glass. */
export function hospitalityBoxTexture() {
  return drawTexture(256, 96, (context) => {
    context.fillStyle = '#0a0b0d';
    context.fillRect(0, 0, 256, 96);
    const glow = context.createLinearGradient(0, 96, 0, 0);
    glow.addColorStop(0, '#6d5134');
    glow.addColorStop(0.6, '#f2cf98');
    glow.addColorStop(1, '#fff3da');
    context.fillStyle = glow;
    context.fillRect(6, 8, 244, 80);
    context.fillStyle = 'rgba(20,14,10,.75)';
    for (let i = 0; i < 9; i++) {
      const x = 18 + i * 26 + Math.sin(i * 5) * 6;
      const height = 26 + Math.sin(i * 3) * 5;
      context.fillRect(x, 88 - height, 11, height);
      context.beginPath();
      context.arc(x + 5.5, 84 - height, 5, 0, 7);
      context.fill();
    }
    context.fillStyle = '#15171a';
    context.fillRect(126, 8, 4, 80);
  });
}

/** Stretched membrane: seams between strips and soft folds. */
export function membraneTexture(seamCount, strength) {
  const texture = drawTexture(128, 512, (context) => {
    context.fillStyle = '#fff';
    context.fillRect(0, 0, 128, 512);
    const fold = context.createLinearGradient(0, 0, 128, 0);
    fold.addColorStop(0, `rgba(0,0,0,${strength * 0.5})`);
    fold.addColorStop(0.35, 'rgba(0,0,0,0)');
    fold.addColorStop(1, `rgba(0,0,0,${strength * 0.35})`);
    context.fillStyle = fold;
    context.fillRect(0, 0, 128, 512);
    context.fillStyle = `rgba(40,42,46,${strength})`;
    context.fillRect(0, 0, 4, 512);
    for (let i = 0; i < seamCount; i++) context.fillRect(0, (i * 512) / seamCount, 128, 3);
  });
  texture.repeat.set(128, 1);
  return texture;
}

/** Triangular openings of a perforated concrete lattice, as a colour map or as an alpha map. */
export function latticeTexture({ isAlphaMap }) {
  const draw = (context) => {
    context.fillStyle = '#fff';
    context.fillRect(0, 0, 512, 444);
    context.fillStyle = isAlphaMap ? '#000' : '#4d5358';
    const triangle = (points, scale) => {
      const centreX = (points[0][0] + points[1][0] + points[2][0]) / 3;
      const centreY = (points[0][1] + points[1][1] + points[2][1]) / 3;
      context.beginPath();
      for (const [x, y] of points) {
        context.lineTo(centreX + (x - centreX) * scale, centreY + (y - centreY) * scale);
      }
      context.fill();
    };
    for (let row = 0; row < 4; row++) {
      for (let column = -1; column < 5; column++) {
        const y = row * 111;
        const x = column * 128 + (row % 2) * 64;
        const size = (phase) =>
          0.42 + 0.26 * Math.abs(Math.sin((((column + 4) % 4) * 3.7 + row * 5.1 + phase) * 1.9));
        const upward = [
          [x + 64, y],
          [x, y + 111],
          [x + 128, y + 111],
        ];
        const downward = [
          [x + 128, y + 111],
          [x + 64, y],
          [x + 192, y],
        ];
        triangle(upward, size(0));
        triangle(downward, size(2));
      }
    }
  };
  return drawTexture(512, 444, draw, { isColor: !isAlphaMap });
}

/** Thin vertical joints between cladding panels. */
export function panelTexture() {
  const texture = drawTexture(64, 8, (context) => {
    context.fillStyle = '#fff';
    context.fillRect(0, 0, 64, 8);
    context.fillStyle = '#a9adb0';
    context.fillRect(0, 0, 2, 8);
  });
  texture.repeat.set(150, 1);
  return texture;
}

/** Terracotta tiles. */
export function tileTexture() {
  return drawTexture(128, 128, (context) => {
    for (let row = 0; row < 8; row++) {
      for (let column = 0; column < 8; column++) {
        const value =
          205 + Math.sin(column * 7.3 + row * 11.7) * 28 + Math.sin(column * 3.1 - row * 5.3) * 14;
        context.fillStyle = `rgb(${value},${value * 0.98},${value * 0.96})`;
        context.fillRect(column * 16, row * 16, 16, 16);
        context.fillStyle = 'rgba(60,20,10,.35)';
        context.fillRect(column * 16, row * 16 + 13, 16, 3);
        context.fillStyle = 'rgba(60,20,10,.18)';
        context.fillRect(column * 16 + (row % 2 ? 0 : 8), row * 16, 2, 16);
      }
    }
  });
}

/** Facade with three arched windows per 8 m. The lit version is used as an emissive map. */
export function arcadeFacadeTexture({ isLit }) {
  return drawTexture(256, 160, (context) => {
    context.fillStyle = isLit ? '#000' : '#fff';
    context.fillRect(0, 0, 256, 160);
    if (!isLit) {
      context.fillStyle = '#d9c4ab';
      context.fillRect(0, 150, 256, 10);
    }
    for (let i = 0; i < 3; i++) {
      const x = 22 + i * 85;
      const litColor = i === 1 ? '#8a6a3a' : '#1c140a';
      context.fillStyle = isLit ? litColor : '#4a3a33';
      context.beginPath();
      context.rect(x, 56, 42, 62);
      context.arc(x + 21, 56, 21, Math.PI, 0);
      context.fill();
      if (!isLit) {
        context.fillStyle = '#8b9aa6';
        context.fillRect(x + 5, 62, 14, 50);
        context.fillRect(x + 23, 62, 14, 50);
      }
    }
  });
}

/** Plain facade with three rectangular windows per 8 m, for the towns of Brittany. */
export function plainFacadeTexture({ isLit }) {
  return drawTexture(256, 160, (context) => {
    context.fillStyle = isLit ? '#000' : '#fff';
    context.fillRect(0, 0, 256, 160);
    for (let i = 0; i < 3; i++) {
      const x = 22 + i * 85;
      const litColor = i === 1 ? '#8a6a3a' : '#1c140a';
      if (!isLit) {
        context.fillStyle = '#d3d1cb';
        context.fillRect(x - 5, 43, 52, 80);
      }
      context.fillStyle = isLit ? litColor : '#4e565e';
      context.fillRect(x, 48, 42, 70);
      if (isLit) continue;
      context.fillStyle = '#f4f4f2';
      context.fillRect(x + 19, 48, 4, 70);
    }
  });
}

/** Diamond panels catching the light. */
export function diamondTexture() {
  const centres = [
    [64, 64],
    [0, 0],
    [128, 0],
    [0, 128],
    [128, 128],
  ];
  return drawTexture(128, 128, (context) => {
    context.fillStyle = '#fff';
    context.fillRect(0, 0, 128, 128);
    for (const [x, y] of centres) {
      const shine = context.createLinearGradient(x - 34, y - 34, x + 34, y + 34);
      shine.addColorStop(0, 'rgba(150,165,190,.55)');
      shine.addColorStop(0.5, 'rgba(235,240,248,.25)');
      shine.addColorStop(1, 'rgba(255,255,255,.9)');
      context.fillStyle = shine;
      context.beginPath();
      context.moveTo(x, y - 40);
      context.lineTo(x + 40, y);
      context.lineTo(x, y + 40);
      context.lineTo(x - 40, y);
      context.fill();
    }
    context.strokeStyle = 'rgba(150,160,175,.5)';
    context.lineWidth = 1.5;
    context.strokeRect(0, 0, 128, 128);
  });
}

/** Horizontal slats seen from below. */
export function louvreTexture() {
  return drawTexture(16, 256, (context) => {
    for (let i = 0; i < 12; i++) {
      const y = (i * 256) / 12;
      context.fillStyle = i % 2 ? '#f4efe8' : '#e6ddd0';
      context.fillRect(0, y, 16, 22);
      context.fillStyle = '#3a2f26';
      context.fillRect(0, y + 16.5, 16, 5);
    }
  });
}

/** One mesh of a safety net. */
export function netTexture() {
  const draw = (context) => {
    context.strokeStyle = 'rgba(20,20,22,.9)';
    context.lineWidth = 2;
    context.strokeRect(0, 0, 64, 64);
  };
  return drawTexture(64, 64, draw, { isColor: false, anisotropy: 0 });
}

/** White ball with black pentagons. */
export function ballTexture() {
  const draw = (context) => {
    context.fillStyle = '#fff';
    context.fillRect(0, 0, 256, 128);
    context.fillStyle = '#17181b';
    for (let row = 0; row < 4; row++) {
      for (let column = 0; column < 7; column++) {
        const x = column * 40 + (row % 2) * 20 + 10;
        const y = row * 34 + 13;
        context.beginPath();
        for (let corner = 0; corner < 5; corner++) {
          context.lineTo(x + Math.cos(corner * 1.2566) * 9, y + Math.sin(corner * 1.2566) * 8);
        }
        context.fill();
      }
    }
  };
  return drawTexture(256, 128, draw, { anisotropy: 0, repeat: false });
}

/** Tall panels in several greys, mixed like a mosaic. Each one shows the same way every time. */
export function mosaicTexture() {
  const [columns, rows] = [48, 16];
  return drawTexture(768, 512, (context) => {
    const [width, height] = [768 / columns, 512 / rows];
    const shades = ['#f2f3f4', '#e3e5e7', '#d2d5d8', '#b4b8bd', '#8f949b', '#787d85'];
    let seed = 7;
    const random = () => {
      seed = (seed * 16807) % 2147483647;
      return seed / 2147483647;
    };
    context.fillStyle = shades[1];
    context.fillRect(0, 0, 768, 512);
    for (let column = 0; column < columns; column++) {
      for (let row = 0; row < rows;) {
        const length = 1 + Math.floor(random() * 4);
        context.fillStyle = shades[Math.floor(random() ** 1.3 * shades.length)];
        context.fillRect(column * width, row * height, width - 1, length * height - 1);
        row += length;
      }
    }
  });
}
