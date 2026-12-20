/**
 * Skin manager for offline (no premium) accounts.
 *
 * Vanilla Minecraft cannot download a skin for an offline account, so the launcher:
 *   1. keeps a copy of the chosen skin at <dataDir>/skins/<uuid>.png
 *   2. generates a tiny resource pack that replaces the default (Steve/Alex) skins
 *      with that image and enables it in the instance's options.txt at launch.
 */
const fs       = require('fs-extra')
const path     = require('path')
const AdmZip   = require('adm-zip')
const { LoggerUtil } = require('helios-core')
const { mcVersionAtLeast } = require('helios-core/common')

const ConfigManager = require('./configmanager')

const logger = LoggerUtil.getLogger('SkinManager')

const PACK_NAME      = 'launcher74-skin.zip'
const MAX_SKIN_BYTES = 1024 * 1024
const PNG_SIGNATURE  = Buffer.from([0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A])

// Default skin names used by 1.19.3+.
const MODERN_DEFAULTS = ['steve', 'alex', 'ari', 'efe', 'kai', 'makena', 'noor', 'sunny', 'zuri']

/**
 * Folder where the launcher keeps the skins of offline accounts.
 */
exports.getSkinDirectory = function(){
    return path.join(ConfigManager.getDataDirectory(), 'skins')
}

/**
 * Check that a file is a usable Minecraft skin (PNG, exactly 64x64, < 1MB).
 *
 * @param {string} filePath Path of the image chosen by the user.
 * @returns {{valid: boolean, reason?: string}} reason is one of: unreadable, tooLarge, notPng, badSize
 */
exports.validateSkinFile = function(filePath){
    try {
        const stat = fs.statSync(filePath)
        if(!stat.isFile()){
            return { valid: false, reason: 'unreadable' }
        }
        if(stat.size > MAX_SKIN_BYTES){
            return { valid: false, reason: 'tooLarge' }
        }
        const buf = fs.readFileSync(filePath)
        // Signature (8) + IHDR length/type (8) + width (4) + height (4)
        if(buf.length < 24 || !buf.subarray(0, 8).equals(PNG_SIGNATURE) || buf.toString('ascii', 12, 16) !== 'IHDR'){
            return { valid: false, reason: 'notPng' }
        }
        const width  = buf.readUInt32BE(16)
        const height = buf.readUInt32BE(20)
        if(width !== 64 || height !== 64){
            return { valid: false, reason: 'badSize' }
        }
        return { valid: true }
    } catch(err){
        logger.warn('Unable to read skin file.', err)
        return { valid: false, reason: 'unreadable' }
    }
}

/**
 * @param {string} uuid Account uuid.
 * @returns {string | null} Path of the stored skin, or null if the account has none.
 */
exports.getSkinPath = function(uuid){
    if(!uuid){
        return null
    }
    const p = path.join(exports.getSkinDirectory(), `${uuid}.png`)
    return fs.existsSync(p) ? p : null
}

/**
 * Validate and store a skin for an account.
 *
 * @param {string} uuid Account uuid.
 * @param {string} srcPath Image chosen by the user.
 * @returns {{valid: boolean, reason?: string, path?: string}}
 */
exports.importSkin = function(uuid, srcPath){
    const res = exports.validateSkinFile(srcPath)
    if(!res.valid){
        return res
    }
    const dest = path.join(exports.getSkinDirectory(), `${uuid}.png`)
    fs.ensureDirSync(exports.getSkinDirectory())
    if(path.resolve(srcPath) !== path.resolve(dest)){
        fs.copySync(srcPath, dest, { overwrite: true })
    }
    return { valid: true, path: dest }
}

/**
 * Delete the stored skin of an account (if any).
 */
exports.removeSkin = function(uuid){
    const p = exports.getSkinPath(uuid)
    if(p){
        fs.removeSync(p)
    }
}

/**
 * Draw the face and hat layer of a skin PNG.
 */
