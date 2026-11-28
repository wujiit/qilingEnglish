import type { Article, Sentence } from '../types'
import { TranslateEngine } from '../types'
import http from '../utils/http.ts'

export function getSentenceAllTranslateText(article: Article) {
  return article.sections
    .map(v =>
      v
        .map(s => s.translate.trim())
        .filter(v => v)
        .join(' \n')
    )
    .filter(v => v)
    .join(' \n\n')
}

export function getSentenceAllText(article: Article) {
  return article.sections
    .map(v =>
      v
        .map(s => s.text)
        .filter(v => v)
        .join('\n')
    )
    .filter(v => v)
    .join('\n\n')
}

/**
 * 原生服务端高可用双语翻译器
 * 对接服务端 /api/translate 路由（优先使用 AI 大模型高质量分句直译，备用官方云端翻译通道）
 */
export class ServerTranslator {
  async translate(text: string, from: string = 'en', to: string = 'zh-CN') {
    const trimmed = (text || '').trim()
    if (!trimmed) {
      return { trans: { paragraphs: [''] } }
    }
    const res = await http<any>('api/translate', { text: trimmed, from, to }, null, 'post')
    if (res && res.data) {
      if (Array.isArray(res.data.paragraphs) && res.data.paragraphs.length > 0) {
        return { trans: { paragraphs: res.data.paragraphs } }
      }
      if (res.data.result) {
        return { trans: { paragraphs: [res.data.result] } }
      }
    }
    throw new Error(res?.msg || '翻译响应失败')
  }
}

/***
 * @desc 批量执行文章网络分句翻译
 * @param article 文章实体
 * @param translateEngine 翻译引擎
 * @param allShow 是否翻译完所有之后才显示
 * @param progressCb 进度回调
 * */
export async function getNetworkTranslate(
  article: Article,
  translateEngine?: TranslateEngine | string,
  allShow: boolean = false,
  progressCb?: (val: number) => void
) {
  const translator = new ServerTranslator()

  if (!article.titleTranslate && article.title) {
    translator.translate(article.title, 'en', 'zh-CN').then(r => {
      article.titleTranslate = r.trans.paragraphs[0] || ''
    }).catch(() => {})
  }

  let promiseList = []
  let retryCount = 0
  let retryCountMap = new Map()

  const translate = async (sentence: Sentence) => {
    try {
      let r = await translator.translate(sentence.text, 'en', 'zh-CN')
      if (r) {
        const cb = () => {
          sentence.translate = r.trans.paragraphs[0] || ''
          if (!allShow) {
            article.textTranslate += sentence.translate + '\n'
          }
        }
        return Promise.resolve(cb)
      } else {
        return Promise.reject(() => translate(sentence))
      }
    } catch (e) {
      return Promise.reject(() => translate(sentence))
    }
  }

  let total = 0
  let index = 0
  article.sections.map(v => (total += v.length))
  if (total === 0) {
    if (progressCb) progressCb(100)
    return
  }

  for (let i = 0; i < article.sections.length; i++) {
    let v = article.sections[i]
    for (let j = 0; j < v.length; j++) {
      let sentence = v[j]
      let promise = translate(sentence)
      if (allShow) {
        promiseList.push(promise)
      } else {
        retryCountMap.set(sentence.text, 0)
        let errResult: any
        let cb = await promise.catch(err => {
          errResult = err
        })

        while (errResult) {
          let count = retryCountMap.get(sentence.text)
          if (count > 2) break
          cb = await errResult().catch(err => {
            errResult = err
          })
          retryCountMap.set(sentence.text, count + 1)
        }
        if (cb) cb()
        index++
        if (progressCb) {
          progressCb(Math.floor((index / total) * 100))
        }
      }
    }
  }

  if (promiseList.length) {
    let timer: any = -1
    let progress = 0
    if (progressCb) {
      timer = setInterval(() => {
        progress++
        if (progress > 90) {
          return clearInterval(timer)
        }
        progressCb(progress)
      }, 100)
    }

    return new Promise(async resolve => {
      let cbs = []
      do {
        if (retryCount > 2) {
          return resolve(true)
        }
        let results = await Promise.allSettled(promiseList)
        promiseList = []
        results.map(results => {
          if (results.status === 'fulfilled') {
            cbs.push(results.value)
          } else {
            promiseList.push(results.reason())
          }
        })
        retryCount++
      } while (promiseList.length)
      cbs.map(v => v())
      article.textTranslate = getSentenceAllTranslateText(article)

      if (progressCb) {
        clearInterval(timer)
        progress = 100
        progressCb(100)
      }
      resolve(true)
    })
  } else {
    article.textTranslate = getSentenceAllTranslateText(article)
  }
}
