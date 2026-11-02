 # CONTEXTO DEL PROYECTO: ASISCO PAY (ECOSISTEMA ASISCO UP)

## 1. Visión General del Proyecto

**Asisco Pay** es la solución web y módulo tecnológico de recaudación digital, sostenibilidad y fidelización de benefactores diseñado para la **Fundación ASISCO UP**. El objetivo es resolver la dependencia operativa del dinero en efectivo, la inestabilidad de ingresos y la alta carga administrativa manual, canalizando aportes digitales continuos (24/7) para financiar talleres de formación (danza, arte, acompañamiento a jóvenes y sus familias), pago de talleristas y arrendamiento de sede.

---

## 2. Diagnóstico y Problemas a Resolver

- **Dependencia de la presencialidad:** Donaciones y aportes limitados a eventos físicos o visitas a la sede de la fundación.
- **Flujo de caja errático:** Variabilidad mensual de recursos por falta de mecanismos de cobro recurrente predecible.
- **Sobrecarga administrativa:** Emisión manual de recibos y certificados tributarios (cartas físicas para deducciones de impuestos), consumiendo tiempo crítico de la dirección administrativa
- **Fricción para donantes y empresas:** Inexistencia de medios de pago electrónicos inmediatos y falta de entrega ágil de soportes tributarios.

---

## 3. Objetivos del Sistema

1. **Recaudo Digital Multicanal:** Integrar una pasarela de pago colombiana con cobertura nacional (PSE, billeteras móviles como Nequi/Daviplata, tarjetas de crédito/débito).
2. **Modelo de Suscripción (Plan Padrino):** Habilitar débito recurrente mensual tokenizado para asegurar liquidez continua y predecible.
3. **Automatización Fiscal:** Emisión automática inmediata de comprobantes de pago o donación para donantes y empresas al registrarse y concretar su aporte. Se emitirá primero un comprobante de pago para descarga inmediata y se esperará a la firma del contador para después enviarla al benefactor por correo para la deducción de impuestos en caso de ser necesario.

---

## 4. Pilares Funcionales y Módulos Clave

### A. Módulo de Pagos y Donaciones Únicas

- Integración con pasarelas de recaudo locales (Wompi).
- Canales soportados: PSE, Nequi, tarjetas de crédito/débito.
- Sin costos fijos de mantenimiento en la pasarela; liquidación directa a cuenta de la fundación.
- Registro de metadatos de donación (nombre, documento, correo, monto, destino del fondo).

### B. Módulo “Plan Padrino” (Recurrencia)

- Registro y tokenización segura de tarjetas o cuentas para cobros periódicos mensuales automáticos.
- Gestión del estado del padrino (activo, pago fallido, pausado, cancelado).
- Notificaciones automáticas por correo electrónico ante cobro exitoso o reintentos de cobro.

### C. Módulo de Emisión de Certificados de Donación

- Captura estandarizada de información legal: Tipo/Número de documento (Cédula o NIT), Razón Social / Nombre completo, dirección y correo electrónico.
- Generación instantánea de certificado en PDF descargable y enviado vía email.
- Parámetros legales de exención/deducción tributaria para personas naturales y jurídicas bajo la normativa colombiana vigente.

### D. Administración

- Panel administrativo simple (diseñado para usuarios sin formación técnica):
    - Vista rápida de ingresos totales (acumulado mensual y anual).
    - Lista de padrinos activos y tasa de renovación.
    - Historial auditable de donaciones y transacciones exitosas / fallidas.
    - Descarga masiva o individual de soportes contables.

---

## 5. Actores del Sistema

- **Donante Ocasional / Benefactor:** Persona o empresa que efectúa aportes únicos vía web y pede requerir o no soporte tributario inmediato.
- **Padrino:** Benefactor recurrente que autoriza cuota periódica automática mensual.
- **Dirección (Fundación):** Consulta métricas básicas, gestiona el catálogo de iniciativas, valida ingresos y supervisa la expedición de certificados.
- **Equipo Técnico / Desarrolladores:** Encargados del mantenimiento, integración con APIs de pasarelas, Webhooks de confirmación y escalamiento del servicio.

---

## 6. Principios y Requisitos No Funcionales

- **Usabilidad:** Interfaz accesible, empática, clara y sin tecnicismos para el usuario final y la administración.
- **Transparencia y Seguridad:** Cumplimiento de estándares PCI-DSS delegados en la pasarela, manejo seguro de Webhooks con verificación de firma y encriptación de datos sensibles.
- **Rendimiento y Disponibilidad:** Acceso 24/7 optimizado para dispositivos móviles (Mobile First), respondiendo a la mayoría del tráfico de donaciones proveniente de smartphones.