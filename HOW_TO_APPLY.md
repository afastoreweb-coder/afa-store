# Hero Section Management: files to apply

Paths are relative to `src/` (the folder that contains `admin/`, `data/`, `lib/`), except `supabase/` which is the repo root.

NEW
- supabase/migrations/202611170001_hero_phones.sql   run once in Supabase (table + RLS + storage policies + 5 seeded rows)
- data/heroPhoneImages.ts                                  public read, `useHeroPhones()`, `invalidateHeroPhones()`
- admin/services/heroService.ts                       validate, upload with progress, replace (upload -> DB update -> delete old)
- admin/pages/HeroSection.tsx, admin/pages/hero-section.css

CHANGED
- admin/components/Sidebar.tsx   Homepage Management now expands to Hero Section / Happy Customers
- admin/components/Header.tsx    page subtitle for the hero route

TWO LINES YOU MUST ADD (files not included in the zip)
1. Router (App.tsx / routes):
     <Route path="/admin/homepage/hero" element={<HeroSection />} />   // import HeroSection from './admin/pages/HeroSection'
   Put it so it is not shadowed by the existing /admin/homepage route.
2. Homepage Hero component: keep its markup/CSS untouched and only swap each image source:
     const hero = useHeroPhones()
     <img src={hero.center ?? existingCenterImg} />   // likewise left_1, left_2, right_1, right_2

IMPORTANT: do NOT overwrite src/data/heroPhones.ts. That file already exists in the project (it exports resolveHeroPhones,
used by src/context/CatalogueContext.tsx). The earlier zip shipped a file with the same name and replaced it. Restore the
original (git checkout -- src/data/heroPhones.ts) and delete nothing else. The new Supabase helpers now live in
data/heroPhoneImages.ts.
