# PlatePeek: build plan

Written 24 December 2026. Reviewed and changed the same day, see section 8. Changed again on 25 December after the first real menus, see section 9.

**What it is:** a private web app for one person. Scan a café menu, see a photo of every dish. It is for looking, not for ordering.

**Rules it must keep**
- Costs nothing beyond the €5 already on OpenRouter.
- Works as a website and as an app icon on the phone (a PWA).
- Everything is saved only on the phone. No accounts, no database, no backup.
- AI only reads menus. It never translates, and never makes pictures.
- Clear and quick to use first, pretty second. The look is the "Icing" design.

---

## 1. What it does

### Adding food
| Function | How it works |
|---|---|
| Photograph a menu | Opens the phone camera. One or several pages. |
| Upload | Pick one or several pictures from the gallery. |
| Uber Eats or Glovo | Inside "Add a meal". Choose the app, pick screenshots. Links do not work: Uber Eats asks for proof of a human, and Glovo shows no dishes without a delivery address. Every price is marked "on Glovo" or "on Uber Eats", with the date saved. |
| Type a dish | Shows photos without a menu, and can be saved. Uses no AI. |
| Add a meal | Own photo, name and a category: Home made, Savoury, Sweet or Drinks. Where, price, ingredients and a recipe link are optional. Goes to Favourites, marked "My photo". |

### Looking
| Function | How it works |
|---|---|
| Reading screen | Dishes appear as they are found. Name the café or add a page meanwhile. Stop here opens the menu with the dishes found so far. |
| Menu | Sections with their own icing colour. Each dish has a photo, name, price and heart. |
| Dish | Three photos to swipe or step through with a button, name, price, café and main ingredients only, all in the menu's own language. |
| Save | Heart on any dish. |
| My note | One note per dish or own meal, for example after eating it. Can be changed or deleted. |

### Coming back
| Function | How it works |
|---|---|
| My menus | One card per menu, newest first. |
| Favourites | Photo grid, filtered by home made, savoury, sweet or drinks. Taking a heart away can be undone until you leave the page. Own meals have no heart, because removing it would delete them; they have Delete instead. |
| Search | Finds dishes in all saved menus, by the words printed on them. |

### Correcting
| Function | How it works |
|---|---|
| Edit a dish | Edit button on every dish: change the name, price, ingredients or photo, or remove a dish the AI got wrong. Change photo opens one page with the found photos, Google and your own photo. |
| Edit menu | Rename the café, add a page, delete the menu. |
| Can't read it | Tips for a better photo, or type the dish instead. |

### Settings
| Function | How it works |
|---|---|
| AI cost | This month's total, average per menu, and the cost of each recent menu. |
| What is left | AI credit and free photo searches. |
| LangSmith | A button that opens the detailed view of every AI call. |

### Not in this version
Translation of menus, backup, accounts, sharing, ratings, calories, links from Uber Eats or Glovo, "Surprise me".

---

## 2. Screens

The first 30 were designed on the design canvas. Section 9 lists the later ones.

- **Scanning:** Scan, Reading, Can't read it, Menu, Photos still loading, Dish
- **Other ways in:** Type a dish, From Uber Eats or Glovo, Menu from Glovo, Add a meal
- **Coming back:** My menus, Favourites, Search
- **Changing:** Edit menu, Edit a dish, Find more photos, My own meal, Edit my own meal, My note, Settings
- **First time and empty:** Add to phone, No menus yet, No favourites yet, Nothing found
- **When something isn't possible:** No internet, Reading failed, Daily limit reached, AI credit used up, Photo searches used up, Phone almost full

---

## 3. How it is built

| Part | Choice | Why |
|---|---|---|
| App | React with Vite, TypeScript, Tailwind CSS 4 | The app is plain files that run on the phone. Smaller and safer than Next.js, see section 8. |
| Server part | Small Vercel Functions: read a menu, read a website, find photos, copy a photo, find a café, get the photos of its guests, and show what is left. | The only place that knows the keys. |
| Hosting | Vercel Hobby | Free for personal, non-commercial use. |
| Menu reading | Gemini 3.1 Flash Lite through OpenRouter | Cheapest current Gemini that suits this. One setting changes the model. |
| Dish photos | SerpApi, then Serper, then Pexels | See "Photo searches" below. |
| AI cost tracking | OpenRouter's own numbers in Settings, LangSmith for the details | Real costs, not guesses. |
| Saving | IndexedDB on the phone, through Dexie | Holds photos as well as text. |
| Fonts | Oleo Script, Lobster (letters Oleo Script lacks, such as Cyrillic), Nunito Sans | Served by the app itself. |

