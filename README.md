# Where we at

A [Pi Roam](https://github.com/earendil-works/pi) plugin: a short recap of where a session stands, what was done and
what is waiting on you.

![A session with the parchment button beside Share](docs/button.png)

![The recap it opens: a short text and a diagram](docs/screenshot.png)

- A parchment button (beside Share; beside Send in a subagent's composer; in the ⋯ menu
  on a narrow window with other buttons there) opens it in Roam's own dialog (a drawer on a phone), with a Refresh
  button.
- It can also open by itself when you come back to a session you left untouched for a while (off by default).
- The recap uses what explains it best: plain text, lists and tables, mermaid diagrams or HTML. HTML runs no script
  and loads nothing from the network.
- One model request per recap, by the thread's own model, and none after turns. If nothing was added since the last
  recap, that one is shown again.

## Install

On Pi Roam's Plugins page choose **Add plugin**, or run:

```sh
pi-roam plugin install git:github.com/jeremynikolic/pi-roam-where-we-at
```

## Settings

In Global's Settings, **Where we at** (one set for your whole Pi):

- **Open by itself**, off by default.
- **Stale after (minutes)**, 60 by default: time without doing anything in the session.
- **Recap prompt**: what the model is told; the default is there to edit. What the pane can show is added to it.

What goes to the model is the text of the thread's recent messages, not tool calls or their results. The last recap and
the time you were last active are kept in your browser.

## Develop

```sh
npm install
npm run check
npm test
```
