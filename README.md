# Hopfield networks

[Try the browser demo](https://hopfield.pbio.xyz/). This reconstruction of a first-year project uses bipolar pixels, Hebbian weights with zero diagonal and asynchronous updates. An exact tie leaves a pixel unchanged. Each step makes one energy-lowering flip or establishes that no further changes are possible.

The original repository had no source files. The implementation and tests here are new. The site keeps the saved patterns in memory until you reset or reload it.

Run `node --test site/memory.test.mjs` and serve `site/public` with `python3 -m http.server 8080 --bind 127.0.0.1 --directory site/public`. To publish, run `cd site && npx cf@1.1.0 deploy public`. The fonts and SIL Open Font License notices are in `site/public/fonts`.
