/**
 * Script for login.ejs
 *
 * Creates "offline" (no premium) accounts. Premium accounts use the Microsoft login.
 */
// Validation Regex (Minecraft username).
const validUsername         = /^[a-zA-Z0-9_]{1,16}$/

// Login Elements
const loginCancelContainer  = document.getElementById('loginCancelContainer')
const loginCancelButton     = document.getElementById('loginCancelButton')
const loginEmailError       = document.getElementById('loginEmailError')
const loginUsername         = document.getElementById('loginUsername')
const loginButton           = document.getElementById('loginButton')
const loginForm             = document.getElementById('loginForm')
const loginSkinButton       = document.getElementById('loginSkinButton')
const loginSkinName         = document.getElementById('loginSkinName')
const loginSkinPreview      = document.getElementById('loginSkinPreview')

const loginLogger = LoggerUtil.getLogger('Login')

// Skin chosen for the account being created (null = none).
let pendingSkinPath = null

/**
 * Reset the skin picker of the login form.
 */
function resetLoginSkin(){
    pendingSkinPath = null
    loginSkinName.innerHTML = Lang.queryJS('skin.none')
    loginSkinPreview.removeAttribute('src')
    loginSkinPreview.style.display = 'none'
}

/**
 * Ask the user for a skin image and validate it.
 *
 * @returns {Promise<string | null>} The chosen path, or null if cancelled/invalid.
 */
async function pickSkinFile(){
    const res = await remote.dialog.showOpenDialog(remote.getCurrentWindow(), {
        title: Lang.queryJS('skin.dialogTitle'),
        properties: ['openFile'],
        filters: [
            { name: Lang.queryJS('skin.pngFilter'), extensions: ['png'] }
        ]
    })
    if(res.canceled || res.filePaths.length === 0){
        return null
    }
    const check = SkinManager.validateSkinFile(res.filePaths[0])
    if(!check.valid){
        setOverlayContent(
            Lang.queryJS('skin.invalidTitle'),
            Lang.queryJS(`skin.error.${check.reason}`),
            Lang.queryJS('skin.okButton')
        )
        setOverlayHandler(() => {
            toggleOverlay(false)
        })
        toggleOverlay(true)
        return null
    }
    return res.filePaths[0]
}

loginSkinButton.onclick = async () => {
    const chosen = await pickSkinFile()
    if(chosen){
        pendingSkinPath = chosen
        loginSkinName.textContent = require('path').basename(chosen)
        const head = await SkinManager.getHeadDataURLFromFile(chosen, 64)
        if(head){
            loginSkinPreview.src = head
            loginSkinPreview.style.display = ''
        }
    }
}

/**
 * Show a login error.
 * 
 * @param {HTMLElement} element The element on which to display the error.
 * @param {string} value The error text.
 */
function showError(element, value){
    element.innerHTML = value
    element.style.opacity = 1
}

/**
 * Shake a login error to add emphasis.
 * 
 * @param {HTMLElement} element The element to shake.
 */
function shakeError(element){
    if(element.style.opacity == 1){
        element.classList.remove('shake')
        void element.offsetWidth
        element.classList.add('shake')
    }
}

/**
 * Validate the username field and enable/disable the login button.
 * 
 * @param {string} value The username.
 */
function validateUsername(value){
    if(!value){
        showError(loginEmailError, Lang.queryJS('login.error.requiredValue'))
        loginDisabled(true)
    } else if(!validUsername.test(value)){
        showError(loginEmailError, Lang.queryJS('login.error.invalidValue'))
        loginDisabled(true)
    } else {
        loginEmailError.style.opacity = 0
        loginDisabled(false)
    }
}

/**
 * Clear the form (username, skin and errors).
 */
function resetLoginForm(){
    loginUsername.value = ''
    loginEmailError.style.opacity = 0
    resetLoginSkin()
    loginDisabled(true)
}

// Emphasize errors with shake when focus is lost.
loginUsername.addEventListener('focusout', (e) => {
    validateUsername(e.target.value)
    shakeError(loginEmailError)
})

