import assert from 'node:assert/strict'
import { mkdtemp, rm } from 'node:fs/promises'
import { createServer } from 'node:http'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { createApi } from './api.mjs'

test('accounts retain isolated profile, cart, favorites and orders across sessions and restarts', async (t) => {
  const folder = await mkdtemp(join(tmpdir(), 'mercagaming-'))
  const file = join(folder, 'accounts.json')
  let server
  let base
  let cookie = ''

  function stop() {
    return new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()))
  }

  async function start() {
    const api = createApi(file)
    server = createServer((req, res) => api(req, res, () => res.writeHead(404).end()))
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
    base = `http://127.0.0.1:${server.address().port}/api`
  }

  t.after(async () => {
    if (server?.listening) await stop()
    await rm(folder, { recursive: true, force: true })
  })

  async function send(route, method = 'GET', body, headers = {}) {
    const response = await fetch(`${base}/${route}`, {
      method,
      headers: { Cookie: cookie, 'Content-Type': 'application/json', ...headers },
      body: JSON.stringify(body),
    })
    const setCookie = response.headers.get('set-cookie')
    if (setCookie) {
      assert.match(setCookie, /HttpOnly; SameSite=Lax/)
      cookie = setCookie.split(';')[0]
    }
    return { status: response.status, data: await response.json() }
  }

  const first = { name: 'Primera Cuenta', email: 'primera@example.test', password: 'first-password' }
  const second = { name: 'Segunda Cuenta', email: 'segunda@example.test', password: 'second-password' }
  await start()
  const { data: games } = await send('games')
  const [game] = games
  assert.equal((await send('session')).data, null)
  assert.equal((await send('cart', 'PUT', { gameId: game.id, selected: true })).status, 401)
  assert.equal((await send('register', 'POST', first)).status, 201)
  assert.equal((await send('register', 'POST', first)).status, 409)
  assert.equal((await send('profile', 'PUT', { name: first.name, address: 'Calle Uno' })).status, 200)
  await send('favorites', 'PUT', { gameId: game.id, selected: true })
  await send('cart', 'PUT', { gameId: game.id, selected: true })
  assert.equal((await send('cart', 'PUT', { gameId: game.id, selected: false }, { Origin: 'https://another.example' })).status, 403)
  assert.deepEqual((await send('session')).data.cart, [game.id])

  const firstCookie = cookie
  await send('logout', 'POST', {})
  assert.equal((await send('session', 'GET', undefined, { Cookie: firstCookie })).data, null)
  assert.equal((await send('login', 'POST', { ...first, password: 'wrong-password' })).status, 401)
  assert.deepEqual((await send('register', 'POST', second)).data.favorites, [])
  assert.deepEqual((await send('session')).data.cart, [])
  assert.equal((await send('orders', 'POST', { ...second, cart: [], address: 'Calle Dos' })).status, 409)
  await send('logout', 'POST', {})

  const { data: restored } = await send('login', 'POST', first)
  assert.deepEqual(restored.cart, [game.id])
  assert.deepEqual(restored.favorites, [game.id])
  assert.equal(restored.profile.address, 'Calle Uno')
  assert.equal(restored.profile.passwordHash, undefined)

  await stop()
  await start()
  assert.deepEqual((await send('session')).data.cart, [game.id])
  const order = { name: first.name, address: 'Calle Uno', cart: [game.id], total: 0 }
  assert.equal((await send('orders', 'POST', { ...order, address: ' ' })).status, 400)
  assert.equal((await send('orders', 'POST', { ...order, cart: [] })).status, 409)
  const results = await Promise.all([send('orders', 'POST', order), send('orders', 'POST', order)])
  assert.deepEqual(results.map(({ status }) => status).sort(), [201, 409])
  const { data: afterOrder } = await send('session')
  assert.deepEqual(afterOrder.cart, [])
  assert.equal(afterOrder.orders.length, 1)
  assert.equal(afterOrder.orders[0].total, game.precio)
  await send('cart', 'PUT', { gameId: game.id, selected: true })
  assert.deepEqual((await send('cart', 'PUT', { gameId: game.id, selected: false })).data.cart, [])
  await send('logout', 'POST', {})
  assert.deepEqual((await send('login', 'POST', second)).data.orders, [])
})
