#!/usr/bin/env bash
set -euo pipefail

source scripts/dev-web.sh

docker_cmd=(docker)
case "${1:-}" in
    --sudo-docker) docker_cmd=(sudo docker) ;;
    "") ;;
    *) printf '%s\n' 'Использование: bash dev.sh [--sudo-docker]' >&2; exit 2 ;;
esac

if ! command -v docker >/dev/null; then
    printf '%s\n' 'Для запуска нужен Docker.' >&2
    exit 1
fi

if ! "${docker_cmd[@]}" compose version >/dev/null; then
    printf '%s\n' 'Для запуска нужен Docker с плагином Compose v2.' >&2
    if command -v apt-cache >/dev/null && apt-cache show docker-compose-v2 >/dev/null 2>&1; then
        printf '%s\n' 'Установка Compose: sudo apt install docker-compose-v2' >&2
    fi
    exit 1
fi

if ! "${docker_cmd[@]}" info --format '{{.ServerVersion}}' >/dev/null; then
    if [[ "${1:-}" != --sudo-docker ]]; then
        printf '%s\n' 'Если Docker сообщает об ошибке доступа, запусти bash dev.sh --sudo-docker.' >&2
    fi
    exit 1
fi

prepare_web

compose=("${docker_cmd[@]}" compose -f compose.yaml -f compose.dev.yaml)
if ! "${compose[@]}" up --build --wait --wait-timeout 60; then
    "${compose[@]}" logs --tail 40 db web >&2 || true
    exit 1
fi

run_web
