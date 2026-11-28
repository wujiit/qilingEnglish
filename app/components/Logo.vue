<script setup lang="ts">
import { useRouter } from 'vue-router'

const router = useRouter()

function goHome() {
  router.push('/')
}
</script>

<template>
  <div class="flex items-center gap-2.5 cursor-pointer select-none py-1" @click="goHome">
    <img
      src="/imgs/logo/logo.png"
      class="w-9 h-9 object-contain shrink-0 transition-transform duration-200 hover:scale-105"
      alt="记词猫"
    />
    <span class="font-bold text-xl tracking-tight color-main whitespace-nowrap">
      记词猫
    </span>
  </div>
</template>

<style scoped lang="scss"></style>