### Where AI is used
| Uses AI | Never uses AI |
|---|---|
| Reading the text on a menu picture | Any picture |
| Listing a dish's main ingredients, in the menu's language | Finding photos, Type a dish, Add a meal, Search |

### What happens in a scan
1. The phone shrinks each picture, so uploads are small and fast. Very long screenshots are cut into overlapping pieces.
2. The app's server sends each page to the AI. Keys never reach the phone.
3. The AI returns one dish at a time: name exactly as printed, section, price, main ingredients and type (savoury, sweet, drink). Keeping the answer this short keeps it cheap.
4. The app checks each dish before showing it. Repeats between pages are merged.
5. If the phone locks or the internet drops, the pages are already saved and reading can continue with Try again.
6. Photos are searched only for dishes that are on screen, and more as you scroll.
7. Dishes, pages and photos are saved on the phone, so a saved menu opens instantly, without internet and without new costs.

**The AI must not invent things.** A price that can't be read stays empty. Ingredients not printed on the menu are shown as "Usually made with", not as fact.

### Photos
- One search returns many pictures, so the three on a dish page use one search.
- A dish found once is remembered. "Shakshuka" at the next café costs no search.
- Websites known for AI pictures and watermarked stock photos are skipped, and so are pictures labelled as AI. This removes most of them, but can't promise all. Find more photos swaps one that slips through.
- Pictures show what the dish usually looks like, not that café's own plate.
- Photos are shrunk and copied to the phone, so they don't disappear when a website removes them.

### What is saved
| Kept | Contents |
|---|---|
| Menus | Café name, source (photo, Glovo, Uber Eats), date, page pictures |
| Dishes | Name as printed, price, section, ingredients, note, type, saved or not, and a recipe link for own meals |
| Photos | Found pictures and own pictures |
| AI costs | Cost, date and number of pages for each scan |
| Remembered searches | Dish name and its found pictures |

Deleting a menu also deletes its dishes, favourites and notes. The app says so first, or right after a swipe, and it can be undone for six seconds. Typed dishes and own meals belong to no menu, so they stay. On iPhone, the app on the home screen and the same site in Safari may not share what they save, and Safari may clear it after a week without use. So Add to phone is shown before the first scan. The app asks the phone to protect its storage, but clearing browser data or removing the app deletes everything.

### Screen rules
- The design is drawn at 390 by 844. Many phones show less, so pages scroll and the main button stays at the bottom. Tested at 360 by 640, with large text too.
- The first screen has our own food drawing: flat colours with thin lines a little beside them.
- A short message confirms saving, removing and deleting. Removing a heart can be undone from it.
- Buttons shrink slightly when pressed. Pages change with a short movement, see section 9. The phone's "reduce motion" setting is respected.
- Photos have a reserved space, so nothing jumps while they load.

### Tailwind rules
- **Tailwind CSS 4** with its own Vite plugin, set up in one CSS file. No `tailwind.config.js`.
- **The Icing design becomes the theme.** Colours, fonts, corner sizes and the press effect are defined once in `@theme` with clear names, such as `sage`, `peach` and `coral`. Tailwind's own colours are switched off, so nothing off-palette can slip in.
- **Repeated things are React components**, such as Button, DishRow, Field, Chip, Wave and MessageScreen. No copied class lists, and `@apply` only where a component can't do it.
- **Variants are complete class names in a list**, never glued together like `bg-${colour}`, because Tailwind can't find those and the style silently goes missing.
- **Use the scale.** One-off values like `mt-[13px]` only when the design truly needs them, for example the icing waves.
- **Phone first.** Styles are for the small phone, and larger screens add to them. Pages use normal flow and scrolling, not fixed positions.
- **States are always included:** pressed, keyboard focus, disabled, and `motion-reduce`. Room is kept for the notch and the bottom bar of the phone.
- **Checked automatically:** the official Prettier plugin sorts the classes, and screenshots of every screen are compared with the design, so a lost button style is noticed.

### Privacy and security
There is no passcode. Anyone may open the public address, but only a phone with a private link can make the server spend anything.

