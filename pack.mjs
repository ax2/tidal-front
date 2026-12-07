import { readFileSync as read, writeFileSync } from 'node:fs'
let html = read('dist/index.html', 'utf8')
  .replace(
    /<script[^>]*src="([^"]+)"><\/script>/,
    (_, src) => '<script type="module">' + read('dist/' + src, 'utf8') + '</script>',
  )
  .replace(
    /<link[^>]*href="([^"]+\.css)">/,
    (_, src) => '<style>' + read('dist/' + src, 'utf8') + '</style>',
  )
writeFileSync('dist/TidalFront.html', html + '\n<!--\n' + read('THIRD_PARTY.txt', 'utf8') + '\n-->')
