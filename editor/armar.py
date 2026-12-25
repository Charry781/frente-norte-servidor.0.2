#!/usr/bin/env python3
"""Mete editor/editor.js y editor/editor.css en index.html (entre las marcas <EDITOR> y <EDITOR-CSS>). Uso: python3 editor/armar.py"""
import os
d=os.path.dirname(os.path.abspath(__file__));p=os.path.join(d,'..','index.html')
s=open(p,encoding='utf8',newline='').read()
for a,b,f in(('//<EDITOR>','//</EDITOR>','editor.js'),('/*<EDITOR-CSS>*/','/*</EDITOR-CSS>*/','editor.css')):
    t=open(os.path.join(d,f),encoding='utf8').read().strip();i,j=s.index(a),s.index(b);s=s[:i]+a+'\n'+t+'\n'+s[j:]
open(p,'w',encoding='utf8',newline='').write(s);print('editor listo')
