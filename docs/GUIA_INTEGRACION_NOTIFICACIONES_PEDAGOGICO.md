# Guía de Integración: Servicio de Notificaciones (`ms-notifications`) — Módulo Pedagógico

Esta guía documenta de principio a fin cómo conectar el **Backend** y el **Frontend (Panel de Fundación / Talleristas)** del módulo pedagógico con el microservicio **`ms-notifications`** (React Email + Socket.IO).

---

## 1. URLs Base y Autenticación

### Entornos Disponibles
| Entorno | Base URL |
| :--- | :--- |
| **Producción (Render)** | `https://asisco-up-notifications.onrender.com` *(confirmar URL exacta tras el deploy)* |
| **Desarrollo Local** | `http://localhost:3001` |

### Verificación de Estado (Healthcheck)
Antes de probar, puedes abrir en el navegador o hacer un `GET`:
```http
GET /health
```
**Respuesta esperada (`200 OK`):**
```json
{
  "status": "ok",
  "service": "ms-notifications",
  "websocket": true
}
```

### Autenticación para Peticiones HTTP
Todas las peticiones `POST` hacia el microservicio aceptan **cualquiera de estos dos métodos**:

1. **API Key Interna entre Microservicios (Recomendado para su Backend):**
   ```http
   x-api-key: asisco_secret_notification_key_2026
   ```
2. **Token JWT de `ms-security` (Para llamadas desde clientes autenticados con rol `ADMIN` / `ADMINISTRADOR`):**
   ```http
   Authorization: Bearer <token_jwt>
   ```

---

## 2. Integración desde su Backend (Eventos HTTP)

El microservicio expone un **único endpoint unificado** para todos los casos de uso pedagógicos. Responde de inmediato con **`HTTP 202 Accepted`** y procesa el envío de correos y alertas en segundo plano para nunca bloquear ni ralentizar sus casos de uso.

### Endpoint Unificado
```http
POST /api/v1/notificaciones/eventos
Content-Type: application/json
x-api-key: asisco_secret_notification_key_2026
```

---

### Caso 1: Evaluación del Cuestionario Completada (`EVALUACION_COMPLETADA`)

#### ¿Qué hace automáticamente `ms-notifications` al recibir este evento?
1. **Envía correo al acudiente (`acudiente.correo`)** con el resumen del Nivel de Apoyo (`'basico'` en verde 🟢, `'moderado'` en ámbar 🟡, `'significativo'` en rojo 🔴), los puntajes globales, las recomendaciones profesionales y la lista detallada de pautas con sus pasos y enlaces de recursos.
2. **Detección automática de Alerta Prioritaria:** Si `resultado.nivelApoyo === "significativo"` **o** el arreglo `resultado.banderasRojas` tiene al menos 1 elemento:
   - Emite en vivo por **WebSocket** a la sala `room:fundacion` el evento **`alerta:bandera-roja`**.
   - Envía un **correo de alerta prioritaria** a los correos institucionales de la fundación (`FOUNDATION_ALERT_EMAILS`) con los datos de contacto del acudiente, el detalle de las banderas rojas y un botón para responderle con un clic (`mailto:` y `replyTo` apuntando al correo del acudiente).

#### Payload JSON a enviar:
```json
{
  "evento": "EVALUACION_COMPLETADA",
  "estudiante": {
    "idEstudiante": 12,
    "nombre": "Samuel Gómez",
    "edad": 7,
    "diagnostico": "Trastorno del Espectro Autista"
  },
  "acudiente": {
    "idAcudiente": 4,
    "nombre": "Carolina Pérez",
    "correo": "carolina.perez@example.com",
    "telefono": "+57 300 1234567"
  },
  "resultado": {
    "nivelApoyo": "significativo",
    "tituloNivel": "Nivel de apoyo significativo",
    "promedioGlobal": 1.15,
    "porcentajeGlobal": 38,
    "puntajeTotal": 23,
    "puntajeMaximo": 60,
    "banderasRojas": [
      {
        "idPregunta": 14,
        "enunciado": "Reacciona con llanto o irritabilidad ante ruidos cotidianos",
        "nombreArea": "Socialización y Conducta",
        "valorFrecuencia": 3
      }
    ],
    "recomendacionesProfesionales": [
      "Se sugiere valoración integral por Terapia Ocupacional para perfil sensorial.",
      "Valoración por Fonoaudiología / Lenguaje."
    ],
    "pautasRecomendadas": [
      {
        "idPauta": 3,
        "titulo": "Ruta visual para transiciones cotidianas",
        "descripcionEjercicio": "Implementar apoyos visuales con anticipación de actividades...",
        "orientacionPremiacion": "Elogiar verbalmente y permitir elegir un sticker al completar la transición.",
        "pasos": [
          {
            "numeroPaso": 1,
            "instruccion": "Mostrar la tarjeta visual 5 minutos antes del cambio de actividad",
            "urlApoyoVisual": "https://asiscoup.org/recursos/tarjeta-transicion.pdf"
          }
        ],
        "recursos": [
          {
            "nombre": "Kit de Pictogramas para Casa (PDF)",
            "urlRecurso": "https://asiscoup.org/recursos/pictogramas.pdf"
          }
        ]
      }
    ]
  }
}
```

