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
  return {
    name: 'youtube-resolver',
    configureServer(server) {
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

      mountServerlessHandler('/api/yt-resolve', '/api/yt-resolve.ts')
      mountServerlessHandler('/api/yt-search', '/api/yt-search.ts')
      mountServerlessHandler('/api/yt-artist', '/api/yt-artist.ts')
      mountServerlessHandler('/api/open-tracks', '/api/open-tracks.ts')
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
