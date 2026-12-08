# Current Events 2026 Quiz (Senior Division)

Static multiple-choice quiz site built from the Current Events 2026 Senior Study Guide (events Jan 1 – Sep 30, 2026).
232 questions, each with four answers and a short explanation. Open `index.html` in a browser; no build step.

Modes: Practice (by category), Lightning Round (18 Qs, 2/4/6 points), Wager Round (12 Qs, wager 2/4/6, abstain twice), Review Missed (stored in localStorage).
Questions live in `questions.js` as `[category, question, [correct, wrong, wrong, wrong], explanation]`.

## Deploying to GitHub Pages
1. Merge this branch into `main`.
2. In the repo go to **Settings → Pages** and set **Source** to **GitHub Actions**.
3. The `Deploy to GitHub Pages` workflow runs on every push to `main` (or run it manually from the Actions tab).
   The site will be at `https://<user>.github.io/sc-ce-quiz/`.

Alternative without Actions: set Source to **Deploy from a branch**, choose `main` and `/ (root)`.
All asset paths are relative, so it works under the `/sc-ce-quiz/` subpath.
