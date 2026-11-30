# Važeća licenca za e2e testove (tajni ključ van projekta, vidi lic-helper.js).
import subprocess, os, json
_here = os.path.dirname(os.path.abspath(__file__))
DEVICE = 'TEST-2345'
def code(device=DEVICE, firm='Test', exp=''):
    return subprocess.check_output(['node', os.path.join(_here, 'lic-helper.js'), device, firm, exp], text=True).strip()
def init(device=DEVICE, exp=''):
    return "try{localStorage.setItem('twDevice',%s);localStorage.setItem('twLicense',%s)}catch(e){}" % (json.dumps(device), json.dumps(code(device, 'Test', exp)))
LIC = init()
