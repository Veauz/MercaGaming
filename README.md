# MercaGaming

Tienda de videojuegos con frontend React, API Node.js y cuentas persistentes.

## Desarrollo

1. Usa Node.js 24 y ejecuta `npm ci`.
2. Ejecuta `npm run dev` y abre la dirección que imprime Vite.
3. Selecciona **Iniciar sesión** y luego **Crear cuenta**. Desde **Mi cuenta** puedes editar tu nombre y dirección y ver tus pedidos.

Vite atiende el frontend y la API en el mismo puerto. El catálogo se puede consultar sin sesión. Los demás datos se guardan por cuenta y reaparecen al iniciar sesión en el mismo servidor. La sesión usa una cookie HTTP-only y caduca a los 14 días.

## Ejecutar la versión compilada

Ejecuta `npm run build` y luego `npm start`. El servidor escucha en `http://127.0.0.1:3000` por defecto. Puedes configurarlo con `HOST` y `PORT`. Para publicar detrás de un proxy HTTPS, usa `MERCAGAMING_SECURE_COOKIE=1` y conserva el encabezado original `Host` en el proxy.

La API guarda los datos en `.data/accounts.json`. Usa una sola instancia del servidor por archivo de datos. Puedes indicar otra ruta persistente con `MERCAGAMING_DATA` al ejecutar `npm start`. Conserva una copia de ese archivo si migras la instalación. El archivo `db.json` conserva los datos de demostración anteriores. Las cuentas nuevas se registran con su propio correo y contraseña.

El checkout registra pedidos y calcula precios en el servidor. No incluye una pasarela de pago.

## Comprobaciones

```sh
npm run lint
npm run build
npm test
```
