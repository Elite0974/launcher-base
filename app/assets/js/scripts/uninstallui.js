/**
 * Pestaña "Desinstalar" de Ajustes y aviso de la primera vez.
 */
(() => {
    const Uninstaller = require('./assets/js/uninstaller')
    const branding = require('./assets/js/branding')

    const escapeHtml = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

    function message(title, text, ok, onOk, cancel){
        setOverlayContent(title, text, ok, cancel ?? '')
        setOverlayHandler(onOk)
        setDismissHandler(null)
        document.getElementById('overlayDismiss').style.display = cancel ? '' : 'none'
        toggleOverlay(true, Boolean(cancel))
    }

    const close = () => toggleOverlay(false)

    async function erase(plan){
        message('Desinstalando…', 'Borrando los archivos. No cierres el launcher.', 'Esperá…', () => {})
        try {
            await Uninstaller.run(plan)
            remote.app.quit()
        } catch(err){
            message('No se pudo desinstalar', `No se pudieron borrar los archivos. Cerrá Minecraft y probá de nuevo.<br>${escapeHtml(err.message)}`, 'Entendido', close)
        }
    }

    document.getElementById('settingsUninstallButton').onclick = () => {
        if(typeof gameRunning !== 'undefined' && gameRunning){
            message('Minecraft está abierto', 'Cerrá el juego antes de desinstalar.', 'Entendido', close)
            return
        }
        const plan = Uninstaller.plan({
            exePath: remote.app.getPath('exe'),
            productName: branding.name,
            dataDir: ConfigManager.getDataDirectory(),
            defaultDataDir: ConfigManager.getDataDirectory(true),
            isPackaged: remote.app.isPackaged,
            platform: process.platform
        })
        if(plan.error){
            message('No se puede desinstalar', plan.error, 'Entendido', close)
            return
        }
        const data = plan.dataDir
            ? `Se van a borrar el launcher, tus cuentas guardadas y todas las instancias, <b>con sus mundos, capturas y mods</b>:<br>${escapeHtml(plan.dataDir)}`
            : `Se van a borrar el launcher y tus cuentas guardadas. Las instancias <b>no se borran</b> porque cambiaste la carpeta de datos:<br>${escapeHtml(plan.keptDataDir)}`
        message('Desinstalar el launcher', data, 'Continuar', () => {
            message('¿Seguro?', 'Esto no se puede deshacer. Si querés conservar tus mundos, cancelá y copiá la carpeta antes.', 'Sí, desinstalar', () => erase(plan), 'Cancelar')
        }, 'Cancelar')
    }

    // Aviso que aparece una sola vez, señalando el botón de Ajustes.
    const SEEN = 'avisoAjustesVisto'
    if(localStorage.getItem(SEEN)) return
    const wait = setInterval(() => {
        if(getCurrentView() !== VIEWS.landing) return
        const gear = document.getElementById('settingsMediaButton')
        const at = gear.getBoundingClientRect()
        if(at.width === 0 || at.top <= 0) return
        clearInterval(wait)
        // Espera a que termine la animación de entrada antes de medir.
        setTimeout(() => showTip(gear), 1200)
    }, 500)

    function showTip(gear){
        if(getCurrentView() !== VIEWS.landing) return
        localStorage.setItem(SEEN, '1')
        const tip = document.createElement('div')
        tip.id = 'settingsTip'
        tip.innerHTML = '<button type="button" id="settingsTipClose" aria-label="Cerrar">✕</button>' +
            '<strong>Ajustes</strong><p>Desde este botón también podés desinstalar el launcher y borrar todas sus instancias, en la pestaña «Desinstalar».</p>'
        document.getElementById('landingContainer').appendChild(tip)
        const at = gear.getBoundingClientRect()
        const left = Math.max(12, Math.min(window.innerWidth - tip.offsetWidth - 12, at.left + at.width / 2 - tip.offsetWidth / 2))
        tip.style.left = `${left}px`
        tip.style.top = `${Math.max(40, at.top - tip.offsetHeight - 14)}px`
        tip.style.setProperty('--arrow', `${at.left + at.width / 2 - left}px`)
        tip.querySelector('button').onclick = () => tip.remove()
        gear.addEventListener('click', () => tip.remove(), { once: true })
    }
})()
