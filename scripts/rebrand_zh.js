const fs = require('fs');
const path = require('path');

const filePath = path.join(__dirname, '../i18n/locales/zh.json');
let content = fs.readFileSync(filePath, 'utf8');

const replacements = [
  ['"app_name": "Type Words"', '"app_name": "记词猫"'],
  ['"app_desc": "学习英语，一次敲击，一点进步，开源单词与文章练习工具"', '"app_desc": "记词猫 — 科学间隔记忆，打字背单词与文章练习"'],
  ['"hero_badge": "开源免费"', '"hero_badge": "科学记忆算法"'],
  ['"hero_cta_github": "查看源码"', '"hero_cta_github": "词库广场"'],
  ['"cta_github": "查看源码 →"', '"cta_github": "词库广场 →"'],
  ['"hero_pill_free": "🆓 完全免费 · 无需注册"', '"hero_pill_free": "☁️ 云端同步 · 科学记忆"'],
  ['TypeWords 不是又一个单词 App', '记词猫不是又一个单词 App'],
  ['选择 TypeWords 提升英语', '选择记词猫提升英语'],
  ['了解 TypeWords 词文记开源项目的背景、开发者和联系方式。', '了解记词猫的背景和功能。'],
  ['TypeWords 词文记 — 免费英语打字练习，背单词神器', '记词猫 — 打字背单词，科学间隔记忆'],
  ['Type Words 使用现代技术构建', '记词猫使用现代技术构建'],
  ['所有用户数据 保存在本地浏览器中。如果您需要在不同的设备、浏览器上使用 Type Words， 您需要手动进行数据导出和导入', '用户数据保存在本地浏览器中，登录记词猫账号后可自动进行多端云端双向同步。'],
  ['"home_free_opensource": "免费开源"', '"home_free_opensource": "科学高效"'],
  ['"home_free_opensource_desc1": "完全开源，可审查、可修改"', '"home_free_opensource_desc1": "肌肉记忆结合 FSRS 记忆算法"'],
  ['"home_free_opensource_desc2": "免费使用"', '"home_free_opensource_desc2": "194 本全场景词库"'],
  ['"home_free_opensource_desc3": "私有部署"', '"home_free_opensource_desc3": "云端多端同步"'],
  ['"feature_free_title": "完全免费开源"', '"feature_free_title": "全场景丰富词库"'],
  ['"feature_free_desc": "100% 开源可审查，完全免费使用，支持私有部署，没有任何隐藏收费。"', '"feature_free_desc": "内置 194 本权威离线词典，全场景覆盖，开箱即用，进度无缝云端同步。"'],
  ['"honors_section_title": "开源社区与用户的选择"', '"honors_section_title": "众多英语爱好者的选择"'],
  ['"cta_section_desc": "免费、开源、无需注册，打开即用。"', '"cta_section_desc": "科学记忆，打字练英语，登录即可开启云端进度同步。使用简单，打开即练。"']
];

for (const [target, replacement] of replacements) {
  content = content.replace(target, replacement);
}

fs.writeFileSync(filePath, content, 'utf8');
console.log('zh.json successfully updated!');
