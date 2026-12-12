import { MantraGlyphDef } from './types';

export interface VOLine {
  id: string;
  speaker: '林川' | '顾怀安' | '旁白';
  fx: string;
  text: string;
  durationSec: number;
}

export const VO_LINES: Record<string, VOLine> = {
  // === 序幕：暴雪无人营 ===
  VO_LIN_PRO_01: {
    id: 'VO_LIN_PRO_01', speaker: '林川', fx: '室外狂风',
    text: '（喘息）顾老师！——顾怀安老师！……信号早断了，帐篷都快埋平了。', durationSec: 4.5
  },
  VO_LIN_PRO_02: {
    id: 'VO_LIN_PRO_02', speaker: '林川', fx: '干声贴耳',
    text: '全站仪倒在雪里没收……老师平时比谁都爱惜仪器。（按键咔哒）', durationSec: 3.8
  },
  VO_GHA_TAPE_01: {
    id: 'VO_GHA_TAPE_01', speaker: '顾怀安', fx: '录音笔Lo-Fi',
    text: '九月九日，海拔四千二百米。干尸洞的碳十四年代集中在三百年前同一周，全无刀兵伤痕，遗骸皆五体投地朝向枯井……他们在等一个没敲响的钟点。', durationSec: 7.2
  },
  VO_LIN_PRO_03: {
    id: 'VO_LIN_PRO_03', speaker: '林川', fx: '干声贴耳',
    text: '平板主板冻裂了……还有便携氧气瓶。九月十七号，比撤离时间晚了整整四天。', durationSec: 4.2
  },
  VO_GHA_TAPE_04: {
    id: 'VO_GHA_TAPE_04', speaker: '顾怀安', fx: '录音笔Lo-Fi + 远方刚洞',
    text: '林川，别报警，也别往下走。干尸洞底下没有墓葬，那是一座停在第四十九天的钟。只要把三根镇水的钉子换个方向……小满就在门后面，我听见她敲鼓了。', durationSec: 7.5
  },
  VO_LIN_PRO_04: {
    id: 'VO_LIN_PRO_04', speaker: '林川', fx: '干声贴耳',
    text: '……老师，小满去年冬天就已经火化了。你到底在底下看见什么了……', durationSec: 4.0
  },
  VO_LIN_PRO_05: {
    id: 'VO_LIN_PRO_05', speaker: '林川', fx: '室外狂风→失重',
    text: '这底下居然有垂直暗道，绳结还是新的——等等，夯土酥了——呃啊！', durationSec: 4.0
  },

  // === 第一幕：底层干尸洞、镇魔密室与镇水暗河 ===
  VO_LIN_ACT1_01: {
    id: 'VO_LIN_ACT1_01', speaker: '林川', fx: '洞窟窄混响',
    text: '……完了，手电灯珠震碎了。空气怎么比上面还稀薄？石台上谁刚点着没多久的酥油灯？', durationSec: 4.8
  },
  VO_LIN_ACT1_02: {
    id: 'VO_LIN_ACT1_02', speaker: '林川', fx: '洞窟长混响',
    text: '这不对……尸体绕着枯井行五体投地大礼，两面墙全是骨灰擦擦泥塑。他们在求水，还是在求井底的东西别上来？', durationSec: 5.5
  },
  VO_LIN_ACT1_03: {
    id: 'VO_LIN_ACT1_03', speaker: '林川', fx: '干声贴耳',
    text: '“藏房的门修得这么矮，从来不是为了防风沙——是为了防屋里直立起来的东西迈过门槛。”……什么东西连腰都弯不了？', durationSec: 5.5
  },
  VO_LIN_ACT1_04: {
    id: 'VO_LIN_ACT1_04', speaker: '林川', fx: '洞窟长混响',
    text: '什么声音？！——靠，它站起来了！回一米一五的矮门！弯腰，快钻过去！', durationSec: 4.2
  },
  VO_LIN_ACT1_05: {
    id: 'VO_LIN_ACT1_05', speaker: '林川', fx: '洞窟窄混响',
    text: '它真过不来……脊梁像焊死了一样。可以用金刚橛钉进门框阵眼，或者贴上驱邪咒条封住门！', durationSec: 5.0
  },
  VO_LIN_ACT1_06: {
    id: 'VO_LIN_ACT1_06', speaker: '林川', fx: '干声贴耳',
    text: '……开什么玩笑。拔出金刚橛，后面那东西立刻就会醒。拔完就跑，别回头。', durationSec: 4.5
  },
  VO_LIN_ACT1_07: {
    id: 'VO_LIN_ACT1_07', speaker: '林川', fx: '缺氧耳鸣底噪',
    text: '视野边缘在发黑泛金线……石壁上浮出了伏藏咒轮。耳鸣怎么像有人在低音念经……', durationSec: 4.5
  },
  VO_GHA_ECHO_01: {
    id: 'VO_GHA_ECHO_01', speaker: '顾怀安', fx: '洞窟贴耳低语',
    text: '林川……别急着吸氧。吸了氧，你就只能看见破泥巴墙了。趁血氧临界，蘸朱砂描摹石壁上的种子字。', durationSec: 5.8
  },
  VO_LIN_ACT1_08: {
    id: 'VO_LIN_ACT1_08', speaker: '林川', fx: '缺氧耳鸣底噪',
    text: '老师？！……没人。高反幻听，绝对是缺氧了。', durationSec: 3.4
  },
  VO_LIN_ACT1_09: {
    id: 'VO_LIN_ACT1_09', speaker: '林川', fx: '空旷溶洞混响',
    text: '“水下有鲁，触之生疮，惊之夺魄”……水面松石眼纹在睁合！眼纹亮起时立刻停步屏息，或用降魔咒轮将其永久锁死。', durationSec: 6.0
  },
  VO_LIN_ACT1_10: {
    id: 'VO_LIN_ACT1_10', speaker: '林川', fx: '空旷溶洞混响',
    text: '空青霉素瓶子，还有绷带上的渗血……老师在这儿碰了黑水。', durationSec: 3.8
  },
  VO_GHA_TAPE_02: {
    id: 'VO_GHA_TAPE_02', speaker: '顾怀安', fx: '录音笔Lo-Fi',
    text: '九月十三，我手背起泡了，但不疼。刚才在红庙吹灭灯血氧掉得很低，我看见壁画上的脸回来了……而且我在低音诵经里，听见小满喊了我一声“爸”。', durationSec: 7.0
  },
  VO_LIN_ACT1_11: {
    id: 'VO_LIN_ACT1_11', speaker: '林川', fx: '空旷溶洞混响',
    text: '……红庙。老师，你撑住，我马上上去找你。', durationSec: 3.5
  },

  // === 第二幕：中层红庙壁画殿 ===
  VO_LIN_ACT2_01: {
    id: 'VO_LIN_ACT2_01', speaker: '林川', fx: '高耸大殿混响',
    text: '古格红庙形制，朱砂和青金石一点没褪色。但这些护法神像的脸……是当年有人拿铁器硬生生剜掉的。', durationSec: 5.5
  },
  VO_LIN_ACT2_02: {
    id: 'VO_LIN_ACT2_02', speaker: '林川', fx: '高耸大殿混响',
    text: '“他们在害怕画里的东西看见自己正在干什么”……先屏息把血氧压进临界态，摇响达玛鲁震落泥皮，再描摹四壁底座的伏藏种子字！', durationSec: 6.2
  },
  VO_LIN_ACT2_03: {
    id: 'VO_LIN_ACT2_03', speaker: '林川', fx: '缺氧耳鸣底噪',
    text: '墙面在渗朱砂！三百年前的镇水壁画显形了，底座咒轮也亮起了金线！', durationSec: 4.5
  },
  VO_GHA_ECHO_02: {
    id: 'VO_GHA_ECHO_02', speaker: '顾怀安', fx: '双声道叠音',
    text: '以净水供鲁，以清风安赞……哼，求了三百年，大旱来的时候，山神和水神救过谁？', durationSec: 5.0
  },
  VO_LIN_ACT2_04: {
    id: 'VO_LIN_ACT2_04', speaker: '林川', fx: '缺氧耳鸣底噪',
    text: '大旱断水……末代赞普和破戒咒师砸了镇水碑，把金刚橛倒插进了坛城！', durationSec: 4.5
  },
  VO_GHA_ECHO_03: {
    id: 'VO_GHA_ECHO_03', speaker: '顾怀安', fx: '双声道叠音',
    text: '把杵倒过来插……只要不迈过第四十九天，死去的人就还没走远。', durationSec: 4.5
  },
  VO_LIN_ACT2_05: {
    id: 'VO_LIN_ACT2_05', speaker: '林川', fx: '缺氧耳鸣底噪',
    text: '北壁僧侣是为阻止血祭才剜掉护法眼睛！四枚种子字全已补全，快去北门坛城把镇水阵重新正过来！', durationSec: 5.5
  },
  VO_LIN_ACT2_06: {
    id: 'VO_LIN_ACT2_06', speaker: '林川', fx: '缺氧耳鸣底噪 + 氧气面罩',
    text: '墙里的壁画神像……它走出来了？！快吸氧！别直视它被刮掉的脸！绕着木柱冲向北门！', durationSec: 5.5
  },
  VO_GHA_ECHO_04: {
    id: 'VO_GHA_ECHO_04', speaker: '顾怀安', fx: '洞窟长混响',
    text: '别往回拨！林川！你把镇水阵摆正了，门就关上了！你不能把她关在外面！', durationSec: 4.8
  },
  VO_LIN_ACT2_07: {
    id: 'VO_LIN_ACT2_07', speaker: '林川', fx: '干声贴耳',
    text: '（剧烈喘息）……差点真留在画里了。门后还有老师的录音笔 03。', durationSec: 4.0
  },
  VO_GHA_TAPE_03: {
    id: 'VO_GHA_TAPE_03', speaker: '顾怀安', fx: '录音笔Lo-Fi',
    text: '九月十五！我破译了伏藏！象萨城是末代赞普强行把时间钉死在了第四十九天！小满走了还不到一年，只要把钟拨回那一天……', durationSec: 6.5
  },
  VO_LIN_ACT2_08: {
    id: 'VO_LIN_ACT2_08', speaker: '林川', fx: '干声贴耳',
    text: '……老师，你不是着魔了，你是太想留住她了。前面……怎么会有藏戏的鼓声？', durationSec: 4.5
  },

  // === 第三幕：中上层废弃露天藏戏台 ===
  VO_GHA_ACT3_01: {
    id: 'VO_GHA_ACT3_01', speaker: '顾怀安', fx: '空旷庭院混响',
    text: '……风马不落坡哟，枯井不映月……四十九日鼓不停，归人莫过河……', durationSec: 5.0
  },
  VO_LIN_ACT3_01: {
    id: 'VO_LIN_ACT3_01', speaker: '林川', fx: '空旷庭院混响',
    text: '老师？……顾老师！', durationSec: 2.2
  },
  VO_GHA_ACT3_02: {
    id: 'VO_GHA_ACT3_02', speaker: '顾怀安', fx: '空旷庭院混响',
    text: '嘘——林川，轻点声。阿吉拉姆开台，象萨人死前把最后一折《扎西》撕了。戏不唱完，神就不走，魂就不散……', durationSec: 6.2
  },
  VO_LIN_ACT3_02: {
    id: 'VO_LIN_ACT3_02', speaker: '林川', fx: '空旷庭院混响',
    text: '老师，台下坐着的早就不是活人了！小满去年就已经走了，跟我下山吧！', durationSec: 4.5
  },
  VO_GHA_ACT3_04: {
    id: 'VO_GHA_ACT3_04', speaker: '顾怀安', fx: '双声道叠音',
    text: '下山去哪儿？回那个空房子看她书桌上的药瓶吗？戴上蓝面具，听鼓走路，听钹立定——别让台下的老伙计们，看出你是个活人。（哐——！）', durationSec: 7.0
  },
  VO_LIN_ACT3_03: {
    id: 'VO_LIN_ACT3_03', speaker: '林川', fx: '干声贴耳',
    text: '老师？！退路封死了！快拾取戏台上的【温巴蓝面具】并读《班主遗书》：左白鹿、中青牛、右赤面！', durationSec: 5.2
  },
  VO_LIN_ACT3_04: {
    id: 'VO_LIN_ACT3_04', speaker: '林川', fx: '温巴木面具',
    text: '气孔太小，血氧掉得极快……鼓动期潜行，铜钹炸响时绝对不可移动或转镜！', durationSec: 4.8
  },
  VO_GHA_ACT3_06: {
    id: 'VO_GHA_ACT3_06', speaker: '顾怀安', fx: '贴耳面具共鸣',
    text: '对……屏住气。隔着木头看世界，是不是清静多了？活着的人呼吸太重，会惊着他们的。', durationSec: 5.2
  },
  VO_LIN_ACT3_05: {
    id: 'VO_LIN_ACT3_05', speaker: '林川', fx: '干声贴耳',
    text: '金刚橛钉停断臂鼓了！全场静默十五秒，快拿走【神鹿面具】！', durationSec: 4.0
  },
  VO_GHA_ACT3_07: {
    id: 'VO_GHA_ACT3_07', speaker: '顾怀安', fx: '高空风声混响',
    text: '林川！你把鼓钉住了干什么？！鼓一停，这出戏就要往后翻页了！', durationSec: 4.2
  },
  VO_LIN_ACT3_06: {
    id: 'VO_LIN_ACT3_06', speaker: '林川', fx: '洞窟窄混响',
    text: '五张青牛面具形制一致……临界缺氧敲响达玛鲁——左数第四张浮现氧化松石镇水纹！顺手带走《扎西》送灵麻布符！', durationSec: 5.8
  },
  VO_GHA_ACT3_08: {
    id: 'VO_GHA_ACT3_08', speaker: '顾怀安', fx: '高空风声混响',
    text: '别找了……行吗？算老师求你。我一辈子没求过任何人……你不知道把一捧灰抱回家是什么滋味。', durationSec: 5.5
  },
  VO_LIN_ACT3_07: {
    id: 'VO_LIN_ACT3_07', speaker: '林川', fx: '干声贴耳',
    text: '……可我也不能看着你，跟着这城里的人一起烂在这里，老师。', durationSec: 4.2
  },
  VO_LIN_ACT3_08: {
    id: 'VO_LIN_ACT3_08', speaker: '林川', fx: '极低声气音',
    text: '避开头顶木缝里的眼睛……【红面护法面具】到手！三张全齐，回戏台悬梁按“左鹿、中牛、右红”归位并贴送灵符！', durationSec: 5.8
  },
  VO_LIN_ACT3_09: {
    id: 'VO_LIN_ACT3_09', speaker: '林川', fx: '温巴木面具→干声',
    text: '（戴蓝面具三击达玛鲁）白鹿引魂……青牛渡厄……戏唱完了，各位，安息吧。', durationSec: 5.5
  },
  VO_GHA_ACT3_09: {
    id: 'VO_GHA_ACT3_09', speaker: '顾怀安', fx: '双声道叠音 + 刚洞',
    text: '你竟然真把他们送走了？！好啊！那就别怪山神拦路！上面正午的太阳毒得很，走上来见识永不落幕的第四十九天！', durationSec: 6.2
  },

  // === 第四幕：白昼红影 ===
  VO_LIN_ACT4_01: {
    id: 'VO_LIN_ACT4_01', speaker: '林川', fx: '室外高空狂风',
    text: '呃——好刺眼！刚才戏台明明还是黄昏，外头怎么是正午的大太阳？！', durationSec: 4.2
  },
  VO_LIN_ACT4_02: {
    id: 'VO_LIN_ACT4_02', speaker: '林川', fx: '室外高空狂风',
    text: '刚洞尖啸和铜钦长号……山口那个扁平红影是【赞影骑士】！听见号声立刻躲到玛尼堆后蹲下，强制背对山口，严禁直视！', durationSec: 6.2
  },
  VO_LIN_ACT4_03: {
    id: 'VO_LIN_ACT4_03', speaker: '林川', fx: '室外高空狂风',
    text: '……铜钦停了，红影退了。不能停在这儿，山顶王宫就在白庙上面，快跑！', durationSec: 4.2
  },
  VO_LIN_ACT4_04: {
    id: 'VO_LIN_ACT4_04', speaker: '林川', fx: '室外高空狂风',
    text: '（剧烈咳嗽）……氧气见底了。老师，我上来了。', durationSec: 3.5
  },

  // === 第五幕：第四十九日正午与双结局 ===
  VO_GHA_ACT5_01: {
    id: 'VO_GHA_ACT5_01', speaker: '顾怀安', fx: '室外狂风 + 双声道',
    text: '你看天上，太阳悬在正中一寸都没挪过。只要钉死在这里，今天永远不会变成明天，疼得睡不着的孩子……也不会再走远。', durationSec: 6.5
  },
  VO_LIN_ACT5_01: {
    id: 'VO_LIN_ACT5_01', speaker: '林川', fx: '室外狂风',
    text: '老师，你回头看看山下！干尸跪了三百年，戏班坐了三百年——你留住的不是小满，你只是把她和你自己一起钉死在最痛苦的那一秒！', durationSec: 6.8
  },
  VO_GHA_ACT5_02: {
    id: 'VO_GHA_ACT5_02', speaker: '顾怀安', fx: '室外狂风（纯原声）',
    text: '你懂什么？！你签过病危通知书吗？！她才二十二岁……她连西藏都没跟我来过一次，说考完研要来扎达看红庙的壁画……', durationSec: 6.8
  },
  VO_LIN_ACT5_02: {
    id: 'VO_LIN_ACT5_02', speaker: '林川', fx: '室外狂风',
    text: '……老师，她生前最怕看见你这样……把面具摘下来！', durationSec: 3.8
  },
  VO_GHA_ACT5_03: {
    id: 'VO_GHA_ACT5_03', speaker: '顾怀安', fx: '面具闷响 + 铜钦共振',
    text: '既无净土可去，便永坠无明！来吧，林川——如果你不信，就站在这尊愤怒相面前，别躲，告诉我你看见的是不是幻觉！（提示：按 E 钉入金刚橛/符咒镇压 → 结局A；按 G 放下一切法器直视迈步并敲响达玛鲁 → 真结局B）', durationSec: 9.0
  },
  VO_LIN_END_A: {
    id: 'VO_LIN_END_A', speaker: '林川', fx: '狂风→僵冷干声',
    text: '封住……快封住它！……怎么转不动头了？好冷……我的手和脊梁像焊死了一样……', durationSec: 5.5
  },
  VO_GHA_END_A: {
    id: 'VO_GHA_END_A', speaker: '顾怀安', fx: '干枯微弱叹息',
    text: '……你还是怕了。抓紧那盏酥油灯吧，林川。从今天起……换你替我守着第四十九天了。', durationSec: 5.8
  },
  VO_LIN_END_B_01: {
    id: 'VO_LIN_END_B_01', speaker: '林川', fx: '澄澈风声',
    text: '中阴四十九日，所见烈火血海、愤怒威猛相……全是自身执念所造。我不躲了。', durationSec: 5.2
  },
  VO_GHA_END_B_01: {
    id: 'VO_GHA_END_B_01', speaker: '顾怀安', fx: '面具闷响',
    text: '你疯了？！别往前走！它在你头顶！把金刚橛捡起来！林川！！', durationSec: 4.5
  },
  VO_LIN_END_B_02: {
    id: 'VO_LIN_END_B_02', speaker: '林川', fx: '澄澈微风干声',
    text: '……老师，你看，它伤不了人。路通了……让她走吧。', durationSec: 4.8
  },
  VO_GHA_END_B_02: {
    id: 'VO_GHA_END_B_02', speaker: '顾怀安', fx: '极净微风（纯原声）',
    text: '……小满？……不疼了吗？（掩面失声痛哭）……爸不拦你了……路上冷，多穿点……爸……送你走……', durationSec: 6.8
  },

  // === 局内 Barks 与符咒专项语音 ===
  VO_LIN_SYS_OXY_LOW_01: {
    id: 'VO_LIN_SYS_OXY_LOW_01', speaker: '林川', fx: '缺氧耳鸣',
    text: '……气不够了，视野边上开始泛起黑唐卡金线了。', durationSec: 3.4
  },
  VO_LIN_SYS_OXY_CRIT_01: {
    id: 'VO_LIN_SYS_OXY_CRIT_01', speaker: '林川', fx: '拉风箱急喘',
    text: '不行……重度无明！符咒都在发黑渗血，得立刻按 F 吸氧！', durationSec: 4.0
  },
  VO_LIN_SYS_OXY_RECOVER: {
    id: 'VO_LIN_SYS_OXY_RECOVER', speaker: '林川', fx: '高压气阀嘶声',
    text: '（深吸氧气）……好多了，总算看清了。', durationSec: 3.0
  },
  VO_LIN_SYS_OXY_EMPTY: {
    id: 'VO_LIN_SYS_OXY_EMPTY', speaker: '林川', fx: '空阀咔哒',
    text: '见底了……没氧了。', durationSec: 2.5
  },
  VO_LIN_ITEM_PHURBA_PIN: {
    id: 'VO_LIN_ITEM_PHURBA_PIN', speaker: '林川', fx: '干声贴耳',
    text: '呃——金刚橛钉住了！趁现在走！', durationSec: 2.8
  },
  VO_LIN_ITEM_PHURBA_ARRAY: {
    id: 'VO_LIN_ITEM_PHURBA_ARRAY', speaker: '林川', fx: '金线嗡鸣',
    text: '咒轮与金刚橛共振了——方圆五米的黑唐卡金线结界展开！', durationSec: 3.8
  },
  VO_LIN_ITEM_PHURBA_PULL: {
    id: 'VO_LIN_ITEM_PHURBA_PULL', speaker: '林川', fx: '干声贴耳',
    text: '拔出来了——它立刻就会醒，快撤！', durationSec: 2.8
  },
  VO_LIN_ITEM_STRIP_WARD: {
    id: 'VO_LIN_ITEM_STRIP_WARD', speaker: '林川', fx: '符纸拍附',
    text: '驱邪咒条贴上了！能顶住起尸十几秒，快拉闸门！', durationSec: 3.4
  },
  VO_LIN_ITEM_SUNGWA_BURN: {
    id: 'VO_LIN_ITEM_SUNGWA_BURN', speaker: '林川', fx: '自燃呛咳',
    text: '（剧烈呛咳）腰间的松瓦咒包自燃护主了！黑烟呛得睁不开眼——快盲跑进掩体！', durationSec: 4.5
  },
  VO_LIN_ENV_FAKE_MASK: {
    id: 'VO_LIN_ENV_FAKE_MASK', speaker: '林川', fx: '洞窟窄混响',
    text: '呃！——不对，面具里头滚烫渗血，这张是诅咒赝品！', durationSec: 3.5
  },
  VO_LIN_ENV_WRONG_ORDER: {
    id: 'VO_LIN_ENV_WRONG_ORDER', speaker: '林川', fx: '倒放尖啸',
    text: '声音不对！三面具顺序挂反了——先撤下戏台！', durationSec: 3.6
  },
  VO_LIN_ENV_TSAN_PEEK: {
    id: 'VO_LIN_ENV_TSAN_PEEK', speaker: '林川', fx: '高空狂风',
    text: '不能直视赞影！眼睛发烫——立刻蹲下背过身去！', durationSec: 3.5
  },
  VO_LIN_ENV_MANTRA_CHAMBER: {
    id: 'VO_LIN_ENV_MANTRA_CHAMBER', speaker: '林川', fx: '洞窟窄混响',
    text: '这间镇魔密室满墙都是朱砂符咒和红绳铜铃……拿上驱邪咒条、降魔咒轮和松瓦护身咒包！', durationSec: 5.0
  },
};

