# How scheme data updates reach the live site (owner guide)

Every Monday at 2 AM UTC, an automated job checks public government sources (PIB news, myScheme) and writes its findings to `updates-pending.json` and `updates-pending.diff.txt` in this folder — as **proposals only**.

If proposals were found, a GitHub Pull Request labelled `data-review` appears with the full details. A human (you) reviews every proposal against the linked source, verifies all figures, and merges only what is correct. **Nothing reaches the live site without your merge** — the automation never edits the real scheme files (`central-schemes.json`, `state-schemes.json`, `official-portals.json`).

After you merge, your separate deploy session uploads the verified JSON files to R2, and only then do they appear on saralhelp.com.
