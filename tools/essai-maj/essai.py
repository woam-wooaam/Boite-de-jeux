"""Essai des mises à jour des jeux sur un Android émulé (voir .github/workflows/essai-maj.yml)."""
import json, re, subprocess, sys, threading, time, urllib.request, http.server, functools, websocket
PKG = 'fr.boiteajeux.app'; latest = {}; bad = []
def adb(*a, ok=True):
    r = subprocess.run(['adb', *a], capture_output=True, text=True)
    if ok and r.returncode: print('adb', a, r.stdout, r.stderr)
    return r.stdout.strip()
class H(http.server.SimpleHTTPRequestHandler):
    def __init__(s, *a, **k): super().__init__(*a, directory='apk', **k)
    def log_message(s, *a): pass
    def do_GET(s):
        if s.path != '/latest.json': return super().do_GET()
        b = json.dumps(latest).encode(); s.send_response(200); s.send_header('Content-Length', str(len(b))); s.end_headers(); s.wfile.write(b)
srv = http.server.ThreadingHTTPServer(('0.0.0.0', 8000), H); threading.Thread(target=srv.serve_forever, daemon=True).start()
def publish(code, f):
    latest.clear(); latest.update(tag_name=f'v1.0.{code}+{code}', body=f'Notes {code}', assets=[dict(name='x.apk', size=1000, browser_download_url=f'http://10.0.2.2:8000/{f}')])
def js(code, tries=40):
    for _ in range(tries):
        try:
            pid = adb('shell', 'pidof', PKG, ok=False).split()[0]
            adb('forward', 'tcp:9222', f'localabstract:webview_devtools_remote_{pid}')
            pages = json.load(urllib.request.urlopen('http://127.0.0.1:9222/json', timeout=5))
            w = websocket.create_connection(pages[0]['webSocketDebuggerUrl'], timeout=15, suppress_origin=True)
            w.send(json.dumps(dict(id=1, method='Runtime.evaluate', params=dict(expression=code, returnByValue=True, awaitPromise=True))))
            while True:
                m = json.loads(w.recv())
                if m.get('id') == 1: break
            w.close(); r = m['result']
            return r['result'].get('value') if 'exceptionDetails' not in r else 'ERREUR ' + str(r['result'].get('description'))[:200]
        except Exception as e: err = e; time.sleep(1)
    return f'pas de page : {err}'
def until(code, sec=60):
    t = time.time()
    while time.time() - t < sec:
        v = js(code)
        if v and not str(v).startswith(('ERREUR', 'pas de')): return v
        time.sleep(1)
    return v
def start(): adb('shell', 'am', 'start', '-W', '-n', PKG + '/.MainActivity'); time.sleep(4)
def stop(): adb('shell', 'am', 'force-stop', PKG); time.sleep(1)
def check(name, got, want):
    ok = want(got) if callable(want) else got == want
    print(('OK    ' if ok else 'ECHEC ') + name + ' : ' + str(got), flush=True)
    if not ok: bad.append(name)
