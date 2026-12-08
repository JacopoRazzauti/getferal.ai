<!-- Generated from FERAL. Do not edit; run npm run docs:sync. -->
# FERAL API reference

Released version **1.0.8**.

Source commit: [`af0cc84`](https://github.com/Skovorp/feral/commit/af0cc8436ec2d978db3ddc61e878aa8dc7e0562f).

[Read this reference on the website](https://www.getferal.ai/#api-docs).

## Command-line interface

### feral doctor

Check local dependencies and CUDA

```sh
feral doctor [-h] [--json]
```

| Argument | Default | Description |
| --- | --- | --- |
| `-h`, `--help` | — | show this help message and exit |
| `--json` | False | Emit one JSON object; exit 0 on success, 1 on failed checks |

### feral validate

Validate labels and video frame counts

```sh
feral validate [-h] [--json] video_folder label_json_path
```

| Argument | Default | Description |
| --- | --- | --- |
| `-h`, `--help` | — | show this help message and exit |
| `--json` | False | Emit one JSON object; exit 0 on success, 1 on failed checks |
| `VIDEO_FOLDER` | required | Folder containing the videos referenced by labels.json |
| `LABEL_JSON_PATH` | required | Path to labels.json; checks class IDs, splits, video files and frame counts |

### feral train

Run interactive training pipeline

```sh
feral train [-h] [--output-dir OUTPUT_DIR] [--mode {lite,max,rare}]
                   [--resolution RESOLUTION] [--no-wandb] [--public-wandb]
                   [--checkpoint CHECKPOINT] [--part_subsample PART_SUBSAMPLE]
                   [--subsample_keep_rare_threshold SUBSAMPLE_KEEP_RARE_THRESHOLD]
                   [--gradient-checkpointing]
                   video_folder label_json_path
```

| Argument | Default | Description |
| --- | --- | --- |
| `-h`, `--help` | — | show this help message and exit |
| `VIDEO_FOLDER` | required | Path to the folder containing training videos |
| `LABEL_JSON_PATH` | required | Path to the label JSON file |
| `--output-dir` | None | Write answers/, checkpoints/, and run.json here; use a fresh directory for each run |
| `--mode` | None | Preset recipe overlay: lite (smallest V-JEPA 2.1, full fine-tune, cheapest); max (default backbone, 66% train / 80% eval overlap + 9-frame smoothing + EMA, best accuracy); rare (rare-class robustness: EMA & mixup off + grad-clip + class-weight cap) Choices: lite, max, rare. |
| `--resolution` | None | Square input resolution for training (e.g. 512). Overrides the backbone-native default; V-JEPA interpolates positional embeddings. |
| `--no-wandb` | False | Disable Weights & Biases logging non-interactively; metrics print to stdout only. |
| `--public-wandb` | False | Log to the shared public W&B account non-interactively (skips the prompt; public). |
| `--checkpoint`, `-c` | None | Warm-start model weights from a checkpoint with a fresh optimizer and schedule; changed target labels get a new classifier. Without a train split, use it for evaluation/inference. |
| `--part_subsample` | None | Fraction (0-1) of training samples to keep |
| `--subsample_keep_rare_threshold` | None | Keep all chunks with rare behaviors below this frequency threshold |
| `--gradient-checkpointing` | False | Enable activation/gradient checkpointing to cut VRAM (~25-30% slower; fits V-JEPA ViT-L in ~9GB at bs4). Not supported for VideoPrism. |

### feral train-config

Run training from a YAML config file

```sh
feral train-config [-h] config
```

| Argument | Default | Description |
| --- | --- | --- |
| `-h`, `--help` | — | show this help message and exit |
| `CONFIG` | required | Path to a YAML config file |

### feral infer

Run inference on a folder of videos

```sh
feral infer [-h] [--labels-json LABELS_JSON] [--output OUTPUT]
                   [--batch_size BATCH_SIZE] [--num_workers NUM_WORKERS] [--compile]
                   [--mode {lite,max}] [--resolution RESOLUTION]
                   [--save_embeddings SAVE_EMBEDDINGS]
                   checkpoint video_folder
```

| Argument | Default | Description |
| --- | --- | --- |
| `-h`, `--help` | — | show this help message and exit |
| `CHECKPOINT` | required | Path to a model checkpoint |
| `VIDEO_FOLDER` | required | Path to folder containing videos |
| `--labels-json` | None | Original labels.json for old checkpoints without class metadata; no retraining needed |
| `--output`, `-o` | None | Output JSON path (default: inference_<folder_name>.json) |
| `--batch_size`, `-b` | 8 | Batch size (default: 8) |
| `--num_workers`, `-w` | -1 | DataLoader workers (default: -1 = auto, min(16, available CPUs); 0 = main process) |
| `--compile` | False | Compile model with torch.compile |
| `--mode` | None | Inference overlap preset (model size is fixed by the checkpoint): lite (50% chunk overlap, faster); max (80% overlap + 9-frame smoothing, smoother labels, slower). Choices: lite, max. |
| `--resolution` | None | Override the square input resolution at inference (default: as trained, read from the checkpoint). |
| `--save_embeddings` | None | Path to folder to write one {filename}.npz per video with the (frames, hidden_dim) attention-pooled per-frame embeddings and a metadata JSON string. |

### feral reencode

Re-encode videos for FERAL processing

```sh
feral reencode [-h] [--processes PROCESSES] [--smallest-side SMALLEST_SIDE]
                      input_dir output_dir
```

| Argument | Default | Description |
| --- | --- | --- |
| `-h`, `--help` | — | show this help message and exit |
| `INPUT_DIR` | required | Directory containing input videos |
| `OUTPUT_DIR` | required | Directory for re-encoded videos |
| `--processes`, `-p` | 4 | Number of parallel processes (default: 4) |
| `--smallest-side`, `-s` | 512 | Downsize videos so their smallest side is at most this value, preserving aspect ratio. Videos already smaller are left as-is. (default: 512) |

## Python API

### __version__

```python
__version__
```

Installed FERAL package version.

### load_default_config

```python
load_default_config() -> dict[str, Any]
```

Return a fresh copy of the packaged training defaults.

### run_training

```python
run_training(cfg: dict) -> None
```

Run training, optionally recording lifecycle in output_dir/run.json.

### run_inference_folder

```python
run_inference_folder(checkpoint_path, video_folder, output=None, batch_size=8, num_workers=-1, compile=False, mode=None, resolution=None, save_embeddings=None, labels_json=None, training_cfg=None)
```

Run inference on every video in video_folder using a saved checkpoint and write results to JSON.

Reads the training cfg embedded in the checkpoint (falling back to
historical inference defaults for legacy checkpoints), applies optional inference-time
overrides (compile, mode -> chunk_shift, resolution -> resize_to), loads the
model and its class metadata, builds a chunk dataset/loader, runs inference,
and saves results to `output` (defaults to inference_<folder>.json). With
`save_embeddings`, also writes one `{filename}.npz` per video to that folder, holding
the (frames, hidden_dim) attention-pooled per-frame embeddings and a JSON metadata
string recording the checkpoint and settings that produced them. For old
checkpoints, ``labels_json`` is the original labels.json path (class metadata
only), and ``training_cfg`` can supply the original config dict when none was
saved. Embedded cfg remains authoritative. ``num_workers=-1`` sizes the loader
to the available CPUs (capped at 16), the same as training.

### apply_mode

```python
apply_mode(cfg: dict, mode: str | None) -> dict
```

Return ``cfg`` deep-merged with preset ``mode``. Unknown mode -> ValueError.

### PRESETS

```python
PRESETS
```

Training recipe overlays, keyed by mode name: lite, max and rare.

### BACKBONES

```python
BACKBONES
```

Supported video backbones, including their source, model identifier, hidden dimension and native image size.

### FeralModel

```python
FeralModel(backbone: str, num_classes: int, predict_per_item: int, fc_drop_rate: float, freeze_encoder_layers: int=0, pretrained: bool=True, gradient_checkpointing: bool=False, **kwargs)
```

Video backbone, attention pooling and classification head.

freeze_encoder_layers controls how many encoder blocks remain frozen.

### ClsDataset

```python
ClsDataset(partition: str, label_json_dict: dict, do_aa: bool, predict_per_item: int, num_classes: int, prefix: str, resize_to: int, chunk_shift: int, chunk_length: int, chunk_step: int, resize_style: str='square', part_sample: float=1.0, subsample_keep_rare_threshold: float | None=None, **kwargs)
```

Chunked video dataset with frame labels for training and evaluation.

### validate_labels_json

```python
validate_labels_json(labels_json: dict[str, Any], video_folder: str | os.PathLike | None) -> None
```

Validate the label JSON up-front so users get clear errors instead of
cryptic crashes deep in training.

API SHA-256: `713805645bae5a8a73f84bafe4cccaeb12ccf38adc2b9c539456fa5abda95a45`
