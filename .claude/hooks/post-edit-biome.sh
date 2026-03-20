#!/bin/bash

# Read JSON input from stdin
input=$(cat)

# Extract file path from the tool input
file_path=$(echo "$input" | jq -r '.tool_input.file_path')

# Only process JS/TS files
if [[ "$file_path" =~ \.(js|jsx|ts|tsx)$ ]]; then
    # Run biome in check-only mode (no --write flag)
    output=$(pnpm exec biome check "$file_path" 2>&1)
    exit_code=$?

    # If biome found issues, feed them back to Claude
    if [ $exit_code -ne 0 ]; then
        echo "Biome found issues in $file_path:" >&2
        echo "$output" >&2
        exit 2
    fi
fi

# Success
exit 0
