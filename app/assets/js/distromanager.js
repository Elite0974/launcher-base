const { DistributionAPI } = require('helios-core/common')

const ConfigManager = require('./configmanager')
const branding = require('./branding')

exports.REMOTE_DISTRO_URL = branding.distributionUrl


const api = new DistributionAPI(
    ConfigManager.getLauncherDirectory(),
    null, // Injected forcefully by the preloader.
    null, // Injected forcefully by the preloader.
    exports.REMOTE_DISTRO_URL,
    false
)

exports.DistroAPI = api