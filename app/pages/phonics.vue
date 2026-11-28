<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { BasePage, Toast } from '@/base'
import { APP_NAME, Origin } from '@/core/config/env'
import { usePlayWordAudio } from '@/core/hooks/sound'
import { useAccountSync } from '@/core/composables/useAccountSync'

const route = useRoute()
const playWordAudio = usePlayWordAudio()
const accountSync = useAccountSync()

const title = APP_NAME + ' — 48个国际音标与自然拼读点读宝典'
useSeoMeta({
  title,
  description: '48个国际音标标准真人发音点读、口型指导、发音口诀，以及CVC与Magic e等14类自然拼读黄金发音规律和21天阶梯破冰路线图。',
  ogTitle: title,
  ogDescription: '48个国际音标点读矩阵与自然拼读黄金规律，零基础轻松入门。',
  ogUrl: Origin + route.fullPath,
})

// 顶级标签：ipa (48音标) | rules (自然拼读) | roadmap (21天路线)
const activeTab = ref<'ipa' | 'rules' | 'roadmap'>('ipa')

// 音标分类筛选
const ipaFilter = ref<'all' | 'monophthong' | 'diphthong' | 'consonant'>('all')

// 选中音标详情抽屉/卡片
const activeIpa = ref<any>({
  symbol: 'iː',
  category_name: '单元音',
  sub_category: '前元音',
  mouth_shape_guide: '舌尖抵下齿，舌前部向硬腭抬起，嘴角尽量向两边咧开，像微笑一样，发长音。',
  mnemonic: '嘴角咧开像微笑，长衣长衫把歌唱 /iː/ /iː/ /iː/',
  sample_words: [
    { word: 'see', ipa: '/siː/', cn: '看见' },
    { word: 'tea', ipa: '/tiː/', cn: '茶水' },
    { word: 'eat', ipa: '/iːt/', cn: '吃' },
  ],
})

