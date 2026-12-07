// GPL-3.0 model from github.com/CSSLab/maia-platform-frontend, pinned by commit
const COMMIT = 'f262e444692171caa5560ee006037bd535a03bd0';

export const MODEL = {
  url: `https://raw.githubusercontent.com/CSSLab/maia-platform-frontend/${COMMIT}/public/maia3/maia3_simplified.onnx`,
  path: `maia/${COMMIT.slice(0, 8)}/maia3.onnx`,
  bytes: 45_683_801,
  sha256: '47172964fecdc8ee8018e15059dc679baef550766bc7adacec227ada1288624b',
};

export const ORT_WASM = 'ort-wasm-simd-threaded.wasm';

export const ortDir = (version: string): string => `maia/ort-${version}/`;
