# iliastzanis.com

Personal site of Ilias Tzanis, served by GitHub Pages at [iliastzanis.com](https://iliastzanis.com).

Plain HTML, CSS and JavaScript. There is no build step and nothing loads from a third party.

## Run it locally

```bash
python -m http.server 8000
```

Then open http://localhost:8000.

## Where things are

- `index.html`: all of the content
- `assets/css/styles.css`: styles. The colours at the top are taken from the portrait, so change them together
- `assets/js/main.js`: email link and theme switch
- `assets/img/`: portrait (`cutout` `.webp` files for the page, `.jpg` for search engines) and `share.jpg` for link previews
- `cv/`: the source of the CV, one A4 page
- `assets/pdf/IliasTzanisCV.pdf`: the CV behind the download link

## Update the CV

Edit `cv/index.html`, open http://localhost:8000/cv/ in Chrome, and print it to PDF with background graphics on and
margins set to none. Save it as `assets/pdf/IliasTzanisCV.pdf`. The page has a fixed height and hides what does not fit,
so check that nothing is cut off at the bottom.

Fonts: `assets/fonts/`: [Commissioner](https://github.com/kosbarts/Commissioner), under the SIL Open Font License
