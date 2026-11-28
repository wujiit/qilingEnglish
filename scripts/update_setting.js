const fs = require('fs');
const path = require('path');

const filePath = path.join(__dirname, '../app/pages/setting.vue');
let content = fs.readFileSync(filePath, 'utf8');

// 1. Add imports to script
const importTarget = "import BackupGateDialog from '@/components/dialog/BackupGateDialog.vue'";
const importReplacement = `import BackupGateDialog from '@/components/dialog/BackupGateDialog.vue'
import { useUserStore } from '@/core/stores/user'
import { useAccountSync } from '@/core/composables/useAccountSync'`;

content = content.replace(importTarget, importReplacement);

// 2. Add store and sync initialization in script
const initTarget = "const Dialog = defineAsyncComponent(() => import('@/base/dialog/Dialog.vue'))";
const initReplacement = `const Dialog = defineAsyncComponent(() => import('@/base/dialog/Dialog.vue'))
const userStore = useUserStore()
const accountSync = useAccountSync()`;

content = content.replace(initTarget, initReplacement);

// 3. Add account sync section at tabIndex === 6
const tab6Target = `<div v-if="tabIndex === 6">`;
const tab6Replacement = `<div v-if="tabIndex === 6">
            <!-- 记词猫官方云端同步 -->
            <div class="p-5 rounded-2xl bg-indigo-500/10 border border-solid border-indigo-500/30 mb-6">
              <div class="flex items-center justify-between mb-3">
                <div class="flex items-center gap-2.5">
                  <div class="w-8 h-8 rounded-xl bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center text-white font-bold text-sm shadow-md">
                    小
                  </div>
                  <div>
                    <div class="font-bold text-base text-[var(--color-main-text)]">记词猫官方云端同步</div>
                    <div class="text-xs text-gray">无需配置任何第三方数据库，开箱即用的多端实时同步</div>
                  </div>
                </div>
                <div>
                  <span v-if="userStore.isLoggedIn" class="text-xs px-2.5 py-1 rounded-full bg-emerald-500/10 text-emerald-600 font-medium">● 已开启同步</span>
                  <span v-else class="text-xs px-2.5 py-1 rounded-full bg-slate-200 dark:bg-slate-700 text-slate-500 font-medium">○ 未登录</span>
                </div>
              </div>

              <!-- 未登录状态 -->
              <div v-if="!userStore.isLoggedIn" class="pt-2 flex items-center justify-between">
                <div class="text-xs text-slate-500">
                  登录记词猫账号后，您的背词进度、错词本与 FSRS 记忆卡片将自动在手机与电脑间同步。
                </div>
                <BaseButton size="large" @click="userStore.openLogin()">立即登录 / 注册</BaseButton>
              </div>

              <!-- 已登录状态 -->
              <div v-else class="pt-2 space-y-3">
                <div class="flex items-center justify-between text-xs text-slate-600 dark:text-slate-300">
                  <div>当前账号：<span class="font-bold text-[var(--color-main-text)]">{{ userStore.userInfo?.username }}</span> <span v-if="userStore.userInfo?.nickname">({{ userStore.userInfo?.nickname }})</span></div>
                  <div class="flex gap-2">
                    <BaseButton size="small" @click="accountSync.pushToCloud()">☁️ 立即同步至云端</BaseButton>
                    <BaseButton size="small" @click="accountSync.pullFromCloud()">📥 从云端拉取</BaseButton>
                    <BaseButton size="small" @click="userStore.logout()">退出登录</BaseButton>
                  </div>
                </div>
              </div>
            </div>

            <div class="line my-6"></div>`;

content = content.replace(tab6Target, tab6Replacement);

fs.writeFileSync(filePath, content, 'utf8');
console.log('setting.vue successfully updated!');
