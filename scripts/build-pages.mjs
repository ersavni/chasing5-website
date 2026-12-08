import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { pages, detailPages, origin, titleFor } from '../shared/routes.mjs'

const html = await readFile('dist/index.html', 'utf8')
for (const [path, [title, description]] of Object.entries({ ...pages, ...detailPages })) {
  const folder = 'dist' + path
  await mkdir(folder, { recursive: true })
  const metadata = '<title>' + titleFor(title) + '</title>\n    <meta name="description" content="' + description + '">'
  const canonical = Object.hasOwn(pages, path) ? '\n    <link rel="canonical" href="' + origin + path + '">' : ''
  await writeFile(folder.replace(/\/$/, '') + '/index.html', html.replace(/<title>.*?<\/title>/, metadata + canonical))
}
