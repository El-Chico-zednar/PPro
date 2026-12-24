"""Piezas de RaceStrat para redes. Uso: python3 piezas.py <carpeta de salida> [color de marca] [tinta sobre ese color]"""
import math, os, re, sys
AQUI = os.path.dirname(os.path.abspath(__file__)); RAIZ = os.path.dirname(os.path.dirname(AQUI))
TINTA, SUBE, BAJA, MAR = '#111111', '#ef4444', '#10b981', '#d4dadc'

logo_tsx = open(f'{RAIZ}/src/components/Logo.tsx').read()
PLACA, TRAZO = re.search(r"PLATE = '(M[^']+)'", logo_tsx)[1], re.search(r"PATH =\s*'(M[^']+)'", logo_tsx)[1]
def logo(ancho, color=TINTA, fondo=None):
    f = f'<path d="{PLACA}" fill="{fondo}"/>' if fondo else ''
    return f'<svg class="logo" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 464.44 75" width="{ancho}" height="{ancho*75/464.44:.2f}">{f}<path d="{TRAZO}" fill="{color}" fill-rule="evenodd"/></svg>'
R, S = [re.search(rf'<path fill="{c}"[^>]* d="(M(?:58|93)[^"]+)"', open(f'{RAIZ}/public/favicon.svg').read())[1] for c in ('#ffffff" fill-rule="evenodd', TINTA)]

# Carrera de ejemplo: San Silvestre Vallecana Popular, plan de 50:00 (los datos son los del reel)
gpx = open(f'{AQUI}/san-silvestre-vallecana-popular-10k.gpx').read()
P = [tuple(map(float, x)) for x in re.findall(r'<trkpt lat="([-\d.]+)" lon="([-\d.]+)"[^>]*>\s*<ele>([-\d.]+)', gpx)]
km = [0]
for a, b in zip(P, P[1:]): km.append(km[-1] + math.hypot((b[0]-a[0])*111.32, (b[1]-a[1])*111.32*math.cos(math.radians(a[0]))))
km = [k * 10 / km[-1] for k in km]
def alt(k):  # media de 300 m, para quitar el ruido
    v = [p[2] for p, d in zip(P, km) if abs(d-k) <= .15]; return sum(v)/len(v)
A = [alt(i/50) for i in range(501)]
TRAMOS = [(0, 5, BAJA, 'Km 1 al 5', 'baja', '4:54'), (5, 8, None, 'Km 6 al 8', 'ritmo medio', '4:58'), (8, 10, SUBE, 'Km 9 a meta', 'sube', '5:16')]
def perfil(w, h, base, color=TINTA, tramos=None):
    """Silueta del recorrido a sangre. base = alto macizo bajo el punto más bajo."""
    lo, hi = min(A), max(A); X = lambda k: k/10*w; Y = lambda i: (hi-A[i])/(hi-lo)*(h-base)
    def zona(a, b, c):
        n = range(int(a*50), int(b*50)+1); return f'<path fill="{c}" d="M{X(a):.1f} {h}'+''.join(f'L{X(i/50):.1f} {Y(i):.1f}' for i in n)+f'L{X(b):.1f} {h}Z"/>'
    z = zona(0, 10, color) if not tramos else ''.join(zona(a, b, c or tramos) for a, b, c, *_ in TRAMOS)
    return f'<svg class="perfil" viewBox="0 0 {w} {h}" width="{w}" height="{h}">{z}</svg>'

def css(c, sobre):
    return f'''<meta charset="utf-8"><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Archivo:ital,wdth,wght@0,62..125,100..900;1,62..125,100..900&display=block"><style>
*{{margin:0;box-sizing:border-box}}body{{font-family:Archivo,sans-serif;color:{TINTA};overflow:hidden}}
.p{{position:relative;overflow:hidden;--marca:{c};--sobre:{sobre}}}.p>*{{position:absolute}}svg{{display:block}}.perfil{{left:0;bottom:0}}
h1{{font-weight:800;font-stretch:112%;letter-spacing:-.03em;line-height:1;text-wrap:balance}}
.t{{font-weight:600;letter-spacing:-.01em;line-height:1.2}}
.slab{{left:0;background:{TINTA};color:#fff;transform:skewX(-32.3deg);transform-origin:left bottom;white-space:nowrap}}
.slab b{{display:block;transform:skewX(32.3deg);transform-origin:left bottom;font-weight:800;font-style:italic;font-stretch:112%;letter-spacing:-.035em;line-height:1.16;font-variant-numeric:tabular-nums}}
.slab i{{position:absolute;top:0;bottom:0;left:100%;background:var(--k)}}
</style>'''
def pagina(c, s, cuerpo, w, h, fondo): return f'{css(c,s)}<div class="p" style="width:{w}px;height:{h}px;background:{fondo}">{cuerpo}</div>'
def slab(y, alto, izq, texto, borde=None, cuerpo=None, estilo='', pad=.2):
    """Placa que entra desde el borde izquierdo. El texto empieza siempre en `izq`."""
    c = cuerpo or alto/1.16
    b = f'<i style="width:{alto*.13:.0f}px"></i>' if borde else ''
    return f'<div class="slab" style="top:{y}px;left:-{alto}px;height:{alto}px;padding:0 {alto*pad:.0f}px 0 {izq+alto}px;--k:{borde}"><b style="font-size:{c:.0f}px;line-height:{alto}px;{estilo}">{texto}</b>{b}</div>'
