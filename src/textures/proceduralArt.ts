import * as THREE from 'three';
import { PALETTE } from '../data/palette';
import { MANTRA_GLYPHS } from '../data/narrative';

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  return [c, ctx];
}

function toTexture(c: HTMLCanvasElement, repeatX = 1, repeatY = 1): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.needsUpdate = true;
  return tex;
}

const cache = new Map<string, THREE.CanvasTexture>();

export function getWeatheredWallTexture(baseHex: string = PALETTE.zadaOchre, repeat = 2): THREE.CanvasTexture {
  const key = `wall_${baseHex}_${repeat}`;
  if (cache.has(key)) return cache.get(key)!;
  const [c, ctx] = makeCanvas(512, 512);

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 512, 512);

  // Horizontal rammed-earth strata & dry-brush scraping
  for (let i = 0; i < 90; i++) {
    const y = (i * 5.8 + (i * 37) % 13) % 512;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(26,23,24,0.09)' : 'rgba(230,220,200,0.08)';
    ctx.fillRect(0, y, 512, 2 + (i % 5));
  }

  // Hand-inked masonry cracks & flaking plaster patches
  ctx.strokeStyle = 'rgba(26,23,24,0.45)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 18; i++) {
    let x = ((i * 97) % 460) + 25;
    let y = ((i * 131) % 460) + 25;
    ctx.beginPath();
    ctx.moveTo(x, y);
    for (let s = 0; s < 5; s++) {
      x += (((i + s) * 43) % 40) - 20;
      y += (((i * 2 + s) * 29) % 36) - 10;
      ctx.lineTo(x, y);
    }
    ctx.stroke();
  }

  // Stone/brick joints hint
  ctx.strokeStyle = 'rgba(26,23,24,0.22)';
  ctx.lineWidth = 2.5;
  for (let row = 0; row < 8; row++) {
    const y = row * 64;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(512, y);
    ctx.stroke();
    const offset = (row % 2) * 64;
    for (let col = 0; col < 4; col++) {
      const x = (col * 128 + offset) % 512;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x, y + 64);
      ctx.stroke();
    }
  }

  const tex = toTexture(c, repeat, repeat);
  cache.set(key, tex);
  return tex;
}

export function getPaintedTimberTexture(): THREE.CanvasTexture {
  const key = 'painted_timber';
  if (cache.has(key)) return cache.get(key)!;
  const [c, ctx] = makeCanvas(256, 512);

  // Cinnabar red Tibetan column base
  ctx.fillStyle = '#8F241D';
  ctx.fillRect(0, 0, 256, 512);

  // Decorative indigo & gold capital band at top and bottom
  const drawBand = (y: number, h: number) => {
    ctx.fillStyle = PALETTE.oxidizedIndigo;
    ctx.fillRect(0, y, 256, h);
    ctx.strokeStyle = PALETTE.butterGold;
    ctx.lineWidth = 4;
    ctx.strokeRect(4, y + 4, 248, h - 8);
    // Lotus petal & cloud motif
    for (let x = 16; x < 256; x += 32) {
      ctx.beginPath();
      ctx.arc(x, y + h / 2, 12, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = PALETTE.gugeCinnabar;
      ctx.beginPath();
      ctx.arc(x, y + h / 2, 5, 0, Math.PI * 2);
      ctx.fill();
    }
  };

  drawBand(0, 84);
  drawBand(436, 76);

  // Vertical iron-wire gold flutes
  ctx.strokeStyle = 'rgba(224,168,59,0.55)';
  ctx.lineWidth = 2;
  for (let x = 24; x < 256; x += 48) {
    ctx.beginPath();
    ctx.moveTo(x, 90);
    ctx.lineTo(x, 430);
    ctx.stroke();
  }

  // Ink weathering
  ctx.strokeStyle = 'rgba(26,23,24,0.4)';
  ctx.lineWidth = 3;
  for (let i = 0; i < 16; i++) {
    const x = (i * 53) % 256;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x + ((i % 3) - 1) * 8, 512);
    ctx.stroke();
  }

  const tex = toTexture(c, 1, 1);
  cache.set(key, tex);
  return tex;
}

/**
 * 红庙“镇水之约”四壁叙事壁画 (Weathered gouged version vs Full Damaru-revealed Guge mural)
 */
