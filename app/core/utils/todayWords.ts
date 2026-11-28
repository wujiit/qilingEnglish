/**
 * 记词猫 · 今日学词清单工具库
 * 统一管理未登录本地存储与已登录多端合流
 */

export interface TodayStudyWordItem {
  word: string;
  phonetic?: string;
  trans?: string;
  notation?: string;
  langType?: string;
  dictId?: string;
  dictName?: string;
  wrongTimes: number;
  timestamp: number;
  timeStr?: string;
  isCollected?: boolean;
}

export function getTodayDateString(): string {
  const d = new Date();
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function getTodayStudyWords(): TodayStudyWordItem[] {
  if (typeof window === 'undefined') return [];
  const today = getTodayDateString();
  try {
    const raw = localStorage.getItem('tw_today_study_words_list');
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && parsed.date === today && Array.isArray(parsed.words)) {
        return parsed.words;
      }
    }
    // 检查日期隔离键
    const partitioned = localStorage.getItem(`tw_today_words_${today}`);
    if (partitioned) {
      const parsedPart = JSON.parse(partitioned);
      if (Array.isArray(parsedPart)) return parsedPart;
    }
  } catch (e) {
    console.warn('[TodayWords] 读取今日学词清单异常', e);
  }
  return [];
}

export function recordTodayStudyWord(
  wordObj: any,
  wrongCount = 0,
  dictName = '',
  dictId = ''
): TodayStudyWordItem[] {
  if (typeof window === 'undefined' || !wordObj) return [];
  const wordKey = (typeof wordObj === 'string' ? wordObj : (wordObj?.word || '')).trim();
  if (!wordKey) return [];

  const today = getTodayDateString();
  const list = getTodayStudyWords();
  const now = new Date();
  const timeStr = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;

  let trans = '';
  if (wordObj.transText) {
    trans = wordObj.transText;
  } else if (Array.isArray(wordObj.trans)) {
    trans = wordObj.trans.join('； ');
  } else if (typeof wordObj.trans === 'string') {
    trans = wordObj.trans;
  } else if (Array.isArray(wordObj.transList)) {
    trans = wordObj.transList.map((t: any) => (t.pos ? `${t.pos} ` : '') + (t.cn || '')).join('； ');
  }

  const phonetic = wordObj.phonetic || wordObj.phonetic0 || wordObj.phonetic1 || '';
  const notation = wordObj.notation || '';
  const langType = wordObj.langType || 'en';

  const existIdx = list.findIndex(item => item.word.toLowerCase() === wordKey.toLowerCase());
  if (existIdx >= 0) {
    const existing = list[existIdx];
    existing.wrongTimes = (existing.wrongTimes || 0) + Number(wrongCount || 0);
    existing.timestamp = Date.now();
    existing.timeStr = timeStr;
    if (trans && !existing.trans) existing.trans = trans;
    if (phonetic && !existing.phonetic) existing.phonetic = phonetic;
    if (dictName && !existing.dictName) existing.dictName = dictName;
    list.splice(existIdx, 1);
    list.unshift(existing);
  } else {
    list.unshift({
      word: wordKey,
      phonetic,
      trans,
      notation,
      langType,
      dictId: String(dictId || ''),
      dictName: dictName || '练习词库',
      wrongTimes: Number(wrongCount || 0),
      timestamp: Date.now(),
      timeStr,
    });
  }

  try {
    localStorage.setItem('tw_today_study_words_list', JSON.stringify({ date: today, words: list }));
    localStorage.setItem(`tw_today_words_${today}`, JSON.stringify(list));
  } catch (e) {
    console.warn('[TodayWords] 写入今日学词清单异常', e);
  }

  return list;
}

export function mergeTodayStudyWords(cloudWords: TodayStudyWordItem[]): TodayStudyWordItem[] {
  if (!Array.isArray(cloudWords)) return getTodayStudyWords();
  const localList = getTodayStudyWords();
  const wordMap = new Map<string, TodayStudyWordItem>();

  for (const item of localList) {
    if (item && item.word) wordMap.set(item.word.toLowerCase(), item);
  }
  for (const item of cloudWords) {
    if (item && item.word) {
      const k = item.word.toLowerCase();
      if (!wordMap.has(k)) {
        wordMap.set(k, item);
      } else {
        const old = wordMap.get(k)!;
        if ((item.timestamp || 0) >= (old.timestamp || 0)) {
          wordMap.set(k, { ...old, ...item });
        }
      }
    }
  }

  const merged = Array.from(wordMap.values()).sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0));
  const today = getTodayDateString();
  try {
    localStorage.setItem('tw_today_study_words_list', JSON.stringify({ date: today, words: merged }));
    localStorage.setItem(`tw_today_words_${today}`, JSON.stringify(merged));
  } catch (e) {}

  return merged;
}
