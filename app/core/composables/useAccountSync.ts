import { shallowReactive } from 'vue'
import { useUserStore } from '@/core/stores/user'
import { useBaseStore } from '@/core/stores/base'
import { Toast } from '@/base'
import { useDataSyncPersistence } from '@/core/composables/useDataSyncPersistence'
import { usePracticeWordPersistence } from '@/core/composables/practice-words/practice-word-session'
import { _getDictDataByUrl, resourceWrap, safeFetchJson } from '@/core/utils'
import { DICT_LIST } from '@/core/config/env'
import { getDefaultDict } from '@/core/types/func'
import { getTodayStudyWords, mergeTodayStudyWords } from '@/core/utils/todayWords'

let isSyncing = false
let lastPushedFingerprint = ''
let lastPushTime = 0
let pendingPushTimer: ReturnType<typeof setTimeout> | null = null

const syncItemCategories = ['known_words', 'wrong_words', 'collect_words', 'custom_dicts'] as const
type SyncItemCategory = typeof syncItemCategories[number]

function readSyncItemEvents(): Record<string, Record<string, { action: 'add' | 'delete'; ts: number }>> {
  try {
    return JSON.parse(localStorage.getItem('tw_sync_item_events') || '{}') || {}
  } catch {
    return {}
  }
}

function syncItemKey(item: any, category: SyncItemCategory): string {
  const raw = category === 'custom_dicts' ? (item?.id || item?.name) : (typeof item === 'string' ? item : item?.word)
  return String(raw || '').trim().toLowerCase()
}

function recordSyncItemChanges(current: Record<SyncItemCategory, any[]>): Record<string, Record<string, { action: 'add' | 'delete'; ts: number }>> {
  const events = readSyncItemEvents()
  let snapshot: Record<string, any[]> = {}
  try {
    snapshot = JSON.parse(localStorage.getItem('tw_sync_item_snapshot') || '{}') || {}
  } catch {}

  for (const category of syncItemCategories) {
    events[category] = events[category] || {}
    const previousKeys = new Set((Array.isArray(snapshot[category]) ? snapshot[category] : []).map(item => syncItemKey(item, category)).filter(Boolean))
    const currentKeys = new Set((current[category] || []).map(item => syncItemKey(item, category)).filter(Boolean))
    const record = (key: string, action: 'add' | 'delete') => {
      const oldTs = Number(events[category][key]?.ts || 0)
      events[category][key] = { action, ts: Math.max(Date.now(), oldTs + 1) }
    }
    previousKeys.forEach(key => { if (!currentKeys.has(key)) record(key, 'delete') })
    currentKeys.forEach(key => { if (!previousKeys.has(key)) record(key, 'add') })
  }

  localStorage.setItem('tw_sync_item_events', JSON.stringify(events))
  return events
}

function filterBySyncEvents(items: any[], category: SyncItemCategory, events: Record<string, any>): any[] {
  const map = events?.[category] || {}
  return (Array.isArray(items) ? items : []).filter(item => map[syncItemKey(item, category)]?.action !== 'delete')
}

function saveSyncItemSnapshot(items: Record<SyncItemCategory, any[]>) {
  localStorage.setItem('tw_sync_item_snapshot', JSON.stringify(items))
}