export function getGugeMuralTexture(
  wall: 'east' | 'west' | 'south' | 'north',
  revealed: boolean
): THREE.CanvasTexture {
  const key = `mural_${wall}_${revealed ? 'full' : 'weathered'}`;
  if (cache.has(key)) return cache.get(key)!;
  const [c, ctx] = makeCanvas(512, 512);

  if (!revealed) {
    // Weathered flaking ochre plaster with faint ghost outline & deep gouged face scar
    ctx.fillStyle = '#9D7A56';
    ctx.fillRect(0, 0, 512, 512);

    // Subtle faded cinnabar & indigo pigment remnants
    ctx.fillStyle = 'rgba(130,45,35,0.22)';
    ctx.fillRect(28, 28, 456, 456);
    ctx.fillStyle = 'rgba(29,39,54,0.24)';
    ctx.beginPath();
    ctx.arc(256, 260, 175, 0, Math.PI * 2);
    ctx.fill();

    // Faint deity silhouette
    ctx.strokeStyle = 'rgba(26,23,24,0.35)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(256, 175, 48, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(256, 305, 86, 105, 0, 0, Math.PI * 2);
    ctx.stroke();

    // Deeply gouged mud-plaster face crater (scraped by iron tool 300 years ago!)
    ctx.fillStyle = '#5D432C';
    ctx.beginPath();
    ctx.ellipse(256, 172, 42, 48, 0.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#1A1718';
    ctx.lineWidth = 4;
    for (let i = -24; i <= 24; i += 8) {
      ctx.beginPath();
      ctx.moveTo(226, 168 + i);
      ctx.lineTo(286, 178 + i * 0.8);
      ctx.stroke();
    }

    // Cracks
    ctx.strokeStyle = 'rgba(26,23,24,0.5)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(60, 40); ctx.lineTo(140, 210); ctx.lineTo(110, 470);
    ctx.moveTo(450, 90); ctx.lineTo(360, 280); ctx.lineTo(410, 480);
    ctx.stroke();
  } else {
    // Full Vivid Guge Mineral Pigment Mural!
    ctx.fillStyle = PALETTE.oxidizedIndigo;
    ctx.fillRect(0, 0, 512, 512);

    // Ornate cinnabar & gold frame
    ctx.strokeStyle = PALETTE.gugeCinnabar;
    ctx.lineWidth = 20;
    ctx.strokeRect(10, 10, 492, 492);
    ctx.strokeStyle = PALETTE.butterGold;
    ctx.lineWidth = 4;
    ctx.strokeRect(24, 24, 464, 464);

    // Blazing Thangka flame aureole
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      const fx = 256 + Math.cos(a) * 168;
      const fy = 248 + Math.sin(a) * 168;
      ctx.fillStyle = i % 2 === 0 ? PALETTE.gugeCinnabar : PALETTE.flameOrange;
      ctx.beginPath();
      ctx.moveTo(256 + Math.cos(a - 0.18) * 122, 248 + Math.sin(a - 0.18) * 122);
      ctx.quadraticCurveTo(fx + Math.cos(a + 0.5) * 30, fy + Math.sin(a + 0.5) * 30, fx, fy);
      ctx.quadraticCurveTo(fx - Math.cos(a + 0.5) * 20, fy - Math.sin(a + 0.5) * 20, 256 + Math.cos(a + 0.18) * 122, 248 + Math.sin(a + 0.18) * 122);
      ctx.fill();
      ctx.strokeStyle = PALETTE.butterGold;
      ctx.lineWidth = 2;
      ctx.stroke();
    }

    // Lotus pedestal
    ctx.fillStyle = PALETTE.oxidizedTurquoise;
    ctx.beginPath();
    ctx.ellipse(256, 430, 150, 34, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = PALETTE.butterGold;
    ctx.lineWidth = 3;
    ctx.stroke();

    // Central narrative scene depending on wall (East/West/South/North)
    const bodyCol = wall === 'east' ? PALETTE.oxidizedIndigo :
                    wall === 'west' ? '#9A5B2C' :
                    wall === 'south' ? PALETTE.gugeCinnabar : '#1A1718';

    // Deity torso + 6 radiating arms
    ctx.strokeStyle = PALETTE.butterGold;
    ctx.lineWidth = 10;
    for (let side of [-1, 1]) {
      for (let arm = 0; arm < 3; arm++) {
        ctx.beginPath();
        ctx.moveTo(256 + side * 42, 250 + arm * 24);
        ctx.lineTo(256 + side * (115 + arm * 12), 185 + arm * 60);
        ctx.stroke();
        // Gold ritual tool tip
        ctx.fillStyle = PALETTE.brightGold;
        ctx.beginPath();
        ctx.arc(256 + side * (120 + arm * 12), 180 + arm * 60, 10, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    ctx.fillStyle = bodyCol;
    ctx.beginPath();
    ctx.ellipse(256, 295, 76, 98, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = PALETTE.butterGold;
    ctx.lineWidth = 4;
    ctx.stroke();

    // Head with skull crown
    ctx.fillStyle = bodyCol;
    ctx.beginPath();
    ctx.arc(256, 170, 44, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    for (let s = -2; s <= 2; s++) {
      ctx.fillStyle = PALETTE.boneWhite;
      ctx.beginPath();
      ctx.arc(256 + s * 17, 122 + Math.abs(s) * 4, 8, 0, Math.PI * 2);
      ctx.fill();
    }

    // Wall-specific narrative icon in center & eyes
    ctx.lineWidth = 4;
    if (wall === 'east') {
      // UPRIGHT PHURBA + TURQUOISE WATER FLOW (立约)
      ctx.fillStyle = PALETTE.glowTurquoise;
      ctx.fillRect(60, 444, 392, 26);
      ctx.fillStyle = PALETTE.butterGold;
      ctx.beginPath();
      ctx.moveTo(256, 365); ctx.lineTo(238, 255); ctx.lineTo(274, 255); ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#1A1718'; ctx.stroke();
      // Calm golden eyes
      ctx.fillStyle = PALETTE.brightGold;
      ctx.beginPath(); ctx.arc(240, 168, 6, 0, Math.PI * 2); ctx.arc(272, 168, 6, 0, Math.PI * 2); ctx.fill();
    } else if (wall === 'west') {
      // DROUGHT CRACKED EARTH + SHATTERED STELE (大旱)
      ctx.strokeStyle = PALETTE.flameOrange;
      ctx.lineWidth = 6;
      ctx.beginPath(); ctx.moveTo(210, 260); ctx.lineTo(256, 310); ctx.lineTo(298, 255); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(256, 310); ctx.lineTo(256, 375); ctx.stroke();
      ctx.fillStyle = PALETTE.gugeCinnabar;
      ctx.beginPath(); ctx.arc(240, 168, 7, 0, Math.PI * 2); ctx.arc(272, 168, 7, 0, Math.PI * 2); ctx.fill();
    } else if (wall === 'south') {
      // INVERTED PHURBA POINTING UPWARD + BLOOD RITE (逆仪)
      ctx.fillStyle = PALETTE.darkAgate;
      ctx.beginPath();
      ctx.moveTo(256, 232); ctx.lineTo(234, 362); ctx.lineTo(278, 362); ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = PALETTE.brightGold; ctx.stroke();
      // Blazing crimson third eye
      ctx.fillStyle = '#FF3B2F';
      ctx.beginPath();
      ctx.arc(240, 170, 7, 0, Math.PI * 2);
      ctx.arc(272, 170, 7, 0, Math.PI * 2);
      ctx.arc(256, 152, 7, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // NORTH WALL: GOUGED WEEPING EYES + GOLDEN BARRIER (刮面)
      ctx.fillStyle = '#3A1814';
      ctx.beginPath(); ctx.ellipse(256, 170, 34, 24, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = PALETTE.gugeCinnabar;
      ctx.lineWidth = 4;
      for (let t = -20; t <= 20; t += 10) {
        ctx.beginPath(); ctx.moveTo(256 + t, 172); ctx.lineTo(256 + t, 224); ctx.stroke();
      }
    }

    // Label banner at bottom in stylized gold
    ctx.fillStyle = 'rgba(26,23,24,0.82)';
    ctx.fillRect(146, 456, 220, 34);
    ctx.strokeStyle = PALETTE.butterGold;
    ctx.lineWidth = 2;
    ctx.strokeRect(146, 456, 220, 34);
    ctx.fillStyle = PALETTE.brightGold;
    ctx.font = 'bold 22px serif';
    ctx.textAlign = 'center';
    const labelMap = {
      east: '东壁 · 正插立约',
      west: '西壁 · 大旱毁碑',
      south: '南壁 · 倒插逆仪',
      north: '北壁 · 泣血刮目',
    };
    ctx.fillText(labelMap[wall], 256, 480);
  }

  const tex = toTexture(c, 1, 1);
  cache.set(key, tex);
  return tex;
}

/**
 * TAL-01 伏藏咒轮纹理（用于 3D 石壁 Shader_MantraReveal）
 */
export function getMantraWheelTexture(mantraId: string): THREE.CanvasTexture {
  const key = `mantra_${mantraId}`;
  if (cache.has(key)) return cache.get(key)!;
  const [c, ctx] = makeCanvas(512, 512);
  ctx.clearRect(0, 0, 512, 512);

  const cx = 256, cy = 256;

  // Outer ritual rings
  ctx.strokeStyle = '#F2C14E';
  ctx.lineWidth = 6;
  ctx.beginPath(); ctx.arc(cx, cy, 228, 0, Math.PI * 2); ctx.stroke();
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(cx, cy, 192, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.arc(cx, cy, 132, 0, Math.PI * 2); ctx.stroke();

  // 8 directional points & stylized geometric Tibetan-inspired strokes in ring
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    ctx.save();
    ctx.translate(cx + Math.cos(a) * 210, cy + Math.sin(a) * 210);
    ctx.rotate(a + Math.PI / 2);
    ctx.strokeStyle = i % 2 === 0 ? '#E0A83B' : '#D94336';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(-10, -8); ctx.lineTo(10, -8);
    ctx.moveTo(0, -8); ctx.lineTo(0, 10);
    ctx.arc(0, 2, 7, 0, Math.PI);
    ctx.stroke();
    ctx.restore();
  }

  // 8 lotus petals around inner circle
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(a);
    ctx.strokeStyle = '#E0A83B';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(-26, -134);
    ctx.quadraticCurveTo(0, -184, 26, -134);
    ctx.stroke();
    ctx.restore();
  }

  // Central seed syllable strokes from MANTRA_GLYPHS
  const def = MANTRA_GLYPHS[mantraId] ?? MANTRA_GLYPHS.MANTRA_HUM;
  ctx.strokeStyle = '#FF5540';
  ctx.lineWidth = 16;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (const stroke of def.strokes) {
    ctx.beginPath();
    stroke.forEach(([nx, ny], idx) => {
      const px = cx + (nx - 0.5) * 210;
      const py = cy + (ny - 0.5) * 210;
      if (idx === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    });
    ctx.stroke();
  }
  // Golden core line inside cinnabar stroke
  ctx.strokeStyle = '#FFE08A';
  ctx.lineWidth = 5;
  for (const stroke of def.strokes) {
    ctx.beginPath();
    stroke.forEach(([nx, ny], idx) => {
      const px = cx + (nx - 0.5) * 210;
      const py = cy + (ny - 0.5) * 210;
      if (idx === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    });
    ctx.stroke();
  }

  const tex = toTexture(c, 1, 1);
  cache.set(key, tex);
  return tex;
}

/**
 * TAL-02 驱邪镇煞咒条纹理 (Dharani Warding Strip)
 */
export function getDharaniStripTexture(isTashiLinen = false): THREE.CanvasTexture {
  const key = isTashiLinen ? 'tashi_strip' : 'dharani_strip';
  if (cache.has(key)) return cache.get(key)!;
  const [c, ctx] = makeCanvas(256, 512);

  // Rough bone-white Tibetan paper / ochre linen
  ctx.fillStyle = isTashiLinen ? '#D9C8A4' : PALETTE.boneWhite;
  ctx.fillRect(18, 12, 220, 488);

  // Hand-cut jagged ink edge
  ctx.strokeStyle = '#1A1718';
  ctx.lineWidth = 5;
  ctx.strokeRect(20, 14, 216, 484);

  // Cinnabar woodblock double inner border
  ctx.strokeStyle = PALETTE.gugeCinnabar;
  ctx.lineWidth = 4;
  ctx.strokeRect(34, 28, 188, 456);

  // Crimson bone-dust smudges
  ctx.fillStyle = 'rgba(200,50,38,0.22)';
  ctx.beginPath(); ctx.arc(62, 160, 28, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(192, 360, 32, 0, Math.PI * 2); ctx.fill();

  // Top lotus crest
  ctx.strokeStyle = PALETTE.gugeCinnabar;
  ctx.lineWidth = 4;
  ctx.beginPath(); ctx.arc(128, 76, 26, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(100, 76); ctx.lineTo(156, 76); ctx.moveTo(128, 48); ctx.lineTo(128, 104); ctx.stroke();

  // Stylized vertical geometric Tibetan-inspired calligraphy column
  ctx.strokeStyle = isTashiLinen ? PALETTE.gugeCinnabar : '#1A1718';
  ctx.lineWidth = 6;
  ctx.lineCap = 'round';
  for (let row = 0; row < 6; row++) {
    const y = 134 + row * 52;
    ctx.beginPath();
    ctx.moveTo(78, y); ctx.lineTo(178, y);
    ctx.moveTo(128, y); ctx.lineTo(128, y + 30);
    ctx.arc(128, y + 20, 18, 0, Math.PI * 1.4);
    ctx.stroke();
  }

  // Red binding cord across center waist
  ctx.strokeStyle = '#B8261E';
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.moveTo(14, 256); ctx.lineTo(242, 262);
  ctx.moveTo(14, 268); ctx.lineTo(242, 252);
  ctx.stroke();

  const tex = toTexture(c, 1, 1);
  cache.set(key, tex);
  return tex;
}

/**
 * TAL-03 降魔镇伏咒轮纹理 (Circular Khorlo Seal with iron nails & crossed vajra)
 */
export function getKhorloSealTexture(): THREE.CanvasTexture {
  const key = 'khorlo_seal';
  if (cache.has(key)) return cache.get(key)!;
  const [c, ctx] = makeCanvas(512, 512);
  ctx.clearRect(0, 0, 512, 512);

  const cx = 256, cy = 256;
  // Circular bone-white parchment disc
  ctx.fillStyle = PALETTE.boneWhite;
  ctx.beginPath(); ctx.arc(cx, cy, 224, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#1A1718';
  ctx.lineWidth = 8;
  ctx.stroke();

  // Cinnabar concentric rings
  ctx.strokeStyle = PALETTE.gugeCinnabar;
  ctx.lineWidth = 12;
  ctx.beginPath(); ctx.arc(cx, cy, 200, 0, Math.PI * 2); ctx.stroke();
  ctx.lineWidth = 5;
  ctx.beginPath(); ctx.arc(cx, cy, 152, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.arc(cx, cy, 98, 0, Math.PI * 2); ctx.stroke();

  // Crossed Vajra center
  ctx.fillStyle = PALETTE.gugeCinnabar;
  ctx.strokeStyle = '#1A1718';
  ctx.lineWidth = 4;
  for (let i = 0; i < 4; i++) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate((i * Math.PI) / 2);
    ctx.beginPath();
    ctx.moveTo(-14, -22); ctx.lineTo(-24, -84); ctx.lineTo(0, -96); ctx.lineTo(24, -84); ctx.lineTo(14, -22);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
  ctx.fillStyle = PALETTE.butterGold;
  ctx.beginPath(); ctx.arc(cx, cy, 24, 0, Math.PI * 2); ctx.fill(); ctx.stroke();

  // 6 Iron Nail Pins around perimeter
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const x = cx + Math.cos(a) * 224;
    const y = cy + Math.sin(a) * 224;
    ctx.fillStyle = '#4B525A';
    ctx.beginPath(); ctx.arc(x, y, 12, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#1A1718'; ctx.lineWidth = 3; ctx.stroke();
  }

  const tex = toTexture(c, 1, 1);
  cache.set(key, tex);
  return tex;
}

/**
 * 五款藏戏与羌姆法舞面具纹理 (05_面具_藏戏与羌姆法舞五款面具表.png)
 */
export function getOperaMaskTexture(
  kind: 'wenba' | 'skull' | 'red' | 'deer' | 'buffalo' | 'buffalo_true' | 'buffalo_fake'
): THREE.CanvasTexture {
  const key = `mask_${kind}`;
  if (cache.has(key)) return cache.get(key)!;
  const [c, ctx] = makeCanvas(256, 256);
  ctx.clearRect(0, 0, 256, 256);

  const cx = 128, cy = 132;
  const baseFill =
    kind === 'wenba' ? PALETTE.wenbaBlue :
    kind === 'skull' ? PALETTE.boneWhite :
    kind === 'red' ? PALETTE.gugeCinnabar :
    kind === 'deer' ? '#D49E54' :
    '#2B4E69'; // buffalo

  // Face silhouette
  ctx.fillStyle = baseFill;
  ctx.strokeStyle = '#1A1718';
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.ellipse(cx, cy, 82, 96, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  if (kind === 'wenba') {
    // Cowrie shell crown + sun/moon + golden beard
    for (let i = -3; i <= 3; i++) {
      ctx.fillStyle = PALETTE.boneWhite;
      ctx.beginPath(); ctx.arc(cx + i * 20, 48 + Math.abs(i) * 5, 9, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    }
    ctx.fillStyle = PALETTE.butterGold;
    ctx.beginPath(); ctx.arc(cx, 76, 12, 0, Math.PI * 2); ctx.fill();
    // Hollow dark eyeholes
    ctx.fillStyle = '#0F0D0E';
    ctx.beginPath(); ctx.ellipse(92, 118, 20, 12, -0.1, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(164, 118, 20, 12, 0.1, 0, Math.PI * 2); ctx.fill();
    // Golden beard strokes
    ctx.strokeStyle = PALETTE.butterGold; ctx.lineWidth = 6;
    for (let x = 84; x <= 172; x += 14) {
      ctx.beginPath(); ctx.moveTo(x, 196); ctx.lineTo(x + (x - 128) * 0.15, 246); ctx.stroke();
    }
  } else if (kind === 'skull') {
    // Deep hollow skull eyes + grinning teeth
    ctx.fillStyle = '#141112';
    ctx.beginPath(); ctx.arc(92, 116, 22, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(164, 116, 22, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.moveTo(128, 134); ctx.lineTo(116, 162); ctx.lineTo(140, 162); ctx.closePath(); ctx.fill();
    ctx.fillStyle = PALETTE.boneWhite;
    ctx.fillRect(88, 178, 80, 26);
    ctx.strokeStyle = '#1A1718'; ctx.lineWidth = 4;
    ctx.strokeRect(88, 178, 80, 26);
    for (let x = 100; x < 168; x += 14) {
      ctx.beginPath(); ctx.moveTo(x, 178); ctx.lineTo(x, 204); ctx.stroke();
    }
  } else if (kind === 'red') {
    // Wrathful 3-eyed red protector with skull crown & fangs
    ctx.fillStyle = PALETTE.boneWhite;
    ctx.beginPath(); ctx.arc(92, 122, 18, 0, Math.PI * 2); ctx.arc(164, 122, 18, 0, Math.PI * 2); ctx.arc(128, 86, 13, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#1A1718';
    ctx.beginPath(); ctx.arc(92, 122, 8, 0, Math.PI * 2); ctx.arc(164, 122, 8, 0, Math.PI * 2); ctx.arc(128, 86, 6, 0, Math.PI * 2); ctx.fill();
    // Fanged mouth
    ctx.fillStyle = '#2B0A08';
    ctx.fillRect(84, 170, 88, 30);
    ctx.fillStyle = PALETTE.boneWhite;
    ctx.beginPath(); ctx.moveTo(94, 170); ctx.lineTo(102, 194); ctx.lineTo(110, 170); ctx.fill();
    ctx.beginPath(); ctx.moveTo(146, 170); ctx.lineTo(154, 194); ctx.lineTo(162, 170); ctx.fill();
  } else if (kind === 'deer') {
    // Sacred white-ochre deer with antlers & golden swirl forehead
    ctx.strokeStyle = '#6B492A'; ctx.lineWidth = 10;
    ctx.beginPath(); ctx.moveTo(94, 48); ctx.lineTo(62, 8); ctx.moveTo(76, 28); ctx.lineTo(96, 14); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(162, 48); ctx.lineTo(194, 8); ctx.moveTo(180, 28); ctx.lineTo(160, 14); ctx.stroke();
    ctx.strokeStyle = PALETTE.gugeCinnabar; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(128, 86, 16, 0, Math.PI * 1.7); ctx.stroke();
    ctx.fillStyle = '#1A1718';
    ctx.beginPath(); ctx.ellipse(92, 128, 16, 12, 0, 0, Math.PI * 2); ctx.ellipse(164, 128, 16, 12, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#3B281B';
    ctx.beginPath(); ctx.ellipse(128, 186, 24, 14, 0, 0, Math.PI * 2); ctx.fill();
  } else {
    // Water Buffalo (Normal / True Turquoise Ripple / Fake Bleeding Cinnabar)
    ctx.strokeStyle = '#4B3E33'; ctx.lineWidth = 14;
    ctx.beginPath(); ctx.arc(76, 70, 48, Math.PI * 0.65, Math.PI * 1.45); ctx.stroke();
    ctx.beginPath(); ctx.arc(180, 70, 48, -Math.PI * 0.45, Math.PI * 0.35); ctx.stroke();

    ctx.fillStyle = PALETTE.boneWhite;
    ctx.beginPath(); ctx.arc(92, 124, 16, 0, Math.PI * 2); ctx.arc(164, 124, 16, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#1A1718';
    ctx.beginPath(); ctx.arc(92, 124, 7, 0, Math.PI * 2); ctx.arc(164, 124, 7, 0, Math.PI * 2); ctx.fill();

    ctx.strokeStyle = PALETTE.butterGold; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(72, 102); ctx.quadraticCurveTo(96, 86, 118, 104); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(184, 102); ctx.quadraticCurveTo(160, 86, 138, 104); ctx.stroke();

    if (kind === 'buffalo_true') {
      // Glowing oxidized turquoise Lu water ripples! (Left #4 true mask!)
      ctx.strokeStyle = PALETTE.glowTurquoise;
      ctx.lineWidth = 6;
      ctx.beginPath(); ctx.arc(128, 86, 22, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.arc(128, 86, 10, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(76, 162); ctx.quadraticCurveTo(128, 186, 180, 162); ctx.stroke();
    } else if (kind === 'buffalo_fake') {
      // Bleeding cinnabar cracks!
      ctx.strokeStyle = '#FF2A1F';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(86, 60); ctx.lineTo(118, 138); ctx.lineTo(96, 208);
      ctx.moveTo(168, 72); ctx.lineTo(140, 148); ctx.lineTo(164, 212);
      ctx.stroke();
    }
  }

  const tex = toTexture(c, 1, 1);
  cache.set(key, tex);
  return tex;
}

/**
 * 第二幕 2D 扁平降维愤怒相神像 Sprite (步出墙体，被刮去脸，烈焰背光)
 */
export function getMuralDeitySpriteTexture(): THREE.CanvasTexture {
  const key = 'sprite_mural_deity';
  if (cache.has(key)) return cache.get(key)!;
  const [c, ctx] = makeCanvas(512, 512);
  ctx.clearRect(0, 0, 512, 512);

  // Blazing cinnabar & gold flame mandorla
  for (let i = 0; i < 20; i++) {
    const a = (i / 20) * Math.PI * 2;
    const rx = 205, ry = 232;
    ctx.fillStyle = i % 2 === 0 ? PALETTE.gugeCinnabar : PALETTE.flameOrange;
    ctx.beginPath();
    ctx.moveTo(256, 256);
    ctx.lineTo(256 + Math.cos(a) * rx, 256 + Math.sin(a) * ry);
    ctx.lineTo(256 + Math.cos(a + 0.25) * (rx * 0.72), 256 + Math.sin(a + 0.25) * (ry * 0.72));
    ctx.closePath();
    ctx.fill();
  }

  // Multi-arms
  ctx.strokeStyle = '#1A1718';
  ctx.lineWidth = 22;
  ctx.lineCap = 'round';
  for (const s of [-1, 1]) {
    for (let j = 0; j < 3; j++) {
      ctx.beginPath();
      ctx.moveTo(256 + s * 40, 220 + j * 28);
      ctx.lineTo(256 + s * (165 + j * 14), 145 + j * 75);
      ctx.stroke();
      ctx.strokeStyle = PALETTE.butterGold;
      ctx.lineWidth = 4;
      ctx.stroke();
      ctx.strokeStyle = '#1A1718';
      ctx.lineWidth = 22;
    }
  }

  // Deep indigo / cinnabar wrathful body
  ctx.fillStyle = PALETTE.oxidizedIndigo;
  ctx.strokeStyle = PALETTE.butterGold;
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.ellipse(256, 286, 84, 114, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Legs striding out of wall
  ctx.fillStyle = PALETTE.oxidizedIndigo;
  ctx.beginPath();
  ctx.moveTo(210, 360); ctx.lineTo(148, 468); ctx.lineTo(192, 474); ctx.lineTo(240, 386); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(302, 360); ctx.lineTo(364, 468); ctx.lineTo(320, 474); ctx.lineTo(272, 386); ctx.closePath(); ctx.fill(); ctx.stroke();

  // Head + Skull Crown + Horrifying Gouged Bleeding Face!
  ctx.fillStyle = PALETTE.gugeCinnabar;
  ctx.beginPath(); ctx.arc(256, 152, 52, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  for (let s = -2; s <= 2; s++) {
    ctx.fillStyle = PALETTE.boneWhite;
    ctx.beginPath(); ctx.arc(256 + s * 20, 96 + Math.abs(s) * 5, 11, 0, Math.PI * 2); ctx.fill();
  }
  // Gouged-out scratch hollow
  ctx.fillStyle = '#1A1718';
  ctx.beginPath(); ctx.ellipse(256, 154, 34, 28, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#FF3828';
  ctx.lineWidth = 4;
  for (let y = 136; y <= 172; y += 9) {
    ctx.beginPath(); ctx.moveTo(224, y); ctx.lineTo(288, y + 4); ctx.stroke();
  }

  const tex = toTexture(c, 1, 1);
  cache.set(key, tex);
  return tex;
}

/**
 * 第四幕 无光照纯平面 2D【赞影骑士 (Tsan)】Sprite (红甲红马 + 描金 + 卷云烈焰)
 */
export function getTsanRiderSpriteTexture(): THREE.CanvasTexture {
  const key = 'sprite_tsan_rider';
  if (cache.has(key)) return cache.get(key)!;
  const [c, ctx] = makeCanvas(512, 512);
  ctx.clearRect(0, 0, 512, 512);

  // Swirling 2D cinnabar flame trails behind rider
  ctx.fillStyle = 'rgba(200,50,38,0.85)';
  ctx.strokeStyle = PALETTE.butterGold;
  ctx.lineWidth = 3;
  for (let i = 0; i < 6; i++) {
    ctx.beginPath();
    ctx.moveTo(220 + i * 26, 210 + i * 16);
    ctx.bezierCurveTo(320, 120 + i * 32, 410, 260 + i * 18, 488, 175 + i * 36);
    ctx.bezierCurveTo(395, 290 + i * 22, 310, 195 + i * 28, 220 + i * 26, 250 + i * 16);
    ctx.fill();
    ctx.stroke();
  }

  // Crimson Horse Body & Reared Legs (flat 2D Thangka silhouette!)
  ctx.fillStyle = PALETTE.gugeCinnabar;
  ctx.strokeStyle = PALETTE.butterGold;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.ellipse(252, 326, 108, 52, -0.1, 0, Math.PI * 2);
  ctx.fill(); ctx.stroke();

  // Horse neck & head (facing left)
  ctx.beginPath();
  ctx.moveTo(170, 305); ctx.lineTo(118, 218); ctx.lineTo(78, 245); ctx.lineTo(95, 272); ctx.lineTo(148, 328); ctx.closePath();
  ctx.fill(); ctx.stroke();

  // 4 Galloping Legs
  const legs = [
    [[168, 345], [108, 390], [116, 442]],
    [[192, 355], [156, 416], [174, 466]],
    [[318, 352], [358, 415], [336, 468]],
    [[340, 340], [398, 396], [422, 448]],
  ];
  ctx.lineWidth = 18;
  ctx.lineCap = 'round';
  ctx.strokeStyle = PALETTE.gugeCinnabar;
  for (const pts of legs) {
    ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]); ctx.lineTo(pts[1][0], pts[1][1]); ctx.lineTo(pts[2][0], pts[2][1]); ctx.stroke();
    ctx.strokeStyle = PALETTE.butterGold; ctx.lineWidth = 3; ctx.stroke();
    ctx.strokeStyle = PALETTE.gugeCinnabar; ctx.lineWidth = 18;
  }

  // Red-Armored Tsan Warrior torso + wrathful helmet
  ctx.fillStyle = '#B82118';
  ctx.strokeStyle = PALETTE.butterGold;
  ctx.lineWidth = 4;
  ctx.beginPath(); ctx.rect(210, 178, 72, 108); ctx.fill(); ctx.stroke();
  // Head + flaming red hair + horned helm
  ctx.beginPath(); ctx.arc(246, 146, 32, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  // Eyes blazing gold
  ctx.fillStyle = PALETTE.brightGold;
  ctx.beginPath(); ctx.arc(234, 144, 5, 0, Math.PI * 2); ctx.arc(256, 144, 5, 0, Math.PI * 2); ctx.fill();

  // Long Ritual Spear thrust forward-left
  ctx.strokeStyle = PALETTE.brightGold;
  ctx.lineWidth = 7;
  ctx.beginPath(); ctx.moveTo(310, 232); ctx.lineTo(44, 104); ctx.stroke();
  ctx.fillStyle = PALETTE.boneWhite;
  ctx.beginPath(); ctx.moveTo(24, 94); ctx.lineTo(66, 98); ctx.lineTo(54, 124); ctx.closePath(); ctx.fill();

  const tex = toTexture(c, 1, 1);
  cache.set(key, tex);
  return tex;
}

/**
 * 第五幕终局【黑金朱砂多臂无明巨影】Sprite (对应 06_山顶_崩塌王宫与无明巨影终局.png)
 */
export function getAvidyaColossusTexture(): THREE.CanvasTexture {
  const key = 'sprite_avidya_colossus';
  if (cache.has(key)) return cache.get(key)!;
  const [c, ctx] = makeCanvas(512, 512);
  ctx.clearRect(0, 0, 512, 512);

  // Towering cinnabar fire halo behind Black Thangka deity
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    ctx.fillStyle = i % 2 === 0 ? PALETTE.gugeCinnabar : PALETTE.flameOrange;
    ctx.beginPath();
    ctx.moveTo(256, 265);
    ctx.lineTo(256 + Math.cos(a) * 246, 265 + Math.sin(a) * 242);
    ctx.lineTo(256 + Math.cos(a + 0.2) * 180, 265 + Math.sin(a + 0.2) * 180);
    ctx.closePath();
    ctx.fill();
  }

  // Six radiating pitch-charcoal arms outlined in pure gold, holding vajra/phurba/axe
  for (const side of [-1, 1]) {
    for (let j = 0; j < 3; j++) {
      ctx.strokeStyle = '#141112';
      ctx.lineWidth = 28;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(256 + side * 52, 236 + j * 34);
      ctx.lineTo(256 + side * (174 + (j === 1 ? 26 : 0)), 142 + j * 86);
      ctx.stroke();
      ctx.strokeStyle = PALETTE.brightGold;
      ctx.lineWidth = 4;
      ctx.stroke();

      // Golden weapon silhouette
      ctx.fillStyle = PALETTE.brightGold;
      ctx.beginPath();
      ctx.arc(256 + side * (186 + (j === 1 ? 26 : 0)), 134 + j * 86, 15, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Main Black Thangka charcoal-black torso with intricate gold jewelry
  ctx.fillStyle = '#120F11';
  ctx.strokeStyle = PALETTE.brightGold;
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.ellipse(256, 330, 108, 148, 0, 0, Math.PI * 2);
  ctx.fill(); ctx.stroke();

  // Golden necklaces & Kapala blood bowl at chest
  ctx.strokeStyle = PALETTE.butterGold;
  ctx.lineWidth = 4;
  ctx.beginPath(); ctx.arc(256, 240, 64, 0.2, Math.PI - 0.2); ctx.stroke();
  ctx.beginPath(); ctx.arc(256, 270, 82, 0.2, Math.PI - 0.2); ctx.stroke();
  ctx.fillStyle = PALETTE.boneWhite;
  ctx.beginPath(); ctx.arc(256, 304, 34, 0, Math.PI); ctx.fill(); ctx.stroke();
  ctx.fillStyle = PALETTE.gugeCinnabar;
  ctx.beginPath(); ctx.ellipse(256, 304, 30, 10, 0, 0, Math.PI * 2); ctx.fill();

  // Triple Wrathful Heads + Five-Skull Crown
  for (const offset of [-48, 48, 0]) {
    ctx.fillStyle = '#141112';
    ctx.strokeStyle = PALETTE.brightGold;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(256 + offset, 168 + (offset === 0 ? -6 : 6), offset === 0 ? 52 : 34, 0, Math.PI * 2);
    ctx.fill(); ctx.stroke();
  }
  // Skull crown
  for (let s = -2; s <= 2; s++) {
    ctx.fillStyle = PALETTE.boneWhite;
    ctx.beginPath(); ctx.arc(256 + s * 22, 104 + Math.abs(s) * 6, 12, 0, Math.PI * 2); ctx.fill();
  }
  // Fierce golden-cinnabar eyes & fanged mouth on central head
  ctx.fillStyle = '#FFDF6B';
  ctx.beginPath();
  ctx.arc(236, 160, 9, 0, Math.PI * 2);
  ctx.arc(276, 160, 9, 0, Math.PI * 2);
  ctx.arc(256, 138, 8, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = PALETTE.gugeCinnabar;
  ctx.beginPath(); ctx.ellipse(256, 188, 24, 12, 0, 0, Math.PI * 2); ctx.fill();

  const tex = toTexture(c, 1, 1);
  cache.set(key, tex);
  return tex;
}
