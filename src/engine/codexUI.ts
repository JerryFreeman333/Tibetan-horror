import { ActId, InventoryState, PhysiologyState } from '../data/types';
import { MANTRA_GLYPHS, READABLE_NOTES } from '../data/narrative';

type CodexTab = 'inventory' | 'mantras' | 'notes' | 'acts';

/**
 * 博物馆级藏纸贝叶经图鉴 UI (遵循 DESIGN.md：极简留白 + 1px 朱砂线 + 真实概念图与手绘插画)
 */
export class PattraCodexUI {
  private overlay: HTMLElement;
  private spreadEl: HTMLElement;
  private crawlLayer: HTMLElement;
  private activeTab: CodexTab = 'inventory';
  public isOpen = false;

  private unlockedNotes = new Set<string>();
  private unlockedMantras = new Set<string>();

  constructor(
    private getState: () => {
      act: ActId;
      inventory: InventoryState;
      physiology: PhysiologyState;
    },
    private onJumpAct: (act: ActId) => void,
    private onSetTestOxygen: (val: number) => void,
    private onClose: () => void
  ) {
    this.overlay = document.getElementById('codex-overlay')!;
    this.spreadEl = document.getElementById('codex-spread')!;
    this.crawlLayer = document.getElementById('codex-crawl-layer')!;

    document.querySelectorAll('.codex-tab').forEach((btn) => {
      btn.addEventListener('click', () => {
        const t = (btn as HTMLElement).dataset.tab as CodexTab;
        if (!t) return;
        this.activeTab = t;
        document.querySelectorAll('.codex-tab').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        this.render();
      });
    });

    document.getElementById('codex-close-btn')!.addEventListener('click', () => this.close());
  }

  public unlockNote(id: string): void {
    this.unlockedNotes.add(id);
  }

  public unlockMantra(id: string): void {
    this.unlockedMantras.add(id);
  }

  public open(tab?: CodexTab): void {
    if (tab) {
      this.activeTab = tab;
      document.querySelectorAll('.codex-tab').forEach((b) => {
        b.classList.toggle('active', (b as HTMLElement).dataset.tab === tab);
      });
    }
    this.isOpen = true;
    this.overlay.classList.remove('hidden');
    this.render();
  }

  public close(): void {
    if (!this.isOpen) return;
    this.isOpen = false;
    this.overlay.classList.add('hidden');
    this.crawlLayer.innerHTML = '';
    this.onClose();
  }

