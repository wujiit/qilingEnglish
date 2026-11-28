import { onMounted, watchEffect } from 'vue'
import { useSettingStore } from '../stores/setting'
import { useBaseStore } from '../stores/base'
import { useRuntimeStore } from '../stores/runtime'
import { ref } from 'vue'

import { ENV, PronunciationApi, SoundFileOptions } from '../config/env'
import { Toast } from '@/base'
import { extractJapanesePronunciation, romajiToHiragana } from '../utils/kana'

/**
 * 获取当前浏览器的 OS+浏览器 组合 key，用于 ttsVoiceMap 的索引
 * 返回如 "mac+chrome" / "windows+edge" / "ios+safari" 等固定组合
 */
export function getBrowserKey(): string {
  if (typeof navigator === 'undefined') return 'unknown+unknown'
  const ua = navigator.userAgent

  let os = 'unknown'
  if (/iPad|iPhone|iPod/.test(ua)) {
    os = 'ios'
  } else if (/Android/.test(ua)) {
    os = 'android'
  } else if (/Macintosh|Mac OS X/.test(ua)) {
    os = 'mac'
  } else if (/Windows/.test(ua)) {
    os = 'windows'
  } else if (/Linux/.test(ua)) {
    os = 'linux'
  }

  let browser = 'unknown'
  if (/Edg\//.test(ua)) {
    browser = 'edge'
  } else if (/OPR\/|Opera/.test(ua)) {
    browser = 'opera'
  } else if (/Chrome\//.test(ua)) {
    browser = 'chrome'
  } else if (/Firefox\//.test(ua)) {
    browser = 'firefox'
  } else if (/Safari\//.test(ua)) {
    browser = 'safari'
  }

  return `${os}+${browser}`
}

export function useSound(audioSrcList?: string[], audioFileLength?: number) {
  let audioList = ref<HTMLAudioElement[]>([])
  let audioLength = ref(1)
  let index = ref(0)

  onMounted(() => {
    if (audioSrcList) setAudio(audioSrcList, audioFileLength)
  })

  // 这里同一个音频弄好几份是为了快速打字时可同时发音
  function setAudio(audioSrcList2: string[], audioFileLength2?: number) {
    //@ts-ignore
    if (import.meta.server) return
    if (audioFileLength2) audioLength.value = audioFileLength2
    audioList.value = []
    for (let i = 0; i < audioLength.value; i++) {
      audioSrcList2.map(src => audioList.value.push(new Audio(ENV.RESOURCE_URL + src)))
    }
    index.value = 0
  }

  function play(volume: number = 100) {
    index.value++
    if (audioList.value.length > 1 && audioList.value.length !== audioLength.value) {
      let htmlAudioElement = audioList.value[index.value % audioList.value.length]
      if (htmlAudioElement) {
        htmlAudioElement.volume = volume / 100
        void htmlAudioElement.play().catch(() => {})
      }
    } else {
      let htmlAudioElement1 = audioList.value[index.value % audioLength.value]
      if (htmlAudioElement1) {
        htmlAudioElement1.volume = volume / 100
        void htmlAudioElement1.play().catch(() => {})
      }
    }
  }

  return { play, setAudio }
}

let keyboardPlayFn: ((volume: number) => void) | null = null
export function usePlayKeyboardAudio() {
  const settingStore = useSettingStore()

  if (!keyboardPlayFn) {
    const { play, setAudio } = useSound()

    watchEffect(() => {
      if (!settingStore.keyboardSound) return
      if (!SoundFileOptions.find(v => v.label === settingStore.keyboardSoundFile)) {
        settingStore.keyboardSoundFile = '机械键盘2'
      }
      let urlList = getAudioFileUrl(settingStore.keyboardSoundFile)
      setAudio(urlList, urlList.length === 1 ? 4 : 1)
    })

    keyboardPlayFn = play
  }

  function playAudio() {
    if (settingStore.keyboardSound) {
      keyboardPlayFn!(settingStore.keyboardSoundVolume)
    }
  }

  return playAudio
}

