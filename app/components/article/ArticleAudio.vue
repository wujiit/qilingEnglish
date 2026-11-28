<script setup lang="ts">
import type { Article, Sentence } from '@/core/types'
import { ref, watch, computed } from 'vue'
import { get } from 'idb-keyval'
import { Audio } from '@/base'
import { ENV, LOCAL_FILE_KEY } from '@/core/config/env.ts'
import { useTTsPlayAudio } from '@/core/hooks/sound.ts'
import { useSettingStore } from '@/core/stores/setting.ts'

const props = defineProps<{
  article: Article
  autoplay?: boolean
}>()

const emit = defineEmits<{
  (e: 'ended'): []
  (e: 'update-volume', volume: number): void
  (e: 'update-speed', speed: number): void
}>()

const settingStore = useSettingStore()
const ttsPlay = useTTsPlayAudio()

let file = $ref<string | null>(null)
let instance = $ref<{ audioRef: HTMLAudioElement }>({ audioRef: null })
let isAudioError = $ref(false)
let isTtsPlaying = $ref(false)
let currentSentenceIdx = $ref(0)

const allSentences = computed<Sentence[]>(() => {
  if (props.article?.sections?.length) {
    return props.article.sections.flat()
  }
  if (props.article?.text) {
    return props.article.text
      .split('\n')
      .map(s => s.trim())
      .filter(Boolean)
      .map(t => ({ text: t, translate: '', words: [], audioPosition: [0, 0] }))
  }
  return []
})

const handleVolumeUpdate = (volume: number) => {
  emit('update-volume', volume)
}

const handleSpeedUpdate = (speed: number) => {
  emit('update-speed', speed)
}

function handleAudioError() {
  isAudioError = true
  isTtsPlaying = false
}

function playTtsSentence(idx: number) {
  if (!allSentences.value.length || idx >= allSentences.value.length) {
    isTtsPlaying = false
    currentSentenceIdx = 0
    emit('ended')
    return
  }
  if (!isTtsPlaying) return

  currentSentenceIdx = idx
  const sentence = allSentences.value[idx]
  ttsPlay(sentence.text, {
    rate: settingStore.articleSoundSpeed,
    volume: settingStore.articleSoundVolume / 100,
    onEnd: () => {
      if (isTtsPlaying) {
        setTimeout(() => {
          playTtsSentence(idx + 1)
        }, 300)
      }
    }
  })
}

function toggleTtsPlay() {
  if (isTtsPlaying) {
    isTtsPlaying = false
    if (typeof speechSynthesis !== 'undefined') {
      speechSynthesis.cancel()
    }
  } else {
    isTtsPlaying = true
    playTtsSentence(currentSentenceIdx)
  }
}

function stopTts() {
  isTtsPlaying = false
  currentSentenceIdx = 0
  if (typeof speechSynthesis !== 'undefined') {
    speechSynthesis.cancel()
  }
}

function changeSpeed() {
  const speeds = [0.75, 1.0, 1.25, 1.5]
  const current = settingStore.articleSoundSpeed || 1.0
  const nextIdx = (speeds.indexOf(current) + 1) % speeds.length
  settingStore.articleSoundSpeed = speeds[nextIdx]
  handleSpeedUpdate(speeds[nextIdx])
}

watch(
  () => props.article.id,
  () => {
    isAudioError = false
    stopTts()
  }
)

watch(
  () => props.article.audioFileId,
  async () => {
    if (!props.article.audioSrc && props.article.audioFileId) {
      let list = await get(LOCAL_FILE_KEY)
      if (list) {
        let rItem = list.find(file => file.id === props.article.audioFileId)
        if (rItem) {
          file = URL.createObjectURL(rItem.file)
        }
      }
    } else {
      file = null
    }
  },
  { immediate: true }
)

