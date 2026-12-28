// Optional, no dependencies. Use the resulting file offline.
import { readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
const local = (name) => new URL(name, import.meta.url)
const read = (name) => readFileSync(local(name), 'utf8')
const encode = (file, type) => 'data:' + type + ';base64,' + readFileSync(local(file)).toString('base64')
const css = read('reel.css').replace(
  /url\((fonts\/[\w.-]+)\)/g,
  (_, file) => 'url(' + encode(file, 'font/woff2') + ')',
)
const credits = ['LICENSE', 'fflate-LICENSE.txt', 'fonts/space-grotesk-LICENSE.txt', 'fonts/noto-LICENSE.txt']
  .map(read)
  .join('\n\n')
const page = read('index.html')
  .replaceAll('"mark.svg"', '"' + encode('mark.svg', 'image/svg+xml') + '"')
  .replace(/<link rel="stylesheet" [^>]+>/, () => '<style>' + css + '</style>')
  .replace(/<script src="([\w.-]+)"><\/script>/g, (_, file) => {
    const code = read(file)
    if (/<\/script/i.test(code)) throw Error(file + ' needs escaping')
    return '<script>\n' + code + '\n</script>'
  })
  .replace(
    '</body>',
    () =>
      '<template id="licenses">' +
      credits.replaceAll('&', '&amp;').replaceAll('<', '&lt;') +
      '</template></body>',
  )
writeFileSync(process.argv[2] || fileURLToPath(local('ClickReel.html')), page)
