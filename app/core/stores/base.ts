import { defineStore } from 'pinia'
import { type Dict, getDefaultDict, type SaveData, type Word } from '../types'
import { _getStudyProgress, checkAndUpgradeSaveDict, isSameDictResource, parseJsonStr } from '../utils'
import { shallowReactive } from 'vue'
import { get } from 'idb-keyval'
import { DictId, IS_DEV, SAVE_DICT_KEY } from '../config/env'
import type { Card } from 'ts-fsrs'
import { useSettingStore } from './setting.ts'

export interface BaseState {
  simpleWords: string[]
  load: boolean
  word: {
    studyIndex: number
    bookList: Dict[]
  }
  article: {
    bookList: Dict[]
    studyIndex: number
  }
  dictListVersion: number
  fsrsData: Record<string, Card>
  noteData: Record<string, string> // 集中存储单词笔记，key 为单词字符串
  _ignoreWatch: boolean //忽略监听，避免重复保存和上传
}

export const getDefaultBaseState = (): BaseState => ({
  simpleWords: [
    'a',
    'an',
    'i',
    'my',
    'me',
    'you',
    'your',
    'he',
    'his',
    'she',
    'her',
    'it',
    'what',
    'who',
    'where',
    'how',
    'when',
    'which',
    'be',
    'am',
    'is',
    'was',
    'are',
    'were',
    'do',
    'did',
    'can',
    'could',
    'will',
    'would',
    'the',
    'that',
    'this',
    'and',
    'not',
    'no',
    'yes',
    'to',
    'of',
    'for',
    'at',
    'in',
  ],
  load: false,
  word: {
    bookList: [
      getDefaultDict({ id: DictId.wordCollect, enName: DictId.wordCollect, name: '收藏', system: true, custom: true }),
      getDefaultDict({ id: DictId.wordWrong, enName: DictId.wordWrong, name: '错词', system: true, custom: true }),
      getDefaultDict({
        id: DictId.wordKnown,
        enName: DictId.wordKnown,
        name: '已掌握',
        description: '已掌握后的单词不会出现在练习中',
        system: true,
        custom: true,
      }),
    ],
    studyIndex: -1,
  },
  article: {
    bookList: [
      getDefaultDict({ id: DictId.articleCollect, enName: DictId.articleCollect, name: '收藏', system: true }),
    ],
    studyIndex: -1,
  },
  dictListVersion: 1,
  fsrsData: {},
  noteData: {},
  _ignoreWatch: false,
})

