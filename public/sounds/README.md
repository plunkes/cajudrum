# Drop your samples here

Cajudrum reads `packs.json` (next to this file) and loads audio by path.
No code changes are needed to add sounds.

## Convention

```
public/sounds/<packId>/<instrumentId>/<timbreId>.<ext>   # .wav or .mp3
```

Example for the shipped `default` pack:

```
public/sounds/default/surdo1/open.wav
public/sounds/default/surdo1/muffled.wav
public/sounds/default/caixa/hit.wav
...
```

## Steps

1. Add (or record) short one-shot samples, ideally mono, 44.1 kHz.
2. Save them at the path referenced by the timbre's `file` field in
   `packs.json` (add a `timbres` entry, or a whole `instruments` entry, to
   introduce new ones).
3. Reload the app.

A referenced file that is missing does **not** crash anything — that stroke is
silent and its track shows a ⚠ hint until the file exists.

See the project README ("Adding sounds & instruments") for full detail.
