# CAPTCHA Sandbox

A website for user testing of two CAPTCHA styles, each shown in the web design of its era:

- **reCAPTCHA v1** (`v1.html`): read two distorted words and type them in, or listen to spoken digits.
- **reCAPTCHA v2** (`v2.html`): tick "I'm not a robot", then select every photo that shows the named object.
  The photo grid appears every time.

Everything is simulated in the browser. No Google APIs or keys are used, and the site is plain static files,
so it runs on GitHub Pages.

## Run locally

Needs Node 18 or newer. There are no dependencies to install.

```sh
npm start
```

Then open http://localhost:8000. Set `PORT` to use a different port.

## Deploy

Every push to `main` publishes the `static/` folder to GitHub Pages through `.github/workflows/pages.yml`.

## How the challenges work

Challenges are created and checked in the browser by `static/captcha.js`. Each one works once and expires
after 5 minutes. Because the answers live in the page, these are demos for testing, not secure CAPTCHAs.

- **v1** draws two random words as a warped image; answers ignore case and extra spaces. The audio option reads
  8 digits aloud using the browser's speech feature.
- **v2** shows a 3×3 grid with 2 to 4 photos of the target object, mixed with photos from other categories.
  The tester must pick exactly the right squares. Categories: bicycles, buses, cars, crosswalks, fire hydrants,
  motorcycles, traffic lights, bridges and boats.

The homepage visit counter counts visits in the tester's own browser, since static hosting can't keep a shared count.

## Photos

The v2 photos are openly licensed images from Wikimedia Commons (CC0, public domain, CC BY or CC BY-SA),
stored in `static/captcha-images/`. Each photo's author and license are in `credits.json` and listed on the
credits page, which the licenses require.

To get more or different photos:

```sh
npm run fetch-images              # tops each category up to 16 photos
npm run fetch-images -- --force   # re-downloads everything
```

To remove a bad photo, add its title from `credits.json` to `rejected.json` and run `npm run fetch-images`:
the photo is replaced, and that title is never downloaded again.