let sharedAudioCtx: any = null
function getSharedAudioContext(): any {
  if (typeof window === 'undefined') return null
  const AudioCtx = window.AudioContext || (window as any).webkitAudioContext
  if (!AudioCtx) return null
  if (!sharedAudioCtx || sharedAudioCtx.state === 'closed') {
    sharedAudioCtx = new AudioCtx()
  }
  if (sharedAudioCtx.state === 'suspended') {
    void sharedAudioCtx.resume().catch(() => {})
  }
  return sharedAudioCtx
}

/** 柔和低频敲错音效 (温和的橡胶敲击声 180Hz -> 110Hz，不刺耳) */
export function playBeepWebAudio(volume = 0.5): boolean {
  try {
    const ctx = getSharedAudioContext()
    if (!ctx) return false
    const now = ctx.currentTime

    const osc = ctx.createOscillator()
    const gain = ctx.createGain()

    osc.type = 'triangle'
    osc.frequency.setValueAtTime(180, now)
    osc.frequency.exponentialRampToValueAtTime(110, now + 0.08)

    gain.gain.setValueAtTime(0.35 * volume, now)
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.08)

    osc.connect(gain)
    gain.connect(ctx.destination)

    osc.start(now)
    osc.stop(now + 0.08)
    return true
  } catch (e) {
    return false
  }
}

/** 悦耳纯净的拼写完成和弦升调 (C5->E5->G5->C6 梦幻水晶音，成就感拉满) */
export function playChimeWebAudio(volume = 0.7): boolean {
  try {
    const ctx = getSharedAudioContext()
    if (!ctx) return false
    const now = ctx.currentTime

    const notes = [
      { freq: 523.25, time: 0, dur: 0.22, amp: 0.35 },
      { freq: 659.25, time: 0.09, dur: 0.25, amp: 0.38 },
      { freq: 783.99, time: 0.18, dur: 0.35, amp: 0.42 },
      { freq: 1046.5, time: 0.28, dur: 0.55, amp: 0.45 },
    ]

    notes.forEach(n => {
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()

      osc.type = 'sine'
      osc.frequency.setValueAtTime(n.freq, now + n.time)

      gain.gain.setValueAtTime(0, now + n.time)
      gain.gain.linearRampToValueAtTime(n.amp * volume, now + n.time + 0.015)
      gain.gain.exponentialRampToValueAtTime(0.001, now + n.time + n.dur)

      osc.connect(gain)
      gain.connect(ctx.destination)

      osc.start(now + n.time)
      osc.stop(now + n.time + n.dur)
    })
    return true
  } catch (e) {
    return false
  }
}

let playBeep: ((volume?: number) => void) | null = null
export function usePlayBeep() {
  const settingStore = useSettingStore()
  if (!playBeep) {
    const { play } = useSound([`/sound/beep.wav`], 1)
    playBeep = play
  }

  function playAudio() {
    if (settingStore.effectSound) {
      const vol = settingStore.effectSoundVolume / 100
      const ok = playBeepWebAudio(vol)
      if (!ok && playBeep) {
        playBeep(settingStore.effectSoundVolume)
      }
    }
  }

  return playAudio
}

export function usePlayCorrect() {
  const settingStore = useSettingStore()
  const { play } = useSound([`/sound/correct.wav`], 1)

  function playAudio() {
    if (settingStore.effectSound) {
      const vol = settingStore.effectSoundVolume / 100
      const ok = playChimeWebAudio(vol)
      if (!ok) {
        play(settingStore.effectSoundVolume)
      }
    }
  }

  return playAudio
}

const activeWordPlayCountMap = new Map<string, number>()
let resetWordPlayCountTimer = -1

export function resetActiveWordPlayCount(word: string) {
  if (!word) return
  activeWordPlayCountMap.delete(word.trim().toLowerCase())
}

let cachedWordAudio: HTMLAudioElement | null = null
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
}

