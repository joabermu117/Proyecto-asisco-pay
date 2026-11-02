# Guía Ejecutiva: Activación de la Pasarela de Pagos Wompi
**Proyecto:** Plataforma de Donaciones y Apadrinamientos — **Fundación ASISCO** (`NIT 830.500.388-9`)  
**Dirigido a:** Dirección General / Representante Legal de la Fundación y Equipo de Desarrollo

---

## 1. ¿En qué punto estamos y por qué necesitamos su apoyo?

El sistema de donaciones en línea de la **Fundación ASISCO** ya está construido y probado: los donantes ya pueden elegir el monto a donar, registrar sus datos, vincularse al Plan Padrino y descargar su comprobante de donación en PDF.

Sin embargo, para que el dinero de las donaciones (por **PSE, Nequi, Tarjetas y Botón Bancolombia**) entre **directamente a la cuenta bancaria oficial de la Fundación**, necesitamos activar la cuenta de comercio en **Wompi** (la pasarela de pagos oficial del **Grupo Bancolombia**).

> **¿Por qué nosotros como desarrolladores no podemos crear la cuenta solos?**  
> Por normativas bancarias colombianas (SARLAFT y Superintendencia Financiera), **solo el Representante Legal de la Fundación** puede autorizar la apertura de la pasarela, vincular la cuenta bancaria institucional y realizar una **validación biométrica facial en vivo** desde su celular con su cédula original.

---

## 2. ¿Qué necesitamos tener listo para el día de la reunión? (Checklist)

Para que podamos hacer todo el proceso en una sola sesión (toma entre **20 y 30 minutos**), necesitamos contar con los siguientes **5 requisitos**:

- [ ] **1. Presencia de la Representante Legal con su Cédula original y celular con cámara:** Durante el registro, Wompi enviará un enlace al celular para tomar una foto del rostro y de la cédula en vivo.
- [ ] **2. RUT actualizado de la Fundación ASISCO (PDF):** Con fecha de generación **no mayor a 30 días** y donde conste que pertenece al **Régimen Tributario Especial (ESAL)**.
- [ ] **3. Certificado de Existencia y Representación Legal (PDF):** Expedido por Cámara de Comercio o la entidad competente, con vigencia **no mayor a 30 días**.
- [ ] **4. Certificación Bancaria de la Fundación (PDF):** Expedida hace **menos de 30 días**, donde se vea el número de cuenta y que el titular es la **Fundación ASISCO** (`NIT 830.500.388-9`). *No puede ser una cuenta de persona natural.*
- [ ] **5. Correo electrónico institucional y número celular de contacto:** Donde la Fundación recibirá las notificaciones de desembolsos y reportes contables de Wompi.

---

## 3. Paso a Paso que seguiremos juntos

1. **Paso 1 — Creación de la cuenta en la reunión (20-30 min):**
   - Ingresaremos juntos a [comercios.wompi.co](https://comercios.wompi.co) y registraremos la cuenta como **Persona Jurídica**.
   - Subiremos los 3 documentos en PDF (RUT, Representación Legal y Certificación Bancaria).
   - La Directora realizará la validación biométrica en su celular.
2. **Paso 2 — Verificación por parte de Bancolombia / Wompi (1 a 3 días hábiles):**
   - Wompi revisa los documentos de la Fundación y activa la cuenta para recibir pagos reales.
3. **Paso 3 — Obtención de las credenciales técnicas (5 min):**
   - Una vez aprobada la cuenta, entraremos a la sección **Desarrolladores** del panel de Wompi para copiar las **llaves de conexión** y registrar la dirección web de nuestro sistema.
4. **Paso 4 — Conexión final y pruebas reales:**
   - El equipo de desarrollo ingresa esas llaves en el servidor, retira el modo de prueba y la plataforma queda recibiendo donaciones reales.

---

## 4. Factores Importantes a Considerar

### A. Para la Directora y el Área Contable de la Fundación
1. **¿Cuánto cobra Wompi por cada donación?**
   - Wompi **no cobra mensualidad fija ($0 al mes)** ni costo de inscripción.
   - Solo descuenta una comisión cuando entra una donación exitosa: **2.65% + $700 COP + IVA (19% sobre la comisión)** (Plan Avanzado, con abono al siguiente día hábil).
   - *Ejemplo práctico:* Si alguien dona **$100.000 COP**, la comisión de Wompi es de **$3.350 COP + $636 de IVA ($3.986 COP)**, y a la cuenta de la Fundación ingresan **$96.014 COP**.
2. **¿Cómo llega el dinero a la Fundación?**
   - Si la cuenta de la Fundación es **Bancolombia**, las transferencias de lo recaudado hacia la cuenta de la Fundación tienen **costo $0**. Si es de otro banco, el traslado entre bancos cuesta aprox. **$3.000 COP + IVA** por cada desembolso acumulado (se puede configurar semanal o mensual para ahorrar ese costo).
3. **Exención de Retención en la Fuente (ESAL):**
   - Al presentar el RUT con responsabilidad de **Régimen Tributario Especial**, la Fundación queda exenta de retención en la fuente por ingresos en pagos con tarjetas.
4. **Comprobantes vs. Certificados Tributarios (Art. 125 E.T.):**
   - **Comprobante de Pago:** El sistema lo entrega en PDF de forma inmediata apenas Wompi aprueba la transacción.
   - **Certificado Tributario de Donación:** Cuando el donante lo solicita en el formulario, el sistema lo deja pre-generado en estado *"Pendiente de firma del Contador"* para que el contador de la Fundación lo revise y avale antes de su descarga.

---

### B. Para Nosotros los Desarrolladores (Checklist Técnico de Integración)
1. **Credenciales que debemos extraer del Dashboard de Wompi (*Desarrolladores*):**
   - `WOMPI_PUBLIC_KEY` (`pub_test_...` para pruebas / `pub_prod_...` para producción).
   - `WOMPI_PRIVATE_KEY` (`prv_test_...` / `prv_prod_...`).
   - `WOMPI_INTEGRITY_SECRET` (Secreto para firmar cada transacción con `SHA-256`).
   - `WOMPI_EVENTS_SECRET` (Secreto para validar la autenticidad del Webhook `X-Event-Checksum`).
2. **Configuración de la URL de Eventos (Webhook) en Wompi:**
   - En el panel de Wompi (*Desarrolladores → Seguimiento de transacciones*), debemos configurar la URL pública de nuestro backend:
     `https://<dominio-backend-asisco>/api/webhooks/wompi`
   - Sin este paso, las donaciones por PSE o Corresponsal Bancario que tardan unos minutos en aprobarse no actualizarían su estado automáticamente en nuestra base de datos.
3. **Alcance técnico del Plan Padrino (Pagos Recurrentes):**
   - Wompi permite cobros mensuales automáticos (`payment_sources`) **únicamente con Tarjetas de Crédito/Débito y Nequi**.
   - **PSE no permite débito automático sin presencia del usuario** por regulación bancaria en Colombia; para los padrinos que elijan PSE, el sistema deberá enviarles un recordatorio mensual con su enlace de pago.
4. **Paso a Producción en el Código (1 minuto):**
   - Cargar las 4 llaves en `ms-donations/.env`, activar `VITE_WOMPI_LIVE="true"` en `client-app/.env` y remover el switch provisional de simulación en `/donar/gracias`.
