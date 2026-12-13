#!/usr/bin/env bash
# moai-cg.sh - prepare a tmux session and launch 'moai cc' (v4) inside it.
#
# Called by start-moai-cg.ps1. The logic lives in this file (rather than as an
# inline bash string in the .ps1) because a complex one-liner does not survive
# the PowerShell 5.1 -> wsl.exe argument boundary intact: redirections and the
# if/else structure get lost, so has-session leaks its stderr and the else
# branch never runs. A single argv element (this file's path) cannot break.
#
# Usage: bash moai-cg.sh [session-name] [model]
#   model: optional alias or ID (opus, opus[1m], sonnet, haiku, claude-...).
#   Passed as 'moai cc --model'. Empty = moai cc's default (opus).

set -u

S="${1:-moai}"
M="${2:-}"
PROJECT_DIR=/mnt/d/project/rhymix-ts
MOAI="$HOME/.moai/path/moai"

if [ ! -x "$MOAI" ]; then
    echo "moai-cg.sh: moai v4 not found at $MOAI (run the install.sh installer)" >&2
    exit 1
fi

# Session name: letters, digits, underscore and hyphen only.
# Same rule as the ValidatePattern on the .ps1 side.
case "$S" in
    '' | *[!A-Za-z0-9_-]*)
        echo "moai-cg.sh: invalid session name: $S" >&2
        exit 2
        ;;
esac

# Model: same rule as the .ps1 ValidatePattern - name chars plus an optional
# trailing [1m]. No spaces or quotes, so it is safe inside single quotes below.
if [ -n "$M" ] && ! [[ "$M" =~ ^[A-Za-z0-9._-]+(\[1m\])?$ ]]; then
    echo "moai-cg.sh: invalid model: $M" >&2
    exit 2
fi

# '=name' targets exactly that session; a bare '-t moai' would also match
# prefixes such as moai2.
if tmux has-session -t "=$S" 2>/dev/null; then
    echo "tmux session $S already exists - attaching only, moai cc not sent"
    if [ -n "$M" ]; then
        echo "model $M ignored for an existing session - use /model inside it"
    fi
else
    if ! tmux new-session -d -s "$S" -c "$PROJECT_DIR"; then
        echo "moai-cg.sh: tmux new-session failed for session $S" >&2
        exit 1
    fi
    # moai v4 has no 'cg'; 'cc -n' names the Claude session after the tmux
    # session, so peers address it by that name without a /rename.
    # No role flag on purpose: -l/-a start Claude in the permission bypass and
    # launcher.role_access auto is not honoured (moai 4.2650.1). A plain launch
    # runs in auto mode; type /moai leader or /moai agent once inside it.
    # Lanes keep the effort a -a launch would give them (high).
    case "$S" in
        agent-*) EFFORT='--effort high ' ;;
        *) EFFORT='' ;;
    esac
    # A name containing 'glm' starts on z.ai GLM ('moai glm', shared vault key).
    # 'moai glm' always runs in the permission bypass (auto is not available).
    case "$S" in
        *glm*) HOST=glm ;;
        *) HOST=cc ;;
    esac
    # Put moai v4 first on PATH in the pane (the pane's own shell; hooks rely
    # on /usr/local/bin/moai being the v4 link).
    tmux send-keys -t "=$S:" "export PATH=\"\$HOME/.moai/path:\$PATH\"" C-m
    if [ -n "$M" ]; then
        tmux send-keys -t "=$S:" "moai $HOST -n '$S' $EFFORT--model '$M'" C-m
    else
        tmux send-keys -t "=$S:" "moai $HOST -n '$S' $EFFORT" C-m
    fi
fi

exec tmux attach -t "=$S"