export interface PlayAudioOptions {
  lang?: string
  phonetic?: string
}

// 保证 Utterance 对象不被浏览器 GC 提前回收导致朗读中断或挂起（Chrome/Edge 常见缺陷）
let activeJapaneseUtterance: SpeechSynthesisUtterance | null = null
let activeJapaneseTimeout: any = null

export function speakJapaneseTTS(
  text: string,
  options?: { rate?: number; volume?: number; onEnd?: () => void }
) {
  if (typeof window === 'undefined' || typeof speechSynthesis === 'undefined') {
    options?.onEnd?.()
    return
  }

  try {
    if (activeJapaneseTimeout) {
      clearTimeout(activeJapaneseTimeout)
      activeJapaneseTimeout = null
    }

    if (speechSynthesis.speaking || speechSynthesis.pending) {
      speechSynthesis.cancel()
    }
    if (speechSynthesis.paused) {
      speechSynthesis.resume()
    }

    // 提取纯日文发音文本（若含汉字注音如 食べる(たべる) 则提取 たべる 或纯假名）
    let cleanText = text.trim()
    const matchFurigana = cleanText.match(/\(([^)]+)\)/) || cleanText.match(/（([^）]+)）/)
    if (matchFurigana && matchFurigana[1]) {
      cleanText = matchFurigana[1].trim()
    } else {
      cleanText = cleanText.replace(/[()（）]/g, ' ').trim()
    }
    // 若为纯罗马音（如 aiueo），转为平假名（あいうえお）供日文 TTS 发音
    if (!/[\u3040-\u309F\u30A0-\u30FF\u4E00-\u9FAF]/.test(cleanText)) {
      cleanText = romajiToHiragana(cleanText) || cleanText
    }

    const msg = new SpeechSynthesisUtterance(cleanText)
    activeJapaneseUtterance = msg
    ;(window as any).__activeJapaneseUtterance = msg

    msg.lang = 'ja-JP'
    msg.rate = options?.rate ?? 1.0
    msg.volume = options?.volume ?? 1.0

    const voices = speechSynthesis.getVoices?.() || []
    if (voices.length > 0) {
      const jaVoice = voices.find(
        v =>
          v.lang === 'ja-JP' ||
          v.lang === 'ja_JP' ||
          v.lang?.toLowerCase().startsWith('ja') ||
          /japan|nihon|ayumi|haruka|ichiro|kyoko|otoya|keiko|google 日本語/i.test(v.name)
      )
      if (jaVoice) {
        msg.voice = jaVoice
      }
    }

    let finished = false
    const finish = () => {
      if (finished) return
      finished = true
      if (activeJapaneseTimeout) {
        clearTimeout(activeJapaneseTimeout)
        activeJapaneseTimeout = null
      }
      activeJapaneseUtterance = null
      ;(window as any).__activeJapaneseUtterance = null
      options?.onEnd?.()
    }

    msg.onend = finish
    msg.onerror = finish

    // 5秒安全超时防死锁
    activeJapaneseTimeout = setTimeout(() => {
      if (!finished && activeJapaneseUtterance === msg) {
        finish()
      }
    }, 5000)

    speechSynthesis.speak(msg)
  } catch (err) {
    console.error('[Japanese TTS error]', err)
    activeJapaneseUtterance = null
    options?.onEnd?.()
  }
}

