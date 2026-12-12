# Scene: libraries and cameras

## Append or link from a library .blend

```js
const got = D.libraries.load(LIB, {collections: ['Hero']});   // editable copies
C.scene.collection.children.link(got.collections[0]);          // nothing is placed for you
const over = D.libraries.load(LIB, {collections: ['Hero'], link: true, override: true});
// linked, with an editable override already in the scene; not_in_scene names what stayed in the file only
```

- Always name what to load (`collections`, `objects`, `materials`, ...). To see what a file holds, `D.libraries.load(LIB, {assets_only: true})` lists its assets and catalogs; with no second argument it lists every data-block. An empty selector throws. Not `bpy.ops.wm.append`.
- `LIB` must be another file: loading the open `.blend` into itself is refused ("cannot use current file as library").
- Edits to override data Blender keeps no override for are lost on reopen (a `copy()` of it, a custom property not marked `property_overridable_library_set('["k"]', true)`); `session.save` reports them in `problems`. Make such data local, or mark the property.
- Catalogs: `D.libraries.catalog(asset, 'cast/ada')` sets one, `D.libraries.catalog(asset)` reads it (`null` when unmarked). Catalogs live in a file beside the `.blend`: save, mark, save again.

## Match a target image's camera

1. **Place it from points:** pick 4 or more world points you can see in the target (6 or more, not on one plane, to solve the lens too) and the pixels they show at, from the top left at render size:
   `await ba.camera.fit({points: [{world: [0, 0, 0], pixel: [256, 300]}, {object: 'Lamp', pixel: [80, 120]}, ...], solve: 'pose', apply: true})`
2. **Sharpen from images:** render the current camera, then `await ba.camera.fit({reference: '/abs/target.png', render: '/abs/round.png', solve: 'pose', apply: true})`. It refines a camera that is already close; repeat render and fit.
3. **Judge by the render:** `ba.render.frame({path, reference: '/abs/target.png'})` and its `result.reference` shift and edge distance. `camera.fit`'s `rms_px` says whether its solve converged (a fraction of a pixel) or not (several pixels), not whether the view matches.

`camera.project` does not trace mirrors.