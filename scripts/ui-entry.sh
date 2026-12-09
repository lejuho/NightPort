#!/usr/bin/env bash
if ! command -v node >/dev/null 2>&1; then
  echo 'Node.js was not found in this WSL distribution. Select the distribution where NightPort is installed.' >&2
  return 1
fi
exec node report-server/project-cli.mjs ui "$@"
