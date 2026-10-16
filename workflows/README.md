# Comfield workflows

API-format ComfyUI graphs with input bindings for Comfield, converted from the official ComfyUI workflow templates (`comfyui_workflow_templates` 0.11.69, ComfyUI 0.37.2) and execution-verified on an RTX 4070 Ti SUPER 16 GB / 64 GB RAM machine with ComfyUI dynamic VRAM. Each `<id>.json` contains metadata, `defaults`, `bindings` (key -> every node input that must receive the value), `optional`, `outputs`, `constraints`, `required_models` (with download URLs), `verified` (test run) and the API-format `graph`.

| id | mode | source template | binding keys | defaults |
|---|---|---|---|---|
| `z-image-turbo` | t2i | `image_z_image_turbo` | prompt, seed, steps, width, height, batch | width=1024, height=1024, steps=8, batch=1 |
| `qwen-image-edit-2511` | edit | `image_qwen_image_edit_2511` | prompt, seed, steps, image_1, image_2, image_3 | steps=4 |
| `ltx2-t2v` | t2v | `video_ltx2_t2v_distilled` | prompt, seed, width, height, length, fps | width=1280, height=704, length=121, fps=24 |
| `ltx2-i2v` | i2v | `video_ltx2_i2v_distilled` | prompt, seed, width, height, length, fps, image_1 | width=1280, height=704, length=121, fps=24 |
| `ltx2-flf2v` | flf2v | `video_ltx2_i2v_distilled` | prompt, seed, width, height, length, fps, image_1, end_image | width=1280, height=704, length=121, fps=24 |
| `minimax-h3-t2v` | t2v | `video_minimax_h3_t2v` | prompt, seed, width, height, length, steps | width=864, height=480, length=124, fps=24, steps=8 |
| `minimax-h3-i2v` | i2v | `video_minimax_h3_i2v` | prompt, seed, width, height, length, steps, image_1 | width=864, height=480, length=124, fps=24, steps=8 |
| `minimax-h3-flf2v` | flf2v | `video_minimax_h3_i2v` | prompt, seed, width, height, length, steps, image_1, end_image | width=864, height=480, length=124, fps=24, steps=8 |
| `fasth3-t2v` | t2v | `video_fastvideo_fasth3_t2v` | prompt, seed, width, height, length | width=1344, height=768, length=124, fps=24, steps=8 |
| `fasth3-i2v` | i2v | `video_fastvideo_fasth3_i2v` | prompt, seed, width, height, length, image_1 | width=1344, height=768, length=124, fps=24, steps=8 |
| `fasth3-flf2v` | flf2v | `video_fastvideo_fasth3_i2v` | prompt, seed, width, height, length, image_1, end_image | width=1344, height=768, length=124, fps=24, steps=8 |

## Measured timings (RTX 4070 Ti SUPER 16 GB, 64 GB RAM)

Server-side execution time (`execution_start` -> `execution_success`), single job at a time.

| Workflow | Settings | Time |
|---|---|---|
| z-image-turbo | 1024x1024, 8 steps | 6.6 s warm, ~19 s incl. model load |
| z-image-turbo | 768x768, 8 steps | 5.4 s warm, ~18 s cold |
| qwen-image-edit-2511 | ~1 MP output, 2 reference images, 4 steps | ~17-19 s warm, ~41 s incl. model load |
| ltx2-t2v | 1280x704, 121 frames (5 s), 8+3 steps | 126 s (incl. model reload) |
| ltx2-t2v | 640x384, 49 frames (2 s) | 104 s cold |
| ltx2-i2v | 640x384, 49 frames (2 s) | 90 s (models in RAM) |
| ltx2-flf2v | 1280x704, 121 frames (5 s) | 142 s (incl. model reload) |
| ltx2-flf2v | 640x384, 49 frames (2 s) | 108 s |
| minimax-h3-t2v | 864x480, 124 frames (5.2 s), 8 steps | 103 s incl. model load (~8 s/step) |
| minimax-h3-t2v | 1344x768 (native), 124 frames | 341 s (~36 s/step) |
| minimax-h3-t2v / i2v / flf2v | 640x352, 56 frames (2.3 s) | 41 s cold / 30 s / 32 s warm |
| fasth3-t2v | 1344x768 (native), 124 frames, 8 steps | 150 s |
| fasth3-t2v | 864x480, 124 frames | 72 s incl. model swap |
| fasth3-t2v / i2v / flf2v | 640x352, 56 frames (2.3 s) | 31 s / 26 s / 27 s |

Switching between model families costs a reload (ComfyUI re-reads weights from disk; e.g. Z-Image 6.6 s -> ~19 s,
Qwen Edit ~18 s -> ~41 s). LTX-2 runs keep system RAM nearly full (bf16 19B + Gemma-3-12B).

## Using a workflow file

1. Deep-copy `graph`.
2. For every binding key you have a value for, write the value into **every** `{node, input}` listed under
   `bindings[key]` (e.g. LTX `fps` goes to 3 inputs, H3 i2v `width` goes to the crop node and the conditioning node).