export interface ReadableNote {
  id: string;
  title: string;
  act: string;
  body: string;
}

export const READABLE_NOTES: Record<string, ReadableNote> = {
  NOTE_TAPE_01: {
    id: 'NOTE_TAPE_01',
    title: '《科考录音笔 01 · 九月九日》',
    act: '序幕 · 暴雪无人营',
    body: '“九月九日，海拔四千二百米。象萨遗址底层裂隙初步测绘完毕……奇怪。干尸洞的碳十四年代集中在三百年前的同一周，但没有任何刀兵伤痕。所有遗骸面向枯井呈五体投地状……他们不是在躲避屠杀。他们在……等一个没敲响的钟点。”'
  },
  NOTE_TAPE_04: {
    id: 'NOTE_TAPE_04',
    title: '《科考录音笔 04 · 九月十七日》',
    act: '序幕 · 暴雪无人营',
    body: '“测绘队其他人都下撤了，挺好，他们听不懂这堵墙在说什么。林川，如果你找到这支笔，别报警，也别往下走。干尸洞底下没有墓葬，那是一座停在第四十九天的钟。只要把三根镇水的钉子换个方向，门就会重新朝里开……小满就在门后面，我听见她敲鼓了。”'
  },
  NOTE_FIELD_1: {
    id: 'NOTE_FIELD_1',
    title: '《顾怀安田野手记 · 残页一》',
    act: '第一幕 · 底层干尸洞',
    body: '“藏房的门修得这么矮（净高不过一米一五），从来不是为了防风沙——是为了防屋里直立起来的东西迈过门槛。\n起尸脊梁如铁焊死，既不能弯腰，亦难急转。若门楣松动，可先拍附【驱邪镇煞咒条】拖延十余秒，或以【青铜金刚橛】直刺门框阵眼；若先在临界缺氧态下以朱砂描摹【伏藏咒轮】再钉金刚橛，更能激发出方圆五米的黑唐卡金线结界。\n切记：一旦血氧跌破两成坠入重度无明，符纸将反噬渗血，万不可恋战。”'
  },
  NOTE_TAPE_02: {
    id: 'NOTE_TAPE_02',
    title: '《科考录音笔 02 · 九月十三日》',
    act: '第一幕 · 镇水暗河',
    body: '“九月十三。向导跑了，也好，省得吵。林川，千万别碰暗河里的黑水……水下有鲁，触之生疮，惊之夺魄。水面氧化松石眼纹睁开时必须原地静止屏息，或将【降魔镇伏咒轮】钉死坛城锁住水眼。\n我手背起泡了，但不疼。刚才在红庙吹灭灯血氧掉得很低，我看见壁画上的脸回来了……我在低音诵经里听见小满喊了我一声‘爸’。”'
  },
  NOTE_FIELD_2: {
    id: 'NOTE_FIELD_2',
    title: '《顾怀安壁画修复记录 · 残页二》',
    act: '第二幕 · 红庙壁画殿',
    body: '“古格红庙四壁护法神的面孔并非风化剥落，而是被铁器深剜两厘米。他们不是在亵渎神明——他们在害怕画里的东西看见自己正在干什么。\n对照【斯巴霍九宫咒印】：东壁立约正插杵、西壁大旱毁碑、南壁咒师倒插行逆仪、北壁僧侣泣血刮目。\n唯有将血氧压入临界（45%–25%），敲响【达玛鲁】剥开草泥表层，再以朱砂依次描摹四壁底座的‘身、语、意、界’四枚种子字，方能修正逆仪开启北门。”'
  },
  NOTE_TAPE_03: {
    id: 'NOTE_TAPE_03',
    title: '《科考录音笔 03 · 九月十五日》',
    act: '第二幕 · 红庙北阶',
    body: '“九月十五！我破译了残缺伏藏！《度亡经》说人死后有四十九天中阴期，过了第四十九天，魂就散入轮回再也找不回来了。象萨城当年不是被天灾毁的——是末代赞普不肯死，强行把整座城的时间钉死在了第四十九天！小满走了还不到一年，只要把钟拨回那一天……”'
  },
  NOTE_OPERA_WILL: {
    id: 'NOTE_OPERA_WILL',
    title: '《藏戏班主遗书》',
    act: '第三幕 · 废弃露天藏戏台',
    body: '“旱灾第三年，黑袍咒师封了戏院大门，逼我等日夜演《逆度》，只许唱‘顿’与‘雄’，严禁唱‘扎西’送灵。他说只要戏不散场，死人便不算真死。班里十八个弟兄活活唱干了血，跪死在台下。\n我将三张正戏面具藏入东阁楼、西衣库与戏台地窖。后来者若误入此地，须亲戴【温巴蓝面具】清场——听鼓走路，听钹立定——寻回三面及后台《扎西》送灵麻布符，按真剧正序悬于戏梁：\n【左挂清净白鹿引魂，中悬蛮力青牛渡厄，右悬赤面护法断妄】。\n三面归位，戴蓝面具击达玛鲁三声，方能终局煞戏，放吊桥生路。”'
  },
};

