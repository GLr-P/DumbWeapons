#!/bin/sh
# Compare models on the same ideas, all at once: sh scripts/lab/models.sh "idea" "idea"   Pictures: shots/m-<model><n>.png
for m in deepseek-ai/deepseek-v4.1-flash-1214 zai-org/glm-5.3 openai/gpt-oss-120b qwen/qwen3.8-27b; do (TAG=m-$(basename $m) MODEL=@cf/$m timeout 58 node scripts/weapons.mjs "$@" | cut -c1-${WIDE:-330} | sed "s|^|$(basename $m) > |") & done; wait
