#!/bin/sh
# Atualiza o número de versão em todos os arquivos da página, para o celular não usar cópias antigas.
# Uso: ./versao.sh 4
set -e
V="$1"; [ -n "$V" ] || { echo "uso: ./versao.sh NUMERO"; exit 1; }
cd "$(dirname "$0")"
sed -i -E "s#\?v=[0-9]+\"#?v=$V\"#g" index.html manifest.webmanifest
sed -i -E "s#(from '\./[a-z-]+\.js)(\?v=[0-9]+)?'#\1?v=$V'#g" js/*.js
echo "versão $V aplicada"
