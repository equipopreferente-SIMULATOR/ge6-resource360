# GE6 RESOURCE 360° — Paquete para usar fuera de Claude
Desarrollado por Luis Efrén Álvarez Ramos. © 2026 Luis Efrén Álvarez Ramos. Todos los derechos reservados.

## Abrirlo con máximo detalle de mapa (recomendado)
1. Descomprime el ZIP en una carpeta de tu ordenador.
2. Abre `index.html` con **Microsoft Edge** o **Google Chrome** (doble clic o arrastrándolo a la ventana).
3. Con conexión a internet, los mapas usan el **IGN en directo**: ortofoto PNOA, carreteras, topográfico y callejero
   **hasta zoom 19** (calles con nombre, números de portal, vehículos, caminos). El relieve 3D usa Terrain Tiles (AWS).
4. Sin conexión, usa la cartografía incluida en la carpeta `tiles` (hasta zoom 14). Al abrir con doble clic, el
   navegador puede bloquear esa copia local: en ese caso sirve la carpeta con un servidor local (ver abajo).
Edge en Windows ofrece además las voces «Natural» (por ejemplo, Álvaro), las más realistas para los avisos.

## Servidor local (opcional)
Para trabajar sin internet o con la clave de Google Maps: dentro de la carpeta ejecuta `python -m http.server 8080`
y visita http://localhost:8080. Para un aula, copia la carpeta en un servidor web con HTTPS.

## Base de datos
Sin servidor propio, los datos se guardan en IndexedDB del navegador (persisten en ese equipo).
Exporta/importa copias JSON en Configuración. La base compartida entre varios equipos y el modo examen
con autenticación requieren el servidor previsto para la siguiente entrega.

## Google Maps Platform
1. Crea un proyecto en Google Cloud, activa Maps JavaScript API, Places API (New), Geocoding API y Routes API.
2. Crea una clave de navegador restringida por referente HTTP (tu dominio) y por esas APIs.
3. Fija cuotas diarias por API y alertas de presupuesto en la consola.
4. Pega la clave en Configuración › Google Maps Platform (se guarda solo en ese navegador).
La aplicación aplica además límites diarios propios (Configuración › Límites).

## openrouteservice (opcional, recomendado)
Necesario para isócronas por red viaria, rutas de vehículos pesados con restricciones y evitar cortes.
Clave gratuita en openrouteservice.org (límites diarios del servicio). Datos © OpenStreetMap.

## Capas IDECanarias / GRAFCAN
URL y nombre de capa WMS configurables. Si una capa no carga, la aplicación lo avisa y mantiene los límites IGN.

## Rutas y búsqueda de direcciones (sin clave)
- OSRM: por defecto se usa el servidor público de demostración (router.project-osrm.org), solo perfil de coche y
  uso ligero según su política. Para una clase entera, instalad un servidor OSRM propio con el extracto de Canarias de
  OpenStreetMap y escribid su dirección en Configuración › OSRM.
- Geocodificación: CartoCiudad (IGN/CNIG; direcciones, carreteras y puntos kilométricos) y Nominatim (OpenStreetMap;
  máximo 1 consulta por segundo según su política). Si no hay resultados, el simulador no inventa coordenadas.
- Mapas: ortofoto PNOA, Mapa Topográfico Nacional e IGN Base (IGN, CC BY 4.0), OpenStreetMap, IDECanarias.
  Relieve 3D: Terrain Tiles (AWS Open Data). Todo gratuito con atribución.
