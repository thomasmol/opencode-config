# Animation

## Actions, slots and keys

```js
ob.animation_data_create();
ob.animation_data.action = D.actions.new('walk');
const fc = ob.animation_data.action.fcurve_ensure_for_datablock(ob, 'location', {index: 2});
fc.keyframe_points.add(n);
fc.keyframe_points.foreach_set('co', co);   // 2n floats: frame, value, frame, value, ...
fc.update();                                // recalculates handles once, at the end
```

- `fcurve_ensure_for_datablock` makes the action's slot and binds it. An action that already has slots binds none: set `ob.animation_data.action_slot = act.slots[0]` (`action_suitable_slots` lists candidates). A slot's name is where it was made, not what it is bound to.
- Blender 5.x actions have no `act.fcurves`: read curves at `act.layers.get(0).strips.get(0).channelbag(act.slots.get(0)).fcurves`.
- For a few keys, `ob.keyframe_insert('location', {index: 0, frame: 12})` keys the current value.
- New keys are BEZIER (CONSTANT on booleans): set `keyframe_points[i].interpolation` for anything else. Handles you write survive `update()` only as FREE handles.
- Hide over time with keyed `hide_render` (what renders obey) or `hide_viewport`, never with scale.
- A write to an animated property holds only until the next frame change, and `warnings` names it: key the value to keep it.

## Keyed render settings

For a keyed `C.scene.render.motion_blur_shutter`, use `C.scene.frame_set(N); await ba.render.frame({path})` for each frame. Both `render.frame({frame: N})` alone and `render.sequence` use the last evaluated shutter. If it changes between shots, set the first frame of each shot and render that range separately.

## Per-frame shader values

EEVEE bakes a keyed Value node, or a keyed unlinked socket, into the compiled shader. When a key makes a node drop out (multiply or divide by 0, Mix Shader factor 0 or 1, a Switch), that frame recompiles the shader: 30-60 s instead of a few. Read every animated shader value from a keyed scene property through an Attribute node instead:

```js
const sc = C.scene;
sc['pulse'] = 0.5;                                   // create it as a FLOAT
sc['pulse'] = 0;   sc.keyframe_insert('["pulse"]', {frame: 1});
sc['pulse'] = 1;   sc.keyframe_insert('["pulse"]', {frame: 48});
const nt = mat.node_tree;
const at = nt.nodes.new('ShaderNodeAttribute');
at.attribute_type = 'VIEW_LAYER';
at.attribute_name = 'pulse';
nt.links.new(at.outputs.get('Fac'), emission.inputs.get('Strength'));
```

One property per animated value; the shader compiles once for the whole range. For a colour, key a 0-1 property and read it into the `Factor` of a Mix node (`data_type = 'RGBA'`) between the two colours. A property created from a whole number is an INT and rounds every key.