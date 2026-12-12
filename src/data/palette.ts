import * as THREE from 'three';

/**
 * 《赤土无明》古格矿彩色盘 (Visual Bible Color Script)
 * 严禁纯黑 (#000000) 叠底阴影，必须色相偏移 (Hue Shifting)
 */
export const PALETTE = {
  // 现实基底色 (Reality Base - 65%)
  zadaOchre: '#C69C6D',       // 扎达赭黄
  realgarEarth: '#9E7347',    // 雄黄土
  deepEarth: '#6D4B2E',       // 夯土深赭
  boneWhite: '#E6DCC8',       // 风化骨白 / 藏纸米白
  warmPaper: '#DDD0B5',       // 藏纸泛黄

  // 暗部与负空间 (Dark & Negative Space - 20%)
  smokedCharcoal: '#1A1718',  // 烟熏炭黑 (Black Thangka matte base)
  oxidizedIndigo: '#1D2736',  // 氧化靛蓝 (Dark shadows & river)
  deepIndigo: '#121926',      // 深靛暗部

  // 情绪与危险色 (Emotion & Danger - 10%)
  gugeCinnabar: '#C83226',    // 古格朱砂
  darkAgate: '#7A1915',       // 暗血玛瑙
  flameOrange: '#D85A28',     // 唐卡烈焰橘

  // 视觉锚点色 (Visual Anchor - 5%)
  butterGold: '#E0A83B',      // 酥油金箔
  brightGold: '#F4CE6A',      // 描金高光
  oxidizedTurquoise: '#2A7B76', // 氧化松石 (Lu eyes & bronze patina)
  glowTurquoise: '#4AC4B8',   // 发光松石青
  modernSlate: '#5A6978',     // 林川现代科考冷灰蓝
  wenbaBlue: '#23446D',       // 温巴蓝面具藏青
  prayerYellow: '#D4A438',
  prayerGreen: '#376B4E',
} as const;

export const COLORS = {
  zadaOchre: new THREE.Color(PALETTE.zadaOchre),
  realgarEarth: new THREE.Color(PALETTE.realgarEarth),
  deepEarth: new THREE.Color(PALETTE.deepEarth),
  boneWhite: new THREE.Color(PALETTE.boneWhite),
  smokedCharcoal: new THREE.Color(PALETTE.smokedCharcoal),
  oxidizedIndigo: new THREE.Color(PALETTE.oxidizedIndigo),
  deepIndigo: new THREE.Color(PALETTE.deepIndigo),
  gugeCinnabar: new THREE.Color(PALETTE.gugeCinnabar),
  darkAgate: new THREE.Color(PALETTE.darkAgate),
  flameOrange: new THREE.Color(PALETTE.flameOrange),
  butterGold: new THREE.Color(PALETTE.butterGold),
  brightGold: new THREE.Color(PALETTE.brightGold),
  oxidizedTurquoise: new THREE.Color(PALETTE.oxidizedTurquoise),
  glowTurquoise: new THREE.Color(PALETTE.glowTurquoise),
  modernSlate: new THREE.Color(PALETTE.modernSlate),
  wenbaBlue: new THREE.Color(PALETTE.wenbaBlue),
};