// Validate input as the user types.
loginUsername.addEventListener('input', (e) => {
    validateUsername(e.target.value)
})

/**
 * Enable or disable the login button.
 * 
 * @param {boolean} v True to disable, false to enable.
 */
function loginDisabled(v){
    if(loginButton.disabled !== v){
        loginButton.disabled = v
    }
}

/**
 * Enable or disable loading elements.
 * 
 * @param {boolean} v True to enable, false to disable.
 */
function loginLoading(v){
    if(v){
        loginButton.setAttribute('loading', v)
        loginButton.innerHTML = loginButton.innerHTML.replace(Lang.queryJS('login.login'), Lang.queryJS('login.loggingIn'))
    } else {
        loginButton.removeAttribute('loading')
        loginButton.innerHTML = loginButton.innerHTML.replace(Lang.queryJS('login.loggingIn'), Lang.queryJS('login.login'))
    }
}

/**
 * Enable or disable login form.
 * 
 * @param {boolean} v True to disable, false to enable.
 */
function formDisabled(v){
    loginDisabled(v)
    loginCancelButton.disabled = v
    loginUsername.disabled = v
    loginSkinButton.disabled = v
}

let loginViewOnSuccess = VIEWS.landing
let loginViewOnCancel = VIEWS.settings
let loginViewCancelHandler

function loginCancelEnabled(val){
    if(val){
        $(loginCancelContainer).show()
    } else {
        $(loginCancelContainer).hide()
    }
}

loginCancelButton.onclick = (e) => {
    switchView(getCurrentView(), loginViewOnCancel, 500, 500, () => {
        resetLoginForm()
        loginCancelEnabled(false)
        if(loginViewCancelHandler != null){
            loginViewCancelHandler()
            loginViewCancelHandler = null
        }
    })
}

// Disable default form behavior.
loginForm.onsubmit = () => { return false }

// Bind login button behavior.
loginButton.addEventListener('click', () => {
    // Disable form.
    formDisabled(true)

    // Show loading stuff.
    loginLoading(true)

    AuthManager.addOfflineAccount(loginUsername.value).then((value) => {
        if(pendingSkinPath){
            try {
                SkinManager.importSkin(value.uuid, pendingSkinPath)
            } catch(err) {
                loginLogger.error('Unable to store skin.', err)
            }
        }
        updateSelectedAccount(value)
        loginButton.innerHTML = loginButton.innerHTML.replace(Lang.queryJS('login.loggingIn'), Lang.queryJS('login.success'))
        $('.circle-loader').toggleClass('load-complete')
        $('.checkmark').toggle()
        setTimeout(() => {
            switchView(VIEWS.login, loginViewOnSuccess, 500, 500, async () => {
                // Temporary workaround
                if(loginViewOnSuccess === VIEWS.settings){
                    await prepareSettings()
                }
                loginViewOnSuccess = VIEWS.landing // Reset this for good measure.
                loginCancelEnabled(false) // Reset this for good measure.
                loginViewCancelHandler = null // Reset this for good measure.
                resetLoginForm()
                $('.circle-loader').toggleClass('load-complete')
                $('.checkmark').toggle()
                loginLoading(false)
                loginButton.innerHTML = loginButton.innerHTML.replace(Lang.queryJS('login.success'), Lang.queryJS('login.login'))
                formDisabled(false)
                loginDisabled(true)
            })
        }, 1000)
    }).catch((displayableError) => {
        loginLoading(false)

        let actualDisplayableError
        if(isDisplayableError(displayableError)) {
            loginLogger.error('Error while logging in.', displayableError)
            actualDisplayableError = displayableError
        } else {
            // Uh oh.
            loginLogger.error('Unhandled error during login.', displayableError)
            actualDisplayableError = Lang.queryJS('login.error.unknown')
        }

        setOverlayContent(actualDisplayableError.title, actualDisplayableError.desc, Lang.queryJS('login.tryAgain'))
        setOverlayHandler(() => {
            formDisabled(false)
            toggleOverlay(false)
        })
        toggleOverlay(true)
    })

})
