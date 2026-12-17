interface VantaInstance {
  destroy?: () => void;
  resize?: () => void;
  setOptions?: (options: Record<string, unknown>) => void;
}

declare module 'vanta/dist/vanta.fog.min' {
  const initFog: (options: Record<string, unknown>) => VantaInstance;
  export default initFog;
}

declare module 'vanta/dist/vanta.net.min' {
  const initNet: (options: Record<string, unknown>) => VantaInstance;
  export default initNet;
}
