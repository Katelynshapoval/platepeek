![PlatePeek: see it before you order it](docs/cover.webp)

[![Tests](https://github.com/Katelynshapoval/platepeek/actions/workflows/tests.yml/badge.svg)](https://github.com/Katelynshapoval/platepeek/actions/workflows/tests.yml)

You're in a café. The menu has forty dishes, no pictures, and half the names mean nothing to you.

PlatePeek is a web app for that moment. Photograph the menu, and every dish gets a photo, its price and its main ingredients. Then you order what looks good instead of guessing.

<p align="center">
  <img src="docs/home.webp" width="24%" alt="The first screen">
  <img src="docs/reading.webp" width="24%" alt="A menu that was just read">
  <img src="docs/menu.webp" width="24%" alt="A menu with a photo for every dish">
  <img src="docs/dish.webp" width="24%" alt="One dish with its photos and rating">
  <img src="docs/sets.webp" width="24%" alt="Set menus next to the normal menu">
  <img src="docs/set.webp" width="24%" alt="A set menu with its courses">
  <img src="docs/favourites.webp" width="24%" alt="Saved dishes and own meals">
  <img src="docs/meal.webp" width="24%" alt="An own meal with its recipe">
</p>

<sub>The café and its reviews are made up. The dish photos are from Unsplash.</sub>

## What you can do with it

**Add a menu.** Take a photo, upload up to 20 pages, or paste a link to the café's website. Screenshots from Uber Eats and Glovo work too. If the AI misread something, you can fix it before any photos are searched.

**See the real food.** Paste the café's Google Maps link and PlatePeek looks for photos on its website, then in its Google reviews. Only dishes that are still missing one are searched online. Reviews that mention a dish appear on its page, stars included.

**Know what to trust.** Each dish says where its photo came from. A photo from a review might show another dish, and one from Google Images is only an example, so the app tells you. Ingredients that aren't printed on the menu are marked as a guess.

**Keep the good ones.** Save dishes, write notes, and sort your favourites into sections. You can add meals you cooked yourself, with a recipe link. Saved menus open without internet, and you can search all of them at once.

Set menus such as a _menú del día_ keep their own price and courses. The app is in English and Spanish, and dishes keep the names printed on the menu.

## How it works

```mermaid
flowchart LR
  phone["PlatePeek<br/>on your phone"] -- "photo of the menu" --> server["Small server<br/>keeps the keys"]
  server -- "read this" --> ai["Gemini<br/>through OpenRouter"]
  server -- "find this dish" --> photos["Café website,<br/>Google reviews<br/>and image search"]
  ai -- "dishes" --> server
  photos -- "photos" --> server
  server -- "dishes and photos" --> phone
```

The AI reads the menu, matches guest photos and reviews to dishes, and checks that a searched photo shows the right food. Without that check, "Black Angus" can come back as a cow in a field. It never generates images.

Everything you save stays on your phone. There are no accounts and no database.

It's built with React, TypeScript, Vite, Tailwind CSS and Dexie, plus a few Vercel Functions for the server.

## Privacy and costs

Reading menus and searching for photos costs money, so the app only does either for people with a private link. The keys never leave the server, and a daily limit on the AI key caps what a leaked link could spend.

Some things do leave your phone:

- Menu photos go to OpenRouter and Google, which read them.
- Dish names go to the image search.
- The café's link goes to the search service when you ask for its photos, and the photos and reviews found there go to the AI.
- If you switch on LangSmith, it records the text and cost of each AI call, but no pictures.

## Run it yourself

You need [Node.js](https://nodejs.org) 22 or newer and two keys: one from [OpenRouter](https://openrouter.ai) to read menus, and one from [SerpApi](https://serpapi.com) or [Serper](https://serper.dev) to find photos. Give the OpenRouter key a small daily limit before you start.

```bash
git clone https://github.com/Katelynshapoval/platepeek.git
cd platepeek
npm install
npm run link
```

The last command creates `.env.local` and prints your private link. Add both keys to that file, start the app, and open the link:

```bash
npm run dev
```

<details>
<summary><b>Settings in <code>.env.local</code></b></summary>

| Name                             | Needed           | What it does                                                                    |
| -------------------------------- | ---------------- | ------------------------------------------------------------------------------- |
| `OPENROUTER_API_KEY`             | yes              | Reads menus and checks photos                                                   |
| `SERPAPI_API_KEY`                | one of these two | Finds photos, cafés and reviews, with 250 free searches a month                 |
| `SERPER_API_KEY`                 | one of these two | Does the same, but only when SerpApi can't. Its 2,500 free searches don't renew |
| `ACCESS_CODES`, `SIGNING_SECRET` | yes              | Filled in by `npm run link`                                                     |
| `PEXELS_API_KEY`                 | no               | Finds photos when the other two can't                                           |
| `OPENROUTER_API_KEY_ANNA`        | no               | A separate key for one person, here for the link made for `anna`                |
| `MENU_MODEL`                     | no               | Uses a different AI model                                                       |
| `LANGSMITH_API_KEY`              | no               | Records each AI call in LangSmith                                               |

</details>

<details>
<summary><b>Commands</b></summary>

| Command                | What it does                                                |
| ---------------------- | ----------------------------------------------------------- |
| `npm run dev`          | Starts the app on your computer                             |
| `npm run link -- anna` | Makes a private link for another person                     |
| `npm run build`        | Checks the types and builds the app                         |
| `npm test`             | Tests the logic and the server                              |
| `npm run test:e2e`     | Clicks through the built app in Chrome                      |
| `npm run menu-test`    | Reads the menus in `test-menus` with the real AI, for money |
| `npm run format`       | Formats all files                                           |

</details>

### Put it online

Import the repository in [Vercel](https://vercel.com) and copy the values from `.env.local` into the project's settings. Open your private link on your phone at the project's main address, then choose "Add to Home Screen".

After that, every push to `main` updates the app.

## Tests

GitHub runs every test on each push. They use made-up menus, so they need no keys and cost nothing. They also cover the things that go wrong in a real café, such as a lost connection, a blurry page, a full phone, or a dish name that never ends.

## Finding your way around the code

| Folder           | What's inside                               |
| ---------------- | ------------------------------------------- |
| `src/screens`    | One file per screen                         |
| `src/components` | Shared parts, such as buttons and rows      |
| `src/lib`        | Scanning, photos, languages, navigation     |
| `src/data`       | Everything saved on the phone               |
| `api`, `server`  | The server, which holds the keys            |
| `shared`         | Types used by both sides                    |
| `tests`          | `unit` for the logic, `e2e` for the screens |

[PLAN.md](PLAN.md) explains the decisions behind the app.
