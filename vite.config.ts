import { defineConfig, runnerImport } from 'vite'
import type { Plugin, ViteDevServer } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'
// Types only: the module itself is loaded through Vite at run time, so edits to
// src/data.ts or src/cases.ts never count as config changes and restart the server.
import type * as Seo from './src/seo/build'

const SEO_ENTRY = '/src/seo/build.ts'

/*
  Prerender. The site is a client-rendered SPA, so a crawler that does not run
  JavaScript would see an empty #root and the home page's tags at every address.
  After the build this writes one HTML file per route, each with its own head,
  structured data and the page's real text inside #root, plus sitemap.xml,
  robots.txt, llms.txt and llms-full.txt. In dev only the head is swapped.
*/
function prerender(): Plugin {
  let root = process.cwd()
  let outDir = 'dist'
  let isBuild = false
  let server: ViteDevServer | undefined

  return {
    name: 'mm-prerender',
    configResolved(c) {
      root = c.root
      outDir = path.resolve(c.root, c.build.outDir)
      isBuild = c.command === 'build'
    },
    configureServer(s) {
      server = s
    },
    transformIndexHtml: {
      order: 'pre',
      async handler(html, ctx) {
        if (!server) return html
        try {
          const seo = (await server.ssrLoadModule(SEO_ENTRY)) as typeof Seo
          const url = new URL(ctx.originalUrl ?? ctx.path, 'http://localhost')
          return seo.renderHead(html, url.pathname)
        } catch (e) {
          server.config.logger.warn(`[mm-prerender] head not rendered: ${(e as Error).message}`)
          return html
        }
      },
    },
    async closeBundle() {
      if (!isBuild) return
      const { module: seo } = await runnerImport<typeof Seo>(path.join(root, SEO_ENTRY), { root, logLevel: 'error' })
      const template = await readFile(path.join(outDir, 'index.html'), 'utf8')
      const write = async (file: string, body: string) => {
        const to = path.join(outDir, file)
        await mkdir(path.dirname(to), { recursive: true })
        await writeFile(to, body)
      }
      for (const [file, route] of seo.pages()) await write(file, seo.renderPage(template, route))
      await write('sitemap.xml', seo.sitemap())
      await write('robots.txt', seo.robots())
      await write('llms.txt', seo.llms())
      await write('llms-full.txt', seo.llmsFull())
      console.log(`[mm-prerender] ${seo.pages().length} pages, sitemap.xml, robots.txt, llms.txt, llms-full.txt`)
    },
  }
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    prerender(),
  ],
})
