import { ActId, InventoryState, PhysiologyState } from '../data/types'; import { MANTRA_GLYPHS, READABLE_NOTES } from '../data/narrative'; type CodexTab = 'inventory' | 'mantras' | 'notes' | 'acts';
const folios = { inventory: ['དམར་ས་མ་རིག་པ། · 象萨伏藏', '卷一 · 器舆'], mantras: ['གསང་བའི་གཏེར་མ།', '卷二 · 真言'], notes: ['ཞང་ས་རྫོང་གི་ལམ་ཡིག', '卷三 · 残录'], acts: ['ཞང་ས་རྫོང་།', '卷四 · 显境'], };
const ACTS_META: Array<[ActId, string, string, string]> = [ [5, '第五幕 · 山顶崩塌王宫', '第四十九日正午', '第五幕 · 崩塌王宫坛城（第四十九日正午）'], [4, '第四幕 · 扎达绝壁白庙', '白昼红影', '第四幕 · 扎达绝壁与白庙（白昼红影）'], [3, '第三幕 · 废弃藏戏台', '十二秒鼓钹', '第三幕 · 废弃藏戏台（十二秒鼓钹 × 三面具）'],
  [2, '第二幕 · 红庙壁画殿', '临界显影', '第二幕 · 红庙壁画殿（临界显影 × 四壁咒轮）'], [1, '第一幕 · 干尸洞与暗河', '矮门与镇魔密室', '第一幕 · 干尸洞、镇魔密室与鲁神暗河'], [0, '序　幕 · 暴雪无人营', '海拔四千二百米', '序幕 · 暴雪无人营'], ];
