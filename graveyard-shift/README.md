# Graveyard Shift

A 3D top-down action RPG for the phone, set in a modern city stuck at 3:13 AM. It installs to the Home Screen and plays offline.

- Drag anywhere to move. You attack by yourself when something is close.
- Big button: dodge. Small buttons: three skills and an energy drink.
- On a keyboard: WASD or arrows, Space to dodge, 1 to 3 for skills, Q to drink, E to talk or take stairs, I for the bag.

## Files

- `js/data.js`: rules and numbers (heroes, skills, gear, monsters, floors, dialogue)
- `js/level.js`: random floor plans
- `js/art.js`: every character, prop and surface, built in code
- `js/game.js`: movement, combat, loot and drawing
- `js/ui.js`: controls, menus and saving
- `js/audio.js`: sound and music, made on the fly
- `sw.js`: keeps the game on the phone for offline play

No build step. When a file is added, add it to the list in `sw.js`.

`lib/` holds three.js 0.180.0 (MIT). `fonts/` holds Pirata One and Barlow Condensed (SIL Open Font License 1.1).
