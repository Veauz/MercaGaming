import { FaHeart, FaShoppingCart } from 'react-icons/fa'

export default function GameCard({ game, addCart, addFavorite, favorites, setSelectedGame, money, busy }) {
  const favorite = favorites.includes(game.id)
  return (
    <div className="col-md-6 col-xl-4 mb-4 game-card-animation">
      <article className="card h-100 shadow">
        <img src={game.imagen} className="card-img-top" alt={game.nombre} loading="lazy"
          onError={(event) => { event.currentTarget.hidden = true }} />
        <div className="card-body d-flex flex-column">
          <h2 className="card-title h5">{game.nombre}</h2>
          <p className="card-text">Género: {game.genero}</p>
          <div className="game-tags mb-3">
            {game.etiquetas?.map((tag) => <span key={tag} className="game-tag">{tag}</span>)}
          </div>
          <p className="fw-bold">{money(game.precio)}</p>
          <div className="mt-auto d-flex flex-wrap gap-2">
            <button className="btn btn-primary" onClick={() => setSelectedGame(game)}>Ver detalle</button>
            <button className="btn btn-success" disabled={busy} onClick={() => addCart(game)}>
              <FaShoppingCart aria-hidden="true" /> Agregar al carrito
            </button>
            <button className={`btn ${favorite ? 'btn-danger' : 'btn-outline-danger'}`} disabled={busy}
              aria-label={`Favorito: ${game.nombre}`} aria-pressed={favorite} onClick={() => addFavorite(game)}>
              <FaHeart aria-hidden="true" />
            </button>
          </div>
        </div>
      </article>
    </div>
  )
}
