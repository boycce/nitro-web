import fs from 'fs'
import path from 'path'
import { renderToString } from 'react-dom/server'
import { createStaticHandler, createStaticRouter, StaticRouterProvider } from 'react-router-dom/server'
import { getDirectories } from 'nitro-web/util'
import { Config } from 'nitro-web/types'
import { getRoutes, getSettings, type LayoutProps, type StoreContainer } from './app'

export async function prerender(config: Config, storeContainer: StoreContainer, layouts: React.FC<LayoutProps>[]) {
  /**
   * Renders each route with meta.prerender to dist/pages after the build, which the server then sends for that path.
   * Called from setupApp() in the Node build that @nitro-web/webpack adds when config.prerender is set.
   */
  const { distDir } = getDirectories(path, process.cwd())
  const index = fs.readFileSync(distDir + 'index.html', 'utf8')
  const app = /<div id="?app"?><\/div>/
  if (!app.test(index)) throw new Error('Prerender: no empty app div found in index.html')
  // index.html's title is the fallback for pages without one, kept in data-default for the browser
  const titleTag = /<title>(.*?)<\/title>/
  const descTag = /<meta[^>]*name="?description"?[^>]*>/
  const fallbackTitle = index.match(titleTag)?.[1] || ''

  const settings = getSettings(config, layouts)
  const routes = getRoutes({ settings, config })
  const handler = createStaticHandler(routes)
  const pages = routes.flatMap(r => r!.children).filter(r => r.handle.meta?.prerender && !/[:*]/.test(r.path))
  fs.rmSync(distDir + 'pages', { recursive: true, force: true })

  for (const { path: url, handle } of pages) {
    const context = await handler.query(new Request('http://localhost' + url))
    if (context instanceof Response) throw new Error(`Prerender: ${url} redirected, only public pages can be prerendered`)
    const body = renderToString(
      <storeContainer.Provider>
        <StaticRouterProvider router={createStaticRouter(handler.dataRoutes, context)} context={context} hydrate={false} />
      </storeContainer.Provider>
    )
    // Route data lets the browser hydrate this page as is, without redrawing it
    const data = JSON.stringify({ loaderData: context.loaderData }).replace(/</g, '\\u003c')
    const script = `<script>window.__staticRouterHydrationData = ${data}</script>`
    const { title, description } = handle.meta || {}
    const titleHtml = `<title data-default="${fallbackTitle.replace(/"/g, '&quot;')}">${title ? escape(title) : fallbackTitle}</title>`
    const descHtml = description ? `<meta name="description" content="${escape(description)}">` : ''
    const html = index
      .replace(descTag, '')
      .replace(titleTag, () => titleHtml + descHtml)
      .replace(app, () => `<div id="app">${body}</div>${script}`)
    const file = distDir + 'pages/' + (url === '/' ? 'index' : url.slice(1)) + '.html'
    fs.mkdirSync(path.dirname(file), { recursive: true })
    fs.writeFileSync(file, html)
    console.log('Prerendered ' + url)
  }
}

function escape(str: string) {
  // Escapes text for html content and attributes
  return str.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
}
