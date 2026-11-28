<script setup lang="ts">
import { BaseIcon } from '@/base'
import { defineAsyncComponent, ref } from 'vue'

const showWechatDialog = ref(false)
const Dialog = defineAsyncComponent(() => import('@/base/dialog/Dialog.vue'))
</script>

<template>
  <BaseIcon :title="$t('wechat_group')" @click="showWechatDialog = true">
    <IconSimpleIconsWechat class="color-green-500" />
  </BaseIcon>
  <Dialog v-model="showWechatDialog" title="记词猫 官方用户交流与客服">
    <div class="w-full max-w-md p-6 pt-2">
      <div class="mb-4 text-xs md:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
        欢迎加入记词猫官方交流群，与数万外语学习者一同打卡练字、获取最新权威词库资料更新与专属学习指导。
      </div>
      <div class="text-center p-6 rounded-2xl bg-slate-50 dark:bg-white/5 border border-slate-200/80 dark:border-white/10">
        <div class="w-16 h-16 rounded-full bg-emerald-100 dark:bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 mx-auto mb-3 flex items-center justify-center text-3xl">
          💬
        </div>
        <div class="text-base font-bold text-slate-800 dark:text-white mb-1">官方在线客服与答疑</div>
        <p class="text-xs text-slate-500 dark:text-slate-400 max-w-xs mx-auto">
          若群二维码失效或需要人工答疑，请前往【反馈】页面留言，客服人员将在 24 小时内与您取得联系。
        </p>
      </div>
    </div>
  </Dialog>
</template>

<style scoped lang="scss"></style>
