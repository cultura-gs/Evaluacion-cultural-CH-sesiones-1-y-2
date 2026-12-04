# Evaluación post-sesión — Formación cultural de capital humano (Sesiones 1 y 2)

Aplicación web para aplicar la evaluación post-sesión de la formación cultural de capital humano de Grupo Salinas, sin necesidad de que los participantes tengan cuenta de Claude, Microsoft o GitHub.

- **Participantes** (`/`): capturan nombre completo, número de empleado y área (la unidad es siempre *Capital humano*), responden los 14 reactivos (8 de la sesión 1 y 6 de la sesión 2) y envían. El orden de las opciones se mezcla para cada persona y solo se acepta **una respuesta por número de empleado**.
- **Administración** (`/admin`): protegida con contraseña. Muestra el número de respuestas, los promedios global y por sesión, el promedio por reactivo y el detalle por participante. También permite descargar todo en **CSV** (abre en Excel) y eliminar respuestas de prueba.
- **Calificación**: la clave (`data/clave.json`) vive solo en el servidor. El navegador nunca la recibe y el participante no ve su puntaje.

---

## Estructura

```
evaluacion-cultural-ch/
├── .devcontainer/devcontainer.json   # Configuración del Codespace (Node 22, puerto 3000)
├── data/
│   ├── preguntas.json                # Reactivos y opciones (con identificadores opacos)
│   ├── clave.json                    # Puntaje de cada opción (1 a 4). NO se publica
│   ├── respuestas.json               # Se crea solo al recibir la primera respuesta (ignorado por git)
│   └── respaldos/                    # Copia diaria automática de respuestas.json (ignorado por git)
├── public/
│   ├── index.html                    # Formulario para participantes
│   ├── admin.html                    # Vista de administración
│   ├── styles.css                    # Línea gráfica (dorado, marco doble, Poppins)
│   └── brujula.webp                  # Sello de brújula
├── server.js                         # Servidor Express (API y calificación)
├── package.json
└── README.md
```

---

## Puesta en marcha en GitHub Codespaces

### 1. Crear el repositorio

1. En GitHub, crea un repositorio **privado**, por ejemplo `evaluacion-cultural-ch`.
   > Debe ser privado: `data/clave.json` contiene la clave de calificación.
2. Sube todos los archivos de esta carpeta, respetando la estructura. Por ejemplo, desde *Add file → Upload files*, o con git:
   ```bash
   git init
   git add .
   git commit -m "Evaluación post-sesión formación cultural CH"
   git branch -M main
   git remote add origin https://github.com/<tu-usuario-u-organización>/evaluacion-cultural-ch.git
   git push -u origin main
   ```
   La carpeta `.devcontainer` empieza con punto y algunos sistemas la ocultan. Verifica que también se haya subido.

### 2. Definir la contraseña de administración

1. En el repositorio, ve a **Settings → Secrets and variables → Codespaces → New repository secret**.
2. Nombre: `ADMIN_PASSWORD`. Valor: una contraseña robusta que compartirás solo con los administradores.

> Si creas el secreto después de abrir el Codespace, deténlo y vuelve a iniciarlo para que lo tome.

### 3. Abrir el Codespace

1. En el repositorio, haz clic en **Code → Codespaces → Create codespace on main**.
2. Espera a que termine de construirse. Las dependencias se instalan solas (`npm install`) y el servidor arranca solo (`npm start`).
3. En la terminal verás:
   ```
   ✔ Evaluación disponible en http://localhost:3000
     Administración:        http://localhost:3000/admin
   ```
   Si el servidor no arrancó, ejecuta `npm start` en la terminal.

### 4. Hacer pública la liga

1. Abre la pestaña **Ports** (Puertos) en la parte inferior.
2. Sobre el puerto **3000**, haz clic derecho → **Port Visibility → Public**.
3. Copia la **Forwarded Address**. Tendrá una forma similar a `https://<nombre-del-codespace>-3000.app.github.dev`.
   - Liga para participantes: `https://<…>-3000.app.github.dev/`
   - Liga de administración: `https://<…>-3000.app.github.dev/admin`

> Si la opción *Public* no aparece, la organización de GitHub la tiene restringida. Pide a TI que la habilite o usa una cuenta personal.

### 5. Probar antes de enviar

