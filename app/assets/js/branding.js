/**
 * Launcher identity (name, links, urls, enabled features).
 *
 * The values live in /branding.json at the project root. To create a new launcher
 * edit that file and run `npm run brand` (see README.md).
 */
const branding = require('../../../branding.json')

const repoUrl = `https://github.com/${branding.repository}`

module.exports = Object.freeze({
    ...branding,
    repoUrl,
    issuesUrl: `${repoUrl}/issues`,
    releasesUrl: `${repoUrl}/releases`
})
