# Polyris website

The source of [polyris.io](https://polyris.io): the landing page and the docs of [polyris](https://github.com/Polyris/polyris), open-source data pipeline orchestration for AWS teams. It is a static Next.js site, hosted on GitHub Pages.

## Run it

Needs Node.js `^22.15.0 || >=23.5.0`.

```bash
npm ci
npm run dev # http://localhost:3000
```

Before a pull request:

```bash
npm run lint && npm run typecheck && npm run build && npm run test:run
```

`npm run build` writes the site to `out/`. A push to `main` deploys it.

## The docs

The pages under `/docs` are not in this repository. Each build generates them from the [`docs/` folder of polyris](https://github.com/Polyris/polyris/tree/main/docs), at the releases named in `polyris-docs.json`: the newest one, and the last one of each earlier minor version, which the version menu lists. To change a page, change it there; an hourly workflow picks up the docs of each new polyris release.

To preview docs that are not released yet, with polyris checked out next to this repository:

```bash
POLYRIS_DOCS_DIR=../polyris npm run dev
```

The rules for the site's code, design and copy are in [CLAUDE.md](CLAUDE.md).

## License

Copyright 2026 Quintagroup Software OÜ. Licensed under the [Apache License 2.0](LICENSE).

The Apache License does not cover:

- **The fonts.** Fixel and Geist Mono belong to their authors and are under the [SIL Open Font License 1.1](public/fonts/OFL.txt).
- **The names and logos.** The Polyris and Quintagroup names and logos, image files included, are not licensed. How you may use the Polyris ones: [trademark policy](https://github.com/Polyris/polyris/blob/main/docs/reference/TRADEMARK.md).