function renderHead(png, size){
    return new Promise((resolve) => {
        const img = new Image()
        img.onload = () => {
            const canvas = document.createElement('canvas')
            canvas.width = size
            canvas.height = size
            const ctx = canvas.getContext('2d')
            ctx.imageSmoothingEnabled = false
            ctx.drawImage(img, 8, 8, 8, 8, 0, 0, size, size)  // face
            // Old 64x32 skins often fill the unused hat area with a solid color.
            const probe = document.createElement('canvas').getContext('2d')
            probe.drawImage(img, 40, 8, 8, 8, 0, 0, 8, 8)
            const hasAlpha = probe.getImageData(0, 0, 8, 8).data.some((v, n) => n % 4 === 3 && v < 255)
            if(img.height === 64 || hasAlpha){
                ctx.drawImage(img, 40, 8, 8, 8, 0, 0, size, size)
            }
            resolve(canvas.toDataURL('image/png'))
        }
        img.onerror = () => resolve(null)
        img.src = 'data:image/png;base64,' + png.toString('base64')
    })
}

/**
 * Render the head (face + hat layer) of a stored skin as a PNG data URL.
 * Renderer only (needs canvas).
 *
 * @param {string} uuid Account uuid.
 * @param {number} size Output size in pixels.
 * @returns {Promise<string | null>} data URL, or null if the account has no skin.
 */
exports.getHeadDataURL = function(uuid, size = 128){
    const p = exports.getSkinPath(uuid)
    if(!p){
        return Promise.resolve(null)
    }
    return renderHead(fs.readFileSync(p), size)
}

const officialHeads = new Map()

function httpsGet(url){
    return new Promise((resolve, reject) => {
        const req = require('https').get(url, { timeout: 8000 }, (res) => {
            if(res.statusCode !== 200){
                res.resume()
                reject(new Error(`HTTP ${res.statusCode}`))
                return
            }
            const chunks = []
            res.on('data', c => chunks.push(c))
            res.on('end', () => resolve(Buffer.concat(chunks)))
        })
        req.on('timeout', () => req.destroy(new Error('Timeout')))
        req.on('error', reject)
    })
}

/**
 * Head of a premium account, taken from the skin Mojang currently has for it.
 * Renderer only (needs canvas).
 *
 * @param {string} uuid Premium account uuid.
 * @param {number} size Output size in pixels.
 * @returns {Promise<string | null>} data URL, or null if it could not be obtained.
 */
exports.getOfficialHeadDataURL = async function(uuid, size = 128){
    const key = `${uuid}:${size}`
    if(officialHeads.has(key)){
        return officialHeads.get(key)
    }
    try {
        const profile = JSON.parse(await httpsGet(`https://sessionserver.mojang.com/session/minecraft/profile/${uuid.replace(/-/g, '')}`))
        const textures = profile.properties.find(p => p.name === 'textures')
        const skinUrl = JSON.parse(Buffer.from(textures.value, 'base64')).textures.SKIN?.url
        if(!skinUrl){
            return null
        }
        const png = await httpsGet(skinUrl.replace(/^http:/, 'https:'))
        const head = await renderHead(png, size)
        if(head){
            officialHeads.set(key, head)
        }
        return head
    } catch(err){
        logger.warn('Unable to get the official skin.', err)
        return null
    }
}

/**
 * Same as getHeadDataURL, but for a file that has not been stored yet (login preview).
 */
exports.getHeadDataURLFromFile = function(filePath, size = 64){
    return new Promise((resolve) => {
        const img = new Image()
        img.onload = () => {
            const canvas = document.createElement('canvas')
            canvas.width = size
            canvas.height = size
            const ctx = canvas.getContext('2d')
            ctx.imageSmoothingEnabled = false
            ctx.drawImage(img, 8, 8, 8, 8, 0, 0, size, size)
            ctx.drawImage(img, 40, 8, 8, 8, 0, 0, size, size)
            resolve(canvas.toDataURL('image/png'))
        }
        img.onerror = () => resolve(null)
        img.src = 'data:image/png;base64,' + fs.readFileSync(filePath).toString('base64')
    })
}

/**
 * Resource pack format for a given Minecraft version. Newer versions that are not
 * listed still load the pack (the game only shows a compatibility warning).
 */
