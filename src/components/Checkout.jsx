import { CustomerFields } from './Account'

export default function Checkout({ cart, profile, busy, confirm, back, money }) {
  const total = cart.reduce((sum, game) => sum + game.precio, 0)

  return (
    <section className="card p-4 mx-auto store-panel">
      <h1 className="h3">Finalizar compra</h1>
      <ul>
        {cart.map((game) => <li key={game.id}>{game.nombre} · {money(game.precio)}</li>)}
      </ul>
      <p className="fw-bold">Total: {money(total)}</p>
      <form className="d-grid gap-3" onSubmit={confirm}>
        <CustomerFields profile={profile} requireAddress />
        <button className="btn btn-success" disabled={busy || !cart.length}>Confirmar pedido</button>
        <button className="btn btn-outline-secondary" type="button" onClick={back} disabled={busy}>
          Volver al carrito
        </button>
      </form>
    </section>
  )
}
