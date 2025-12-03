# Beatnik RMF / MIDI Music Studio

Web-based MIDI/RMF player powered by [zefie miniBAE](https://github.com/zefie/miniBAE) compiled to WebAssembly.

![Music Studio Advanced](images/beatnik-studio-advanced.png)

![Music Studio Classic](images/beatnik-studio-classic.png)

## Running

```bash
python3 -m http.server 8099
```

Open http://localhost:8099

## Studios

**Music Studio Advanced** - A/B soundbank comparison with dual WASM instances, mix slider, per-channel controls

**Music Studio Classic** - Traditional Beatnik player with lead instrument switching, channel muting, transport controls

## Structure

```
├── index.html                  Landing page
├── music-studio-advanced.html  A/B comparison studio
├── music-studio-classic.html   Classic studio
├── CMakeLists.txt              Emscripten build config
├── css/
│   ├── music-studio-advanced.css
│   └── music-studio-classic.css
├── js/
│   ├── music-studio-advanced.js
│   └── music-studio-classic.js
├── src/
│   ├── beatnik.js              JavaScript BeatnikPlayer API
│   ├── bae_wasm_api.c          WASM exports (BAE_WASM_* functions)
│   └── bae_platform_wasm.c     Platform abstraction for WASM
├── build/
│   ├── beatnik.js              Emscripten glue (compiled)
│   └── beatnik.wasm            miniBAE engine (compiled)
├── soundbanks/                 .hsb patch banks
├── rmf/                        RMF song files
├── mid/                        MIDI song files
└── images/                     UI assets
```

## Soundbanks

- Beatnik Pro v3.0.0
- WebTV Plus / Classic / Alpha
- BeOS Big Synth
- T-Mobile Sidekick
- Nokia 3510 / 5140i / 7650 / N-Gage
- Sony Ericsson P900
- SP-MIDI Meycro2 / Nano3

## Building (Optional)

Pre-built WASM files are included in `build/`. Only rebuild if modifying the C engine.

Requires [Emscripten](https://emscripten.org/docs/getting_started/downloads.html).

```bash
git clone https://github.com/zefie/miniBAE.git ../miniBAE-zefie
cd build
emcmake cmake ..
emmake make
```

## History

Originally created by Steve Hales and Jim Nitchals at Halestorm/Igor Labs, miniBAE evolved through several companies including Beatnik and Danger. The audio engine powered everything from web browser plugins to mobile devices, demonstrating its versatility and reliability.

The project has been modernized with contemporary build systems, updated dependencies, and new features while maintaining compatibility with the original API.

## Credits

Powered by [zefie miniBAE](https://github.com/zefie/miniBAE) / webcd

## License

BSD 3-Clause License - See [LICENSE](LICENSE) for details.
