---
name: baku
description: Drive Blender 5.3 through Baku (the `ba` CLI) - open a .blend once in a named session, edit it with bpy-style JavaScript in one script per round, save, render stills, contact sheets and frame ranges encoded to MP4, and judge the images. Use for any scene build, edit, animation, render or asset work done through ba.
---

# Baku

Baku keeps one warm Blender 5.3 per named session. Script it in Psychoscript (bpy-style JavaScript: `D` is `bpy.data`, `C` is `bpy.context`, no Python). Call commands in the same program with `await ba.<group>.<command>({...})`. The saved `.blend` is the source of truth.

## The loop

1. **Open once.** In the first round, `await ba.session.open({path})` opens an existing file and `await ba.session.reset({width, height, fps})` starts an empty scene: no objects, camera, light or world until you make them, and frames 1–250 until you set the range. Never open the same source file again: later rounds edit the live session.
2. **Read once.** `await ba.scene.inspect({})` gives the scene (narrow it with `type_filter`, `name_prefix`, `limit`); `await ba.scene.object_inspect({name})` gives one object. After an edit that succeeded, look at the render instead of reading again.
3. **One round is one script:** edit, `await ba.session.save({path})`, render a still or a contact sheet, return a small result, then look at the model-sized images listed in `previews` (keep the output files).
4. **Render the range** with a top-level `render.sequence` that encodes the MP4 in the same call ("Renders").
5. **Stop** with `ba --session <name> session.shutdown`. An idle session can hold GPU memory.

A round from Code Mode (in a plain shell, run the same heredoc):

```js
// @input: js <<'END'
await ba.session.open({path: '/abs/shot.blend'});   // first round only
const hero = D.objects.get('Hero');
hero.location = [1, 0, 0];
await ba.session.save({path: '/abs/shot.blend'});
const still = await ba.render.frame({path: '/abs/r1.png'});
return {luma: still.stats.mean_luma};

END
const run = await tools.shell({
  workdir: "/abs",
  command: "ba --session shot script --timeout_ms 600000 --root /abs - <<'EOF'\n" + inputs.js + "\nEOF",
});
if (run.exitCode !== 0) throw new Error(run.output);
const out = JSON.parse(run.output);
for (const p of out.previews ?? []) await tools.read({path: p});
const {result, result_file, truncated, warnings, problems} = out;
return {result, result_file, truncated, warnings, problems};
```

- **Stop on the first failure.** A failed `ba` call exits non-zero (scripts roll back by default): check `exitCode` before the next step, as the template does, and start a Bash script of `ba` calls with `set -eo pipefail`. Never render or read frames after a failed build.
- `EOF` stands alone on its line, and an empty line comes before `END`. The shell's `workdir` must already exist; on another machine, prefix `workdir` and the preview paths with its name.
- `ba script` is the CLI form of the `script.run` command (`ba describe script.run`). Its flags follow `script`: `--timeout_ms`, `--root` (absolute work directory for `fs`), `--module_paths`, `--params '{"n": 3}'` (the program reads `params.n`).
- Operators take their keyword arguments as one object: `bpy.ops.mesh.primitive_uv_sphere_add({radius: 1, location: [0, 0, 1]})`, not `f(k=v)`. `references/js.md` lists the other differences from bpy.
- Return names, counts and paths. Past 32 KiB of JSON, `result` is `null`: read `result_file` in session scratch (`result_bytes` is its size) before shutdown. If `truncated` is true, logs or the result hit `max_output_bytes` (default 4 MiB); return less.
- Check `warnings` and `problems` for writes that did not hold, scene issues and what a reopen loses.
- Through the `baku` MCP server (`ba mcp`) send the program as `code` to `script_run`; renders arrive attached. For long calls send `_meta.progressToken` and reset the client timeout on progress.

## Sessions