**Private link**
- You open PlatePeek once through a link that ends in a long random code. The phone remembers the code and sends it with every scan and search. Nothing to type.
- The server refuses every request without the right code, before it calls the AI or the photo search.
- The code sits after a `#` in the link, so it isn't sent when the page loads, and the app removes it from the address bar.
- **Who makes the code:** a small command in the project, run on your computer. It makes 32 random bytes, so nobody can guess it, and prints the finished link. The code goes into Vercel's settings.
- If the link ever leaks, make a new code and replace the old one in Vercel. The old link stops working once the app is deployed again.

**Giving someone else access**
- Each person gets their own link with their own name on it. Removing one person doesn't affect the others.
- Nothing is shared between phones. Each person has their own menus, favourites and notes.
- Each person can have their own OpenRouter key with its own daily limit, so they can't use up yours. All keys still spend the same €5, and the free photo searches are shared.
- LangSmith shows you the text of the menus they scan. Tell them.
- Only for people you trust: they can pass the link on.
- If an iPhone forgets it when the app moves to the home screen, Settings gets a field to paste the link once.

**Keys**
- Only in `.env.local` and Vercel's settings. `.env.local` and `test-menus` are blocked from GitHub before the first commit.
- Never in a name starting with `VITE_`, because Vite puts those into the public app. An automatic test searches the finished app for keys.
- The OpenRouter key has a daily limit of about $0.10, roughly 20 menus, and may only use the chosen model. Automatic top-up stays off.

**Reading a menu**
- Accepts only JPEG, PNG or WebP, checked by content and not by file name, with limits on size and number of pages.
- The instruction to the AI is fixed on the server, and the length of its answer is capped, so nobody can use it as a free chatbot.
- Text on a menu is treated as text, never as instructions. The answer must fit a strict form, and the app shows it as plain words, never as code.
- One Vercel rate limit rule covers the server part, if the free plan includes it without a card.

**Copying photos**
- The server signs each address it finds, and copies only signed ones. Without this, a stranger could make the server open any address.
- No private network addresses, also after a redirect. No SVG. Limits on size and time.

**The app**
- A strict content policy: only the app's own code runs, and the app talks only to its own server.
- Recipe links must start with `https://` or `http://`, and open without telling the site where you came from.
- Few packages, with fixed versions. The offline part is a small file of our own, because the usual package had known weaknesses. All are checked with `npm audit` before each release.
- Menu photos are redrawn on the phone before sending, which removes the location hidden in them.

**Who sees what**
- OpenRouter and Google get the menu pictures. The photo search gets dish names. LangSmith gets menu text, cost and timing, never pictures. If it is down, scanning still works.
- Notes, own meals and recipe links never leave the phone.

**If the link leaks anyway:** the key's daily limit allows about $0.10 a day, so emptying the credit would take about 50 days. Settings shows the spending, and the most you can lose is the credit already there.

---

## 4. Cost

| | Free amount | Enough for |
|---|---|---|
| Reading menus | €5 already there | Roughly half a cent per menu, so several hundred menus. To be measured in step 1. |
| Serper | 2,500 searches, once | About 80 menus of 30 dishes, more with remembered dishes. The free searches may expire. |
| SerpApi | 250 searches a month | About 8 menus a month. Used first for photos, cafés and reviews, because they come back. |
| Pexels photos | Free, limited per hour | Common dishes only, so it is the last automatic choice. |
| Google Images link | Unlimited | Always there as a button. |
| LangSmith | 5,000 AI calls a month, details kept for 14 days | Far more than needed. Settings keeps its own totals for longer. |
| Hosting | Free | One person's use. |

None of the new accounts should need a card. On OpenRouter, keep automatic top-up off, so it stops at €0 instead of charging you. The daily limit starts again at midnight UTC.

---

## 5. Build steps

**Status, 25 December 2026:** steps 2 to 7 are built and tested with made-up menus. Still open: the test with real menus (step 1), a try on a real phone, and going online (step 8).

Each step ends with something that works. The next one starts only when it does.

1. **Menu test.** Read 3 to 5 real menus and compare every dish and price with the picture. LangSmith is connected here, so the test also shows the real cost. Try a stronger model if the cheap one struggles.
   *Done when:* at least 95% of dishes are found and no price is wrong.
