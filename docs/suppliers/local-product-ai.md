# Local product AI pilot

This batch tool produces review drafts for KINAN before publication. It calls a locally installed Ollama vision model over loopback. Product records, prices, stock and publishing remain under the existing KINAN workflow.

## Run a batch

Start Ollama locally. Download the pilot model once, then run the script with Node.js 22.

```bash
ollama pull qwen2.5vl:7b
node scripts/local-product-ai.js batch.json > product-review.jsonl
```

Use a dedicated local batch folder and images you are authorized to process. Each record accepts up to four local image paths relative to the batch file. Each image must be at most 2 MiB. The optional KINAN_LOCAL_AI_MODEL environment variable selects a locally installed model tag.

```json
[
  {
    "id": "test-lamp",
    "title": "Desk lamp",
    "description": "Lamp with a flexible neck",
    "images": ["lamp.jpg"],
    "shipping_quote": {
      "country": "MT",
      "source": "Supplier quote reference",
      "min_days": 4,
      "max_days": 8,
      "quoted_at": "2026-12-04T08:00:00Z"
    }
  }
]
```

The output contains one JSON line per product with English and Arabic copy, keywords, image assessments, a suggested main photo and elapsed time. The shipping check validates the format and 24-hour freshness of the submitted quote. Confirm that the quote belongs to the correct SKU, route and shipping method. Missing or invalid quotes are flagged. The tool continues after a product failure and exits with status 1 when a batch contains any failures.

## Evaluate the pilot

Run a manually labelled sample of at least 30 products, including different categories, text overlays and incomplete supplier data. Record median and 95th-percentile latency after warm-up, main-photo agreement, overlay detection errors, unsupported product claims and the share of drafts approved without edits. Review image and copy suggestions against original evidence. Use the results to decide whether to test on a larger batch. Image editing and automatic import of drafts into the admin review queue are outside this pilot.
