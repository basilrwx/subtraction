import { createHash } from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { svelte } from '@sveltejs/vite-plugin-svelte'
import { defineConfig, type Plugin } from 'vite'

function collectFiles(dir: string, rootDir: string): string[] {
  const files: string[] = []
  const entries = fs.readdirSync(dir, { withFileTypes: true })

  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name)
    if (entry.isDirectory()) {
      files.push(...collectFiles(fullPath, rootDir))
    } else {
      const relativePath = path.relative(rootDir, fullPath).split(path.sep).join('/')
      if (relativePath !== 'sw.js') {
        files.push(`/${relativePath}`)
      }
    }
  }

  return files
}

function pwaPrecachePlugin(): Plugin {
  let outDir = 'dist'

  return {
    name: 'pwa-precache',
    apply: 'build',
    configResolved(config) {
      outDir = path.resolve(config.root, config.build.outDir)
    },
    closeBundle() {
      const swPath = path.join(outDir, 'sw.js')
      if (!fs.existsSync(swPath)) {
        return
      }

      const builtFiles = collectFiles(outDir, outDir).sort()
      const hash = createHash('sha256')

      for (const filePath of builtFiles) {
        const diskPath = path.join(outDir, filePath.slice(1))
        hash.update(filePath)
        hash.update(fs.readFileSync(diskPath))
      }

      const version = hash.digest('hex').slice(0, 12)
      const precacheAssets = ['/', ...builtFiles]

      const swSource = fs
        .readFileSync(swPath, 'utf-8')
        .replace('__CACHE_VERSION__', version)
        .replace('/* __PRECACHE_ASSETS__ */ []', JSON.stringify(precacheAssets))

      fs.writeFileSync(swPath, swSource)
    },
  }
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [svelte(), pwaPrecachePlugin()],
})