defineExpose({
  play: () => {
    if (isAudioError || (!props.article.audioSrc && !file)) {
      toggleTtsPlay()
    } else {
      instance?.audioRef?.play()
    }
  },
  pause: () => {
    if (isAudioError || (!props.article.audioSrc && !file)) {
      stopTts()
    } else {
      instance?.audioRef?.pause()
    }
  },
  get currentTime() {
    return instance?.audioRef?.currentTime || currentSentenceIdx
  },
  get played() {
    return isTtsPlaying || instance?.audioRef?.played
  },
  get src() {
    return instance?.audioRef?.src || ''
  },
  get volume() {
    return instance?.audioRef?.volume || settingStore.articleSoundVolume / 100
  },
  get playbackRate() {
    return instance?.audioRef?.playbackRate || settingStore.articleSoundSpeed
  }
})
</script>

<template>
  <div
    v-if="isAudioError || (!props.article.audioSrc && !file)"
    class="tts-player flex items-center justify-between gap-3 px-3 py-1.5 rounded-xl bg-blue-50/80 dark:bg-blue-950/40 border border-blue-200/60 dark:border-blue-900/40 shadow-xs max-w-[560px] w-full text-xs md:text-sm"
  >
    <div class="flex items-center gap-2.5">
      <button
        class="w-7 h-7 rounded-full bg-[#409eff] hover:bg-[#3385e0] text-white flex items-center justify-center transition-all shadow-xs cursor-pointer active:scale-95 border-0"
        @click="toggleTtsPlay"
        :title="isTtsPlaying ? '暂停伴读' : '开始整篇伴读'"
      >
        <svg v-if="isTtsPlaying" class="w-3.5 h-3.5" viewBox="0 0 24 24" fill="currentColor">
          <path d="M6 4h4v16H6V4zm8 0h4v16h-4V4z" />
        </svg>
        <svg v-else class="w-3.5 h-3.5 ml-0.5" viewBox="0 0 24 24" fill="currentColor">
          <path d="M8 5v14l11-7z" />
        </svg>
      </button>
      <div class="flex flex-col">
        <span class="font-bold text-blue-700 dark:text-blue-300 flex items-center gap-1">
          <span>🔊 智能语音伴读</span>
          <span class="text-[10px] px-1 py-0.2 rounded-full bg-blue-100 dark:bg-blue-900/60 text-blue-600 dark:text-blue-300 font-normal">TTS</span>
        </span>
        <span class="text-[11px] text-gray-500 dark:text-gray-400">
          {{ isTtsPlaying ? `正在朗读：第 ${currentSentenceIdx + 1} / ${allSentences.length} 句` : `点击整篇连播 (共 ${allSentences.length} 句)` }}
        </span>
      </div>
    </div>
    <div class="flex items-center gap-1.5">
      <button
        class="px-2 py-0.5 rounded-md text-xs font-medium border border-gray-200 dark:border-gray-700 hover:border-[#409eff] text-gray-600 dark:text-gray-300 bg-white dark:bg-gray-800 cursor-pointer"
        @click="changeSpeed"
        :title="'语速: ' + (settingStore.articleSoundSpeed || 1.0) + 'x'"
      >
        {{ settingStore.articleSoundSpeed || 1.0 }}x
      </button>
      <button
        v-if="isTtsPlaying"
        class="px-2 py-0.5 rounded-md text-xs font-medium border border-red-200 dark:border-red-900 text-red-500 bg-white dark:bg-gray-800 cursor-pointer"
        @click="stopTts"
        title="停止伴读"
      >
        停止
      </button>
    </div>
  </div>

  <Audio
    v-bind="$attrs"
    ref="instance"
    v-else-if="props.article.audioSrc"
    :src="props.article.audioSrc.startsWith('http') ? props.article.audioSrc : (ENV.RESOURCE_URL + props.article.audioSrc)"
    @ended="emit('ended')"
    @error="handleAudioError"
    @update-volume="handleVolumeUpdate"
    @update-speed="handleSpeedUpdate"
  />
  <Audio
    v-bind="$attrs"
    ref="instance"
    v-else-if="file"
    :src="file"
    @ended="emit('ended')"
    @error="handleAudioError"
    @update-volume="handleVolumeUpdate"
    @update-speed="handleSpeedUpdate"
  />
</template>

<style scoped lang="scss">
.tts-player {
  animation: fadeIn 0.3s ease;
}
@keyframes fadeIn {
  from { opacity: 0; transform: translateY(4px); }
  to { opacity: 1; transform: translateY(0); }
}
</style>
