# Runs inside the sandbox image (mounted at /opt/export_glb.py).
# Usage: blender -b <file> --disable-autoexec --python /opt/export_glb.py -- <out.glb>
import sys
import bpy

out = sys.argv[sys.argv.index("--") + 1]
bpy.ops.export_scene.gltf(
    filepath=out,
    export_format="GLB",
    export_apply=True,  # bake modifiers into the mesh
    export_yup=True,  # deliver Y-up so the browser needs no axis fix
)
