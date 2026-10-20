# Asisco Pay

Monorepositorio del proyecto **Asisco Pay**, compuesto por el frontend y el microservicio de donaciones.

## Estructura

```
client-app/     Frontend con React + Vite
ms-donations/   Microservicio de donaciones (Node.js + TypeScript + Prisma 7 + PostgreSQL)
```

## Requisitos

- [Node.js](https://nodejs.org/) 22 LTS o superior
- npm (incluido con Node.js)
- PostgreSQL local o una base de datos en la nube

## Frontend (`client-app`)

```bash
cd client-app
npm install
npm run dev
```

La aplicación queda disponible en <http://localhost:5173>.

## Microservicio (`ms-donations`)

1. Instala las dependencias:

   ```bash
   cd ms-donations
   npm install
   ```

2. Crea tu archivo de variables de entorno a partir del ejemplo:

   ```bash
   # Windows (PowerShell)
   Copy-Item .env.example .env

   # macOS / Linux
   cp .env.example .env
   ```

3. Completa `DATABASE_URL` en `.env`, por ejemplo:

   ```env
   DATABASE_URL="postgresql://usuario:contraseña@localhost:5432/asisco_pay?schema=public"
   ```

4. Genera el cliente de Prisma y aplica las migraciones:

   ```bash
   npx prisma generate
   npx prisma migrate dev --name init
   ```

   El cliente generado queda en `ms-donations/generated/prisma` y no se versiona.

### Comandos útiles de Prisma

```bash
npx prisma migrate dev --name nombre_migracion   # crear y aplicar una migración
npx prisma studio                                # explorar la base de datos
npx prisma generate                              # regenerar el cliente
```

El esquema de la base de datos está en `ms-donations/prisma/schema.prisma`.

Para ejecutar archivos TypeScript del microservicio:

```bash
npx tsx archivo.ts
```

## Variables de entorno

- Los archivos `.env` **no** se versionan.
- `.env.example` **sí** se versiona y sirve como plantilla; no debe contener credenciales reales.

## Archivos que no se versionan

El `.gitignore` de la raíz excluye, entre otros:

- `node_modules/`
- `.env`
- `**/generated/prisma/` (cliente generado por Prisma)
- Carpetas de skills de asistentes de IA creadas por Prisma: `.agents/skills/`, `.claude/skills/`, `.windsurf/skills/` y `skills-lock.json`. Cada desarrollador las genera localmente, por lo que no deben subirse al repositorio.

Los archivos `package-lock.json` **sí** se versionan para garantizar que todos instalen las mismas versiones de las dependencias.
