# Playground

Interactive labs for DSA, system design and interview revision. A static site with no build step.

## Console commands

Every page has a **Terminal** strip at the bottom. Click it (or press `` ` ``) and type `help`. There you can leave out `play.` and the brackets, for example `go sprint 5`; `clear` empties the screen and Esc closes it.

The same commands work in the browser console (F12, or ⌥⌘J on a Mac) as `play.help()`.

| Command | What it does |
|---|---|
| `play.help()` | List every command |
| `play.about()` | Show the developer portfolio and project GitHub links |
| `play.progress()` | Show what you have finished |
| `play.export()` | Download a progress backup |
| `play.import()` | Restore a progress backup |
| `play.reset()` | Clear all progress (asks first) |
| `play.reset('dsa')` | Clear one area: `dsa`, `system` or `revision` |
| `play.undo()` | Bring back progress from before a reset or cheat |
| `play.refresh()` | Re-download the whole site past the browser cache |

### Cheats

| Command | What it does |
|---|---|
| `play.cheat()` | Complete DSA Adventure, System Lab and Backend Sprint |
| `play.skip(10)` | Complete Backend Sprint up to day 10 |
| `play.xp(5000)` | Add XP |

### Hacks

| Command | What it does |
|---|---|
| `play.go('sprint', 5)` | Jump to a page: `home`, `dsa`, `games`, `patterns`, `hard`, `ai`, `system`, `revision`, `sprint`, `health` |
| `play.edit()` | Make the page text editable; run again to stop |
| `play.xray()` | Outline every element; run again to stop |

### Fun

| Command | What it does |
|---|---|
| `play.hack()` | Very serious hacking |
| `play.matrix()` | Green rain |
| `play.party()` | Confetti |
| `play.disco()` | Colour cycle; run again to stop |
| `play.flip()` | Upside down; run again to stop |
| `play.barrel()` | Do a barrel roll |
| `play.gravity()` | Drop the text |
| `play.coffee()` | Take a break |
| `play.joke()` | A programming joke |
| `play.sudo()` | Try it |
| `play.calm()` | Stop all effects |

Everything runs in your browser and changes only the progress saved there. Reset and cheat keep a backup, so `play.undo()` restores your real progress.
