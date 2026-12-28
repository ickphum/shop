cd client
yarn build
rm -f ../dist.zip
zip -r ../dist.zip dist