export function usePlayWordAudio() {
  const settingStore = useSettingStore()
  const baseStore = useBaseStore()
  const runtimeStore = useRuntimeStore()

  onMounted(() => {
    // @ts-ignore SSR guard
    if (import.meta.server) return
    getCachedWordAudio()
    if (typeof speechSynthesis !== 'undefined') {
      speechSynthesis.getVoices()
    }
  })

  function playAudio(
    word: string,
    handle: boolean = true,
    onEnd?: () => void,
    onPlay?: () => void,
    options?: PlayAudioOptions
  ) {
    const wordAudio = getCachedWordAudio()
    if (!word || !wordAudio) return
    cancelWordPracticeAudio()
    const generation = ++wordPlaybackGeneration
    let playbackRate = settingStore.wordSoundSpeed
    if (handle) {
      const key = word.trim().toLowerCase()
      const count = activeWordPlayCountMap.get(key) ?? 0
      if (count % 3 !== 0) {
        playbackRate = playbackRate * 0.75
        Toast.success('0.75倍速播放')
      } else {
        Toast.closeAll()
      }
      activeWordPlayCountMap.set(key, count + 1)

      clearTimeout(resetWordPlayCountTimer)
      resetWordPlayCountTimer = setTimeout(() => {
        activeWordPlayCountMap.set(key, 0)
      }, 5000)
    }

    const isJapanese =
      options?.lang === 'ja' ||
      options?.lang === 'ja-JP' ||
      runtimeStore.editDict?.language === 'ja' ||
      baseStore.sdict?.language === 'ja' ||
      Boolean(baseStore.sdict?.enName?.toLowerCase().includes('japan')) ||
      /[\u3040-\u309F\u30A0-\u30FF]/.test(word) ||
      (options?.phonetic ? /[\u3040-\u309F\u30A0-\u30FF]/.test(options.phonetic) : false)

    const isKorean =
      options?.lang === 'ko' ||
      options?.lang === 'ko-KR' ||
      runtimeStore.editDict?.language === 'ko' ||
      baseStore.sdict?.language === 'ko' ||
      Boolean(baseStore.sdict?.enName?.toLowerCase().includes('korean')) ||
      /[\uAC00-\uD7A3\u1100-\u11FF\u3130-\u318F]/.test(word) ||
      (options?.phonetic ? /[\uAC00-\uD7A3\u1100-\u11FF\u3130-\u318F]/.test(options.phonetic) : false)

    let soundWord = word
    if (isJapanese) {
      soundWord = extractJapanesePronunciation(options?.phonetic || '', word)
      if (!soundWord) {
        soundWord = romajiToHiragana(word) || word
      }
    } else if (isKorean) {
      soundWord = options?.phonetic || word
      if (soundWord.includes('(') && soundWord.includes(')')) {
        soundWord = soundWord.replace(/.*\((.+)\).*/, '$1')
      }
      soundWord = soundWord.replace(/[\[\]]/g, '').trim()
    }

    let url = ''
    if (isJapanese) {
      // 日语使用同源服务端高品质东京标准音 MP3 接口，不依赖 Windows 本地语音包
      url = `/api/audio?audio=${encodeURIComponent(soundWord)}&le=jap`
    } else if (isKorean) {
      // 韩语使用同源服务端高品质首尔标准音 MP3 接口
      url = `/api/audio?audio=${encodeURIComponent(soundWord)}&le=kor`
    } else if (settingStore.soundType === 'uk') {
      url = `${PronunciationApi}${encodeURIComponent(word)}&type=1`
    } else {
      url = `${PronunciationApi}${encodeURIComponent(word)}&type=2`
    }

    let onended = () => {
      if (generation !== wordPlaybackGeneration) return
      onEnd?.()
    }
    wordAudio.onended = onended
    wordAudio.onplay = () => onPlay?.()

    // 播放失败自动走回退
    wordAudio.onerror = () => {
      if (generation !== wordPlaybackGeneration) return
      if (isJapanese) {
        speakJapaneseTTS(soundWord, {
          rate: playbackRate,
          volume: settingStore.wordSoundVolume / 100,
          onEnd: onended,
        })
        return
      }
      const proxyUrl = `/api/audio?audio=${encodeURIComponent(soundWord)}&type=${settingStore.soundType === 'uk' ? '1' : '2'}`

      const fallbackAudio = new Audio(proxyUrl)
      fallbackAudio.volume = settingStore.wordSoundVolume / 100
      fallbackAudio.playbackRate = playbackRate
      fallbackAudio.onended = onended
      fallbackAudio.onerror = () => {
        const ttsPlay = useTTsPlayAudio()
        ttsPlay(soundWord, { rate: playbackRate, onEnd: onended, lang: 'en-US' })
      }
      fallbackAudio.play().catch(() => {
        const ttsPlay = useTTsPlayAudio()
        ttsPlay(soundWord, { rate: playbackRate, onEnd: onended, lang: 'en-US' })
      })
    }

    wordAudio.src = url
    wordAudio.volume = settingStore.wordSoundVolume / 100
    wordAudio.playbackRate = playbackRate
    wordAudio.play().catch((err: any) => {
      if (err?.name === 'AbortError') return
      wordAudio.onerror?.(new Event('error'))
    })
  }

  return playAudio
}

