# JavaScript for bpy users

Everything not listed here is spelled as in bpy: `coll['name']`, `coll[0]`, `ob['prop']`, `bpy.ops.x.y(...)`.

| bpy | Baku |
|---|---|
| `f(k=v)` | `f({k: v})`: `ob.keyframe_insert('location', {index: 2, frame: 10})` |
| `coll.get('keys')`, a computed name | `coll.get(name)`: collection methods (`keys`, `get`, `find`, `new`, `length`) win over item names; a missing key is `null` |
| `for name, item in coll.items()` | `coll.items()` gives `[name, item]` pairs; `Array.from(coll)` makes an array of the items |
| several return values | a JS array: `const [hit, loc, norm, idx, ob, mat] = C.scene.ray_cast(C.evaluated_depsgraph_get(), origin, direction)` |
| `m @ v` | `m.matmul(v)`, `q.matmul(r)`: there is no operator overloading |
| `v * 2`, `v + u` | `v.mul(2)`, `v.add(u)`, `v.sub(u)`, `v.div(2)`, `v.dot(u)`, `v.cross(u)`; `v * 2` throws |
| `len(v)` | `v.toArray().length` (`v.length` is the magnitude, as in bpy) |
| `Vector((1, 2, 3))` | `Vector([1, 2, 3])`, `Matrix(ob.matrix_world)`, `Euler`, `Quaternion`, `Color`: called without `new` |
| `ob.matrix_world` | a Matrix: `m[r][c]`, `.translation`, `.decompose()`, `.inverted()`; `m[r][c] = x` and `.translation = v` write through to the object |
| `ob.keys()` | `ob.keys()` (`Object.keys(ob)` is empty); `delete ob['k']` or `ob.pop('k')` |
| `with context.temp_override(...): bpy.ops.object.join()` | the context goes as the operator's second argument, with the keys `active_object`, `object` and `selected_objects`: `bpy.ops.object.join({}, {active_object: ob, selected_objects: [ob, other]})`; for a mode use `bpy.ops.object.mode_set` |
| `bpy.path.abspath('//tex.png')` | the same; `relpath`, `basename`, `ensure_ext`, `clean_name` too |
| `world_to_camera_view` | `import { world_to_camera_view } from 'bpy_extras.object_utils'` |

- **Identity:** lookups of the same object agree (`ob === D.objects.get(ob.name)`). Compare `.name` across a reload.
- **Typos fail:** `ob.locaton = v` is refused because it is near a property name; `ob['locaton'] = v` sets an ID property, as in bpy.
- **ID properties:** a new property set to a whole number (`2` or `2.0`, the same number in JS) is an INT; an existing FLOAT stays FLOAT. Create a float property with a non-integer value first. `ctrl['k'] = v` tags the owner for drivers.
- **Bulk data:** `foreach_get`/`foreach_set` take typed or plain arrays (vertices, UVs, shape keys, `Image.pixels`, `keyframe_points`). `bulk.mesh_upload`, `bulk.vertex_groups` and `bulk.vertex_group_weights` take typed arrays; `ba describe bulk.<name>` gives their shapes.
- **Smooth shading:** `ob.data.shade_smooth()` (`shade_flat()` back).
- **Operators that run Python are refused.**

## Blender 5.3

- Address sockets by name, never by index. Use `Subsurface Weight`, `Specular IOR Level`, `Emission Color` and `Emission Strength` (default 0).
- A polymorphic node repeats socket names: set `mix.data_type = 'RGBA'`, then `mix.inputs.get('A')`, `.get('B')` and `outputs.get('Result')` give the enabled sockets.
- Writing to a linked socket is refused: remove the link first (`nt.links.remove(link)`).
- Drivers: expressions up to 255 bytes, simple ones only (no Python); `drivers.new` makes an AVERAGE driver that ignores its expression until `driver.type = 'SCRIPTED'`.
- Geometry Nodes modifier inputs: `mod.properties.inputs[sock.identifier].value`; `mod['Socket_2']` is gone.
- The compositor is a node group on the scene; there is no `scene.node_tree`:
  ```js
  const t = D.node_groups.new('Comp', 'CompositorNodeTree');
  t.interface.new_socket({name: 'Image', in_out: 'OUTPUT', socket_type: 'NodeSocketColor'});
  const rl = t.nodes.new('CompositorNodeRLayers'), out = t.nodes.new('NodeGroupOutput');
  // ... nodes between rl.outputs.get('Image') and out.inputs.get('Image')
  C.scene.compositing_node_group = t;
  ```
  Compositor node settings are input sockets: `glare.inputs.get('Size').default_value = 0.5` (a 0–1 factor). A menu socket takes the name shown in Blender's UI: `glare.inputs.get('Type').default_value = 'Bloom'` (not `'BLOOM'`). EEVEE has no bloom setting: bloom is this Glare node.
- The compositor's Image Coordinates and Image Info nodes give constant defaults unless their Image input is linked.
- `Object.field` is `null` until the object has a force field: `bpy.ops.object.forcefield_toggle()` on the active object first.