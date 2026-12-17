export const isPhoneScreen = () => Math.min(window.screen.width, window.screen.height) < 600;

let original: string | null = null;

/** Desktop Style di HP: render selebar desktop lalu diperkecil, seperti "Situs desktop". */
export function applyLayoutViewport(choice: 'auto' | 'mobile' | 'desktop'): void {
  const meta = document.querySelector<HTMLMetaElement>('meta[name="viewport"]');
  if (!meta) return;
  original ??= meta.content;
  meta.content =
    choice === 'desktop' && isPhoneScreen() ? 'width=1100, viewport-fit=cover' : original;
}
