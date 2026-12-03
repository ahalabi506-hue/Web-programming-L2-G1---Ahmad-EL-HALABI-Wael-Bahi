# Switchyard

A local web app for writing and playing branching fiction. An author writes scenes and connects them with choices. A reader follows one choice at a time. The included Paris night-train story, *The Last Announcement*, has eight scenes, ten choices, and three endings.

[Watch or download the screen recording](demo/switchyard-demo.mp4) · [Five-minute defense and code walkthrough](docs/defense.md) · [Verification runs](../../actions/workflows/verify.yml)

## Run from a clean clone

Use **Node.js 24 LTS** and npm. Run these commands in Terminal.

```sh
git clone https://github.com/ahalabi506-hue/Web-programming-L2-G1---Ahmad-EL-HALABI-Wael-Bahi.git
cd Web-programming-L2-G1---Ahmad-EL-HALABI-Wael-Bahi
npm install
npm run setup
npm start
```

Open **http://127.0.0.1:3000**. Press Ctrl+C in Terminal to stop the server. With nvm installed, `nvm install` in the project directory selects the Node major in `.nvmrc`.

Setup generates Prisma Client, applies the committed migration, and seeds an empty library. Repeating setup preserves existing stories. The default database is `prisma/switchyard.db`. To use another file, set `DATABASE_URL` to an absolute SQLite URL such as `file:/tmp/switchyard.db` for both setup and start. Set `PORT` to change the listening port.

## Try it

1. On **Story library**, choose **Play story**. At *Platform four*, select **Find the station office**, then **Take the stairs to the street** to reach *Morning service*.
2. Choose **New story** to make a draft. Add scenes, write their text, and mark the last one as an ending. In each earlier scene, give a choice a label and select its destination.
3. In **Story details**, set the start scene and save. **View route map** draws the choices and lists their labels. **Publish story** checks the graph and names any scenes that need attention.

## Team and contributions

**Ahmad El Halabi and Wael Bahi** are the project pair. The initial implementation, automated tests, recording workflow, and defense notes were produced with OpenAI Codex. The repository was supplied through Ahmad’s GitHub account. Individual student-authored feature work has yet to be documented.

The following is a proposed feature split for hands-on work and rehearsal. Record each person’s actual changes here after they have made and committed them under their own account.

| Partner | Proposed feature work across the stack | Code to trace |
| --- | --- | --- |
| Ahmad El Halabi | Story and scene data, editor forms, graph validation and publication | `prisma/schema.prisma`, `src/stories.js`, `src/graph.js`, `public/js/story.js`, `public/js/scene.js` |
| Wael Bahi | Directed choices, stored playthroughs, choice editor and player | `prisma/schema.prisma`, `src/scenes.js`, `src/plays.js`, `public/js/scene.js`, `public/js/player.js` |

## Implementation and assessment

**Technical target: level 18.** The app includes all four screens, server-validated CRUD, HTTP error handling, persisted playthroughs, same-story choice validation, graph validation, and a searchable, paginated library. Page size defaults to 12 in the API and caps at 50. The browser requests 8. The unit and HTTP tests run with `npm test` after setup. Extras include the route diagram, keyboard-accessible controls, focus management and live feedback.

The setup and HTTP checks run in GitHub Actions on Node 24. Tests create a temporary SQLite database, migrate it, exercise the actual Express server on an ephemeral port, and remove the database when done.

### Why these data relationships?

| Foreign key | On delete | Effect and reason |
| --- | --- | --- |
| `Scene.storyId → Story.id` | Cascade | Removing a story removes the scenes it owns. |
| `Story.startSceneId → Scene.id` | SetNull | Deleting the opening scene leaves the manuscript available for repair. The server verifies that the replacement belongs to this story. |
| `Choice.fromSceneId → Scene.id` | Cascade | An outgoing choice loses its source when that scene disappears. |
| `Choice.toSceneId → Scene.id` | Cascade | Incoming links disappear with their destination. The author sees any resulting dead ends at publication. |
| `Playthrough.storyId → Story.id` | Cascade | A deleted story has no playable sessions. |
| `Playthrough.currentSceneId → Scene.id` | Cascade | Removing the exact scene a reader is on expires that play. Its URL then returns 404. |

Prisma needs different relation names for scene membership and the designated start. It also needs to distinguish each choice’s source from its target. The optional start pointer gives a story a single opening slot and lets the author create a story before its first scene. Setting the start to a scene belonging to another story returns 400.

### What the server enforces

- **Choice ownership.** On create and retarget, the server resolves both endpoints and compares their `storyId`. A mismatch returns 400 and rolls back the edit. Endings have no outgoing choices.
- **Move legality.** The request supplies a choice ID. In one transaction the server reads the playthrough, compares the choice’s source to the stored position, and writes the destination only on success. An existing choice from the wrong scene returns 409 because it conflicts with the current play state. A malformed ID returns 400. A nonexistent play or choice returns 404.
- **Publication.** An iterative depth-first traversal follows outgoing edges from the start. A visited set stops cycles. A second scan identifies non-endings with no choices. A refused publication returns 409 with `missingStart`, `unreachable`, and `deadEnds`. The two arrays contain IDs and titles. A cycle is legal under the assignment’s rules, even if a reader could keep looping.
- **Editing a published story.** A mutation and its return to draft share one transaction. New plays require publication. Existing plays keep their positions and pause until the author publishes again. Two independent playthroughs may be on different scenes.

### API at a glance

| Method | Path | Purpose |
| --- | --- | --- |
| GET, POST | `/api/stories` | List or create. GET accepts `q`, `published`, `page`, `perPage`. |
| GET, PATCH, DELETE | `/api/stories/:id` | Read a story with scenes, edit its metadata/start, or delete it. |
| POST | `/api/stories/:id/publish` | Validate and publish. |
| GET, POST | `/api/stories/:id/scenes` | List or add scenes. |
| GET, PATCH, DELETE | `/api/scenes/:id` | Read, edit or remove a scene. |
| POST | `/api/scenes/:id/choices` | Create `{ "label": "Board", "toSceneId": 2 }`. |
| PATCH, DELETE | `/api/choices/:id` | Relabel, retarget or remove a choice. |
| POST | `/api/plays` | Start a published story with `{ "storyId": 1 }`. |
| GET | `/api/plays/:id` | Return the stored position and currently available choices. |
| POST | `/api/plays/:id/choices` | Choose with `{ "choiceId": 3 }`. |

Creates return 201. Successful reads, updates, moves, and publication return 200. Deletes return 204 with an empty body. The browser checks `response.ok` and skips JSON parsing on 204. Unknown URLs pass through the final 404 layer. The four-argument error middleware maps Prisma P2002 to 409 and P2025 to 404.

## Demonstration and limits

The captioned recording creates *The Night Ticket*, shows its failed publication, repairs it, plays it to an ending, and sends an illegal move through an HTTP client. The packet visible on screen is a real request to Express. The final GET reads the unchanged scene from SQLite.

To make a fresh recording, install FFmpeg (including ffprobe), run `npx playwright install chromium` after setup, then `npm run demo:record`. The recorder creates an isolated database and writes `demo/switchyard-demo.mp4`. Its GitHub Actions workflow also checks the duration and saves the video.

The project assumes one author at a time. It runs locally and keeps one editable version of each story. Deleting the currently occupied scene expires the play. Individual contribution evidence and the in-class defense are the remaining pair responsibilities.