---

### Caso 2: Registro de Logro del Estudiante (`LOGRO_REGISTRADO`)

#### ¿Qué hace automáticamente `ms-notifications` al recibir este evento?
1. **Envía correo de felicitación al acudiente (`acudiente.correo`)** asignando dinámicamente:
   - **Medalla según `logro.estado`**:
     - `"completado"` → 🏅 *¡Logro Completado!* (Tarjeta dorada)
     - `"en_progreso"` → ⏳ *Avance en Progreso* (Tarjeta azul)
     - `"sugerido"` → ⭐ *Objetivo Sugerido* (Tarjeta verde)
   - **Ícono según `logro.areaPedagogica`**:
     - Autonomía / Independencia → 👟
     - Comunicación / Lenguaje → 💬
     - Socialización / Conducta / Emociones → 🤝
     - Motricidad / Física / Danza → 🤸
     - Cognitivo / Atención → 🧠
     - Arte / Música → 🎨
2. **Emite en vivo por WebSocket** a `room:fundacion` el evento **`estudiante:logro`** para que el tablero del tallerista se refresque en tiempo real.

#### Payload JSON a enviar:
```json
{
  "evento": "LOGRO_REGISTRADO",
  "estudiante": {
    "idEstudiante": 12,
    "nombre": "Samuel Gómez"
  },
  "acudiente": {
    "nombre": "Carolina Pérez",
    "correo": "carolina.perez@example.com"
  },
  "logro": {
    "idLogro": 5,
    "titulo": "Lavado de manos autónomo",
    "descripcion": "Completa la secuencia de 4 pasos sin apoyo físico",
    "areaPedagogica": "Autonomía e Independencia Personal",
    "fecha": "2026-11-09",
    "nota": 3.0,
    "estado": "completado",
    "mensajeTallerista": "¡Excelente avance! Samuel realizó el secado de manos de forma independiente."
  }
}
```

---

### Caso 3: Solicitud de Orientación / Respuesta del Tallerista (`SOLICITUD_CONTACTO`)

Este evento cubre las dos direcciones de comunicación entre el acudiente y la fundación:

#### 3A. Cuando el acudiente solicita orientación a la fundación (`tipo: "NUEVA_SOLICITUD"`)
- Emite por **WebSocket** a `room:fundacion` el evento **`alerta:solicitud-contacto`**.
- Envía correo de alerta a `FOUNDATION_ALERT_EMAILS` con los datos del acudiente, su teléfono, el tema de consulta y botón de respuesta directa en 1 clic.

```json
{
  "evento": "SOLICITUD_CONTACTO",
  "tipo": "NUEVA_SOLICITUD",
  "estudiante": {
    "idEstudiante": 12,
    "nombre": "Samuel Gómez"
  },
  "acudiente": {
    "idAcudiente": 4,
    "nombre": "Carolina Pérez",
    "correo": "carolina.perez@example.com",
    "telefono": "+57 300 1234567"
  },
  "temaConsulta": "Apoyo en rutinas de sueño",
  "mensaje": "Hola equipo ASISCO, necesito orientación sobre cómo manejar el despertar nocturno de Samuel."
}
```

#### 3B. Cuando el tallerista responde la solicitud del acudiente (`tipo: "RESPUESTA_TALLERISTA"`)
- Envía un correo al acudiente (`acudiente.correo`) con la respuesta y recomendaciones del profesional.

