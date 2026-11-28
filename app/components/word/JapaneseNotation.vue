<script setup lang="ts">
import { computed } from 'vue'

interface IProps {
  notation: string
}

const props = defineProps<IProps>()

function isKanji(ch: string): boolean {
  if (!ch) return false
  const c = ch[0]
  return (
    (c >= '\u4e00' && c <= '\u9fcf') ||
    (c >= '\uf900' && c <= '\ufaff') ||
    (c >= '\u3400' && c <= '\u4dbf')
  )
}

interface NotationInfo {
  word: string
  phonetic: string
}

const infos = computed<NotationInfo[]>(() => {
  const notation = props.notation
  if (!notation) return []
  const re = /(.+?)[(（](.+?)[)）]/g
  let match: RegExpExecArray | null
  let start = 0
  const ret: NotationInfo[] = []

  while ((match = re.exec(notation))) {
    const [fullMatch, , phonetic] = match
    let word = match[1]
    if (match.index > start) {
      ret.push({ word: notation.substring(start, match.index), phonetic: '' })
    }
    let kanjiStart = 0
    for (let i = 0; i < word.length; i++) {
      if (!isKanji(word[i])) {
        kanjiStart += 1
      } else if (kanjiStart > 0) {
        ret.push({
          word: word.substring(0, i),
          phonetic: ' ',
        })
        word = word.substring(i)
        break
      }
    }
    ret.push({
      word,
      phonetic,
    })
    start = match.index + fullMatch.length
  }

  if (start < notation.length) {
    ret.push({
      word: notation.substring(start),
      phonetic: '',
    })
  }

  return ret
})
</script>

<template>
  <div class="japanese-notation inline-flex items-end justify-center py-1">
    <ruby class="font-sans text-3xl md:text-4xl font-semibold tracking-wider text-slate-900 dark:text-slate-100">
      <template v-for="(item, idx) in infos" :key="idx">
        {{ item.word }}
        <template v-if="item.phonetic && item.phonetic.trim().length > 0">
          <rp>(</rp>
          <rt class="text-sm md:text-base font-normal text-rose-500 dark:text-rose-400 select-none">{{ item.phonetic }}</rt>
          <rp>)</rp>
        </template>
        <rt v-else-if="item.phonetic === ' '">&nbsp;</rt>
      </template>
    </ruby>
  </div>
</template>

<style scoped>
.japanese-notation ruby {
  ruby-position: over;
}
.japanese-notation rt {
  user-select: none;
}
</style>
