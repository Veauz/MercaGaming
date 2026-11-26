export default function GameDetail({ game, addCart, closeDetail, money, busy }) {
  return (
    <section className="store-detail rounded p-4 p-md-5 text-white"
      style={{ backgroundImage: `linear-gradient(rgba(0,0,0,.76), rgba(0,0,0,.84)), url("${game.fondo}")` }}>
      <div className="row align-items-center g-4">
        <div className="col-md-5 text-center">
          <img src={game.imagen} alt={game.nombre} className="img-fluid rounded portada"
            onError={(event) => { event.currentTarget.hidden = true }} />
        </div>
        <div className="col-md-7">
          <h1>{game.nombre}</h1>
          <p>{game.genero} · {money(game.precio)}</p>
          {game.descripcion && <p>{game.descripcion}</p>}
          <div className="d-flex flex-wrap gap-2">
            <button className="btn btn-success" disabled={busy} onClick={() => addCart(game)}>Agregar al carrito</button>
            <button className="btn btn-light" onClick={closeDetail}>Volver</button>
          </div>
        </div>
      </div>
    </section>
  )
}
