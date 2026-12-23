# Fact-find demo

A clickable demo for mortgage advisers. A client meeting becomes a fact-find that the adviser checks answer by answer, followed by the questions that were missed, points to research and first drafts of three documents.

Try it: https://adviser-factfind-demo.onrender.com

Every person, figure and meeting is made up. Nothing here is mortgage advice.

## Run it

It is a static site with no dependencies. Serve the folder and open it in a browser:

```
python -m http.server 4174
```

Run the tests with Node 20 or later:

```
npm test
```

## Where things are

| File | What it does |
|---|---|
| `src/data.js` | Sample cases, 2 meeting transcripts and the 2 fact-find templates |
| `src/extract.js` | Reads a transcript and suggests answers, each with its line and exact words |
| `src/rules.js` | Loan figures and the points for the adviser to research |
| `src/documents.js` | Compliance note, recommendation letter and client email drafts |
| `src/app.js` | Screens, saving and exports |

`src/extract.js` uses fixed rules, so it reads the 2 samples well and other wording only partly. A production build would put a language model there and return the same shape, which leaves the screens and the review step as they are.
