import { useEffect, useRef, useState } from 'react'
import Navbar from './components/Navbar'
import SearchBar from './components/SearchBar'
import FilterBar from './components/FilterBar'
import GameList from './components/GameList'
import GameDetail from './components/GameDetail'
import Checkout from './components/Checkout'
import { AccountPanel, AuthForm } from './components/Account'
import { request } from './services/api'

const formatPrice = new Intl.NumberFormat('es-CL', { style: 'currency', currency: 'CLP' })
const money = (amount) => formatPrice.format(amount)
const normalize = (value) => value.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase().trim()

export default function App() {
  const [games, setGames] = useState([])
  const [account, setAccount] = useState(null)
  const [loading, setLoading] = useState(true)
  const [loadFailed, setLoadFailed] = useState(false)
  const [loadVersion, setLoadVersion] = useState(0)
  const [view, setView] = useState('catalog')
  const [register, setRegister] = useState(false)
  const [pendingAction, setPendingAction] = useState(null)
  const [selectedGame, setSelectedGame] = useState(null)
  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState('Todos')
  const [busy, setBusy] = useState(false)
  const running = useRef(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  useEffect(() => {
    let active = true
    Promise.all([request('games'), request('session')])
      .then(([catalog, session]) => {
        if (!active) return
        setGames(catalog)
        setAccount(session)
      })
      .catch((err) => {
        if (!active) return
        setLoadFailed(true)
        setError(err.message)
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => { active = false }
  }, [loadVersion])

  const favorites = account?.favorites ?? []
  const cart = (account?.cart ?? []).map((id) => games.find((game) => game.id === id)).filter(Boolean)
  const tags = [...new Set(games.flatMap((game) => game.etiquetas ?? []))].sort((a, b) => a.localeCompare(b, 'es'))
  const results = view === 'favorites'
    ? games.filter((game) => favorites.includes(game.id))
    : games.filter((game) =>
        normalize(game.nombre).includes(normalize(search)) &&
        (filter === 'Todos' || game.etiquetas?.includes(filter)),
      )

  function open(next) {
    if (running.current || loading || loadFailed) return
    setSelectedGame(null)
    setPendingAction(null)
    setError('')
    setNotice('')
    if (!account && ['cart', 'favorites', 'account'].includes(next)) {
      setPendingAction({ view: next })
      setView('auth')
      return
    }
    setView(next)
  }

  async function run(action) {
    if (running.current) return
    running.current = true
    setBusy(true)
    setError('')
    setNotice('')
    try {
      await action()
    } catch (err) {
      if (err.status === 401 && account) {
        setAccount(null)
        setSelectedGame(null)
        setView('auth')
      }
      setError(err.message)
    } finally {
      running.current = false
      setBusy(false)
    }
  }

  function changeGame(list, gameId, selected) {
    if (!account) {
      open('auth')
      setPendingAction({ list, gameId })
      return
    }
    run(async () => {
      setAccount(await request(list, { method: 'PUT', body: { gameId, selected } }))
      if (list === 'cart' && selected) {
        setSelectedGame(null)
        setNotice('Juego agregado al carrito.')
      }
    })
  }

  function authenticate(event) {
    event.preventDefault()
    const body = Object.fromEntries(new FormData(event.currentTarget))
    run(async () => {
      const session = await request(register ? 'register' : 'login', { method: 'POST', body })
      setAccount(session)
      setView(pendingAction?.view ?? 'catalog')
      setPendingAction(null)
      if (pendingAction?.list) {
        const { list, gameId } = pendingAction
        setAccount(await request(list, { method: 'PUT', body: { gameId, selected: true } }))
        if (list === 'cart') setNotice('Juego agregado al carrito.')
      }
    })
  }

  function saveProfile(event) {
    event.preventDefault()
    const body = Object.fromEntries(new FormData(event.currentTarget))
    run(async () => {
      setAccount(await request('profile', { method: 'PUT', body }))
      setNotice('Perfil guardado.')
    })
  }

  function placeOrder(event) {
    event.preventDefault()
    const body = Object.fromEntries(new FormData(event.currentTarget))
    run(async () => {
      const updated = await request('orders', { method: 'POST', body: { ...body, cart: cart.map(({ id }) => id) } })
      setAccount(updated)
      setView('account')
      setNotice('Pedido registrado. Puedes verlo en tu historial de compras.')
    })
  }

  function logout() {
    run(async () => {
      await request('logout', { method: 'POST', body: {} })
      setAccount(null)
      setSelectedGame(null)
      setPendingAction(null)
      setRegister(false)
      setView('catalog')
    })
  }

  return (
    <>
      <Navbar account={account} cartCount={cart.length} favoriteCount={favorites.length}
        busy={busy || loading} open={open} logout={logout} />
      <main className="container my-4" aria-busy={busy || loading}>
        {error && <div className="alert alert-danger" role="alert">{error}</div>}
        {notice && <div className="alert alert-success" role="status">{notice}</div>}
        {loading && <p role="status">Cargando tienda…</p>}
        {loadFailed && (
          <button className="btn btn-primary" onClick={() => {
            setLoadFailed(false)
            setLoading(true)
            setError('')
            setLoadVersion((version) => version + 1)
          }}>Reintentar</button>
        )}

        {!loading && !loadFailed && (
          <>
            {view === 'auth' && <AuthForm register={register} busy={busy} submit={authenticate}
              toggle={() => { setRegister(!register); setError('') }} close={() => open('catalog')} />}

            {view === 'account' && account && <AccountPanel account={account} busy={busy} save={saveProfile} money={money} />}

            {view === 'checkout' && account && <Checkout cart={cart} profile={account.profile}
              busy={busy} confirm={placeOrder} back={() => open('cart')} money={money} />}

            {view === 'cart' && account && (
              <section className="card p-4 mx-auto store-panel">
                <h1 className="h3">Carrito</h1>
                {cart.length === 0 ? <p>Tu carrito está vacío.</p> : (
                  <>
                    <ul className="list-group list-group-flush mb-3">
                      {cart.map((game) => (
                        <li className="list-group-item px-0 d-flex align-items-center justify-content-between gap-2" key={game.id}>
                          <span>{game.nombre} · {money(game.precio)}</span>
                          <button className="btn btn-outline-danger btn-sm" disabled={busy}
                            onClick={() => changeGame('cart', game.id, false)}>Eliminar</button>
                        </li>
                      ))}
                    </ul>
                    <p className="fw-bold">Total: {money(cart.reduce((sum, game) => sum + game.precio, 0))}</p>
                    <button className="btn btn-success" disabled={busy} onClick={() => open('checkout')}>
                      Finalizar compra
                    </button>
                  </>
                )}
              </section>
            )}

            {['catalog', 'favorites'].includes(view) && (
              selectedGame ? (
                <GameDetail game={selectedGame} addCart={(game) => changeGame('cart', game.id, true)}
                  closeDetail={() => setSelectedGame(null)} money={money} busy={busy} />
              ) : (
                <>
                  <h1 className="mb-3">{view === 'catalog' ? 'Catálogo' : 'Favoritos'}</h1>
                  {view === 'catalog' && (
                    <div className="row">
                      <div className="col-md-8"><SearchBar search={search} setSearch={setSearch} /></div>
                      <div className="col-md-4"><FilterBar etiquetas={tags} filtro={filter} setFiltro={setFilter} /></div>
                    </div>
                  )}
                  {results.length ? <GameList games={results} favorites={favorites}
                    addFavorite={(game) => changeGame('favorites', game.id, !favorites.includes(game.id))}
                    addCart={(game) => changeGame('cart', game.id, true)} setSelectedGame={setSelectedGame}
                    money={money} busy={busy} /> :
                    <p>{view === 'favorites' ? 'Aún no tienes favoritos.' : 'No encontramos juegos con esos filtros.'}</p>}
                </>
              )
            )}
          </>
        )}
      </main>
    </>
  )
}
