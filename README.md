# PlatePeek

Photograph a café menu and see a real photo of every dish. A private web app for the phone.

AI only reads the menu. Photos come from an image search, and everything is saved on the phone.

## Start

1. `npm install`
2. Copy `.env.example` to `.env.local` and add the keys.
3. `npm run link` makes a private link for you.
4. `npm run dev`, then open the link.

## Commands

| Command                                  | What it does                                                           |
| ---------------------------------------- | ---------------------------------------------------------------------- |
| `npm run dev`                            | Starts the app on this computer                                        |
| `npm run link -- anna`                   | Makes a private link for one more person                               |
| `npm run menu-test`                      | Reads the pictures in `test-menus` with the real AI and shows the cost |
| `npm test`                               | Tests the logic and the server part                                    |
| `npm run build`, then `npm run test:e2e` | Clicks through the finished app in Chrome                              |

## Folders

| Folder             | Contents                                          |
| ------------------ | ------------------------------------------------- |
| `src/screens`      | One file for each screen                          |
| `src/components`   | Shared parts such as buttons, dish rows and icing |
| `src/data`         | What is saved on the phone                        |
| `src/lib`          | Scanning, photos, pictures and navigation         |
| `api` and `server` | The part that knows the keys                      |
| `shared`           | Types used by both sides                          |
| `tests`            | Automatic tests                                   |

## Going online

Import the repository in Vercel and add the values from `.env.local` to its settings. Only a phone with a private link can scan or search.
