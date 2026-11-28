# 启灵英语 (记词猫) · 网页端

<p align="center">
  <img src="./public/imgs/logo/logo.png" alt="启灵英语 · 记词猫" width="180" style="border-radius: 20px; box-shadow: 0 4px 16px rgba(0,0,0,0.08);" />
</p>

<p align="center">
  <b>全键盘肌肉记忆双语伴读与高效背词平台</b><br/>
  <sub>敲击之间强化记忆，科学抗遗忘，让每一次按键都转化为长效语感</sub>
</p>

<p align="center">
  <a href="https://github.com/zyronon/TypeWords/blob/master/LICENSE"><img src="https://img.shields.io/badge/License-GPL--3.0-blue.svg" alt="License: GPL-3.0"></a>
  <img src="https://img.shields.io/badge/Vue-3.5-brightgreen.svg" alt="Vue 3">
  <img src="https://img.shields.io/badge/Nuxt-4.x-00DC82.svg" alt="Nuxt">
  <img src="https://img.shields.io/badge/TypeScript-5.x-3178C6.svg" alt="TypeScript">
  <img src="https://img.shields.io/badge/UnoCSS-原子化CSS-darkgreen.svg" alt="UnoCSS">
  <a href="https://github.com/zyronon/TypeWords"><img src="https://img.shields.io/badge/Upstream-TypeWords-orange.svg" alt="Based on TypeWords"></a>
</p>

---

## 💡 项目来源与致谢 (Attribution & Acknowledgement)