export const useBaseStore = defineStore('base', {
  state: (): BaseState => {
    return getDefaultBaseState()
  },
  getters: {
    collectWord(): Dict {
      let res = this.word.bookList.find(v => [v.enName, v.id].includes(DictId.wordCollect))
      return res ?? getDefaultDict()
    },
    collectArticle(): Dict {
      let res = this.article.bookList.find(v => [v.enName, v.id].includes(DictId.articleCollect))
      return res ?? getDefaultDict()
    },
    wrong(): Dict {
      let res = this.word.bookList.find(v => [v.enName, v.id].includes(DictId.wordWrong))
      return res ?? getDefaultDict()
    },
    known(): Dict {
      let res = this.word.bookList.find(v => [v.enName, v.id].includes(DictId.wordKnown))
      return res ?? getDefaultDict()
    },
    knownWords(): string[] {
      return this.known.words.map((v: Word) => v.word.toLowerCase())
    },
    allIgnoreWords(): string[] {
      return this.known.words
        .map((v: Word) => v.word.toLowerCase())
        .concat(this.simpleWords.map((v: string) => v.toLowerCase()))
    },
    knownWordsSet(): Set<string> {
      return new Set<string>(this.known.words.map((v: Word) => v.word))
    },
    allIgnoreWordsSet(): Set<string> {
      return new Set<string>(this.known.words.map((v: Word) => v.word).concat(this.simpleWords.map((v: string) => v)))
    },
    sdict(): Dict {
      if (this.word.studyIndex >= 0) {
        return this.word.bookList[this.word.studyIndex] ?? getDefaultDict()
      }
      return getDefaultDict()
    },
    groupLength(): number {
      return Math.ceil(this.sdict.length / this.sdict.perDayStudyNumber)
    },
    currentGroup(): number {
      //当能除尽时，应该加1
      let s = this.sdict.lastLearnIndex % this.sdict.perDayStudyNumber
      let d = this.sdict.lastLearnIndex / this.sdict.perDayStudyNumber
      return Math.floor(s === 0 ? d + 1 : d)
    },
    currentStudyProgress(): number {
      if (!this.sdict.length) return 0
      return _getStudyProgress(this.sdict.lastLearnIndex, this.sdict.length)
    },
    sbook(): Dict {
      return this.article.bookList[this.article.studyIndex] ?? getDefaultDict()
    },
    currentBookProgress(): number {
      if (!this.sbook.length) return 0
      if (this.sbook.complete) return 100
      return _getStudyProgress(this.sbook.lastLearnIndex, this.sbook.length)
    },
  },
  actions: {
    getIgnoreWordsSet(): Set<string> {
      let settingStore = useSettingStore()
      return [this.allIgnoreWordsSet, this.knownWordsSet][settingStore.ignoreSimpleWord ? 0 : 1]
    },
    setState(obj: BaseState) {
      obj.word.bookList.map(book => {
        book.words = shallowReactive(book.words)
        book.articles = shallowReactive(book.articles)
        book.statistics = shallowReactive(book.statistics)
      })
      obj.article.bookList.map(book => {
        book.words = shallowReactive(book.words)
        book.articles = shallowReactive(book.articles)
        book.statistics = shallowReactive(book.statistics)
      })
      //必须先 reset, 只 $patch 无法将 state 恢复到默认值
      this.$reset()
      console.time('$patch')
      if (IS_DEV) {
        this.$state = obj
      } else {
        this.$patch(obj)
      }
      console.timeEnd('$patch')
    },
    async init(): Promise<SaveData | null> {
      return new Promise(async resolve => {
        try {
          let jsonStr: string = await get(SAVE_DICT_KEY.key)
          if (jsonStr) {
            let result = await parseJsonStr(jsonStr, checkAndUpgradeSaveDict)
            // console.log('data', data)
            this.setState(result.val)
            resolve(result)
          }
          resolve(null)
        } catch (e) {
          console.error('读取本地dict数据失败', e)
          resolve(null)
        }
      })
    },
    //改变词典
    async changeDict(val: Dict) {
      if (!val) return
      // 1. 深度保护目标词库的单词内容，防止因对象引用被清空
      const incomingWords = Array.isArray(val.words) && val.words.length > 0 ? Array.from(val.words) : null

      // 2. 仅释放【非当前目标词库】的内存，绝对不能误清空正在切换的目标词库！
      this.word.bookList.slice(3).forEach((v: Dict) => {
        if (!v.custom && !isSameDictResource(v, val)) {
          v.words = shallowReactive([])
        }
      })

      if (incomingWords && incomingWords.length > 0) {
        val.words = shallowReactive(incomingWords)
        val.length = incomingWords.length
      }

      let rIndex = this.word.bookList.findIndex((v: Dict) => isSameDictResource(v, val))
      if (val.length > 0) {
        if (val.perDayStudyNumber > val.length) {
          val.perDayStudyNumber = val.length
        }
        if (val.lastLearnIndex > val.length) {
          val.lastLearnIndex = val.length
          val.complete = true
        }
      }

      if (rIndex > -1) {
        this.word.studyIndex = rIndex
        const target = this.word.bookList[rIndex]
        if (incomingWords && incomingWords.length > 0) {
          target.words = shallowReactive(incomingWords)
          target.length = incomingWords.length
        }
        target.id = val.id
        target.enName = val.enName
        target.name = val.name || target.name
        target.url = val.url || target.url
        target.category = val.category || target.category
        target.language = val.language || target.language
        if (val.length > 0) target.length = val.length
        if (val.perDayStudyNumber) target.perDayStudyNumber = val.perDayStudyNumber
        if (typeof val.lastLearnIndex === 'number') target.lastLearnIndex = val.lastLearnIndex
        target.userDictId = val.userDictId
        target.complete = val.complete
      } else {
        const newDict = getDefaultDict(val)
        if (incomingWords && incomingWords.length > 0) {
          newDict.words = shallowReactive(incomingWords)
          newDict.length = incomingWords.length
        }
        this.word.bookList.push(newDict)
        this.word.studyIndex = this.word.bookList.length - 1
      }
    },
    // 改变文章库
    async changeBook(val: Dict) {
      if (!val) return
      const incomingArticles = Array.isArray(val.articles) && val.articles.length > 0 ? Array.from(val.articles) : null

      // 仅释放【非当前目标文章库】的内存
      this.article.bookList.slice(1).forEach((v: Dict) => {
        if (!v.custom && !isSameDictResource(v, val)) {
          v.articles = shallowReactive([])
        }
      })

      if (incomingArticles && incomingArticles.length > 0) {
        val.articles = shallowReactive(incomingArticles)
        val.length = incomingArticles.length
      }

      if (val.length > 0 && val.lastLearnIndex > val.length) {
        val.lastLearnIndex = val.length
        val.complete = true
      }
      let rIndex = this.article.bookList.findIndex((v: Dict) => isSameDictResource(v, val))
      if (rIndex > -1) {
        this.article.studyIndex = rIndex
        const target = this.article.bookList[rIndex]
        if (incomingArticles && incomingArticles.length > 0) {
          target.articles = shallowReactive(incomingArticles)
          target.length = incomingArticles.length
        }
        target.id = val.id
        target.enName = val.enName
        target.name = val.name || target.name
        target.url = val.url || target.url
        target.category = val.category || target.category
        target.language = val.language || target.language
        if (val.length > 0) target.length = val.length
        if (typeof val.lastLearnIndex === 'number') target.lastLearnIndex = val.lastLearnIndex
        target.userDictId = val.userDictId
        target.complete = val.complete
      } else {
        const newBook = getDefaultDict(val)
        if (incomingArticles && incomingArticles.length > 0) {
          newBook.articles = shallowReactive(incomingArticles)
          newBook.length = incomingArticles.length
        }
        this.article.bookList.push(newBook)
        this.article.studyIndex = this.article.bookList.length - 1
      }
    },
  },
})
