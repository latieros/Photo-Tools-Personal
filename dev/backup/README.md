# Backups

Copies of tools kept before a big rewrite. They are not part of the site.

- `glitch-filter-before-webgl.html`: the Glitch Filter as it was before moving its effects to the graphics chip
  (WebGL), from commit 9f55fcf ("Glitch Filter: works on videos and moving GIFs, with sound").
  To put it back: copy it over `glitch-filter.html`, then run `python3 dev/build.py stamp`, `check` and `test`.
  The same version is also in git history: `git show 9f55fcf:glitch-filter.html`.
