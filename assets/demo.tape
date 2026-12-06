Output assets/demo.gif

Set Shell "bash"
Set FontSize 14
Set Width 1200
Set Height 680
Set Padding 20
Set WindowBar Colorful
Set BorderRadius 10
Set Theme "Catppuccin Mocha"
Set TypingSpeed 45ms
Set Framerate 24

Hide
Type 'export PS1="\[\e[1;36m\]❯ \[\e[0m\]" FORCE_COLOR=1'
Enter
Type 'izmir() { node dist/cli/index.js "$@"; }'
Enter
Type "clear"
Enter
Sleep 500ms
Show

# 1. Help overview
Type "izmir --help"
Enter
Sleep 2.5s

# 2. Live REST dataset table
Type "clear"
Enter
Sleep 300ms
Type "izmir get nobetcieczaneler | head -n 15"
Enter
Sleep 3.5s

# 3. CKAN catalog search
Type "clear"
Enter
Sleep 300ms
Type "izmir search otopark --limit 3"
Enter
Sleep 3s

# 4. CKAN dataset inspect
Type "izmir inspect otopark-ucretleri | head -n 22"
Enter
Sleep 3.5s

# 5. CKAN Datastore query with selected fields
Type "clear"
Enter
Sleep 300ms
Type 'izmir datastore 8dca3fb5-b7fe-4f16-91af-d8248da59f87 --limit 5 --fields "Otopark / Fiyat,0-2 saat,2-4 saat,0-24 saat"'
Enter
Sleep 3.5s

# 6. JSON + jq pipeline
Type "clear"
Enter
Sleep 300ms
Type "izmir get cbs/hastaneler --format json | jq -C '.onemliyer[0] | {ADI, ILCE, MAHALLE, ENLEM, BOYLAM}'"
Enter
Sleep 3.5s

Sleep 1s
