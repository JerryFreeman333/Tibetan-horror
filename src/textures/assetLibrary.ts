import * as THREE from 'three'; import { MANTRA_GLYPHS } from '../data/narrative'; const loader = new THREE.TextureLoader(); const texCache = new Map<string, THREE.Texture>();
export function releaseUnusedTextures(...scenes: THREE.Scene[]) {
  const active = new Set<THREE.Texture>();
  for (const scene of scenes) scene.traverse(object => { if (!('material' in object) || !(object.material instanceof THREE.ShaderMaterial)) return;
    for (const uniform of Object.values(object.material.uniforms)) if (uniform.value instanceof THREE.Texture) active.add(uniform.value); });
  for (const [key, texture] of texCache) if (!active.has(texture)) { texture.dispose(); texCache.delete(key); } }
let maxAnisotropy = 4;
export type ArtAssetKey =
  | 'wall_ochre' | 'floor_flagstone' | 'timber_painted' | 'mural_full_east' | 'mural_full_south' | 'mural_weathered' | 'cave_tsatsa' | 'zada_cliff' | 'sky_twilight' | 'sky_noon' | 'sky_apocalypse'
  | 'fp_butter_lamp' | 'fp_damaru' | 'fp_phurba' | 'fp_oxygen' | 'fp_talisman' | 'sprite_deity_gouged' | 'sprite_avidya_colossus' | 'sprite_tsan' | 'sprite_rolangs' | 'sprite_gu_front'
  | 'mask_wenba' | 'mask_skull' | 'mask_red' | 'mask_deer' | 'mask_buffalo' | 'tal_khorlo' | 'tal_strip' | 'tal_sungwa';
export function setTextureAnisotropy(aniso: number): void { maxAnisotropy = Math.min(4, Math.max(1, aniso)); texCache.forEach((t) => { t.anisotropy = maxAnisotropy; }); }
export function loadArtTexture(key: ArtAssetKey, repeatX = 1, repeatY = 1, mirrored = false): THREE.Texture {
  const cacheKey = `${key}_${repeatX}_${repeatY}_${mirrored ? 1 : 0}`; const hit = texCache.get(cacheKey); if (hit) return hit; const isSprite = /^(fp|sprite|mask|tal)_/.test(key); const tex = loader.load(`./tex/${key}.webp`);
  tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = maxAnisotropy;
  if (isSprite) {
    tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
  } else { tex.wrapS = tex.wrapT = mirrored ? THREE.MirroredRepeatWrapping : THREE.RepeatWrapping; tex.repeat.set(repeatX, repeatY); } texCache.set(cacheKey, tex); return tex; }
export function getMantraWheelTexture(mantraId: string): THREE.CanvasTexture {
  const key = `mantra_${mantraId}`; const hit = texCache.get(key) as THREE.CanvasTexture | undefined; if (hit) return hit; const c = document.createElement('canvas'); c.width = c.height = 256; const ctx = c.getContext('2d')!;
  const cx = 128, cy = 128, turn = Math.PI * 2; for (const [r, w] of [[114, 3], [96, 1.5], [66, 1.5]] as const) { ctx.strokeStyle = '#F2C14E'; ctx.lineWidth = w; ctx.beginPath(); ctx.arc(cx, cy, r, 0, turn); ctx.stroke(); }
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * turn; ctx.save(); ctx.translate(cx + Math.cos(a) * 105, cy + Math.sin(a) * 105); ctx.rotate(a + Math.PI / 2); ctx.strokeStyle = i % 2 === 0 ? '#E0A83B' : '#D94336'; ctx.lineWidth = 2; ctx.beginPath();
    ctx.moveTo(-5, -4); ctx.lineTo(5, -4); ctx.moveTo(0, -4); ctx.lineTo(0, 5); ctx.arc(0, 1, 3.5, 0, Math.PI); ctx.stroke(); ctx.restore(); }
  for (let i = 0; i < 8; i++) {
    ctx.save(); ctx.translate(cx, cy); ctx.rotate((i / 8) * turn); ctx.strokeStyle = '#E0A83B'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(-13, -67); ctx.quadraticCurveTo(0, -92, 13, -67); ctx.stroke(); ctx.restore(); }
  const def = MANTRA_GLYPHS[mantraId] ?? MANTRA_GLYPHS.MANTRA_HUM; ctx.lineCap = ctx.lineJoin = 'round';
  for (const [col, w] of [['#FF5540', 8], ['#FFE08A', 2.5]] as const) {
    ctx.strokeStyle = col; ctx.lineWidth = w;
    for (const stroke of def.strokes) { ctx.beginPath(); stroke.forEach(([nx, ny], i) => { const px = cx + (nx - 0.5) * 105, py = cy + (ny - 0.5) * 105; if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py); }); ctx.stroke(); } }
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.needsUpdate = true; texCache.set(key, tex); return tex; }
