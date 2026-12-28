prepare_web() {
    if ! command -v node >/dev/null || ! command -v npm >/dev/null; then
        printf '%s\n' 'Для запуска веб-клиента нужны Node.js и npm.' >&2
        exit 1
    fi

    local mobile=apps/mobile
    local installed_lock="$mobile/node_modules/.package-lock.json"
    if [[ ! -f "$mobile/node_modules/expo/bin/cli" || ! -f "$installed_lock" ||
          "$mobile/package.json" -nt "$installed_lock" || "$mobile/package-lock.json" -nt "$installed_lock" ]]; then
        npm --prefix "$mobile" ci --no-audit --no-fund
    fi
}

run_web() {
    printf '\n%s\n' 'Веб-клиент: http://localhost:8081' 'Swagger UI: http://localhost:8000/docs'
    if [[ "${1:-}" == --local ]]; then
        EXPO_OFFLINE=1 exec setsid npm --prefix apps/mobile run web:local
    fi
    exec npm --prefix apps/mobile run web
}
