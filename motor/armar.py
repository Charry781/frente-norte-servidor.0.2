#!/usr/bin/env python3
"""Mete motor/motor.js en index.html (entre //<MOTOR> y //</MOTOR>). Uso: python3 motor/armar.py"""
import os,re
d=os.path.dirname(os.path.abspath(__file__));p=os.path.join(d,'..','index.html')
s=open(p,encoding='utf8',newline='').read();m=open(os.path.join(d,'motor.js'),encoding='utf8').read().strip()
a,b=s.index('//<MOTOR>'),s.index('//</MOTOR>')
s=s[:a]+'//<MOTOR>\n'+m+'\n'+s[b:]
open(p,'w',encoding='utf8',newline='').write(s);print('motor:',len(m),'letras')