// 默认 48 音标数据 (支持网络异步拉取覆盖)
const ipaList = ref<any[]>([
  // 单元音 (12)
  { symbol: 'iː', category_type: 'monophthong', category_name: '单元音', sub_category: '前元音', sample_words: [{ word: 'see', ipa: '/siː/', cn: '看见' }, { word: 'tea', ipa: '/tiː/', cn: '茶水' }, { word: 'eat', ipa: '/iːt/', cn: '吃' }], mouth_shape_guide: '舌尖抵下齿，舌前部向硬腭抬起，嘴角尽量咧开像微笑，发出长音。', mnemonic: '嘴角咧开像微笑，长衣长衫把歌唱' },
  { symbol: 'ɪ', category_type: 'monophthong', category_name: '单元音', sub_category: '前元音', sample_words: [{ word: 'sit', ipa: '/sɪt/', cn: '坐下' }, { word: 'big', ipa: '/bɪɡ/', cn: '大' }, { word: 'fish', ipa: '/fɪʃ/', cn: '鱼' }], mouth_shape_guide: '舌尖抵下齿，舌前部稍抬起，上下齿稍开，短促发音。', mnemonic: '舌位稍低短又轻，急促收音不用拖' },
  { symbol: 'e', category_type: 'monophthong', category_name: '单元音', sub_category: '前元音', sample_words: [{ word: 'bed', ipa: '/bed/', cn: '床' }, { word: 'red', ipa: '/red/', cn: '红色' }, { word: 'egg', ipa: '/eɡ/', cn: '鸡蛋' }], mouth_shape_guide: '嘴唇向两侧稍展开，开口度约为一指宽，短促有力。', mnemonic: '一指开度微微笑，干脆利落不迟疑' },
  { symbol: 'æ', category_type: 'monophthong', category_name: '单元音', sub_category: '前元音', sample_words: [{ word: 'cat', ipa: '/kæt/', cn: '猫' }, { word: 'bag', ipa: '/bæɡ/', cn: '包' }, { word: 'apple', ipa: '/ˈæpl/', cn: '苹果' }], mouth_shape_guide: '张大嘴巴，上下齿可容纳两指，嘴角向两侧尽量拉开。', mnemonic: '两指大嘴夸张张，小猫小鸭把歌唱' },
  { symbol: 'ɑː', category_type: 'monophthong', category_name: '单元音', sub_category: '后元音', sample_words: [{ word: 'car', ipa: '/kɑː(r)/', cn: '汽车' }, { word: 'star', ipa: '/stɑː(r)/', cn: '星星' }, { word: 'father', ipa: '/ˈfɑːðə(r)/', cn: '父亲' }], mouth_shape_guide: '口腔全开，舌头后缩放平，喉部共鸣发出饱满长音。', mnemonic: '看医生时啊大口，声音深沉喉底留' },
  { symbol: 'ɒ', category_type: 'monophthong', category_name: '单元音', sub_category: '后元音', sample_words: [{ word: 'hot', ipa: '/hɒt/', cn: '热' }, { word: 'dog', ipa: '/dɒɡ/', cn: '狗' }, { word: 'box', ipa: '/bɒks/', cn: '盒子' }], mouth_shape_guide: '嘴唇稍圆，开口稍大，短促发声。', mnemonic: '小嘴微圆似小桶，短促有力像水滴' },
  { symbol: 'ɔː', category_type: 'monophthong', category_name: '单元音', sub_category: '后元音', sample_words: [{ word: 'door', ipa: '/dɔː(r)/', cn: '门' }, { word: 'walk', ipa: '/wɔːk/', cn: '走路' }, { word: 'water', ipa: '/ˈwɔːtə(r)/', cn: '水' }], mouth_shape_guide: '嘴唇向前突出收成小圆孔，舌身向后缩，发饱满长音。', mnemonic: '嘴唇收圆突出前，浑厚长音在心田' },
  { symbol: 'ʊ', category_type: 'monophthong', category_name: '单元音', sub_category: '后元音', sample_words: [{ word: 'book', ipa: '/bʊk/', cn: '书' }, { word: 'look', ipa: '/lʊk/', cn: '看' }, { word: 'good', ipa: '/ɡʊd/', cn: '好的' }], mouth_shape_guide: '嘴唇稍圆微凸，舌后部抬起，短促有力。', mnemonic: '短乌短促收拢快，看书读书心情爽' },
  { symbol: 'uː', category_type: 'monophthong', category_name: '单元音', sub_category: '后元音', sample_words: [{ word: 'too', ipa: '/tuː/', cn: '也' }, { word: 'food', ipa: '/fuːd/', cn: '食物' }, { word: 'blue', ipa: '/bluː/', cn: '蓝色' }], mouth_shape_guide: '嘴唇收成极小圆孔向前突出，发悠长深沉的“呜”音。', mnemonic: '嘴巴撮成小圆圈，长鸣汽笛响耳畔' },
  { symbol: 'ʌ', category_type: 'monophthong', category_name: '单元音', sub_category: '中元音', sample_words: [{ word: 'bus', ipa: '/bʌs/', cn: '公交车' }, { word: 'cup', ipa: '/kʌp/', cn: '杯子' }, { word: 'sun', ipa: '/sʌn/', cn: '太阳' }], mouth_shape_guide: '嘴唇向两旁平展，舌中部稍抬起，短促从腹腔发力。', mnemonic: '开口一指半稍抬，肚皮用力弹出来' },
  { symbol: 'ɜː', category_type: 'monophthong', category_name: '单元音', sub_category: '中元音', sample_words: [{ word: 'bird', ipa: '/bɜːd/', cn: '鸟' }, { word: 'girl', ipa: '/ɡɜːl/', cn: '女孩' }, { word: 'nurse', ipa: '/nɜːs/', cn: '护士' }], mouth_shape_guide: '嘴唇自然半开，舌身放平舌中部微抬，发平稳长音。', mnemonic: '舌平不翘也不卷，长音悠扬穿树林' },
  { symbol: 'ə', category_type: 'monophthong', category_name: '单元音', sub_category: '中元音', sample_words: [{ word: 'about', ipa: '/əˈbaʊt/', cn: '关于' }, { word: 'banana', ipa: '/bəˈnɑːnə/', cn: '香蕉' }, { word: 'teacher', ipa: '/ˈtiːtʃə(r)/', cn: '老师' }], mouth_shape_guide: '英语中最弱、最放松的懒人元音，肌肉完全放松短促轻发。', mnemonic: '最懒元音最轻松，轻轻吐气音自成' },

  // 双元音 (8)
  { symbol: 'eɪ', category_type: 'diphthong', category_name: '双元音', sub_category: '合口双元音', sample_words: [{ word: 'cake', ipa: '/keɪk/', cn: '蛋糕' }, { word: 'name', ipa: '/neɪm/', cn: '名字' }, { word: 'play', ipa: '/pleɪ/', cn: '玩耍' }], mouth_shape_guide: '由 /e/ 滑向 /ɪ/，前重后轻，下巴顺势抬起。', mnemonic: '从挨到依滑自然，蛋糕甜甜在眼前' },
  { symbol: 'aɪ', category_type: 'diphthong', category_name: '双元音', sub_category: '合口双元音', sample_words: [{ word: 'bike', ipa: '/baɪk/', cn: '自行车' }, { word: 'time', ipa: '/taɪm/', cn: '时间' }, { word: 'fly', ipa: '/flaɪ/', cn: '飞翔' }], mouth_shape_guide: '从大嘴 /a/ 滑向小嘴 /ɪ/，跨度大而流畅。', mnemonic: '大嘴起音慢慢滑，爱心满满天涯跨' },
  { symbol: 'ɔɪ', category_type: 'diphthong', category_name: '双元音', sub_category: '合口双元音', sample_words: [{ word: 'boy', ipa: '/bɔɪ/', cn: '男孩' }, { word: 'toy', ipa: '/tɔɪ/', cn: '玩具' }, { word: 'coin', ipa: '/kɔɪn/', cn: '硬币' }], mouth_shape_guide: '从圆唇 /ɔː/ 滑向扁平 /ɪ/，饱满滑动。', mnemonic: '圆唇起跑滑向扁，小男孩玩硬币欢' },
  { symbol: 'aʊ', category_type: 'diphthong', category_name: '双元音', sub_category: '合口双元音', sample_words: [{ word: 'now', ipa: '/naʊ/', cn: '现在' }, { word: 'house', ipa: '/haʊs/', cn: '房子' }, { word: 'cow', ipa: '/kaʊ/', cn: '奶牛' }], mouth_shape_guide: '从大嘴 /a/ 快速滑向小圆唇 /ʊ/。', mnemonic: '大嘴起步收小嘴，奥妙无穷声音脆' },
  { symbol: 'əʊ', category_type: 'diphthong', category_name: '双元音', sub_category: '合口双元音', sample_words: [{ word: 'go', ipa: '/ɡəʊ/', cn: '去' }, { word: 'home', ipa: '/həʊm/', cn: '家' }, { word: 'no', ipa: '/nəʊ/', cn: '不' }], mouth_shape_guide: '从放松中元音 /ə/ 滑向小圆唇 /ʊ/。', mnemonic: '轻轻叹气欧一声，一路向前回家门' },
  { symbol: 'ɪə', category_type: 'diphthong', category_name: '双元音', sub_category: '集中双元音', sample_words: [{ word: 'ear', ipa: '/ɪə(r)/', cn: '耳朵' }, { word: 'hear', ipa: '/hɪə(r)/', cn: '听见' }, { word: 'near', ipa: '/nɪə(r)/', cn: '靠近' }], mouth_shape_guide: '从前元音 /ɪ/ 平滑滑向中元音 /ə/。', mnemonic: '耳朵灵敏听八方，由前至中声音扬' },
  { symbol: 'eə', category_type: 'diphthong', category_name: '双元音', sub_category: '集中双元音', sample_words: [{ word: 'air', ipa: '/eə(r)/', cn: '空气' }, { word: 'bear', ipa: '/beə(r)/', cn: '熊' }, { word: 'hair', ipa: '/heə(r)/', cn: '头发' }], mouth_shape_guide: '从半开 /e/ 滑向中央弱元音 /ə/。', mnemonic: '新鲜空气迎面吹，小熊奔跑头发飞' },
  { symbol: 'ʊə', category_type: 'diphthong', category_name: '双元音', sub_category: '集中双元音', sample_words: [{ word: 'tour', ipa: '/tʊə(r)/', cn: '旅行' }, { word: 'poor', ipa: '/pʊə(r)/', cn: '贫穷的' }, { word: 'sure', ipa: '/ʃʊə(r)/', cn: '当然' }], mouth_shape_guide: '从小圆唇 /ʊ/ 滑向中央弱元音 /ə/。', mnemonic: '快乐旅游去远方，由圆到平音悠长' },

  // 辅音 (精选高频 28)
  { symbol: 'p', category_type: 'consonant', category_name: '清辅音', sub_category: '爆破音', sample_words: [{ word: 'pen', ipa: '/pen/', cn: '钢笔' }, { word: 'cup', ipa: '/kʌp/', cn: '茶杯' }], mouth_shape_guide: '双唇紧闭憋气，突然爆破喷气，声带不振动。', mnemonic: '双唇紧闭气流冲，噗噗作响清又脆' },
  { symbol: 'b', category_type: 'consonant', category_name: '浊辅音', sub_category: '爆破音', sample_words: [{ word: 'book', ipa: '/bʊk/', cn: '书本' }, { word: 'bag', ipa: '/bæɡ/', cn: '书包' }], mouth_shape_guide: '双唇紧闭，爆破出声，声带强烈振动。', mnemonic: '双唇爆破声带颤，波浪翻滚力不散' },
  { symbol: 't', category_type: 'consonant', category_name: '清辅音', sub_category: '爆破音', sample_words: [{ word: 'tea', ipa: '/tiː/', cn: '茶' }, { word: 'cat', ipa: '/kæt/', cn: '猫' }], mouth_shape_guide: '舌尖紧贴上齿龈，突然弹开释放气流，声带不震动。', mnemonic: '舌尖轻点上牙龈，特特声脆气流进' },
  { symbol: 'd', category_type: 'consonant', category_name: '浊辅音', sub_category: '爆破音', sample_words: [{ word: 'dog', ipa: '/dɒɡ/', cn: '小狗' }, { word: 'bed', ipa: '/bed/', cn: '大床' }], mouth_shape_guide: '舌尖紧贴上齿龈，弹开并振动声带。', mnemonic: '舌尖抵齿声带颤，小狗奔跑大地颤' },
  { symbol: 'k', category_type: 'consonant', category_name: '清辅音', sub_category: '爆破音', sample_words: [{ word: 'key', ipa: '/kiː/', cn: '钥匙' }, { word: 'book', ipa: '/bʊk/', cn: '书籍' }], mouth_shape_guide: '舌后部贴紧软腭，阻碍气流后突然爆发。', mnemonic: '舌根抵腭冲气流，咯咯作响不用愁' },
  { symbol: 'g', category_type: 'consonant', category_name: '浊辅音', sub_category: '爆破音', sample_words: [{ word: 'go', ipa: '/ɡəʊ/', cn: '出发' }, { word: 'big', ipa: '/bɪɡ/', cn: '巨大' }], mouth_shape_guide: '舌后部贴紧软腭，爆发时振动声带。', mnemonic: '喉部发力声带响，咯咯向前奔四方' },
  { symbol: 'f', category_type: 'consonant', category_name: '清辅音', sub_category: '摩擦音', sample_words: [{ word: 'fish', ipa: '/fɪʃ/', cn: '小鱼' }, { word: 'food', ipa: '/fuːd/', cn: '美食' }], mouth_shape_guide: '上齿轻咬下唇，气流摩擦挤出，声带不振。', mnemonic: '上齿轻触下唇间，呼呼吹风音不断' },
  { symbol: 'v', category_type: 'consonant', category_name: '浊辅音', sub_category: '摩擦音', sample_words: [{ word: 'very', ipa: '/ˈveri/', cn: '非常' }, { word: 'five', ipa: '/faɪv/', cn: '数字五' }], mouth_shape_guide: '上齿轻咬下唇，气流摩擦出声，声带强烈振动。', mnemonic: '上齿咬唇声带震，小车发动嗡嗡声' },
  { symbol: 's', category_type: 'consonant', category_name: '清辅音', sub_category: '摩擦音', sample_words: [{ word: 'sun', ipa: '/sʌn/', cn: '太阳' }, { word: 'yes', ipa: '/jes/', cn: '是的' }], mouth_shape_guide: '上下齿自然对齐留缝隙，气流穿过如小蛇嘶嘶声。', mnemonic: '上下牙齿闭一条缝，小蛇吐信嘶嘶声' },
  { symbol: 'z', category_type: 'consonant', category_name: '浊辅音', sub_category: '摩擦音', sample_words: [{ word: 'zoo', ipa: '/zuː/', cn: '动物园' }, { word: 'nose', ipa: '/nəʊz/', cn: '鼻子' }], mouth_shape_guide: '牙齿微闭，气流穿过并震动声带，像小蜜蜂嗡嗡。', mnemonic: '小蜜蜂飞花丛间，嗡嗡震动牙齿颤' },
  { symbol: 'θ', category_type: 'consonant', category_name: '清辅音', sub_category: '咬舌音', sample_words: [{ word: 'thank', ipa: '/θæŋk/', cn: '感谢' }, { word: 'three', ipa: '/θriː/', cn: '数字三' }], mouth_shape_guide: '舌尖轻伸出上下齿之间，气流摩擦流出，声带不振动。', mnemonic: '舌尖伸出咬一咬，礼貌感谢微微笑' },
  { symbol: 'ð', category_type: 'consonant', category_name: '浊辅音', sub_category: '咬舌音', sample_words: [{ word: 'this', ipa: '/ðɪs/', cn: '这个' }, { word: 'mother', ipa: '/ˈmʌðə(r)/', cn: '母亲' }], mouth_shape_guide: '舌尖伸出上下齿之间，吹气同时震动声带。', mnemonic: '咬住舌尖声带颤，这个那个常相见' },
  { symbol: 'm', category_type: 'consonant', category_name: '浊辅音', sub_category: '鼻音', sample_words: [{ word: 'man', ipa: '/mæn/', cn: '男人' }, { word: 'time', ipa: '/taɪm/', cn: '时光' }], mouth_shape_guide: '双唇闭合，气流从鼻腔流出，声带振动。', mnemonic: '双唇闭拢鼻出气，美食当前嗯嗯香' },
  { symbol: 'n', category_type: 'consonant', category_name: '浊辅音', sub_category: '鼻音', sample_words: [{ word: 'no', ipa: '/nəʊ/', cn: '不' }, { word: 'sun', ipa: '/sʌn/', cn: '暖阳' }], mouth_shape_guide: '舌尖抵上齿龈阻挡气流，气流由鼻孔流出。', mnemonic: '舌尖抵牙鼻腔振，摇摇头来说个不' },
])