```json
{
  "evento": "SOLICITUD_CONTACTO",
  "tipo": "RESPUESTA_TALLERISTA",
  "estudiante": {
    "idEstudiante": 12,
    "nombre": "Samuel Gómez"
  },
  "acudiente": {
    "nombre": "Carolina Pérez",
    "correo": "carolina.perez@example.com"
  },
  "temaConsulta": "Apoyo en rutinas de sueño",
  "mensaje": "Hola equipo ASISCO, necesito orientación sobre cómo manejar el despertar nocturno de Samuel.",
  "respuestaTallerista": "Hola Carolina, te recomendamos establecer una secuencia visual tranquila 30 minutos antes de dormir evitando pantallas...",
  "nombreTallerista": "Lic. Andrés Mejía — Tallerista Pedagógico"
}
```

---

### Respuesta Estándar del Endpoint (`HTTP 202 Accepted`)
En cualquiera de los 3 casos, el microservicio responderá inmediatamente:
```json
{
  "success": true,
  "evento": "EVALUACION_COMPLETADA",
  "message": "Evento EVALUACION_COMPLETADA procesado y despachado exitosamente.",
  "queuedEmailTasks": [
    "task_1794282093986_a1b2c",
    "task_1794282093987_d3e4f"
  ],
  "emittedWebSocketEvents": [
    "alerta:bandera-roja"
  ]
}
```

---

## 3. Código Listo para Copiar en su Backend (Cliente HTTP)

Pueden crear este archivo `notifications.client.ts` (o `.js`) en su backend e invocarlo al final de sus casos de uso sin bloquear su flujo principal:

```typescript
// notifications.client.ts
const NOTIFICATIONS_BASE_URL =
  process.env.MS_NOTIFICATIONS_URL || 'https://asisco-up-notifications.onrender.com';
const NOTIFICATIONS_API_KEY =
  process.env.NOTIFICATION_API_KEY || 'asisco_secret_notification_key_2026';

export async function dispatchPedagogicalNotification(payload: Record<string, any>): Promise<void> {
  try {
    const response = await fetch(`${NOTIFICATIONS_BASE_URL}/api/v1/notificaciones/eventos`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': NOTIFICATIONS_API_KEY,
      },
      body: JSON.stringify(payload),
      // Timeout amplio de 30s por si la instancia gratuita de Render está despertando (cold start)
      signal: AbortSignal.timeout(30000),
    });

    if (!response.ok) {
      const errBody = await response.text();
      console.warn(`[NotificationsClient] Advertencia HTTP ${response.status}:`, errBody);
    }
  } catch (error) {
    // No lanzamos excepción para no revertir la transacción ya guardada en la BD pedagógica
    console.warn('[NotificationsClient] No se pudo despachar la notificación:', error);
  }
}
```

---

## 4. Integración del WebSocket en su Frontend (Panel de Fundación / Talleristas)

El servidor WebSocket está montado con **Socket.IO** en el mismo puerto y dominio del servicio.

### 1. Instalar el cliente en el Frontend
```bash
npm install socket.io-client
```

### 2. Eventos que emite la sala `room:fundacion`

Al conectarse pasando el JWT en `auth: { token }`, el servidor valida el token y **une automáticamente el socket a la sala `room:fundacion`**.

| Nombre del Evento | Cuándo se dispara | Estructura de `data` recibida en el Frontend |
| :--- | :--- | :--- |
| **`alerta:bandera-roja`** | Evaluación con nivel `'significativo'` o con `banderasRojas` | `{ evento, estudiante, acudiente, nivelApoyo, tituloNivel, banderasRojas, fecha }` |
| **`alerta:solicitud-contacto`** | Familia registra una nueva solicitud de orientación | `{ evento, estudiante, acudiente, temaConsulta, mensaje, fecha }` |
| **`estudiante:logro`** | Se registra un nuevo logro para un estudiante | `{ evento, estudiante, acudiente, logro, fechaEmision }` |

### 3. Hook de React listo para usar (`useFoundationSocket.js`)

```javascript
import { useEffect } from 'react';
import { io } from 'socket.io-client';

const SOCKET_URL =
  import.meta.env.VITE_NOTIFICATIONS_WS_URL || 'https://asisco-up-notifications.onrender.com';

export function useFoundationSocket({
  onRedFlagAlert,
  onContactRequestAlert,
  onStudentAchievement,
}) {
  useEffect(() => {
    const token = localStorage.getItem('token'); // El JWT devuelto por ms-security

    const socket = io(SOCKET_URL, {
      auth: { token },
      transports: ['websocket', 'polling'],
    });

    socket.on('connect', () => {
      console.log('[WS Fundación] Conectado a room:fundacion con ID:', socket.id);
    });

    socket.on('alerta:bandera-roja', (data) => {
      console.log('🚨 Nueva alerta de bandera roja:', data);
      onRedFlagAlert?.(data);
    });

    socket.on('alerta:solicitud-contacto', (data) => {
      console.log('📩 Nueva solicitud de orientación:', data);
      onContactRequestAlert?.(data);
    });

    socket.on('estudiante:logro', (data) => {
      console.log('🏅 Nuevo logro de estudiante:', data);
      onStudentAchievement?.(data);
    });

    return () => {
      socket.disconnect();
    };
  }, [onRedFlagAlert, onContactRequestAlert, onStudentAchievement]);
}
```

