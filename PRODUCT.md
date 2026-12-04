# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users
Una persona que lleva el control de pagos de varias personas a la vez (cobros mensuales de arriendos, cuotas, préstamos). Entra desde el celular, varias veces por semana, casi siempre de pie o en movimiento, para registrar un pago al instante, saber a quién cobrar y mandar un estado de cuenta. Inicia sesión con correo y contraseña; cada cuenta ve solo sus datos.

## Product Purpose
Seguimiento de Pagos reemplaza el Excel: cada persona tiene periodos propios (fecha de inicio, fecha de fin y monto objetivo) y cada pago se abona a un periodo, de modo que se ve exactamente cuánto falta y cuánto está vencido. Éxito: registrar un pago en pocos toques, ver de un vistazo quién está atrasado y no volver a crear periodos a mano.

## Positioning
Es un control de cobros por periodo con arrastre de excedentes y atrasos acumulados, con comprobantes adjuntos y estado de cuenta en PDF, hecho para uso de una sola persona en el celular y que funciona sin conexión.

## Operating Context
- Uso de pie, en el celular, con luz variable; sesiones cortas.
- PWA con modo sin conexión: los cambios se guardan en el dispositivo y se envían al reconectar.
- Montos en pesos colombianos (COP), con punto como separador de miles.
- Periodos con fecha de fin exclusiva (el día de fin ya pertenece al periodo siguiente).
- Los pagos pueden quedar sin asignar; tapan primero los periodos más atrasados.

## Capabilities and Constraints
- React 19 + TypeScript estricto + Supabase (Postgres con RLS por usuario). Hosting estático (GitHub Pages) con service worker.
- Pestañas por persona: Pagos, Periodos, PDF, Ajustes. Inicio con resumen general, filtros (Activas, Con atraso, Al día, Archivadas) y buscador.
- **Función nueva (confirmada):** el día 1 de cada mes se crea automáticamente un periodo mensual para cada persona activa. El valor es el valor mensual propio de cada persona y es editable, porque cambia cada año. Corre en Supabase (tarea programada, hora de Colombia), no depende de abrir la app, y completa los meses que se hayan perdido.
- Sin decidir: valor global de respaldo para personas sin valor propio; si el ajuste anual debe aplicar a periodos futuros ya creados.

## Brand Commitments
Nombre: "Seguimiento de Pagos". Ícono actual: signo $ en cuadrado redondeado. Idioma: español de Colombia.

## Evidence on Hand
Datos reales solo en la base de Supabase del usuario; no hay clientes, métricas ni testimonios que citar. Los mockups usan datos de ejemplo marcados como tales.

## Product Principles
1. Registrar un pago nunca debe pedir más de tres decisiones.
2. Lo urgente (atrasos) se ve sin entrar a ninguna persona.
3. Lo repetitivo se automatiza; lo que cambia (el valor anual) se edita en un solo lugar.
4. Funciona igual sin conexión; nunca se pierde un registro.

## Accessibility & Inclusion
Objetivos táctiles de al menos 44 px, contraste legible a la luz del día, foco visible para teclado y movimiento reducido respetado.
