const fs = require('fs');
const path = require('path');

const filePath = path.join(__dirname, '../app/core/hooks/sound.ts');
let content = fs.readFileSync(filePath, 'utf8');

// 1. Add cachedSentenceAudio and cancelWordPracticeAudio update
const targetAudioBlock = `let cachedWordAudio: HTMLAudioElement | null = null
let wordPlaybackGeneration = 0
let ttsPlaybackGeneration = 0

function getCachedWordAudio(): HTMLAudioElement | null {
  if (!cachedWordAudio && typeof Audio !== 'undefined') {
    cachedWordAudio = new Audio()
  }
  return cachedWordAudio
}

export function cancelWordPracticeAudio() {
  wordPlaybackGeneration++
  ttsPlaybackGeneration++
  if (typeof speechSynthesis !== 'undefined') {
    speechSynthesis.pause()
    speechSynthesis.cancel()
  }
  const wordAudio = getCachedWordAudio()
  if (wordAudio) {
    wordAudio.onended = null
    wordAudio.onerror = null
    wordAudio.pause()
    wordAudio.currentTime = 0
  }
}`;

const replaceAudioBlock = `let cachedWordAudio: HTMLAudioElement | null = null
let cachedSentenceAudio: HTMLAudioElement | null = null
let wordPlaybackGeneration = 0
let ttsPlaybackGeneration = 0

function getCachedWordAudio(): HTMLAudioElement | null {
  if (!cachedWordAudio && typeof Audio !== 'undefined') {
    cachedWordAudio = new Audio()
  }
  return cachedWordAudio
}

function getCachedSentenceAudio(): HTMLAudioElement | null {
  if (!cachedSentenceAudio && typeof Audio !== 'undefined') {
    cachedSentenceAudio = new Audio()
  }
  return cachedSentenceAudio
}

export function cancelWordPracticeAudio() {
  wordPlaybackGeneration++
  ttsPlaybackGeneration++
  if (typeof speechSynthesis !== 'undefined') {
    try {
      speechSynthesis.pause()
      speechSynthesis.cancel()
    } catch (e) {}
  }
  const wordAudio = getCachedWordAudio()
  if (wordAudio) {
    wordAudio.onended = null
    wordAudio.onerror = null
    wordAudio.pause()
    wordAudio.currentTime = 0
  }
  const sentenceAudio = getCachedSentenceAudio()
  if (sentenceAudio) {
    sentenceAudio.onended = null
    sentenceAudio.onerror = null
    sentenceAudio.pause()
    sentenceAudio.currentTime = 0
  }
}`;

content = content.replace(targetAudioBlock, replaceAudioBlock);

// 2. Update useTTsPlayAudio to prefer Youdao audio with fallback to SpeechSynthesis
const targetTtsBlock = `export function useTTsPlayAudio() {
  const settingStore = useSettingStore()

  function play(text: string, options: TTsPlayOptions = {}) {
    if (!text || typeof speechSynthesis === 'undefined') return
    const generation = ++ttsPlaybackGeneration
    speechSynthesis.cancel() // 防止 Chrome 队列卡死
    let msg = new SpeechSynthesisUtterance(text)
    msg.rate = options.rate ?? settingStore.wordSoundSpeed
    msg.volume = options.volume ?? settingStore.wordSoundVolume / 100
    msg.pitch = options.pitch ?? 1
    msg.lang = options.lang ?? 'en-US'
    msg.onend = () => options.onEnd?.()
    msg.onerror = () => options.onEnd?.()
    getVoicesAsync().then((voices: any[]) => {
      if (generation !== ttsPlaybackGeneration) return
      // 优先使用用户在当前浏览器配置的声色
      const browserKey = getBrowserKey()
      const savedVoiceName = settingStore?.ttsVoiceMap?.find(v => v.key === browserKey)?.voice
      if (savedVoiceName) {
        const savedVoice = voices.find(v => v.name === savedVoiceName)
        if (savedVoice) {
          msg.voice = savedVoice
          speechSynthesis.speak(msg)
          return
        }
      }
      // 回退：优先找 Emma / US，否则取第一个英文声色
      let voiceList = voices.filter(v => v.lang === 'en-US')
      if (voiceList && voiceList.length) {
        msg.voice = voiceList.find(v => v.name.includes('US') || v.name.includes('Emma')) ?? voiceList[0]
      }
      speechSynthesis.speak(msg)
    })
  }

  return play
}`;