  public render(): void {
    const { act, inventory, physiology } = this.getState();
    const isCorrupt = physiology.bloodOxygen < 20;

    // TAL-08 Severe Avidya (<20% O2): Ink glyphs detach from paper margins and crawl!
    this.crawlLayer.innerHTML = '';
    if (isCorrupt) {
      const glyphs = ['༄', '༅', 'ཧཱུྃ', 'ཨོཾ', 'ཨཱཿ', '❖', 'ༀ', '༃'];
      for (let i = 0; i < 16; i++) {
        const span = document.createElement('span');
        span.className = 'crawling-glyph';
        span.textContent = glyphs[i % glyphs.length];
        span.style.left = `${(i * 19 + 7) % 92}%`;
        span.style.top = `${(i * 29 + 5) % 88}%`;
        span.style.animationDelay = `${(i * 0.23) % 2.4}s`;
        this.crawlLayer.appendChild(span);
      }
    }

    if (this.activeTab === 'inventory') {
      const oxyStatus =
        physiology.bloodOxygen > 45
          ? '气息平稳 · 常态视界'
          : physiology.bloodOxygen >= 25
          ? '临界缺氧 · 黑唐卡描金'
          : '重度无明 · 符咒反噬';

      const sipaRot = isCorrupt ? 'transform: rotate(137deg); filter: contrast(1.35);' : '';

      this.spreadEl.innerHTML = `
        <div class="codex-page left-page">
          <h3 class="page-heading">随身法器与伏藏符咒</h3>
          <div class="relic-grid">
            <div class="relic-card ${inventory.hasLamp ? '' : 'locked'}">
              <img src="./textures/sprites/fp_butter_lamp.png" class="relic-thumb" alt="酥油灯" />
              <div>
                <div class="relic-name">黄铜酥油灯</div>
                <div class="relic-desc">${inventory.hasLamp ? (inventory.lampLit ? '燃亮中 · L 熄灯' : '已吹灭 · L 点亮') : '尚未寻获'}</div>
              </div>
            </div>
            <div class="relic-card ${inventory.hasDamaru ? '' : 'locked'}">
              <img src="./textures/sprites/fp_damaru.png" class="relic-thumb" alt="达玛鲁" />
              <div>
                <div class="relic-name">达玛鲁手鼓</div>
                <div class="relic-desc">${inventory.hasDamaru ? 'R / 右键 声波显影' : '位于红庙祭坛'}</div>
              </div>
            </div>
            <div class="relic-card ${inventory.phurbaOwned > 0 ? '' : 'locked'}">
              <img src="./textures/sprites/fp_phurba.png" class="relic-thumb" alt="金刚橛" />
              <div>
                <div class="relic-name">青铜金刚橛 (${inventory.phurbaHeld}/${inventory.phurbaOwned})</div>
                <div class="relic-desc">先描咒再钉展开 5 米结界</div>
              </div>
            </div>
            <div class="relic-card ${inventory.dharaniStrips > 0 ? '' : 'locked'}">
              <img src="./textures/sprites/tal_strip.png" class="relic-thumb" alt="驱邪咒条" />
              <div>
                <div class="relic-name">驱邪咒条 ×${inventory.dharaniStrips}</div>
                <div class="relic-desc">T 拍附矮门阻挡 18 秒</div>
              </div>
            </div>
            <div class="relic-card ${inventory.khorloSeals > 0 ? '' : 'locked'}">
              <img src="./textures/sprites/tal_khorlo.png" class="relic-thumb" alt="降魔咒轮" />
              <div>
                <div class="relic-name">降魔咒轮 ×${inventory.khorloSeals}</div>
                <div class="relic-desc">K 永久锁死暗河鲁眼</div>
              </div>
            </div>
            <div class="relic-card ${inventory.hasSungwa && !inventory.sungwaBurned ? '' : 'locked'}">
              <img src="./textures/sprites/tal_sungwa.png" class="relic-thumb" alt="松瓦咒包" />
              <div>
                <div class="relic-name">松瓦护身咒包</div>
                <div class="relic-desc">${inventory.sungwaBurned ? '已自燃护主化灰' : inventory.hasSungwa ? '腰间佩戴 · 自动护主' : '尚未寻获'}</div>
              </div>
            </div>
            <div class="relic-card ${inventory.hasWenbaMask ? '' : 'locked'}">
              <img src="./textures/sprites/mask_wenba.png" class="relic-thumb" alt="温巴蓝面具" />
              <div>
                <div class="relic-name">温巴蓝面具</div>
                <div class="relic-desc">${inventory.hasWenbaMask ? 'M 佩戴伪装 · 耗氧×2' : '位于第三幕戏台'}</div>
              </div>
            </div>
            <div class="relic-card">
              <img src="./textures/sprites/fp_oxygen.png" class="relic-thumb" alt="氧气瓶" />
              <div>
                <div class="relic-name">便携氧气 (余 ${inventory.oxygenCharges})</div>
                <div class="relic-desc">F 吸氧 · ${oxyStatus}</div>
              </div>
            </div>
          </div>
        </div>
        <div class="codex-page right-page">
          <h3 class="page-heading">象萨王城垂直攀升图 · 斯巴霍咒印</h3>
          <div class="elevation-diagram">
            <div class="elev-row ${act === 5 ? 'current' : ''}"><span>第五幕 · 山顶崩塌王宫</span><em>第四十九日正午</em></div>
            <div class="elev-row ${act === 4 ? 'current' : ''}"><span>第四幕 · 扎达绝壁白庙</span><em>白昼红影</em></div>
            <div class="elev-row ${act === 3 ? 'current' : ''}"><span>第三幕 · 废弃藏戏台</span><em>十二秒鼓钹</em></div>
            <div class="elev-row ${act === 2 ? 'current' : ''}"><span>第二幕 · 红庙壁画殿</span><em>临界显影</em></div>
            <div class="elev-row ${act === 1 ? 'current' : ''}"><span>第一幕 · 干尸洞与暗河</span><em>矮门与镇魔密室</em></div>
            <div class="elev-row ${act === 0 ? 'current' : ''}"><span>序　幕 · 暴雪无人营</span><em>海拔四千二百米</em></div>
          </div>
          <div class="sipa-plate-row">
            <img src="./textures/extracted/tal_sipa.jpg" class="sipa-art-thumb" style="${sipaRot}" alt="斯巴霍九宫母图" />
            <div class="sipa-caption">
              <strong>TAL-04 斯巴霍九宫咒印</strong><br/>
              ${isCorrupt ? '【重度无明干扰：九宫方位正在错位旋转！】' : '对照红庙四壁：东壁正插立约 → 西壁大旱毁碑 → 南壁倒插逆仪 → 北壁泣血刮目。'}
            </div>
          </div>
        </div>
      `;
    } else if (this.activeTab === 'mantras') {
      const allIds = Object.keys(MANTRA_GLYPHS);
      const cards = allIds
        .map((id) => {
          const g = MANTRA_GLYPHS[id];
          const unlocked = this.unlockedMantras.has(id);
          return `
            <div class="mantra-entry ${unlocked ? '' : 'locked'}">
              <div><span class="mantra-code">${g.code}</span><span class="mantra-name">${unlocked ? g.name : '未拓印之伏藏真言'}</span></div>
              <div class="mantra-phonetic">${unlocked ? g.phonetic : '临界缺氧（45%–25%）蘸朱砂描摹解锁'}</div>
              <p class="mantra-meaning">${unlocked ? g.meaning : '……石皮剥落，墨迹未显……'}</p>
            </div>
          `;
        })
        .join('');

      this.spreadEl.innerHTML = `
        <div class="codex-page left-page">
          <h3 class="page-heading">伏藏真言解密手稿</h3>
          <div class="mantra-list">${cards}</div>
        </div>
        <div class="codex-page right-page">
          <h3 class="page-heading">镇伏符咒田野图版</h3>
          <img src="./art/talisman_overview.jpg" class="codex-art-plate" alt="伏藏秘咒与符咒设计总览" />
          <p class="plate-caption">
            临界缺氧（45%–25%）激起黑唐卡描金视界，蘸朱砂描摹石壁种子字后钉入金刚橛，可展开方圆五米结界阵。血氧跌破 20% 时一切物理符咒皆遭无明反噬。
          </p>
        </div>
      `;
    } else if (this.activeTab === 'notes') {
      const noteIds = Object.keys(READABLE_NOTES);
      const items = noteIds
        .map((id) => {
          const n = READABLE_NOTES[id];
          const has = this.unlockedNotes.has(id);
          return `
            <div class="note-entry ${has ? '' : 'locked'}">
              <div class="note-entry-title">${n.title} <span>${n.act}</span></div>
              <div class="note-entry-body">${has ? n.body.replace(/\n/g, '<br/>') : '（探索途中尚未拾取）'}</div>
            </div>
          `;
        })
        .join('');

      this.spreadEl.innerHTML = `
        <div class="codex-page full-span">
          <h3 class="page-heading">顾怀安科考录音与田野残页</h3>
          <div class="notes-scroll">${items}</div>
        </div>
      `;
    } else {
      this.spreadEl.innerHTML = `
        <div class="codex-page left-page">
          <h3 class="page-heading">全五幕场景直达</h3>
          <div class="jump-list">
            <button class="minimal-paper-btn jump-act-btn" data-act="0">序幕 · 暴雪无人营</button>
            <button class="minimal-paper-btn jump-act-btn" data-act="1">第一幕 · 干尸洞、镇魔密室与鲁神暗河</button>
            <button class="minimal-paper-btn jump-act-btn" data-act="2">第二幕 · 红庙壁画殿（临界显影 × 四壁咒轮）</button>
            <button class="minimal-paper-btn jump-act-btn" data-act="3">第三幕 · 废弃藏戏台（十二秒鼓钹 × 三面具）</button>
            <button class="minimal-paper-btn jump-act-btn" data-act="4">第四幕 · 扎达绝壁与白庙（白昼红影）</button>
            <button class="minimal-paper-btn jump-act-btn" data-act="5">第五幕 · 崩塌王宫坛城（第四十九日正午）</button>
          </div>
        </div>
        <div class="codex-page right-page">
          <h3 class="page-heading">血氧 / 中阴 GLSL Shader 三阶段实测</h3>
          <img src="./art/shader_ref.jpg" class="codex-art-plate" alt="血氧中阴Shader三阶段演进" />
          <div class="shader-test-row">
            <button class="minimal-paper-btn oxy-test-btn" data-oxy="92">92% 高血氧 · 铁线重彩</button>
            <button class="minimal-paper-btn oxy-test-btn" data-oxy="34">34% 临界态 · 黑唐卡描金</button>
            <button class="minimal-paper-btn oxy-test-btn" data-oxy="14">14% 重度无明 · 朱砂卷云</button>
          </div>
        </div>
      `;

      this.spreadEl.querySelectorAll('.jump-act-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
          const target = Number((btn as HTMLElement).dataset.act) as ActId;
          this.close();
          this.onJumpAct(target);
        });
      });
      this.spreadEl.querySelectorAll('.oxy-test-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
          const val = Number((btn as HTMLElement).dataset.oxy);
          this.onSetTestOxygen(val);
          this.render();
        });
      });
    }
  }
}
