# iliastzanis.com

[![Ilias Tzanis, software engineer](assets/img/share.jpg)](https://iliastzanis.com)

My personal website and CV, live at **[iliastzanis.com](https://iliastzanis.com)**.

It is written by hand in HTML, CSS and JavaScript, with no framework, no build step and nothing loaded from third
parties.

## The design

Everything comes from one photo. The slate is its background, the black is my T-shirt, and the double white line on the
collar became the detail that ties the page together:

- it draws itself beside my work history as you scroll
- it runs around the menu and the boxes
- it works like elastic under the buttons: it stretches when you press and swings back when you let go
- it closes the page as a full collar in the footer

## Under the hood

- **Theme:** light or dark follows the visitor's system, and switching opens the new theme as a circle with the View
  Transitions API
- **Motion:** CSS scroll-driven animation and `linear()` spring easing, switched off for visitors who prefer reduced
  motion
- **Type:** one variable font, whose letters grow heavier on hover
- **CV:** a single A4 page built with the same HTML and CSS

## Credits

The typeface is [Commissioner](https://github.com/kosbarts/Commissioner) by Kostas Bartsokas, under the
[SIL Open Font License](assets/fonts/OFL.txt).
