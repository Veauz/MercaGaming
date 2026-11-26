export default function Navbar({ account, cartCount, favoriteCount, busy, open, logout }) {
  return (
    <nav className="navbar navbar-dark bg-dark px-3 py-2 gap-2" aria-label="Tienda">
      <button className="btn navbar-brand m-0" onClick={() => open('catalog')}>🎮 MercaGaming</button>
      <div className="d-flex align-items-center flex-wrap gap-2">
        <button className="btn btn-outline-light btn-sm" onClick={() => open('favorites')}>
          Favoritos ({favoriteCount})
        </button>
        <button className="btn btn-outline-light btn-sm" onClick={() => open('cart')}>
          Carrito ({cartCount})
        </button>
        {account ? (
          <>
            <button className="btn btn-outline-light btn-sm" onClick={() => open('account')}>Mi cuenta</button>
            <button className="btn btn-outline-light btn-sm" onClick={logout} disabled={busy}>Cerrar sesión</button>
          </>
        ) : (
          <button className="btn btn-light btn-sm" onClick={() => open('auth')}>Iniciar sesión</button>
        )}
      </div>
    </nav>
  )
}