function getPackFormat(mcVersion){
    const table = [
        ['1.21.4', 46], ['1.21.2', 42], ['1.21', 34], ['1.20.5', 32], ['1.20.3', 22], ['1.20.2', 18],
        ['1.20', 15], ['1.19.4', 13], ['1.19.3', 12], ['1.19', 9], ['1.18', 8], ['1.17', 7],
        ['1.16.2', 6], ['1.15', 5], ['1.13', 4], ['1.11', 3], ['1.9', 2]
    ]
    for(const [ver, fmt] of table){
        if(mcVersionAtLeast(ver, mcVersion)){
            return fmt
        }
    }
    return 1
}

function writeSkinPack(packPath, skinPath, mcVersion){
    const skin = fs.readFileSync(skinPath)
    const zip = new AdmZip()
    zip.addFile('pack.mcmeta', Buffer.from(JSON.stringify({
        pack: { pack_format: getPackFormat(mcVersion), description: 'Launcher 74 skin' }
    })))

    // Up to 1.19.2
    zip.addFile('assets/minecraft/textures/entity/steve.png', skin)
    zip.addFile('assets/minecraft/textures/entity/alex.png', skin)
    // 1.19.3+
    for(const model of ['wide', 'slim']){
        for(const name of MODERN_DEFAULTS){
            zip.addFile(`assets/minecraft/textures/entity/player/${model}/${name}.png`, skin)
        }
    }

    fs.ensureDirSync(path.dirname(packPath))
    zip.writeZip(packPath)
}

/**
 * Add or remove the skin pack from the resourcePacks list of options.txt.
 */
function setPackEnabled(gameDir, mcVersion, enabled){
    const optionsPath = path.join(gameDir, 'options.txt')
    const modern = mcVersionAtLeast('1.13', mcVersion)
    const entry = modern ? `file/${PACK_NAME}` : PACK_NAME

    const exists = fs.existsSync(optionsPath)
    if(!exists && !enabled){
        return
    }
    const lines = exists ? fs.readFileSync(optionsPath, 'utf8').split(/\r?\n/) : []
    const idx = lines.findIndex(l => l.startsWith('resourcePacks:'))

    let packs = modern ? ['vanilla'] : []
    if(idx >= 0){
        try {
            packs = JSON.parse(lines[idx].substring('resourcePacks:'.length))
        } catch(err){
            logger.warn('Unable to parse resourcePacks in options.txt, leaving it untouched.', err)
            return
        }
    }
    packs = packs.filter(p => p !== PACK_NAME && p !== `file/${PACK_NAME}`)
    if(enabled){
        packs.push(entry) // Last entry has the highest priority.
    }

    const newLine = `resourcePacks:${JSON.stringify(packs)}`
    if(idx >= 0){
        lines[idx] = newLine
    } else {
        // Drop trailing empty lines before appending.
        while(lines.length > 0 && lines[lines.length - 1] === ''){
            lines.pop()
        }
        lines.push(newLine)
    }
    fs.writeFileSync(optionsPath, lines.join('\n') + '\n')
}

/**
 * Prepare an instance for launch: enable the skin pack if the account is an offline
 * account with a stored skin, otherwise make sure the pack is disabled.
 *
 * @param {string} gameDir Instance directory.
 * @param {Object} authUser The account being launched.
 * @param {string} mcVersion Minecraft version of the instance.
 */
exports.applyToInstance = function(gameDir, authUser, mcVersion){
    const packPath = path.join(gameDir, 'resourcepacks', PACK_NAME)
    const skinPath = authUser && authUser.accessToken === 'offline-token' ? exports.getSkinPath(authUser.uuid) : null

    if(skinPath){
        writeSkinPack(packPath, skinPath, mcVersion)
        setPackEnabled(gameDir, mcVersion, true)
        logger.info(`Applied skin for ${authUser.displayName}.`)
    } else if(fs.existsSync(packPath)){
        setPackEnabled(gameDir, mcVersion, false)
        fs.removeSync(packPath)
        logger.info('Removed stale skin pack.')
    }
}
