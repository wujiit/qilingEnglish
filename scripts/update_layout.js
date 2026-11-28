const fs = require('fs');
const path = require('path');

const filePath = path.join(__dirname, '../app/layouts/default.vue');
let content = fs.readFileSync(filePath, 'utf8');

// 1. Add imports to script
const importTarget = "import WordCollectPopover from '@/components/word/WordCollectPopover.vue'";
const importReplacement = `import WordCollectPopover from '@/components/word/WordCollectPopover.vue'
import { useUserStore } from '@/core/stores/user'
import { useAccountSync } from '@/core/composables/useAccountSync'
import AuthModal from '@/components/dialog/AuthModal.vue'`;

content = content.replace(importTarget, importReplacement);

// 2. Add store and sync initialization
const storeTarget = "const settingStore = useSettingStore()";
const storeReplacement = `const settingStore = useSettingStore()
const userStore = useUserStore()
const accountSync = useAccountSync()`;

content = content.replace(storeTarget, storeReplacement);

// 3. Add userStore.init() to onMounted
const mountTarget = `onMounted(() => {
  init()`;
const mountReplacement = `onMounted(() => {
  userStore.init()
  init()`;

content = content.replace(mountTarget, mountReplacement);

// 4. Add user action button to top right
const headerTarget = `<div class="absolute right-4 top-4 flex z-1 gap-2" v-if="showIcon">`;
const headerReplacement = `<div class="absolute right-4 top-4 flex z-1 items-center gap-2" v-if="showIcon">
        <!-- 用户登录 / 状态 -->
        <template v-if="!userStore.isLoggedIn">
          <button
            type="button"
            class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl font-medium text-xs text-white bg-gradient-to-r from-indigo-600 to-purple-600 shadow-sm hover:opacity-90 active:scale-95 cursor-pointer border-none transition"
            @click="userStore.openLogin()"
          >
            <IconFluentPerson20Regular class="w-4 h-4" />
            <span>登录 / 注册</span>
          </button>
        </template>
        <template v-else>
          <div class="relative group/user">
            <button
              type="button"
              class="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border border-solid border-[var(--color-item-border)] bg-[var(--color-item-bg)] text-xs font-medium text-[var(--color-main-text)] cursor-pointer hover:border-indigo-500 transition shadow-sm"
            >
              <span
                class="w-5 h-5 rounded-full bg-gradient-to-tr from-purple-500 to-indigo-500 text-white flex items-center justify-center text-[10px] font-bold"
              >
                {{ (userStore.userInfo?.nickname || userStore.userInfo?.username || '用')[0].toUpperCase() }}
              </span>
              <span class="max-w-[70px] truncate">{{ userStore.userInfo?.nickname || userStore.userInfo?.username }}</span>
            </button>
            <!-- Dropdown -->
            <div
              class="absolute right-0 top-full mt-1.5 w-44 py-1.5 rounded-xl bg-[var(--color-item-bg,#fff)] border border-solid border-[var(--color-item-border,#e2e8f0)] shadow-xl opacity-0 scale-95 pointer-events-none group-hover/user:opacity-100 group-hover/user:scale-100 group-hover/user:pointer-events-auto transition-all duration-150 z-50"
            >
              <div class="px-3 py-1.5 text-[11px] text-slate-400 border-0 border-b border-solid border-[var(--color-item-border)]">
                已登录: {{ userStore.userInfo?.username }}
              </div>
              <button
                type="button"
                class="w-full text-left px-3 py-2 text-xs text-[var(--color-main-text)] hover:bg-indigo-500/10 hover:text-indigo-600 cursor-pointer border-none bg-transparent flex items-center gap-2"
                @click="accountSync.pushToCloud()"
              >
                ☁️ 立即同步至云端
              </button>
              <button
                type="button"
                class="w-full text-left px-3 py-2 text-xs text-[var(--color-main-text)] hover:bg-indigo-500/10 hover:text-indigo-600 cursor-pointer border-none bg-transparent flex items-center gap-2"
                @click="accountSync.pullFromCloud()"
              >
                📥 从云端拉取进度
              </button>
              <a
                v-if="userStore.userInfo?.role === 'admin'"
                href="/admin"
                target="_blank"
                class="block w-full text-left px-3 py-2 text-xs text-[var(--color-main-text)] hover:bg-indigo-500/10 hover:text-indigo-600 no-underline flex items-center gap-2"
              >
                ⚙️ 后台管理中心
              </a>
              <div class="border-0 border-t border-solid border-[var(--color-item-border)] my-1"></div>
              <button
                type="button"
                class="w-full text-left px-3 py-2 text-xs text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/30 cursor-pointer border-none bg-transparent flex items-center gap-2"
                @click="userStore.logout()"
              >
                🚪 退出登录
              </button>
            </div>
          </div>
        </template>`;

content = content.replace(headerTarget, headerReplacement);

// 5. Mount AuthModal in layout
const popoverTarget = `<WordCollectPopover />`;
const popoverReplacement = `<WordCollectPopover />\n    <AuthModal />`;
content = content.replace(popoverTarget, popoverReplacement);

fs.writeFileSync(filePath, content, 'utf8');
console.log('default.vue successfully updated!');