/**
 * 艺术化架空重构的伏藏种子字描摹路径（遵循文化合规底线：基于古藏文几何笔画的艺术化重构）
 */
export const MANTRA_GLYPHS: Record<string, MantraGlyphDef> = {
  MANTRA_HUM: {
    id: 'MANTRA_HUM',
    code: 'TAL-01 · 镇门咒心',
    name: '镇伏矮门种子字 · 吽律印',
    phonetic: 'HŪṂ-KILAYA (艺术化架空音标)',
    meaning: '凝定气脉、锚定门槛阵眼。描摹后与青铜金刚橛联动可展开 5 米黑唐卡金线结界。',
    act: 1,
    note: '发现于底层干尸洞镇魔密室与 1.15m 矮门楣。临界缺氧（45%–25%）下石壁渗出暗红微光轨迹。',
    strokes: [
      [[0.30, 0.22], [0.50, 0.16], [0.70, 0.22]],
      [[0.50, 0.24], [0.50, 0.44], [0.68, 0.48], [0.62, 0.68], [0.38, 0.68], [0.34, 0.52]],
      [[0.36, 0.78], [0.50, 0.86], [0.68, 0.76]],
    ],
  },
  MANTRA_BODY: {
    id: 'MANTRA_BODY',
    code: '东壁 · 身印',
    name: '镇水立约 · 东壁「身」字印',
    phonetic: 'OṂ-KĀYA (架空重构)',
    meaning: '对应东壁高僧正插三棱青铜杵立约。正立不倾，暗河归脉。',
    act: 2,
    note: '达玛鲁声波震落东壁泥皮后显现于底座石龛。',
    strokes: [
      [[0.26, 0.28], [0.50, 0.24], [0.74, 0.28]],
      [[0.50, 0.26], [0.34, 0.52], [0.50, 0.78], [0.66, 0.52], [0.50, 0.26]],
    ],
  },
  MANTRA_SPEECH: {
    id: 'MANTRA_SPEECH',
    code: '西壁 · 语印',
    name: '大旱断流 · 西壁「语」字印',
    phonetic: 'ĀḤ-VĀK (架空重构)',
    meaning: '对应西壁大旱裂土、毁弃镇水碑。以清净诵声安抚古鲁。',
    act: 2,
    note: '达玛鲁显影后西壁渗出龟裂朱砂纹。',
    strokes: [
      [[0.25, 0.35], [0.50, 0.22], [0.75, 0.35]],
      [[0.30, 0.52], [0.70, 0.52]],
      [[0.50, 0.32], [0.50, 0.80], [0.72, 0.74]],
    ],
  },
  MANTRA_MIND: {
    id: 'MANTRA_MIND',
    code: '南壁 · 意印',
    name: '破戒逆仪 · 南壁「意」字印',
    phonetic: 'HŪṂ-CITTA (架空重构)',
    meaning: '对应南壁倒插金刚橛强锁第四十九日。描摹此印以断妄执。',
    act: 2,
    note: '南壁血祭咒师与顾怀安之执念叠影于此。',
    strokes: [
      [[0.50, 0.18], [0.76, 0.46], [0.50, 0.82], [0.24, 0.46], [0.50, 0.18]],
      [[0.36, 0.48], [0.64, 0.48]],
    ],
  },
  MANTRA_REALM: {
    id: 'MANTRA_REALM',
    code: '北壁 · 界印',
    name: '泣血刮目 · 北壁「界」字印',
    phonetic: 'BHYO-DHĀTU (架空重构)',
    meaning: '对应北壁僧侣刮目遮神、封殿止恶。四印俱全方启红庙北门。',
    act: 2,
    note: '最后一道屏障，补全瞬间壁画护法将降维步出墙体。',
    strokes: [
      [[0.24, 0.50], [0.50, 0.26], [0.76, 0.50], [0.50, 0.74], [0.24, 0.50]],
      [[0.50, 0.38], [0.50, 0.62]],
      [[0.38, 0.50], [0.62, 0.50]],
    ],
  },
};
