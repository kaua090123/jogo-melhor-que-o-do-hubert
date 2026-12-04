import * as THREE from 'three';

function makePixelCanvas(
  size: number,
  drawFn: (ctx: CanvasRenderingContext2D, size: number) => void
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  drawFn(ctx, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  return tex;
}

function seededRand(seed: number): () => number {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

export interface PixelTextureSet {
  ashGround: THREE.CanvasTexture;
  forestGround: THREE.CanvasTexture;
  cryptStone: THREE.CanvasTexture;
  basaltStone: THREE.CanvasTexture;
  ruinBrick: THREE.CanvasTexture;
  mossRock: THREE.CanvasTexture;
  runeStone: THREE.CanvasTexture;
  bark: THREE.CanvasTexture;
  cobbleStreet: THREE.CanvasTexture;
  plasterWall: THREE.CanvasTexture;
  timberWood: THREE.CanvasTexture;
  roofTerracotta: THREE.CanvasTexture;
  roofSlate: THREE.CanvasTexture;
  litWindow: THREE.CanvasTexture;
  waterSurface: THREE.CanvasTexture;
  grassExterior: THREE.CanvasTexture;
  bannerCloth: THREE.CanvasTexture;
  dispose: () => void;
}

export function createPixelTextures(maxAnisotropy = 4): PixelTextureSet {
  const applyRepeat = (t: THREE.CanvasTexture, rx: number, ry: number) => {
    t.repeat.set(rx, ry);
    t.anisotropy = Math.min(4, maxAnisotropy);
    return t;
  };

  const ashGround = applyRepeat(
    makePixelCanvas(32, (ctx, size) => {
      const rand = seededRand(101);
      for (let y = 0; y < size; y++) {
        for (let x = 0; x < size; x++) {
          const r = rand();
          const v = r < 0.2 ? 56 : r < 0.65 ? 66 : r < 0.9 ? 76 : 88;
          ctx.fillStyle = `rgb(${v + 4}, ${v}, ${v - 2})`;
          ctx.fillRect(x, y, 1, 1);
        }
      }
      ctx.fillStyle = 'rgba(26, 23, 28, 0.35)';
      ctx.fillRect(0, 15, size, 1);
      ctx.fillRect(15, 0, 1, size);
    }),
    24,
    24
  );

  const forestGround = applyRepeat(
    makePixelCanvas(32, (ctx, size) => {
      const rand = seededRand(202);
      for (let y = 0; y < size; y++) {
        for (let x = 0; x < size; x++) {
          const r = rand();
          if (r < 0.25) ctx.fillStyle = '#253324';
          else if (r < 0.65) ctx.fillStyle = '#2d3b29';
          else if (r < 0.88) ctx.fillStyle = '#384630';
          else ctx.fillStyle = '#473c2e';
          ctx.fillRect(x, y, 1, 1);
        }
      }
    }),
    22,
    22
  );

  const cryptStone = applyRepeat(
    makePixelCanvas(32, (ctx, size) => {
      const rand = seededRand(303);
      for (let y = 0; y < size; y++) {
        for (let x = 0; x < size; x++) {
          const r = rand();
          const v = r < 0.3 ? 34 : r < 0.75 ? 43 : 54;
          ctx.fillStyle = `rgb(${v}, ${v + 3}, ${v + 10})`;
          ctx.fillRect(x, y, 1, 1);
        }
      }
      ctx.fillStyle = 'rgba(10, 12, 18, 0.55)';
      ctx.fillRect(0, 0, size, 1);
      ctx.fillRect(0, 16, size, 1);
      ctx.fillRect(16, 0, 1, 16);
      ctx.fillRect(8, 16, 1, 16);
    }),
    18,
    18
  );

  const basaltStone = applyRepeat(
    makePixelCanvas(32, (ctx, size) => {
      const rand = seededRand(404);
      for (let y = 0; y < size; y++) {
        for (let x = 0; x < size; x++) {
          const r = rand();
          if (r < 0.04) ctx.fillStyle = '#9a3412';
          else if (r < 0.3) ctx.fillStyle = '#231b1c';
          else if (r < 0.75) ctx.fillStyle = '#312425';
          else ctx.fillStyle = '#3f2c2d';
          ctx.fillRect(x, y, 1, 1);
        }
      }
    }),
    18,
    18
  );

  const ruinBrick = applyRepeat(
    makePixelCanvas(16, (ctx, size) => {
      const rand = seededRand(505);
      for (let y = 0; y < size; y++) {
        for (let x = 0; x < size; x++) {
          const v = 76 + Math.floor(rand() * 28);
          ctx.fillStyle = `rgb(${v}, ${v - 2}, ${v - 5})`;
          ctx.fillRect(x, y, 1, 1);
        }
      }
      ctx.fillStyle = '#3b3739';
      ctx.fillRect(0, 7, size, 1);
      ctx.fillRect(0, 15, size, 1);
      ctx.fillRect(7, 0, 1, 7);
      ctx.fillRect(15, 8, 1, 7);
    }),
    2,
    2
  );

  const mossRock = applyRepeat(
    makePixelCanvas(16, (ctx, size) => {
      const rand = seededRand(606);
      for (let y = 0; y < size; y++) {
        for (let x = 0; x < size; x++) {
          const r = rand();
          if (r < 0.32 && y < 10) ctx.fillStyle = '#3b5e3a';
          else if (r < 0.7) ctx.fillStyle = '#535350';
          else ctx.fillStyle = '#6c6b66';
          ctx.fillRect(x, y, 1, 1);
        }
      }
    }),
    1,
    1
  );

  const runeStone = makePixelCanvas(16, (ctx) => {
    ctx.fillStyle = '#383c39';
    ctx.fillRect(0, 0, 16, 16);
    ctx.fillStyle = '#4ade80';
    ctx.fillRect(7, 2, 2, 12);
    ctx.fillRect(4, 5, 8, 2);
    ctx.fillRect(5, 10, 6, 2);
  });

  const bark = applyRepeat(
    makePixelCanvas(16, (ctx, size) => {
      const rand = seededRand(707);
      for (let y = 0; y < size; y++) {
        for (let x = 0; x < size; x++) {
          const stripe = (x + Math.floor(rand() * 2)) % 3 === 0;
          ctx.fillStyle = stripe ? '#33261e' : '#4a382d';
          ctx.fillRect(x, y, 1, 1);
        }
      }
    }),
    1,
    3
  );

  const cobbleStreet = applyRepeat(
    makePixelCanvas(16, (ctx, size) => {
      const rand = seededRand(808);
      ctx.fillStyle = '#3a3734';
      ctx.fillRect(0, 0, size, size);
      for (let row = 0; row < 4; row++) {
        const y0 = row * 4;
        const offset = (row % 2) * 2;
        for (let col = 0; col < 4; col++) {
          const x0 = (col * 4 + offset) % size;
          const v = 90 + Math.floor(rand() * 28);
          ctx.fillStyle = `rgb(${v + 4}, ${v + 1}, ${v - 4})`;
          ctx.fillRect(x0, y0, 3, 3);
        }
      }
    }),
    4,
    4
  );

  const plasterWall = applyRepeat(
    makePixelCanvas(16, (ctx, size) => {
      const rand = seededRand(909);
      for (let y = 0; y < size; y++) {
        for (let x = 0; x < size; x++) {
          const v = 168 + Math.floor(rand() * 22);
          ctx.fillStyle = `rgb(${v + 8}, ${v}, ${v - 18})`;
          ctx.fillRect(x, y, 1, 1);
        }
      }
    }),
    1,
    1
  );

  const timberWood = applyRepeat(
    makePixelCanvas(16, (ctx, size) => {
      const rand = seededRand(1010);
      for (let y = 0; y < size; y++) {
        for (let x = 0; x < size; x++) {
          const grain = y % 4 === 0 || rand() < 0.25;
          ctx.fillStyle = grain ? '#4a3222' : '#5e402b';
          ctx.fillRect(x, y, 1, 1);
        }
      }
    }),
    1,
    1
  );

  const roofTerracotta = applyRepeat(
    makePixelCanvas(16, (ctx, size) => {
      const rand = seededRand(1111);
      for (let y = 0; y < size; y++) {
        for (let x = 0; x < size; x++) {
          const seam = y % 4 === 3 || (x + Math.floor(y / 4) * 2) % 4 === 0;
          if (seam) {
            ctx.fillStyle = '#5c2d20';
          } else {
            const v = 122 + Math.floor(rand() * 26);
            ctx.fillStyle = `rgb(${v}, ${Math.floor(v * 0.45)}, ${Math.floor(v * 0.3)})`;
          }
          ctx.fillRect(x, y, 1, 1);
        }
      }
    }),
    3,
    3
  );

  const roofSlate = applyRepeat(
    makePixelCanvas(16, (ctx, size) => {
      const rand = seededRand(1212);
      for (let y = 0; y < size; y++) {
        for (let x = 0; x < size; x++) {
          const seam = y % 4 === 3 || (x + Math.floor(y / 4) * 2) % 4 === 0;
          if (seam) {
            ctx.fillStyle = '#252c36';
          } else {
            const v = 64 + Math.floor(rand() * 20);
            ctx.fillStyle = `rgb(${v}, ${v + 8}, ${v + 18})`;
          }
          ctx.fillRect(x, y, 1, 1);
        }
      }
    }),
    3,
    3
  );

  const litWindow = makePixelCanvas(16, (ctx) => {
    ctx.fillStyle = '#3d281a';
    ctx.fillRect(0, 0, 16, 16);
    ctx.fillStyle = '#f5b951';
    ctx.fillRect(2, 2, 5, 5);
    ctx.fillRect(9, 2, 5, 5);
    ctx.fillRect(2, 9, 5, 5);
    ctx.fillRect(9, 9, 5, 5);
    ctx.fillStyle = '#fde68a';
    ctx.fillRect(3, 3, 2, 2);
    ctx.fillRect(10, 3, 2, 2);
  });

  const waterSurface = applyRepeat(
    makePixelCanvas(16, (ctx, size) => {
      const rand = seededRand(1313);
      for (let y = 0; y < size; y++) {
        for (let x = 0; x < size; x++) {
          const r = rand();
          ctx.fillStyle = r < 0.2 ? '#7dd3fc' : r < 0.65 ? '#38bdf8' : '#0284c7';
          ctx.fillRect(x, y, 1, 1);
        }
      }
    }),
    2,
    2
  );

  const grassExterior = applyRepeat(
    makePixelCanvas(32, (ctx, size) => {
      const rand = seededRand(1414);
      for (let y = 0; y < size; y++) {
        for (let x = 0; x < size; x++) {
          const r = rand();
          if (r < 0.22) ctx.fillStyle = '#3a4f2d';
          else if (r < 0.62) ctx.fillStyle = '#4a6338';
          else if (r < 0.88) ctx.fillStyle = '#5a7343';
          else ctx.fillStyle = '#6b6043';
          ctx.fillRect(x, y, 1, 1);
        }
      }
    }),
    16,
    16
  );

  const bannerCloth = makePixelCanvas(16, (ctx) => {
    ctx.fillStyle = '#7f1d1d';
    ctx.fillRect(0, 0, 16, 16);
    ctx.fillStyle = '#d4a359';
    ctx.fillRect(2, 0, 1, 16);
    ctx.fillRect(13, 0, 1, 16);
    ctx.fillRect(7, 4, 2, 8);
    ctx.fillRect(5, 6, 6, 2);
  });

  return {
    ashGround,
    forestGround,
    cryptStone,
    basaltStone,
    ruinBrick,
    mossRock,
    runeStone,
    bark,
    cobbleStreet,
    plasterWall,
    timberWood,
    roofTerracotta,
    roofSlate,
    litWindow,
    waterSurface,
    grassExterior,
    bannerCloth,
    dispose: () => {
      ashGround.dispose();
      forestGround.dispose();
      cryptStone.dispose();
      basaltStone.dispose();
      ruinBrick.dispose();
      mossRock.dispose();
      runeStone.dispose();
      bark.dispose();
      cobbleStreet.dispose();
      plasterWall.dispose();
      timberWood.dispose();
      roofTerracotta.dispose();
      roofSlate.dispose();
      litWindow.dispose();
      waterSurface.dispose();
      grassExterior.dispose();
      bannerCloth.dispose();
    },
  };
}