const replaceTtsBlock = `export function useTTsPlayAudio() {
  const settingStore = useSettingStore()

  function fallbackSpeech(text: string, options: TTsPlayOptions, generation: number) {
    if (typeof speechSynthesis === 'undefined') {
      options.onEnd?.()
      return
    }
    try {
      speechSynthesis.cancel()
      let msg = new SpeechSynthesisUtterance(text)
      msg.rate = options.rate ?? settingStore.wordSoundSpeed
      msg.volume = options.volume ?? settingStore.wordSoundVolume / 100
      msg.pitch = options.pitch ?? 1
      msg.lang = options.lang ?? 'en-US'
      msg.onend = () => {
        if (generation !== ttsPlaybackGeneration) return
        options.onEnd?.()
      }
      msg.onerror = () => {
        if (generation !== ttsPlaybackGeneration) return
        options.onEnd?.()
      }
      getVoicesAsync().then((voices: any[]) => {
        if (generation !== ttsPlaybackGeneration) return
        if (Array.isArray(voices) && voices.length > 0) {
          const browserKey = getBrowserKey()
          const savedVoiceName = settingStore?.ttsVoiceMap?.find(v => v.key === browserKey)?.voice
          if (savedVoiceName) {
            const savedVoice = voices.find(v => v.name === savedVoiceName)
            if (savedVoice) {
              msg.voice = savedVoice
              speechSynthesis.speak(msg)
              return
            }
          }
          let voiceList = voices.filter(v => v.lang === 'en-US' || v.lang.startsWith('en'))
          if (voiceList && voiceList.length) {
            msg.voice = voiceList.find(v => v.name.includes('US') || v.name.includes('Emma')) ?? voiceList[0]
          }
        }
        speechSynthesis.speak(msg)
      }).catch(() => {
        speechSynthesis.speak(msg)
      })
    } catch (e) {
      options.onEnd?.()
    }
  }

  function play(text: string, options: TTsPlayOptions = {}) {
    if (!text || typeof window === 'undefined') return
    const generation = ++ttsPlaybackGeneration
    cancelWordPracticeAudio()
    ttsPlaybackGeneration = generation

    const cleanText = text.trim()
    const sentenceAudio = getCachedSentenceAudio()

    if (!sentenceAudio) {
      fallbackSpeech(cleanText, options, generation)
      return
    }

    const soundType = settingStore.soundType === 'uk' ? 1 : 2
    const url = \`\${PronunciationApi}\${encodeURIComponent(cleanText)}&type=\${soundType}\`

    sentenceAudio.src = url
    sentenceAudio.volume = options.volume ?? (settingStore.sentenceSoundVolume / 100)
    sentenceAudio.playbackRate = options.rate ?? settingStore.sentenceSoundSpeed

    sentenceAudio.onended = () => {
      if (generation !== ttsPlaybackGeneration) return
      options.onEnd?.()
    }

    sentenceAudio.onerror = () => {
      if (generation !== ttsPlaybackGeneration) return
      fallbackSpeech(cleanText, options, generation)
    }

    const playPromise = sentenceAudio.play()
    if (playPromise !== undefined) {
      playPromise.catch(() => {
        if (generation !== ttsPlaybackGeneration) return
        fallbackSpeech(cleanText, options, generation)
      })
    }
  }

  return play
}`;

content = content.replace(targetTtsBlock, replaceTtsBlock);

fs.writeFileSync(filePath, content, 'utf8');
console.log('sound.ts updated successfully with native Youdao sentence pronunciation!');