const preloadedAudioSet = new Set<string>()

/**
 * 单词音频静默预加载队列 (提前预热下一词 MP3 缓存，彻底杜绝打字跟打发音顿挫)
 */
export function preloadWordAudio(words: string | string[], options?: { lang?: string; soundType?: string }) {
  // @ts-ignore
  if (import.meta.server || typeof document === 'undefined') return
  const wordList = Array.isArray(words) ? words : [words]
  const settingStore = useSettingStore()
  const soundType = options?.soundType || (settingStore.soundType === 'uk' ? '1' : '2')

  for (const w of wordList.slice(0, 3)) {
    const clean = (w || '').trim().toLowerCase()
    if (!clean || clean.length > 50 || preloadedAudioSet.has(clean)) continue

    preloadedAudioSet.add(clean)
    if (preloadedAudioSet.size > 200) {
      const first = preloadedAudioSet.values().next().value
      if (first) preloadedAudioSet.delete(first)
    }

    try {
      let url = `${PronunciationApi}${encodeURIComponent(clean)}&type=${soundType}`
      if (options?.lang) {
        url += `&le=${encodeURIComponent(options.lang)}`
      }
      const link = document.createElement('link')
      link.rel = 'prefetch'
      link.as = 'fetch'
      link.href = url
      document.head.appendChild(link)
    } catch {}
  }
}

function getVoicesAsync(): Promise<any[]> {
  return new Promise(resolve => {
    if (typeof speechSynthesis === 'undefined') return resolve([])
    const voices = speechSynthesis.getVoices()
    if (voices && voices.length) return resolve(voices)

    let resolved = false
    const onVoices = () => {
      if (!resolved) {
        resolved = true
        resolve(speechSynthesis.getVoices())
      }
    }
    speechSynthesis.onvoiceschanged = onVoices
    setTimeout(() => {
      if (!resolved) {
        resolved = true
        resolve(speechSynthesis.getVoices() || [])
      }
    }, 400)
  })
}

export interface TTsPlayOptions {
  rate?: number
  volume?: number
  pitch?: number
  lang?: string
  onEnd?: () => void
}

let activeEnglishUtterance: SpeechSynthesisUtterance | null = null
let activeEnglishTimeout: any = null

