/**
 * Copies the values of branding.json into the files that cannot read it at runtime
 * (package.json, electron-builder.yml, dev-app-update.yml).
 *
 * Usage: npm run brand
 */
const fs   = require('fs')
const path = require('path')

const root = path.join(__dirname, '..')
const b = JSON.parse(fs.readFileSync(path.join(root, 'branding.json'), 'utf8'))
const [owner, repo] = b.repository.split('/')
const repoUrl = `https://github.com/${b.repository}`

// De acá se descargan las actualizaciones. Si falta, se detiene: un launcher de un
// cliente nunca tiene que actualizarse con las versiones de otro.
const [upOwner, upRepo] = String(b.downloadsRepository || '').split('/')
if(!upOwner || !upRepo){
    console.error('Falta "downloadsRepository" (usuario/repo) en branding.json.')
    process.exit(1)
}

function edit(file, fn){
    const p = path.join(root, file)
    const before = fs.readFileSync(p, 'utf8')
    const after = fn(before)
    if(after !== before){
        fs.writeFileSync(p, after)
        console.log(`updated ${file}`)
    } else {
        console.log(`ok      ${file}`)
    }
}

edit('package.json', (s) => {
    const pkg = JSON.parse(s)
    pkg.name = b.id
    pkg.productName = b.name
    pkg.description = b.description
    pkg.author = `${b.author} (https://github.com/${owner})`
    pkg.homepage = repoUrl
    pkg.bugs = { url: `${repoUrl}/issues` }
    pkg.repository = { type: 'git', url: `git+${repoUrl}.git` }
    const eol = s.includes('\r\n') ? '\r\n' : '\n'
    return JSON.stringify(pkg, null, 2).replace(/\n/g, eol) + (s.endsWith('\n') ? eol : '')
})

edit('electron-builder.yml', (s) => s
    .replace(/^(publish:[\s\S]*?\n\s+owner: )\S+/m, `$1${upOwner}`)
    .replace(/^(publish:[\s\S]*?\n\s+repo: )\S+/m, `$1${upRepo}`)
    .replace(/^appId: .*$/m, `appId: '${b.id}'`)
    .replace(/^productName: .*$/m, `productName: '${b.name}'`)
    .replace(/^copyright: .*$/m, `copyright: 'Copyright © ${new Date().getFullYear()} ${b.author}'`)
    .replace(/^(\s*maintainer: ).*$/m, `$1'${b.author}'`)
    .replace(/^(\s*vendor: ).*$/m, `$1'${b.author}'`))

edit('dev-app-update.yml', (s) => s
    .replace(/^owner: [^\r\n]*/m, `owner: ${upOwner}`)
    .replace(/^repo: [^\r\n]*/m, `repo: ${upRepo}`))
