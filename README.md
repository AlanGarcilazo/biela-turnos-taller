# Biela · Turnos de taller

Agenda de un taller mecánico de demostración. El cliente reserva un servicio y una hora. El equipo puede asignar otro mecánico o reprogramar el turno desde la agenda. Si el cliente reserva sin preferencia de mecánico, el sistema aparta capacidad y el turno queda **Por asignar**. El taller puede confirmar al mecánico disponible o elegir otro. La confirmación y el historial se guardan en MariaDB.

[Descargar la aplicación](https://github.com/AlanGarcilazo/biela-turnos-taller/releases/latest/download/Biela-Taller.zip) · [Plugin para WordPress](https://github.com/AlanGarcilazo/biela-turnos-taller/releases/latest/download/Biela-WordPress.zip) · [Pruebas automáticas](https://github.com/AlanGarcilazo/biela-turnos-taller/actions/workflows/verificar.yml)

![Agenda de Biela en escritorio](https://github.com/AlanGarcilazo/biela-turnos-taller/releases/latest/download/agenda-escritorio.png)

## Probar una reserva

1. En **Reservar**, elegí aceite y filtros, **Sin preferencia** y un horario del próximo día hábil. Ingresá un nombre y un vehículo ficticios.
2. Confirmá y abrí **Ver en la agenda**. El detalle incluye el código del turno. Elegí **Asignar mecánico** y confirmá quién va a atenderlo.
3. Elegí **Cambiar horario o mecánico**. La agenda ofrece los bloques libres durante el servicio completo. Guardá el cambio, recargá y volvé a consultar el historial.
4. Para probar una colisión, prepará dos reservas en pestañas del mismo navegador con el mismo taller, mecánico y horario. La primera confirmación ocupa el intervalo. La segunda recibe un conflicto y puede elegir otro horario.

Cada perfil del navegador abre un taller propio mediante una clave aleatoria. La demo usa nombres y vehículos ficticios. Quien tenga esa clave puede operar ese taller. Las reservas y los cambios persisten en el servidor. El horario es de lunes a viernes de 09:00 a 17:00 en Buenos Aires.

## Ejecutar el ZIP en Windows

Instalá Docker Desktop con contenedores Linux. Extraé **Biela-Taller.zip** y abrí **Iniciar Biela.cmd**. En el primer arranque Docker descarga WordPress, MariaDB y Nginx. El lanzador crea contraseñas locales y abre [la aplicación](http://127.0.0.1:8094). **Detener Biela.cmd** detiene los contenedores. Los volúmenes conservan la base y la instalación de WordPress.

## Desarrollar o publicar

En el repositorio se necesitan Node.js 24 y Docker Compose. Ejecutá desde la raíz:

```sh
npm ci
npm run build
node scripts/local-env.mjs
docker compose up -d
node scripts/esperar.mjs
```

Con el entorno en marcha, `npm run dev` sirve la interfaz de desarrollo y reenvía las peticiones al backend del puerto 8094. La aplicación compilada y la API también quedan disponibles juntas en ese puerto. `docker compose stop` detiene el proyecto.

Para alojar el backend, instalá WordPress con PHP 8.1 o posterior y MariaDB/InnoDB. Desde **Plugins → Añadir plugin → Subir plugin** instalá **Biela-WordPress.zip** y activalo. La activación aplica la migración del esquema. Podés comprobar la conexión en `/index.php?rest_route=/biela/v1/estado`. El plugin usa el prefijo de tablas de esa instalación.

En Netlify configurá `BIELA_WORDPRESS_ORIGIN` con el origen HTTPS del WordPress propio. `npm run build:netlify` exporta Next.js a `web/out` y genera el reenvío de `/api/*` a la API del plugin. Las credenciales de MariaDB se configuran exclusivamente en WordPress.

## Implementación y pruebas

- **Next.js y TypeScript** sirven la agenda, la reserva, los filtros por mecánico y el historial. Los estados de carga, error y conflicto se muestran en las vistas de escritorio y móvil.
- **WordPress y PHP** exponen rutas en `biela/v1`. Validan servicio, especialidad, fecha, jornada y duración en el servidor. El catálogo incluye cuatro servicios y tres mecánicos.
- **MariaDB** guarda talleres, turnos, ocupación, historial y operaciones. Una transacción bloquea la fila del taller antes de decidir disponibilidad. La clave primaria de ocupación impide dos reservas de un mismo mecánico en un bloque de 30 minutos. Un servicio de 90 minutos ocupa tres bloques. Al reprogramar, la liberación, la nueva asignación y el historial se confirman juntos. El campo de versión detecta ediciones sobre información desactualizada.
- **Reintentos**. Enviar de nuevo una operación confirmada con la misma clave devuelve el turno existente. Reutilizar la clave con otros datos devuelve HTTP 409.
- **Verificación**. `npm run test:api` prueba solapamientos, concurrencia, cambios de mecánico, reintentos, aislamiento y validaciones contra la instalación real. `npx playwright install chromium` y `npm run test:ui` recorren la reserva y la reprogramación en escritorio y móvil. GitHub Actions también reinicia WordPress y MariaDB y arranca otra instalación desde el ZIP distribuido.

[Captura móvil](https://github.com/AlanGarcilazo/biela-turnos-taller/releases/latest/download/agenda-movil.png) · [Fotografía de Rafael Hoyos Weht en Unsplash](https://unsplash.com/photos/a-man-working-on-a-car-in-a-garage-73rRn7k37Lg)