---

## 5. Cómo Testear Todo Paso a Paso (cURL / Postman)

### Paso 1: Probar el envío de una Evaluación con Bandera Roja
Ejecuta este comando en tu terminal (reemplazando `"carolina.perez@example.com"` por tu propio correo para ver llegar el email):

```bash
curl -X POST https://asisco-up-notifications.onrender.com/api/v1/notificaciones/eventos \
  -H "Content-Type: application/json" \
  -H "x-api-key: asisco_secret_notification_key_2026" \
  -d '{
    "evento": "EVALUACION_COMPLETADA",
    "estudiante": {
      "idEstudiante": 12,
      "nombre": "Samuel Gómez",
      "edad": 7,
      "diagnostico": "Síndrome de Down"
    },
    "acudiente": {
      "idAcudiente": 4,
      "nombre": "Carolina Pérez",
      "correo": "TU_CORREO_DE_PRUEBA@gmail.com",
      "telefono": "+57 300 1234567"
    },
    "resultado": {
      "nivelApoyo": "significativo",
      "tituloNivel": "Nivel de apoyo significativo",
      "promedioGlobal": 1.15,
      "porcentajeGlobal": 38,
      "banderasRojas": [
        {
          "idPregunta": 14,
          "enunciado": "Reacciona con llanto o irritabilidad ante ruidos cotidianos",
          "nombreArea": "Socialización y Conducta"
        }
      ],
      "recomendacionesProfesionales": [
        "Se sugiere valoración integral por Terapia Ocupacional para perfil sensorial."
      ],
      "pautasRecomendadas": [
        {
          "idPauta": 3,
          "titulo": "Ruta visual para transiciones cotidianas",
          "descripcionEjercicio": "Implementar apoyos visuales con anticipación de actividades.",
          "pasos": [
            { "numeroPaso": 1, "instruccion": "Mostrar la tarjeta visual antes del cambio" }
          ]
        }
      ]
    }
  }'
```

### Paso 2: Probar el envío de un Logro de Estudiante
```bash
curl -X POST https://asisco-up-notifications.onrender.com/api/v1/notificaciones/eventos \
  -H "Content-Type: application/json" \
  -H "x-api-key: asisco_secret_notification_key_2026" \
  -d '{
    "evento": "LOGRO_REGISTRADO",
    "estudiante": { "idEstudiante": 12, "nombre": "Samuel Gómez" },
    "acudiente": { "nombre": "Carolina Pérez", "correo": "TU_CORREO_DE_PRUEBA@gmail.com" },
    "logro": {
      "idLogro": 5,
      "titulo": "Lavado de manos autónomo",
      "descripcion": "Completa la secuencia de 4 pasos sin apoyo físico",
      "areaPedagogica": "Autonomía e Independencia Personal",
      "fecha": "2026-11-09",
      "nota": 3.0,
      "estado": "completado",
      "mensajeTallerista": "¡Excelente avance! Samuel realizó el secado de manos de forma independiente."
    }
  }'
```

### Paso 3: Verificar las Colas y Eventos WebSocket Emitidos (Panel de Observabilidad)
En cualquier momento puedes abrir en el navegador el endpoint de monitoreo para confirmar cuántos correos se procesaron, si hubo algún error y cuáles fueron los últimos eventos WebSocket emitidos a `room:fundacion`:

```http
GET https://asisco-up-notifications.onrender.com/admin/queues
```
Verás un JSON en vivo con:
- `stats.completed`: Tareas de correo completadas.
- `stats.failed`: Tareas fallidas (con el mensaje de error exacto si Resend rechazó algún destinatario).
- `websocket.connectedClients`: Cantidad de paneles de talleristas/administradores conectados en ese instante.
- `websocket.recentEvents`: Historial de los últimos eventos `alerta:bandera-roja`, `alerta:solicitud-contacto` y `estudiante:logro` emitidos.