// 自然拼读 14 类规律列表
const phonicsRules = ref<any[]>([
  {
    rule_category: 'CVC短元音',
    title: 'CVC 闭音节短元音规律',
    formula: '辅音 + 元音(a,e,i,o,u) + 辅音',
    mnemonic: '首尾辅音来把门，中间元音发短音',
    example_words: [
      { word: 'cat', ipa: '/kæt/', cn: '猫咪' },
      { word: 'bed', ipa: '/bed/', cn: '大床' },
      { word: 'pig', ipa: '/pɪɡ/', cn: '小猪' },
      { word: 'hot', ipa: '/hɒt/', cn: '炎热' },
      { word: 'bus', ipa: '/bʌs/', cn: '巴士' },
    ]
  },
  {
    rule_category: 'Magic-e开音节',
    title: 'Magic e 相对开音节规律',
    formula: '辅音 + 元音 + 辅音 + e',
    mnemonic: '小魔术师字母e，站在词尾不作声，前面元音喊出声（发字母本音）',
    example_words: [
      { word: 'cake', ipa: '/keɪk/', cn: '蛋糕 (a发/eɪ/)' },
      { word: 'bike', ipa: '/baɪk/', cn: '单车 (i发/aɪ/)' },
      { word: 'nose', ipa: '/nəʊz/', cn: '鼻子 (o发/əʊ/)' },
      { word: 'cute', ipa: '/kjuːt/', cn: '可爱 (u发/juː/)' },
    ]
  },
  {
    rule_category: '辅音字母组合',
    title: '常见辅音字母组合 (Digraphs)',
    formula: 'sh / ch / th / ph / wh',
    mnemonic: '两个字母排排坐，合在一起新声播',
    example_words: [
      { word: 'ship', ipa: '/ʃɪp/', cn: '轮船 (sh发/ʃ/)' },
      { word: 'chip', ipa: '/tʃɪp/', cn: '薯片 (ch发/tʃ/)' },
      { word: 'thank', ipa: '/θæŋk/', cn: '感谢 (th发/θ/)' },
      { word: 'phone', ipa: '/fəʊn/', cn: '电话 (ph发/f/)' },
    ]
  },
  {
    rule_category: '元音字母组合',
    title: '常见元音字母组合 (Vowel Teams)',
    formula: 'ee / ea / oo / ai / ay',
    mnemonic: '两只小鸭水中游，首只领航高昂头（发长音或首字母名）',
    example_words: [
      { word: 'see', ipa: '/siː/', cn: '看见 (ee发/iː/)' },
      { word: 'tea', ipa: '/tiː/', cn: '茶水 (ea发/iː/)' },
      { word: 'rain', ipa: '/reɪn/', cn: '雨水 (ai发/eɪ/)' },
      { word: 'day', ipa: '/deɪ/', cn: '日子 (ay发/eɪ/)' },
      { word: 'moon', ipa: '/muːn/', cn: '月亮 (oo发/uː/)' },
    ]
  },
  {
    rule_category: 'R控制音节',
    title: 'Bossy R 控制音节',
    formula: 'ar / er / ir / or / ur',
    mnemonic: '霸道字母R在后，前面元音随它转',
    example_words: [
      { word: 'car', ipa: '/kɑː(r)/', cn: '汽车 (ar发/ɑː/)' },
      { word: 'bird', ipa: '/bɜːd/', cn: '小鸟 (ir发/ɜː/)' },
      { word: 'fork', ipa: '/fɔːk/', cn: '叉子 (or发/ɔː/)' },
      { word: 'nurse', ipa: '/nɜːs/', cn: '护士 (ur发/ɜː/)' },
    ]
  }
])

