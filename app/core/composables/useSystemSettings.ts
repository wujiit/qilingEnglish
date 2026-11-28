import { ref } from 'vue'
import { setResourceBaseUrl } from '@/core/config/env'

export interface HomeToolItem {
  id: string
  name: string
  desc: string
  badge?: string
  icon?: string
  url: string
  enabled: boolean
  sort?: number
}

export interface FeatureSwitches {
  practice_smart: boolean
  practice_listen: boolean
  practice_spell: boolean
  practice_ebbinghaus: boolean
  practice_mistake: boolean
  practice_shuffle: boolean
  practice_stage: boolean
  kids_mode?: boolean
  grammar_color_slice?: boolean
  ai_word_inspector?: boolean
  [key: string]: boolean | undefined
}

export interface GlobalCopywriting {
  site_slogan: string
  dict_disclaimer: string
  empty_mistake_tip: string
  empty_today_words_tip: string
  ebbinghaus_done_tip: string
  stage_review_tip: string
  dict_complete_congrats: string
  share_poster_quote_en: string
  share_poster_quote_cn: string
  [key: string]: string | undefined
}

export interface DictCategoryTab {
  id: string
  name: string
  matchLang?: string
  matchKeywords?: string[]
  colorTheme?: string
  enabled: boolean
  sort: number
}

export interface NavMenuItem {
  id: string
  name: string
  url: string
  icon?: string
  badge?: string
  target?: string
  enabled: boolean
  sort: number
}

export interface FeedbackTypeItem {
  value: string
  label: string
  placeholder?: string
}

export interface ExternalDictLink {
  id: string
  name: string
  urlTemplate: string
  enabled: boolean
  sort?: number
}

export interface SystemSettings {
  site_name: string
  site_subtitle: string
  icp_beian: string
  icp_beian_url: string
  police_beian: string
  police_beian_code: string
  police_beian_url: string
  contact_email: string
  resource_base_url: string
  announcement_enabled: boolean
  announcement_content: string
  announcement_type: string
  user_upload_audio_enabled: boolean
  user_upload_quota_mb: number
  user_dict_cloud_enabled: boolean
  custom_dict_copyright_notice: string
  ai_text_enabled: boolean
  ai_image_enabled: boolean
  ai_frontend_text_provider: string
  ai_frontend_image_provider: string
  punch_card_enabled: boolean
  due_review_banner_enabled: boolean
  dictation_modes_enabled: boolean
  anki_export_enabled: boolean
  ecdict_search_enabled: boolean
  wrong_words_enabled: boolean
  wechat_mini_enabled: boolean
  wechat_mini_qr_code: string
  wechat_mini_title: string
  wechat_mini_desc: string
  home_tool_matrix: HomeToolItem[]
  feature_switches: FeatureSwitches
  global_copywriting: GlobalCopywriting
  dict_categories_tabs: DictCategoryTab[]
  site_navigation: NavMenuItem[]
  feedback_types: FeedbackTypeItem[]
  dictionary_external_links: ExternalDictLink[]
  web_footer_brand_desc: string
  web_footer_col2_title: string
  web_contact_wechat_title: string
  web_contact_wechat_subtitle: string
  web_contact_wechat: string
  web_contact_tip: string
  web_contact_qrcode: string
  web_contact_qq_title: string
  web_contact_qq_group: string
  web_contact_qq: string
  web_contact_email: string
  web_content_about: string
  web_content_terms: string
  web_content_privacy: string
  web_content_copyright: string
  web_content_contact: string
  github_url?: string
  web_opensource_url?: string
  web_opensource_title?: string
  web_footer_extra_tip?: string
}

