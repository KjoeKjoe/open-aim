# Bind 5v5 practice

In a source checkout, run npm ci in app once, then npm start. Close the optional import dialog. Choose **5v5 · Bind**, select a difficulty, and click **Start match**. Click the native start screen to capture the mouse.

- Use your Open Aim movement and aim settings. Hold F in the gold zone for two seconds to link or four to break. Teal dots are teammates. Red dots are opponents. White is you.
- The match bar shows health, team counts and the round clock. The host drill also displays a separate training timer and score.
- Sites alternate each round. Defenders win if time expires before a link. A link counts down for 30 seconds. Eliminating attackers after a link still requires breaking it.
- First to 13 wins. Teams swap after round 12. Escape opens the host menu to leave. Restarting training resets the whole match.

## Implementation and limits

The host registers an in-memory training scene and inserts hooks into the local 1.5.4 simulation when served. The original map files and training set stay unchanged. Bot movement uses a local ground and visibility grid. Bot attacks are simulated using sight checks and difficulty-dependent timing and probabilities. Bot hits do not have the same audiovisual feedback as player hits. All bots use the host model, so use the radar to distinguish teams. This is single-site practice per round with no economy or site selection.

After rebuilding scenarios, run node five.test.cjs from app. Recheck the runtime hooks whenever the host bundle changes.