- Pass `--session <name>` on every call. The first scene call starts it. Check `session.info` → `gpu.enabled`, `gpu.reason` and, after initialization, `gpu.renderer` (it may be software). On Linux `gpu: auto` needs a device it can open. If Vulkan fails to start, the session falls back to CPU (Cycles only; EEVEE and Workbench need a working GPU backend).
- A session runs one command at a time. Do parallel work in a second session with another name.
- `session.open`, `session.reset` and `snapshot.restore` replace the file: get `C.scene` and `D.*` again after them (old references throw "stale").
- After a Baku update, or when a result says `daemon_stale` or a call is refused naming two protocol versions: `session.save`, then `session.shutdown`, and restart the `baku` MCP server if you use one. The next call starts the new build.
- `ba daemon list` lists the running sessions; check that a session stopped with it, not with `pgrep`.

## Scripts

- **Budget:** `--timeout_ms` (default 600000, ten minutes) counts the run's own time, its renders included and GPU queue time left out. A run past it stops with `TIMEOUT` and is rolled back, so give a long build its budget up front.
- **Save last:** put `session.save` after the round's edits (renders may follow it). A run that fails after its save leaves a file holding edits the session no longer has.
- **Rollback:** by default a failed script undoes the whole round, including an open or reset. Check `error.details.rolled_back`. `details.scene` describes the restored scene only after an open, reset or snapshot restore, or when the run started empty. Files saved during the run keep its edits (`details.saved`). Fix the error and rerun the round.
- **Probe without changing:** a read-only program leaves the scene and the file untouched, so return what you measured; never throw to probe. For a temporary change: `ba.snapshot.save({name})`, then `ba.snapshot.restore({name})`.
- **Helpers:** keep reusable functions in an ES module in the work directory. Run with `--root DIR --module_paths DIR`, write the module once with `fs.write('h.js', src)`, and from then on `import { f } from './h.js'` (a rewritten file is read again). A module imports what it uses: `import bpy from 'bpy'`, `import { Vector } from 'mathutils'`. For several directories, use `--module_paths "A:B"`.
- **fs** has `read`, `write`, `list`, `exists` and `stat`, and reads and writes text only under `--root` (and reads the module paths). To append: `fs.write(p, (fs.exists(p) ? fs.read(p) : '') + row)`.
- **Memory defaults:** `--max_objects` 2M live JS objects, `--max_strings` 4M live strings, `--max_array_length` 10M elements per array (typed too; exceeding it throws `RangeError`). Raise the limit you hit separately from `--max_heap_mb` (1024 MiB). For dense meshes use `await bulk.mesh_upload({object: ob.name, positions, face_vertices, face_sizes})`: the mesh object's name, a `Float32Array` and two `Int32Array`s.

## Renders

- Engines are `C.scene.render.engine = 'BLENDER_EEVEE'` (samples: `C.scene.eevee.taa_render_samples`) or `'CYCLES'` (`C.scene.cycles.samples`).
- **Cycles follows the scene.** A fresh scene says `CPU`. For GPU renders set `C.scene.cycles.device = 'GPU'` and save, or pass `device: 'GPU'` to `render.frame`, `render.contact_sheet` (preset `scene`) or `render.sequence` for one call. Check `device` on the frame or sequence result; `warnings` flag CPU use when a Cycles GPU is available.
- `ba.render.frame({path})` uses the scene's settings, including resolution percentage; `percentage: 50` overrides it (half width and height). Judge with `stats.mean_luma` and `stats.clipped_pct`; with `reference: '/abs/target.png'`, `result.reference` measures shift and edge distance against the image to match.
- `ba.render.contact_sheet({path, frames: [1, 24, 48]})` puts many frames in one image (`tile_width` sets the tile size); `{path, images: ['/abs/a.png', '/abs/b.png']}` tiles files you already have, and `{path, images: '/abs/frames/frame_*.png', frames: [1, 48, 96]}` picks frames from a rendered sequence. Its `cells` is the path of a JSON file whose `cells` array has `mean_luma`, `blank` and, for numbered tiles, `frame`. Tiles render at tile size, so judge size-dependent effects (bloom, glare) on a full still.
- A frame range renders from the shell, outside any script budget, for as long as it takes:
  `ba --session shot render.sequence --out_dir /abs/frames --frame_start 1 --frame_end 120 --encode_mp4 clip.mp4`
  Frames are written as `frame_0001.png`, ... `--percentage`, `--samples`, `--width` and `--height` override the scene for this call; the MP4 takes the scene's frame rate unless `--fps` says otherwise. `encode_mp4` takes an absolute path or one relative to `out_dir`; `--audio /abs/mix.wav` pads with silence or cuts to the exact video duration. Keep width and height even. Frame files already there are overwritten. Read `frames_rendered`, `steady_frame_ms`, `video_path` and `resolution` (`[width, height, percentage]`) from stdout JSON. The compact result keeps `blank_frames` and `warnings` when present. `--detail` adds `frames[]` with flat `mean_luma`, `clipped_pct` and `is_blank`.