2. **Base.** Project, colours, fonts, buttons, bottom menu, saving on the phone and the content policy. The theme and shared components come first, then the screens.
   *Done when:* all screens open with sample data, match the design, and work at 360 by 640.
3. **Scan.** Camera, upload, several pages, live reading, café name, Can't read it, the private link, and all limits on the server part.
   *Done when:* a real menu goes from photo to saved menu, and wrong or oversized files are refused.
4. **Photos.** Search, backups, remembered dishes, swiping, signed addresses, copies on the phone.
   *Done when:* a scanned menu fills with photos and reopens with no new searches.
5. **Delivery menus.** Uber Eats and Glovo screenshots, price labels and date.
   *Done when:* long screenshots become one clean menu.
6. **Coming back and fixing.** My menus, Favourites, filters, Search, Add a meal, Type a dish, Edit a dish, Edit menu, My note, Settings.
   *Done when:* every button in the design does something real.
7. **App on the phone.** Icon, full screen, saved menus without internet, all empty and error screens.
   *Done when:* it opens from the home screen in flight mode.
8. **Check and launch.** Full test, security check from outside, then online on Vercel.
   *Done when:* a menu has been scanned in a real café.

### How it is tested
Everything automatic also runs on GitHub after each push.

- Automatic tests for reading results, prices, merging pages, saving and deleting.
- Automatic click-through of every main path at phone size, with made-up AI answers so it costs nothing.
- Security tests: a request without the code, with a wrong one or with a removed person's, unsigned photo address, private address, redirect, SVG, huge file, a menu that says "ignore your instructions", a `javascript:` recipe link, and a search for keys in the finished app.
- Odd cases: full phone, double taps, broken photos, stopping halfway, deleted pages, and the layout of every screen at four sizes.
- By hand: blurry photo, handwritten menu, 60-dish menu, menu without prices, no internet halfway, no credit left, long dish names, a small phone.
- Readable contrast, large buttons, and use with a keyboard and screen reader.

---

## 6. Needed from you

1. **3 to 5 menu pictures** in a new folder `test-menus`: one messy or handwritten, one Glovo or Uber Eats screenshot. They stay out of GitHub.
2. **An OpenRouter key** with a daily limit of $0.10. Needed for step 1.
3. **A free LangSmith account** and its key. No card. Useful from step 1, but the test works without it.
4. **A free Serper account** and its key. Needed for step 4. SerpApi and Pexels can wait.
5. **A free Vercel account**, connected to the GitHub repository. Needed for step 8.

Put the keys in `.env.local` yourself, not in the chat. The file will be ready with empty lines to fill in.

---

## 7. What could go wrong

| Risk | Plan |
|---|---|
| Handwritten or fancy menus read badly | Found in step 1, before anything is built. Use a stronger model, and fix dishes by hand. |
| Wrong photo for unusual dishes | Three photos, Find more photos, own photo. |
| Free photo searches run out | Remembered dishes, two backups, Google Images link. |
| The AI model is retired | The model name is one setting. |
| Phone storage fills up | Photos are shrunk, and the app warns before space runs out. |
| Phone lost or data cleared | Everything is gone. Accepted: no backup wanted. |

---

## 8. What the review changed

| Before | Now | Why |
|---|---|---|
| Next.js | React with Vite and small functions | Next.js had critical security holes in October 2026, two of them allowing strangers to run code, one through image handling. PlatePeek needs none of the parts affected. |
| "Only addresses the app found" | Signed addresses | The server keeps no list, so the old rule could not have been enforced. |
| "Small daily limit" | About $0.10 a day, one model only | $0.25 a day could have drained the credit in about 20 days. |
| Add to phone at the end | Add to phone before the first scan | On iPhone, menus scanned in the browser could be missing in the installed app. |
| One "no credit" message | Separate messages for failed, daily limit and no credit | Each needs a different next step. |
| Fixed screen size | Scrolling pages | 12 screens overlapped on a shorter phone, 19 on a small one. |

**Decided: a private link.** Strangers can look at the empty app, but can't scan or search. It is tested on your phone in step 7.

React Bits was considered. Its free parts are mostly animated effects, which this app does not need.

---

## 9. After the first real menus

