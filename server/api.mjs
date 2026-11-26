import { createHash, randomBytes, randomUUID, scrypt, timingSafeEqual } from 'node:crypto'
import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { dirname } from 'node:path'
import { promisify } from 'node:util'
import { getGames } from '../src/services/gameService.js'

const deriveKey = promisify(scrypt)
const sessionSeconds = 60 * 60 * 24 * 14
const hashToken = (token) => createHash('sha256').update(token).digest('hex')
const publicProfile = ({ name, email, address }) => ({ name, email, address })

function fail(status, message) {
  throw Object.assign(new Error(message), { status })
}

function field(value, label, max, optional = false) {
  if (optional && value == null) return ''
  if (typeof value !== 'string' || (!optional && !value.trim()) || value.trim().length > max) {
    fail(400, `Revisa el campo ${label}.`)
  }
  return value.trim()
}

function credentials(body) {
  const email = field(body.email, 'correo', 254).toLowerCase()
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) fail(400, 'Ingresa un correo válido.')
  if (typeof body.password !== 'string' || body.password.length < 8 || body.password.length > 128) {
    fail(400, 'La contraseña debe tener entre 8 y 128 caracteres.')
  }
  return { email, password: body.password }
}

async function readJson(req) {
  if (req.headers['content-type']?.split(';')[0] !== 'application/json') {
    fail(415, 'Se esperaba una solicitud JSON.')
  }

  const chunks = []
  let bytes = 0
  for await (const chunk of req.iterator({ destroyOnReturn: false })) {
    bytes += chunk.length
    if (bytes > 16384) {
      req.resume()
      fail(413, 'La solicitud es demasiado grande.')
    }
    chunks.push(chunk)
  }
  try {
    const data = JSON.parse(Buffer.concat(chunks).toString('utf8'))
    if (!data || typeof data !== 'object' || Array.isArray(data)) throw new Error()
    return data
  } catch {
    fail(400, 'La solicitud contiene datos inválidos.')
  }
}

function readData(file) {
  try {
    return JSON.parse(readFileSync(file, 'utf8'))
  } catch (error) {
    if (error.code !== 'ENOENT') throw error
    return { accounts: [], sessions: {} }
  }
}

