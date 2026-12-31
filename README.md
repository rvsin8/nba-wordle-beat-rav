# Beat Rav

**[Play Beat Rav](https://beat-rav.rvsin8.chatgpt.site)** · Anyone with the link can play. No sign-in required.

Pick five different NBA players, one per position. Each miss narrows the next search by draft year. A correct player stays on the court. Solve all five in five guesses.

- **Daily** uses the New York calendar date when the game opens. Reload the page for the next day’s challenge.
- **Rav’s five** preserves the original handpicked lineup.
- **Practice** starts a new team after a win or loss.

Draft years and data exceptions are in [DRAFT-SOURCES.md](DRAFT-SOURCES.md). The roster includes 119 distinct players with 125 position assignments. Six players can play two positions.

### Run the React game

Use Node.js 22 or 24 and npm. From the project root, run `npm ci` and `npm run dev`. Run `npm run typecheck` for strict TypeScript and unused-source checks, `npm test` for the Vitest suite, and `npm run build` for the static production build in `dist/`.

### Browser checks

After a build, install Python Playwright with `python -m pip install playwright==1.56.0` and `python -m playwright install chromium webkit`. Run `python tests/browser_smoke.py chromium` and `python tests/browser_smoke.py webkit`. Each check serves the production files locally, plays at 390 and 1280 pixels, restores a pick across reload, follows a draft clue and enters a new practice game. These are emulated viewports.

### Design notes

The game saves picks and guesses per challenge in browser storage. If a write fails, a notice explains that progress stays in the current tab. Switch freely between modes. Reloading can lose unsaved changes. The practice seed and picks now save together. Copying a result shares the score progression without the answers. Answers are computed in the browser, so this is a casual puzzle. Competitive standings would require server-side scoring.

### Other versions

The [original Figma game](https://wad-fruit-43810071.figma.site/) is published separately. The [Scout’s Clipboard experiment](https://github.com/rvsin8/nba-wordle-beat-rav/tree/ux/scouting-report-dec21) is a separate Python prototype tied to the older roster format.