3. Images: upload with `POST /upload/image` (multipart field `image`), then put the returned `name`
   (prefixed with `subfolder/` if one is returned) into the `image_*` / `end_image` bindings (always `LoadImage.image`).
4. For an optional image the user did not supply, apply `optional[key]`: delete `remove_nodes` from the graph and
   delete each `remove_inputs` entry from its node's `inputs`. (Only `qwen-image-edit-2511` has optional inputs:
   `image_2`, `image_3`; `image_1` is required. All `image_1`/`end_image` bindings in video workflows are required.)
5. `POST /prompt` with `{"prompt": graph, "client_id": ...}`; poll `GET /history/{prompt_id}` (or listen on the
   websocket). Output files are listed under `history[id].outputs[<output node>]` - note that `SaveVideo` reports its
   mp4 under the key `images` (plus a sibling `animated: [true]`), same as `SaveImage`. On Windows the returned
   `subfolder` uses backslashes (`comfield\test`); pass it back verbatim to `GET /view?filename=&subfolder=&type=output`.

General gotchas
- Every stored graph contains placeholder values: LoadImage filenames are `example.png` (does not exist - always
  bind images) and seeds are 0. Randomise the seed per request: ComfyUI caches identical prompts and returns the
  cached result instantly without writing a new file.
- `filename_prefix` is `comfield/<id>` on every save node, so outputs land in `output/comfield/`.
- All video workflows produce an mp4 (H.264, 24 fps) **with an AAC stereo audio track** generated by the model
  (LTX-2: `LTXVAudioVAEDecode`, 24 kHz; MiniMax/FastH3: `VAEDecodeAudio`, 32 kHz) muxed by `CreateVideo`.
- None of the workflows use a negative prompt (all are cfg 1 / guidance-distilled), so there is no `negative` binding.
- Node ids are the template's ids (subgraphs flattened; inner ids kept when unique). Ids >= 200 were added during
  conversion (extra LoadImage / crop / guide nodes, the LTX distilled LoRA).

## Workflows

### Z-Image Turbo (`z-image-turbo`)

Fast photorealistic text-to-image generation in 8 steps with Alibaba's 6B Z-Image Turbo.

