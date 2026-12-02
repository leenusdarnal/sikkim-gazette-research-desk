const config = {
  kit: {
    csp: {
      mode: "hash",
      directives: {
        "default-src": ["self"],
        "base-uri": ["self"],
        "form-action": ["self"],
        "frame-ancestors": ["none"],
        "object-src": ["none"],
        "script-src": ["self", "https://cdn.jsdelivr.net", "wasm-unsafe-eval"],
        "worker-src": ["self", "blob:", "https://cdn.jsdelivr.net"],
        "connect-src": [
          "self",
          "https://cdn.jsdelivr.net",
          "https://tessdata.projectnaptha.com",
        ],
        "img-src": ["self", "data:", "blob:"],
        "font-src": ["self", "data:"],
        "style-src": ["self", "unsafe-inline"],
      },
    },
  },
};

export default config;
