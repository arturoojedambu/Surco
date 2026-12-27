# Surco

Pon una canción en Spotify y lee al lado qué significa, quién toca cada cosa, cómo se grabó y en qué fijarte al escucharla.

## Qué hace
- Reconoce la canción que suena en tu Spotify y abre su ficha.
- Biblioteca de fichas agrupada por discos, con buscador y enlace propio para cada canción.
- Se instala en el móvil o el ordenador y las fichas se pueden leer sin conexión.

## Cómo está hecha
HTML, CSS y JavaScript sin dependencias ni servidor, en GitHub Pages.

| Archivo | Para qué |
|---|---|
| `index.html`, `app.js` | La página |
| `config.js` | Nombre y Client ID de Spotify |
| `fichas.json` | Las fichas |
| `instalar.js` | Tarjeta para instalar la app |
| `sw.js`, `manifest.webmanifest` | Instalación y lectura sin conexión |

El acceso a Spotify usa Authorization Code con PKCE: no hay clave secreta y el permiso se limita a ver la canción que suena. La sesión se guarda solo en el navegador de cada persona.

## Activar Spotify
1. Crea una app en https://developer.spotify.com/dashboard con **Web API** marcada.
2. En *Redirect URIs* pon la misma dirección que `direccion` en `config.js`, con la barra final.
3. Copia el *Client ID* en `config.js`.
4. Añade en *User Management* a las personas que vayan a conectarse (cinco como máximo).

## Avisos
Las fichas las redacta Claude, una IA, a partir de fuentes públicas, y pueden contener errores. Cada una incluye sus fuentes. No se reproducen letras. Los datos de reproducción y las portadas proceden de Spotify, que no participa en este proyecto ni lo respalda.