const defaultSettings: SystemSettings = {
  site_name: '记词猫',
  site_subtitle: '双语肌肉记忆跟打平台',
  icp_beian: '渝ICP备19015770号-3',
  icp_beian_url: 'https://beian.miit.gov.cn/',
  police_beian: '渝公网安备 50024002000094号',
  police_beian_code: '50024002000094',
  police_beian_url: 'http://www.beian.gov.cn/portal/registerSystemInfo?recordcode=50024002000094',
  contact_email: 'support@example.com',
  resource_base_url: '',
  announcement_enabled: false,
  announcement_content: '',
  announcement_type: 'info',
  user_upload_audio_enabled: true,
  user_upload_quota_mb: 30,
  user_dict_cloud_enabled: false,
  custom_dict_copyright_notice: '温馨提示：自定义导入的词库仅保存在您当前设备本地（IndexedDB），供个人学习与打字练习使用。请自觉遵守国家著作权法，勿上传未经授权的内容。如需将机构/团队专属词库部署至云端或咨询词库版权合作，请联系客服。',
  ai_text_enabled: false,
  ai_image_enabled: false,
  ai_frontend_text_provider: 'dashscope',
  ai_frontend_image_provider: 'wanx_v2',
  punch_card_enabled: true,
  due_review_banner_enabled: true,
  dictation_modes_enabled: true,
  anki_export_enabled: true,
  ecdict_search_enabled: true,
  wrong_words_enabled: true,
  wechat_mini_enabled: true,
  wechat_mini_qr_code: '',
  wechat_mini_title: '微信小程序',
  wechat_mini_desc: '手机用户扫码体验完整功能，随时随地学英语',
  home_tool_matrix: [
    { id: 'dict_handbook', name: '词典全景手册', desc: '全书大纲 · 近义派生 · 词源', badge: '词书配套', icon: '📖', url: '/dict', enabled: true, sort: 1 },
    { id: 'dict_exam', name: '词库阶段自测', desc: '单元测试 · 掌握度综合检测', badge: '自测', icon: '🎯', url: '/words-test', enabled: true, sort: 2 },
    { id: 'shuffle_exam', name: '全书乱序抽测', desc: '打破位置记忆 · 随机抽测', badge: '防背诵', icon: '🔀', url: 'practice_shuffle', enabled: true, sort: 3 },
    { id: 'phonics_matrix', name: '48音标与自然拼读', desc: '48音标点读 · 14类拼读规律 · 21天打卡', badge: '零基础', icon: '🔤', url: '/phonics', enabled: true, sort: 4 },
    { id: 'grammar_sentence', name: '时态与语法体系课', desc: '16种时态全景 · 基础语法13课 · 进阶语法11课', badge: '名师体系', icon: '🌿', url: '/grammar', enabled: true, sort: 5 },
    { id: 'quick_search', name: '智能查词与释义速查', desc: '全库检索 · 双频原声倒向', badge: '速查', icon: '🔍', url: '/dictionary', enabled: true, sort: 6 },
    { id: 'bilingual_reading', name: '双语读物与精读', desc: '语境拓展 · 经典名篇伴读', badge: '精读', icon: '📚', url: '/book-list', enabled: true, sort: 7 }
  ],
  feature_switches: {
    practice_smart: true,
    practice_listen: true,
    practice_spell: true,
    practice_ebbinghaus: true,
    practice_mistake: true,
    practice_shuffle: true,
    practice_stage: true,
    kids_mode: true,
    grammar_color_slice: true,
    ai_word_inspector: true
  },
  global_copywriting: {
    site_slogan: '全键盘单词跟打 · 肌肉记忆抗遗忘',
    dict_disclaimer: '本站词库整理自公开考试大纲、开源词典项目（遵循 CC / MIT 开源协议）及公开词表，部分特色词库与双语例句由平台团队自主校对与持续扩充维护，仅供外语爱好者个人学习与记忆训练使用。',
    empty_mistake_tip: '太棒了！暂无错词记录，练习中拼错的单词会自动汇总到这里',
    empty_today_words_tip: '今日暂无跟打记录，开始练习后将自动在此汇总留存',
    ebbinghaus_done_tip: '艾宾浩斯复习任务已全部达标，可随时开启巩固复习或进入听写训练',
    stage_review_tip: '按昨日/近7天/近30天整池乱序大抽测，打破位置记忆，不干扰主进度',
    dict_complete_congrats: '🎉 恭喜完成整书学习！可继续开启全书乱序自测或进入下一本进阶词库',
    share_poster_quote_en: 'Learning is a treasure that will follow its owner everywhere.',
    share_poster_quote_cn: '知识是随身携带的无价宝藏，一生伴你同行。'
  },
  dict_categories_tabs: [
    { id: 'all', name: '全部词典', matchLang: 'all', matchKeywords: [], colorTheme: 'indigo', enabled: true, sort: 1 },
    { id: 'en', name: '英语专区', matchLang: 'en', matchKeywords: ['英语', '四级', '六级', '考研', '雅思', '托福', '高考', '专四', '专八'], colorTheme: 'blue', enabled: true, sort: 2 },
    { id: 'ja', name: '日语专区', matchLang: 'ja', matchKeywords: ['日', '日语', 'N1', 'N2', 'N3', 'N4', 'N5', '五十音'], colorTheme: 'rose', enabled: true, sort: 3 },
    { id: 'ko', name: '韩语专区', matchLang: 'ko', matchKeywords: ['韩', '韩语', 'TOPIK'], colorTheme: 'violet', enabled: true, sort: 4 },
    { id: 'code', name: '代码与科技', matchLang: 'code', matchKeywords: ['代码', '程序员', '科技', '编程', '前端', '后端', '计算机'], colorTheme: 'emerald', enabled: true, sort: 5 }
  ],
  site_navigation: [
    { id: 'words', name: '单词跟打', url: '/words', icon: 'words', badge: '', target: '_self', enabled: true, sort: 1 },
    { id: 'phonics', name: '音标拼读', url: '/phonics', icon: 'phonics', badge: '零基础', target: '_self', enabled: true, sort: 2 },
    { id: 'grammar', name: '时态语法', url: '/grammar', icon: 'grammar', badge: '16时态', target: '_self', enabled: true, sort: 3 },
    { id: 'articles', name: '双语精读', url: '/articles', icon: 'articles', badge: '', target: '_self', enabled: true, sort: 4 },
    { id: 'dictionary', name: '词典速查', url: '/dictionary', icon: 'search', badge: '', target: '_self', enabled: true, sort: 5 },
    { id: 'feedback', name: '意见反馈', url: '/feedback', icon: 'feedback', badge: '', target: '_self', enabled: true, sort: 6 },
    { id: 'doc', name: '官方文档', url: '/doc', icon: 'doc', badge: '', target: '_self', enabled: true, sort: 7 },
    { id: 'help', name: '帮助中心', url: '/help', icon: 'help', badge: '', target: '_self', enabled: true, sort: 8 },
    { id: 'user', name: '用户中心', url: '/user', icon: 'user', badge: '', target: '_self', enabled: true, sort: 9 }
  ],
  feedback_types: [
    { value: 'suggestion', label: '💡 功能建议', placeholder: '请详细描述您期望新增的功能、改进建议或用户体验优化想法...' },
    { value: 'content_correction', label: '📖 词库/读物勘误', placeholder: '请提供有误的词目、例句或篇章名称，以及您认为更准确的译文或音标...' },
    { value: 'bug_report', label: '🛠️ 系统故障', placeholder: '请描述偶现或必现的异常现象、触发步骤，以便我们快速为您定位排查...' },
    { value: 'other', label: '💬 其它反馈', placeholder: '欢迎畅所欲言，我们的运营团队会认真审阅每一条反馈...' }
  ],
  dictionary_external_links: [
    { id: 'youdao', name: '有道词典', urlTemplate: 'https://dict.youdao.com/result?word={word}&lang=en', enabled: true, sort: 1 },
    { id: 'iciba', name: '金山词霸', urlTemplate: 'https://www.iciba.com/word?w={word}', enabled: true, sort: 2 },
    { id: 'dictcn', name: '海词词典', urlTemplate: 'https://dict.cn/search?q={word}', enabled: true, sort: 3 },
    { id: 'eudic', name: '欧路词典', urlTemplate: 'https://dict.eudic.net/dicts/en/{word}', enabled: true, sort: 4 }
  ],
  web_footer_brand_desc: '汇聚全球优质外语词库与原声语料，提供全键盘沉浸式单词跟打、肌肉记忆抗遗忘与双语伴读精读，打造纯净、高效、极简的一站式语言学习平台。',
  web_footer_col2_title: '服务说明',
  web_contact_wechat_title: '微信客服',
  web_contact_wechat_subtitle: '微信客服',
  web_contact_wechat: '19577566',
  web_contact_tip: '联系时注明来意',
  web_contact_qrcode: '',
  web_contact_qq_title: '交流 QQ 群',
  web_contact_qq_group: '591117073',
  web_contact_qq: '19577566',
  web_contact_email: '19577566@qq.com',
  web_content_about: '',
  web_content_terms: '',
  web_content_privacy: '',
  web_content_copyright: '',
  web_content_contact: '',
  github_url: '',
  web_opensource_url: '',
  web_opensource_title: 'GitHub 开源项目',
  web_footer_extra_tip: '',
}