1. Abre la liga de participantes en una ventana de incógnito y contesta una evaluación de prueba.
2. Entra a `/admin` con la contraseña y verifica que aparezca la respuesta y su puntaje.
3. Descarga el CSV y revísalo en Excel.
4. Elimina la respuesta de prueba con **Eliminar → Confirmar**.

---

## Importante: Codespaces no es un servidor permanente

Un Codespace es un entorno de desarrollo, no un hospedaje de producción:

- **Se detiene por inactividad.** De forma predeterminada se apaga tras unos 30 minutos sin actividad; puedes ampliar el límite en *GitHub → Settings → Codespaces → Default idle timeout*, hasta un máximo de 4 horas. Mientras está detenido, **la liga no funciona** para nadie.
- **Mientras dure la aplicación**, mantén el Codespace abierto y activo en tu navegador, y vuelve a confirmar que el puerto 3000 siga en *Public* después de cada reinicio.
- **Las respuestas se guardan dentro del Codespace** (`data/respuestas.json` y `data/respaldos/`). Se conservan al detenerlo, pero **se pierden si el Codespace se elimina**. GitHub borra los Codespaces detenidos tras un periodo de inactividad. **Descarga el CSV al cerrar cada día de aplicación.**
- El consumo de horas de Codespaces se descuenta de la cuota gratuita de la cuenta o de la facturación de la organización.

Para una aplicación de varios días, o para cerca de 300 personas, conviene desplegar este mismo código en un servidor que esté siempre encendido. Por ejemplo, un servidor interno de TI, Azure App Service o Render. Solo necesita Node.js 20 o superior, `npm install`, `npm start` y la variable de entorno `ADMIN_PASSWORD`, además de un disco persistente para la carpeta `data/`.

---

## Ejecutarlo en una computadora local (opcional)

Requiere Node.js 20 o superior.

```bash
npm install
ADMIN_PASSWORD="tu-contraseña" npm start          # macOS / Linux
# En Windows PowerShell:
# $env:ADMIN_PASSWORD="tu-contraseña"; npm start
```

Abre `http://localhost:3000` (participantes) y `http://localhost:3000/admin` (administración).

---

## Datos que se registran

Por cada participante se guardan: nombre completo, número de empleado, unidad (*Capital humano*), área, opción elegida en cada reactivo, hora de inicio, fecha y hora de envío, y duración.

El CSV de administración incluye las siguientes columnas:

| Columna | Descripción |
|---|---|
| Nombre, No. de empleado, Unidad, Área | Datos capturados por el participante |
| Fecha de envío, Hora de envío, Hora de inicio | Hora del centro de México |
| Duración (min) | Tiempo entre el inicio y el envío |
| Sesión 1 (%), Sesión 2 (%), Global (%) | Puntaje obtenido ÷ puntaje máximo (4 por reactivo) |
| P1 … P14 (pts) | Puntaje de la opción elegida en cada reactivo (1 a 4) |

> **Datos personales.** El nombre y el número de empleado son datos personales. Antes de lanzar la aplicación, valida con TI y con el área responsable de privacidad dónde se hospedará y quién tendrá acceso. Comparte la contraseña de `/admin` solo con las personas autorizadas.

---

## Mantenimiento

- **Cambiar un texto de reactivo u opción:** edita `data/preguntas.json`. Conserva los `id` de las opciones: son los que relacionan cada opción con su puntaje en `data/clave.json`.
- **Cambiar un puntaje:** edita `data/clave.json` (`"q<número>": { "<id de opción>": puntaje }`). Los puntajes se recalculan al consultar, también para las respuestas ya recibidas.
- **Reiniciar después de editar:** detén el servidor (`Ctrl + C`) y vuelve a ejecutar `npm start`.
- **Borrar todas las respuestas** (por ejemplo, después de las pruebas): detén el servidor, borra `data/respuestas.json` y vuelve a iniciarlo.

## Seguridad incluida

- La clave de calificación nunca se envía al navegador.
- La vista y la API de administración requieren la contraseña `ADMIN_PASSWORD`, que se compara en tiempo constante.
- Validación en el servidor de todos los campos y de que se respondan los 14 reactivos.
- Una respuesta por número de empleado.
- Límite de envíos por IP y escritura atómica del archivo de respuestas.
- Respaldo diario automático en `data/respaldos/`.