| Wish | How it works now |
|---|---|
| Not keeping a menu | "Don't keep this menu" on the reading screen, with a few seconds to undo it. |
| Easy deleting | Menus, dishes, set menus and favourites show a delete button when they are swiped to the left or held. Every deletion can be undone for six seconds, and pictures are only cleaned up after that. |
| Empty menus | Nothing is saved before the phone has its private link. The two old empty ones are removed once. |
| Menú del día | A set menu has its own page with price, what comes with it, and its courses. Its dishes are not in the normal list. A café can have several, next to its normal menu. Dishes can be added to each and moved between them, and an extra charge is marked as "+4 € extra". There is nothing to pick, because the app is for seeing the food. |
| Names and descriptions | The AI sends them apart. "Name: long description" is also split by the server. |
| Better photo searches | The AI sends the words to search for, based on the kind of food. The person can correct the kind of food for a whole menu, or the words for one dish. Wine, water and bread are never searched automatically. |
| Menus without photos | Photos are on for new menus, which can be changed in Settings. The reading screen and Edit menu have a switch for one menu. No searches are used until photos are wanted. |
| Google Maps | Only with a link, because it uses up to four SerpApi searches: one to find the café and three for its reviews. Serper is only asked when SerpApi can't answer, and needs up to eight. The café's website goes first. The AI then matches what guests wrote below their photos to the dishes, in any language, and never sees the photos. Own photos and those from the website are never replaced. |
| Where photos come from | The reading screen takes one optional link. A website is read for photos. A Google Maps link gives the café's website first and the photos of its guests after that. The online search waits, and then only fills the gaps. Finding the café and its guest photos uses up to 4 searches, or 8 with Serper. |
| Websites | A link to a page, PDF or picture. From a front page, the app follows one link to the menu. Photos on the page are used first, because they cost nothing. Pages that only fill themselves in a browser can't be read. |
| Website photos for a saved menu | A button below the menu takes any link. The AI only gets the dish names and the website's text, and says which photo belongs to which dish. An own photo stays first, and names, prices and notes never change. |
| Menus over several pages | The server opens up to 30 parts of a menu, takes out what repeats, and reads the text in pieces at the same time. A big chain costs about $0.02. |
| Real dishes only | The AI leaves out comments, slogans, notes and headings, and the server drops lines such as "IVA incluido". |
| Own sections | Made and changed in Favourites or on a dish. |
| Spanish | Asked on the first visit, changed in Settings. All texts are in `src/lib/es.ts`, and a missing one is a type error. |
| Prices | The phone shows its number pad, and only amounts can be typed. Words around them, such as "+ IVA", stay. |
| Movement | Pages slide, and the photo of a dish glides to its new place. Loading shows a plate that looks around. With "reduce motion" there are only short fades. |
| App icon | Has the address phones try by themselves, and a new name so an old failure is not remembered. |

**Measured:** six real photographed menus cost $0.015 together. One website with 64 dishes cost $0.007.

## 10. After the second round of real menus

| Topic | Now |
| --- | --- |
| Guest photos | Up to 100 reviews are read: 80 of the most relevant and 20 of the newest. The AI looks at small versions of the photos, not only at captions. It stops once every dish has three sure photos. One café costs about two cents of AI credit and up to four searches, or eight with Serper. |
| Reviews | Reviews that mention a dish are saved with it, with their stars. |
| Searched photos | The AI leaves out photos that show something else, and tries better words once. Without AI credit the photos stay unchecked. |
| Links | The link of a café stays with its menu. New dishes and pages use it again, and saved reviews are used for 60 days. |
| Deleting | A page or set menu goes with all its dishes, also favourites. The message says so, and Undo brings everything back. |
| Settings | No switch for photos, because every menu has one. Searches are listed for each service, with what uses them. |
| Page of a dish | Three parts in three colours: the dish, what guests say as cards to swipe, and the own note and sections. An own photo is added in Edit. |
| Doubt | The photo itself only says where it is from: a review, their website or an online search. A quiet line below the ingredients says that a photo from a review might show another dish, and that one from Google Images is the least reliable. Both follow the photo on the screen. |
| Choosing a photo | Nothing is searched until a tap on the search button, unless the dish has no photo yet. Photos of other guests are not offered there. |
| Searches per menu | The server reports how many searches each answer used, and Settings adds them up for each menu. Menus from before stay without a number. |
| Two voices | The fancy typeface is the app's own voice, for titles and sections. Names of cafés and set menus are plain and heavy, like a sign. |
| Top of a menu | One line of buttons, the name, and all set menus in one row to swipe. A set menu is deleted on its edit page. |
