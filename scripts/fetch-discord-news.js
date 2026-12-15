const fs = require('fs')
const path = require('path')

const TOKEN = process.env.DISCORD_BOT_TOKEN
const CHANNEL_ID = process.env.DISCORD_CHANNEL_ID || '1582465025048584252'
const GUILD_ID = process.env.DISCORD_GUILD_ID || ''

if (!TOKEN) {
    console.error('Falta el secret DISCORD_BOT_TOKEN en GitHub.')
    process.exit(1)
}

function extractTitleAndBody(content) {
    const clean = (content || '').trim()
    if (!clean) {
        return { title: 'Nueva noticia', body: '' }
    }
    const lines = clean.split('\n').map(l => l.trim()).filter(Boolean)
    const firstLine = lines[0].replace(/^#+\s*/, '')
    const title = firstLine.length > 80 ? firstLine.slice(0, 77) + '...' : firstLine
    const body = lines.length > 1 ? lines.slice(1).join('\n') : clean
    return { title, body }
}

async function main() {
    const res = await fetch(`https://discord.com/api/v10/channels/${CHANNEL_ID}/messages?limit=15`, {
        headers: {
            Authorization: `Bot ${TOKEN}`
        }
    })

    if (!res.ok) {
        const errText = await res.text()
        throw new Error(`Discord API error ${res.status}: ${errText}`)
    }

    const messages = await res.json()

    const items = messages
        .filter(m => !m.author?.bot && (m.content?.trim() || m.attachments?.length > 0 || m.embeds?.length > 0))
        .slice(0, 10)
        .map(m => {
            const embed = m.embeds?.[0]
            const attachmentImage = m.attachments?.find(a =>
                a.content_type?.startsWith('image/') || /\.(png|jpe?g|webp|gif)$/i.test(a.url || '')
            )?.url

            const rawText = m.content || embed?.description || ''
            const parsed = extractTitleAndBody(rawText)

            const title = embed?.title || parsed.title
            const body = embed?.description || parsed.body
            const image = embed?.image?.url || embed?.thumbnail?.url || attachmentImage || ''
            const url = GUILD_ID
                ? `https://discord.com/channels/${GUILD_ID}/${CHANNEL_ID}/${m.id}`
                : ''

            return {
                id: m.id,
                title,
                body,
                author: m.author?.global_name || m.author?.username || 'Discord',
                date: m.timestamp,
                image,
                url
            }
        })

    const output = {
        updatedAt: new Date().toISOString(),
        items
    }

    const outPath = path.join(process.cwd(), 'dist', 'news.json')
    fs.mkdirSync(path.dirname(outPath), { recursive: true })
    fs.writeFileSync(outPath, JSON.stringify(output, null, 2), 'utf8')
    console.log(`Guardadas ${items.length} noticias en dist/news.json`)
}

main().catch(err => {
    console.error(err)
    process.exit(1)
})