// 全局单例响应式状态，保证所有页面和布局无缝响应
const settings = ref<SystemSettings>({ ...defaultSettings })
const announcementDismissed = ref(false)
let isFetched = false
let inFlightPromise: Promise<void> | null = null

export function useSystemSettings() {
  async function fetchSettings(force = false): Promise<void> {
    if (isFetched && !force) return
    if (inFlightPromise) return inFlightPromise

    inFlightPromise = (async () => {
      try {
        const res = await fetch('/api/system/settings')
        if (res.ok) {
          const json = await res.json()
          if (json.code === 200 && json.data) {
            const d = json.data
            settings.value = {
              site_name: (d.site_name === '启灵英语' || d.site_name === '小半外语' || !d.site_name) ? defaultSettings.site_name : d.site_name,
              site_subtitle: d.site_subtitle || defaultSettings.site_subtitle,
              icp_beian: d.icp_beian || defaultSettings.icp_beian,
              icp_beian_url: d.icp_beian_url || defaultSettings.icp_beian_url,
              police_beian: d.police_beian || defaultSettings.police_beian,
              police_beian_code: d.police_beian_code || defaultSettings.police_beian_code,
              police_beian_url: d.police_beian_url || (d.police_beian_code ? `http://www.beian.gov.cn/portal/registerSystemInfo?recordcode=${d.police_beian_code}` : defaultSettings.police_beian_url),
              contact_email: d.contact_email || defaultSettings.contact_email,
              resource_base_url: d.resource_base_url || '',
              announcement_enabled: Boolean(d.announcement_enabled),
              announcement_content: (d.announcement_content || '').replace(/启灵英语|小半外语/g, '记词猫'),
              announcement_type: d.announcement_type || 'info',
              user_upload_audio_enabled: d.user_upload_audio_enabled ?? true,
              user_upload_quota_mb: d.user_upload_quota_mb || 30,
              user_dict_cloud_enabled: Boolean(d.user_dict_cloud_enabled),
              custom_dict_copyright_notice: d.custom_dict_copyright_notice || defaultSettings.custom_dict_copyright_notice,
              ai_text_enabled: Boolean(d.ai_text_enabled),
              ai_image_enabled: Boolean(d.ai_image_enabled),
              ai_frontend_text_provider: d.ai_frontend_text_provider || defaultSettings.ai_frontend_text_provider,
              ai_frontend_image_provider: d.ai_frontend_image_provider || defaultSettings.ai_frontend_image_provider,
              punch_card_enabled: d.punch_card_enabled !== undefined ? Boolean(d.punch_card_enabled) : true,
              due_review_banner_enabled: d.due_review_banner_enabled !== undefined ? Boolean(d.due_review_banner_enabled) : true,
              dictation_modes_enabled: d.dictation_modes_enabled !== undefined ? Boolean(d.dictation_modes_enabled) : true,
              anki_export_enabled: d.anki_export_enabled !== undefined ? Boolean(d.anki_export_enabled) : true,
              ecdict_search_enabled: d.ecdict_search_enabled !== undefined ? Boolean(d.ecdict_search_enabled) : true,
              wrong_words_enabled: d.wrong_words_enabled !== undefined ? Boolean(d.wrong_words_enabled) : true,
              wechat_mini_enabled: d.wechat_mini_enabled !== undefined ? Boolean(d.wechat_mini_enabled) : true,
              wechat_mini_qr_code: d.wechat_mini_qr_code || '',
              wechat_mini_title: d.wechat_mini_title || '微信小程序',
              wechat_mini_desc: d.wechat_mini_desc || '手机用户扫码体验完整功能，随时随地学英语',
              home_tool_matrix: Array.isArray(d.home_tool_matrix) && d.home_tool_matrix.length > 0
                ? d.home_tool_matrix
                : defaultSettings.home_tool_matrix,
              feature_switches: {
                ...defaultSettings.feature_switches,
                ...(d.feature_switches || {})
              },
              global_copywriting: {
                ...defaultSettings.global_copywriting,
                ...(d.global_copywriting || {})
              },
              dict_categories_tabs: Array.isArray(d.dict_categories_tabs) && d.dict_categories_tabs.length > 0
                ? d.dict_categories_tabs
                : defaultSettings.dict_categories_tabs,
              site_navigation: Array.isArray(d.site_navigation) && d.site_navigation.length > 0
                ? d.site_navigation
                : defaultSettings.site_navigation,
              feedback_types: Array.isArray(d.feedback_types) && d.feedback_types.length > 0
                ? d.feedback_types
                : defaultSettings.feedback_types,
              dictionary_external_links: Array.isArray(d.dictionary_external_links) && d.dictionary_external_links.length > 0
                ? d.dictionary_external_links
                : defaultSettings.dictionary_external_links,
              web_footer_brand_desc: d.web_footer_brand_desc || defaultSettings.web_footer_brand_desc,
              web_footer_col2_title: d.web_footer_col2_title || defaultSettings.web_footer_col2_title,
              web_contact_wechat_title: d.web_contact_wechat_title || defaultSettings.web_contact_wechat_title,
              web_contact_wechat_subtitle: d.web_contact_wechat_subtitle || defaultSettings.web_contact_wechat_subtitle,
              web_contact_wechat: d.web_contact_wechat || defaultSettings.web_contact_wechat,
              web_contact_tip: d.web_contact_tip || defaultSettings.web_contact_tip,
              web_contact_qrcode: d.web_contact_qrcode || '',
              web_contact_qq_title: d.web_contact_qq_title || defaultSettings.web_contact_qq_title,
              web_contact_qq_group: d.web_contact_qq_group || defaultSettings.web_contact_qq_group,
              web_contact_qq: d.web_contact_qq || defaultSettings.web_contact_qq,
              web_contact_email: d.web_contact_email || defaultSettings.web_contact_email,
              web_content_about: d.web_content_about || '',
              web_content_terms: d.web_content_terms || '',
              web_content_privacy: d.web_content_privacy || '',
              web_content_copyright: d.web_content_copyright || '',
              web_content_contact: d.web_content_contact || '',
              github_url: d.github_url || d.web_opensource_url || '',
              web_opensource_url: d.web_opensource_url || d.github_url || '',
              web_opensource_title: d.web_opensource_title || 'GitHub 开源项目',
              web_footer_extra_tip: d.web_footer_extra_tip || ''
            }

            if (d.resource_base_url !== undefined) {
              setResourceBaseUrl(d.resource_base_url || '')
            }

            if (typeof window !== 'undefined' && d.announcement_content) {
              const dismissed = localStorage.getItem('tw_dismissed_announcement')
              if (dismissed === d.announcement_content) {
                announcementDismissed.value = true
              }
            }
            isFetched = true
          }
        }
      } catch (e) {
        // 静默降级保持默认备案信息，不打断前端渲染
      } finally {
        inFlightPromise = null
      }
    })()

    return inFlightPromise
  }

  function dismissAnnouncement() {
    announcementDismissed.value = true
    if (typeof window !== 'undefined' && settings.value.announcement_content) {
      try {
        localStorage.setItem('tw_dismissed_announcement', settings.value.announcement_content)
      } catch {}
    }
  }

  return {
    settings,
    announcementDismissed,
    fetchSettings,
    dismissAnnouncement,
  }
}
