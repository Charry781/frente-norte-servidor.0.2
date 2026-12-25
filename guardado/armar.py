#!/usr/bin/env python3
"""Mete guardado/guardado.js en index.html (entre //<GUARDADO> y //</GUARDADO>). Uso: python3 guardado/armar.py"""
import os,re
d=os.path.dirname(os.path.abspath(__file__));p=os.path.join(d,'..','index.html')
s=open(p,encoding='utf8',newline='').read();m=open(os.path.join(d,'guardado.js'),encoding='utf8').read().strip()
a,b=s.index('//<GUARDADO>'),s.index('//</GUARDADO>')
s=s[:a]+'//<GUARDADO>\n'+m+'\n'+s[b:]
open(p,'w',encoding='utf8',newline='').write(s);print('guardado:',len(m),'letras')