- To work meanwhile, add `--background`, work in another session, then call `ba --session shot job.wait --job_id <id>` once. Without `--timeout_ms` it waits until the job ends. Check `state`; on success read `result`. Never sleep or poll. Jobs are top-level only, outside `script.run`.
- GPU renders queue for a machine-wide slot themselves (`gpu_wait_ms`), with no deadline. Don't wrap renders in a lock. To stop a render, use `job.cancel` or `session.shutdown`, never kill the client.
- The first render can spend seconds to minutes compiling shaders. Judge speed by `steady_frame_ms`, not by total time divided by frames.

## Camera

- `ba.camera.project({objects, occlusion: true})` measures without rendering; pass `exact: true` for the mesh's own outline (without it, bounding-box corners are projected, a looser box). Each row of `objects` has `in_frame`, `pixels: [x0, y0, x1, y1]` (from the top left), `frame_coverage`, `cropped` (the frame edges it crosses) and `occlusion` (`unoccluded_fraction`, `occluders`).
- `ba.camera.fit({objects, fill: 0.6, apply: true})` centres and frames the subjects (aim first); without `apply` it only reports. Name the subjects, not the floor or table they stand on, or the large object sets the framing. To match a target image's camera, see `references/scene.md`.
- Aim a camera: `cam.rotation_euler = Vector(target).sub(cam.location).to_track_quat('-Z', 'Y').to_euler()`.

## Traps

| You see | Do |
|---|---|
| A keyed shutter is ignored | `C.scene.frame_set(N)` before `await ba.render.frame({path})`; `render.sequence` uses the last evaluated shutter for the range |
| A per-frame shader value makes some EEVEE frames take 30-60 s | Read it through an Attribute node from a keyed scene property (`references/animation.md`) |
| `warnings`: "an F-curve animates it" | The key wins at the next frame change: `keyframe_insert` the value, or change the key |
| A keyed custom property moves in whole steps | It was made an INT: create it non-integer first (`C.scene['k'] = 0.5`), then set and key it |
| A write is refused | Read the message: unlink a linked socket, remove the driver, use a finite value in range or pick a writable property |
| An error has `details.fix` | Apply it; retry only when `retryable` is true |
| A local import fails | Check `--module_paths`; `ba script FILE` also searches beside the file |
| Glass or water renders black in EEVEE | Turn on `material.use_raytrace_refraction` and `C.scene.eevee.use_raytracing` |
| EEVEE sun and sky go black | An absorbing world volume turns suns off: put haze in a mesh volume |
| `matrix_world` is out of date | `C.view_layer.update()` after writing location, rotation or scale |

## Look up, don't guess

`ba describe <command>` with the command's full name (`ba describe script.run`, `ba describe render.sequence`) prints its parameters (`--full` adds the result schema), `ba search <words>` finds a command, `ba --session <name> schema.describe <RNA type>` uses a live session to list a Blender type's properties and sockets (`Scene`, `SceneEEVEE`, `CompositorNodeGlare`; scripts have no `bl_rna`), and `ba guide` is the full reference. On the CLI, array and object parameters take JSON (`--frames '[1, 24]'`). An enum property takes its identifier string (`'1'`, `'BLENDER_EEVEE'`), even where `schema.describe` prints a number. `ba.scene.validate({})` lists the scene's health problems (drivers, missing images or materials) before a final save. Load a reference file when the task needs it:

- `references/js.md`: JavaScript for bpy users (collections, mathutils, operators, ID properties) and Blender 5.3 changes (sockets, the compositor, drivers).
- `references/animation.md`: actions, slots and keys, bulk keyframes, per-frame shader values, hiding over time.
- `references/scene.md`: appending and linking from library files, asset catalogs, matching a target image's camera.