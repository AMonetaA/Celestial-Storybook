export const BG_MAIN_IMAGE = "/assets/bg/bg_main.jpg";
export const HERO_BOOK_IMAGE = "/assets/book/book_main.png";

export function asPublicAsset(path: string): string {
  if (!path) {
    return "/";
  }

  return path.startsWith("/") ? path : `/${path}`;
}

