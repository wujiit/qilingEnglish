import http from '../utils/http.ts'
import type { Word } from '../types'

export interface WordSuggestItem {
  word: string
  phonetic: string
  translation: string
  tag: string
  collins?: number
  oxford?: number
}

export function queryWord(params?: { word: string }) {
  return http<Word>('api/word/query', null, params, 'get')
}

export function suggestWords(params?: { kw?: string; word?: string }) {
  return http<WordSuggestItem[]>('api/word/suggest', null, params, 'get')
}
