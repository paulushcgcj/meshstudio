# Pinned Blender for headless .blend -> .glb conversion.
# The apt library list covers Blender's common runtime deps on a slim base.
FROM debian:bookworm-slim
ARG BLENDER_VERSION=4.2.3
RUN apt-get update && apt-get install -y --no-install-recommends \
      curl xz-utils ca-certificates libxi6 libxxf86vm1 libxfixes3 \
      libxrender1 libgl1 libegl1 libxkbcommon0 libsm6 \
 && rm -rf /var/lib/apt/lists/* \
 && curl -fsSL https://download.blender.org/release/Blender4.2/blender-${BLENDER_VERSION}-linux-x64.tar.xz \
    | tar -xJ -C /opt \
 && ln -s /opt/blender-${BLENDER_VERSION}-linux-x64/blender /usr/local/bin/blender
COPY export_glb.py /opt/export_glb.py
ENTRYPOINT ["blender"]
