import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { spawnSync } from 'node:child_process'

const res = 'android/app/src/main/res'
const logo = 'public/finly-logo.svg'
const rendered = spawnSync('magick', ['-background', 'none', '-density', '768', logo, 'png:-'], { maxBuffer: 8 * 1024 * 1024 })
if (rendered.status !== 0) throw new Error('No se pudo preparar el logo con ImageMagick')
const run = (args) => {
  const result = spawnSync('magick', args, { encoding: 'utf8', input: args.includes('png:-') ? rendered.stdout : undefined })
  if (result.status !== 0) throw new Error(result.stderr || 'ImageMagick no está disponible')
  return result.stdout
}
const logoImage = (size) => ['(', 'png:-', '-resize', `${size}x${size}`, ')']
for (const directory of readdirSync(res)) {
  const path = join(res, directory)
  if (directory.startsWith('mipmap-') && !directory.includes('anydpi')) {
    const size = Number(run(['identify', '-format', '%w', join(path, 'ic_launcher.png')]))
    run([...logoImage(size), '+repage', '-strip', join(path, 'ic_launcher.png')])
    run(['-size', `${size}x${size}`, 'xc:none', '-fill', '#02192B', '-draw',
      `circle ${size / 2},${size / 2} ${size / 2},0`, ...logoImage(Math.round(size * 0.72)),
      '-gravity', 'center', '-composite', '-strip', join(path, 'ic_launcher_round.png')])
    const foreground = join(path, 'ic_launcher_foreground.png')
    const full = Number(run(['identify', '-format', '%w', foreground]))
    run(['-size', `${full}x${full}`, 'xc:none', ...logoImage(Math.round(full * 0.66)),
      '-gravity', 'center', '-composite', '-strip', foreground])
  }
  if (directory.startsWith('drawable')) {
    const splash = join(path, 'splash.png')
    if (!readdirSync(path).includes('splash.png')) continue
    const [width, height] = run(['identify', '-format', '%w %h', splash]).split(' ').map(Number)
    const size = Math.round(Math.min(width, height) * 0.25)
    run(['-size', `${width}x${height}`, 'xc:#02192B', ...logoImage(size),
      '-gravity', 'center', '-composite', '-strip', splash])
  }
}
const paths = [...readFileSync(logo, 'utf8').matchAll(/<path\s+[^>]*?d="([^"]+)"[^>]*?fill="([^"]+)"[^>]*?\/>/gs)]
if (!paths.length) throw new Error('No se encontraron trazos del logo')
writeFileSync(join(res, 'drawable-v24/ic_launcher_foreground.xml'),
  `<?xml version="1.0" encoding="utf-8"?>\n<vector xmlns:android="http://schemas.android.com/apk/res/android" android:width="108dp" android:height="108dp" android:viewportWidth="100" android:viewportHeight="100">\n  <group android:scaleX="0.66" android:scaleY="0.66" android:pivotX="50" android:pivotY="50">\n${paths.map((p) => `    <path android:fillColor="${p[2]}" android:pathData="${p[1]}" />`).join('\n')}\n  </group>\n</vector>\n`)