export class PattraCodexUI {
  private overlay = document.getElementById('codex-overlay')!; private spreadEl = document.getElementById('codex-spread')!; private crawlLayer = document.getElementById('codex-crawl-layer')!; private activeTab: CodexTab = 'inventory';
  public isOpen = false; private unlockedNotes = new Set<string>(); private unlockedMantras = new Set<string>();
  constructor(
    private getState: () => { act: ActId; inventory: InventoryState; physiology: PhysiologyState }, private onJumpAct: (act: ActId) => void, private onSetTestOxygen: (val: number) => void, private onClose: () => void
  ) {
    document.querySelectorAll('.codex-tab').forEach((btn) => btn.addEventListener('click', () => { const t = (btn as HTMLElement).dataset.tab as CodexTab; if (!t) return; this.activeTab = t;
      document.querySelectorAll('.codex-tab').forEach((b) => b.classList.toggle('active', b === btn)); this.render(); }));
    document.getElementById('codex-close-btn')!.addEventListener('click', () => this.close()); }
  public unlockNote(id: string): void { this.unlockedNotes.add(id); }
  public unlockMantra(id: string): void { this.unlockedMantras.add(id); }
  public open(tab?: CodexTab): void {
    if (tab) { this.activeTab = tab; document.querySelectorAll('.codex-tab').forEach((b) => b.classList.toggle('active', (b as HTMLElement).dataset.tab === tab)); } this.isOpen = true; this.overlay.classList.remove('hidden');
    this.render(); }
  public close(): void { if (!this.isOpen) return; this.isOpen = false; this.overlay.classList.add('hidden'); this.crawlLayer.innerHTML = ''; this.onClose(); }
  public render(): void {
    const { act, inventory: inv, physiology } = this.getState(); const [title, number] = folios[this.activeTab];
    document.getElementById('folio-title')!.textContent = title; document.getElementById('folio-number')!.textContent = number; this.spreadEl.scrollTop = 0; const corrupt = physiology.bloodOxygen < 20;
    const glyphs = ['༄', '༅', 'ཧཱུྃ', 'ཨོཾ', 'ཨཱཿ', '❖', 'ༀ', '༃']; this.crawlLayer.innerHTML = corrupt ? Array.from({ length: 16 }, (_, i) =>
          `<span class="crawling-glyph" style="left:${(i * 19 + 7) % 92}%;top:${(i * 29 + 5) % 88}%;animation-delay:${(i * 0.23) % 2.4}s">${glyphs[i % 8]}</span>`).join('') : '';
    if (this.activeTab === 'inventory') {
      const oxy = physiology.bloodOxygen > 45 ? '气息平稳 · 常态视界' : physiology.bloodOxygen >= 25 ? '临界缺氧 · 黑唐卡描金' : '重度无明 · 符咒反噬';
      const relics: Array<[boolean, string, string, string]> = [ [inv.hasLamp, 'fp_butter_lamp', '黄铜酥油灯', inv.hasLamp ? (inv.lampLit ? '燃亮中 · L 熄灯' : '已吹灭 · L 点亮') : '尚未寻获'],
        [inv.hasDamaru, 'fp_damaru', '达玛鲁手鼓', inv.hasDamaru ? 'R / 右键 声波显影' : '位于红庙祭坛'], [inv.phurbaOwned > 0, 'fp_phurba', `青铜金刚橛 (${inv.phurbaHeld}/${inv.phurbaOwned})`, '先描咒再钉展开 5 米结界'],
        [inv.dharaniStrips > 0, 'tal_strip', `驱邪咒条 ×${inv.dharaniStrips}`, 'T 拍附矮门阻挡 18 秒'], [inv.khorloSeals > 0, 'tal_khorlo', `降魔咒轮 ×${inv.khorloSeals}`, 'K 永久锁死暗河鲁眼'],
        [inv.hasSungwa && !inv.sungwaBurned, 'tal_sungwa', '松瓦护身咒包', inv.sungwaBurned ? '已自燃护主化灰' : inv.hasSungwa ? '腰间佩戴 · 自动护主' : '尚未寻获'], [inv.hasWenbaMask, 'mask_wenba', '温巴蓝面具', inv.hasWenbaMask ? 'M 佩戴伪装 · 耗氧×2' : '位于第三幕戏台'],
        [true, 'fp_oxygen', `气瓶 ${Math.round(inv.oxygenPressure)}% · ${(inv.oxygenPressure * 0.15).toFixed(1)} MPa`, `按住 F 吸氧 · ${oxy}`], ];
      this.spreadEl.innerHTML = ` <div class="codex-page left-page"><h3 class="page-heading">随身法器与伏藏符咒</h3><div class="relic-grid">
          ${relics.map(([ok, img, name, desc]) => `<div class="relic-card ${ok ? '' : 'locked'}"><img src="./tex/${img}.webp" class="relic-thumb" alt="${name}"/><div><div class="relic-name">${name}</div><div class="relic-desc">${desc}</div></div></div>`).join('')}
        </div></div> <div class="codex-page right-page"><h3 class="page-heading">象萨王城垂直攀升图 · 斯巴霍咒印</h3><div class="elevation-diagram">
          ${ACTS_META.map(([id, title, sub]) => `<div class="elev-row ${act === id ? 'current' : ''}"><span>${title}</span><em>${sub}</em></div>`).join('')}
        </div><div class="sipa-plate-row"> <img src="./tex/tal_sipa.webp" class="sipa-art-thumb" style="${corrupt ? 'transform:rotate(137deg);filter:contrast(1.35)' : ''}" alt="斯巴霍九宫母图"/>
          <div class="sipa-caption"><strong>TAL-04 斯巴霍九宫咒印</strong><br/>${corrupt ? '【重度无明干扰：九宫方位正在错位旋转！】' : '对照红庙四壁：东壁正插立约 → 西壁大旱毁碑 → 南壁倒插逆仪 → 北壁泣血刮目。'}</div>
        </div></div>`;
    } else if (this.activeTab === 'mantras') {
      const cards = Object.entries(MANTRA_GLYPHS).map(([id, g]) => { const u = this.unlockedMantras.has(id);
        return `<div class="mantra-entry ${u ? '' : 'locked'}"><div><span class="mantra-code">${g.code}</span><span class="mantra-name">${u ? g.name : '未拓印之伏藏真言'}</span></div><div class="mantra-phonetic">${u ? g.phonetic : '临界缺氧（45%–25%）蘸朱砂描摹解锁'}</div><p class="mantra-meaning">${u ? g.meaning : '……石皮剥落，墨迹未显……'}</p></div>`;
      }).join(''); this.spreadEl.innerHTML = `<div class="codex-page left-page"><h3 class="page-heading">伏藏真言解密手稿</h3><div class="mantra-list">${cards}</div></div>
        <div class="codex-page right-page"><h3 class="page-heading">镇伏符咒田野图版</h3><img src="./tex/talisman_overview.webp" class="codex-art-plate" alt="伏藏秘咒与符咒设计总览"/>
        <p class="plate-caption">临界缺氧（45%–25%）激起黑唐卡描金视界，蘸朱砂描摹石壁种子字后钉入金刚橛，可展开方圆五米结界阵。血氧跌破 20% 时一切物理符咒皆遭无明反噬。</p></div>`;
    } else if (this.activeTab === 'notes') {
      const items = Object.entries(READABLE_NOTES).map(([id, n]) => { const has = this.unlockedNotes.has(id);
        return `<div class="note-entry ${has ? '' : 'locked'}"><div class="note-entry-title">${n.title} <span>${n.act}</span></div><div class="note-entry-body">${has ? n.body.replace(/\n/g, '<br/>') : '（探索途中尚未拾取）'}</div></div>`;
      }).join(''); this.spreadEl.innerHTML = `<div class="codex-page full-span"><h3 class="page-heading">顾怀安科考录音与田野残页</h3><div class="notes-scroll">${items}</div></div>`;
    } else {
      const jumps = [...ACTS_META].reverse().map(([id, , , full]) => `<button class="minimal-paper-btn jump-act-btn" data-act="${id}">${full}</button>`).join('');
      this.spreadEl.innerHTML = `<div class="codex-page left-page"><h3 class="page-heading">全五幕场景直达</h3><div class="jump-list">${jumps}</div></div>
        <div class="codex-page right-page"><h3 class="page-heading">血氧 / 中阴 GLSL Shader 三阶段实测</h3><img src="./tex/shader_ref.webp" class="codex-art-plate" alt="血氧中阴Shader三阶段演进"/> <div class="shader-test-row">
          <button class="minimal-paper-btn oxy-test-btn" data-oxy="92">92% 高血氧 · 铁线重彩</button> <button class="minimal-paper-btn oxy-test-btn" data-oxy="34">34% 临界态 · 黑唐卡描金</button>
          <button class="minimal-paper-btn oxy-test-btn" data-oxy="14">14% 重度无明 · 朱砂卷云</button>
        </div></div>`;
      this.spreadEl.querySelectorAll('.jump-act-btn').forEach((b) => b.addEventListener('click', () => { this.close(); this.onJumpAct(Number((b as HTMLElement).dataset.act) as ActId); }));
      this.spreadEl.querySelectorAll('.oxy-test-btn').forEach((b) => b.addEventListener('click', () => { this.onSetTestOxygen(Number((b as HTMLElement).dataset.oxy)); this.render(); })); }
  }
}
