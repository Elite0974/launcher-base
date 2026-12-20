/**
 * Desinstalación desde Ajustes. Borra archivos: ante cualquier duda, no borra.
 */
const fs = require('fs-extra')
const path = require('path')
const { spawn } = require('child_process')

const same = (a, b) => path.resolve(a).toLowerCase() === path.resolve(b).toLowerCase()

/**
 * Decide qué se puede borrar, sin tocar nada.
 *
 * @param {Object} o exePath, productName, dataDir (la configurada), defaultDataDir, isPackaged, platform.
 * @returns {{error: string}|{uninstaller: string, dataDir: (string|null), keptDataDir: (string|null)}}
 */
exports.plan = function({ exePath, productName, dataDir, defaultDataDir, isPackaged, platform }){
    if(platform !== 'win32' || !isPackaged){
        return { error: 'Solo se puede desinstalar desde el launcher instalado en Windows.' }
    }
    const uninstaller = path.join(path.dirname(exePath), `Uninstall ${productName}.exe`)
    if(!fs.existsSync(uninstaller)){
        return { error: 'No encontramos el desinstalador. Quitá el launcher desde Configuración de Windows > Aplicaciones.' }
    }
    // Solo se borra la carpeta propia del launcher. Si la persona eligió otra,
    // puede tener archivos que no son nuestros: se deja como está.
    const own = same(dataDir, defaultDataDir)
    return { uninstaller, dataDir: own ? defaultDataDir : null, keptDataDir: own ? null : dataDir }
}

/**
 * Borra los datos e inicia el desinstalador. Si el borrado falla, no desinstala.
 */
exports.run = async function({ uninstaller, dataDir }, launch = spawn){
    if(dataDir){
        await fs.rm(dataDir, { recursive: true, force: true, maxRetries: 3, retryDelay: 500 })
    }
    // --delete-app-data borra también la configuración y las cuentas guardadas.
    launch(uninstaller, ['/S', '--delete-app-data'], { detached: true, stdio: 'ignore' }).unref()
}