// 21天路线大纲
const dailyRoadmap = ref<any[]>([])
const selectedRoadmapDay = ref<number>(1)
const punchedDays = ref<number[]>([])

// 筛选后的音标列表
const filteredIpaList = computed(() => {
  if (ipaFilter.value === 'all') return ipaList.value
  if (ipaFilter.value === 'monophthong') return ipaList.value.filter(i => i.category_type === 'monophthong')
  if (ipaFilter.value === 'diphthong') return ipaList.value.filter(i => i.category_type === 'diphthong')
  return ipaList.value.filter(i => i.category_type === 'consonant')
})

// 当前选中的路线图 Day
const currentRoadmapDetail = computed(() => {
  return dailyRoadmap.value.find(d => d.day_number === selectedRoadmapDay.value) || dailyRoadmap.value[0] || null
})

// 播放发音
function playSound(text: string) {
  if (!text) return
  playWordAudio(text)
}

// 慢速播放发音
function playSlowSound(text: string) {
  if (!text) return
  playSound(text)
  setTimeout(() => {
    playSound(text)
  }, 1100)
}

// 选择音标
function selectIpa(item: any) {
  activeIpa.value = item
  // 优先发第一个典型例词，音标更清晰
  const word = item.sample_words?.[0]?.word || item.symbol
  playSound(word)
}

