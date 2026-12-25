![PlatePeek: see it before you order it](docs/cover.webp)

[![Tests](https://github.com/Katelynshapoval/platepeek/actions/workflows/tests.yml/badge.svg)](https://github.com/Katelynshapoval/platepeek/actions/workflows/tests.yml)

You sit in a café. The menu has forty dishes, no pictures, and half of it is in a language you don't speak.

**Photograph the menu, and PlatePeek shows you a real photo of every dish.** It is a private web app for the phone, made for people who order with their eyes.

<p align="center">
  <img src="docs/home.webp" width="24%" alt="The first screen">
  <img src="docs/reading.webp" width="24%" alt="Checking the dishes before photos are searched">
  <img src="docs/menu.webp" width="24%" alt="A menu with a photo for every dish">
  <img src="docs/dish.webp" width="24%" alt="One dish with photos">
  <img src="docs/sets.webp" width="24%" alt="Set menus next to the normal menu">
  <img src="docs/set.webp" width="24%" alt="A set menu with its courses and an extra charge">
  <img src="docs/favourites.webp" width="24%" alt="Saved dishes and own meals">
  <img src="docs/meal.webp" width="24%" alt="An own meal with a recipe">
</p>

<sub>The café in these pictures is made up. The dish photos are from Unsplash.</sub>

## What it does

**Getting food in**

- Photograph a menu or upload pictures of it, up to 20 pages
- Paste a link to a menu on a café's website, also a PDF
- Use screenshots from Uber Eats or Glovo, from "Add a meal"
- Type a single dish to see what it looks like
- Add your own meal, with a photo and a link to the recipe

**Looking**

- Up to three photos for every dish, and more when they don't fit
- A Google Maps link gets the photos on the café's own website first, and then the ones in Google reviews. The AI looks at them and finds out which dish each one shows
- What guests wrote about a dish, with their stars, on the page of that dish
- Searched photos are checked too, so "Black Angus" is never a cow in a field
- Photos from the café's own website, put on the same dishes of a saved menu, also a photographed one
- Website menus split over several pages are read from one link
- Typed ingredients are checked and written as a neat list, however they were typed
- Café names can be picked from the ones already saved
- Time to correct what was read, because photos are only searched once you open the menu
- An optional website or Google Maps link for a new menu: photos come from the café's website first, then from its guests, and only the rest is searched online
- Every photo says where it came from: a Google review, the café's website, Google Images or you
- Any picture on the full screen, with zoom
- Several set menus such as a menú del día next to the normal menu, each with its own price, courses and extra charges
- Menus as a list or as a grid, and without photos when words are enough
- Names, descriptions, prices and main ingredients, in the language of the menu
- Ingredients that aren't printed say "Usually made with", so a guess never looks like a fact

**Coming back**

- Saved menus open at once, also without internet
- Favourites with your own sections, notes, and a search through every café you have been to
- Everything can be corrected, because AI misreads things
- Swipe anything to the left to delete it, and undo it if that was a mistake

The app speaks English and Spanish. Menus always stay in their own language.

## How it works

```mermaid
flowchart LR
  photo["📷 Menu photo"] --> phone["PlatePeek<br/>on the phone"]
  phone -- "small picture" --> server["Server part<br/>knows the keys"]
  server -- "read this menu" --> ai["Gemini<br/>through OpenRouter"]
  server -- "find this dish" --> search["Image search"]
  ai -- "dishes, one by one" --> server
  search -- "real photos" --> server
  server --> phone
  phone --> saved[("Saved on<br/>the phone")]
```

AI reads the menu, matches guest photos and reviews with the dishes, and checks that searched photos really show the dish. It also works out what kind of food it is, so "Duo" on a menu of crêpes is searched as a crêpe. It never makes a picture. Photos come from an image search, are copied to the phone, and are remembered, so the same dish in the next café costs nothing.

**Built with** React, TypeScript, Vite, Tailwind CSS and Dexie, with a few small Vercel Functions as the server part.

## Private and careful with money

The code is public. The credit behind it is not.

- **Private links.** Only a phone that was opened with a private link can scan or search. The server refuses everyone else before it asks a paid service.
- **Keys stay on the server.** A test searches the finished app for them.
- **A daily limit** on the AI key caps what a leaked link could cost.
- **No account and no tracking of you.** Menus, notes and favourites are saved on the phone. There is no database.
- **Nothing is trusted.** Text on a menu is only ever shown as text, and photo addresses are signed, so the server can't be sent anywhere else.

To read a menu, its picture goes to OpenRouter and Google. Dish names go to the image search, and the name of a café only when you look for photos of its guests. If LangSmith is switched on, it gets the text of the menu, the cost and the time.

## Try it yourself

You need [Node.js](https://nodejs.org) 22 or newer, a key from [OpenRouter](https://openrouter.ai) for reading menus, and one from [Serper](https://serper.dev) for photos.

```bash
git clone https://github.com/Katelynshapoval/platepeek.git
cd platepeek
npm install
npm run link
```

`npm run link` creates `.env.local` and prints your private link. Add the two keys to that file, then start the app and open the link:

```bash
npm run dev
```

Give the OpenRouter key a small daily limit. That is the best protection for your credit.

<details>
<summary><b>All settings</b></summary>

| Name                             | Needed | What it is for                                            |
| -------------------------------- | ------ | --------------------------------------------------------- |
| `OPENROUTER_API_KEY`             | yes    | Reads the menus                                           |
| `OPENROUTER_API_KEY_ANNA`        | no     | An own key, with an own limit, for the person called anna |
| `MENU_MODEL`                     | no     | Another AI model                                          |
| `SERPER_API_KEY`                 | yes    | Finds the photos                                          |
| `SERPAPI_API_KEY`                | no     | Used before Serper: 250 free searches every month         |
| `PEXELS_API_KEY`                 | no     | Backup for when the searches run out                      |
| `LANGSMITH_API_KEY`              | no     | Shows every AI call in detail                             |
| `ACCESS_CODES`, `SIGNING_SECRET` | yes    | Filled in by `npm run link`                               |

</details>

<details>
<summary><b>All commands</b></summary>

| Command                | What it does                                                           |
| ---------------------- | ---------------------------------------------------------------------- |
| `npm run dev`          | Starts the app on this computer                                        |
| `npm run link -- anna` | Makes a private link for one more person                               |
| `npm run menu-test`    | Reads the pictures in `test-menus` with the real AI and shows the cost |
| `npm run build`        | Checks the types and builds the app                                    |
| `npm test`             | Tests the logic and the server part                                    |
| `npm run test:e2e`     | Clicks through the built app in Chrome                                 |
| `npm run format`       | Puts all files into the same format                                    |

</details>

### Putting it online

Import the repository in [Vercel](https://vercel.com) and add the values from `.env.local` to its settings. Then open your private link on the phone and choose "Add to Home Screen". Use the main address of the project. Vercel asks for a login on its other addresses, and a phone then gets no app icon.

Every push to `main` puts a new version online. The phone fetches it the next time PlatePeek is opened, and shows a button to change to it.

## Tests

Every push is tested on GitHub: format, types, logic, server and every screen in a real Chrome. The tests use made-up menus, so they need no keys and cost nothing.

They also try what goes wrong in real life: a full phone, no internet halfway, a blurry page, double taps, broken photos, very long dish names, large text, and a menu that contains code.

## Where things are

| Folder           | Contents                                          |
| ---------------- | ------------------------------------------------- |
| `src/screens`    | One file for each screen                          |
| `src/components` | Shared parts such as buttons, dish rows and icing |
| `src/lib`        | Scanning, photos, languages and navigation        |
| `src/data`       | What is saved on the phone                        |
| `api`, `server`  | The part that knows the keys                      |
| `shared`         | Types used by both sides                          |
| `tests`          | `unit` for the logic, `e2e` for the screens       |

The full plan, with the reasons behind each decision, is in [PLAN.md](PLAN.md).
