Phone images for the homepage hero can be put in this folder. Which phones the hero shows is no longer fixed in the code:
each hero phone is a record (src/data/heroPhones.ts, HeroPhone) whose `image` points at a file, for example "/phones/my-phone.png".
Up to five phones are shown. Use the exact file name you set in that record.

Image requirements
  - Transparent background (PNG or WebP). A WebP file works too if the record
    uses its name.
  - Shape: tall, ratio 1 : 2.05
  - Recommended size: 800 x 1640 px (maximum useful: 1000 x 2050 px)
  - Phone straight-on and upright (the site tilts and rotates it for you)
  - Leave about 3% empty space around the phone
  - Keep each file under about 300 KB

If a file is missing, that slide keeps showing the built-in drawn phone.
With no hero phones configured, five neutral drawn placeholder phones are shown (no model names).

Contact Us page: the hero image is /public/hero/contact-iphone-hero.jpg (black background, about 2:1). Replace that file to change it.