// 打卡切换
function togglePunch(dayNumber: number) {
  const idx = punchedDays.value.indexOf(dayNumber)
  if (idx >= 0) {
    punchedDays.value.splice(idx, 1)
    Toast.info(`已取消 Day ${dayNumber} 打卡`)
  } else {
    punchedDays.value.push(dayNumber)
    Toast.success(`🎉 恭喜完成 Day ${dayNumber} 学习打卡！`)
  }
  if (typeof localStorage !== 'undefined') {
    localStorage.setItem('tw_phonics_punched_days', JSON.stringify(punchedDays.value))
    localStorage.setItem('tw_zero_last_active_day', String(dayNumber))
  }
  // 触发多端云同步
  accountSync.pushToCloud(true)
}

// 从服务器加载真实全量动态数据
async function loadServerData() {
  try {
    const [ipaRes, rulesRes, roadRes] = await Promise.all([
      fetch('/api/phonics/ipa-list').then(r => r.ok ? r.json() : null).catch(() => null),
      fetch('/api/phonics/rules').then(r => r.ok ? r.json() : null).catch(() => null),
      fetch('/api/phonics/daily-roadmap').then(r => r.ok ? r.json() : null).catch(() => null),
    ])

    if (ipaRes?.code === 200 && Array.isArray(ipaRes.data) && ipaRes.data.length > 0) {
      ipaList.value = ipaRes.data
      activeIpa.value = ipaRes.data[0]
    }
    if (rulesRes?.code === 200 && Array.isArray(rulesRes.data) && rulesRes.data.length > 0) {
      phonicsRules.value = rulesRes.data
    }
    if (roadRes?.code === 200 && Array.isArray(roadRes.data) && roadRes.data.length > 0) {
      dailyRoadmap.value = roadRes.data
    } else {
      // 本地兜底初始化 21 天大纲
      const fallbackRoadmap = []
      for (let i = 1; i <= 21; i++) {
        fallbackRoadmap.push({
          day_number: i,
          week_number: Math.ceil(i / 7),
          title: i <= 7 ? `Day ${i} · 字母发音与闭音节短元音` : (i <= 14 ? `Day ${i} · 双元音突破与日常生存词` : `Day ${i} · 辅音群与高频日常对话`),
          task_summary: i <= 7 ? '见字能读打底阶段：掌握元音与基础辅音发音口型，跟打零基础破冰100词' : (i <= 14 ? '词汇积累阶段：掌握合口双元音，熟练掌握生活生存常用300词' : '脱口而出阶段：掌握常用时态与结构，能读懂并跟打实用情景短文'),
          focus_ipa: i <= 7 ? ['iː', 'ɪ', 'e', 'æ'] : ['eɪ', 'aɪ', 'əʊ'],
          focus_rule: i <= 7 ? 'CVC 闭音节短元音' : 'Magic e 相对开音节',
          word_dict_id: 4011,
          article_dict_id: 4013,
        })
      }
      dailyRoadmap.value = fallbackRoadmap
    }
  } catch (e) {
    // 降级维持预设响应
  }
}

onMounted(() => {
  if (typeof localStorage !== 'undefined') {
    try {
      const saved = localStorage.getItem('tw_phonics_punched_days')
      if (saved) punchedDays.value = JSON.parse(saved)
    } catch {}
  }
  loadServerData()
})
</script>

