<script setup lang="ts">
const props = defineProps<{
  q: string,
  a?: string | string[],
}>()
let show = $ref(false)
let isArray = $computed(() => typeof props.a !== 'string')
</script>

<template>
  <div class="qa-item my-6">
    <header class="flex justify-between items-center cp font-bold text-lg select-none" @click="show = !show">
      <span class="break-words">{{ q }}</span>
      <IconFluentChevronLeft20Filled class="anim shrink-0 ml-3" :class="show?'transform-rotate-270':'transform-rotate-180'"/>
    </header>
    <div class="content mt-4 text-base text-slate-700 dark:text-slate-300" v-if="show">
      <template v-if="isArray">
        <p v-for="(v,i) in (a as string[])" :key="i" class="mb-2 whitespace-pre-wrap break-words leading-relaxed">{{(a as string[]).length>1?`${i+1}. `:''}}{{v}}</p>
      </template>
      <div v-else class="whitespace-pre-wrap break-words leading-relaxed">{{a}}</div>
      <slot></slot>
    </div>
  </div>
</template>

<style scoped lang="scss">

</style>
