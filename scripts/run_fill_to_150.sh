#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
BUILDER="$SCRIPT_DIR/ipas_bank_builder.py"

echo "[1/2] 執行 1,090 題分批生成、Python 確定性數值驗算與 init-audit 五重防呆稽核..."
ARGS=(--batch-size 25)
if [ -n "${GAS_WEBAPP_URL:-}" ]; then
  ARGS+=(--gas-url "$GAS_WEBAPP_URL")
fi
if [ -n "${GAS_WEBAPP_URL:-}" ] && [ -n "${GC_IMPORT_TOKEN:-}" ]; then
  ARGS+=(--upload --token "$GC_IMPORT_TOKEN" --sleep 2.0)
fi

python3 "$BUILDER" "${ARGS[@]}"
echo "[2/2] 完成！25 題分批 JSON 與 18 欄總匯 CSV 位於：$SCRIPT_DIR/output_batches/"