本项目网页端前端代码**基于优秀开源项目 [zyronon/TypeWords](https://github.com/zyronon/TypeWords) 进行二次开发与功能增强**。

在此衷心感谢原作者 [@zyronon](https://github.com/zyronon) 及其开源社区贡献者的杰出构想与无私分享！我们在原项目出色的打字背单词体验基础上，进一步扩充了自然拼读专区、语法模块、深度词典查询、学习打卡与海报生成、多款按键音效等功能，并优化了合规页面与系统配置集成。

本项目同样遵循 **GPL-3.0** 开源协议开放前端代码，欢迎共同交流与完善。

---

## ✨ 核心特性

### 1. 全键盘肌肉记忆背词
- **多元练习模式**：提供「跟写」、「听写」、「自测」、「默写」4 种进阶模式，摆脱传统死记硬背。
- **科学记忆曲线**：支持基于艾宾浩斯抗遗忘曲线与现代 FSRS（Free Spaced Repetition Scheduler）记忆算法，动态安排复习，针对性强化弱项。
- **全方位单词解析**：音标、英美原声发音、权威释义、实用例句、词根词缀剖析与派生短语一应俱全。
- **错词本与生词本**：练习中输入错误的单词自动归集至错词本；掌握词汇可一键标记跳过，避免无效重复。

### 2. 双语名著与文章伴读
- 内置经典文学作品、精选英语演讲与日常会话篇目。
- 逐句跟打伴读模式，边敲键盘边听地道原声朗读，深度建立语感与长句结构认知。
- 支持全文/段落对照翻译与一键朗读。

### 3. 自然拼读专区 (Phonics)
- 系统归纳英语 26 个字母及复合元辅音的拼读规律与发音要领。
- 字母形音对照，配合专项听辨与拼写练习，让发音与拼写自然关联。

### 4. 语法专题跟练 (Grammar)
- 涵盖时态、语态、从句、非谓语动词等高频核心语法点。
- 理论规则剖析结合全键盘即时交互训练，学练结合。

### 5. 深度词典查询与词汇拓展 (Dictionary)
- 内置离线常用大容量学习词库（大学英语四六级、考研英语、高考3500、中考、托福、雅思、GRE、专四专八等）。
- 快速检索、原声发音、详尽例句与词源解析。

### 6. 打卡海报与成就激励
- 记录每日敲击字符数、单词量与学习时长。
- 一键生成极具设计感的学习打卡海报与分享卡片，见证每一步成长。

### 7. 沉浸式听觉与个性化交互
- 内置多款打字音效（青轴/红轴机械键盘、经典打字机、轻薄笔记本键盘等），伴随敲击节奏打造解压沉浸的学习氛围。
- 丰富的主题色彩切换与全按键快捷键定制，完全掌控学习节奏。

### 8. 数据本地优先 (Local-First)
- 用户学习进度、打卡记录、收藏夹与错词本基于浏览器 IndexedDB 高性能本地持久化存储。
- 离线亦可顺畅运行，无需强制绑定或上传私密学习记录，纯净无广告。

---

## 🛠️ 技术栈

| 分层 / 领域 | 选用技术 |
| :--- | :--- |
| **应用框架** | [Nuxt 4](https://nuxt.com/) / [Vue 3](https://vuejs.org/) (Composition API, `<script setup>`) |
| **编程语言** | [TypeScript](https://www.typescriptlang.org/) |
| **样式与UI** | [UnoCSS](https://unocss.dev/) (原子化 CSS) + SCSS |
| **状态管理** | [Pinia](https://pinia.vuejs.org/) |
| **国际化** | [@nuxtjs/i18n](https://i18n.nuxtjs.org/) (支持 14 种语种界面切换) |
| **本地存储** | `idb-keyval` (IndexedDB 极简封装) |
| **构建工具** | [Vite](https://vitejs.dev/) + [pnpm](https://pnpm.io/) |

---

## 🚀 快速开始

### 准备环境
- **Node.js**：建议使用 `Node.js >= 18.18.0`（推荐 LTS 版本）
- **包管理工具**：推荐使用 [pnpm](https://pnpm.io/)（`npm install -g pnpm`）

### 安装与运行

1. **克隆仓库**
   ```bash
   git clone https://github.com/<your-username>/qilingEnglish.git
   cd qilingEnglish
   ```

2. **安装依赖**
   ```bash
   pnpm install
   ```

3. **启动本地开发服务**
   ```bash
   pnpm run dev
   ```
   启动成功后，浏览器打开 [http://localhost:5567](http://localhost:5567) 即可体验。

4. **静态构建与导出**
   ```bash
   pnpm run generate
   ```
   构建产物将输出在 `.output/public` 目录中，可直接部署至任一静态文件托管服务（如 Nginx、GitHub Pages、Cloudflare Pages、Vercel 等）。

---

## 📁 目录结构说明

```text
qilingEnglish/
├── app/                       # 核心业务源码
│   ├── assets/                # SCSS 全局样式与动画
│   ├── base/                  # 通用基础 UI 组件库
│   ├── components/            # 核心业务组件（背词面板、打卡弹窗、文章阅读等）
│   ├── composables/           # 组合式业务逻辑 (Audio, Storage, Review 等)
│   ├── core/                  # 核心背词引擎、FSRS 算法与设置管理器
│   ├── layouts/               # 页面母版布局
│   ├── pages/                 # 页面路由（首页、单词、文章、拼读、语法、词典、关于等）
│   └── plugins/               # Nuxt 运行时插件
├── docs/                      # 多语言项目说明文档与贡献指南
├── i18n/                      # 多国语言翻译资源文件 (en, zh, ja, ko, de, fr 等)
├── public/                    # 静态托管资源
│   ├── dicts/                 # 内置离线练习词库
│   ├── imgs/                  # UI 资源、品牌 Logo 与背景图
│   ├── libs/                  # 前端外部加载库
│   ├── list/                  # 词库清单索引
│   └── sound/                 # 机械键盘音效与提示音
├── scripts/                   # 辅助构建与词库维护脚本
├── nuxt.config.ts             # Nuxt 框架核心配置文件
├── uno.config.ts              # UnoCSS 样式规则配置
├── package.json               # 项目依赖与 Scripts 定义
├── pnpm-lock.yaml             # 锁定依赖精确版本
└── LICENSE                    # 开源许可证 (GPL-3.0)
```

---

## ⚙️ 环境变量与个性化配置

在项目根目录下创建 `.env`（或通过部署平台注入环境变量）：

```env
# 网站对外公开的访问 Origin（用于生成分享链接与站点元数据）
ORIGIN=http://localhost:5567

# 默认后端 API 基础路径（如需使用后端服务）
API_BASE=http://localhost/api

# 静态资源与离线词库 CDN 地址（留空则默认读取本地 public 资源）
STATIC_BASE=
```

---

## 🤝 参与贡献

热忱欢迎社区开发者提交 Issue 与 Pull Request！

1. Fork 本项目到个人仓库
2. 创建特性分支：`git checkout -b feat/your-feature`
3. 提交代码变更：`git commit -m 'feat: add some amazing feature'`
4. 推送分支：`git push origin feat/your-feature`
5. 发起 Pull Request

在参与贡献前，建议阅读 [docs/CONTRIBUTING.md](./docs/CONTRIBUTING.md)。

---

## 📄 开源许可证 (License)

本项目遵循 [GNU General Public License v3.0 (GPL-3.0)](./LICENSE) 开源协议。

- 本项目基于 [zyronon/TypeWords](https://github.com/zyronon/TypeWords) 进行深度定制，继承并遵守其 GPL-3.0 开源许可。
- 允许自由使用、修改和分发，但衍生作品在公开发布时必须同样以 GPL-3.0 协议开源并注明原作者署名。
