export async function request(path, { method = 'GET', body } = {}) {
  const response = await fetch(`/api/${path}`, {
    method,
    headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  })
  const result = await response.json().catch(() => null)
  if (!response.ok) {
    throw Object.assign(new Error(result?.error ?? 'La tienda no pudo conectarse con la API.'), {
      status: response.status,
    })
  }
  return result
}