export function createApi(file) {
  const catalog = getGames()
  const attempts = new Map()

  function writeData(data) {
    mkdirSync(dirname(file), { recursive: true })
    const temporaryFile = `${file}.tmp`
    writeFileSync(temporaryFile, JSON.stringify(data, null, 2), { mode: 0o600 })
    renameSync(temporaryFile, file)
  }

  function createSession(req, res, data, account) {
    const token = randomBytes(32).toString('hex')
    const now = Date.now()
    for (const [key, session] of Object.entries(data.sessions)) {
      if (session.expires <= now) delete data.sessions[key]
    }
    delete data.sessions[sessionKey(req)]
    data.sessions[hashToken(token)] = { accountId: account.id, expires: now + sessionSeconds * 1000 }
    writeData(data)
    setCookie(req, res, token, sessionSeconds)
  }

  function setCookie(req, res, token, maxAge) {
    const secure = req.socket.encrypted || process.env.MERCAGAMING_SECURE_COOKIE === '1'
    res.setHeader('Set-Cookie', `merca_session=${token}; Path=/api; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${secure ? '; Secure' : ''}`)
  }

  function sessionKey(req) {
    const token = /(?:^|;\s*)merca_session=([a-f0-9]{64})(?:;|$)/.exec(req.headers.cookie ?? '')?.[1]
    return token ? hashToken(token) : ''
  }

  function limitAuthentication(req) {
    const now = Date.now()
    for (const [key, attempt] of attempts) {
      if (attempt.expires <= now) attempts.delete(key)
    }
    const key = req.socket.remoteAddress
    const attempt = attempts.get(key) ?? { count: 0, expires: now + 10 * 60 * 1000 }
    if (attempt.count >= 20) fail(429, 'Demasiados intentos. Vuelve a intentarlo en unos minutos.')
    attempt.count++
    attempts.set(key, attempt)
  }

  function accountState(account) {
    return {
      profile: publicProfile(account),
      favorites: account.favorites,
      cart: account.cart,
      orders: account.orders,
    }
  }

  return async function api(req, res, next) {
    const route = (req.url ?? '').split('?')[0]
    if (!route.startsWith('/api/') && route !== '/api') return next()

    const send = (status, payload) => {
      res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' })
      res.end(JSON.stringify(payload))
    }

    try {
      const method = req.method
      if (method !== 'GET' && req.headers.origin) {
        const origin = URL.parse(req.headers.origin)
        if (origin?.host !== req.headers.host || !['http:', 'https:'].includes(origin?.protocol)) {
          fail(403, 'Origen no permitido.')
        }
      }
      if (method === 'GET' && route === '/api/games') return send(200, await catalog)

      if (method === 'POST' && ['/api/register', '/api/login'].includes(route)) {
        limitAuthentication(req)
        const body = await readJson(req)
        const { email, password } = credentials(body)

        if (route === '/api/register') {
          const name = field(body.name, 'nombre', 120)
          const salt = randomBytes(16).toString('hex')
          const key = await deriveKey(password, salt, 64)
          const data = readData(file)
          if (data.accounts.some((account) => account.email === email)) fail(409, 'Ya existe una cuenta con ese correo.')
          const account = {
            id: randomUUID(), name, email, address: '', salt, passwordHash: key.toString('hex'),
            favorites: [], cart: [], orders: [],
          }
          data.accounts.push(account)
          createSession(req, res, data, account)
          return send(201, accountState(account))
        }

        const candidate = readData(file).accounts.find((account) => account.email === email)
        const key = await deriveKey(password, candidate?.salt ?? '0'.repeat(32), 64)
        if (!candidate || !timingSafeEqual(key, Buffer.from(candidate.passwordHash, 'hex'))) {
          fail(401, 'El correo o la contraseña son incorrectos.')
        }
        const data = readData(file)
        const account = data.accounts.find(({ id }) => id === candidate.id)
        createSession(req, res, data, account)
        return send(200, accountState(account))
      }

      if (method === 'POST' && route === '/api/logout') {
        // Require JSON on cookie-authenticated writes, including requests without Origin.
        await readJson(req)
        const data = readData(file)
        const key = sessionKey(req)
        if (data.sessions[key]) {
          delete data.sessions[key]
          writeData(data)
        }
        setCookie(req, res, '', 0)
        return send(200, {})
      }

      const body = method === 'GET' ? null : await readJson(req)
      const games = await catalog
      // Read, update and commit synchronously after all asynchronous work.
      const data = readData(file)
      const session = data.sessions[sessionKey(req)]
      const account = session?.expires > Date.now() && data.accounts.find(({ id }) => id === session.accountId)

      if (method === 'GET' && route === '/api/session') {
        return send(200, account ? accountState(account) : null)
      }
      if (!account) fail(401, 'Inicia sesión para continuar.')

      if (method === 'PUT' && route === '/api/profile') {
        account.name = field(body.name, 'nombre', 120)
        account.address = field(body.address, 'dirección', 240, true)
      } else if (method === 'PUT' && ['/api/cart', '/api/favorites'].includes(route)) {
        const game = games.find(({ id }) => id === body.gameId)
        if (!game || typeof body.selected !== 'boolean') fail(400, 'El juego o la acción no son válidos.')
        const list = route === '/api/cart' ? 'cart' : 'favorites'
        account[list] = account[list].filter((id) => id !== game.id)
        if (body.selected) account[list].push(game.id)
      } else if (method === 'POST' && route === '/api/orders') {
        if (!account.cart.length) fail(409, 'Tu carrito está vacío.')
        const expectedCart = body.cart
        if (!Array.isArray(expectedCart) || expectedCart.length !== account.cart.length ||
            !account.cart.every((id) => expectedCart.includes(id))) {
          fail(409, 'El carrito cambió. Actualiza la página y revisa tu pedido.')
        }
        account.name = field(body.name, 'nombre', 120)
        account.address = field(body.address, 'dirección', 240)
        const items = account.cart.map((id) => {
          const game = games.find((game) => game.id === id)
          if (!game) fail(409, 'Uno de los juegos ya no está disponible.')
          return { id, nombre: game.nombre, precio: game.precio }
        })
        account.orders.unshift({
          id: randomUUID(), date: new Date().toISOString(), customer: publicProfile(account),
          items, total: items.reduce((total, game) => total + game.precio, 0),
        })
        account.cart = []
      } else {
        fail(404, 'Ruta no disponible.')
      }

      writeData(data)
      return send(method === 'POST' ? 201 : 200, accountState(account))
    } catch (error) {
      if (!error.status) console.error(error)
      return send(error.status ?? 500, error.status ? { error: error.message } : { error: 'La API no pudo completar la solicitud.' })
    }
  }
}
