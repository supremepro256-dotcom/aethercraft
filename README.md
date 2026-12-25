# AETHERCRAFT

A next-gen WebGL2 voxel building, crafting, and exploration sandbox running directly in any modern web browser with zero external dependencies.

## Features
- **Console-Grade WebGL2 PBR Engine**: 85 procedural 32×32 PBR materials (`TEXTURE_2D_ARRAY` with albedo, Sobel normal maps, roughness/specular/emissive), real-time directional PCF soft shadows, 4-corner smooth AO, BFS skylight & warm block-light propagation, dynamic handheld torchlight, HDR bloom, volumetric sun shafts, 3D drifting clouds, and ACES filmic tone mapping.
- **Realistic Underwater Engine**: Chromatic animated sun caustics, Snell's Window underside water refraction, Beer-Lambert depth absorption, volumetric underwater sunbeams, rising air bubbles, swaying waterlogged kelp, coral reefs, and schooling animated tropical reef fish.
- **7 Biomes & 8 Discoverable Structures**: Emerald Highlands, Alpine Snowpeaks, Sunbaked Dunes & Red Mesa, Sakura Blossom Grove, Amber Autumn Woods, Coral Archipelago, and Obsidian Caldera — featuring Watchtowers, Woodland Outposts, Sun Temple Pyramids, Sakura Pagodas, Waystone Ruins, Alpine Bridges, Sunken Prismarine Sanctums, and Underground Crystal Vaults with loot chests.
- **Crafting, Smelting & Survival/Creative**: Empty-handed Survival progression or Creative Architect flight mode, 45+ recipes (2×2 pocket + 3×3 Workbench + Recipe Book), real-time Smelting Furnaces, Storage Chests, TNT explosions, climbable ladders, interactive doors, and procedural Web Audio SFX & ambient music.
- **Built-In World Sharing**: Shareable world seed/location links (`?seed=...`), compact share codes, `.json` full-world build export/import, and HD PNG snapshots.

## Controls
- `W A S D` Move · `Shift` Sprint · `Space` Jump (double-tap to Fly in Creative)
- `Mouse` / Click-Drag / `Arrow Keys` Look
- `Left-Click` / `F` Break · `Right-Click` / `R` Place / Interact / Eat
- `1`–`9` / Scroll Hotbar · `E` Craft & Inventory · `M` Exploration Atlas · `V` Camera · `H` Photo Mode · `Esc` Menu

## Rebuild Single-File Bundle
```bash
node build.mjs
cp dist/aethercraft.html index.html
```
