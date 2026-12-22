# ASCII world

A small night world drawn entirely in coloured text characters. Walk through swaying grass to a
pond that mirrors the sky, stone lanterns, drifting paper lanterns and fireflies. Three standing
stones each hold a line from Miyamoto Musashi's *Dokkōdō* (1645).

The 3D scene is ordinary [Three.js](https://threejs.org). It is drawn small, about two pixels
per character, and a shader of our own turns every cell into one character: brighter cells get
heavier characters, and each keeps the colour of the scene. The characters are measured in the
browser's own monospace font when the page starts.

```
npm install
npm run dev      # then open the address it prints
npm run build    # static site in dist/
npm run check    # self-check of the world's shape
```

| Key | Action |
|---|---|
| click | start walking (captures the mouse) |
| W A S D or arrows | move |
| mouse | look around |
| Shift | run |
| + and - | bigger or smaller characters |
| Esc | let go of the mouse |

Needs a keyboard and mouse; there are no touch controls yet.

The English lines are a translation made for this project from the public-domain original.
