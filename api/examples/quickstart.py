#!/usr/bin/env python3
"""Minimal 3-line quickstart for DepthCore 3D Ego-Vision Annotation API."""
import os
from depthcore_annotation import DepthCoreClient

client = DepthCoreClient(
    base_url=os.environ["DEPTHCORE_API_URL"],
    api_key=os.environ["DEPTHCORE_API_KEY"],
    api_secret=os.environ["DEPTHCORE_API_SECRET"],
)

quote = client.estimate(
    input_uri=os.environ.get("INPUT_OSS_URI", "oss://depthcore/raw/batch01/"),
    output_uri=os.environ.get("OUTPUT_OSS_URI", "oss://depthcore/deliveries/batch01/"),
    camera_type=os.environ.get("CAMERA_TYPE", "stereo"),
    tasks=os.environ.get("TASKS", "depth,slam").split(","),
)
print(f"Quote {quote.quote_id}: clips={quote.clip_count}, transfer={quote.transfer_mode}, est=¥{quote.estimated_total_cny}")

result = client.submit(quote_id=quote.quote_id).wait(poll_interval=30)
print("Batch final status:", result["status"], "settled=¥" + result["billing"]["settled_total_cny"])
for c in result["clips"]:
    print(" ", c["clip_id"], c["status"], c["delivery_oss_uri"], "QA:", c["qa_verdict"])
