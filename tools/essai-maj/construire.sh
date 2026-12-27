#!/bin/bash
# Fabrique les APK d'essai : A de départ, B et G bons, C cassé, D partie Android plus récente, E autre clé, F modifié, Z installation classique
set -e; mkdir -p apk; W=app/src/main/assets/www/js/core.js; cp $W /tmp/core.js; N=$(cat NATIVE)
# l'essai ne doit pas se connecter au vrai serveur (sinon il y crée des comptes)
sed -i -E "s#^(const ONLINE_URL = ').*(';.*)#\1ws://10.0.2.2:9\2#" app/src/main/assets/www/js/net.js; grep -q 10.0.2.2:9 app/src/main/assets/www/js/net.js
mk() { echo 1.0.$2 > VERSION; echo ${3:-$N} > NATIVE; ./gradlew -q assembleRelease --no-daemon -PversionCode=$2 -PupdateApi=http://10.0.2.2:8000/latest.json -PtestBuild=1; cp app/build/outputs/apk/release/app-release.apk apk/$1.apk; cp /tmp/core.js $W; }
mk A 10; echo "window.MARQUE='B';" >> $W; mk B 11; echo "window.MARQUE='G';" >> $W; mk G 14; echo "erreur de syntaxe (" >> $W; mk C 12; mk D 13 $((N+1)); mk Z 20
BT=$(ls -d $ANDROID_HOME/build-tools/* | sort -V | tail -1); keytool -genkeypair -keystore /tmp/autre.jks -storepass motdepasse -alias x -keyalg RSA -dname CN=x -validity 100 2>/dev/null
$BT/apksigner sign --ks /tmp/autre.jks --ks-pass pass:motdepasse --out apk/E.apk apk/B.apk
python3 - <<'PY'
# F : même APK que B, un octet changé dans un fichier de jeu
import zipfile
b = bytearray(open('apk/B.apk','rb').read()); i = zipfile.ZipFile('apk/B.apk').getinfo('assets/www/index.html'); b[i.header_offset + 30 + len(i.filename) + 60] ^= 1; open('apk/F.apk','wb').write(b)
PY
ls -l apk
