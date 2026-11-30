# Qik Accounts & Ledger

Prueba técnica full-stack para Qik Banco Digital. Permite iniciar sesión, abrir cuentas en DOP o USD, registrar créditos y débitos, y consultar saldos e historial.

- [Backend](backend/): API GraphQL con NestJS, PostgreSQL y Redis.
- [Frontend](frontend/): aplicación React Native con Expo para Android, iOS y web.

## Ejecutar la demo

Necesitas **Node.js 26**, **npm 11** y **Docker con Compose**. Desde la raíz, después de clonar:

```bash
npm --prefix backend ci
npm --prefix frontend ci
docker compose --env-file .env.example pull postgres redis
```

### Web (recomendado)

```bash
npm run demo -- --web
```

Abre **http://localhost:8081**. No necesitas una cuenta de Expo.

### iPhone con Expo Go

1. Conecta el iPhone al mismo router que la computadora e instala Expo Go.
2. Inicia sesión con la misma cuenta de Expo en el iPhone y en la computadora:

   ```bash
   npm --prefix frontend exec -- expo login
   npm run demo -- --mobile
   ```

3. Escanea el QR de la terminal con la cámara del iPhone.

## Qué probar

1. Abre **Iniciar sesión** e inicia sesión con `DEMO_USER_EMAIL` y `DEMO_USER_PASSWORD` del `.env` de la raíz. El script crea ese archivo si no existe. Estas credenciales no son las de Expo.
2. Crea una cuenta DOP, registra un crédito de **100.00** y un débito de **25.00**. El saldo debe ser **75.00**.
3. En **Ver movimientos**, filtra por **Débitos**. Si intentas debitar más de **75.00**, el saldo debe quedar igual.

Detén la demo con `Ctrl+C` antes de cambiar de modo. Para ver la configuración, las pruebas y los detalles de la API, consulta la [guía de la demo](docs/demo.md).