WHERE = "location.href.replace(/^.*(android_asset|www-\\d+).*$/,'$1')+' '+Bridge.getVersion()+' '+(window.MARQUE||'-')"
DATA = "Store.get('name','')+' '+Store.get('rec',0)"
print('Android', adb('shell', 'getprop', 'ro.build.version.release'), '| WebView', re.findall(r'versionName=(\S+)', adb('shell', 'dumpsys', 'package', 'com.google.android.webview') + adb('shell', 'dumpsys', 'package', 'com.android.webview'))[:1])
adb('shell', 'settings', 'put', 'global', 'window_animation_scale', '0'); adb('install', '-r', 'apk/A.apk'); publish(10, 'A.apk'); start()
until("window.__booted")
time.sleep(2); js("if(App._cls==='perms')home()"); check('1 jeux d\'origine', js(WHERE), 'android_asset 1.0.10 -'); js("App.profile.name='Testeur';Store.set('name','Testeur');Store.set('rec',777)"); time.sleep(6)
publish(11, 'E.apk'); js("Updater.check(true)"); check('2 mauvaise signature refusée', until("Updater.info&&document.querySelector('.up-modal')?Updater.ready+' '+document.querySelector('.up-banner').textContent:''", 30), lambda v: str(v).startswith('false 🎁'))
js("document.querySelectorAll('.modal').forEach(m=>m.remove());Updater.info=null")
publish(11, 'F.apk'); js("window.__m='';const o=window.__onWebUpdate;window.__onWebUpdate=j=>{window.__m=j;o(j)};Updater.check(true)"); check('3 fichier modifié refusé', until("window.__m", 30), lambda v: '"error"' in str(v))
js("document.querySelectorAll('.modal').forEach(m=>m.remove());Updater.info=null")
publish(11, 'B.apk'); js("Updater.check(true)"); check('4 téléchargé en silence', until("Updater.ready?document.querySelector('.up-banner').textContent:''"), lambda v: 'prête' in str(v)); adb('shell', 'screencap', '-p', '/sdcard/1.png'); adb('pull', '/sdcard/1.png', 'ecran1.png')
stop(); start(); until("window.__booted"); time.sleep(1)
check('5 nouveaux jeux au lancement suivant', js(WHERE), 'www-11 1.0.11 B'); check('5 profil et record conservés', js(DATA), 'Testeur 777'); check('5 lien Nouveautés', js("document.querySelector('.version').textContent"), lambda v: 'Nouveautés' in str(v))
adb('shell', 'screencap', '-p', '/sdcard/2.png'); adb('pull', '/sdcard/2.png', 'ecran2.png')
r = js("Bridge.startHost('Test')"); adb('forward', 'tcp:9333', 'tcp:47777')
check('6 les invités WiFi reçoivent les nouveaux jeux', urllib.request.urlopen('http://127.0.0.1:9333/bundle.json').read().decode(), lambda v: '"code":11' in v); js("Bridge.stopHost()")
check('6 questions du quiz lisibles', js("Bridge.readAsset('questions/quiz.csv').length"), lambda v: isinstance(v, int) and v > 1000)
check('6 three.js se charge', js("new Promise(r=>{BJ3D.loadThree(()=>r(!!window.THREE));setTimeout(()=>r('non'),9000)})"), True)
publish(12, 'C.apk'); js("Updater.last=0;Updater.info=null;Updater.ready=false;Updater.check(true)"); until("Updater.ready"); js("Updater.apply()"); time.sleep(4)
check('7 jeux cassés : page cassée', js("typeof App"), lambda v: v == 'undefined' or 'not defined' in str(v)); check('7 retour aux jeux d\'origine', until("window.__booted&&typeof App!=='undefined'?" + WHERE + ":''", 60), 'android_asset 1.0.10 -'); check('7 profil conservé', js(DATA), 'Testeur 777')
js("Updater.check(true)"); check('7 la version cassée n\'est plus proposée en silence', until("Updater.info&&document.querySelector('.up-banner').textContent", 30), lambda v: str(v).startswith('🎁'))
stop(); start(); until("window.__booted"); check('7 relance normale', js(WHERE), 'android_asset 1.0.10 -')
publish(13, 'D.apk'); js("Updater.last=0;Updater.check(false)"); check('8 partie Android plus récente : voie classique', until("Updater.info&&!document.querySelector('.up-banner').classList.contains('hidden')&&document.querySelector('.up-banner').textContent", 40), lambda v: str(v).startswith('🎁'))
publish(14, 'G.apk'); js("Updater.last=0;Updater.info=null;Updater.check(true)"); ETAT = "JSON.stringify({pret:Updater.ready,cls:App._cls,session:!!App.session,salon:!!Online.room,modal:document.querySelectorAll('.modal').length,vu:document.visibilityState,ev:window.__ev})"
until("Updater.ready"); js("window.__ev=[];document.addEventListener('visibilitychange',()=>__ev.push(document.visibilityState))"); print('avant', js(ETAT)); adb('shell', 'input', 'keyevent', 'KEYCODE_HOME'); time.sleep(3); print('fond', js(ETAT)); start(); time.sleep(5); print('retour', js(ETAT))
check('9 retour sur l\'appli : appliqué tout seul', until("window.__booted&&typeof App!=='undefined'?" + WHERE + ":''"), 'www-14 1.0.14 G'); check('9 profil conservé', js(DATA), 'Testeur 777')
js("Sauvegarde.save();localStorage.clear()"); stop(); start(); until("window.__booted"); check('10 mémoire effacée : copie de secours', js(DATA), 'Testeur 777')
adb('install', '-r', 'apk/Z.apk'); start(); until("window.__booted"); check('11 installation classique par-dessus', js(WHERE), 'android_asset 1.0.20 -'); check('11 profil conservé', js(DATA), 'Testeur 777')
# notifications d'invitation : affichage, ouverture en la touchant, service Google sans projet valable
ACT = PKG + '/.MainActivity'; UID = '0123456789ab'; NOTIF = lambda: 'invitations' in adb('shell', 'dumpsys', 'notification', '--noredact') and "t'invite" in adb('shell', 'dumpsys', 'notification', '--noredact')
if int(adb('shell', 'getprop', 'ro.build.version.sdk')) >= 33: adb('shell', 'am', 'start', '-n', ACT, '--es', 'essai', UID); time.sleep(3); check('12 sans autorisation : rien', NOTIF(), False); adb('shell', 'pm', 'grant', PKG, 'android.permission.POST_NOTIFICATIONS')
adb('shell', 'am', 'start', '-n', ACT, '--es', 'essai', UID); time.sleep(3); check('12 notification affichée', NOTIF(), True)
adb('shell', 'cmd', 'statusbar', 'expand-notifications'); time.sleep(3); open('ecran-notif.png', 'wb').write(subprocess.run(['adb', 'exec-out', 'screencap', '-p'], capture_output=True).stdout); adb('shell', 'cmd', 'statusbar', 'collapse')
adb('shell', 'am', 'force-stop', PKG); time.sleep(1); adb('shell', 'am', 'start', '-W', '-n', ACT, '--es', 'invite', UID); until("window.__booted"); check('13 appli fermée, invitation touchée', until("Notifs.want||''", 20), UID)
js("Notifs.want=null;Store.set('invEnCours',null)"); adb('shell', 'am', 'start', '-n', ACT, '--es', 'invite', 'ba9876543210'); check('13 appli ouverte, invitation touchée', until("Notifs.want||''", 20), 'ba9876543210')
js("Notifs.want=null;Store.set('invEnCours',null)"); adb('shell', 'am', 'start', '-n', ACT, '--es', 'invite', "x');alert(1)//"); time.sleep(2); check('13 invitation bizarre ignorée', js("String(Notifs.want)"), 'null')
js("window.__r='';window.__push=s=>{window.__r=s};Bridge.pushStart(JSON.stringify({apiKey:'AIzaSyA0000000000000000000000000000000000',appId:'1:123456789012:android:0123456789abcdef',projectId:'essai-faux',sender:'123456789012'}),false)"); check('14 faux projet : refus propre', until("window.__r", 60), lambda v: '"ok":false' in str(v))
js("Bridge.pushStop()"); time.sleep(2); stop(); start(); check('14 appli toujours en forme', until("window.__booted&&typeof Notifs"), 'object')
# autorisations : état réel, page au lancement, retrait
SDK = int(adb('shell', 'getprop', 'ro.build.version.sdk')); PS = "Bridge.permState()"; print('autorisations', js(PS))
check('15 micro à demander', js("JSON.parse(Bridge.permState()).mic"), 'ask'); adb('shell', 'pm', 'grant', PKG, 'android.permission.RECORD_AUDIO'); check('15 micro accordé', js("JSON.parse(Bridge.permState()).mic"), 'ok')
js("Store.set('permVues',[]);Store.set('permOk',[]);home()"); time.sleep(4); stop(); start(); until("window.__booted"); check('16 page au premier lancement', until("App._cls==='perms'?document.querySelectorAll('.pm-row').length+' lignes':''", 15), lambda v: 'lignes' in str(v)); print(js("document.querySelector('.pm-list').textContent"))
js("home()"); time.sleep(4); stop(); start(); until("window.__booted"); time.sleep(2); check('16 pas remontrée ensuite', js("App._cls"), 'home')
stop(); adb('shell', 'pm', 'revoke', PKG, 'android.permission.RECORD_AUDIO'); start(); until("window.__booted"); check('17 autorisation retirée : signalée', until("(document.querySelector('.pm-row em')||{}).textContent||''", 15), lambda v: 'retiré' in str(v))
# messagerie : annonce affichée, puis touchée
adb('shell', 'am', 'start', '-n', ACT, '--es', 'essaiNote', UID); time.sleep(3); check('18 annonce de message affichée', "t'a écrit" in adb('shell', 'dumpsys', 'notification', '--noredact'), True)
adb('shell', 'am', 'force-stop', PKG); time.sleep(1); adb('shell', 'am', 'start', '-W', '-n', ACT, '--es', 'go', 'msg:' + UID); until("window.__booted"); check('18 annonce touchée, appli fermée', until("Chat.want||''", 20), UID)
js("Chat.want=null"); adb('shell', 'am', 'start', '-n', ACT, '--es', 'go', 'msg:ba9876543210'); check('18 annonce touchée, appli ouverte', until("Chat.want||''", 20), 'ba9876543210')
js("Chat.want=null"); adb('shell', 'am', 'start', '-n', ACT, '--es', 'go', "msg:');alert(1)//"); time.sleep(2); check('18 page bizarre ignorée', js("String(Chat.want)"), 'null')
adb('root', ok=False); time.sleep(3); print('dossiers restants :', adb('shell', 'ls', f'/data/data/{PKG}/files', ok=False).split())
print('\nRÉSULTAT :', 'TOUT EST BON' if not bad else 'ÉCHECS ' + str(bad)); sys.exit(bool(bad))
