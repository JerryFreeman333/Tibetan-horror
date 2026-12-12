import * as THREE from 'three';

const loader = new THREE.TextureLoader();
const texCache = new Map<string, THREE.Texture>();
let maxAnisotropy = 4;

export function setTextureAnisotropy(aniso: number): void {
  maxAnisotropy = Math.min(8, Math.max(1, aniso));
  texCache.forEach((t) => {
    t.anisotropy = maxAnisotropy;
  });
}

export type ArtAssetKey =
  // Seamless Nano Banana architectural & environmental textures
  | 'wall_ochre'
  | 'floor_flagstone'
  | 'timber_painted'
  | 'mural_full_east'
  | 'mural_full_south'
  | 'mural_weathered'
  | 'cave_tsatsa'
  | 'zada_cliff'
  // Panoramic Nano Banana sky domes
  | 'sky_twilight'
  | 'sky_noon'
  | 'sky_apocalypse'
  // Studio RGBA transparent PNG sprites (First-person viewmodels, entities, masks, talismans)
  | 'fp_butter_lamp'
  | 'fp_damaru'
  | 'fp_phurba'
  | 'fp_oxygen'
  | 'fp_talisman'
  | 'sprite_deity_gouged'
  | 'sprite_avidya_colossus'
  | 'sprite_tsan'
  | 'sprite_rolangs'
  | 'sprite_gu_front'
  | 'mask_wenba'
  | 'mask_skull'
  | 'mask_red'
  | 'mask_deer'
  | 'mask_buffalo'
  | 'tal_khorlo'
  | 'tal_strip'
  | 'tal_sungwa';

const ASSET_PATHS: Record<ArtAssetKey, string> = {
  wall_ochre: './textures/nb/tex_wall_ochre.jpg',
  floor_flagstone: './textures/nb/tex_floor_flagstone.jpg',
  timber_painted: './textures/nb/tex_timber_painted.jpg',
  mural_full_east: './textures/nb/tex_mural_full_east.jpg',
  mural_full_south: './textures/nb/tex_mural_full_south.jpg',
  mural_weathered: './textures/nb/tex_mural_weathered.jpg',
  cave_tsatsa: './textures/nb/tex_cave_tsatsa.jpg',
  zada_cliff: './textures/nb/tex_zada_cliff.jpg',

  sky_twilight: './textures/nb/sky_twilight.jpg',
  sky_noon: './textures/nb/sky_noon.jpg',
  sky_apocalypse: './textures/nb/sky_apocalypse.jpg',

  fp_butter_lamp: './textures/sprites/fp_butter_lamp.png',
  fp_damaru: './textures/sprites/fp_damaru.png',
  fp_phurba: './textures/sprites/fp_phurba.png',
  fp_oxygen: './textures/sprites/fp_oxygen.png',
  fp_talisman: './textures/sprites/fp_talisman.png',
  sprite_deity_gouged: './textures/sprites/sprite_deity_gouged.png',
  sprite_avidya_colossus: './textures/sprites/sprite_avidya_colossus.png',
  sprite_tsan: './textures/sprites/sprite_tsan.png',
  sprite_rolangs: './textures/sprites/sprite_rolangs.png',
  sprite_gu_front: './textures/sprites/sprite_gu_front.png',
  mask_wenba: './textures/sprites/mask_wenba.png',
  mask_skull: './textures/sprites/mask_skull.png',
  mask_red: './textures/sprites/mask_red.png',
  mask_deer: './textures/sprites/mask_deer.png',
  mask_buffalo: './textures/sprites/mask_buffalo.png',
  tal_khorlo: './textures/sprites/tal_khorlo.png',
  tal_strip: './textures/sprites/tal_strip.png',
  tal_sungwa: './textures/sprites/tal_sungwa.png',
};

export function loadArtTexture(
  key: ArtAssetKey,
  repeatX = 1,
  repeatY = 1,
  mirrored = false
): THREE.Texture {
  const cacheKey = `${key}_${repeatX}_${repeatY}_${mirrored ? 'm' : 'r'}`;
  if (texCache.has(cacheKey)) return texCache.get(cacheKey)!;

  const isSprite = ASSET_PATHS[key].endsWith('.png');
  const tex = loader.load(ASSET_PATHS[key]);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;

  if (isSprite) {
    tex.wrapS = THREE.ClampToEdgeWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
  } else if (mirrored) {
    tex.wrapS = THREE.MirroredRepeatWrapping;
    tex.wrapT = THREE.MirroredRepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
  } else {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
  }

  texCache.set(cacheKey, tex);
  return tex;
}

export function preloadCoreTextures(): void {
  const core: ArtAssetKey[] = [
    'wall_ochre',
    'floor_flagstone',
    'timber_painted',
    'mural_full_east',
    'mural_full_south',
    'mural_weathered',
    'cave_tsatsa',
    'zada_cliff',
    'fp_butter_lamp',
    'fp_damaru',
    'fp_phurba',
    'fp_oxygen',
    'fp_talisman',
  ];
  core.forEach((k) => loadArtTexture(k));
}
