#!/usr/bin/env bash
set -euo pipefail

cd -- "$(dirname -- "${BASH_SOURCE[0]}")"

if [[ $# -gt 1 ]]; then
    printf '%s\n' 'Использование: bash dev.sh [--docker | --sudo-docker]' >&2
    exit 2
fi

case "${1:-}" in
    --docker) exec bash scripts/dev-docker.sh ;;
    --sudo-docker) exec bash scripts/dev-docker.sh --sudo-docker ;;
    "") ;;
    *) printf '%s\n' 'Использование: bash dev.sh [--docker | --sudo-docker]' >&2; exit 2 ;;
esac

source scripts/dev-web.sh

for command in curl flock setsid; do
    if ! command -v "$command" >/dev/null; then
        printf 'Для локального запуска нужна команда %s.\n' "$command" >&2
        exit 1
    fi
done

mkdir -p -m 700 .dev
exec 9>.dev/run.lock
if ! flock -n 9; then
    printf '%s\n' 'Локальная версия проекта уже запущена.' >&2
    exit 1
fi

venv="$PWD/.dev/venv"
requirements=apps/api/requirements.txt
if [[ ! -x "$venv/bin/python" ]]; then
    for candidate in python3.13 python3.12 python3.11 python3.10; do
        if command -v "$candidate" >/dev/null; then
            "$candidate" -m venv --without-pip "$venv"
            break
        fi
    done
fi

if [[ ! -x "$venv/bin/python" ]]; then
    printf '%s\n' 'Для зависимостей API нужен Python 3.10–3.13.' >&2
    exit 1
fi

if ! cmp -s "$requirements" "$venv/installed-requirements.txt"; then
    if ! python3 -m pip --version >/dev/null 2>&1; then
        printf '%s\n' 'Для установки зависимостей API нужен pip. На Ubuntu: sudo apt install python3-pip' >&2
        exit 1
    fi
    python3 -m pip --python "$venv/bin/python" install -r "$requirements"
    cp "$requirements" "$venv/installed-requirements.txt"
fi

prepare_web

if curl --noproxy '*' -sS --max-time 1 http://127.0.0.1:8000/health >/dev/null 2>&1; then
    printf '%s\n' 'Порт 8000 уже занят. Останови запущенный API перед локальным запуском.' >&2
    exit 1
fi

api_pid=
web_pid=
postgres_started=
cleanup() {
    if [[ -n "$web_pid" ]]; then
        kill -TERM -- "-$web_pid" 2>/dev/null || kill "$web_pid" 2>/dev/null || true
        wait "$web_pid" 2>/dev/null || true
    fi
    if [[ -n "$api_pid" ]]; then
        kill "$api_pid" 2>/dev/null || true
        wait "$api_pid" 2>/dev/null || true
    fi
    if [[ -n "$postgres_started" ]]; then
        "$pg_bin/pg_ctl" -D "$pgdata" -m fast -w stop >/dev/null
    fi
}
trap cleanup EXIT
trap 'exit 130' INT
trap 'exit 143' TERM

if [[ -z "${DATABASE_URL:-}" ]]; then
    pgdata="$PWD/.dev/postgres"
    pg_bin=$(pg_config --bindir 2>/dev/null || true)
    if [[ -f "$pgdata/PG_VERSION" ]]; then
        read -r pg_version < "$pgdata/PG_VERSION"
        if [[ -x "/usr/lib/postgresql/$pg_version/bin/pg_ctl" ]]; then
            pg_bin="/usr/lib/postgresql/$pg_version/bin"
        fi
    fi
    if [[ ! -x "$pg_bin/initdb" ]]; then
        printf '%s\n' 'Для локальной базы нужен PostgreSQL. На Ubuntu: sudo apt install postgresql' >&2
        exit 1
    fi

    if [[ ! -f "$pgdata/PG_VERSION" ]]; then
        "$pg_bin/initdb" -D "$pgdata" -U social_help --auth-local=trust --auth-host=scram-sha-256 --encoding=UTF8 --locale=C --no-instructions
    fi
    if ! "$pg_bin/pg_ctl" -D "$pgdata" status >/dev/null; then
        "$pg_bin/pg_ctl" -D "$pgdata" -l "$PWD/.dev/postgres.log" -o "-c listen_addresses='' -k ." -w start 9>&-
        postgres_started=1
    fi
    database_exists=$("$pg_bin/psql" -X -h "$pgdata" -U social_help -d postgres -v ON_ERROR_STOP=1 -Atc "SELECT 1 FROM pg_database WHERE datname = 'social_help'")
    if [[ "$database_exists" != 1 ]]; then
        "$pg_bin/createdb" -h "$pgdata" -U social_help social_help
    fi
    socket_path=$("$venv/bin/python" -c 'from sys import argv; from urllib.parse import quote; print(quote(argv[1], safe=""))' "$pgdata")
    export DATABASE_URL="postgresql://social_help@/social_help?host=$socket_path"
fi

(
    cd apps/api
    exec "$venv/bin/python" -m uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload --reload-dir app
) 9>&- &
api_pid=$!

for (( attempt = 0; attempt < 30; attempt++ )); do
    if ! kill -0 "$api_pid" 2>/dev/null; then
        break
    fi
    if curl --noproxy '*' -fsS --max-time 1 http://127.0.0.1:8000/health >/dev/null 2>&1; then
        if [[ -n "${pgdata:-}" && "${DEV_AUTO_LOGIN:-1}" == 1 ]]; then
            credentials_path="$PWD/.dev/login.json"
            dev_login=$(
                cd apps/api
                umask 077
                exec "$venv/bin/python" -m app.scripts.prepare_dev_login "$credentials_path"
            )
            read -r EXPO_PUBLIC_DEV_LOGIN_EMAIL EXPO_PUBLIC_DEV_LOGIN_PASSWORD <<< "$dev_login"
            export EXPO_PUBLIC_DEV_LOGIN_EMAIL EXPO_PUBLIC_DEV_LOGIN_PASSWORD
        fi

        run_web --local </dev/null 9>&- &
        web_pid=$!
        wait "$web_pid"
        exit
    fi
    sleep 1
done

printf '%s\n' 'API не запустился. Проверь сообщения Uvicorn выше.' >&2
exit 1