- Source template: `image_z_image_turbo`
- Bindings: `prompt`, `seed`, `steps`, `width`, `height`, `batch`
- Constraints: size_multiple=16, min_side=512, max_side=2048
- Verified: 768x768, 8 steps (model warm; first cold load ~18 s) -> 5.4 s
- Required models:
  - `models/diffusion_models/z_image_turbo_bf16.safetensors` - [download](https://huggingface.co/Comfy-Org/z_image_turbo/resolve/main/split_files/diffusion_models/z_image_turbo_bf16.safetensors)
  - `models/text_encoders/qwen_3_4b.safetensors` - [download](https://huggingface.co/Comfy-Org/z_image_turbo/resolve/main/split_files/text_encoders/qwen_3_4b.safetensors)
  - `models/vae/ae.safetensors` - [download](https://huggingface.co/Comfy-Org/z_image_turbo/resolve/main/split_files/vae/ae.safetensors)

No negative prompt (cfg=1, ConditioningZeroOut). Distilled for 8 steps; 4-10 steps usable. Works well from ~0.5 to ~2 MP; 1024x1024 or 1536x1024-class sizes recommended. Batch >1 is supported (one SaveImage writes all images). Measured on RTX 4070 Ti SUPER: 1024x1024 ~6.6 s warm, ~19 s when the model has to be (re)loaded (e.g. after another workflow ran).

### Qwen Image Edit 2511 (`qwen-image-edit-2511`)

Edit an image with a text instruction, optionally using up to two extra reference images (Qwen-Image-Edit-2511, Lightning 4-step).

- Source template: `image_qwen_image_edit_2511`
- Bindings: `prompt`, `seed`, `steps`, `image_1`, `image_2`, `image_3`; optional: `image_2`, `image_3`
- Constraints: min_images=1, max_images=3
- Verified: image_1 768x768 -> 1024x1024 output, 2 reference images, 4 steps (cold model load; warm ~17-19 s) -> 40.9 s
- Required models:
  - `models/diffusion_models/qwen_image_edit_2511_fp8mixed.safetensors` - [download](https://huggingface.co/Comfy-Org/Qwen-Image-Edit_ComfyUI/resolve/main/split_files/diffusion_models/qwen_image_edit_2511_fp8mixed.safetensors)
  - `models/text_encoders/qwen_2.5_vl_7b_fp8_scaled.safetensors` - [download](https://huggingface.co/Comfy-Org/HunyuanVideo_1.5_repackaged/resolve/main/split_files/text_encoders/qwen_2.5_vl_7b_fp8_scaled.safetensors)
  - `models/vae/qwen_image_vae.safetensors` - [download](https://huggingface.co/Comfy-Org/Qwen-Image_ComfyUI/resolve/main/split_files/vae/qwen_image_vae.safetensors)
  - `models/loras/Qwen-Image-Edit-2511-Lightning-4steps-V1.0-bf16.safetensors` - [download](https://huggingface.co/lightx2v/Qwen-Image-Edit-2511-Lightning/resolve/main/Qwen-Image-Edit-2511-Lightning-4steps-V1.0-bf16.safetensors)

Output size/aspect follows image_1 (FluxKontextImageScale snaps it to the nearest ~1 MP Kontext resolution); there are no width/height bindings. Refer to inputs in the prompt as 'image 1', 'image 2', 'image 3' (numbered in the order they are connected, so if only two images are given they are images 1 and 2 - fill image_2 before image_3). Lightning LoRA path baked in: 4 steps, cfg 1 (no negative prompt). For the non-LoRA quality path use the template's 40 steps / cfg 4 without node 153. Measured: ~1 MP output with 2 references ~17-19 s warm, ~41 s when the models must be (re)loaded. The stored LoadImage filenames are placeholders - the app must set image_1 (and remove/replace image_2/image_3 per `optional`).

### LTX-2 Text to Video (`ltx2-t2v`)

Generate a short video with synchronized audio from a text prompt using Lightricks LTX-2 (19B).

- Source template: `video_ltx2_t2v_distilled`
- Bindings: `prompt`, `seed`, `width`, `height`, `length`, `fps`
- Constraints: size_multiple=64, min_side=256, max_side=1920, length_rule=8n+1, min_length=9, max_length=257, fps=[24, 25]
- Verified: 640x384, 49 frames (~2 s) @ 24 fps, 8+3 steps (cold model load) -> 103.7 s
- Required models:
  - `models/checkpoints/ltx-2-19b-dev.safetensors` - [download](https://huggingface.co/Lightricks/LTX-2/resolve/main/ltx-2-19b-dev.safetensors)
  - `models/loras/ltx-2-19b-distilled-lora-384.safetensors` - [download](https://huggingface.co/Lightricks/LTX-2/resolve/main/ltx-2-19b-distilled-lora-384.safetensors)
  - `models/latent_upscale_models/ltx-2-spatial-upscaler-x2-1.0.safetensors` - [download](https://huggingface.co/Lightricks/LTX-2/resolve/main/ltx-2-spatial-upscaler-x2-1.0.safetensors)
  - `models/text_encoders/gemma_3_12B_it.safetensors` - [download](https://huggingface.co/Comfy-Org/ltx-2/resolve/main/split_files/text_encoders/gemma_3_12B_it.safetensors)

Two-stage LTX-2 pipeline (distilled recipe): stage 1 samples at half resolution (8 sigmas, cfg 1), the latent is upscaled x2 with the spatial upscaler and refined (3 sigmas). Because the installed checkpoint is the full ltx-2-19b-dev (bf16, 43 GB) rather than ltx-2-19b-distilled, the distilled LoRA (strength 1.0) is applied to the dev model for both stages - this is the officially supported 'dev + distilled LoRA = distilled' combination. Audio is generated jointly (LTXVAudioVAEDecode -> CreateVideo.audio), so the mp4 has a soundtrack; describe sounds/dialogue in the prompt. No negative prompt (cfg 1). width/height must be multiples of 64 (stage 1 runs at width/2 x height/2, which must be multiples of 32). length must be 8n+1 frames; fps feeds the conditioning, the audio latent and CreateVideo, so set all three together (bindings do). Seed is bound to both stages' RandomNoise. Memory/speed (RTX 4070 Ti SUPER 16 GB, 64 GB RAM): the bf16 19B transformer (37 GB) is streamed to the GPU by ComfyUI dynamic VRAM and gemma-3-12B (26 GB) is loaded for text encoding, so system RAM is nearly full during a run (~8 GB free observed) - keep other RAM-hungry apps closed. Measured: 1280x704, 121 frames (5 s) in ~126 s including model (re)load; 640x384, 49 frames in ~90-105 s (load-dominated). Larger than 1280x704 / 121 frames was not tested on 16 GB.

### LTX-2 Image to Video (`ltx2-i2v`)

Animate a start image into a short video with synchronized audio using Lightricks LTX-2 (19B).

- Source template: `video_ltx2_i2v_distilled`
- Bindings: `prompt`, `seed`, `width`, `height`, `length`, `fps`, `image_1`
- Constraints: size_multiple=64, min_side=256, max_side=1920, length_rule=8n+1, min_length=9, max_length=257, fps=[24, 25]
- Verified: 640x384, 49 frames (~2 s) @ 24 fps, 8+3 steps (models cached in RAM) -> 89.9 s
- Required models:
  - `models/checkpoints/ltx-2-19b-dev.safetensors` - [download](https://huggingface.co/Lightricks/LTX-2/resolve/main/ltx-2-19b-dev.safetensors)
  - `models/loras/ltx-2-19b-distilled-lora-384.safetensors` - [download](https://huggingface.co/Lightricks/LTX-2/resolve/main/ltx-2-19b-distilled-lora-384.safetensors)
  - `models/latent_upscale_models/ltx-2-spatial-upscaler-x2-1.0.safetensors` - [download](https://huggingface.co/Lightricks/LTX-2/resolve/main/ltx-2-spatial-upscaler-x2-1.0.safetensors)
  - `models/text_encoders/gemma_3_12B_it.safetensors` - [download](https://huggingface.co/Comfy-Org/ltx-2/resolve/main/split_files/text_encoders/gemma_3_12B_it.safetensors)

Two-stage LTX-2 pipeline (distilled recipe): stage 1 samples at half resolution (8 sigmas, cfg 1), the latent is upscaled x2 with the spatial upscaler and refined (3 sigmas). Because the installed checkpoint is the full ltx-2-19b-dev (bf16, 43 GB) rather than ltx-2-19b-distilled, the distilled LoRA (strength 1.0) is applied to the dev model for both stages - this is the officially supported 'dev + distilled LoRA = distilled' combination. Audio is generated jointly (LTXVAudioVAEDecode -> CreateVideo.audio), so the mp4 has a soundtrack; describe sounds/dialogue in the prompt. No negative prompt (cfg 1). width/height must be multiples of 64 (stage 1 runs at width/2 x height/2, which must be multiples of 32). length must be 8n+1 frames; fps feeds the conditioning, the audio latent and CreateVideo, so set all three together (bindings do). Seed is bound to both stages' RandomNoise. Memory/speed (RTX 4070 Ti SUPER 16 GB, 64 GB RAM): the bf16 19B transformer (37 GB) is streamed to the GPU by ComfyUI dynamic VRAM and gemma-3-12B (26 GB) is loaded for text encoding, so system RAM is nearly full during a run (~8 GB free observed) - keep other RAM-hungry apps closed. Measured: 1280x704, 121 frames (5 s) in ~126 s including model (re)load; 640x384, 49 frames in ~90-105 s (load-dominated). Larger than 1280x704 / 121 frames was not tested on 16 GB. The start image is center-cropped/resized to width x height (node 102), so choose width/height with the image's aspect ratio to avoid cropping. The image is also re-applied in stage 2 (LTXVImgToVideoInplace x2).

### LTX-2 First+Last Frame to Video (`ltx2-flf2v`)

Animate between a start image and an end image, with synchronized audio, using LTX-2 (19B).

- Source template: `video_ltx2_i2v_distilled`
- Bindings: `prompt`, `seed`, `width`, `height`, `length`, `fps`, `image_1`, `end_image`
- Constraints: size_multiple=64, min_side=256, max_side=1920, length_rule=8n+1, min_length=9, max_length=257, fps=[24, 25]
- Verified: 640x384, 49 frames (~2 s) @ 24 fps, 8+3 steps (partial model reload); also verified at 1280x704x121 in 141.8 s -> 107.6 s
- Required models:
  - `models/checkpoints/ltx-2-19b-dev.safetensors` - [download](https://huggingface.co/Lightricks/LTX-2/resolve/main/ltx-2-19b-dev.safetensors)
  - `models/loras/ltx-2-19b-distilled-lora-384.safetensors` - [download](https://huggingface.co/Lightricks/LTX-2/resolve/main/ltx-2-19b-distilled-lora-384.safetensors)
  - `models/latent_upscale_models/ltx-2-spatial-upscaler-x2-1.0.safetensors` - [download](https://huggingface.co/Lightricks/LTX-2/resolve/main/ltx-2-spatial-upscaler-x2-1.0.safetensors)
  - `models/text_encoders/gemma_3_12B_it.safetensors` - [download](https://huggingface.co/Comfy-Org/ltx-2/resolve/main/split_files/text_encoders/gemma_3_12B_it.safetensors)

Two-stage LTX-2 pipeline (distilled recipe): stage 1 samples at half resolution (8 sigmas, cfg 1), the latent is upscaled x2 with the spatial upscaler and refined (3 sigmas). Because the installed checkpoint is the full ltx-2-19b-dev (bf16, 43 GB) rather than ltx-2-19b-distilled, the distilled LoRA (strength 1.0) is applied to the dev model for both stages - this is the officially supported 'dev + distilled LoRA = distilled' combination. Audio is generated jointly (LTXVAudioVAEDecode -> CreateVideo.audio), so the mp4 has a soundtrack; describe sounds/dialogue in the prompt. No negative prompt (cfg 1). width/height must be multiples of 64 (stage 1 runs at width/2 x height/2, which must be multiples of 32). length must be 8n+1 frames; fps feeds the conditioning, the audio latent and CreateVideo, so set all three together (bindings do). Seed is bound to both stages' RandomNoise. Memory/speed (RTX 4070 Ti SUPER 16 GB, 64 GB RAM): the bf16 19B transformer (37 GB) is streamed to the GPU by ComfyUI dynamic VRAM and gemma-3-12B (26 GB) is loaded for text encoding, so system RAM is nearly full during a run (~8 GB free observed) - keep other RAM-hungry apps closed. Measured: 1280x704, 121 frames (5 s) in ~126 s including model (re)load; 640x384, 49 frames in ~90-105 s (load-dominated). Larger than 1280x704 / 121 frames was not tested on 16 GB. The start image is center-cropped/resized to width x height (node 102), so choose width/height with the image's aspect ratio to avoid cropping. The image is also re-applied in stage 2 (LTXVImgToVideoInplace x2). The end image is resized/cropped the same way (node 311) and anchored at the last frame with LTXVAddGuide (strength 1.0) in both stages; guide frames are cropped with LTXVCropGuides after each stage. This first+last-frame graph is a custom adaptation (no official LTX-2.0 FLF2V template; it mirrors the LTX-2.3 FLF2V template's LTXVAddGuide approach). Verified at defaults too (1280x704, 121 frames, ~142 s incl. model reload). Works best when start and end images share composition; with very different images the change tends to happen late/abruptly.

### MiniMax H3 Text to Video (`minimax-h3-t2v`)

Generate a video with native synchronized audio (voice, SFX, music) from a text prompt using MiniMax H3 (turbo 8-step).

- Source template: `video_minimax_h3_t2v`
- Bindings: `prompt`, `seed`, `width`, `height`, `length`, `steps`
- Constraints: size_multiple=32, min_side=256, max_side=1344, max_pixels=1032192, length_rule=17n+5, min_length=5, max_length=362, fps=[24]
- Verified: 640x352, 56 frames (~2.3 s) @ 24 fps, 8 steps (cold model load); also verified 864x480x124 in 103.0 s and 1344x768x124 in 340.7 s -> 41.3 s
- Required models:
  - `models/diffusion_models/minimax_h3_fl2va_pruned_int8_convrot.safetensors` - [download](https://huggingface.co/Comfy-Org/MiniMax-H3/resolve/main/diffusion_models/minimax_h3_fl2va_pruned_int8_convrot.safetensors)
  - `models/loras/minimax_h3_fl2v_turbo_8step_v1.0_comfyui_bf16.safetensors` - [download](https://huggingface.co/lightx2v/Minimax-h3-Turbo/resolve/main/minimax_h3_fl2v_turbo_8step_v1.0_comfyui_bf16.safetensors)
  - `models/text_encoders/qwen3vl_32b_minimax_h3_nvfp4_awq.safetensors` - [download](https://huggingface.co/Comfy-Org/MiniMax-H3/resolve/main/text_encoders/qwen3vl_32b_minimax_h3_nvfp4_awq.safetensors)
  - `models/vae/minimax_h3_video_vae_fp16.safetensors` - [download](https://huggingface.co/Comfy-Org/MiniMax-H3/resolve/main/vae/minimax_h3_video_vae_fp16.safetensors)
  - `models/vae/minimax_h3_audio_vae_fp32.safetensors` - [download](https://huggingface.co/Comfy-Org/MiniMax-H3/resolve/main/vae/minimax_h3_audio_vae_fp32.safetensors)

MiniMax H3 fl2va open weights (int8) with the lightx2v turbo 8-step LoRA baked in (8 steps, res_multistep, BasicGuider - no cfg/negative). Without the LoRA the template uses 20 steps. Measured (RTX 4070 Ti SUPER 16 GB, 124 frames = 5.2 s): 864x480 ~103 s incl. model load (~63 s of it sampling at ~8 s/step); native 1344x768 ~341 s (~36 s/step) - fits in 16 GB. Cheap 640x352x56 runs take ~30-41 s. The model is native 24 fps: fps is fixed (CreateVideo fps=24, no fps binding). length is a frame count on the 17k+5 grid (5, 22, 39, 56, 73, 90, 107, 124 = ~5.2 s, 141, ...; other values are snapped up by the node); trained range ~124-362. width/height must be multiples of 32; native canvas is 768 short edge, capped at 1344x768 px area. Audio comes from VAEDecodeAudio into CreateVideo.audio. Prompts should describe shots, motion and the audio (dialogue/SFX/music) in one block.

### MiniMax H3 Image to Video (`minimax-h3-i2v`)

Animate a start image into a video with native synchronized audio using MiniMax H3 (turbo 8-step).

- Source template: `video_minimax_h3_i2v`
- Bindings: `prompt`, `seed`, `width`, `height`, `length`, `steps`, `image_1`
- Constraints: size_multiple=32, min_side=256, max_side=1344, max_pixels=1032192, length_rule=17n+5, min_length=5, max_length=362, fps=[24]
- Verified: 640x352, 56 frames (~2.3 s) @ 24 fps, 8 steps (models warm) -> 30.1 s
- Required models:
  - `models/diffusion_models/minimax_h3_fl2va_pruned_int8_convrot.safetensors` - [download](https://huggingface.co/Comfy-Org/MiniMax-H3/resolve/main/diffusion_models/minimax_h3_fl2va_pruned_int8_convrot.safetensors)
  - `models/loras/minimax_h3_fl2v_turbo_8step_v1.0_comfyui_bf16.safetensors` - [download](https://huggingface.co/lightx2v/Minimax-h3-Turbo/resolve/main/minimax_h3_fl2v_turbo_8step_v1.0_comfyui_bf16.safetensors)
  - `models/text_encoders/qwen3vl_32b_minimax_h3_nvfp4_awq.safetensors` - [download](https://huggingface.co/Comfy-Org/MiniMax-H3/resolve/main/text_encoders/qwen3vl_32b_minimax_h3_nvfp4_awq.safetensors)
  - `models/vae/minimax_h3_video_vae_fp16.safetensors` - [download](https://huggingface.co/Comfy-Org/MiniMax-H3/resolve/main/vae/minimax_h3_video_vae_fp16.safetensors)
  - `models/vae/minimax_h3_audio_vae_fp32.safetensors` - [download](https://huggingface.co/Comfy-Org/MiniMax-H3/resolve/main/vae/minimax_h3_audio_vae_fp32.safetensors)

MiniMax H3 fl2va open weights (int8) with the lightx2v turbo 8-step LoRA baked in (8 steps, res_multistep, BasicGuider - no cfg/negative). Without the LoRA the template uses 20 steps. Measured (RTX 4070 Ti SUPER 16 GB, 124 frames = 5.2 s): 864x480 ~103 s incl. model load (~63 s of it sampling at ~8 s/step); native 1344x768 ~341 s (~36 s/step) - fits in 16 GB. Cheap 640x352x56 runs take ~30-41 s. The model is native 24 fps: fps is fixed (CreateVideo fps=24, no fps binding). length is a frame count on the 17k+5 grid (5, 22, 39, 56, 73, 90, 107, 124 = ~5.2 s, 141, ...; other values are snapped up by the node); trained range ~124-362. width/height must be multiples of 32; native canvas is 768 short edge, capped at 1344x768 px area. Audio comes from VAEDecodeAudio into CreateVideo.audio. Prompts should describe shots, motion and the audio (dialogue/SFX/music) in one block. Input images are auto-labelled <Picture 1> (start) and <Picture 2> (end) for the text encoder; the prompt can refer to them by those tags. The start image is cover-cropped to width x height by node 201 (the H3 node itself would stretch it), so pick width/height close to the image's aspect ratio.

### MiniMax H3 First+Last Frame to Video (`minimax-h3-flf2v`)

Generate a video with native audio that moves from a start image to an end image using MiniMax H3 (turbo 8-step).

- Source template: `video_minimax_h3_i2v`
- Bindings: `prompt`, `seed`, `width`, `height`, `length`, `steps`, `image_1`, `end_image`
- Constraints: size_multiple=32, min_side=256, max_side=1344, max_pixels=1032192, length_rule=17n+5, min_length=5, max_length=362, fps=[24]
- Verified: 640x352, 56 frames (~2.3 s) @ 24 fps, 8 steps (models warm) -> 32.1 s
- Required models:
  - `models/diffusion_models/minimax_h3_fl2va_pruned_int8_convrot.safetensors` - [download](https://huggingface.co/Comfy-Org/MiniMax-H3/resolve/main/diffusion_models/minimax_h3_fl2va_pruned_int8_convrot.safetensors)
  - `models/loras/minimax_h3_fl2v_turbo_8step_v1.0_comfyui_bf16.safetensors` - [download](https://huggingface.co/lightx2v/Minimax-h3-Turbo/resolve/main/minimax_h3_fl2v_turbo_8step_v1.0_comfyui_bf16.safetensors)
  - `models/text_encoders/qwen3vl_32b_minimax_h3_nvfp4_awq.safetensors` - [download](https://huggingface.co/Comfy-Org/MiniMax-H3/resolve/main/text_encoders/qwen3vl_32b_minimax_h3_nvfp4_awq.safetensors)
  - `models/vae/minimax_h3_video_vae_fp16.safetensors` - [download](https://huggingface.co/Comfy-Org/MiniMax-H3/resolve/main/vae/minimax_h3_video_vae_fp16.safetensors)
  - `models/vae/minimax_h3_audio_vae_fp32.safetensors` - [download](https://huggingface.co/Comfy-Org/MiniMax-H3/resolve/main/vae/minimax_h3_audio_vae_fp32.safetensors)

MiniMax H3 fl2va open weights (int8) with the lightx2v turbo 8-step LoRA baked in (8 steps, res_multistep, BasicGuider - no cfg/negative). Without the LoRA the template uses 20 steps. Measured (RTX 4070 Ti SUPER 16 GB, 124 frames = 5.2 s): 864x480 ~103 s incl. model load (~63 s of it sampling at ~8 s/step); native 1344x768 ~341 s (~36 s/step) - fits in 16 GB. Cheap 640x352x56 runs take ~30-41 s. The model is native 24 fps: fps is fixed (CreateVideo fps=24, no fps binding). length is a frame count on the 17k+5 grid (5, 22, 39, 56, 73, 90, 107, 124 = ~5.2 s, 141, ...; other values are snapped up by the node); trained range ~124-362. width/height must be multiples of 32; native canvas is 768 short edge, capped at 1344x768 px area. Audio comes from VAEDecodeAudio into CreateVideo.audio. Prompts should describe shots, motion and the audio (dialogue/SFX/music) in one block. Input images are auto-labelled <Picture 1> (start) and <Picture 2> (end) for the text encoder; the prompt can refer to them by those tags. The start image is cover-cropped to width x height by node 201 (the H3 node itself would stretch it), so pick width/height close to the image's aspect ratio. The end image is cover-cropped by MiniMaxH3ImageToVideo itself.

### FastH3 Text to Video (`fasth3-t2v`)

Generate a video with native synchronized audio (voice, SFX, music) from a text prompt using FastVideo FastH3, an 8-step distilled MiniMax H3.

- Source template: `video_fastvideo_fasth3_t2v`
- Bindings: `prompt`, `seed`, `width`, `height`, `length`
- Constraints: size_multiple=32, min_side=256, max_side=1344, max_pixels=1032192, length_rule=17n+5, min_length=5, max_length=362, fps=[24]
- Verified: 640x352, 56 frames (~2.3 s) @ 24 fps, 8 steps (DiT cold, text encoder/VAEs cached); also verified 864x480x124 in 71.8 s and 1344x768x124 in 150.3 s -> 30.6 s
- Required models:
  - `models/diffusion_models/fastvideo_fasth3_8step_v2_pruned_int8_convrot.safetensors` - [download](https://huggingface.co/FastVideo/FastVideo-FastH3-Comfy/resolve/main/diffusion_models/fastvideo_fasth3_8step_v2_pruned_int8_convrot.safetensors)
  - `models/text_encoders/qwen3vl_32b_minimax_h3_nvfp4_awq.safetensors` - [download](https://huggingface.co/Comfy-Org/MiniMax-H3/resolve/main/text_encoders/qwen3vl_32b_minimax_h3_nvfp4_awq.safetensors)
  - `models/vae/minimax_h3_video_vae_fp16.safetensors` - [download](https://huggingface.co/Comfy-Org/MiniMax-H3/resolve/main/vae/minimax_h3_video_vae_fp16.safetensors)
  - `models/vae/minimax_h3_audio_vae_fp32.safetensors` - [download](https://huggingface.co/Comfy-Org/MiniMax-H3/resolve/main/vae/minimax_h3_audio_vae_fp32.safetensors)

FastVideo FastH3 8-step V2 (DMD2-distilled MiniMax H3, int8) with Video Sparse Attention (BlockSparseAttention vsa 10%) and MiniMaxH3SigmaShift; fixed 8 steps, no cfg/negative (no steps binding). Sparse attention only engages above 12288 tokens, so FastH3 is most advantageous at the native 1344x768 default. Measured (RTX 4070 Ti SUPER 16 GB, 124 frames = 5.2 s): 1344x768 ~150 s, 864x480 ~72 s (both incl. some model reloading); cheap 640x352x56 runs ~26-31 s. The model is native 24 fps: fps is fixed (CreateVideo fps=24, no fps binding). length is a frame count on the 17k+5 grid (5, 22, 39, 56, 73, 90, 107, 124 = ~5.2 s, 141, ...; other values are snapped up by the node); trained range ~124-362. width/height must be multiples of 32; native canvas is 768 short edge, capped at 1344x768 px area. Audio comes from VAEDecodeAudio into CreateVideo.audio. Prompts should describe shots, motion and the audio (dialogue/SFX/music) in one block.

### FastH3 Image to Video (`fasth3-i2v`)

Animate a start image into a video with native synchronized audio using FastVideo FastH3, an 8-step distilled MiniMax H3.

- Source template: `video_fastvideo_fasth3_i2v`
- Bindings: `prompt`, `seed`, `width`, `height`, `length`, `image_1`
- Constraints: size_multiple=32, min_side=256, max_side=1344, max_pixels=1032192, length_rule=17n+5, min_length=5, max_length=362, fps=[24]
- Verified: 640x352, 56 frames (~2.3 s) @ 24 fps, 8 steps (models warm) -> 25.8 s
- Required models:
  - `models/diffusion_models/fastvideo_fasth3_8step_v2_pruned_int8_convrot.safetensors` - [download](https://huggingface.co/FastVideo/FastVideo-FastH3-Comfy/resolve/main/diffusion_models/fastvideo_fasth3_8step_v2_pruned_int8_convrot.safetensors)
  - `models/text_encoders/qwen3vl_32b_minimax_h3_nvfp4_awq.safetensors` - [download](https://huggingface.co/Comfy-Org/MiniMax-H3/resolve/main/text_encoders/qwen3vl_32b_minimax_h3_nvfp4_awq.safetensors)
  - `models/vae/minimax_h3_video_vae_fp16.safetensors` - [download](https://huggingface.co/Comfy-Org/MiniMax-H3/resolve/main/vae/minimax_h3_video_vae_fp16.safetensors)
  - `models/vae/minimax_h3_audio_vae_fp32.safetensors` - [download](https://huggingface.co/Comfy-Org/MiniMax-H3/resolve/main/vae/minimax_h3_audio_vae_fp32.safetensors)

FastVideo FastH3 8-step V2 (DMD2-distilled MiniMax H3, int8) with Video Sparse Attention (BlockSparseAttention vsa 10%) and MiniMaxH3SigmaShift; fixed 8 steps, no cfg/negative (no steps binding). Sparse attention only engages above 12288 tokens, so FastH3 is most advantageous at the native 1344x768 default. Measured (RTX 4070 Ti SUPER 16 GB, 124 frames = 5.2 s): 1344x768 ~150 s, 864x480 ~72 s (both incl. some model reloading); cheap 640x352x56 runs ~26-31 s. The model is native 24 fps: fps is fixed (CreateVideo fps=24, no fps binding). length is a frame count on the 17k+5 grid (5, 22, 39, 56, 73, 90, 107, 124 = ~5.2 s, 141, ...; other values are snapped up by the node); trained range ~124-362. width/height must be multiples of 32; native canvas is 768 short edge, capped at 1344x768 px area. Audio comes from VAEDecodeAudio into CreateVideo.audio. Prompts should describe shots, motion and the audio (dialogue/SFX/music) in one block. Input images are auto-labelled <Picture 1> (start) and <Picture 2> (end) for the text encoder; the prompt can refer to them by those tags. The start image is cover-cropped to width x height by node 201 (the H3 node itself would stretch it), so pick width/height close to the image's aspect ratio.

### FastH3 First+Last Frame to Video (`fasth3-flf2v`)

Generate a video with native audio that moves from a start image to an end image using FastVideo FastH3, an 8-step distilled MiniMax H3.

- Source template: `video_fastvideo_fasth3_i2v`
- Bindings: `prompt`, `seed`, `width`, `height`, `length`, `image_1`, `end_image`
- Constraints: size_multiple=32, min_side=256, max_side=1344, max_pixels=1032192, length_rule=17n+5, min_length=5, max_length=362, fps=[24]
- Verified: 640x352, 56 frames (~2.3 s) @ 24 fps, 8 steps (models warm) -> 27.3 s
- Required models:
  - `models/diffusion_models/fastvideo_fasth3_8step_v2_pruned_int8_convrot.safetensors` - [download](https://huggingface.co/FastVideo/FastVideo-FastH3-Comfy/resolve/main/diffusion_models/fastvideo_fasth3_8step_v2_pruned_int8_convrot.safetensors)
  - `models/text_encoders/qwen3vl_32b_minimax_h3_nvfp4_awq.safetensors` - [download](https://huggingface.co/Comfy-Org/MiniMax-H3/resolve/main/text_encoders/qwen3vl_32b_minimax_h3_nvfp4_awq.safetensors)
  - `models/vae/minimax_h3_video_vae_fp16.safetensors` - [download](https://huggingface.co/Comfy-Org/MiniMax-H3/resolve/main/vae/minimax_h3_video_vae_fp16.safetensors)
  - `models/vae/minimax_h3_audio_vae_fp32.safetensors` - [download](https://huggingface.co/Comfy-Org/MiniMax-H3/resolve/main/vae/minimax_h3_audio_vae_fp32.safetensors)

FastVideo FastH3 8-step V2 (DMD2-distilled MiniMax H3, int8) with Video Sparse Attention (BlockSparseAttention vsa 10%) and MiniMaxH3SigmaShift; fixed 8 steps, no cfg/negative (no steps binding). Sparse attention only engages above 12288 tokens, so FastH3 is most advantageous at the native 1344x768 default. Measured (RTX 4070 Ti SUPER 16 GB, 124 frames = 5.2 s): 1344x768 ~150 s, 864x480 ~72 s (both incl. some model reloading); cheap 640x352x56 runs ~26-31 s. The model is native 24 fps: fps is fixed (CreateVideo fps=24, no fps binding). length is a frame count on the 17k+5 grid (5, 22, 39, 56, 73, 90, 107, 124 = ~5.2 s, 141, ...; other values are snapped up by the node); trained range ~124-362. width/height must be multiples of 32; native canvas is 768 short edge, capped at 1344x768 px area. Audio comes from VAEDecodeAudio into CreateVideo.audio. Prompts should describe shots, motion and the audio (dialogue/SFX/music) in one block. Input images are auto-labelled <Picture 1> (start) and <Picture 2> (end) for the text encoder; the prompt can refer to them by those tags. The start image is cover-cropped to width x height by node 201 (the H3 node itself would stretch it), so pick width/height close to the image's aspect ratio. The end image is cover-cropped by MiniMaxH3ImageToVideo itself.

## Not included / substitutions

- LTX-2: the `video_ltx2_*_distilled` templates expect `ltx-2-19b-distilled.safetensors` (not installed); their graphs are used with the installed `ltx-2-19b-dev.safetensors` + `ltx-2-19b-distilled-lora-384.safetensors` (strength 1.0) and the full `gemma_3_12B_it.safetensors` instead of `gemma_3_12B_it_fp4_mixed`. The non-distilled dev templates (20-step, cfg 4 first stage) were not used because they are several times slower.
- `ltx2-flf2v` has no official LTX-2.0 template; it is built from `video_ltx2_i2v_distilled` plus the `LTXVAddGuide`/`LTXVCropGuides` end-frame approach of `video_ltx2_3_flf2v`.
- LTX-2.3 / LTX-2.5 templates need weights that are not installed; MiniMax H3 reference-to-video / multiframe templates need `minimax_h3_ref2va_pruned_int8_convrot.safetensors` (not installed). `api_*` templates are paid partner-node workflows and were ignored.
- MiniMax/FastH3 templates reference `minimax_h3_video_vae_int8_convrot.safetensors`; the installed `minimax_h3_video_vae_fp16.safetensors` is used instead.
- `fasth3-flf2v` was not requested but is free: the FastH3 template subgraph is a first/last-frame graph.
