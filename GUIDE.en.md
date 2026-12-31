[← Design Expert](./README.en.md)　 [简体中文](./GUIDE.md)

# Start with a brief or a draft

[Explore the four sites](https://pidan0.github.io/pidan-design-expert/?lang=en) or [download the basic edition](https://github.com/Pidan0/pidan-design-expert/releases/download/v1.2.0/pidan-design-expert-basic-1.2.0.zip). The skill instructions and sample interfaces are mainly in Chinese.

## Set up the skill

1. Extract the complete `pidan-design-expert-basic` directory. It should contain `SKILL.md` and the `assets`, `scripts` and `references` folders at the top level.
2. Place it in the local skills directory of a compatible AI assistant. Refresh its skill list or restart the app. Back up any edits to a previous installation first.
3. Select the basic edition. If your assistant supports explicit invocation, use `$pidan-design-expert-basic`. If you already have the full edition installed, use one entry at a time.

> My app helps people organise similar photos. They worry about deleting the wrong one. Suggest one interaction on the homepage that would help someone decide whether to trust it. Do not upload photos. Wait for me to choose before building.

Once you pick an idea, try this follow-up.

> Build an interactive hero using sample photos. Let me compare two similar shots, pick the one I want to keep and undo the decision. Give me a local page and explain which parts are simulated.

File creation, script execution and browser access depend on your assistant and its permissions. Use material you have permission to share. Keep credentials and personal data out of briefs.

## Start with an existing design

**Review only**　“Here is my mobile booking page. Identify the two places a first-time visitor is most likely to give up. Explain why and how to test it. Leave the page unchanged.”

**Change one state**　“Keep the palette and type. Keep the form entries if booking fails. Show the failure, retry and success states at a phone width.”

**Launch materials**　“Saturday is our first pour-over class. No experience or equipment needed. Use the photos I provided for a recruitment poster, a three-panel post and a 15-second storyboard. Leave missing details blank.”

**Presentation**　“Turn my interview notes into five slides. Show who is worried about losing photos, the evidence we have and what to test next. Keep unknowns visible.”

[Switch formats](https://pidan0.github.io/pidan-design-expert/?lang=en#brief) or [read the format guide](./skills/pidan-design-expert-basic/references/formats.md). Editable files, image generation and video rendering depend on your assistant’s tools. A storyboard describes a film without rendering it.

## Reproduce the studies

Ask your assistant to create an offline stage reveal with the built-in tool. To run each example directly, extract the skill into an empty directory, open the `pidan-design-expert-basic` folder and run the commands below. The scripts use the Python 3 standard library. They write the HTML files to the parent directory and preserve files with matching names.

```sh
python3 scripts/motion.py concert ../concert.html
python3 scripts/motion.py chase ../chase.html
python3 scripts/motion.py showroom ../showroom.html
python3 scripts/motion.py develop ../develop.html
python3 scripts/motion.py ui ../ui.html
```

- **concert**　Pull back from a live show into its controls. Change the light.
- **chase**　Follow two cars on approach, then view the turn from above.
- **showroom**　Turn the car under studio lights and watch the reflections move.
- **develop**　Compare three generated landscapes. CHROMA uses separate portrait stills.
- **ui**　Scrub through sample order data. The web preview has a layout adjustment for smaller frames.

[Try the studies](https://pidan0.github.io/pidan-design-expert/?lang=en#tools)　·　[Watch all four demos](https://pidan0.github.io/pidan-design-expert/?lang=en#film-all)

## FAQ

**Can I explore without installing?**  
Yes. The three-dimensional scenes require a browser with WebGL 2. Silent demo videos are available if your browser cannot run live 3D.

**Will a single prompt reproduce a case study?**  
Each product needs its own interface, copy, media, rules and tests. The lighting cues in LUMEN, simulated laps in APEX, portrait shots in CHROMA and flight path in VEYRA are custom work.

**Where are the demos?**  
The installer contains only the skill. The web gallery hosts all four sites, five studies and videos. The data is simulated. Do not base real venue, racing or production decisions on it.

**What if the skill does not appear?**  
Check whether your assistant supports local skills. Make sure `SKILL.md` sits directly inside one `pidan-design-expert-basic` folder in the skills directory. Reload the skill list and search by the folder name.

## Version history

**1.2.0**　Adds openings, replay, scroll-driven camera moves, interface assembly, two-car racing, studio turntables and a seat sightline study. Five standalone studies are available.

**1.1.0**　Includes terrain, contour lines, stage rendering, data comparison and pixel-level colour adjustments.

[Explore the gallery](https://pidan0.github.io/pidan-design-expert/?lang=en)　·　[Get the skill](https://github.com/Pidan0/pidan-design-expert/releases/download/v1.2.0/pidan-design-expert-basic-1.2.0.zip)
