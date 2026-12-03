# Five-minute live defense

## What the project does

Think of a story as a set of rooms. A scene holds the text you read in one room. A choice is a labelled door to another room. The editor lets an author build those rooms and doors. The player remembers which room a particular reader occupies, even if they refresh the page.

In the demo, *Ticket window* has one door, **Walk to the platform**. *Platform nine* has the next door, **Board the train**. Even someone who knows the ID of **Board the train** has to reach *Platform nine* first.

## Five minutes in class

| Time | Speaker | What to cover |
| --- | --- | --- |
| 0:00–0:25 | Ahmad | Introduce the editor and player. Give the ticket-window example in two sentences. |
| 0:25–1:10 | Ahmad | Explain how a story gets a start scene, how the editor connects scenes, and how publication detects an unreachable ending. Describe the features you personally changed. |
| 1:10–2:00 | Wael | Trace a click from the choice button to the database and back. Explain how two readers can play the same story independently. Describe the features you personally changed. |
| 2:00–3:00 | Ahmad | Answer a question about the player. Use the actual comparison in `src/plays.js` and explain the 409. |
| 3:00–4:00 | Wael | Answer a question about publication. Walk the three-scene example by hand and explain the visited set. |
| 4:00–5:00 | Both | Leave time for follow-up questions. Each person should state their own understanding in their own words once they can explain the implementation. |

## An opening you can rehearse aloud

**Ahmad, about 45 seconds.** “Switchyard lets one person write a story and another person choose what happens next. In our example, you’re standing at a ticket window. You can walk to the platform, and once you’re there you can board a train. The author writes those scenes separately. Connecting them is the important part. If I write the train ending and forget to link to it, it still shows up in the editor, but a reader could never get there. When I click Publish, the server follows the choices from the opening scene. It tells me the name of the scene I’ve left out so I can fix it.”

**Wael, about 45 seconds.** “When a reader starts, the database creates a playthrough. That’s like a bookmark for this particular reading of the story. Clicking a button sends the ID of the choice. The server looks up where that choice begins and checks it against the bookmark. In the video we try to board the train while we’re still at the ticket window. The choice exists, but it belongs to the platform. The server sends back 409. We read the bookmark again and it still says Ticket window. That second read shows what actually happened in the database.”

Use the remaining opening time for one specific change each of you personally made and how you tested it.

## Follow one click through the code

1. **Browser.** In `public/js/player.js`, choosing **Walk to the platform** submits the choice ID. The form disables its buttons while the request runs. Open `public/js/ui.js` to see the shared `fetch` function and where it checks `response.ok`.
2. **Route.** In `src/app.js`, Express mounts the player router at `/api/plays`. Inside `src/plays.js`, the route is `POST /:id/choices`. The ID in the path identifies this reader’s playthrough.
3. **Database.** The server looks up both the playthrough and the requested choice. If `choice.fromSceneId !== play.currentSceneId`, it raises 409. Throwing inside the transaction prevents an update.
4. **Response.** For a legal choice, Prisma writes `choice.toSceneId` into `Playthrough.currentSceneId`. The route returns the new state. The browser reloads the play URL and renders the stored scene. Refreshing the page repeats only the read.

A concrete example with illustrative IDs: play 3 is on scene 10. Choice 22 connects scene 10 to scene 11. Choice 23 connects scene 11 to scene 12. Sending 23 first returns 409 and play 3 stays on 10. Sending 22 succeeds and moves it to 11. Now 23 is legal.

## Explain publication with paper and a pencil

Draw A → B, with C off to the side. Set A as the start and mark C as an ending. Starting at A, the server can visit A and B. It reports C under `unreachable`. B has no outgoing choice and no ending flag, so it also reports B under `deadEnds`. Add B → C and publish the same draft again. This time the traversal visits all three scenes and the dead-end list is empty.

In `src/graph.js`, `stack` holds scenes still to examine and `visited` holds IDs already discovered. Add an edge B → A and trace it again. A is already in `visited`, so the search stops after the same three scenes. With V scenes and E choices, the traversal takes O(V + E) time and O(V) additional space. For 200 scenes, the number of choices still matters.

## Likely questions

| Question | What a good answer includes |
| --- | --- |
| Why can’t I jump to the ending? | The server stores the current scene and checks the requested choice’s source against it. Anyone can edit a browser request, so hiding buttons alone cannot protect the state. |
| Why does Choice use two named relations? | Both foreign keys point to Scene. `ChoiceSource` pairs `fromScene` with `outgoing`. `ChoiceTarget` pairs `toScene` with `incoming`. Without the names Prisma cannot pair the relations unambiguously. |
| Why put the start ID on Story? | It gives the story one start slot. The pointer can be null while the author builds the draft. The API checks that the chosen scene belongs to the story. An `isStart` flag would require an additional uniqueness rule. |
| What if a target scene is deleted? | SQLite removes choices pointing to it. It also clears the start pointer if applicable. The API marks the story as a draft. The next publication names any newly broken paths. |
| What do 400, 404 and 409 mean here? | A foreign target in a choice payload returns 400. A missing scene returns 404. A valid choice ID that cannot be used from this playthrough’s current position returns 409. |
| Which test catches an illegal move? | In `test/api.test.js`, find **rule 2 rejects wrong-scene and wrong-story choices without moving the play**. It posts both kinds of illegal choices, expects 409, then GETs the position after each attempt. Removing the comparison makes that test fail. |
| Why does setup use three Prisma files? | The schema declares SQLite and relations. The CLI config points migrations to the database. The runtime adapter connects the app to the same URL. Open `src/database-url.js` to see the shared value. |
| Does every published story lead to an ending eventually? | The rules allow cycles. They guarantee reachability and require each non-ending to have a choice. A loop with no exit can satisfy those rules. Guaranteeing an available route to an ending would need an extra check. |
| Why use a transaction? | Saving an edit and marking its story as a draft must happen together. Checking a move and updating the position must also succeed or fail together. |

## Reproduce the 409 in the browser

Start the included *The Last Announcement* at **Platform four**. Open the browser’s developer console and run this one block. It finds **Pick up the ticket**, which leaves *The empty carriage*. The play stays at *Platform four*. The play ID comes from the current URL, so this also works after restarting the app or creating other stories.

```js
const playId = location.hash.split('/').pop();
const path = '/api/plays/' + playId;
async function readJson(url) {
  const response = await fetch(url);
  if (!response.ok) throw new Error('HTTP ' + response.status);
  return response.json();
}
const before = await readJson(path);
const book = await readJson('/api/stories/' + before.storyId);
const carriage = book.scenes.find(scene => scene.title === 'The empty carriage');
const wrong = carriage.outgoing.find(choice => choice.label === 'Pick up the ticket');
const response = await fetch(path + '/choices', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ choiceId: wrong.id })
});
console.log(response.status, await response.json());
const after = await readJson(path);
console.table([{ before: before.currentScene.title, after: after.currentScene.title,
  sameScene: before.currentSceneId === after.currentSceneId }]);
```