export function useTTsPlayAudio() {
  const settingStore = useSettingStore()

  function fallbackSpeech(text: string, options: TTsPlayOptions, generation: number) {
    if (typeof speechSynthesis === 'undefined') {
      options.onEnd?.()
      return
    }
    try {
      if (activeEnglishTimeout) {
        clearTimeout(activeEnglishTimeout)
        activeEnglishTimeout = null
      }
      if (speechSynthesis.speaking || speechSynthesis.pending) {
        speechSynthesis.cancel()
      }
      if (speechSynthesis.paused) {
        speechSynthesis.resume()
      }
      let msg = new SpeechSynthesisUtterance(text)
      activeEnglishUtterance = msg
      ;(window as any).__activeUtterance = msg

      msg.rate = options.rate ?? settingStore.articleSoundSpeed ?? settingStore.wordSoundSpeed ?? 1.0
      msg.volume = options.volume ?? (settingStore.articleSoundVolume ? settingStore.articleSoundVolume / 100 : settingStore.wordSoundVolume / 100)
      msg.pitch = options.pitch ?? 1
      msg.lang = options.lang ?? 'en-US'

      let finished = false
      const finish = () => {
        if (finished) return
        finished = true
        if (activeEnglishTimeout) {
          clearTimeout(activeEnglishTimeout)
          activeEnglishTimeout = null
        }
        activeEnglishUtterance = null
        ;(window as any).__activeUtterance = null
        if (generation !== ttsPlaybackGeneration) return
        options.onEnd?.()
      }

      msg.onend = finish
      msg.onerror = finish

      const timeoutDuration = Math.max(15000, text.length * 300)
      activeEnglishTimeout = setTimeout(() => {
        if (!finished && activeEnglishUtterance === msg) {
          finish()
        }
      }, timeoutDuration)

      const voices = speechSynthesis.getVoices?.() || []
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
        const targetLang = options.lang || 'en-US'
        let voiceList = voices.filter(v => v.lang === targetLang || v.lang?.startsWith(targetLang.split('-')[0]))
        if (voiceList && voiceList.length) {
          msg.voice = voiceList.find(v => v.name.includes('US') || v.name.includes('Emma')) ?? voiceList[0]
        }
      }
      speechSynthesis.speak(msg)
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
    const isJapanese =
      options?.lang === 'ja' ||
      options?.lang === 'ja-JP' ||
      /[\u3040-\u309F\u30A0-\u30FF]/.test(cleanText)

    const isKorean =
      options?.lang === 'ko' ||
      options?.lang === 'ko-KR' ||
      /[\uAC00-\uD7A3\u1100-\u11FF\u3130-\u318F]/.test(cleanText)

    const sentenceAudio = getCachedSentenceAudio()

    if (isJapanese || isKorean) {
      if (sentenceAudio) {
        const leParam = isJapanese ? 'jap' : 'kor'
        sentenceAudio.src = `/api/audio?audio=${encodeURIComponent(cleanText)}&le=${leParam}`
        sentenceAudio.volume = options.volume ?? (settingStore.sentenceSoundVolume / 100)
        sentenceAudio.playbackRate = options.rate ?? settingStore.sentenceSoundSpeed
        sentenceAudio.onended = () => {
          if (generation !== ttsPlaybackGeneration) return
          options.onEnd?.()
        }
        sentenceAudio.onerror = () => {
          if (generation !== ttsPlaybackGeneration) return
          speakJapaneseTTS(cleanText, options)
        }
        sentenceAudio.play().catch((err: any) => {
          if (err?.name === 'AbortError') return
          speakJapaneseTTS(cleanText, options)
        })
        return
      }
      speakJapaneseTTS(cleanText, options)
      return
    }
    // 有道词典接口仅适用于单个词汇或极短词组，长句子调用必报 500 错误，直接使用高保真 Web Speech API
    if (!sentenceAudio || cleanText.length > 35 || cleanText.split(/\s+/).length > 5) {
      fallbackSpeech(cleanText, options, generation)
      return
    }

    const soundType = settingStore.soundType === 'uk' ? 1 : 2
    const url = `${PronunciationApi}${encodeURIComponent(cleanText)}&type=${soundType}`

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
      playPromise.catch((err: any) => {
        if (err?.name === 'AbortError') return
        if (generation !== ttsPlaybackGeneration) return
        fallbackSpeech(cleanText, options, generation)
      })
    }
  }

  return play
}

export function usePlayAudio(url: string) {
  void new Audio(url).play().catch(() => {})
}

export function getAudioFileUrl(name: string) {
  if (name === '机械键盘') {
    return [
      `/sound/key-sounds/jixie/机械0.mp3`,
      `/sound/key-sounds/jixie/机械1.mp3`,
      `/sound/key-sounds/jixie/机械2.mp3`,
      `/sound/key-sounds/jixie/机械3.mp3`,
    ]
  } else {
    return [`/sound/key-sounds/${name}.mp3`]
  }
}
