import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import fs from 'node:fs'
import path from 'node:path'

function getBuildMeta() {
  let pkgVersion = '2.0.0'
  try {
    const pkg = JSON.parse(fs.readFileSync(path.resolve(process.cwd(), 'package.json'), 'utf8'))
    if (pkg?.version) pkgVersion = String(pkg.version)
  } catch {}
  const builtAt = new Date().toISOString()
  const stamp = Date.now().toString(36)
  const buildId = `${pkgVersion}-${stamp}`
  return { pkgVersion, builtAt, buildId }
}

function otaBuildManifestPlugin(meta: { pkgVersion: string; builtAt: string; buildId: string }): Plugin {
  return {
    name: 'raiwave-ota-manifest',
    configureServer(server) {
      server.middlewares.use('/version.json', (_req, res) => {
        res.statusCode = 200
        res.setHeader('Content-Type', 'application/json')
        res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate')
        res.end(
          JSON.stringify(
            {
              version: meta.pkgVersion,
              buildId: meta.buildId,
              builtAt: meta.builtAt,
              assets: [],
            },
            null,
            2
          )
        )
      })
    },
    generateBundle(_options, bundle) {
      const assets: string[] = []
      for (const fileName of Object.keys(bundle)) {
        if (/\.(js|css|woff2?|png|svg)$/i.test(fileName) && !fileName.endsWith('.map')) {
          assets.push(`/${fileName.replace(/^\/+/, '')}`)
        }
      }
      this.emitFile({
        type: 'asset',
        fileName: 'version.json',
        source: JSON.stringify(
          {
            version: meta.pkgVersion,
            buildId: meta.buildId,
            builtAt: meta.builtAt,
            assets,
          },
          null,
          2
        ),
      })
    },
    writeBundle(options) {
      // Automatically stamp dist/sw.js with the unique buildId so every deploy rotates SW cache cleanly
      const outDir = options.dir ? path.resolve(options.dir) : path.resolve(process.cwd(), 'dist')
      const swPath = path.join(outDir, 'sw.js')
      if (fs.existsSync(swPath)) {
        const swContent = fs.readFileSync(swPath, 'utf8').replaceAll('__RAIWAVE_SW_CACHE__', `raiwave-${meta.buildId}`)
        fs.writeFileSync(swPath, swContent, 'utf8')
      }
    },
  }
}

function youtubeResolverPlugin(): Plugin {
  const cache = new Map<string, string>()

  async function isEmbeddable(videoId: string): Promise<boolean> {
    try {
      const res = await fetch(`https://www.youtube.com/oembed?url=https://www.youtube.com/watch?v=${videoId}&format=json`, {
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko)',
        },
      })
      return res.status === 200
    } catch {
      return false
    }
  }

  async function searchCandidateIds(searchQuery: string): Promise<string[]> {
    try {
      const ytUrl = `https://www.youtube.com/results?search_query=${encodeURIComponent(searchQuery)}`
      const fetchRes = await fetch(ytUrl, {
        headers: {
          'User-Agent':
            'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
          'Accept-Language': 'en-US,en;q=0.9',
        },
      })
      const html = await fetchRes.text()
      const matches = [...html.matchAll(/"videoId":"([a-zA-Z0-9_-]{11})"/g)].map((m) => m[1])
      return [...new Set(matches)]
    } catch {
      return []
    }
  }

  async function findEmbeddableVideoId(query: string, excludeIds: string[] = []): Promise<string | null> {
    const excludeSet = new Set(excludeIds)

    const searchVariants = [
      `${query} audio`,
      `${query} lyrics`,
      query,
      `${query} song`,
    ]

    for (const variant of searchVariants) {
      const candidates = await searchCandidateIds(variant)
      const filtered = candidates.filter((id) => !excludeSet.has(id))

      // Check first 8 candidates
      for (const id of filtered.slice(0, 8)) {
        if (await isEmbeddable(id)) {
          return id
        }
      }
    }

    return null
  }

  return {
    name: 'youtube-resolver',
    configureServer(server) {
      server.middlewares.use('/api/yt-resolve', async (req, res) => {
        try {
          const url = new URL(req.url || '', `http://${req.headers.host || 'localhost'}`)
          const query = url.searchParams.get('q') || ''
          const excludeParam = url.searchParams.get('exclude') || ''
          const excludeIds = excludeParam ? excludeParam.split(',').map((s) => s.trim()) : []

          if (!query.trim()) {
            res.statusCode = 400
            res.setHeader('Content-Type', 'application/json')
            res.end(JSON.stringify({ error: 'Missing query parameter q' }))
            return
          }

          const cacheKey = query.trim().toLowerCase()
          if (cache.has(cacheKey) && !excludeIds.includes(cache.get(cacheKey)!)) {
            const cachedId = cache.get(cacheKey)!
            res.setHeader('Content-Type', 'application/json')
            res.setHeader('Access-Control-Allow-Origin', '*')
            res.end(JSON.stringify({ videoId: cachedId }))
            return
          }

          const videoId = await findEmbeddableVideoId(query.trim(), excludeIds)

          if (videoId) {
            cache.set(cacheKey, videoId)
          }

          res.setHeader('Content-Type', 'application/json')
          res.setHeader('Access-Control-Allow-Origin', '*')
          res.end(JSON.stringify({ videoId }))
        } catch (err: unknown) {
          const message = err instanceof Error ? err.message : 'Resolution failed'
          res.statusCode = 500
          res.setHeader('Content-Type', 'application/json')
          res.end(JSON.stringify({ error: message }))
        }
      })

      const mountServerlessHandler = (routePath: string, modulePath: string) => {
        server.middlewares.use(routePath, async (req, res) => {
          try {
            const url = new URL(req.url || '', `http://${req.headers.host || 'localhost'}`)
            const query: Record<string, string> = {}
            url.searchParams.forEach((v, k) => {
              query[k] = v
            })
            const shimReq = { method: req.method || 'GET', query, headers: req.headers }
            const shimRes = {
              status(code: number) {
                res.statusCode = code
                return this
              },
              setHeader(k: string, v: string) {
                res.setHeader(k, v)
                return this
              },
              json(data: unknown) {
                if (!res.getHeader('Content-Type')) {
                  res.setHeader('Content-Type', 'application/json')
                }
                res.end(JSON.stringify(data))
                return this
              },
              end(data?: string) {
                res.end(data)
                return this
              },
            }
            const mod = await server.ssrLoadModule(modulePath)
            await mod.default(shimReq, shimRes)
          } catch (err: unknown) {
            const msg = err instanceof Error ? err.message : 'Local API proxy error'
            res.statusCode = 500
            res.setHeader('Content-Type', 'application/json')
            res.end(JSON.stringify({ error: msg }))
          }
        })
      }

      mountServerlessHandler('/api/yt-search', '/api/yt-search.ts')
      mountServerlessHandler('/api/yt-artist', '/api/yt-artist.ts')
    },
  }
}

const BUILD_META = getBuildMeta()

export default defineConfig({
  define: {
    __RAIWAVE_BUILD_ID__: JSON.stringify(BUILD_META.buildId),
    __RAIWAVE_BUILT_AT__: JSON.stringify(BUILD_META.builtAt),
    __RAIWAVE_APP_VERSION__: JSON.stringify(BUILD_META.pkgVersion),
  },
  plugins: [
    react(),
    tailwindcss(),
    youtubeResolverPlugin(),
    otaBuildManifestPlugin(BUILD_META),
  ],
})