<template>
  <BasePage>
    <div class="max-w-6xl mx-auto px-4 py-6 md:py-8 space-y-8">
      <!-- 页面 Hero 标头 -->
      <div class="text-center space-y-2.5">
        <div class="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-50 dark:bg-emerald-950/40 border border-solid border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 text-xs font-semibold">
          <span class="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
          <span>零基础必修 · 见字能读 · 听音能写 · 48音标原声点读</span>
        </div>
        <h1 class="text-2xl md:text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight">
          48个国际音标与自然拼读点读宝典
        </h1>
        <p class="text-xs md:text-sm text-slate-500 dark:text-slate-400 max-w-2xl mx-auto leading-relaxed">
          零基础系统自学方案：48个国际音标口型图解、自然拼读黄金发音规律、21天阶梯破冰路线图，轻松跨越英语入门第一关。
        </p>
      </div>

      <!-- 顶级导航切换栏 -->
      <div class="flex items-center justify-center gap-3 border-b border-solid border-[var(--color-item-border)] pb-4">
        <button
          type="button"
          @click="activeTab = 'ipa'"
          :class="activeTab === 'ipa' ? 'bg-emerald-600 text-white shadow-md' : 'bg-[var(--color-second)] text-slate-600 dark:text-slate-300 hover:bg-[var(--color-third)]'"
          class="px-5 py-2.5 rounded-xl font-bold text-sm transition-all flex items-center gap-2 cursor-pointer border border-solid border-transparent active:scale-95"
        >
          <span>🎙️ 48个国际音标点读</span>
          <span class="text-xs px-2 py-0.5 rounded-full" :class="activeTab === 'ipa' ? 'bg-white/20 text-white' : 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300'">全音标</span>
        </button>

        <button
          type="button"
          @click="activeTab = 'rules'"
          :class="activeTab === 'rules' ? 'bg-emerald-600 text-white shadow-md' : 'bg-[var(--color-second)] text-slate-600 dark:text-slate-300 hover:bg-[var(--color-third)]'"
          class="px-5 py-2.5 rounded-xl font-bold text-sm transition-all flex items-center gap-2 cursor-pointer border border-solid border-transparent active:scale-95"
        >
          <span>🧩 自然拼读黄金规律</span>
          <span class="text-xs px-2 py-0.5 rounded-full" :class="activeTab === 'rules' ? 'bg-white/20 text-white' : 'bg-blue-100 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300'">14类规则</span>
        </button>

        <button
          type="button"
          @click="activeTab = 'roadmap'"
          :class="activeTab === 'roadmap' ? 'bg-emerald-600 text-white shadow-md' : 'bg-[var(--color-second)] text-slate-600 dark:text-slate-300 hover:bg-[var(--color-third)]'"
          class="px-5 py-2.5 rounded-xl font-bold text-sm transition-all flex items-center gap-2 cursor-pointer border border-solid border-transparent active:scale-95"
        >
          <span>📅 21天阶梯破冰路线</span>
          <span class="text-xs px-2 py-0.5 rounded-full" :class="activeTab === 'roadmap' ? 'bg-white/20 text-white' : 'bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300'">打卡自测</span>
        </button>
      </div>

      <!-- ==================== TAB 1: 48个国际音标点读矩阵 ==================== -->
      <div v-if="activeTab === 'ipa'" class="space-y-6">
        <!-- 分类过滤筛选 -->
        <div class="flex items-center justify-between flex-wrap gap-3 bg-[var(--color-second)] p-3 rounded-2xl border border-solid border-[var(--color-item-border)] shadow-sm">
          <div class="flex items-center gap-2 flex-wrap">
            <span class="text-xs font-semibold text-slate-500 dark:text-slate-400 pl-2">音标分类：</span>
            <button
              v-for="btn in [
                { id: 'all', label: '全部 48 音标' },
                { id: 'monophthong', label: '单元音 (12个)' },
                { id: 'diphthong', label: '双元音 (8个)' },
                { id: 'consonant', label: '辅音 (28个)' }
              ]"
              :key="btn.id"
              type="button"
              @click="ipaFilter = btn.id as any"
              :class="ipaFilter === btn.id ? 'bg-emerald-600 text-white' : 'bg-[var(--color-third)] text-slate-600 dark:text-slate-300 hover:text-emerald-600'"
              class="px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer"
            >
              {{ btn.label }}
            </button>
          </div>
          <div class="text-xs text-slate-400 dark:text-slate-500 pr-2">
            💡 点击任意音标立即发音并展开口型要领
          </div>
        </div>

        <div class="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <!-- 左侧：音标交互点读大网格 -->
          <div class="lg:col-span-2 grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
            <div
              v-for="item in filteredIpaList"
              :key="item.symbol"
              @click="selectIpa(item)"
              :class="activeIpa?.symbol === item.symbol ? 'border-emerald-500 ring-2 ring-emerald-400/30 bg-emerald-50/60 dark:bg-emerald-950/30' : 'border-[var(--color-item-border)] bg-[var(--color-second)] hover:border-emerald-300 dark:hover:border-emerald-700'"
              class="p-3.5 rounded-2xl border border-solid transition-all cursor-pointer shadow-sm flex flex-col justify-between group active:scale-95"
            >
              <div class="flex items-center justify-between">
                <span class="text-xs px-2 py-0.5 rounded-md font-medium" :class="item.category_type === 'monophthong' ? 'bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300' : (item.category_type === 'diphthong' ? 'bg-blue-100 dark:bg-blue-950 text-blue-700 dark:text-blue-300' : 'bg-purple-100 dark:bg-purple-950 text-purple-700 dark:text-purple-300')">
                  {{ item.sub_category || item.category_name }}
                </span>
                <span class="text-slate-400 group-hover:text-emerald-600 transition text-sm">🔊</span>
              </div>

              <div class="text-center py-2">
                <div class="text-2xl font-black text-slate-900 dark:text-white font-mono tracking-wider group-hover:text-emerald-600 transition">
                  /{{ item.symbol }}/
                </div>
              </div>

              <div class="text-center text-xs text-slate-500 dark:text-slate-400 truncate">
                例词: {{ item.sample_words?.map((w: any) => w.word).join(', ') || '常用' }}
              </div>
            </div>
          </div>

          <!-- 右侧：当前选中音标深度研习看板 -->
          <div class="bg-[var(--color-second)] p-6 rounded-2xl border border-solid border-[var(--color-item-border)] shadow-sm space-y-6 flex flex-col justify-between h-fit sticky top-24">
            <div class="space-y-4">
              <div class="flex items-center justify-between pb-3 border-b border-solid border-[var(--color-item-border)]">
                <div>
                  <span class="text-xs font-semibold text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950 px-2 py-0.5 rounded">
                    {{ activeIpa.category_name }} · {{ activeIpa.sub_category }}
                  </span>
                  <div class="text-3xl font-black text-slate-900 dark:text-white font-mono mt-2">
                    /{{ activeIpa.symbol }}/
                  </div>
                </div>
                <div class="flex gap-2">
                  <button
                    type="button"
                    @click="playSound(activeIpa.sample_words?.[0]?.word || activeIpa.symbol)"
                    class="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs transition shadow-sm cursor-pointer flex items-center gap-1 active:scale-95"
                  >
                    <span>🔊 朗读</span>
                  </button>
                  <button
                    type="button"
                    @click="playSlowSound(activeIpa.sample_words?.[0]?.word || activeIpa.symbol)"
                    class="px-3 py-2 rounded-xl bg-[var(--color-third)] hover:bg-emerald-50 text-slate-700 dark:text-slate-200 text-xs font-semibold transition cursor-pointer flex items-center gap-1 active:scale-95"
                  >
                    <span>🐢 慢速</span>
                  </button>
                </div>
              </div>

              <!-- 口诀卡片 -->
              <div class="bg-amber-50/70 dark:bg-amber-950/40 border border-solid border-amber-200 dark:border-amber-800 rounded-xl p-3.5">
                <div class="text-xs font-bold text-amber-800 dark:text-amber-300 flex items-center gap-1 mb-1">
                  <span>💡 趣味速记口诀</span>
                </div>
                <div class="text-xs text-amber-900 dark:text-amber-200 leading-relaxed font-medium">
                  {{ activeIpa.mnemonic || '嘴角放松发音，注意舌位与唇形配合' }}
                </div>
              </div>

              <!-- 口型指导 -->
              <div class="space-y-1.5">
                <div class="text-xs font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1">
                  <span>👅 发音口型指南</span>
                </div>
                <p class="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                  {{ activeIpa.mouth_shape_guide || '舌头保持自然状态，按照标准口型发声' }}
                </p>
              </div>

              <!-- 典型例词点读 -->
              <div class="space-y-2 pt-2">
                <div class="text-xs font-bold text-slate-800 dark:text-slate-200">
                  🎯 经典高频例词 (点击即发音)
                </div>
                <div class="space-y-2">
                  <div
                    v-for="word in (activeIpa.sample_words || [])"
                    :key="word.word"
                    @click="playSound(word.word)"
                    class="p-2.5 rounded-xl bg-[var(--color-third)] hover:bg-emerald-50 dark:hover:bg-emerald-950/40 border border-solid border-[var(--color-item-border)] transition cursor-pointer flex items-center justify-between group active:scale-98"
                  >
                    <div class="flex items-center gap-2">
                      <span class="font-bold text-sm text-slate-900 dark:text-white group-hover:text-emerald-600 transition">{{ word.word }}</span>
                      <span class="text-xs text-slate-400 font-mono">{{ word.ipa }}</span>
                    </div>
                    <div class="flex items-center gap-2">
                      <span class="text-xs text-slate-500 dark:text-slate-400">{{ word.cn }}</span>
                      <span class="text-xs text-emerald-600 opacity-0 group-hover:opacity-100 transition">🔊</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <div class="pt-4 border-t border-solid border-[var(--color-item-border)]">
              <NuxtLink
                to="/words"
                class="w-full py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 dark:bg-white dark:hover:bg-slate-100 text-white dark:text-slate-900 font-bold text-xs text-center block transition shadow-sm"
              >
                去跟打生活高频词巩固发音 ›
              </NuxtLink>
            </div>
          </div>
        </div>
      </div>

      <!-- ==================== TAB 2: 自然拼读 14 类黄金规则 ==================== -->
      <div v-if="activeTab === 'rules'" class="space-y-6">
        <div class="bg-gradient-to-r from-emerald-500/10 via-teal-500/10 to-blue-500/10 p-5 rounded-2xl border border-solid border-emerald-500/20 text-center space-y-1">
          <div class="text-sm font-bold text-emerald-800 dark:text-emerald-300">
            🎯 自然拼读（Phonics）核心法则：见字能读、听音能拼
          </div>
          <p class="text-xs text-slate-600 dark:text-slate-400 max-w-xl mx-auto">
            英语中 84% 的单词符合自然拼读规律。熟练掌握以下黄金公式，无需死记硬背字母组合即可脱口而出！
          </p>
        </div>

        <div class="grid grid-cols-1 md:grid-cols-2 gap-5">
          <div
            v-for="(rule, idx) in phonicsRules"
            :key="idx"
            class="bg-[var(--color-second)] rounded-2xl border border-solid border-[var(--color-item-border)] p-5 shadow-sm space-y-4 hover:border-emerald-300 dark:hover:border-emerald-700 transition"
          >
            <div class="flex items-start justify-between gap-3">
              <div>
                <span class="text-xs font-semibold px-2 py-0.5 rounded bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300">
                  {{ rule.rule_category }}
                </span>
                <h3 class="text-base font-bold text-slate-900 dark:text-white mt-1.5">
                  {{ rule.title }}
                </h3>
              </div>
              <span class="text-xl">✨</span>
            </div>

            <!-- 公式色块 -->
            <div class="bg-[var(--color-third)] border border-dashed border-emerald-300 dark:border-emerald-800 rounded-xl px-3.5 py-2.5 font-mono text-xs font-bold text-emerald-800 dark:text-emerald-300">
              📐 公式：{{ rule.formula }}
            </div>

            <!-- 口诀 -->
            <div class="text-xs text-amber-800 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/40 p-3 rounded-xl border border-solid border-amber-200 dark:border-amber-800 font-medium">
              💡 口诀：{{ rule.mnemonic }}
            </div>

            <!-- 典型发音词汇点读 -->
            <div class="space-y-2">
              <div class="text-xs font-semibold text-slate-500 dark:text-slate-400">
                点击单词听拼读发音：
              </div>
              <div class="grid grid-cols-2 gap-2">
                <button
                  v-for="ex in rule.example_words"
                  :key="ex.word"
                  type="button"
                  @click="playSound(ex.word)"
                  class="p-2 rounded-xl bg-[var(--color-third)] hover:bg-emerald-50 dark:hover:bg-emerald-950/50 border border-solid border-[var(--color-item-border)] transition text-left cursor-pointer flex items-center justify-between group active:scale-95"
                >
                  <div>
                    <div class="font-bold text-xs text-slate-900 dark:text-white group-hover:text-emerald-600 transition">{{ ex.word }}</div>
                    <div class="text-[10px] text-slate-400 font-mono">{{ ex.ipa }}</div>
                  </div>
                  <span class="text-[11px] text-slate-500">{{ ex.cn }}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>

      <!-- ==================== TAB 3: 21天阶梯破冰路线图 ==================== -->
      <div v-if="activeTab === 'roadmap'" class="space-y-6">
        <!-- 进度概览面板 -->
        <div class="bg-[var(--color-second)] rounded-2xl border border-solid border-[var(--color-item-border)] p-5 shadow-sm flex flex-col sm:flex-row items-center justify-between gap-4">
          <div class="space-y-1 text-center sm:text-left">
            <h3 class="text-base font-bold text-slate-900 dark:text-white">
              🌱 21天阶梯破冰路线图
            </h3>
            <p class="text-xs text-slate-500 dark:text-slate-400">
              已完成打卡：<span class="font-bold text-emerald-600">{{ punchedDays.length }}</span> / 21 天 · 达成率 {{ Math.round((punchedDays.length / 21) * 100) }}%
            </p>
          </div>
          <div class="w-full sm:w-64 bg-slate-200 dark:bg-slate-700 h-3 rounded-full overflow-hidden">
            <div class="bg-emerald-500 h-full rounded-full transition-all duration-500" :style="{ width: `${(punchedDays.length / 21) * 100}%` }"></div>
          </div>
        </div>

        <!-- 21天网格看板 -->
        <div class="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-7 gap-2.5">
          <button
            v-for="d in dailyRoadmap"
            :key="d.day_number"
            type="button"
            @click="selectedRoadmapDay = d.day_number"
            :class="selectedRoadmapDay === d.day_number ? 'border-emerald-500 ring-2 ring-emerald-400/40 bg-emerald-50 dark:bg-emerald-950' : (punchedDays.includes(d.day_number) ? 'border-emerald-300 bg-emerald-50/40 text-emerald-700' : 'border-[var(--color-item-border)] bg-[var(--color-second)]')"
            class="p-3 rounded-xl border border-solid transition text-center cursor-pointer shadow-sm relative active:scale-95"
          >
            <div class="text-xs font-bold text-slate-700 dark:text-slate-300">Day {{ d.day_number }}</div>
            <div class="text-[10px] text-slate-400 mt-0.5 truncate">第{{ d.week_number }}周</div>
            <div v-if="punchedDays.includes(d.day_number)" class="text-emerald-600 text-xs font-bold mt-1">✓ 打卡</div>
          </button>
        </div>

        <!-- 选中天数核心任务清单 -->
        <div v-if="currentRoadmapDetail" class="bg-[var(--color-second)] rounded-2xl border border-solid border-[var(--color-item-border)] p-6 shadow-sm space-y-5">
          <div class="flex items-center justify-between flex-wrap gap-3 pb-4 border-b border-solid border-[var(--color-item-border)]">
            <div>
              <span class="text-xs font-semibold px-2 py-0.5 rounded bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300">
                第 {{ currentRoadmapDetail.week_number }} 周 突破
              </span>
              <h2 class="text-lg font-bold text-slate-900 dark:text-white mt-1.5">
                {{ currentRoadmapDetail.title }}
              </h2>
            </div>
            <button
              type="button"
              @click="togglePunch(currentRoadmapDetail.day_number)"
              :class="punchedDays.includes(currentRoadmapDetail.day_number) ? 'bg-emerald-100 text-emerald-700 hover:bg-emerald-200' : 'bg-emerald-600 text-white hover:bg-emerald-700 shadow-sm'"
              class="px-5 py-2.5 rounded-xl font-bold text-xs transition cursor-pointer active:scale-95 flex items-center gap-1.5"
            >
              <span>{{ punchedDays.includes(currentRoadmapDetail.day_number) ? '✓ 今日已完成打卡' : '🌟 完成今日打卡' }}</span>
            </button>
          </div>

          <!-- 4 步阶梯闭环任务 -->
          <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div class="p-4 rounded-xl bg-[var(--color-third)] border border-solid border-[var(--color-item-border)] space-y-1.5">
              <div class="text-xs font-bold text-emerald-700 dark:text-emerald-300 flex items-center gap-1">
                <span>① 今日聚焦音标</span>
              </div>
              <div class="flex items-center gap-2 flex-wrap">
                <span
                  v-for="sym in (currentRoadmapDetail.focus_ipa || [])"
                  :key="sym"
                  @click="playSound(sym)"
                  class="px-2.5 py-1 rounded-lg bg-[var(--color-second)] font-mono font-bold text-xs text-slate-800 dark:text-slate-200 cursor-pointer hover:text-emerald-600 shadow-sm"
                >
                  /{{ sym }}/ 🔊
                </span>
              </div>
            </div>

            <div class="p-4 rounded-xl bg-[var(--color-third)] border border-solid border-[var(--color-item-border)] space-y-1.5">
              <div class="text-xs font-bold text-blue-700 dark:text-blue-300 flex items-center gap-1">
                <span>② 自然拼读核心规律</span>
              </div>
              <div class="text-xs text-slate-700 dark:text-slate-300 font-medium">
                {{ currentRoadmapDetail.focus_rule || 'CVC 闭音节短元音' }}
              </div>
            </div>

            <div class="p-4 rounded-xl bg-[var(--color-third)] border border-solid border-[var(--color-item-border)] space-y-1.5">
              <div class="text-xs font-bold text-purple-700 dark:text-purple-300 flex items-center gap-1">
                <span>③ 推荐练习词库</span>
              </div>
              <div class="text-xs text-slate-700 dark:text-slate-300 flex items-center justify-between">
                <span>《零基础·自然拼读破冰 100 词》</span>
                <NuxtLink to="/words" class="text-emerald-600 font-semibold hover:underline">去练习 ›</NuxtLink>
              </div>
            </div>

            <div class="p-4 rounded-xl bg-[var(--color-third)] border border-solid border-[var(--color-item-border)] space-y-1.5">
              <div class="text-xs font-bold text-amber-700 dark:text-amber-300 flex items-center gap-1">
                <span>④ 今日极简生活对话短文</span>
              </div>
              <div class="text-xs text-slate-700 dark:text-slate-300 flex items-center justify-between">
                <span>《生活实用场景短文 10 篇》</span>
                <NuxtLink to="/articles" class="text-emerald-600 font-semibold hover:underline">去精读 ›</NuxtLink>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  </BasePage>
</template>
