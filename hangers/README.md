# Foto dei capi su gruccia (per lo showroom 3D)

Nel video il realismo viene da qui: ogni capo è una **foto del capo vero appeso a una gruccia**,
non una modella. Lo showroom è già pronto: basta mettere le foto in questa cartella.

## Come devono essere le foto

- **PNG con sfondo trasparente** (anche WebP va bene: se metti `mod1.webp` e `mod1.png`, usa il WebP).
- Inquadratura **frontale**, capo dritto, **gancio della gruccia in alto al centro**.
- I bordi trasparenti vengono tagliati in automatico: la punta del gancio finisce sulla barra.
- Almeno **1500 px di altezza**.
- Luce morbida dall'alto, senza ombre portate sullo sfondo (le ombre le fa lo showroom).

## Come collegarle

In `showroom-data.js`, aggiungi `hanger` (e se vuoi `height`, l'altezza reale in metri dal gancio all'orlo):

```js
{ id: 'look-01', img: 'mod1.png', hanger: 'hangers/look-01.png', height: 1.0, box: [...], pieces: [...] },
```

Con `hanger` lo showroom non ritaglia più la foto della modella e non disegna la sua gruccia 3D:
usa la tua foto intera, appesa alla barra per il gancio. `img` resta come foto di riserva.

## Ottenerle

**Opzione A, la migliore:** fotografare i capi veri su una gruccia nera davanti a un fondo neutro,
poi scontornare (Photoshop, remove.bg, Canva "Rimuovi sfondo").

**Opzione B, come nel video (Google Flow / Gemini "Nano Banana"):** carica la foto della modella
(`mod1.png` ecc.) e usa un prompt come questo, uno per capo:

> Using the attached photo as the exact reference, show ONLY the [cropped bomber jacket] on its own,
> hanging on a slim matte black hanger, front view, centered, no person, no mannequin.
> Keep the exact fabric, color, stitching, zips, hardware and proportions of the original garment,
> do not redesign or add details. Natural drape with soft gravity folds, as if hanging in a store.
> Studio product photo, soft overhead light, plain light grey seamless background,
> full garment visible from the hook to the hem, sharp, photorealistic, 4:5 vertical.

Poi rimuovi lo sfondo e salva in questa cartella.

Attenzione: con l'AI **controlla ogni immagine accanto al capo vero**. Sono prodotti in vendita,
quindi colori, tessuto e dettagli devono corrispondere a quello che il cliente riceve.

Per i look con più pezzi (es. giacca + camicia + pantalone) puoi:
- appendere solo il pezzo principale (la scheda elenca comunque tutti i pezzi), oppure
- creare una voce per ogni pezzo, ognuno sulla sua gruccia.
