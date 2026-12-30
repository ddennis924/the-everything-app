# A throwaway experiment

Can an app change in place while you talk about it? This page loads the code of a draft into the running app, swaps it for the next one, and gets a few broken ones thrown at it. Nothing here is part of Everything, and it never goes to `main`.

`run.mjs` sends the drafts and writes down what happened. `lab.yml` runs it on a simulated iPhone.

`server.sh` sets up a small always-on Linux server with Claude Code, controlled from the Claude app. It has no keys and no address in it.
