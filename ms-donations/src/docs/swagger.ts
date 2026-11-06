import path from "node:path";
import { fileURLToPath } from "node:url";
import swaggerJSDoc from "swagger-jsdoc";

// src/docs al desarrollar, dist/src/docs al compilar
const carpetaActual = path.dirname(fileURLToPath(import.meta.url));

// Se cambian las "\\" por "/" para que el patrón funcione en Windows
const ruta = (relativa: string) =>
  path.resolve(carpetaActual, relativa).replace(/\\/g, "/");

const options = {
  definition: {
    openapi: "3.0.3",
    info: {
      title: "API Proyecto Integrador - Grupo 1",
      version: "1.0.0",
      description: "Registro, inicio de sesión y perfil de usuarios",
    },
    // Mismo dominio desde donde se abre /api-docs (local o producción)
    servers: [{ url: "/" }],
    components: {
      securitySchemes: {
        bearerAuth: { type: "http", scheme: "bearer", bearerFormat: "JWT" },
      },
      schemas: {
        Usuario: {
          type: "object",
          required: ["id", "correo", "aceptaTerminosCondiciones", "estado"],
          properties: {
            id: { type: "string", format: "uuid" },
            correo: {
              type: "string",
              format: "email",
              example: "usuario@correo.com",
            },
            aceptaTerminosCondiciones: { type: "boolean", example: true },
            estado: { type: "string", nullable: true, example: "activo" },
          },
        },
        Error: {
          type: "object",
          properties: {
            error: { type: "string", example: "Ruta no encontrada" },
          },
        },
      },
      responses: {
        OrigenNoAutorizado: {
          description: "Origen del frontend no autorizado",
          content: {
            "application/json": {
              schema: { $ref: "#/components/schemas/Error" },
            },
          },
        },
        DemasiadosIntentos: {
          description: "Más de 20 intentos por IP en 15 minutos",
          content: {
            "application/json": {
              schema: { $ref: "#/components/schemas/Error" },
            },
          },
        },
        NoDisponible: {
          description: "Servicio no disponible",
          content: {
            "application/json": {
              schema: { $ref: "#/components/schemas/Error" },
            },
          },
        },
      },
    },
  },
  apis: [ruta("../routes/*.{ts,js}"), ruta("../app.{ts,js}")],
};

export const swaggerSpec = swaggerJSDoc(options);
