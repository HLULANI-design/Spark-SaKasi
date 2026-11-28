# SkillQuest: Kasi Spark

## Run locally

Install Node.js 22.18 or newer, then run in this folder:

```powershell
npm.cmd start
```

Open [http://127.0.0.1:8765](http://127.0.0.1:8765). Choose or create a learner profile. The server stores profiles, progress, purchases, and cheers in `data\skillquest.sqlite`. Back up that database to preserve presentation data. The local squad board automatically refreshes and combines real learner profiles with clearly labeled demo profiles.

Run the automated checks with `npm.cmd test`. There are no external package dependencies.

## Presentation limitations

- Profiles are passwordless and anyone using this computer can select them. The server binds to localhost only; it is **not ready for public deployment** without authentication, secure hosting, and a production security review.
- Skill Coins are game points, not currency. The refill restores Focus Hearts, not actual mobile data. Demo profiles are not real learners.
- The portal is a prototype designed for a prospective TVET training partnership. Its practice activities are not formal assessments and do not award accredited qualifications. No training provider or accreditation is represented as verified.
- Earlier browser-only progress remains in the browser's local storage but is not imported into the new database.
- The requested `image_243d3d.jpg` was not supplied. The dashboard uses a Pretoria minibus photograph by [Sipho Ndebele on Unsplash](https://unsplash.com/photos/a-white-bus-driving-down-a-street-next-to-tall-buildings-8ZmO5B_0IFE). To replace it, add the image to the app and update the static file list in `server.js` and the `.intro-image` background rule in `styles.css`.
