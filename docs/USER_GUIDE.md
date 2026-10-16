# Comfield user guide

The same guide is built into the app: open **⚙ → How to use**.

- [Start here](#start-here)
- [Engines](#engines)
- [Image studio](#image-studio)
- [Video studio](#video-studio)
- [Shots and takes](#shots-and-takes)
- [Viewer](#viewer)
- [Library](#library)
- [Models page](#models-page)
- [Costs](#costs)
- [Keyboard shortcuts](#keyboard-shortcuts)
- [Troubleshooting](#troubleshooting)

## Start here

Comfield turns a few words into images and video clips. It works like a film set: every time you press **Generate** you make a **shot**, and each variation inside it is a **take** (A, B, C, D).

1. **Connect an engine.** Open-weights models run free on your own GPU through ComfyUI. Cloud models run on Comfy Router with a Comfy API key. You can use either or both. Both are set up in **⚙ → Settings**.
2. **Pick a studio and a model.** *Image* makes stills, *Video* makes clips. The model picker sits at the top of the left panel; open-weights models are listed first.
3. **Describe the shot and press Generate** (or <kbd>Ctrl</kbd>/<kbd>⌘</kbd> + <kbd>Enter</kbd>).

### The top bar

| Element | Meaning |
| --- | --- |
| Image, Video, Library | Switch between the two studios and everything you've made. |
| Models | Browse, download and check every open model ComfyUI can run. |
| Cloud and Your GPU | Engine status: green is ready, grey is not set up, red needs attention. Click to open Settings. |
| Yellow number on a tab | Takes still generating in that studio, or model files still downloading on Models. |
| ⚙ | Settings, this guide, keyboard shortcuts, GitHub and bug reports. |

![Gear menu](screenshots/gear-menu.png)

## Engines

| | Open weights | Cloud models |
| --- | --- | --- |
| Models | Z-Image Turbo, Qwen Image Edit, LTX-2, MiniMax H3, FastH3 | Seedance, Kling, Veo, MiniMax H3, LTX 2.5, Wan, FLUX 3, Nano Banana, Seedream, GPT Image, Qwen Image, Grok Imagine |
| Runs on | Your GPU through ComfyUI (or Comfy Cloud) | Comfy Router |
| Cost | Free | Comfy credits per generation |
| Needs | Comfy Desktop or ComfyUI, the model files, `npm run setup:local` once | A Comfy API key with credits |
| Progress | Real step-by-step progress | Queue position and an estimate |

**No GPU?** In Settings, set *Open-weights models* to **On Comfy Cloud**. The same workflows run on Comfy Cloud with your API key (needs a Comfy Cloud plan with API access).

Everything you generate is downloaded to your computer as soon as it's ready, into `data/media/`. Provider links expire; your files don't.

## Image studio

Work through the left panel from top to bottom, then press **Generate**.

![Image studio](screenshots/image-studio.png)

| Control | What it does |
| --- | --- |
| **Model** | Click the model card to see every image model, what each is good at and whether it's ready. Badges: *Open weights*, *Top pick*, *New*, *Fast*. |
| **Reference images** | Add with **+** or drag files and finished takes in. Use them to edit an image ("make it night time"), combine people and products, or keep a look. They're numbered, so you can write "put the jacket from image 2 on the person in image 1". Qwen Image Edit needs at least one. |
| **Prompt** | Describe the subject, setting, light and mood. Click an idea under an empty prompt to start from an example. |
| **Enhance** | Rewrites a short idea into a detailed prompt using Claude through Comfy Router (needs an API key). **Undo** restores your text. |
| **Style** | Adds one look to the prompt: Cinematic, Photoreal, Editorial, Analog 35mm, Neon Noir, Golden Hour, Product Shot, Anime, 3D Toon, Claymation, Watercolor, Comic Ink, Vaporwave, Dark Fantasy. Click again to remove it. |
| **Direct the shot** | Shot size, camera angle, lens, depth of field and lighting, like a film set. |
| **Aspect ratio, resolution** | Shape and size. Each model offers the sizes it supports. |
| **Takes** | Make 1 to 4 variations in one go. |
| **Advanced** | A seed to repeat a result exactly, and things to avoid (negative prompt) on models that support it. |

The line under **Generate** says where the run happens and, for cloud models, roughly what it will cost.

## Video studio

![Video studio](screenshots/video-studio.png)

| Control | What it does |
| --- | --- |
| **Start frame** | Animate an image: the clip begins exactly on it. Drag in a file or a finished image, or press **Animate** on any image. |
| **End frame** | Choose where the shot lands; the model fills in the motion between the two frames. Add a start frame first. The arrows button swaps them. |
| **References** | Without a start frame, some models accept reference images to keep a character or product consistent. |
| **Camera motion** | 27 moves: Locked Off, Handheld, Dolly In/Out, Crash Zoom In/Out, Dolly Zoom, Super Dolly, Orbit Left/Right, 360 Orbit, Bullet Time, Crane Up/Down, Tilt Up/Down, Pan Left/Right, Truck Left/Right, Whip Pan, FPV Drone, Aerial Reveal, Snorricam, Through Object, Rack Focus, Barrel Roll. Hover a tile to preview it. **Auto** lets the model decide. Moves become precise camera direction in the prompt; Veo and Kling also get native camera controls. |
| **Duration** | Clip length in seconds; each model lists the lengths it supports. |
| **Sound** | Models with sound generate a synchronized soundtrack: ambience, effects, music or dialogue. |

**Tip:** for the most control, make an image first, pick the best take, then press **Animate**. That image becomes the first frame of your video.

## Shots and takes

The right side of each studio is the feed, newest shot first.

- **While generating:** each take shows its status (in queue, loading models, sampling with step numbers), the elapsed time and a progress bar. **×** cancels it.
- **If a take fails:** it says what went wrong and what to do. **Try again** reruns it with a new seed.
- **Hover a finished take:** **Animate** (images), **Favorite**, **Download**. Click to open the viewer.
- **Drag a finished image** onto a frame or reference slot to reuse it.
- **Reuse settings** loads the shot's prompt and settings back into the composer.
- **Trash** deletes the whole shot after you confirm.

Generations keep running if you close the page, and Comfield picks them back up after a restart.

## Viewer

![Viewer](screenshots/viewer.png)

| Action | What it does |
| --- | --- |
| **Animate** | Sends the image to the Video studio as the start frame. |
| **Use as reference** | Adds the image to the Image studio's references. |
| **Download** | Saves the original file. |
| **Reuse settings** | Loads the prompt and settings into the composer. |
| **Favorite, Delete** | Same as in the feed. |
| **Show sent prompt** | The full prompt after styles, camera moves and shot settings were added. |

<kbd>←</kbd> <kbd>→</kbd> step through takes; <kbd>Esc</kbd> closes.

## Library

![Library](screenshots/library.png)

Every finished image and video from both studios, newest first. Search by prompt or model, or filter to images, videos or favorites. Files live in `data/media/`: back it up to keep your work, or delete `data/` to start fresh.

## Models page

![Models page](screenshots/models.png)

The **Models** tab lists every open model in ComfyUI's template library, read live from your own ComfyUI, so it grows when ComfyUI updates.

- **Tabs** sort models by what they make: *Image*, *Video*, *Audio*, *3D*, *Text* (language models) and *Tools* (upscalers, depth, segmentation, background removal, frame interpolation). *All* shows every type in sections.
- **Filters** narrow the list to *Ready in Comfield*, *Downloaded* or *Not downloaded*. The search box matches names, tags and descriptions.
- The badge at the top right shows the free space on the drive where models are saved. **Check again** re-reads ComfyUI's folders after you add files by hand.

| Label | Meaning |
| --- | --- |
| **Ready in Comfield** | The files are on disk and the studio can use the model now. **Use in studio** opens it with the model selected. |
| **Downloaded** | Every file for at least one of its workflows is on disk. **Open in ComfyUI** loads that workflow in ComfyUI. |
| **Works in Comfield** | The studio can use this model once its files are downloaded. |
| No label | Not downloaded yet. "1 of 4 files already on disk" means shared files, such as text encoders, are already there. |

### Downloading a model

![Model details](screenshots/models-detail.png)

1. Click a model, or its **Download…** button. The panel lists each of its workflows with the exact files, the ComfyUI folder each goes in, and their sizes. For models the studio can use, the first set is **Everything Comfield needs** for that model.
2. Press **Download N missing files**. Files already on disk are skipped, so shared text encoders and VAEs only download once.
3. Progress shows in the panel, in **Downloads** at the top of the page, and as a badge on the **Models** tab. You can go back to the studio while it runs.

- **Cancel** stops a download and deletes the partial file.
- **Retry** resumes a failed download where it stopped.
- **Gated models**: a few models ask you to accept a license on Hugging Face first. Accept it on the model's page, then add a Hugging Face read token in **Settings → Model downloads**.
- Files go into ComfyUI's own model folders (with Comfy Desktop, its shared models folder), so ComfyUI sees them too. Comfield checks free space before each download.

## Costs

| | Cost |
| --- | --- |
| Open-weights models | Free: your GPU and electricity. |
| Cloud models | Paid per generation from your Comfy workspace credits. The estimate under **Generate** comes from Comfy Router and is multiplied by the number of takes. |
| Enhance | A small Claude request through Comfy Router. |
| Canceling a cloud take | May still be charged if the provider already started. |

Add credits and see usage at [platform.comfy.org](https://platform.comfy.org).

## Keyboard shortcuts

| Keys | Action |
| --- | --- |
| <kbd>Ctrl</kbd>/<kbd>⌘</kbd> + <kbd>Enter</kbd> | Generate |
| <kbd>/</kbd> | Jump to the prompt |
| <kbd>?</kbd> | Open the shortcuts guide |
| <kbd>←</kbd> <kbd>→</kbd> | Previous or next take in the viewer |
| <kbd>Esc</kbd> | Close the viewer, menus and dialogs |

## Troubleshooting

| Problem | Fix |
| --- | --- |
| Your GPU is grey | ComfyUI isn't running. Open [Comfy Desktop](https://www.comfy.org/download) or start ComfyUI. Comfield checks ports 8188 and 8000; set another address in Settings. |
| Your GPU is red | The Comfy API proxy couldn't start. Run `npm run setup:local` (Python 3.10+), then **Check again** in Settings. |
| Missing model files | The model picker lists the missing files. Click **Download in Models** to fetch them. |
| A download failed | Press **Retry** to resume. If the model is gated, accept its license on Hugging Face and add a token in Settings. |
| The Models page is empty | It reads the list from ComfyUI. Start Comfy Desktop, then click **Check again**. |
| Out of GPU memory | Pick 480p or a shorter duration, close other GPU apps. |
| First run is slow | Models load the first time; later takes are faster. Switching model families reloads them. |
| Key rejected or out of credits | Check the key in Settings and your balance on platform.comfy.org. |
| Blocked by a safety filter | Cloud providers refuse some prompts and images. Rephrase or try another model. |

Still stuck? [Open an issue](https://github.com/synthetic-ape/comfield/issues/new).
