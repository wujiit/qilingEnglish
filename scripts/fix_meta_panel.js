const fs = require('fs');
const path = require('path');

const filePath = path.join(__dirname, '../app/components/word/WordMetaPanel.vue');
let content = fs.readFileSync(filePath, 'utf8');

const target = `function playTtsWithGuide(text: string, onEnd?: () => void) {
  if (!ttsVoiceHintShown) {
    const hasVoice = settingStore.ttsVoiceMap?.some(v => v.key === getBrowserKey() && v.voice)
    if (!hasVoice) {
      ttsVoiceHintShown = true
      const ins = Toast.warning(
        '例句默认使用浏览器内置 TTS 发音，若无声请前往「设置 → 音效设置 → TTS 声色」选择可用声色',
        {
          duration: 10000,
          action: {
            text: '设置',
            onClick: () => {
              router.push('/setting?index=4')
              ins.close()
            },
          },
        }
      )
    }
  }
  ttsPlayAudio(text, {
    onEnd,
    volume: settingStore.sentenceSoundVolume / 100,
    rate: settingStore.sentenceSoundSpeed,
  })
}`;

const replacement = `function playTtsWithGuide(text: string, onEnd?: () => void) {
  ttsPlayAudio(text, {
    onEnd,
    volume: settingStore.sentenceSoundVolume / 100,
    rate: settingStore.sentenceSoundSpeed,
  })
}`;

content = content.replace(target, replacement);
fs.writeFileSync(filePath, content, 'utf8');
console.log('WordMetaPanel.vue updated!');
