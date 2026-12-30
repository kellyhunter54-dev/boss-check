# Boss Check

A personal gear planner and boss calculator for MapleStory: Idle RPG. Enter your stats and gear, pick a boss, and see whether your set can clear it. It also finds the best set from what you own.

Open `index.html` in a browser. There is nothing to install or build.

| File | What it holds |
| --- | --- |
| `data.js` | Bosses, weapons, artifacts, companions, abilities, potential, Star Force |
| `skills.js` | Skill lists by class |
| `engine.js` | Damage formula and the set finder |
| `scan.js` | Works out which game window is open and reads stats, equipment and artifacts with Tesseract.js, in the browser |
| `app.js`, `style.css` | The pages |

Your data is saved in your browser only. Use **Data and backup** to copy it elsewhere.

## Sources

- Damage formula: [Nexon's Battle System Guide](https://maplestoryidle.nexon.com/en/guide)
- Item data (`data.js`, `skills.js`): adapted from the [MapleStory Idle RPG Wiki](https://idle.maplestorywiki.net/), [CC BY-NC-SA 3.0](https://creativecommons.org/licenses/by-nc-sa/3.0/). Those two files carry the same license.
- Boss stats: [MapleIdle.gg](https://mapleidle.gg/database/chapters)
- Fonts: THICCCBOI and Geist, SIL Open Font License 1.1

Fan project, not affiliated with Nexon.
