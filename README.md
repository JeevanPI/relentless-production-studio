# Product Studio

One Technical Product Manager (TPM) runs insurance products from brief to live. They collect the information, seven AI
agents do the work a full team used to do, and the TPM approves every step.

**The TPM is the only user.** Underwriters, insurers and everyone else never sign in. The TPM asks them in their own way,
then records their documents, answers and approvals here.

This is the frontend only. The data is made up, the agents are simulated, and nothing is sent anywhere. What you do is
saved in your browser; select your name at the bottom of the menu,
then **Start again with fresh data**, to reset it.

## Run it

```bash
npm install
npm run dev      # http://localhost:5180
```

| Command | What it does |
|---|---|
| `npm run typecheck` | Checks types |
| `npm run lint` | Checks code style |
| `npm test` | Runs the unit tests |
| `npm run build` | Builds for production into `dist/` |

## Find your way around

| Folder | What's in it |
|---|---|
| `src/data` | Mock data and its types |
| `src/domain` | The rules: steps, gates, impact, what's next, follow-ups, reading sources |
| `src/store` | State saved in the browser. Every action checks its rule and writes to the audit trail |
| `src/features` | One folder per screen |
| `src/components` | Shared pieces, in the same style as the underwriter platform |

The dashboard, to-do list and workspaces all get "what's next" from `src/domain/studio.ts`, so they always agree.

## How the screens guide people

Keep to these when adding a screen:

- **One thing first.** The dashboard leads with a single next action; finished work is folded away under a count.
- **Everything is done by the TPM or an agent.** Never design a screen for anyone else. What the TPM needs from a person
  is a follow-up: ask with a drafted message, then record the reply (`src/features/follow-ups`).
- **Say what needs the TPM.** Blue needs them, grey with a clock is awaiting a reply, green is done.
- **Show which agent did it.** Every item on the to-do list names the agent behind it.
- **Every step explains itself.** `src/domain/guide.ts` gives each step its purpose, what finishes it, and where to go
  next. Its button never points at the page already open.
- **The page never moves by itself.** The open step is in the address.
- **Plain words.** Page help and word meanings are in `src/data/help.ts`; the search finds them too.

## More

- [Progress](PROGRESS.md): where things stand, decisions, open questions and what's next
- [User story coverage](docs/STORY_COVERAGE.md): all 54 stories and where each one is
- [Sources](docs/SOURCES.md): how emails, documents, interviews and voice notes get in, and why
