/**
 * 全局学习行为与运营指标轻量上报工具
 * 异步安全上报，静默容错，不阻塞前端任何背词业务
 */

export interface AnalyticsEventPayload {
  event_type?: 'study' | 'punch_card' | 'dict_search' | 'review'
  mode?: 'typing' | 'dictation' | 'listening' | 'mistake_drill' | 'review'
  dict_id?: string
  words_count?: number
  duration_sec?: number
  wrong_count?: number
  meta?: string
}

let lastReportFingerprint = ''
let lastReportTime = 0

export function trackAnalyticsEvent(payload: AnalyticsEventPayload) {
  if (typeof window === 'undefined') return

  // 防抖去重：1 秒内相同事件不重复上报
  const now = Date.now()
  const fingerprint = `${payload.event_type || 'study'}:${payload.dict_id || ''}:${payload.words_count || 0}:${payload.meta || ''}`
  if (now - lastReportTime < 1000 && fingerprint === lastReportFingerprint) {
    return
  }
  lastReportFingerprint = fingerprint
  lastReportTime = now

  try {
    const token = localStorage.getItem('tw_token')
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
    }
    if (token) {
      headers.Authorization = `Bearer ${token}`
    }

    void fetch('/api/analytics/event', {
      method: 'POST',
      headers,
      body: JSON.stringify({
        event_type: payload.event_type || 'study',
        mode: payload.mode || 'typing',
        dict_id: payload.dict_id || 'cet4',
        words_count: Math.max(0, Number(payload.words_count) || 0),
        duration_sec: Math.max(0, Number(payload.duration_sec) || 0),
        wrong_count: Math.max(0, Number(payload.wrong_count) || 0),
        meta: payload.meta || '',
      }),
      keepalive: true,
    }).catch(() => {
      // 静默防御
    })
  } catch (e) {
    // 忽略异常
  }
}
