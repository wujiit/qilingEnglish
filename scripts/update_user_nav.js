const fs = require('fs');
const path = require('path');

// 1. Update default.vue
const defaultVuePath = path.join(__dirname, '../app/layouts/default.vue');
let defaultContent = fs.readFileSync(defaultVuePath, 'utf8');

// Sidebar link
const sidebarTarget = `        <!--        <div class="row" @click="router.push('/user')">-->
        <!--          <IconFluentPerson20Regular/>-->
        <!--          <span >用户</span>-->
        <!--        </div>-->`;

const sidebarReplacement = `        <NuxtLink to="/user" class="row">
          <IconFluentPerson20Regular />
          <span>个人中心</span>
        </NuxtLink>`;

defaultContent = defaultContent.replace(sidebarTarget, sidebarReplacement);

// Dropdown link in default.vue
const dropdownTarget = `<div class="px-3 py-1.5 text-[11px] text-slate-400 border-0 border-b border-solid border-[var(--color-item-border)]">
                已登录: {{ userStore.userInfo?.username }}
              </div>`;

const dropdownReplacement = `<div class="px-3 py-1.5 text-[11px] text-slate-400 border-0 border-b border-solid border-[var(--color-item-border)]">
                已登录: {{ userStore.userInfo?.username }}
              </div>
              <NuxtLink
                to="/user"
                class="block w-full text-left px-3 py-2 text-xs text-[var(--color-main-text)] hover:bg-indigo-500/10 hover:text-indigo-600 no-underline flex items-center gap-2"
              >
                👤 个人用户中心
              </NuxtLink>`;

defaultContent = defaultContent.replace(dropdownTarget, dropdownReplacement);
fs.writeFileSync(defaultVuePath, defaultContent, 'utf8');
console.log('default.vue updated with user center link!');

// 2. Update index.vue
const indexVuePath = path.join(__dirname, '../app/pages/index.vue');
let indexContent = fs.readFileSync(indexVuePath, 'utf8');

const indexDropdownTarget = `<div class="px-3 py-1.5 text-[11px] text-[var(--hw-text-3)] border-b border-[var(--hw-border)]">
                  已登录: {{ userStore.userInfo?.username }}
                </div>`;

const indexDropdownReplacement = `<div class="px-3 py-1.5 text-[11px] text-[var(--hw-text-3)] border-b border-[var(--hw-border)]">
                  已登录: {{ userStore.userInfo?.username }}
                </div>
                <NuxtLink
                  to="/user"
                  class="block w-full text-left px-3 py-2 text-xs text-[var(--hw-text)] hover:bg-[rgba(124,58,237,.08)] hover:text-[#7c3aed] no-underline flex items-center gap-2"
                >
                  👤 个人用户中心
                </NuxtLink>`;

indexContent = indexContent.replace(indexDropdownTarget, indexDropdownReplacement);
fs.writeFileSync(indexVuePath, indexContent, 'utf8');
console.log('index.vue updated with user center link!');
