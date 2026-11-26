export function AuthForm({ register, busy, submit, toggle, close }) {
  return (
    <section className="card p-4 mx-auto store-panel" aria-labelledby="auth-title">
      <h1 id="auth-title" className="h3">{register ? 'Crear cuenta' : 'Iniciar sesión'}</h1>
      <form onSubmit={submit} className="d-grid gap-3">
        {register && (
          <label>Nombre completo
            <input className="form-control" name="name" autoComplete="name" required maxLength={120} />
          </label>
        )}
        <label>Correo electrónico
          <input className="form-control" name="email" type="email" autoComplete="username" required maxLength={254} />
        </label>
        <label>Contraseña
          <input className="form-control" name="password" type="password" required minLength={8}
            maxLength={128} autoComplete={register ? 'new-password' : 'current-password'} />
        </label>
        <button className="btn btn-primary" disabled={busy}>{register ? 'Registrarme' : 'Entrar'}</button>
      </form>
      <div className="d-flex flex-wrap gap-2 mt-3">
        <button className="btn btn-outline-secondary" disabled={busy} onClick={toggle}>
          {register ? 'Ya tengo una cuenta' : 'Crear cuenta'}
        </button>
        <button className="btn btn-outline-secondary" disabled={busy} onClick={close}>Volver</button>
      </div>
    </section>
  )
}

export function CustomerFields({ profile, requireAddress = false }) {
  return (
    <>
      <label>Nombre completo
        <input className="form-control" name="name" autoComplete="name" required maxLength={120}
          defaultValue={profile.name} />
      </label>
      <label>Correo electrónico
        <input className="form-control" type="email" value={profile.email} readOnly />
      </label>
      <label>Dirección
        <input className="form-control" name="address" autoComplete="street-address"
          required={requireAddress} maxLength={240} defaultValue={profile.address} />
      </label>
    </>
  )
}

export function AccountPanel({ account, busy, save, money }) {
  return (
    <section className="card p-4 mx-auto store-panel">
      <h1 className="h3">Mi cuenta</h1>
      <form className="d-grid gap-3" onSubmit={save}>
        <CustomerFields profile={account.profile} />
        <button className="btn btn-primary" disabled={busy}>Guardar perfil</button>
      </form>
      <hr />
      <h2 className="h5">Historial de compras</h2>
      {account.orders.length === 0 ? <p className="mb-0">Aún no tienes compras.</p> : (
        <ul className="list-group list-group-flush">
          {account.orders.map((order) => (
            <li className="list-group-item px-0" key={order.id}>
              <strong>{money(order.total)}</strong> · {new Date(order.date).toLocaleDateString('es-CL')}
              <div>{order.items.map((game) => game.nombre).join(', ')}</div>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
