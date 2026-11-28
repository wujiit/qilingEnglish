const fs = require('fs');
const path = require('path');

const filePath = path.join(__dirname, '../app/components/setting/Log.vue');
let content = fs.readFileSync(filePath, 'utf8');

content = content.replace("let logList = [", `let logList = [
  {
    date: '2026/10/28',
    content: '全新升级记词猫：内置用户账号系统，支持多端学习进度与 FSRS 记忆卡片实时云端同步，接入 194 本全场景权威词典',
  },`);

content = content.replace("content: '支持带词频的词典 https://github.com/zyronon/TypeWords/pull/257',", "content: '支持带词频的高级权威词典',");

fs.writeFileSync(filePath, content, 'utf8');
console.log('Log.vue updated!');
