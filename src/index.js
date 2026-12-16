const path = require('path')
const express = require('express')
const expressLayouts = require('express-ejs-layouts')
const helmet = require('helmet')
const cors = require('cors')
const cookieParser = require('cookie-parser')
const rateLimit = require('express-rate-limit')
const config = require('./config')
const db = require('./db')
const pairingRoutes = require('./routes/pairing')
const meRoutes = require('./routes/me')
const favoritesSyncRoutes = require('./routes/favoritesSync')
const historySyncRoutes = require('./routes/historySync')
const entityCacheRoutes = require('./routes/entityCache')
const shareRoutes = require('./routes/share')
const overlayRoutes = require('./routes/overlay')
const ranksSyncRoutes = require('./routes/ranksSync')
const ownerApiRoutes = require('./routes/ownerApi')
const legalRoutes = require('./routes/legal')
const authRoutes = require('./routes/auth')
const dashboardRoutes = require('./routes/dashboard')
const adminRoutes = require('./routes/admin')
const discordOauthRoutes = require('./routes/discordOauth')
const twitchOauthRoutes = require('./routes/twitchOauth')
const discordStatusRoutes = require('./routes/discordStatus')
const settingsDiscordRoutes = require('./routes/settingsDiscord')
const desktopRoutes = require('./routes/desktop')
const communityBoosterRoutes = require('./routes/communityBooster')
const zitadelAuthRoutes = require('./routes/zitadelAuth')
const currentUser = require('./middleware/currentUser')
const asyncHandler = require('./utils/asyncHandler')
const requireDeviceToken = require('./middleware/requireDeviceToken')
const discordBotGateway = require('./discord/discordBotGateway')
const { createAvatarRelay } = require('./services/avatarRelay')
const avatarRelay = createAvatarRelay({ authorize: async tokenHash => {
  const device = await db.Device.findOne({ where: { tokenHash, status: 'paired' } })
  if (!device || !await db.User.findByPk(device.userId)) return null
  return { id: device.id, userId: device.userId, name: device.name }
} })

const app = express()

// Must be set before express-rate-limit below, otherwise req.ip is the reverse proxy's
// address for every request and everyone shares one rate-limit bucket.
app.set('trust proxy', config.trustProxy)

app.use(helmet({
  // The hero banner/logo are same-origin static files, but keep this permissive enough
  // for inline <style> in views/layout.ejs — tighten once real user input touches pages.
  contentSecurityPolicy: false,
}))
app.use(cors())
app.use(cookieParser())
app.use(rateLimit({ windowMs: 60000, limit: 120 }))
// A paired app may send its whole favourites or world history at once; everyone else keeps the
// 100 KB default. The device token is checked before the big body is read.
app.use(['/api/favorites/sync', '/api/history/worlds/sync'], asyncHandler(requireDeviceToken), express.json({ limit: '10mb' }))
app.use(express.json())
app.use(express.urlencoded({ extended: true }))

app.set('view engine', 'ejs')
app.set('views', path.join(__dirname, '..', 'views'))
app.use(expressLayouts)
app.set('layout', 'layout')

app.use(express.static(path.join(__dirname, '..', 'public')))

app.get('/healthz', (req, res) => res.json({ ok: true }))

app.use(asyncHandler(currentUser))

// "Updated 3 days ago (1 Dec 2026)" for the download cards.
function releaseAge (iso) {
  const t = Date.parse(iso || '')
  if (!Number.isFinite(t)) return ''
  const hours = Math.floor((Date.now() - t) / 3600000)
  const days = Math.floor(hours / 24)
  const ago = hours < 1 ? 'just now' : hours < 24 ? `${hours} hour${hours === 1 ? '' : 's'} ago` : days === 1 ? 'yesterday' : days < 30 ? `${days} days ago` : days < 365 ? `${Math.floor(days / 30)} month${days < 60 ? '' : 's'} ago` : `${Math.floor(days / 365)} year${days < 730 ? '' : 's'} ago`
  return `${ago} (${new Date(t).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' })})`
}
app.get('/', asyncHandler(async (req, res) => {
  // Never let GitHub being slow or down break the homepage: fall back to the plain link.
  let channels = null
  try { channels = await Promise.race([desktopRoutes.releaseChannels(), new Promise((resolve, reject) => setTimeout(() => reject(new Error('timeout')), 4000))]) } catch (_) {}
  res.render('home', { title: 'KitsuNexus - Your VRChat Companion', channels, releaseAge })
}))

app.use(authRoutes)
app.use(zitadelAuthRoutes)
app.use(dashboardRoutes)
app.use(adminRoutes)
app.use(settingsDiscordRoutes)
app.use(desktopRoutes)
app.use(communityBoosterRoutes)
app.use(discordOauthRoutes)
app.use(twitchOauthRoutes)
app.use(discordStatusRoutes)
app.use(pairingRoutes)
app.use(require('./routes/avatarRelay').routes(avatarRelay))
app.use(meRoutes)
app.use(favoritesSyncRoutes)
app.use(historySyncRoutes)
app.use(entityCacheRoutes)
app.use(shareRoutes)
app.use(overlayRoutes)
app.use(ranksSyncRoutes)
app.use(ownerApiRoutes)
app.use(legalRoutes)

app.use((req, res) => res.status(404).render('404', { title: 'Not found — KitsuNexus' }))

// Client aborts / bad JSON answered quietly; real errors logged, never leaked (middleware/errorHandler.js).
app.use(require('./middleware/errorHandler'))

db.init()
  .then(() => {
    const server = app.listen(config.port, () => {
      console.log(`KitsuNexus server listening on ${config.siteUrl} (port ${config.port})`)
    })
    avatarRelay.attach(server)
    // Non-blocking and optional: the rest of this server (accounts, Favorites sync) has to
    // keep working with no Discord app configured at all, or if the bot token is bad/Discord
    // is briefly unreachable — a login retry shouldn't take the whole site down with it.
    if (config.discordBotToken) {
      discordBotGateway.startWithRetry()
    } else {
      console.log('[discord] DISCORD_BOT_TOKEN not set — Discord bot disabled (website + Favorites sync still work).')
    }
  })
  .catch(err => { console.error('Database init failed:', err); process.exit(1) })
