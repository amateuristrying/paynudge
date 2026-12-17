"""Regenerate the outlined artwork with HarfBuzz and FreeType."""
import subprocess,re
from pathlib import Path
from xml.etree import ElementTree as ET
geist='node_modules/@fontsource-variable/geist/files/geist-latin-wght-normal.woff2'
serif='node_modules/@fontsource/instrument-serif/files/instrument-serif-latin-400-italic.woff2'
ink='#181622'
violet='#6842F4'
def lettering(t,x,y,size,wt=500,space=0,fill=ink,font=geist):
    root=ET.fromstring(subprocess.check_output(['hb-view','--face-loader=ft',font,'--font-size=100','--variations=wght='+str(wt),'--text='+t,'--output-format=svg']))
    paths={g.attrib['id']:g.find('{*}path').attrib['d'] if g.find('{*}path') is not None else 'M0 0' for g in root.findall('.//{*}g[@id]')}
    output=f'<g transform="translate({x} {y}) scale({size/100})" fill="{fill}">'
    for i,g in enumerate(root.findall('.//{*}use')):
        d=paths[g.attrib['{http://www.w3.org/1999/xlink}href'][1:]]
        output+=f'<path transform="translate({float(g.attrib["x"])-16+space*i:.3f} 0)" d="{d}"/>'
    return output+'</g>'
def svg(w,h,body):
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w} {h}" width="{w}" height="{h}">'+body+'</svg>'
mark=Path('brand/mark.svg').read_text().split('>\n',1)[1].split('</svg>')[0]
word='<g transform="translate(0 1) scale(2.92)">'+mark+'</g>'+lettering('PayNudge',134,98,100,690,-4.2)
for name,out in [('PayNudge',word),('PayNudge-ink',word.replace(violet,ink)),('PayNudge-white',word.replace(violet,'white').replace(ink,'white'))]:
    Path('brand/'+name+'.svg').write_text(svg(612,132,out))
plane=Path('brand/plane.svg').read_text().split('>\n',1)[1].split('</svg>')[0]
canvas=''
canvas+='<g transform="translate(78 65) scale(.55)">'+word+'</g>'
canvas+='<path fill="none" stroke="#8b69f9" stroke-width="2.5" stroke-dasharray="8 10" d="M1670 485C1415 691 1088 599 1125 456C1155 347 1286 466 1120 535S1004 365 1227 308"/>'
canvas+='<g transform="translate(1090 115) rotate(-5) scale(1.71)">'+plane+'</g>'
canvas+=lettering('Get paid.',78,340,145,555,-6)+lettering('Without chasing.',78,506,162,400,-3.2,violet,serif)
Path('.cache/share.svg').write_text(svg(1600,840,canvas))
canvas+='<rect y="740" width="1600" height="460" fill="#fff"/>'
canvas+=lettering('01   /   The mark',78,826,25,530,-2)+lettering('02   /   Typography',507,826,25,530,-2)+lettering('03   /   Palette',1060,826,25,530,-2)
canvas+='<rect x="80" y="886" width="210" height="210" rx="49" fill="#6842F4"/><g transform="translate(111 914) scale(3.25)">'+mark.replace(violet,'white')+'</g>'
canvas+=lettering('Geist',504,967,88,590,-6)+lettering('Instrument Serif',504,1077,78,400,-3,violet,serif)
for i,color in enumerate([ink,violet,'#EEE9FF']):
    x=1060+i*159
    canvas+=f'<rect x="{x}" y="886" width="144" height="155" rx="18" fill="{color}"/>'+lettering(color,x,1082,22,510,-1)
Path('.cache/board.svg').write_text(svg(1600,1180,canvas))
