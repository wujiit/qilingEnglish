import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
const rootDir = path.resolve(__dirname, '..')

const BASE_CDN = 'https://files.typewords.cc'
const CONCURRENCY = 5

async function fetchJson(url) {
  const res = await fetch(url)
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`)
  return await res.json()
}

async function downloadFileWithRetry(url, targetPath, maxRetries = 3) {
  if (fs.existsSync(targetPath)) {
    const stat = fs.statSync(targetPath)
    if (stat.size > 100) {
      return { skipped: true, size: stat.size }
    }
  }

  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      const res = await fetch(url)
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      const buffer = await res.arrayBuffer()
      const data = Buffer.from(buffer)
      if (data.length < 10) throw new Error('File content is empty or invalid')
      fs.writeFileSync(targetPath, data)
      return { skipped: false, size: data.length }
    } catch (err) {
      if (attempt === maxRetries) {
        throw new Error(`Failed to download ${url} after ${maxRetries} attempts: ${err.message}`)
      }
      await new Promise(r => setTimeout(r, 1000 * attempt))
    }
  }
}

async function runQueue(tasks, concurrency) {
  let index = 0
  let completed = 0
  const total = tasks.length
  const errors = []

  async function worker() {
    while (index < tasks.length) {
      const task = tasks[index++]
      try {
        const result = await task.run()
        completed++
        const action = result.skipped ? '跳过(已存在)' : '完成'
        const mb = (result.size / 1024 / 1024).toFixed(2)
        console.log(`[${completed}/${total}] ${action}: ${task.name} (${mb} MB)`)
      } catch (err) {
        errors.push({ name: task.name, error: err.message })
        console.error(`❌ [${completed}/${total}] 失败: ${task.name} - ${err.message}`)
      }
    }
  }

  const workers = Array.from({ length: Math.min(concurrency, tasks.length) }, () => worker())
  await Promise.all(workers)
  return errors
}

async function main() {
  console.log('🚀 开始获取官方词库与文章索引...')

  const wordListDir = path.join(rootDir, 'public', 'list')
  const wordDictDir = path.join(rootDir, 'public', 'dicts', 'en', 'word')
  const articleDictDir = path.join(rootDir, 'public', 'dicts', 'en', 'article')

  fs.mkdirSync(wordListDir, { recursive: true })
  fs.mkdirSync(wordDictDir, { recursive: true })
  fs.mkdirSync(articleDictDir, { recursive: true })

  // 1. 获取并保存 word.json
  console.log('📥 下载词库列表 word.json...')
  const wordList = await fetchJson(`${BASE_CDN}/list/word.json`)
  fs.writeFileSync(path.join(wordListDir, 'word.json'), JSON.stringify(wordList, null, 2), 'utf-8')
  console.log(`✅ word.json 更新成功，共包含 ${wordList.length} 本词库`)

  // 2. 获取并保存 article.json
  console.log('📥 下载文章列表 article.json...')
  const articleList = await fetchJson(`${BASE_CDN}/list/article.json`)
  fs.writeFileSync(path.join(wordListDir, 'article.json'), JSON.stringify(articleList, null, 2), 'utf-8')
  console.log(`✅ article.json 更新成功，共包含 ${articleList.length} 本教材`)

  // 3. 构建单词下载任务
  const tasks = []
  const seenUrls = new Set()

  for (const item of wordList) {
    if (!item.url || seenUrls.has(item.url)) continue
    seenUrls.add(item.url)
    const fileUrl = `${BASE_CDN}/dicts/${item.language || 'en'}/word/${item.url}`
    const targetPath = path.join(wordDictDir, item.url)
    tasks.push({
      name: `[词库] ${item.name} (${item.url})`,
      run: () => downloadFileWithRetry(fileUrl, targetPath),
    })
  }

  // 4. 构建文章下载任务
  for (const item of articleList) {
    if (!item.url) continue
    const fileUrl = `${BASE_CDN}/dicts/${item.language || 'en'}/article/${item.url}`
    const targetPath = path.join(articleDictDir, item.url)
    tasks.push({
      name: `[文章] ${item.name} (${item.url})`,
      run: () => downloadFileWithRetry(fileUrl, targetPath),
    })
  }

  console.log(`\n📦 共有 ${tasks.length} 个资源文件待下载，启动并发下载 (并发数: ${CONCURRENCY})...\n`)
  const startTime = Date.now()
  const errors = await runQueue(tasks, CONCURRENCY)
  const duration = ((Date.now() - startTime) / 1000).toFixed(1)

  console.log(`\n🎉 下载完成！耗时 ${duration} 秒`)
  if (errors.length > 0) {
    console.warn(`⚠️ 有 ${errors.length} 个文件下载失败:`)
    errors.forEach(e => console.warn(` - ${e.name}: ${e.error}`))
  } else {
    console.log('💯 所有词库与文章数据均已成功下载到本地 public 目录！')
  }
}

main().catch(err => {
  console.error('致命错误:', err)
  process.exit(1)
})
