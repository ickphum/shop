rm -f server.zip
zip -r server.zip server -x "server/node_modules/*" "server/.env" "server/error.log"