CARRERA = 'San Silvestre Vallecana'; IGN = 'Altitud: © IGN'
def portada(c, s):
    return pagina(c, s, f'''<div style="left:72px;top:72px">{logo(330,s)}</div>
<h1 style="left:68px;top:196px;width:960px;font-size:124px;color:{s}">¿A qué ritmo se baja de 50 minutos en la San Silvestre?</h1>{perfil(1080,520,210)}
<p class="t" style="left:72px;bottom:104px;color:#fff;font-size:38px">Tu plan, kilómetro a kilómetro</p><p class="t" style="left:72px;bottom:64px;color:#a8a8ad;font-size:22px;font-weight:500">{CARRERA} 10K · {IGN}</p>''', 1080, 1350, c)
def plan(c, s):
    filas = ''
    for i, (_, _, k, q, como, r) in enumerate(TRAMOS):
        y = 376 + i*184; filas += slab(y, 156, 72, r, k or c) + f'<div style="left:620px;top:{y+30}px"><p class="t" style="font-size:42px;font-weight:700">{q}</p><p class="t" style="font-size:34px;font-weight:500;color:#55565e;margin-top:4px">{como}</p></div>'
    return pagina(c, s, f'''<h1 style="left:68px;top:72px;width:940px;font-size:80px">50 minutos no son diez kilómetros iguales</h1>{filas}<div style="left:0;bottom:120px;width:1080px;height:270px">{perfil(1080,270,40,tramos=c)}</div>
<div style="left:0;bottom:0;width:1080px;height:121px;background:{TINTA}"></div><div style="left:72px;bottom:40px">{logo(250,'#ffffff')}</div><p class="t" style="right:72px;bottom:47px;color:#fff;font-size:24px;font-weight:500">Ritmos por km estimados · {IGN}</p>''', 1080, 1350, '#ffffff')
def historia(c, s):  # Instagram tapa 250 px arriba y 340 abajo: ahí no va texto
    return pagina(c, s, f'''<div style="left:72px;top:270px">{logo(330)}</div><h1 style="left:68px;top:384px;width:940px;font-size:108px">De media, sale a</h1>
{slab(526,280,72,'4:59',c)}<p class="t" style="left:850px;top:690px;font-size:64px;font-weight:700">/km</p><p class="t" style="left:72px;top:856px;font-size:54px;font-weight:700;width:900px">Pero no lo corras así:<br>empieza bajando y acaba subiendo.</p>
<p class="t" style="left:72px;top:1004px;font-size:26px;font-weight:500;color:#55565e">{CARRERA} en 50:00 · {IGN}</p>{perfil(1080,800,470,tramos=c)}
{slab(1420,130,72,'Calcula el tuyo gratis',None,54,'font-style:normal;letter-spacing:-.02em',.4)}''', 1080, 1920, '#ffffff')
def enlace(c, s):
    return pagina(c, s, f'''<div style="left:56px;top:56px">{logo(420,s)}</div><h1 style="left:53px;top:166px;width:1000px;font-size:92px;color:{s}">¿Cuál es tu ritmo?</h1>
<p class="t" style="left:56px;top:276px;font-size:34px;color:{s}">Planifica tu carrera kilómetro a kilómetro</p>{perfil(1200,270,60)}''', 1200, 630, c)
def avatar(c, s):  # las redes lo recortan en círculo: el aro va dibujado y las letras caben dentro
    return pagina(c, s, f'''<svg viewBox="0 0 128 128" width="1080" height="1080"><rect width="128" height="128" fill="{TINTA}"/><clipPath id="o"><circle cx="64" cy="64" r="59"/></clipPath>
<path clip-path="url(#o)" fill="#fff" d="M104.49 0L128 0L128 128L23.51 128Z"/><g transform="translate(64 64) scale(.86) translate(-64 -64)"><path fill="#fff" fill-rule="evenodd" d="{R}"/><path fill="{TINTA}" d="{S}"/></g></svg>''', 1080, 1080, TINTA)
PIEZAS = {'post-1-portada': (portada, 1080, 1350), 'post-2-plan': (plan, 1080, 1350), 'historia': (historia, 1080, 1920), 'enlace': (enlace, 1200, 630), 'foto-de-perfil': (avatar, 1080, 1080)}
if __name__ == '__main__':
    out = sys.argv[1]; c = sys.argv[2] if len(sys.argv) > 2 else '#ffd400'; s = sys.argv[3] if len(sys.argv) > 3 else '#111111'
    os.makedirs(out, exist_ok=True)
    for n, (f, w, h) in PIEZAS.items(): open(f'{out}/{n}.html', 'w').write(f(c, s))
    print('desnivel por tramo:', [round(A[b*50]-A[a*50]) for a, b, *_ in TRAMOS])
