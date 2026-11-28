AFA Store - MacBook showcase rebuilt to match the target image

Copy these files into your project at the SAME paths (overwrite):
  src/components/MacBookShowcase.tsx
  src/components/MacBookShowcase.css
  src/components/MacBookPosterCarousel.tsx
  src/components/MacBookPosterCarousel.css
  public/showcase/macbook-frame.webp        (NEW frame artwork, 1673 x 840)

Home.tsx is unchanged (it already renders <MacBookShowcase /> right after the hero).
The old public/macbook-showcase.png is no longer used; you can delete it.
Hard-refresh the browser (Ctrl+Shift+R) after copying.
