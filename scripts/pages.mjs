// Keep the compiled asset bundle across normal Vite rebuilds.
import { accessSync, cpSync, rmSync, copyFileSync } from 'node:fs'
accessSync('docs/island.vh')
rmSync('docs/assets', { recursive: true, force: true })
cpSync('dist/assets', 'docs/assets', { recursive: true })
copyFileSync('dist/index.html', 'docs/index.html')
