# Recipe: character art — prompts, sorting, keying (رسومات الشخصيات)

## Prompts (one per pose, English, give the file name you want)
Base style to prepend to every prompt:
> Flat 2D cartoon vector illustration, clean bold dark outlines, soft cel shading, faceless character (smooth blank face, no eyes, no nose, no mouth), modest clothing, full body from head to feet, centered, plain solid pure green background #00FF00, no text, no logos, vertical 9:16, high resolution, 1500px tall or more. Same character design as the reference image.

Then: who (hair, beard, clothes, shoes, cap) + the pose + props (phone screens blank; books with blank pages; no readable sacred text). Ask the user to generate the first pose and use it as the reference for the rest.

## Sorting a bulk delivery (the user does not rename files)
Look at every picture, match it to the requested pose list, copy it as `name-NN.png` into the art folder, keep originals. If two versions of a pose exist, pick the clearer one and say which.

## Keying a green background
The engine shows PNG transparency. For green-screen JPGs, key them once into PNG (any tool available: a small node script with `sharp` if present, or ask the user for transparent PNGs). Rule that works: alpha from `g − max(r, b)` (fully transparent above ~68, opaque below ~18), then pull green-tinted edge pixels back to neutral (despill), then trim the empty border. Check one keyed image on a dark background: no green halo, the ground shadow removed.

## Sizes
Characters ~1000 px tall on a 1080×1920 world look right at zoom 1; sitting poses are ~70 % of that — frame them lower and closer.