export function useAccountSync() {
  const userStore = useUserStore()
  const baseStore = useBaseStore()
  const dataSync = useDataSyncPersistence()
  const wordPersistence = usePracticeWordPersistence()

  async function pushToCloud(silent = false) {
    if (!userStore.token) return false

    // 静默自动同步时的平滑节流：1.5秒内高频切词自动合并为单次云端提交，极致降低服务器网络负载
    if (silent) {
      const now = Date.now()
      if (now - lastPushTime < 1500) {
        if (pendingPushTimer) clearTimeout(pendingPushTimer)
        pendingPushTimer = setTimeout(() => {
          pendingPushTimer = null
          void pushToCloud(true)
        }, 1500)
        return true
      }
      lastPushTime = now
    } else {
      if (pendingPushTimer) {
        clearTimeout(pendingPushTimer)
        pendingPushTimer = null
      }
    }

    if (isSyncing) return false
    isSyncing = true
    try {
      const activeDict = baseStore.sdict
      const dictId = activeDict?.id || (baseStore.word.studyIndex >= 3 ? baseStore.word.bookList[baseStore.word.studyIndex]?.id : '') || 'cet4'
      const lastLearnIndex = Number(activeDict?.lastLearnIndex ?? 0)
      const wrongCount = baseStore.wrong?.words?.length || 0
      const collectCount = baseStore.collectWord?.words?.length || 0
      const knownCount = baseStore.known?.words?.length || 0
      const fsrsCount = Object.keys(baseStore.fsrsData || {}).length

      // 性能优化：指纹去重。在自动静默同步时，若核心学习指标无任何变动，跳过网络请求，消除冗余开销
      const currentFingerprint = `${dictId}:${lastLearnIndex}:${wrongCount}:${collectCount}:${knownCount}:${fsrsCount}`
      if (silent && currentFingerprint === lastPushedFingerprint) {
        return true
      }

      const syncItems = {
        wrong_words: (baseStore.wrong?.words || []).map(w => ({ ...w })),
        collect_words: (baseStore.collectWord?.words || []).map(w => ({ ...w })),
        known_words: (baseStore.known?.words || []).map(w => ({ ...w })),
        custom_dicts: (baseStore.word.bookList || []).slice(3).filter(b => b.custom).map(b => ({
          id: b.id,
          name: b.name,
          enName: b.enName || b.id,
          description: b.description || '',
          category: '我的自建',
          tags: b.tags || ['自建'],
          count: b.words?.length || b.length || 0,
          custom: true,
          words: (b.words || []).map(w => ({
            id: w.id,
            word: w.word,
            phonetic: w.phonetic0 || w.phonetic || '',
            transText: w.trans?.[0] || (w as any).transText || '',
            transList: w.trans ? [{ pos: '', cn: w.trans.join('; ') }] : ((w as any).transList || []),
            sentenceEn: w.sentences?.[0] || (w as any).sentenceEn || '',
            sentenceCn: w.sentences?.[1] || (w as any).sentenceCn || '',
          })),
          lastLearnIndex: Number(b.lastLearnIndex || 0),
          createdAt: (b as any).createdAt || Date.now(),
        })),
      }
      const syncItemEvents = recordSyncItemChanges(syncItems)

      const payload = {
        dict_id: dictId,
        study_index: lastLearnIndex,
        last_learn_index: lastLearnIndex,
        fsrs_data: baseStore.fsrsData || {},
        ...syncItems,
        sync_item_events: syncItemEvents,
        book_list_meta: (baseStore.word.bookList || []).slice(3).map(b => ({
          id: b.id,
          name: b.name,
          enName: b.enName,
          length: b.length,
          lastLearnIndex: Number(b.lastLearnIndex || 0),
          complete: !!b.complete,
          custom: !!b.custom,
          category: b.category,
          tags: b.tags,
          url: b.url,
          cover: b.cover,
          perDayStudyNumber: b.perDayStudyNumber,
        })),
        today_words_record: getTodayStudyWords(),
        listening_data: typeof window !== 'undefined' && localStorage.getItem('tw_listening_data') ? JSON.parse(localStorage.getItem('tw_listening_data') || '{}') : {},
        reading_data: typeof window !== 'undefined' && localStorage.getItem('tw_reading_records') ? { read_articles: JSON.parse(localStorage.getItem('tw_reading_records') || '{}') } : {},
        grammar_data: typeof window !== 'undefined' && localStorage.getItem('tw_grammar_data') ? JSON.parse(localStorage.getItem('tw_grammar_data') || '{}') : {},
        zero_data: typeof window !== 'undefined' ? {
          punched_days: JSON.parse(localStorage.getItem('tw_phonics_punched_days') || '[]'),
          learned_lessons: JSON.parse(localStorage.getItem('tw_learned_grammar_lessons') || '[]'),
          learned_ipa: JSON.parse(localStorage.getItem('tw_learned_ipa') || '[]'),
          updated_at: new Date().toISOString(),
        } : {},
      }

      const res = await fetch('/api/sync/push', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${userStore.token}`,
        },
        body: JSON.stringify(payload),
      })
      if (!res.ok) {
        if (res.status === 401) {
          userStore.logout()
        }
        return false
      }
      const text = await res.text()
      if (!text || text.trim().startsWith('<')) {
        return false
      }
      let data: any = null
      try {
        data = JSON.parse(text)
      } catch {
        return false
      }
      if (data?.code === 200) {
        const canonicalEvents = data?.data?.sync_item_events || syncItemEvents
        localStorage.setItem('tw_sync_item_events', JSON.stringify(canonicalEvents))
        saveSyncItemSnapshot({
          known_words: filterBySyncEvents(syncItems.known_words, 'known_words', canonicalEvents),
          wrong_words: filterBySyncEvents(syncItems.wrong_words, 'wrong_words', canonicalEvents),
          collect_words: filterBySyncEvents(syncItems.collect_words, 'collect_words', canonicalEvents),
          custom_dicts: filterBySyncEvents(syncItems.custom_dicts, 'custom_dicts', canonicalEvents),
        })
        if (!silent) Toast.success('学习进度已同步至云端')
        return true
      }
    } catch (e) {
      if (!silent) {
        console.warn('云端同步提示:', e)
        Toast.error('云端同步失败，请检查网络')
      }
    } finally {
      isSyncing = false
    }
    return false
  }

  async function pullFromCloud(silent = false) {
    if (!userStore.token) return false
    try {
      const res = await fetch('/api/sync/pull', {
        headers: {
          'Authorization': `Bearer ${userStore.token}`,
        },
      })
      if (!res.ok) {
        if (res.status === 401) {
          userStore.logout()
        }
        return false
      }
      const text = await res.text()
      if (!text || text.trim().startsWith('<')) {
        return false
      }
      let result: any = null
      try {
        result = JSON.parse(text)
      } catch {
        return false
      }
      if (result?.code === 200 && result?.data) {
        const d = result.data
        const syncItemEvents = d.sync_item_events || readSyncItemEvents()
        localStorage.setItem('tw_sync_item_events', JSON.stringify(syncItemEvents))
        const syncedLists = {
          known_words: filterBySyncEvents(d.known_words || [], 'known_words', syncItemEvents),
          wrong_words: filterBySyncEvents(d.wrong_words || [], 'wrong_words', syncItemEvents),
          collect_words: filterBySyncEvents(d.collect_words || [], 'collect_words', syncItemEvents),
          custom_dicts: filterBySyncEvents(d.custom_dicts || [], 'custom_dicts', syncItemEvents),
        }
        saveSyncItemSnapshot(syncedLists)

        // 1. 恢复 FSRS 记忆曲线卡片数据
        if (d.fsrs_data && Object.keys(d.fsrs_data).length > 0) {
          baseStore.fsrsData = { ...baseStore.fsrsData, ...d.fsrs_data }
        }

        // 2. 恢复 错词本
        if (Array.isArray(d.wrong_words) && baseStore.word.bookList[1]) {
          baseStore.word.bookList[1].words = shallowReactive(syncedLists.wrong_words)
        }

        // 3. 恢复 收藏夹
        if (Array.isArray(d.collect_words) && baseStore.word.bookList[0]) {
          baseStore.word.bookList[0].words = shallowReactive(syncedLists.collect_words)
        }

        // 4. 恢复 已掌握词本
        if (Array.isArray(d.known_words) && baseStore.word.bookList[2]) {
          baseStore.word.bookList[2].words = shallowReactive(syncedLists.known_words)
        }

        // 4.1 恢复与合并今日学词清单 (支持跨端同步)
        if (Array.isArray(d.today_words_record)) {
          mergeTodayStudyWords(d.today_words_record)
        }

        // 4.2 恢复与同步听力、阅读、语法数据
        if (typeof window !== 'undefined') {
          if (d.listening_data && Object.keys(d.listening_data).length > 0) {
            localStorage.setItem('tw_listening_data', JSON.stringify(d.listening_data))
          }
          if (d.reading_data?.read_articles) {
            const localRead = JSON.parse(localStorage.getItem('tw_reading_records') || '{}')
            localStorage.setItem('tw_reading_records', JSON.stringify({ ...localRead, ...d.reading_data.read_articles }))
          }
          if (d.grammar_data && Object.keys(d.grammar_data).length > 0) {
            localStorage.setItem('tw_grammar_data', JSON.stringify(d.grammar_data))
          }
          if (d.zero_data && typeof d.zero_data === 'object') {
            const localPunched = JSON.parse(localStorage.getItem('tw_phonics_punched_days') || '[]')
            const cloudPunched = Array.isArray(d.zero_data.punched_days) ? d.zero_data.punched_days : []
            const mergedPunched = Array.from(new Set([...localPunched, ...cloudPunched])).sort((a: number, b: number) => a - b)
            localStorage.setItem('tw_phonics_punched_days', JSON.stringify(mergedPunched))

            const localLessons = JSON.parse(localStorage.getItem('tw_learned_grammar_lessons') || '[]')
            const cloudLessons = Array.isArray(d.zero_data.learned_lessons) ? d.zero_data.learned_lessons : []
            const mergedLessons = Array.from(new Set([...localLessons, ...cloudLessons])).sort((a: number, b: number) => a - b)
            localStorage.setItem('tw_learned_grammar_lessons', JSON.stringify(mergedLessons))

            const localIpa = JSON.parse(localStorage.getItem('tw_learned_ipa') || '[]')
            const cloudIpa = Array.isArray(d.zero_data.learned_ipa) ? d.zero_data.learned_ipa : []
            const mergedIpa = Array.from(new Set([...localIpa, ...cloudIpa]))
            localStorage.setItem('tw_learned_ipa', JSON.stringify(mergedIpa))
          }
        }

        // 5. 恢复 词库元数据（各个词库的学习进度）
        if (Array.isArray(d.book_list_meta) && d.book_list_meta.length > 0) {
          d.book_list_meta = d.book_list_meta.filter((meta: any) => !String(meta.name).includes('新概念') && !String(meta.id).includes('nce') && !String(meta.enName).includes('nce'));
          d.book_list_meta.forEach((meta: any) => {
            const foundIdx = baseStore.word.bookList.findIndex(b => b.id === meta.id)
            if (foundIdx >= 3) {
              baseStore.word.bookList[foundIdx].lastLearnIndex = Number(meta.lastLearnIndex || 0)
              if (meta.complete !== undefined) baseStore.word.bookList[foundIdx].complete = meta.complete
              if (meta.perDayStudyNumber) baseStore.word.bookList[foundIdx].perDayStudyNumber = meta.perDayStudyNumber
            }
          })
        }

        // 5.1 恢复与同步自建词库 (包括小程序端创建的自建词库与 Web 端自建词库双向同步)
        if (Array.isArray(d.custom_dicts) && d.custom_dicts.length > 0) {
          d.custom_dicts.forEach((cd: any) => {
            if (!cd || !cd.name) return
            const foundIdx = baseStore.word.bookList.findIndex(b => b.id === cd.id || b.name === cd.name)
            const formattedWords = (cd.words || []).map((w: any) => ({
              id: w.id,
              word: w.word,
              phonetic0: w.phonetic || '',
              phonetic1: '',
              trans: [w.transText || (w.transList?.[0]?.cn) || '自定义词条'],
              sentences: w.sentenceEn ? [w.sentenceEn, w.sentenceCn || ''] : [],
              custom: true,
            }))
            if (foundIdx >= 3) {
              const target = baseStore.word.bookList[foundIdx]
              target.name = cd.name
              target.description = cd.description || target.description
              if (formattedWords.length > 0) {
                target.words = shallowReactive(formattedWords)
                target.length = formattedWords.length
              }
              if (cd.lastLearnIndex !== undefined) {
                target.lastLearnIndex = Math.max(Number(target.lastLearnIndex || 0), Number(cd.lastLearnIndex || 0))
              }
            } else {
              const newBook = getDefaultDict({
                id: cd.id,
                name: cd.name,
                enName: cd.enName || cd.id,
                description: cd.description || '',
                category: '我的自建',
                tags: cd.tags || ['自建'],
                custom: true,
                length: formattedWords.length,
                words: shallowReactive(formattedWords),
                lastLearnIndex: Number(cd.lastLearnIndex || 0),
              })
              baseStore.word.bookList.push(newBook)
            }
          })
        }
        const deletedCustomIds = Object.entries(syncItemEvents.custom_dicts || {})
          .filter(([, event]: [string, any]) => event?.action === 'delete')
          .map(([key]) => key)
        if (deletedCustomIds.length) {
          for (let i = baseStore.word.bookList.length - 1; i >= 3; i--) {
            const book = baseStore.word.bookList[i]
            if (book.custom && deletedCustomIds.includes(String(book.id || book.name || '').trim().toLowerCase())) {
              baseStore.word.bookList.splice(i, 1)
            }
          }
        }

        // 6. 恢复 当前学习的词库与具体单词序号（精准断点续学）
        const rawDictId = d.dict_id || 'cet4';
        const targetDictId = (String(rawDictId).includes('nce') || String(rawDictId).includes('新概念')) ? 'cet4' : rawDictId;
        const targetLastLearnIndex = Number(d.last_learn_index ?? d.study_index ?? 0)

        let localLearnIndex = 0
        let targetIdx = baseStore.word.bookList.findIndex(b => b.id === targetDictId)
        if (targetIdx >= 3) {
          baseStore.word.studyIndex = targetIdx
          localLearnIndex = Number(baseStore.word.bookList[targetIdx].lastLearnIndex || 0)
          // 防倒退保护：仅当云端进度大于本地进度时才覆盖；若本地更高，保留本地并自动补推云端
          if (targetLastLearnIndex > localLearnIndex) {
            baseStore.word.bookList[targetIdx].lastLearnIndex = targetLastLearnIndex
          } else if (localLearnIndex > targetLastLearnIndex && localLearnIndex > 0) {
            pushToCloud(true).catch(() => {})
          }
          if (!baseStore.word.bookList[targetIdx].words?.length && !baseStore.word.bookList[targetIdx].custom) {
            try {
              const fullDict = await _getDictDataByUrl(baseStore.word.bookList[targetIdx])
              if (fullDict?.words?.length) {
                baseStore.word.bookList[targetIdx].words = shallowReactive(fullDict.words)
                baseStore.word.bookList[targetIdx].length = fullDict.words.length
              }
            } catch (err) {
              console.warn('获取当前词典单词列表失败:', err)
            }
          }
        } else {
          // 当前客户端本地尚未添加该词库，从词库总表拉取该词库并载入
          try {
            const dictList = await safeFetchJson(resourceWrap(DICT_LIST.WORD.ALL), [])
            const allFlatten = Array.isArray(dictList) ? dictList.flat() : []
            const foundMeta = allFlatten.find((v: any) => v.id === targetDictId || v.enName === targetDictId)
            if (foundMeta) {
              const fullDict = await _getDictDataByUrl(foundMeta)
              const newDict = getDefaultDict({
                ...foundMeta,
                ...fullDict,
                lastLearnIndex: targetLastLearnIndex,
                words: shallowReactive(fullDict.words || []),
              })
              baseStore.word.bookList.push(newDict)
              baseStore.word.studyIndex = baseStore.word.bookList.length - 1
            }
          } catch (err) {
            console.warn('拉取新词典并装载失败:', err)
          }
        }

        // 7. 仅当云端具有更高真实进度时才清理旧练习缓存，避免误删本地刚学单词
        if (targetLastLearnIndex > localLearnIndex) {
          try {
            await wordPersistence.clear()
          } catch (e) {}
        }

        // 8. 立即写入本地 IndexedDB 持久化
        try {
          await dataSync.saveDictState(baseStore.$state, { pullWhenRemoteNewer: false })
        } catch (e) {
          console.warn('本地 IndexedDB 持久化提示:', e)
        }

        if (!silent) Toast.success('已同步云端最新学习进度')
        return true
      }
    } catch (e) {
      if (!silent) {
        console.warn('拉取云端数据提示:', e)
        Toast.error('拉取云端数据失败')
      }
    }
    return false
  }

  return {
    pushToCloud,
    pullFromCloud,
  }
}
